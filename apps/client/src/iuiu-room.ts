import { createInterpolator } from "@iuiu-game/sdk";
import {
  BattleSimulation, PROTOCOL_VERSION, SNAPSHOT_RATE, isHeroId,
  type BattleSnapshot, type HeroId, type PlayerInput
} from "@ai-game/shared";
import { platform } from "./iuiu";
import { matchArena, type ArenaConnection, type Seat } from "./matchmaking";

type Frame = { snapshot: BattleSnapshot; messages: string[] };
type Position = { x: number; y: number };
type Hooks = {
  frame: (snapshot: BattleSnapshot) => void;
  notice: (message: string) => void;
};

export async function joinArena(code: string, name: string, hero: HeroId) {
  const waitingSince = Date.now();
  const game = await platform;
  const { player } = await game.auth.ensureSession();
  const initialPlayerState: Seat = {
    name: name || player.displayName, hero, protocol: PROTOCOL_VERSION
  };
  const connection = await matchArena(game, code, initialPlayerState);
  connection.room.setMyState(initialPlayerState, { immediate: true });
  return new ArenaRoom(connection, waitingSince);
}

// The elected iuiu host owns combat. Peers send controls and receive only their team's view.
export class ArenaRoom {
  private battle = new BattleSimulation();
  private lastFrame = 0;
  private hooks!: Hooks;
  private readonly motion = new Map<string, ReturnType<typeof createInterpolator<Position>>>();
  private readonly inputs = new Map<string, PlayerInput>();
  private readonly acknowledged = new Map<string, number>();

  constructor(private readonly connection: ArenaConnection, private waitingSince: number) {}

  get room() { return this.connection.room; }

  listen(hooks: Hooks) {
    this.hooks = hooks;
    const room = this.room;
    room.on<Frame>("arena-frame", (frame, sender) => {
      if (!room.isHost && sender === room.hostPlayerId && frame?.snapshot?.players?.some(p => p.id === room.myPlayerId)) {
        this.receive(frame);
      }
    });
    room.on<PlayerInput>("arena-input", (input, sender) => {
      if (room.isHost && this.battle.players.has(sender)) this.queue(sender, input);
    });
    room.on("arena-fill", (_, sender) => {
      if (room.isHost) this.fillWithBots(sender);
    });
    room.onPlayersChange(() => this.updatePlayers());
    let authority = room.hostPlayerId;
    room.onHostChange(id => {
      if (authority === id) return;
      authority = id;
      this.battle = new BattleSimulation();
      this.inputs.clear();
      this.acknowledged.clear();
      this.motion.clear();
      this.updatePlayers();
    });
    room.onStatusChange(status => {
      if (status === "reconnecting") hooks.notice("网络中断，正在重连…");
      if (status === "connected") hooks.notice("已恢复连接");
    });
    window.addEventListener("pagehide", () => room.leave(), { once: true });
  }

  private updatePlayers() {
    if (!this.room.isHost) return;
    const seats = this.room.players.filter(p => p.connected && p.state?.protocol === PROTOCOL_VERSION);
    const missing = [...this.battle.players.values()].filter(player =>
      !player.bot && !seats.some(p => p.playerId === player.id));
    if (this.battle.phase !== "lobby" && missing.length) {
      this.waitingSince = Date.now();
      this.battle = new BattleSimulation();
      this.inputs.clear();
      this.acknowledged.clear();
      this.hooks.notice("玩家离开，已回到房间等待补位");
    }
    if (this.battle.phase === "lobby") this.connection.setBotMatch(false);
    for (const player of missing) this.battle.removePlayer(player.id);
    for (const { playerId: id, state } of seats) {
      const hero = isHeroId(state.hero) ? state.hero : "assault";
      if (!this.battle.players.has(id)) {
        if (this.battle.phase !== "lobby") continue;
        const blue = [...this.battle.players.values()].filter(p => p.team === 0).length;
        const name = typeof state.name === "string" ? state.name.slice(0, 14) : "玩家";
        this.battle.addPlayer({ id, name, hero, team: blue * 2 <= this.battle.players.size ? 0 : 1, bot: false, connected: true });
      }
      if (this.battle.players.get(id)?.hero !== hero) this.battle.changeHero(id, hero);
    }
    this.battle.syncLobby(this.waitingSince);
    this.broadcast(Date.now());
  }

  requestBotFill() {
    if (this.room.isHost) this.fillWithBots(this.room.myPlayerId);
    else if (this.room.hostPlayerId) this.room.emit("arena-fill", {}, this.room.hostPlayerId);
  }

  private fillWithBots(sender: string) {
    if (!this.room.connected || this.room.players.some(p => !p.connected || !this.battle.players.has(p.playerId))) return;
    if (!this.battle.fillWithBots(sender)) return;
    this.connection.setBotMatch(true);
    this.broadcast(Date.now());
  }

  changeHero(hero: HeroId) {
    this.room.setMyState({ hero }, { immediate: true });
    this.updatePlayers();
  }

  input(input: PlayerInput) {
    if (this.room.isHost) this.queue(this.room.myPlayerId, input);
    else if (this.room.hostPlayerId) this.room.emit("arena-input", input, this.room.hostPlayerId);
  }

  private queue(id: string, input: PlayerInput) {
    if (input?.protocolVersion !== PROTOCOL_VERSION || !Number.isSafeInteger(input.seq) || this.battle.phase !== "round") return;
    const prev = this.inputs.get(id);
    if (input.seq <= (prev?.seq ?? this.acknowledged.get(id) ?? 0)) return;
    // Preserve one-shot presses when network jitter delivers several inputs in one frame.
    this.inputs.set(id, { ...input,
      abilityPressed: input.abilityPressed || !!prev?.abilityPressed,
      tacticalPressed: input.tacticalPressed || !!prev?.tacticalPressed,
      ultimatePressed: input.ultimatePressed || !!prev?.ultimatePressed });
  }

  tick(dt: number) {
    if (!this.room.isHost || !this.room.connected) return;
    const now = Date.now();
    for (const [id, input] of this.inputs) {
      const player = this.battle.players.get(id);
      if (!player || this.battle.phase !== "round") { this.inputs.delete(id); continue; }
      const seq = player.lastInputSeq + 1;
      this.battle.setInput(id, { ...input, seq });
      if (player.lastInputSeq === seq) {
        this.acknowledged.set(id, input.seq);
        this.inputs.delete(id);
      }
    }
    const before = this.battle.phase;
    this.battle.tick(now, dt);
    const interval = before === "round" ? 1000 / SNAPSHOT_RATE : 500;
    if (now - this.lastFrame >= interval || before !== this.battle.phase) this.broadcast(now);
  }

  private broadcast(now: number) {
    const full = this.battle.snapshot(undefined, now);
    const events = this.battle.drainEvents();
    this.lastFrame = now;
    for (const player of full.players) player.lastInputSeq = this.acknowledged.get(player.id) ?? 0;
    for (const player of full.players) {
      if (this.battle.players.get(player.id)?.bot) continue;
      const snapshot = this.battle.filterSnapshotFor(full, player.id);
      const messages = events.filter(e => e.team === undefined || e.team === player.team).map(e => e.message);
      if (player.id === this.room.myPlayerId) this.receive({ snapshot, messages });
      else this.room.emit("arena-frame", { snapshot, messages }, player.id);
    }
  }

  private receive({ snapshot, messages }: Frame) {
    for (const id of this.motion.keys()) {
      if (!snapshot.players.some(p => p.id === id)) this.motion.delete(id);
    }
    for (const { id, x, y } of snapshot.players) {
      if (id === this.room.myPlayerId) continue;
      const current = this.motion.get(id);
      if (current) current.push({ x, y });
      else this.motion.set(id, createInterpolator({ x, y }, { smoothSpeed: 24, snapDistance: 90 }));
    }
    this.hooks.frame(snapshot);
    messages.forEach(this.hooks.notice);
  }

  position(id: string, seconds: number) {
    return this.motion.get(id)?.sample(seconds);
  }
}
