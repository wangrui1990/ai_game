import { randomInt } from "node:crypto";
import { Room, Client } from "@colyseus/core";
import { Schema, MapSchema, ArraySchema, type } from "@colyseus/schema";
import {
  BattleSimulation,
  type MatchMode,
  DEFAULT_HERO,
  PROTOCOL_VERSION,
  type BattleSnapshot,
  type PlayerInput,
  type RoundChoice,
  type TeamId
} from "@ai-game/shared";

class PlayerState extends Schema {
  @type("string") id = "";
  @type("string") name = "";
  @type("uint8") team = 0;
  @type("string") hero = "assault";
  @type("boolean") connected = true;
}

class BattleState extends Schema {
  @type("string") phase = "lobby";
  @type("string") roomCode = "";
  @type("uint8") round = 0;
  @type(["uint16"]) scores = new ArraySchema<number>(0, 0);
  @type({ map: PlayerState }) players = new MapSchema<PlayerState>();
}

interface JoinOptions {
  mode?: MatchMode;
  name?: string;
}

const configuredMaxRooms = Number(process.env.MAX_ROOMS ?? 100);
const MAX_ROOMS = Number.isInteger(configuredMaxRooms) && configuredMaxRooms > 0 ? configuredMaxRooms : 100;
let activeRoomCount = 0;
const activeRoomCodes = new Set<string>();

export class BattleRoom extends Room<{ state: BattleState }> {
  patchRate = 50;
  autoDispose = false;
  private simulation!: BattleSimulation;
  private lastBroadcast = 0;
  private roomCounted = false;
  private emptySince = 0;
  private roomCode = "";

  onCreate(options: JoinOptions = {}): void {
    this.simulation = new BattleSimulation(options.mode === "2v2" || options.mode === "5v5" ? options.mode : undefined);
    this.maxClients = this.simulation.capacity;
    if (activeRoomCount >= MAX_ROOMS) throw new Error("Room capacity reached");
    activeRoomCount += 1;
    this.roomCounted = true;
    for (let attempt = 0; attempt < 64; attempt += 1) {
      const candidate = createRoomCode();
      if (activeRoomCodes.has(candidate)) continue;
      activeRoomCodes.add(candidate);
      this.roomCode = candidate;
      this.roomId = candidate;
      break;
    }
    if (!this.roomCode) {
      activeRoomCount -= 1;
      this.roomCounted = false;
      throw new Error("Unable to allocate a unique room code");
    }
    this.setState(new BattleState());
    this.state.roomCode = this.roomCode;
    this.setSimulationInterval((deltaTime) => {
      const now = Date.now();
      const starting = this.simulation.phase === "heroSelect";
      this.simulation.tick(now, deltaTime / 1000);
      // Colyseus locks a full room automatically. Keep it locked after kickoff.
      if (starting && this.simulation.phase === "round") void this.lock();
      this.syncState(now);
    }, 1000 / 30);

    this.onMessage("input", (client, payload: PlayerInput) => {
      if (!payload || typeof payload !== "object" || payload.protocolVersion !== PROTOCOL_VERSION) return;
      this.simulation.setInput(client.sessionId, payload);
    });
    this.onMessage("round-choice", (client, choice: RoundChoice) => {
      const now = Date.now();
      if (this.simulation.setRoundChoice(client.sessionId, choice, now)) this.syncState(now);
    });
    this.onMessage("fill-bots", client => {
      if (this.hasReachedMaxClients() || !this.simulation.fillWithBots(client.sessionId)) return;
      void this.lock();
      this.syncState(Date.now());
    });
    this.onMessage("spectate", () => undefined);
  }

  onJoin(client: Client, options: JoinOptions = {}): void {
    if (this.simulation.phase !== "lobby") throw new Error("本场比赛已开始");
    this.emptySince = 0;
    const blueCount = [...this.simulation.players.values()].filter(player => player.team === 0).length;
    const redCount = [...this.simulation.players.values()].filter(player => player.team === 1).length;
    const team: TeamId = blueCount <= redCount ? 0 : 1;
    this.simulation.addPlayer({
      id: client.sessionId,
      name: sanitizeName(options.name),
      team,
      hero: DEFAULT_HERO,
      bot: false,
      connected: true
    });
    this.simulation.syncLobby();
    this.syncState(Date.now());
  }

  async onDrop(client: Client): Promise<void> {
    this.simulation.setConnected(client.sessionId, false);
    this.simulation.syncLobby();
    this.simulation.neutralizeInput(client.sessionId);
    this.broadcast("event", { message: "玩家暂时断开，30 秒内可重连" });
    try {
      await this.allowReconnection(client, 30);
    } catch {
      this.simulation.removePlayer(client.sessionId);
      this.simulation.syncLobby();
      this.syncState(Date.now());
    }
  }

  onReconnect(client: Client): void {
    this.simulation.setConnected(client.sessionId, true);
    this.simulation.syncLobby();
    this.broadcast("event", { message: "玩家已重新连接" });
  }

  onLeave(client: Client): void {
    this.simulation.removePlayer(client.sessionId);
    this.simulation.syncLobby();
    this.syncState(Date.now());
    if (this.clients.length === 0) {
      this.emptySince = Date.now();
      this.clock.setTimeout(() => {
        if (this.clients.length === 0 && Date.now() - this.emptySince >= 600_000) void this.disconnect();
      }, 600_000);
    }
  }

  onDispose(): void {
    activeRoomCodes.delete(this.roomCode);
    if (this.roomCounted) {
      activeRoomCount = Math.max(0, activeRoomCount - 1);
      this.roomCounted = false;
    }
  }

  private syncState(now: number): void {
    const snapshot = this.simulation.snapshot([...this.simulation.players.values()], now);
    this.state.phase = snapshot.phase;
    this.state.round = snapshot.round;
    this.state.scores[0] = snapshot.scores[0];
    this.state.scores[1] = snapshot.scores[1];
    for (const id of this.state.players.keys()) {
      if (!this.simulation.players.has(id)) this.state.players.delete(id);
    }
    for (const player of snapshot.players) {
      let state = this.state.players.get(player.id);
      if (!state) {
        state = new PlayerState();
        this.state.players.set(player.id, state);
      }
      state.id = player.id;
      state.name = player.name;
      state.team = player.team;
      state.hero = player.hero;
      state.connected = player.connected;
    }
    const events = this.simulation.drainEvents();
    for (const event of events) {
      for (const client of this.clients) {
        const viewer = this.simulation.players.get(client.sessionId);
        if (event.team === undefined || viewer?.team === event.team) client.send("event", { message: event.message });
      }
    }
    if (now - this.lastBroadcast >= 1000 / 15) {
      this.lastBroadcast = now;
      for (const client of this.clients) {
        client.send("snapshot", this.simulation.filterSnapshotFor(snapshot, client.sessionId));
      }
    }
  }
}

function createRoomCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 10 }, () => alphabet[randomInt(alphabet.length)]).join("");
}

function sanitizeName(value: unknown): string {
  const name = typeof value === "string" ? value.replace(/[<>]/g, "").trim() : "玩家";
  return name.slice(0, 14) || "玩家";
}
