export const PROTOCOL_VERSION = 5;
export const MATCH_PLAYERS = 4;
export const BOT_FILL_WAIT_MS = 30_000;
export const TICK_RATE = 30;
export const SNAPSHOT_RATE = 15;
export const WORLD_WIDTH = 1600;
export const WORLD_HEIGHT = 900;
export const VISION_RANGE = 900;
export const ROUND_DURATION_MS = 90_000;
export const MATCH_WINS = 5;
export const TANK_SHOCKWAVE_FORWARD_DOT = 0.6;

export type HeroId = "assault" | "tank" | "disruptor" | "anchor";
export type BotDifficulty = "easy" | "normal" | "hard";
export type TeamId = 0 | 1;
export type MatchPhase =
  | "lobby"
  | "countdown"
  | "round"
  | "roundEnd"
  | "matchEnd";

export interface Vec2 {
  x: number;
  y: number;
}

export interface PlayerInput {
  protocolVersion: number;
  seq: number;
  clientTime: number;
  moveX: number;
  moveY: number;
  aimAngle: number;
  aimDistance: number;
  firePressed: boolean;
  abilityPressed: boolean;
  tacticalPressed: boolean;
  ultimatePressed: boolean;
}

export interface PlayerSnapshot {
  id: string;
  name: string;
  team: TeamId;
  hero: HeroId;
  x: number;
  y: number;
  aimAngle: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  shield: number;
  revealedUntil: number;
  abilityCooldownUntil: number;
  tacticalCooldownUntil: number;
  abilityCharges: number;
  shieldUntil: number;
  slowUntil: number;
  ultimateUsed: boolean;
  ultimateUntil: number;
  connected: boolean;
  lastInputSeq: number;
}

export interface BattleSnapshot {
  phase: MatchPhase;
  botFillAt?: number;
  round: number;
  scores: [number, number];
  countdownEndsAt: number;
  roundEndsAt: number;
  serverTime: number;
  players: PlayerSnapshot[];
  effects: ActiveEffect[];
  objects: ArenaObject[];
  combat: CombatFeedback[];
}

export interface RoomOptions {
  roomId?: string;
  name?: string;
}

export interface SimulationPlayer {
  id: string;
  name: string;
  team: TeamId;
  hero: HeroId;
  bot: boolean;
  botDifficulty?: BotDifficulty;
  connected: boolean;
}

export interface BattleEvent {
  message: string;
  team?: TeamId;
}

export interface ActiveEffect {
  id: string;
  kind: "stasis" | "shot" | "dash" | "shockwave" | "scan" | "reveal" | "hook" | "bolt" | "bomb" | "blast" | "bullet" | "pellet" | "slug";
  team: TeamId;
  x: number;
  y: number;
  radius: number;
  endX?: number;
  endY?: number;
  startedAt: number;
  expiresAt: number;
  ownerId?: string;
  sourceX?: number;
  sourceY?: number;
  stuck?: boolean;
}

export interface CombatFeedback extends Vec2 {
  id: string;
  kind: "cast" | "damage" | "block" | "impact" | "control" | "destroy";
  sourceId: string;
  sourceName: string;
  sourceHero: HeroId;
  team: TeamId;
  targetId?: string;
  targetTeam?: TeamId;
  label: string;
  amount: number;
  shieldAmount: number;
  fromX: number;
  fromY: number;
  startedAt: number;
  expiresAt: number;
  lethal: boolean;
}

export const WEAPON_NAMES: Record<HeroId, string> = { assault: "脉冲短枪", tank: "破阵霰弹", disruptor: "信标步枪", anchor: "铆钉" };

export interface ArenaObject extends Vec2 {
  id: string;
  ownerId: string;
  team: TeamId;
  kind: "beacon" | "trap" | "wall" | "node" | "well";
  hp: number;
  maxHp: number;
  angle: number;
  activeAt: number;
  expiresAt: number;
  groupId: string;
}

export interface MapRect {
  x: number;
  y: number;
  width: number;
  height: number;
  kind: "high" | "low";
}

export const MAP_RECTS: MapRect[] = [
  { x: 735, y: 160, width: 130, height: 150, kind: "high" },
  { x: 735, y: 590, width: 130, height: 150, kind: "high" },
  { x: 255, y: 335, width: 250, height: 52, kind: "high" },
  { x: 1095, y: 513, width: 250, height: 52, kind: "high" },
  { x: 460, y: 160, width: 160, height: 38, kind: "low" },
  { x: 980, y: 702, width: 160, height: 38, kind: "low" },
  { x: 565, y: 430, width: 150, height: 40, kind: "low" },
  { x: 885, y: 430, width: 150, height: 40, kind: "low" },
  { x: 190, y: 660, width: 170, height: 42, kind: "low" },
  { x: 1240, y: 198, width: 170, height: 42, kind: "low" }
];

export const HEROES: Record<HeroId, {
  name: string;
  hp: number;
  moveSpeed: number;
  fireCooldownMs: number;
  damage: number;
  projectileSpeed: number;
  range: number;
  pellets: number;
  spreadRadians: number;
  abilityCooldownMs: number;
  tacticalCooldownMs: number;
  ultimateDurationMs: number;
}> = {
  assault: {
    name: "游隼",
    hp: 90,
    moveSpeed: 260,
    fireCooldownMs: 125,
    damage: 10,
    projectileSpeed: 900,
    range: 620,
    pellets: 1,
    spreadRadians: 0,
    abilityCooldownMs: 7000,
    tacticalCooldownMs: 11000,
    ultimateDurationMs: 1800
  },
  tank: {
    name: "铁壁",
    hp: 150,
    moveSpeed: 190,
    fireCooldownMs: 900,
    damage: 14,
    projectileSpeed: 650,
    range: 360,
    pellets: 6,
    spreadRadians: 0.34,
    abilityCooldownMs: 9000,
    tacticalCooldownMs: 8000,
    ultimateDurationMs: 3700
  },
  disruptor: {
    name: "织网",
    hp: 90,
    moveSpeed: 235,
    fireCooldownMs: 833,
    damage: 35,
    projectileSpeed: 1100,
    range: 1000,
    pellets: 1,
    spreadRadians: 0,
    abilityCooldownMs: 6000,
    tacticalCooldownMs: 10000,
    ultimateDurationMs: 3000
  },
  anchor: {
    name: "锚爪", hp: 125, moveSpeed: 215, fireCooldownMs: 650,
    damage: 28, projectileSpeed: 560, range: 660, pellets: 1, spreadRadians: 0,
    abilityCooldownMs: 10000, tacticalCooldownMs: 7000, ultimateDurationMs: 3400
  }
};

export function isHeroId(value: unknown): value is HeroId {
  return typeof value === "string" && Object.hasOwn(HEROES, value);
}

export const SPAWNS: Record<TeamId, Vec2[]> = {
  0: [{ x: 130, y: 390 }, { x: 130, y: 510 }],
  1: [{ x: 1470, y: 390 }, { x: 1470, y: 510 }]
};

export const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));

export const distance = (a: Vec2, b: Vec2): number =>
  Math.hypot(a.x - b.x, a.y - b.y);

export const normalize = (x: number, y: number): Vec2 => {
  const length = Math.hypot(x, y);
  if (length < 0.0001) return { x: 0, y: 0 };
  return { x: x / length, y: y / length };
};

interface SimPlayer extends PlayerSnapshot {
  bot: boolean;
  botDifficulty: BotDifficulty;
  fireReadyAt: number;
  previousAbility: boolean;
  previousUltimate: boolean;
  previousTactical: boolean;
  fireLockedUntil: number;
  dashRecharges: number[];
  trapHitUntil: number;
  fenceHitUntil: number;
  turnScale: number;
}

interface Projectile extends Vec2 {
  id: string;
  startX: number;
  startY: number;
  ownerId: string;
  team: TeamId;
  kind: "hook" | "bolt" | "bomb" | "bullet" | "pellet" | "slug";
  dx: number;
  dy: number;
  travelled: number;
  damageScale: number;
  range: number;
  startedAt: number;
  expiresAt: number;
  attachedId?: string;
  damage: number;
  label: string;
}

const BOT_BEHAVIOR = {
  easy: {
    reactionMs: 800, aimRefreshMs: 450, aimError: 0.18, turnSpeed: 1.8,
    burstMs: 450, pauseMs: 1000, moveSpeedScale: 0.78,
    abilityDelayMs: 1800, ultimateDelayMs: 4500
  },
  normal: {
    reactionMs: 250, aimRefreshMs: 150, aimError: 0.05, turnSpeed: 3.8,
    burstMs: 900, pauseMs: 350, moveSpeedScale: 1,
    abilityDelayMs: 1000, ultimateDelayMs: 2500
  },
  hard: {
    reactionMs: 80, aimRefreshMs: 90, aimError: 0.012, turnSpeed: 5.5,
    burstMs: 1050, pauseMs: 180, moveSpeedScale: 1.05,
    abilityDelayMs: 500, ultimateDelayMs: 1400
  }
} as const;

interface BotState {
  targetId: string;
  spottedAt: number;
  nextAimAt: number;
  aimAngle: number;
}

interface StaticField {
  id: string;
  team: TeamId;
  x: number;
  y: number;
  radius: number;
  startedAt: number;
  expiresAt: number;
}

export class BattleSimulation {
  readonly players = new Map<string, SimPlayer>();
  readonly scores: [number, number] = [0, 0];
  phase: MatchPhase = "lobby";
  round = 0;
  roundEndsAt = 0;
  private readonly inputs = new Map<string, PlayerInput>();
  private readonly inputReceivedAt = new Map<string, number>();
  private readonly fields: StaticField[] = [];
  private readonly shots: ActiveEffect[] = [];
  private readonly positionHistory = new Map<string, Array<{ time: number; x: number; y: number }>>();
  private readonly lastInputMessageAt = new Map<string, number>();
  private readonly botStates = new Map<string, BotState>();
  private readonly objects: ArenaObject[] = [];
  private readonly projectiles: Projectile[] = [];
  private readonly combat: CombatFeedback[] = [];
  private nextObjectId = 0;
  private lastSnapshotAt = 0;
  private lastNow = 0;
  private replayRound = false;
  private events: BattleEvent[] = [];

  addPlayer(player: SimulationPlayer): void {
    const heroId = isHeroId(player.hero) ? player.hero : "assault";
    const hero = HEROES[heroId];
    const existing = this.players.get(player.id);
    this.players.set(player.id, {
      ...player,
      hero: heroId,
      x: 0,
      y: 0,
      aimAngle: player.team === 0 ? 0 : Math.PI,
      hp: hero.hp,
      maxHp: hero.hp,
      alive: true,
      shield: 0,
      revealedUntil: 0,
      abilityCooldownUntil: 0,
      tacticalCooldownUntil: 0,
      abilityCharges: heroId === "assault" ? 2 : 1,
      shieldUntil: 0,
      ultimateUsed: false,
      fireReadyAt: 0,
      previousAbility: false,
      previousUltimate: false,
      previousTactical: false,
      fireLockedUntil: 0,
      dashRecharges: [],
      trapHitUntil: 0,
      fenceHitUntil: 0,
      ultimateUntil: 0,
      slowUntil: 0,
      turnScale: 1,
      bot: player.bot,
      botDifficulty: player.botDifficulty ?? "easy",
      connected: player.connected ?? existing?.connected ?? true,
      lastInputSeq: 0
    });
    this.positionHistory.set(player.id, []);
    this.botStates.delete(player.id);
  }

  removePlayer(id: string): void {
    this.players.delete(id);
    this.inputs.delete(id);
    this.inputReceivedAt.delete(id);
    this.positionHistory.delete(id);
    this.lastInputMessageAt.delete(id);
    this.botStates.delete(id);
    for (const object of this.objects) if (object.ownerId === id) object.hp = 0;
  }

  neutralizeInput(id: string): void {
    this.inputs.delete(id);
    this.inputReceivedAt.delete(id);
    const player = this.players.get(id);
    if (player) {
      player.previousAbility = false;
      player.previousUltimate = false;
      player.previousTactical = false;
    }
  }

  setConnected(id: string, connected: boolean): void {
    const player = this.players.get(id);
    if (player) player.connected = connected;
  }

  setInput(id: string, input: PlayerInput): void {
    if (!this.players.has(id) || this.phase !== "round" || input.protocolVersion !== PROTOCOL_VERSION) return;
    const player = this.players.get(id)!;
    const sequence = Math.max(0, Math.floor(input.seq));
    if (!Number.isSafeInteger(input.seq) || sequence <= player.lastInputSeq || sequence > player.lastInputSeq + 10) return;
    const receivedAt = Date.now();
    if (receivedAt - (this.lastInputMessageAt.get(id) ?? 0) < 25) return;
    this.lastInputMessageAt.set(id, receivedAt);
    player.lastInputSeq = sequence;
    this.inputs.set(id, {
      protocolVersion: PROTOCOL_VERSION,
      seq: sequence,
      clientTime: clamp(Number.isFinite(input.clientTime) ? input.clientTime : Date.now(), Date.now() - 150, Date.now() + 50),
      moveX: clamp(Number.isFinite(input.moveX) ? input.moveX : 0, -1, 1),
      moveY: clamp(Number.isFinite(input.moveY) ? input.moveY : 0, -1, 1),
      aimAngle: clamp(Number.isFinite(input.aimAngle) ? input.aimAngle : 0, -Math.PI, Math.PI),
      aimDistance: clamp(Number.isFinite(input.aimDistance) ? input.aimDistance : 240, 40, 520),
      firePressed: input.firePressed === true,
      abilityPressed: input.abilityPressed === true,
      tacticalPressed: input.tacticalPressed === true,
      ultimatePressed: input.ultimatePressed === true
    });
    this.inputReceivedAt.set(id, receivedAt);
  }

  private botFillAt = 0;

  syncLobby(waitingSince = Date.now()): void {
    if (this.phase !== "lobby" && this.phase !== "countdown") return;
    if (!this.players.size) this.botFillAt = 0;
    else if (!this.botFillAt) this.botFillAt = waitingSince + BOT_FILL_WAIT_MS;
    const full = this.players.size === MATCH_PLAYERS && [...this.players.values()].every(player => player.connected);
    if (full && this.phase === "lobby") this.start();
    if (!full && this.phase === "countdown") {
      this.phase = "lobby";
      this.countdownEndsAt = 0;
      this.events.push({ message: "玩家离开，等待补位" });
    }
  }

  fillWithBots(requester: string): boolean {
    const now = Date.now();
    const human = this.players.get(requester);
    if (this.phase !== "lobby" || !this.botFillAt || now < this.botFillAt || !human?.connected || human.bot ||
      this.players.size >= MATCH_PLAYERS || [...this.players.values()].some(p => !p.connected)) return false;

    const vacancies = MATCH_PLAYERS - this.players.size;
    const heroes = (Object.keys(HEROES) as HeroId[]).filter(hero =>
      ![...this.players.values()].some(player => player.hero === hero));
    for (let i = 0; i < vacancies; i++) {
      const blue = [...this.players.values()].filter(player => player.team === 0).length;
      const team = blue * 2 <= this.players.size ? 0 : 1;
      this.addPlayer({
        id: `arena-bot-${i}`, name: `AI · ${HEROES[heroes[i]].name}`, hero: heroes[i],
        team, bot: true, connected: true, botDifficulty: "normal"
      });
    }
    this.events.push({ message: `已补入 ${vacancies} 名标准 AI` });
    this.startRound(now);
    return true;
  }

  start(now = Date.now()): void {
    this.scores[0] = 0;
    this.scores[1] = 0;
    this.round = 0;
    this.replayRound = false;
    this.phase = "countdown";
    this.countdownEndsAt = now + 3000;
    this.placePlayersAtSpawns();
    this.events.push({ message: "3 秒后开始比赛" });
  }

  countdownEndsAt = 0;

  tick(now = Date.now(), deltaSeconds = 1 / TICK_RATE): void {
    this.lastNow = now;
    if (this.phase === "countdown" && now >= this.countdownEndsAt) {
      this.startRound(now);
      return;
    }
    if (this.phase !== "round") {
      if (this.phase === "roundEnd" && now >= this.roundEndsAt) this.startRound(now);
      return;
    }

    const dt = clamp(deltaSeconds, 0, 0.1);
    this.updateFields(now);
    for (const player of this.players.values()) {
      if (!player.alive) continue;
      const input = now - (this.inputReceivedAt.get(player.id) ?? 0) <= 150
        ? this.inputs.get(player.id)
        : undefined;
      this.updatePlayer(player, input, now, dt);
    }
    this.updateProjectiles(now, dt);
    this.updateObjects(now);
    this.updateBots(now, dt);
    this.recordPositionHistory(now);
    this.checkRoundEnd(now);

    if (now - this.lastSnapshotAt >= 1000 / SNAPSHOT_RATE) {
      this.lastSnapshotAt = now;
    }
  }

  snapshot(players = [...this.players.values()], now = Date.now()): BattleSnapshot {
    return {
      phase: this.phase,
      botFillAt: this.phase === "lobby" ? this.botFillAt : undefined,
      round: this.round,
      scores: [...this.scores],
      countdownEndsAt: this.countdownEndsAt,
      roundEndsAt: this.roundEndsAt,
      serverTime: now,
      effects: [
        ...this.fields.map(field => ({ ...field, kind: "stasis" as const })),
        ...this.shots.filter(shot => shot.expiresAt > now).map(shot => ({ ...shot })),
        ...this.projectiles.map(projectile => ({
          id: projectile.id, kind: projectile.kind, team: projectile.team,
          x: projectile.x, y: projectile.y, radius: projectile.kind === "bomb" ? 8 : 5,
          endX: projectile.dx, endY: projectile.dy,
          ownerId: projectile.ownerId, sourceX: this.players.get(projectile.ownerId)?.x, sourceY: this.players.get(projectile.ownerId)?.y,
          stuck: projectile.dx === 0 && projectile.dy === 0,
          startedAt: projectile.startedAt, expiresAt: projectile.expiresAt
        }))
      ],
      objects: this.objects.filter(object => object.hp > 0 && object.expiresAt > now).map(object => ({ ...object })),
      combat: this.combat.filter(event => event.expiresAt > now).map(event => ({ ...event })),
      players: players.map(({ id, name, team, hero, x, y, aimAngle, hp, maxHp, alive, shield, revealedUntil, abilityCooldownUntil, tacticalCooldownUntil, abilityCharges, shieldUntil, slowUntil, ultimateUsed, ultimateUntil, connected, lastInputSeq }) => ({
        id, name, team, hero, x, y, aimAngle, hp, maxHp, alive, shield,
        revealedUntil, abilityCooldownUntil, tacticalCooldownUntil, abilityCharges, shieldUntil, slowUntil,
        ultimateUsed, ultimateUntil, connected, lastInputSeq
      }))
    };
  }

  filterSnapshotFor(snapshot: BattleSnapshot, viewerId: string): BattleSnapshot {
    const viewer = this.players.get(viewerId);
    if (!viewer) return { ...snapshot, players: [], effects: [], objects: [], combat: [] };
    if (snapshot.phase === "lobby") return snapshot;
    if (snapshot.phase === "countdown") {
      return { ...snapshot, players: snapshot.players.filter(player => player.team === viewer.team), effects: [], objects: [], combat: [] };
    }

    const teammates = [...this.players.values()].filter(player => player.team === viewer.team && player.alive);
    const visibleEnemies = [...this.players.values()].filter(player =>
      player.team !== viewer.team && player.alive &&
      (player.revealedUntil > snapshot.serverTime || teammates.some(teammate =>
        distance(teammate, player) <= VISION_RANGE && this.isVisible(teammate, player)))
    );
    const allowed = new Set([
      ...[...this.players.values()].filter(player => player.team === viewer.team).map(player => player.id),
      ...visibleEnemies.map(player => player.id)
    ]);
    const visibleEffects = snapshot.effects.filter(effect => effect.team === viewer.team || effect.ownerId === viewerId || teammates.some(teammate =>
      distance(teammate, effect) <= VISION_RANGE && (this.isVisible(teammate, effect) || ["blast", "scan", "shockwave", "bomb"].includes(effect.kind) && distance(teammate, effect) < effect.radius + 160)
    ));
    return {
      ...snapshot,
      effects: visibleEffects,
      combat: snapshot.combat.filter(event => event.team === viewer.team || event.targetId === viewerId || event.targetTeam === viewer.team || teammates.some(teammate =>
        distance(teammate, event) <= VISION_RANGE && this.isVisible(teammate, event))),
      objects: snapshot.objects.filter(object => object.team === viewer.team || teammates.some(teammate =>
        distance(teammate, object) <= VISION_RANGE && this.isVisible(teammate, object, object.id))),
      players: snapshot.players.filter(player => allowed.has(player.id))
    };
  }

  changeHero(id: string, hero: HeroId): boolean {
    const player = this.players.get(id);
    if (!player || this.phase !== "lobby" && this.phase !== "roundEnd" || !isHeroId(hero)) return false;
    player.hero = hero;
    player.maxHp = HEROES[hero].hp;
    player.hp = player.maxHp;
    player.alive = true;
    player.shield = 0;
    player.ultimateUsed = false;
    player.abilityCooldownUntil = 0;
    player.tacticalCooldownUntil = 0;
    player.abilityCharges = hero === "assault" ? 2 : 1;
    player.shieldUntil = 0;
    player.ultimateUntil = 0;
    player.slowUntil = 0;
    player.dashRecharges = [];
    player.fireLockedUntil = 0;
    for (const object of this.objects) if (object.ownerId === id) object.hp = 0;
    return true;
  }

  drainEvents(): BattleEvent[] {
    const current = this.events;
    this.events = [];
    return current;
  }

  isVisible(from: Vec2, to: Vec2, ignoredWallId?: string): boolean {
    return hasLineOfSight(from, to, this.highCovers(ignoredWallId));
  }

  private startRound(now: number): void {
    this.phase = "round";
    if (!this.replayRound) this.round += 1;
    this.replayRound = false;
    this.roundEndsAt = now + ROUND_DURATION_MS;
    this.fields.length = 0;
    this.shots.length = 0;
    this.objects.length = 0;
    this.projectiles.length = 0;
    this.combat.length = 0;
    this.botStates.clear();
    this.positionHistory.forEach(history => { history.length = 0; });
    this.placePlayersAtSpawns();
    for (const player of this.players.values()) {
      const hero = HEROES[player.hero];
      player.hp = hero.hp;
      player.maxHp = hero.hp;
      player.alive = true;
      player.shield = 0;
      player.revealedUntil = 0;
      player.abilityCooldownUntil = 0;
      player.tacticalCooldownUntil = 0;
      player.abilityCharges = player.hero === "assault" ? 2 : 1;
      player.shieldUntil = 0;
      player.ultimateUsed = false;
      player.fireReadyAt = now;
      player.previousAbility = false;
      player.previousUltimate = false;
      player.previousTactical = false;
      player.fireLockedUntil = 0;
      player.dashRecharges = [];
      player.trapHitUntil = 0;
      player.fenceHitUntil = 0;
      player.ultimateUntil = 0;
      player.slowUntil = 0;
      player.turnScale = 1;
    }
    this.inputs.clear();
    this.events.push({ message: `第 ${this.round} 回合开始` });
  }

  private placePlayersAtSpawns(): void {
    const teamIndex: Record<TeamId, number> = { 0: 0, 1: 0 };
    for (const player of this.players.values()) {
      const index = teamIndex[player.team];
      const spawn = SPAWNS[player.team][index % SPAWNS[player.team].length];
      teamIndex[player.team] += 1;
      player.x = spawn.x;
      player.y = spawn.y;
      player.aimAngle = player.team === 0 ? 0 : Math.PI;
    }
  }

  private updatePlayer(player: SimPlayer, input: PlayerInput | undefined, now: number, dt: number): void {
    if (player.shieldUntil <= now) player.shield = 0;
    if (player.hero === "assault") {
      player.dashRecharges = player.dashRecharges.filter(readyAt => readyAt > now);
      player.abilityCharges = 2 - player.dashRecharges.length;
      player.abilityCooldownUntil = player.dashRecharges[0] ?? 0;
    }
    if (!input) return;
    const hero = HEROES[player.hero];
    const inStaticField = this.fields.some(field => field.team !== player.team && distance(player, field) <= field.radius);
    const slow = now < player.slowUntil || inStaticField;
    player.turnScale = 1;
    const requestedAngle = normalizeAngle(input.aimAngle);
    player.aimAngle = requestedAngle;

    const movement = normalize(input.moveX, input.moveY);
    const ultimateSpeedScale = player.hero === "tank" && now < player.shieldUntil && player.shield > 0 ? 0.55 : 1;
    const botSpeedScale = player.bot ? BOT_BEHAVIOR[player.botDifficulty].moveSpeedScale : 1;
    const speedScale = (slow ? 0.4 : 1) * ultimateSpeedScale * botSpeedScale;
    const next = {
      x: player.x + movement.x * hero.moveSpeed * speedScale * dt,
      y: player.y + movement.y * hero.moveSpeed * speedScale * dt
    };
    this.movePlayer(player, next);

    if (player.bot) {
      const targetId = this.botStates.get(player.id)?.targetId;
      const target = targetId ? this.players.get(targetId) : undefined;
      if (!target?.alive || distance(player, target) > VISION_RANGE || !this.isVisible(player, target)) {
        this.botStates.delete(player.id);
        player.previousAbility = false;
        player.previousUltimate = false;
        player.previousTactical = false;
        return;
      }
    }

    const canAbility = player.hero === "assault" ? player.abilityCharges > 0
      : now >= player.abilityCooldownUntil || player.hero === "tank" && player.shieldUntil > now && player.shield > 0;
    if (input.abilityPressed && !player.previousAbility && canAbility) {
      this.activateAbility(player, movement, now, input.aimDistance);
    }
    const hasBeacon = player.hero === "assault" && this.objects.some(object => object.ownerId === player.id && object.kind === "beacon" && object.hp > 0 && object.expiresAt > now);
    if (input.tacticalPressed && !player.previousTactical && (now >= player.tacticalCooldownUntil || hasBeacon)) {
      this.activateTactical(player, movement, now);
    }
    if (input.ultimatePressed && !player.previousUltimate && !player.ultimateUsed) {
      this.activateUltimate(player, now, input.aimDistance);
    }
    if (input.firePressed && now >= player.fireReadyAt && now >= player.fireLockedUntil && !(player.hero === "tank" && player.shieldUntil > now && player.shield > 0)) this.fire(player, now);
    player.previousAbility = input.abilityPressed;
    player.previousUltimate = input.ultimatePressed;
    player.previousTactical = input.tacticalPressed;
  }

  private activateAbility(player: SimPlayer, movement: Vec2, now: number, aimDistance: number): void {
    const hero = HEROES[player.hero];
    player.abilityCooldownUntil = now + hero.abilityCooldownMs;
    this.recordFeedback(player, "cast", ({ assault: "折跃", tank: "推进盾", disruptor: "感应绊线", anchor: "磁力钩" })[player.hero], player, now);
    const direction = Math.hypot(movement.x, movement.y) > 0.01
      ? movement
      : { x: Math.cos(player.aimAngle), y: Math.sin(player.aimAngle) };
    if (player.hero === "assault") {
      player.abilityCharges -= 1;
      player.dashRecharges.push(now + 7000);
      player.abilityCooldownUntil = player.dashRecharges[0];
      const origin = { x: player.x, y: player.y };
      const destination = { x: player.x + direction.x * 160, y: player.y + direction.y * 160 };
      this.movePlayer(player, destination);
      player.fireLockedUntil = now + 150;
      this.shots.push({
        id: `dash-${player.id}-${now}`, kind: "dash", team: player.team,
        x: origin.x, y: origin.y, endX: player.x, endY: player.y, radius: 24,
        startedAt: now, expiresAt: now + 520
      });
      this.events.push({ message: `${player.name} 折跃`, team: player.team });
    } else if (player.hero === "tank") {
      if (player.shieldUntil > now && player.shield > 0) {
        player.shieldUntil = now;
        player.shield = 0;
      } else {
        player.shield = 150;
        player.shieldUntil = now + 3000;
      }
    } else if (player.hero === "disruptor") {
      const position = this.aimPosition(player, aimDistance, 300);
      const owned = this.objects.filter(object => object.ownerId === player.id && object.kind === "trap" && object.hp > 0);
      if (owned.length >= 2) owned[0].hp = 0;
      this.addObject(player, "trap", position, now + 500, now + 25000, 25, player.aimAngle + Math.PI / 2);
    } else {
      this.launchProjectile(player, "hook", now, 680, 460);
      player.fireLockedUntil = now + 220;
    }
  }

  private activateTactical(player: SimPlayer, movement: Vec2, now: number): void {
    this.recordFeedback(player, "cast", ({ assault: "回身信标", tank: "肩撞", disruptor: "脉冲扫描", anchor: "震退" })[player.hero], player, now);
    player.tacticalCooldownUntil = now + HEROES[player.hero].tacticalCooldownMs;
    if (player.hero === "assault") {
      const beacon = this.objects.find(object => object.ownerId === player.id && object.kind === "beacon" && object.hp > 0 && object.expiresAt > now);
      if (beacon) {
        if (this.isVisible(player, beacon)) {
          const origin = { x: player.x, y: player.y };
          this.movePlayer(player, beacon);
          this.shots.push({ id: `return-${player.id}-${now}`, kind: "dash", team: player.team,
            ...origin, endX: player.x, endY: player.y, radius: 24, startedAt: now, expiresAt: now + 520 });
        } else this.events.push({ message: "返回路线被高墙阻挡", team: player.team });
        beacon.hp = 0;
      } else this.addObject(player, "beacon", player, now, now + 3000, 25);
    } else if (player.hero === "tank") {
      const origin = { x: player.x, y: player.y };
      this.movePlayer(player, { x: player.x + Math.cos(player.aimAngle) * 130, y: player.y + Math.sin(player.aimAngle) * 130 });
      this.pushEnemies(player, 115, 85, 500, now);
      this.shots.push({ id: `charge-${player.id}-${now}`, kind: "dash", team: player.team,
        ...origin, endX: player.x, endY: player.y, radius: 30, startedAt: now, expiresAt: now + 450 });
    } else if (player.hero === "disruptor") {
      this.shots.push({
        id: `scan-${player.id}-${now}`, kind: "scan", team: player.team,
        x: player.x, y: player.y, endX: Math.cos(player.aimAngle), endY: Math.sin(player.aimAngle),
        radius: 480, startedAt: now, expiresAt: now + 680
      });
      for (const target of this.players.values()) {
        if (!target.alive || target.team === player.team) continue;
        const dx = target.x - player.x;
        const dy = target.y - player.y;
        const angle = Math.atan2(dy, dx);
        if (Math.hypot(dx, dy) <= 480 && Math.abs(angleDelta(player.aimAngle, angle)) <= Math.PI / 4) {
          target.revealedUntil = now + 3000;
          this.recordFeedback(player, "control", "已被扫描", target, now, target);
          this.shots.push({
            id: `reveal-${player.id}-${target.id}-${now}`, kind: "reveal", team: player.team,
            x: target.x, y: target.y, radius: 28, startedAt: now, expiresAt: now + 2200
          });
        }
      }
      this.events.push({ message: `${player.name} 脉冲扫描`, team: player.team });
    } else this.pushEnemies(player, 180, 105, 500, now);
  }

  private activateUltimate(player: SimPlayer, now: number, aimDistance: number): void {
    player.ultimateUsed = true;
    const hero = HEROES[player.hero];
    player.ultimateUntil = now + hero.ultimateDurationMs;
    const position = this.aimPosition(player, aimDistance, 420);
    if (player.hero === "assault") this.launchProjectile(player, "bomb", now, 580, 500);
    else if (player.hero === "tank") {
      const center = this.aimPosition(player, aimDistance, 300);
      let deployed = 0;
      for (const offset of [-32, 0, 32]) {
        const angle = player.aimAngle + Math.PI / 2;
        const point = { x: center.x + Math.cos(angle) * offset, y: center.y + Math.sin(angle) * offset };
        const rect = { x: point.x - 22, y: point.y - 22, width: 44, height: 44 };
        if ([...this.players.values()].some(target => distance(target, point) < 56) || MAP_RECTS.some(cover => rectsOverlap(rect, cover)) || point.x < 40 || point.x > WORLD_WIDTH - 40 || point.y < 40 || point.y > WORLD_HEIGHT - 40) continue;
        this.addObject(player, "wall", point, now + 700, now + 3700, 75);
        deployed += 1;
      }
      if (deployed === 0) { player.ultimateUsed = false; player.ultimateUntil = 0; this.events.push({ message: "此处没有足够空间部署断路壁", team: player.team }); return; }
    } else if (player.hero === "disruptor") {
      const group = `fence-${++this.nextObjectId}`;
      const vertices: Array<{x: number; y: number; angle: number}> = [];
      for (let index = 0; index < 3; index += 1) {
        const angle = -Math.PI / 2 + index * Math.PI * 2 / 3;
        const point = { x: clamp(position.x + Math.cos(angle) * 85, 25, WORLD_WIDTH - 25), y: clamp(position.y + Math.sin(angle) * 85, 25, WORLD_HEIGHT - 25) };
        if ([...MAP_RECTS, ...this.highCovers()].some(cover => point.x > cover.x - 16 && point.x < cover.x + cover.width + 16 && point.y > cover.y - 16 && point.y < cover.y + cover.height + 16)) {
          player.ultimateUsed = false; player.ultimateUntil = 0;
          this.events.push({ message: "围栏节点需要空旷位置，请调整鼠标落点", team: player.team });
          return;
        }
        vertices.push({ ...point, angle });
      }
      if (vertices.some((vertex, index) => !this.isVisible(vertex, vertices[(index + 1) % vertices.length]))) {
        player.ultimateUsed = false; player.ultimateUntil = 0;
        this.events.push({ message: "电子围栏不能穿过高墙，请调整落点", team: player.team });
        return;
      }
      for (const vertex of vertices) this.addObject(player, "node", vertex, now + 800, now + 4300, 30, vertex.angle, group);
    } else this.addObject(player, "well", position, now + 800, now + 3400, 70);
    this.recordFeedback(player, "cast", ({ assault: "追猎爆弹", tank: "断路壁", disruptor: "电子围栏", anchor: "重力绞盘" })[player.hero], player, now);
    this.events.push({ message: `${player.name} 启动${HEROES[player.hero].name}终极技能`, team: player.team });
  }

  private fire(player: SimPlayer, now: number): void {
    const hero = HEROES[player.hero];
    player.fireReadyAt = now + hero.fireCooldownMs;
    const kind = ({ assault: "bullet", tank: "pellet", disruptor: "slug", anchor: "bolt" } as const)[player.hero];
    for (let pellet = 0; pellet < hero.pellets; pellet += 1) {
      const offset = hero.pellets > 1 ? (pellet / (hero.pellets - 1) - 0.5) * hero.spreadRadians : 0;
      this.launchProjectile(player, kind, now, hero.projectileSpeed, hero.range, offset);
    }
    this.recordFeedback(player, "cast", WEAPON_NAMES[player.hero], player, now);
  }

  private recordFeedback(source: SimPlayer, kind: CombatFeedback["kind"], label: string, at: Vec2, now: number, target?: { id: string; team: TeamId }, amount = 0, shieldAmount = 0, from: Vec2 = source): CombatFeedback {
    const existing = (kind === "damage" || kind === "block") ? this.combat.find(event => event.kind === kind && event.startedAt === now && event.sourceId === source.id && event.targetId === target?.id && event.label === label) : undefined;
    if (existing) { existing.amount += amount; existing.shieldAmount += shieldAmount; return existing; }
    const event: CombatFeedback = { id: "combat-" + (++this.nextObjectId), kind, sourceId: source.id, sourceName: source.name,
      sourceHero: source.hero, team: source.team, targetId: target?.id, targetTeam: target?.team, label, x: at.x, y: at.y,
      amount, shieldAmount, fromX: from.x, fromY: from.y, startedAt: now, expiresAt: now + (kind === "damage" ? 4500 : 1300), lethal: false };
    this.combat.push(event);
    return event;
  }

  private applyDamage(source: SimPlayer, target: SimPlayer, amount: number, direction: Vec2, now: number, label = WEAPON_NAMES[source.hero], from: Vec2 = source): void {
    if (!target.alive) return;
    const shielded = target.hero === "tank" && now < target.shieldUntil && Math.abs(angleDelta(target.aimAngle, Math.atan2(-direction.y, -direction.x))) <= Math.PI / 3;
    const absorbed = shielded ? Math.min(target.shield, amount) : 0;
    target.shield -= absorbed;
    const lost = Math.min(target.hp, amount - absorbed);
    target.hp = Math.max(0, target.hp - lost);
    const event = this.recordFeedback(source, lost > 0 ? "damage" : "block", label, target, now, target, lost, absorbed, from);
    if (target.hp <= 0) {
      event.lethal = true;
      target.alive = false;
      target.shield = 0;
      target.shieldUntil = 0;
      this.events.push({ message: source.name + " 用" + label + "击倒 " + target.name, team: source.team });
    }
  }

  private movePlayer(player: SimPlayer, destination: Vec2): void {
    const x = clamp(destination.x, 20, WORLD_WIDTH - 20);
    const y = clamp(destination.y, 20, WORLD_HEIGHT - 20);
    const walls: MapRect[] = this.objects.filter(object => object.kind === "wall" && object.hp > 0 && object.activeAt <= this.lastNow && object.expiresAt > this.lastNow)
      .map(wall => ({ x: wall.x - 22, y: wall.y - 22, width: 44, height: 44, kind: "high" }));
    const resolved = resolvePlayerPosition({ x: player.x, y: player.y }, { x, y }, [...MAP_RECTS, ...walls]);
    player.x = resolved.x;
    player.y = resolved.y;
  }

  private highCovers(ignoredWallId?: string): MapRect[] {
    return [...MAP_RECTS.filter(rect => rect.kind === "high"), ...this.objects
      .filter(object => object.kind === "wall" && object.id !== ignoredWallId && object.hp > 0 && object.activeAt <= this.lastNow && object.expiresAt > this.lastNow)
      .map(wall => ({ x: wall.x - 22, y: wall.y - 22, width: 44, height: 44, kind: "high" as const }))];
  }

  private addObject(player: SimPlayer, kind: ArenaObject["kind"], position: Vec2, activeAt: number, expiresAt: number, hp: number, angle = 0, groupId = ""): ArenaObject {
    const object: ArenaObject = { id: `object-${++this.nextObjectId}`, ownerId: player.id, team: player.team, kind,
      x: position.x, y: position.y, hp, maxHp: hp, angle, activeAt, expiresAt, groupId };
    this.objects.push(object);
    return object;
  }

  private aimPosition(player: SimPlayer, requested: number, maximum: number): Vec2 {
    const direction = { x: Math.cos(player.aimAngle), y: Math.sin(player.aimAngle) };
    let range = clamp(requested, 60, maximum);
    for (const cover of this.highCovers()) {
      const hit = rayRect(player, direction, range, cover);
      if (hit !== null) range = Math.min(range, Math.max(0, hit - 30));
    }
    let position: Vec2;
    do {
      position = { x: clamp(player.x + direction.x * range, 25, WORLD_WIDTH - 25), y: clamp(player.y + direction.y * range, 25, WORLD_HEIGHT - 25) };
      const occupied = MAP_RECTS.some(cover => position.x > cover.x - 16 && position.x < cover.x + cover.width + 16 && position.y > cover.y - 16 && position.y < cover.y + cover.height + 16);
      if (!occupied || range === 0) return position;
      range = Math.max(0, range - 10);
    } while (true);
  }

  private pushEnemies(player: SimPlayer, range: number, force: number, slowMs: number, now: number): void {
    for (const target of this.players.values()) {
      if (!target.alive || target.team === player.team || !this.isVisible(player, target)) continue;
      const dx = target.x - player.x, dy = target.y - player.y, length = Math.hypot(dx, dy);
      const forward = (dx * Math.cos(player.aimAngle) + dy * Math.sin(player.aimAngle)) / Math.max(1, length);
      if (length <= range && forward >= TANK_SHOCKWAVE_FORWARD_DOT) {
        const origin = { x: target.x, y: target.y };
        target.slowUntil = now + slowMs;
        const direction = normalize(dx, dy);
        this.movePlayer(target, { x: target.x + direction.x * force, y: target.y + direction.y * force });
        this.recordFeedback(player, "control", player.hero === "tank" ? "肩撞 · 击退" : "震退", origin, now, target);
      }
    }
    this.shots.push({ id: `push-${player.id}-${now}`, kind: "shockwave", team: player.team,
      x: player.x, y: player.y, endX: player.x + Math.cos(player.aimAngle) * range,
      endY: player.y + Math.sin(player.aimAngle) * range, radius: range, startedAt: now, expiresAt: now + 500 });
  }

  private launchProjectile(player: SimPlayer, kind: Projectile["kind"], now: number, speed: number, range: number, offset = 0): void {
    this.projectiles.push({ id: `${kind}-${++this.nextObjectId}`, ownerId: player.id, team: player.team, kind,
      x: player.x, y: player.y, startX: player.x, startY: player.y, dx: Math.cos(player.aimAngle + offset) * speed, dy: Math.sin(player.aimAngle + offset) * speed,
      damage: kind === "hook" ? 0 : kind === "bomb" ? 45 : HEROES[player.hero].damage,
      label: kind === "hook" ? "磁力钩" : kind === "bomb" ? "追猎爆弹" : WEAPON_NAMES[player.hero],
      travelled: 0, damageScale: 1, range, startedAt: now, expiresAt: now + (kind === "bomb" ? 1800 : range / speed * 1000 + 100) });
  }

  private interceptShield(team: TeamId, origin: Vec2, direction: Vec2, maxDistance: number, now: number): { player: SimPlayer; distance: number } | null {
    let nearest: { player: SimPlayer; distance: number } | null = null;
    for (const target of this.players.values()) {
      if (!target.alive || target.team === team || target.hero !== "tank" || target.shieldUntil <= now || target.shield <= 0) continue;
      const hit = rayArc(origin, direction, target, 55, target.aimAngle, Math.PI / 3, maxDistance);
      if (hit !== null && hit <= maxDistance && (!nearest || hit < nearest.distance)) nearest = { player: target, distance: hit };
    }
    return nearest;
  }

  private updateProjectiles(now: number, dt: number): void {
    for (let index = this.projectiles.length - 1; index >= 0; index -= 1) {
      const projectile = this.projectiles[index];
      const owner = this.players.get(projectile.ownerId);
      if (!owner) { this.projectiles.splice(index, 1); continue; }
      if (projectile.attachedId) {
        const target = this.players.get(projectile.attachedId);
        if (target?.alive) { projectile.x = target.x; projectile.y = target.y; }
      }
      if (now >= projectile.expiresAt) {
        if (projectile.kind === "bomb") {
          for (const target of this.players.values()) {
            if (target.alive && target.team !== projectile.team && distance(target, projectile) <= 105 && this.isVisible(projectile, target)) {
              this.applyDamage(owner, target, 45, normalize(target.x - projectile.x, target.y - projectile.y), now, projectile.label, projectile);
            }
          }
          this.shots.push({ id: `blast-${projectile.id}`, kind: "blast", team: projectile.team,
            x: projectile.x, y: projectile.y, radius: 105, startedAt: now, expiresAt: now + 500 });
        }
        this.projectiles.splice(index, 1);
        continue;
      }
      const speed = Math.hypot(projectile.dx, projectile.dy);
      if (speed === 0) continue;
      const direction = normalize(projectile.dx, projectile.dy);
      const travel = Math.min(speed * dt, projectile.range - projectile.travelled);
      let hitAt = travel;
      let stop = travel <= 0;
      for (const cover of this.highCovers()) {
        const hit = rayRect(projectile, direction, travel, cover);
        if (hit !== null && hit <= hitAt) { hitAt = hit; stop = true; }
      }
      let objectHit: ArenaObject | undefined;
      let targetHit: SimPlayer | undefined;
      for (const object of this.objects) {
        if (object.team === projectile.team || object.hp <= 0 || object.expiresAt <= now) continue;
        if (object.kind === "wall" && object.activeAt > now) continue;
        const hit = object.kind === "wall"
          ? rayRect(projectile, direction, hitAt, { x: object.x - 22, y: object.y - 22, width: 44, height: 44, kind: "high" })
          : rayCircle(projectile, direction, object, 15);
        if (hit !== null && hit <= hitAt) { hitAt = hit; objectHit = object; targetHit = undefined; stop = true; }
      }
      for (const target of this.players.values()) {
        if (!target.alive || target.team === projectile.team) continue;
        const hit = rayCircle(projectile, direction, target, 23);
        if (hit !== null && hit <= hitAt) { hitAt = hit; targetHit = target; objectHit = undefined; stop = true; }
      }
      const shield = this.interceptShield(projectile.team, projectile, direction, hitAt, now);
      if (shield) hitAt = shield.distance;
      const damagingBullet = !["hook", "bomb"].includes(projectile.kind);
      if (damagingBullet && MAP_RECTS.some(cover => cover.kind === "low" && rayRect(projectile, direction, hitAt, cover) !== null)) projectile.damageScale = 0.5;
      if (shield) {
        const amount = Math.min(shield.player.shield, damagingBullet ? projectile.damage * projectile.damageScale : 15);
        shield.player.shield = Math.max(0, shield.player.shield - amount);
        this.recordFeedback(owner, "block", projectile.label, { x: projectile.x + direction.x * hitAt, y: projectile.y + direction.y * hitAt }, now, shield.player, 0, amount, projectile);
        stop = true; targetHit = undefined; objectHit = undefined;
      }
      projectile.x += direction.x * hitAt;
      projectile.y += direction.y * hitAt;
      projectile.travelled += hitAt;
      if (projectile.travelled >= projectile.range) stop = true;
      if (stop) {
        if (projectile.kind !== "bomb" || projectile.attachedId) this.shots.push({
          id: `trail-${projectile.id}-${now}`, kind: "shot", team: projectile.team, ownerId: projectile.ownerId,
          x: projectile.startX, y: projectile.startY, endX: projectile.x, endY: projectile.y,
          radius: 0, startedAt: now, expiresAt: now + 180
        });
        const damage = projectile.damage * projectile.damageScale * (projectile.kind === "bullet" && projectile.travelled > 350 ? 0.55 : 1);
        if (objectHit && projectile.kind !== "bomb") {
          objectHit.hp -= damagingBullet ? damage : 15;
          this.recordFeedback(owner, objectHit.hp <= 0 ? "destroy" : "impact", objectHit.hp <= 0 ? "装置摧毁" : "装置命中", projectile, now);
        } else if (!targetHit && !shield) this.recordFeedback(owner, "impact", "弹着", projectile, now);
        if (targetHit && projectile.kind === "hook") {
          const pull = normalize(owner.x - targetHit.x, owner.y - targetHit.y);
          const pullDistance = clamp(distance(owner, targetHit) - 65, 0, 180);
          this.movePlayer(targetHit, { x: targetHit.x + pull.x * pullDistance, y: targetHit.y + pull.y * pullDistance });
          targetHit.slowUntil = now + 350;
          this.recordFeedback(owner, "control", "磁力钩 · 拉拽", targetHit, now, targetHit);
          this.shots.push({ id: `chain-${projectile.id}`, kind: "shot", team: owner.team, x: owner.x, y: owner.y,
            endX: targetHit.x, endY: targetHit.y, radius: 0, startedAt: now, expiresAt: now + 300 });
        } else if (targetHit && damagingBullet) this.applyDamage(owner, targetHit, damage, direction, now, projectile.label, { x: projectile.startX, y: projectile.startY });
        if (projectile.kind === "bomb") {
          if (!targetHit) { projectile.x -= direction.x * 2; projectile.y -= direction.y * 2; }
          projectile.dx = 0; projectile.dy = 0;
          projectile.attachedId = targetHit?.id;
          projectile.expiresAt = now + 800;
          if (targetHit) this.recordFeedback(owner, "control", "爆弹黏附 · 即将爆炸", targetHit, now, targetHit);
        } else this.projectiles.splice(index, 1);
      }
    }
  }

  private updateObjects(now: number): void {
    for (const object of this.objects) {
      if (object.hp <= 0 || object.expiresAt <= now) continue;
      if (object.kind === "wall" && object.activeAt <= now && object.groupId !== "raised") {
        if ([...this.players.values()].some(player => player.alive && Math.abs(player.x - object.x) < 42 && Math.abs(player.y - object.y) < 42)) {
          object.hp = 0;
          continue;
        }
        object.groupId = "raised";
      }
      if (object.activeAt > now) continue;
      if (object.kind === "trap") {
        const a = { x: object.x - Math.cos(object.angle) * 65, y: object.y - Math.sin(object.angle) * 65 };
        const b = { x: object.x + Math.cos(object.angle) * 65, y: object.y + Math.sin(object.angle) * 65 };
        for (const target of this.players.values()) {
          if (!target.alive || target.team === object.team || now < target.trapHitUntil || !this.isVisible(object, target)) continue;
          if (distanceToSegment(target, a, b) <= 21) {
            target.slowUntil = now + 1000; target.revealedUntil = now + 2000; target.trapHitUntil = now + 1200;
            object.hp = 0;
            const owner = this.players.get(object.ownerId);
            if (owner) this.recordFeedback(owner, "control", "绊线触发 · 减速", target, now, target, 0, 0, object);
            this.shots.push({ id: `trap-hit-${object.id}`, kind: "reveal", team: object.team,
              x: target.x, y: target.y, radius: 30, startedAt: now, expiresAt: now + 900 });
            break;
          }
        }
      } else if (object.kind === "well") {
        const owner = this.players.get(object.ownerId);
        for (const target of this.players.values()) {
          if (!target.alive || target.team === object.team || distance(target, object) > 160 || !this.isVisible(object, target)) continue;
          if (object.groupId !== "triggered") {
            const pull = normalize(object.x - target.x, object.y - target.y);
            this.movePlayer(target, { x: target.x + pull.x * Math.min(100, distance(target, object)), y: target.y + pull.y * Math.min(100, distance(target, object)) });
            if (owner) {
              this.recordFeedback(owner, "control", "重力绞盘 · 牵引", target, now, target, 0, 0, object);
              this.applyDamage(owner, target, 12, { x: -pull.x, y: -pull.y }, now, "重力绞盘", object);
            }
          }
          target.slowUntil = Math.max(target.slowUntil, now + 90);
        }
        object.groupId = "triggered";
      } else if (object.kind === "node") {
        for (const other of this.objects) {
          if (other.kind !== "node" || other.hp <= 0 || other.expiresAt <= now || other.groupId !== object.groupId || other.id <= object.id || !this.isVisible(object, other)) continue;
          for (const target of this.players.values()) {
            if (!target.alive || target.team === object.team || now < target.fenceHitUntil || distanceToSegment(target, object, other) > 20 || !this.isVisible(object, target)) continue;
            target.slowUntil = now + 550; target.fenceHitUntil = now + 1000;
            const owner = this.players.get(object.ownerId);
            if (owner) this.applyDamage(owner, target, 18, normalize(target.x - object.x, target.y - object.y), now, "电子围栏", object);
          }
        }
      }
    }
    for (let index = this.objects.length - 1; index >= 0; index -= 1) if (this.objects[index].hp <= 0 || this.objects[index].expiresAt <= now) this.objects.splice(index, 1);
  }

  private updateFields(now: number): void {
    for (let i = this.combat.length - 1; i >= 0; i -= 1) if (this.combat[i].expiresAt <= now) this.combat.splice(i, 1);
    for (let i = this.fields.length - 1; i >= 0; i -= 1) {
      if (this.fields[i].expiresAt <= now) this.fields.splice(i, 1);
    }
    for (let i = this.shots.length - 1; i >= 0; i -= 1) {
      if (this.shots[i].expiresAt <= now) this.shots.splice(i, 1);
    }
  }

  private recordPositionHistory(now: number): void {
    for (const player of this.players.values()) {
      const history = this.positionHistory.get(player.id) ?? [];
      history.push({ time: now, x: player.x, y: player.y });
      while (history.length > 1 && now - history[0].time > 150) history.shift();
      this.positionHistory.set(player.id, history);
    }
  }

  private positionAt(id: string, time: number): Vec2 | null {
    const history = this.positionHistory.get(id);
    if (!history?.length) return null;
    const requestedTime = clamp(time, history[0].time, history[history.length - 1].time);
    let nextIndex = history.findIndex(position => position.time >= requestedTime);
    if (nextIndex < 0) nextIndex = history.length - 1;
    const next = history[nextIndex];
    const previous = history[Math.max(0, nextIndex - 1)];
    if (next.time === previous.time) return { x: next.x, y: next.y };
    const amount = clamp((requestedTime - previous.time) / (next.time - previous.time), 0, 1);
    return { x: previous.x + (next.x - previous.x) * amount, y: previous.y + (next.y - previous.y) * amount };
  }

  private updateBots(now: number, dt: number): void {
    const bots = [...this.players.values()].filter(player => player.bot && player.alive);
    for (const bot of bots) {
      const behavior = BOT_BEHAVIOR[bot.botDifficulty];
      const targets = [...this.players.values()]
        .filter(target => target.alive && target.team !== bot.team &&
          distance(bot, target) <= VISION_RANGE && this.isVisible(bot, target))
        .sort((a, b) => distance(bot, a) - distance(bot, b));
      let state = this.botStates.get(bot.id);
      const target = targets.find(candidate => candidate.id === state?.targetId) ?? targets[0];
      if (!target) {
        this.botStates.delete(bot.id);
        const movement = distance(bot, { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 }) > 80
          ? normalize(WORLD_WIDTH / 2 - bot.x, WORLD_HEIGHT / 2 - bot.y)
          : { x: 0, y: 0 };
        this.inputs.set(bot.id, {
          protocolVersion: PROTOCOL_VERSION, seq: bot.lastInputSeq + 1, clientTime: now,
          moveX: movement.x, moveY: movement.y, aimAngle: bot.aimAngle,
          aimDistance: 240, firePressed: false, abilityPressed: false, tacticalPressed: false, ultimatePressed: false
        });
        this.inputReceivedAt.set(bot.id, now);
        continue;
      }
      if (!state || state.targetId !== target.id) {
        state = { targetId: target.id, spottedAt: now, nextAimAt: now, aimAngle: bot.aimAngle };
        this.botStates.set(bot.id, state);
      }
      const dx = target.x - bot.x;
      const dy = target.y - bot.y;
      const range = distance(bot, target);
      if (now >= state.nextAimAt) {
        state.aimAngle = normalizeAngle(Math.atan2(dy, dx) + (Math.random() * 2 - 1) * behavior.aimError);
        state.nextAimAt = now + behavior.aimRefreshMs;
      }
      const idealRange = bot.hero === "tank" ? 170 : bot.hero === "anchor" ? 280 : 340;
      const movement = normalize(
        range < idealRange ? -dx + dy * 0.25 : dx,
        range < idealRange ? -dy - dx * 0.25 : dy
      );
      const aim = bot.aimAngle + clamp(angleDelta(bot.aimAngle, state.aimAngle), -behavior.turnSpeed * dt, behavior.turnSpeed * dt);
      const contactMs = now - state.spottedAt;
      const firingMs = contactMs - behavior.reactionMs;
      const inBurst = firingMs >= 0 && firingMs % (behavior.burstMs + behavior.pauseMs) < behavior.burstMs;
      const aligned = Math.abs(angleDelta(bot.aimAngle, state.aimAngle)) < 0.25;
      const returnBeacon = bot.hero === "assault" && bot.hp < bot.maxHp * 0.7 && this.objects.some(object => object.ownerId === bot.id && object.kind === "beacon" && object.hp > 0 && object.expiresAt - now < 1900);
      this.inputs.set(bot.id, {
        protocolVersion: PROTOCOL_VERSION, seq: bot.lastInputSeq + 1, clientTime: now, moveX: movement.x, moveY: movement.y, aimAngle: aim,
        aimDistance: clamp(range, 60, 420),
        firePressed: inBurst && aligned && range <= HEROES[bot.hero].range,
        abilityPressed: contactMs >= behavior.abilityDelayMs && (bot.hero === "anchor" ? aligned && range < 460 : range < idealRange * 1.5) && now >= bot.abilityCooldownUntil,
        tacticalPressed: returnBeacon || contactMs >= behavior.abilityDelayMs + 700 && now >= bot.tacticalCooldownUntil && (bot.hero === "assault" || range < (bot.hero === "disruptor" ? 480 : 180)),
        ultimatePressed: contactMs >= behavior.ultimateDelayMs && !bot.ultimateUsed && range < idealRange
      });
      this.inputReceivedAt.set(bot.id, now);
    }
  }

  private checkRoundEnd(now: number): void {
    if (this.phase !== "round") return;
    const alive = ([0, 1] as TeamId[]).map(team => [...this.players.values()].filter(player => player.team === team && player.alive));
    let winner: TeamId | null = null;
    if (!alive[0].length && !alive[1].length) {
      this.phase = "roundEnd";
      this.roundEndsAt = now + 6000;
      this.replayRound = true;
      this.events.push({ message: "双方同时倒下，重赛本回合" });
      return;
    }
    if (!alive[0].length) winner = 1;
    else if (!alive[1].length) winner = 0;
    if (winner === null && this.phase === "round" && now >= this.roundEndsAt) {
      const health = alive.map(team => team.reduce((sum, player) => sum + player.hp, 0));
      if (health[0] > health[1]) winner = 0;
      else if (health[1] > health[0]) winner = 1;
      else {
        this.phase = "roundEnd";
        this.roundEndsAt = now + 6000;
        this.replayRound = true;
        this.events.push({ message: "时间到，双方血量相同，重赛本回合" });
        return;
      }
    }
    if (winner !== null) {
      this.scores[winner] += 1;
      this.phase = this.scores[winner] >= MATCH_WINS ? "matchEnd" : "roundEnd";
      this.roundEndsAt = now + 6000;
      this.events.push({ message: winner === 0 ? "蓝队赢下回合" : "红队赢下回合" });
      if (this.phase === "matchEnd") this.events.push({ message: winner === 0 ? "蓝队赢得比赛" : "红队赢得比赛" });
    }
  }
}

export function hasLineOfSight(from: Vec2, to: Vec2, covers: MapRect[] = MAP_RECTS): boolean {
  return !covers.some(rect => rect.kind === "high" && rayRect(from, normalize(to.x - from.x, to.y - from.y), distance(from, to), rect) !== null);
}

function normalizeAngle(angle: number): number {
  let value = angle % (Math.PI * 2);
  if (value > Math.PI) value -= Math.PI * 2;
  if (value < -Math.PI) value += Math.PI * 2;
  return value;
}

function angleDelta(from: number, to: number): number {
  return normalizeAngle(to - from);
}

function rayCircle(origin: Vec2, direction: Vec2, center: Vec2, radius: number): number | null {
  const x = center.x - origin.x, y = center.y - origin.y;
  const along = x * direction.x + y * direction.y;
  const perpendicularSquared = x * x + y * y - along * along;
  if (perpendicularSquared > radius * radius || along < -radius) return null;
  return Math.max(0, along - Math.sqrt(Math.max(0, radius * radius - perpendicularSquared)));
}

function rayArc(origin: Vec2, direction: Vec2, center: Vec2, radius: number, facing: number, halfAngle: number, maxDistance: number): number | null {
  const x = center.x - origin.x, y = center.y - origin.y;
  const along = x * direction.x + y * direction.y;
  const discriminant = radius * radius - (x * x + y * y - along * along);
  if (discriminant < 0) return null;
  const offset = Math.sqrt(discriminant);
  for (const candidate of [along - offset, along + offset]) {
    if (candidate < 0 || candidate > maxDistance) continue;
    const angle = Math.atan2(origin.y + direction.y * candidate - center.y, origin.x + direction.x * candidate - center.x);
    if (Math.abs(angleDelta(facing, angle)) <= halfAngle) return candidate;
  }
  return null;
}

function distanceToSegment(point: Vec2, a: Vec2, b: Vec2): number {
  const dx = b.x - a.x, dy = b.y - a.y;
  const amount = clamp(((point.x - a.x) * dx + (point.y - a.y) * dy) / Math.max(1, dx * dx + dy * dy), 0, 1);
  return Math.hypot(point.x - a.x - dx * amount, point.y - a.y - dy * amount);
}

function rectsOverlap(a: {x: number; y: number; width: number; height: number}, b: {x: number; y: number; width: number; height: number}): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

function rayRect(origin: Vec2, direction: Vec2, maxDistance: number, rect: MapRect): number | null {
  const xSlab = axisSlab(origin.x, direction.x, rect.x, rect.x + rect.width);
  const ySlab = axisSlab(origin.y, direction.y, rect.y, rect.y + rect.height);
  if (!xSlab || !ySlab) return null;
  const near = Math.max(xSlab[0], ySlab[0]);
  const far = Math.min(xSlab[1], ySlab[1]);
  if (far < Math.max(near, 0) || near > maxDistance) return null;
  return Math.max(0, near);
}

function axisSlab(origin: number, direction: number, min: number, max: number): [number, number] | null {
  if (Math.abs(direction) < 1e-8) return origin >= min && origin <= max ? [-Infinity, Infinity] : null;
  const first = (min - origin) / direction;
  const second = (max - origin) / direction;
  return [Math.min(first, second), Math.max(first, second)];
}

function resolveMovement(origin: Vec2, destination: Vec2, covers: MapRect[]): Vec2 {
  let x = destination.x;
  let y = origin.y;
  for (const rect of covers) {
    const nearestX = clamp(x, rect.x, rect.x + rect.width);
    const nearestY = clamp(y, rect.y, rect.y + rect.height);
    if ((x - nearestX) ** 2 + (y - nearestY) ** 2 < 20 ** 2) x = origin.x;
  }
  y = destination.y;
  for (const rect of covers) {
    const nearestX = clamp(x, rect.x, rect.x + rect.width);
    const nearestY = clamp(y, rect.y, rect.y + rect.height);
    if ((x - nearestX) ** 2 + (y - nearestY) ** 2 < 20 ** 2) y = origin.y;
  }
  return {
    x: clamp(x, 20, WORLD_WIDTH - 20),
    y: clamp(y, 20, WORLD_HEIGHT - 20)
  };
}

export function resolvePlayerPosition(origin: Vec2, destination: Vec2, covers: MapRect[] = MAP_RECTS): Vec2 {
  const steps = Math.max(1, Math.ceil(distance(origin, destination) / 10));
  const increment = { x: (destination.x - origin.x) / steps, y: (destination.y - origin.y) / steps };
  let current = origin;
  for (let step = 1; step <= steps; step += 1) {
    const desired = {
      x: current.x + increment.x,
      y: current.y + increment.y
    };
    const resolved = resolveMovement(current, desired, covers);
    if (Math.abs(resolved.x - desired.x) > 0.01 && Math.abs(resolved.y - desired.y) > 0.01) break;
    current = resolved;
  }
  return current;
}
