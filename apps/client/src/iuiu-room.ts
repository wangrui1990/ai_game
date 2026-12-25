import { createInterpolator } from "@iuiu-game/sdk";
import {
  BattleSimulation, BOT_FILL_WAIT_MS, DEFAULT_HERO, type MatchMode, PROTOCOL_VERSION, SNAPSHOT_RATE, isPickingHeroes,
  type BattleSnapshot, type PlayerInput, type RoundChoice
} from "@ai-game/shared";
import { platform } from "./iuiu";
import { matchArena, readySeats, rosterKey, type ArenaConnection, type Seat } from "./matchmaking";

type Frame = { snapshot: BattleSnapshot; messages: string[] };
const hasSkill = (input: PlayerInput) => input.abilityPressed || input.tacticalPressed || input.ultimatePressed;
type Position = { x: number; y: number };
type Hooks = {
  frame: (snapshot: BattleSnapshot) => void;
  notice: (message: string) => void;
};

export async function joinArena(name: string, mode: MatchMode, progress: Hooks["notice"]) {
  const game = await platform;
  const connection = await matchArena(game, mode, progress);
  return new ArenaRoom(connection, name, mode);
}

export class ArenaRoom {
  private battle: BattleSimulation;
  private lastFrame = 0;
  private hooks!: Hooks;
  private readonly motion = new Map<string, ReturnType<typeof createInterpolator<Position>>>();
  private readonly inputs = new Map<string, PlayerInput>();
  private readonly acknowledged = new Map<string, number>();
  private readonly seat: Seat;
  private readonly clockOffset: number;
  private roster = "";
  private simulator = "";
  private retryStart?: number;
  private seatRefresh?: number;
  private choiceChanged = false;
  private finished = false;
  private closed = false;

  constructor(private readonly connection: ArenaConnection, name: string, private readonly mode: MatchMode) {
    this.battle = new BattleSimulation(mode);
    // joinedAt is stamped by iuiu. Use this connection as a sample of its clock,
    // so the shared deadline does not depend on matching system clocks.
    const joinedAt = this.room.players.find(p => p.playerId === this.room.myPlayerId)?.joinedAt ?? Date.now();
    this.clockOffset = Date.now() - joinedAt;
    this.seat = {
      name, mode, protocol: PROTOCOL_VERSION, ready: false, fill: "",
      waitingSince: Math.min(joinedAt, ...readySeats(this.room, mode).map(p => p.state.waitingSince))
    };
  }

  get room() { return this.connection.room; }

  listen(hooks: Hooks) {
    this.hooks = hooks;
    const room = this.room;
    room.on<Frame>("arena-frame", (frame, sender) => {
      if (!this.closed && !this.finished && sender === this.simulator && sender !== room.myPlayerId && frame?.snapshot?.players?.some(p => p.id === room.myPlayerId)) {
        this.receive(frame);
      }
    });
    room.on<PlayerInput>("arena-input", (input, sender) => {
      if (this.simulator === room.myPlayerId && this.battle.players.has(sender)) this.queue(sender, input);
    });
    room.on<RoundChoice>("arena-round-choice", (choice, sender) => {
      if (this.simulator !== room.myPlayerId || !this.battle.players.has(sender)) return;
      this.applyRoundChoice(sender, choice);
    });
    room.onStatusChange(status => {
      if (this.closed || this.finished) return;
      if (status === "reconnecting") hooks.notice("网络中断，正在重连…");
      if (status === "connected") hooks.notice("已恢复连接");
    });

    // Called after quick start has actually displayed the game. Never send a
    // ready seat as part of connecting to a room or probing for a vacancy.
    this.seat.ready = true;
    room.setMyState(this.seat, { immediate: true });
    room.onPlayersChange(() => this.updatePlayers());
    this.seatRefresh = window.setInterval(() => {
      if (!this.simulator && room.connected && !this.closed && !this.finished) {
        room.setMyState(this.seat, { immediate: true });
        this.updatePlayers();
      }
    }, 3000);
    window.addEventListener("pagehide", this.leave, { once: true });
  }

  leave = () => {
    if (this.closed) return;
    this.closed = true;
    window.removeEventListener("pagehide", this.leave);
    clearTimeout(this.retryStart);
    clearInterval(this.seatRefresh);
    this.connection.setWaitingSeats(0);
    this.room.leave();
  };

  private updatePlayers() {
    const room = this.room;
    // A player closing their report must not send everyone else back to matchmaking.
    if (this.closed || this.finished || !room.connected) return;
    const me = room.players.find(p => p.playerId === room.myPlayerId);
    if (!me?.connected) return;
    // A new SDK snapshot on reconnect may have discarded the previous seat.
    if (!me.state?.ready || me.state.protocol !== PROTOCOL_VERSION) room.setMyState(this.seat, { immediate: true });
    const seats = readySeats(room, this.mode);
    const roster = rosterKey(seats);
    if (roster !== this.roster) {
      if (this.simulator) this.hooks.notice("玩家离开，已回到房间等待补位");
      this.roster = roster;
      this.simulator = "";
      this.battle = new BattleSimulation(this.mode);
      this.inputs.clear();
      this.acknowledged.clear();
      this.motion.clear();
      this.lastFrame = 0;
    }

    // Everyone retains the earliest timestamp, including after that player leaves.
    const since = Math.min(this.seat.waitingSince, ...seats.map(p => p.state.waitingSince));
    if (this.seat.waitingSince !== since || (this.seat.fill && this.seat.fill !== roster)) {
      this.seat.waitingSince = since;
      this.seat.fill = "";
      room.setMyState({ waitingSince: since, fill: "" }, { immediate: true });
    }
    for (const [index, { playerId: id, state }] of seats.entries()) {
      if (!this.battle.players.has(id)) {
        const name = typeof state.name === "string" ? state.name.slice(0, 14) : "玩家";
        this.battle.addPlayer({ id, name, hero: DEFAULT_HERO, team: index % 2 === 0 ? 0 : 1, bot: false, connected: true });
      }
      if (state.roundChoice && isPickingHeroes(this.battle.phase)) this.battle.setRoundChoice(id, state.roundChoice);
    }

    // Match decisions come directly from the ready roster. There is no
    // approval request or dependency on a particular player's render loop.
    const deadline = since + BOT_FILL_WAIT_MS;
    const now = Date.now() - this.clockOffset;
    const full = seats.length === this.battle.capacity;
    const accepted = seats.find(p => p.state.fill === roster);
    const sender = full ? seats[seats.length - 1] : now >= deadline ? accepted : undefined;
    clearTimeout(this.retryStart);
    if (!sender) {
      this.connection.setWaitingSeats(seats.length);
      const snapshot = this.battle.snapshot(undefined, now);
      snapshot.botFillAt = deadline;
      this.receive({ snapshot, messages: [] });
      if (accepted) this.retryStart = window.setTimeout(() => this.updatePlayers(), deadline - now);
      return;
    }

    // Combat still needs a single stream of hit results. Run it on the last
    // arrival for a full roster or the confirming client for an AI match.
    // The sorted roster breaks ties if two confirmations cross in flight.
    const changed = this.simulator !== sender.playerId;
    this.simulator = sender.playerId;
    if (changed) this.connection.setWaitingSeats(0);
    if (this.simulator !== room.myPlayerId) return;
    if (this.battle.phase === "lobby") {
      this.battle.syncLobby(since + this.clockOffset);
      if (!full) this.battle.fillWithBots(sender.playerId);
    }
    if (changed) this.broadcast(Date.now());
    else if (isPickingHeroes(this.battle.phase)) this.choiceChanged = true;
  }

  requestBotFill() {
    if (!this.room.connected || this.simulator || !this.roster ||
      Date.now() - this.clockOffset < this.seat.waitingSince + BOT_FILL_WAIT_MS) return;
    this.seat.fill = this.roster;
    this.room.setMyState({ fill: this.roster }, { immediate: true });
    this.updatePlayers();
  }

  setRoundChoice(choice: RoundChoice) {
    // Send the pick and confirmation together, keeping matchmaking readiness separate.
    this.seat.roundChoice = choice;
    this.room.setMyState({ roundChoice: choice }, { immediate: true });
    // State patches are persistent, while this event gives the active simulator
    // the pick immediately even when several players click at once.
    if (this.simulator === this.room.myPlayerId) {
      this.applyRoundChoice(this.room.myPlayerId, choice);
    } else if (this.simulator) {
      this.room.emit("arena-round-choice", choice, this.simulator);
    }
  }

  private applyRoundChoice(id: string, choice: RoundChoice) {
    const now = Date.now();
    if (!this.battle.setRoundChoice(id, choice, now)) return;
    this.battle.tick(now, 0);
    if (this.battle.phase === "round") this.broadcast(now);
    else this.choiceChanged = true;
  }

  input(input: PlayerInput) {
    if (this.simulator === this.room.myPlayerId) this.queue(this.room.myPlayerId, input);
    else if (this.simulator) this.room.emit("arena-input", input, this.simulator);
  }

  private queue(id: string, input: PlayerInput) {
    if (input?.protocolVersion !== PROTOCOL_VERSION || !Number.isSafeInteger(input.seq) || this.battle.phase !== "round") return;
    const prev = this.inputs.get(id);
    if (input.seq <= (prev?.seq ?? this.acknowledged.get(id) ?? 0)) return;
    // Keep the direction and range at release if a later movement packet
    // arrives in the same frame as a skill or a short tap on the fire stick.
    const action = prev && !hasSkill(input) && (hasSkill(prev) || (prev.firePressed && !input.firePressed)) ? prev : input;
    this.inputs.set(id, { ...action, seq: input.seq, clientTime: input.clientTime,
      firePressed: input.firePressed || !!prev?.firePressed,
      abilityPressed: input.abilityPressed || !!prev?.abilityPressed,
      tacticalPressed: input.tacticalPressed || !!prev?.tacticalPressed,
      ultimatePressed: input.ultimatePressed || !!prev?.ultimatePressed });
  }

  tick(dt: number) {
    if (this.closed || this.finished || this.simulator !== this.room.myPlayerId || !this.room.connected) return;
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
    const interval = before === "round" ? 1000 / (this.mode === "5v5" ? 10 : SNAPSHOT_RATE) : this.choiceChanged ? 100 : 500;
    if (now - this.lastFrame >= interval || before !== this.battle.phase) this.broadcast(now);
  }

  private broadcast(now: number) {
    const full = this.battle.snapshot(undefined, now);
    const events = this.battle.drainEvents();
    this.lastFrame = now;
    this.choiceChanged = false;
    for (const player of full.players) player.lastInputSeq = this.acknowledged.get(player.id) ?? 0;
    const frames: Frame[] = [];
    for (const player of full.players) {
      if (this.battle.players.get(player.id)?.bot) continue;
      const frame = frames[player.team] ??= {
        snapshot: this.battle.filterSnapshotFor(full, player.id),
        messages: events.filter(e => e.team === undefined || e.team === player.team).map(e => e.message)
      };
      if (player.id === this.room.myPlayerId) this.receive(frame);
      else this.room.emit("arena-frame", frame, player.id);
    }
  }

  private receive({ snapshot, messages }: Frame) {
    if (snapshot.phase === "matchEnd") this.finished = true;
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
