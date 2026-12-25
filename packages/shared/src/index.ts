import { Navigation } from "./navigation.js";
import { CONTROL, ControlMatch, ZONES, type ControlState } from "./control.js";
export { CONTROL, ZONES, type ControlState, type ZoneState } from "./control.js";
import { ARENAS, MODES, HEALTH_PACKS, isPit, type ArenaLayout, type MapRect, type MatchMode } from "./arenas.js";
export * from "./arenas.js";

export const PROTOCOL_VERSION = 19;
export const DEFAULT_HERO: HeroId = "assault";
export const DEFAULT_MATCH_MODE: MatchMode = "5v5";
export const BOT_FILL_WAIT_MS = 60_000;
export const TICK_RATE = 30;
export const SNAPSHOT_RATE = 15;
export const VISION_RANGE = 900;
export const ROUND_DURATION_MS = 105_000;
export const ROUND_OUTCOME_MS = 1_450;
// Between rounds, this window starts after the outcome animation.
export const INTERMISSION_MS = 15_000;
export const MATCH_WINS = 5;
export const TANK_SHOCKWAVE_FORWARD_DOT = 0.6;
export const ULTIMATE_ENERGY = {
  max: 100, perSecond: { "2v2": 1.8, "5v5": 1.05 }, damage: .033, shield: .022, healing: .045, skillHit: 1.25
} as const;
export const RESCUE = { window: 4000, grace: 750, distance: 86, standard: 1600, medic: 850, health: .35, protection: 1500 } as const;
export const isFrontline = (hero: HeroId) => hero === "tank" || hero === "anchor";
export const isSupport = (hero: HeroId) => hero === "medic" || hero === "escort";

// Extra health and lower damage compensate for the extra attackers in 5v5.
const MODE_BALANCE = {
  "2v2": { hpScale: 1.2, damageScale: .9, healingScale: 1, supportCooldownScale: 1 },
  "5v5": { hpScale: 1.28, damageScale: .56, healingScale: 1.4, supportCooldownScale: 0.8 }
} as const satisfies Record<MatchMode, {
  hpScale: number;
  damageScale: number;
  healingScale: number;
  supportCooldownScale: number;
}>;

const FOCUS_FIRE_WINDOW_MS = 1000;
const FOCUS_FIRE_FALLOFF = 0.75;

export const HERO_IDS = ["assault", "tank", "disruptor", "anchor", "medic", "escort", "jammer", "siege"] as const;
export type HeroId = typeof HERO_IDS[number];
export type BotDifficulty = "easy" | "normal" | "hard";
export type TeamId = 0 | 1;
export type MatchPhase =
  | "lobby"
  | "heroSelect"
  | "round"
  | "roundEnd"
  | "matchEnd";

export function isPickingHeroes(phase: MatchPhase): boolean {
  return phase === "heroSelect" || phase === "roundEnd";
}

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
  downedUntil?: number;
  rescueProgress?: number;
  respawnAt?: number;
  protectedUntil?: number;
  rallyUntil?: number;
  markedUntil?: number;
  shield: number;
  guard: number;
  guardUntil: number;
  healingReducedUntil: number;
  revealedUntil: number;
  abilityCooldownUntil: number;
  tacticalCooldownUntil: number;
  abilityCharges: number;
  shieldUntil: number;
  slowUntil: number;
  ultimateEnergy: number;
  ultimateUntil: number;
  connected: boolean;
  roundReady?: boolean;
  lastInputSeq: number;
}

export function canUseUltimate(player: PlayerSnapshot): boolean {
  return player.alive && player.ultimateEnergy >= ULTIMATE_ENERGY.max;
}

export interface RoundChoice {
  roundEndsAt: number;
  hero: HeroId;
  ready: boolean;
}

export interface MatchResult {
  durationMs: number;
  roundWinners: TeamId[];
  players: (Pick<SimulationPlayer, "id" | "name" | "hero" | "team" | "bot"> & CombatStats)[];
}

interface CombatStats {
  kills: number;
  deaths: number;
  damage: number;
  healing: number;
  blocked: number;
  rescues: number;
}

export interface BattleSnapshot {
  mode: MatchMode;
  control?: ControlState;
  packReadyAt: number[];
  phase: MatchPhase;
  result?: MatchResult;
  roundWinner?: TeamId | null;
  roundOutcomeEndsAt?: number;
  roundReady?: { count: number; total: number };
  botFillAt?: number;
  round: number;
  scores: [number, number];
  roundEndsAt: number;
  serverTime: number;
  players: PlayerSnapshot[];
  effects: ActiveEffect[];
  objects: ArenaObject[];
  combat: CombatFeedback[];
}

export interface RoomOptions {
  mode?: MatchMode;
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
  kind: "stasis" | "shot" | "dash" | "shockwave" | "scan" | "reveal" | "hook" | "bolt" | "bomb" | "blast" | "bullet" | "pellet" | "slug" | "debris" | "jamDart" | "repair" | "purge" | "guard" | "surge" | "mortar";
  variant?: "recall" | "charge" | "repulse" | "chain" | "trap" | "artillery";
  team: TeamId;
  x: number;
  y: number;
  radius: number;
  endX?: number;
  endY?: number;
  startedAt: number;
  expiresAt: number;
  ownerId?: string;
  targetId?: string;
  sourceX?: number;
  sourceY?: number;
  stuck?: boolean;
}

export interface CombatFeedback extends Vec2 {
  id: string;
  kind: "cast" | "damage" | "block" | "impact" | "control" | "destroy" | "heal";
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
  victim?: { name: string; hero: HeroId };
}

export const WEAPON_NAMES: Record<HeroId, string> = {
  assault: "脉冲短枪", tank: "破阵霰弹", disruptor: "信标步枪", anchor: "铆钉",
  medic: "光针手枪", escort: "棱光卡宾枪", jammer: "离子步枪", siege: "热钉炮"
};

export const SKILL_NAMES: Record<HeroId, readonly [string, string, string]> = {
  assault: ["折跃", "回身信标", "追猎爆弹"], tank: ["推进盾", "肩撞", "断路壁"],
  disruptor: ["感应绊线", "脉冲扫描", "电子围栏"], anchor: ["磁力钩", "震退", "重力绞盘"],
  medic: ["修复束", "净化脉冲", "修复阵"], escort: ["护航甲", "拦截幕", "共振护航"],
  jammer: ["抑疗镖", "破盾脉冲", "静频塔"], siege: ["熔击弹", "反推滑步", "轨道齐射"]
};

// Shared by the simulation, tooltips and touch aiming.
export const SKILL_RULES = {
  medic: { basicHeal: 10, basicHealReach: 360, heal: 26, healReach: 400, cleanseReach: 180, stationDelay: 450, stationReach: 335, stationRadius: 145, stationHeal: 10, stationHp: 70, stationPulses: 6 },
  escort: { basicHeal: 8, basicHealReach: 330, guard: 32, guardReach: 345, guardMs: 2200, screenDelay: 240, screenReach: 255, screenHp: 52, screenHalf: 51, screenMs: 3000, rally: 48, rallyReach: 230, rallyMs: 4500 },
  jammer: { dartReach: 465, dartDamage: 13, inhibitMs: 2800, healScale: .4, pulseReach: 215, shieldDrain: 43, towerDelay: 850, towerReach: 345, towerRadius: 145, towerHp: 62, towerDrain: 13 },
  siege: { reach: 430, radius: 73, warningMs: 750, damage: 30, deviceDamage: 54, retreat: 108, salvoSpread: .24, salvoReach: 465, salvoRadius: 65, salvoDamage: 22, salvoDeviceDamage: 34 }
} as const;

export function aimOffset(origin: Vec2 & { aimAngle: number }, target: Vec2): number {
  return Math.abs(angleDelta(origin.aimAngle, Math.atan2(target.y - origin.y, target.x - origin.x)));
}

export function inSupportAim(origin: Vec2 & { aimAngle: number }, ally: Vec2, reach: number): boolean {
  const direction = { x: Math.cos(origin.aimAngle), y: Math.sin(origin.aimAngle) };
  return distance(origin, ally) <= reach && rayCircle(origin, direction, ally, 35) !== null;
}

export function screenEnds(screen: Vec2 & { angle: number }): [Vec2, Vec2] {
  const dx = -Math.sin(screen.angle) * SKILL_RULES.escort.screenHalf;
  const dy = Math.cos(screen.angle) * SKILL_RULES.escort.screenHalf;
  return [{ x: screen.x - dx, y: screen.y - dy }, { x: screen.x + dx, y: screen.y + dy }];
}

export interface ArenaObject extends Vec2 {
  id: string;
  ownerId: string;
  team: TeamId;
  kind: "beacon" | "trap" | "wall" | "node" | "well" | "cover" | "gate" | "station" | "screen" | "jammer";
  hp: number;
  maxHp: number;
  angle: number;
  activeAt: number;
  expiresAt: number;
  groupId: string;
  gateState?: "closed" | "open" | "warning";
  gateChangesAt?: number;
  pulseAt?: number;
  pulseCount?: number;
}

const GATE_PHASE_MS = 4500;
export const GATE_WARNING_MS = 1400;

export function barrierFootprint(object: Pick<ArenaObject, "kind" | "x" | "y">): MapRect {
  const width = object.kind === "gate" ? 96 : object.kind === "cover" ? 60 : 44;
  const height = object.kind === "gate" ? 30 : object.kind === "cover" ? 42 : 44;
  return { x: object.x - width / 2, y: object.y - height / 2, width, height, kind: "high" };
}

export function activeBarrier(object: ArenaObject, now: number): MapRect | undefined {
  if (object.hp <= 0 || object.activeAt > now || object.expiresAt <= now) return;
  if (object.kind === "wall" || object.kind === "cover" || (object.kind === "gate" && object.gateState === "closed")) {
    return barrierFootprint(object);
  }
}

function isArenaFixture(object: ArenaObject): boolean {
  return object.kind === "cover" || object.kind === "gate";
}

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
    moveSpeed: 234,
    fireCooldownMs: 125,
    damage: 10,
    projectileSpeed: 900,
    range: 620,
    pellets: 1,
    spreadRadians: 0,
    abilityCooldownMs: 7000,
    tacticalCooldownMs: 11000,
    ultimateDurationMs: 5000
  },
  tank: {
    name: "铁壁",
    hp: 165,
    moveSpeed: 171,
    fireCooldownMs: 900,
    damage: 14,
    projectileSpeed: 650,
    range: 360,
    pellets: 6,
    spreadRadians: 0.34,
    abilityCooldownMs: 9000,
    tacticalCooldownMs: 8000,
    ultimateDurationMs: 5800
  },
  disruptor: {
    name: "织网",
    hp: 90,
    moveSpeed: 211.5,
    fireCooldownMs: 833,
    damage: 35,
    projectileSpeed: 1100,
    range: 1000,
    pellets: 1,
    spreadRadians: 0,
    abilityCooldownMs: 6000,
    tacticalCooldownMs: 10000,
    ultimateDurationMs: 5800
  },
  anchor: {
    name: "锚爪", hp: 125, moveSpeed: 193.5, fireCooldownMs: 650,
    damage: 28, projectileSpeed: 560, range: 660, pellets: 1, spreadRadians: 0,
    abilityCooldownMs: 10000, tacticalCooldownMs: 7000, ultimateDurationMs: 5000
  },
  medic: {
    name: "辉羽", hp: 106, moveSpeed: 207.9, fireCooldownMs: 450,
    damage: 17, projectileSpeed: 850, range: 580, pellets: 1, spreadRadians: 0,
    abilityCooldownMs: 8000, tacticalCooldownMs: 10000, ultimateDurationMs: 5100
  },
  escort: {
    name: "霁盾", hp: 119, moveSpeed: 198.9, fireCooldownMs: 325,
    damage: 14, projectileSpeed: 820, range: 550, pellets: 1, spreadRadians: 0,
    abilityCooldownMs: 9000, tacticalCooldownMs: 10500, ultimateDurationMs: SKILL_RULES.escort.rallyMs
  },
  jammer: {
    name: "断频", hp: 93, moveSpeed: 211.5, fireCooldownMs: 370,
    damage: 19, projectileSpeed: 880, range: 650, pellets: 1, spreadRadians: 0,
    abilityCooldownMs: 6800, tacticalCooldownMs: 9000, ultimateDurationMs: 5100
  },
  siege: {
    name: "余烬", hp: 96, moveSpeed: 194.4, fireCooldownMs: 590,
    damage: 29, projectileSpeed: 680, range: 715, pellets: 1, spreadRadians: 0,
    abilityCooldownMs: 8000, tacticalCooldownMs: 10000, ultimateDurationMs: 4500
  }
};

export function movementSpeed(player: PlayerSnapshot, now: number): number {
  const shield = player.hero === "tank" && player.shieldUntil > now && player.shield > 0;
  return HEROES[player.hero].moveSpeed * .91 * (shield ? .55 : 1) *
    (player.slowUntil > now ? .4 : 1) * ((player.rallyUntil ?? 0) > now ? 1.22 : 1);
}

export function maxHealth(mode: MatchMode, hero: HeroId): number {
  return Math.round(HEROES[hero].hp * MODE_BALANCE[mode].hpScale);
}

export function skillCooldownMs(mode: MatchMode, hero: HeroId, slot: "ability" | "tactical"): number {
  const base = slot === "ability" ? HEROES[hero].abilityCooldownMs : HEROES[hero].tacticalCooldownMs;
  return hero === "medic" || hero === "escort" ? base * MODE_BALANCE[mode].supportCooldownScale : base;
}

// Round once, after distance and cover falloff. Preserve fractional hits in 2v2.
export function playerDamage(mode: MatchMode, raw: number): number {
  const scaled = raw * MODE_BALANCE[mode].damageScale;
  return mode === "2v2" ? Math.round(scaled * 10) / 10 : Math.round(scaled);
}

export function healingAmount(mode: MatchMode, raw: number): number {
  return Math.round(raw * MODE_BALANCE[mode].healingScale);
}

export function botRoster(taken: HeroId[]): HeroId[] {
  const heroes = HERO_IDS.filter(hero => !taken.includes(hero));
  for (let i = heroes.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [heroes[i], heroes[j]] = [heroes[j], heroes[i]];
  }
  // Keep a damage dealer on any team made up entirely of bots.
  const secondSupport = isSupport(heroes[2]) ? 2 : isSupport(heroes[1]) ? 1 : -1;
  if (secondSupport > 0 && heroes.slice(0, secondSupport).some(isSupport)) {
    [heroes[secondSupport], heroes[3]] = [heroes[3], heroes[secondSupport]];
  }
  return heroes;
}

export function isHeroId(value: unknown): value is HeroId {
  return typeof value === "string" && Object.hasOwn(HEROES, value);
}

export const clamp = (value: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, value));

export const distance = (a: Vec2, b: Vec2): number =>
  Math.hypot(a.x - b.x, a.y - b.y);

export const normalize = (x: number, y: number): Vec2 => {
  const length = Math.hypot(x, y);
  if (length < 0.0001) return { x: 0, y: 0 };
  return { x: x / length, y: y / length };
};

interface SimPlayer extends PlayerSnapshot, CombatStats {
  downedBy?: string;
  rescued?: boolean;
  downedHp?: number;
  spawn?: Vec2;
  energyScale?: number;
  reviveUntil?: number;
  dashStart?: Vec2;
  guardSourceId?: string;
  guardFromUltimate?: boolean;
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

// Only the simulation awards energy. Snapshots expose whole points, never client estimates.
function gainEnergy(player: SimPlayer, amount: number): void {
  if (!player.alive || amount <= 0) return;
  player.ultimateEnergy = Math.min(ULTIMATE_ENERGY.max, player.ultimateEnergy + amount * (player.energyScale ?? 1));
}

type AttackType = "weapon" | "skill" | "ultimate";

function chargeForHit(source: SimPlayer, attack: AttackType, damage: number, absorbed: number): void {
  // Count actual damage per pellet. Only non-ultimate skill hits get a flat bonus.
  if (attack === "ultimate") return;
  const bonus = attack === "skill" ? ULTIMATE_ENERGY.skillHit : 0;
  gainEnergy(source, damage * ULTIMATE_ENERGY.damage + absorbed * ULTIMATE_ENERGY.shield + bonus);
}

interface Projectile extends Vec2 {
  id: string;
  startX: number;
  startY: number;
  ownerId: string;
  team: TeamId;
  kind: "hook" | "bolt" | "bomb" | "bullet" | "pellet" | "slug" | "jamDart";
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
    lead: 0, predictTurns: false,
    burstMs: 450, pauseMs: 1000, moveSpeedScale: 0.78,
    abilityDelayMs: 1800, ultimateDelayMs: 4500
  },
  normal: {
    reactionMs: 250, aimRefreshMs: 150, aimError: 0.05, turnSpeed: 3.8,
    lead: 0.55, predictTurns: false,
    burstMs: 900, pauseMs: 350, moveSpeedScale: 1,
    abilityDelayMs: 1000, ultimateDelayMs: 2500
  },
  hard: {
    reactionMs: 80, aimRefreshMs: 55, aimError: 0.012, turnSpeed: 5.5,
    lead: 0.95, predictTurns: true,
    burstMs: 1050, pauseMs: 180, moveSpeedScale: 1.05,
    abilityDelayMs: 500, ultimateDelayMs: 1400
  }
} as const;

interface BotState {
  targetId: string;
  spottedAt: number;
  nextAimAt: number;
  aimAngle: number;
  observedPosition: Vec2;
  observedVelocity: Vec2;
  observedTurn: number;
}

function observeBotTarget(state: BotState, target: SimPlayer, dt: number, predictTurns: boolean): void {
  const delta = { x: target.x - state.observedPosition.x, y: target.y - state.observedPosition.y };
  state.observedPosition = { x: target.x, y: target.y };
  const previous = state.observedVelocity;
  const speed = dt > 0 ? Math.hypot(delta.x, delta.y) / dt : 0;
  // A recall, dash or knockback is a change of position, not sustained velocity.
  if (speed < 12 || speed > HEROES[target.hero].moveSpeed * 1.2) {
    state.observedVelocity = { x: 0, y: 0 };
    state.observedTurn = 0;
    return;
  }
  const velocity = { x: delta.x / dt, y: delta.y / dt };
  state.observedVelocity = velocity;
  if (!predictTurns || Math.hypot(previous.x, previous.y) < 12) return;

  const angle = angleDelta(Math.atan2(previous.y, previous.x), Math.atan2(velocity.y, velocity.x));
  // After a sharp cut use the new heading. Only extrapolate gradual turns.
  const rate = Math.abs(angle) <= 0.45 ? clamp(angle / dt, -3.5, 3.5) : 0;
  state.observedTurn = Math.abs(angle) > 0.45 || state.observedTurn * rate < 0
    ? rate : state.observedTurn * 0.55 + rate * 0.45;
}

function predictBotIntercept(bot: SimPlayer, target: SimPlayer, state: BotState, lead: number, covers: MapRect[], arena: ArenaLayout): Vec2 {
  const velocity = state.observedVelocity;
  const speed = Math.hypot(velocity.x, velocity.y) * lead;
  if (speed < 12) return target;

  const weapon = HEROES[bot.hero];
  const limit = Math.min(0.95, weapon.range / weapon.projectileSpeed);
  const heading = Math.atan2(velocity.y, velocity.x);
  let position: Vec2 = target;
  let gap = distance(bot, position);
  let elapsed = 0;
  // Follow the target's possible path until the projectile can reach it.
  while (elapsed < limit) {
    const step = Math.min(0.06, limit - elapsed);
    const angle = heading + clamp(state.observedTurn * (elapsed + step / 2), -0.9, 0.9);
    const next = resolvePlayerPosition(position, {
      x: position.x + Math.cos(angle) * speed * step,
      y: position.y + Math.sin(angle) * speed * step
    }, covers, arena);
    elapsed += step;
    const nextGap = distance(bot, next) - weapon.projectileSpeed * elapsed;
    if (nextGap <= 0) {
      const fraction = gap / (gap - nextGap);
      position = { x: position.x + (next.x - position.x) * fraction, y: position.y + (next.y - position.y) * fraction };
      break;
    }
    position = next;
    gap = nextGap;
  }
  return hasLineOfSight(bot, position, covers) ? position : target;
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

interface MortarStrike extends Vec2 {
  warned: boolean;
  waveHits?: Set<string>;
  ownerId: string;
  team: TeamId;
  radius: number;
  damage: number;
  deviceDamage: number;
  impactAt: number;
  slot: 0 | 2;
}

export class BattleSimulation {
  readonly players = new Map<string, SimPlayer>();
  private readonly roundReady = new Set<string>();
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
  private readonly recentAttackers = new Map<string, Map<string, number>>();
  private readonly strikes: MortarStrike[] = [];
  private nextObjectId = 0;
  private lastSnapshotAt = 0;
  private lastNow = 0;
  private replayRound = false;
  private startedAt = 0;
  private control?: ControlMatch;
  private roundWinners: TeamId[] = [];
  private result?: MatchResult;
  private events: BattleEvent[] = [];

  readonly capacity: number;
  readonly arena: ArenaLayout;
  private navigation?: Navigation;
  private readonly packReadyAt: number[];

  constructor(readonly mode: MatchMode = DEFAULT_MATCH_MODE) {
    this.capacity = MODES[mode].players;
    this.arena = ARENAS[MODES[mode].map];
    this.packReadyAt = this.arena.packs.map(() => 0);
  }

  addPlayer(player: SimulationPlayer): void {
    const heroId = isHeroId(player.hero) ? player.hero : "assault";
    const hp = maxHealth(this.mode, heroId);
    const existing = this.players.get(player.id);
    this.players.set(player.id, {
      ...player,
      hero: heroId,
      kills: 0,
      deaths: 0,
      damage: 0,
      healing: 0,
      blocked: 0,
      rescues: 0,
      x: 0,
      y: 0,
      aimAngle: player.team === 0 ? 0 : Math.PI,
      hp,
      maxHp: hp,
      alive: true,
      shield: 0,
      guard: 0,
      guardUntil: 0,
      healingReducedUntil: 0,
      revealedUntil: 0,
      abilityCooldownUntil: 0,
      tacticalCooldownUntil: 0,
      abilityCharges: heroId === "assault" ? 2 : 1,
      shieldUntil: 0,
      ultimateEnergy: 0,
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
    this.recentAttackers.delete(id);
    this.roundReady.delete(id);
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
    if (!connected) this.roundReady.delete(id);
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
    if (this.phase !== "lobby" && this.phase !== "heroSelect") return;
    if (!this.players.size) this.botFillAt = 0;
    else if (!this.botFillAt) this.botFillAt = waitingSince + BOT_FILL_WAIT_MS;
    const full = this.players.size === this.capacity && [...this.players.values()].every(player => player.connected);
    if (full && this.phase === "lobby") this.start();
    if (!full && this.phase === "heroSelect") {
      this.phase = "lobby";
      this.roundEndsAt = 0;
      this.roundReady.clear();
      this.events.push({ message: "玩家离开，等待补位" });
    }
  }

  fillWithBots(requester: string): boolean {
    const now = Date.now();
    const human = this.players.get(requester);
    if (this.phase !== "lobby" || !this.botFillAt || now < this.botFillAt || !human?.connected || human.bot ||
      this.players.size >= this.capacity || [...this.players.values()].some(p => !p.connected)) return false;

    const vacancies = this.capacity - this.players.size;
    this.addBots("normal");
    this.events.push({ message: `已补入 ${vacancies} 名标准 AI` });
    this.start(now);
    return true;
  }

  addBots(difficulty: BotDifficulty): void {
    const vacancies = this.capacity - this.players.size;
    const heroes = botRoster([...this.players.values()].map(player => player.hero));
    for (let i = 0; i < vacancies; i++) {
      const blue = [...this.players.values()].filter(player => player.team === 0).length;
      const team = blue * 2 <= this.players.size ? 0 : 1;
      const roster = [...this.players.values()].filter(p => p.team === team).map(p => p.hero);
      const pool = botRoster(roster);
      const hero = this.mode === "2v2" ? heroes[i] :
        !roster.some(isSupport) ? "medic" : !roster.some(isFrontline) ? "tank" : pool[0];
      this.addPlayer({
        id: `arena-bot-${i}`, name: `AI · ${HEROES[hero].name}`, hero,
        team, bot: true, connected: true, botDifficulty: team === 0 ? "normal" : difficulty
      });
    }
  }

  start(now = Date.now()): void {
    this.scores[0] = 0;
    this.scores[1] = 0;
    this.round = 0;
    this.roundReady.clear();
    this.replayRound = false;
    this.phase = "heroSelect";
    this.roundEndsAt = now + INTERMISSION_MS;
    this.placePlayersAtSpawns();
    this.events.push({ message: "选择英雄，全员准备后开战" });
  }

  tick(now = Date.now(), deltaSeconds = 1 / TICK_RATE): void {
    // Follow the round clock, even if a browser drops frames or no input arrived.
    const elapsed = Math.max(0, Math.min(now, this.roundEndsAt) - this.lastNow);
    this.lastNow = now;
    if (this.phase !== "round") {
      if (isPickingHeroes(this.phase) && now >= this.roundEndsAt - INTERMISSION_MS) {
        const { count, total } = this.readyCount();
        if (now >= this.roundEndsAt || (total > 0 && count === total)) this.startRound(now);
      }
      return;
    }

    const dt = clamp(deltaSeconds, 0, 0.1);
    const surge = this.control && now - this.startedAt >= CONTROL.surge;
    this.updateRescues(now, elapsed);
    this.updateFields(now);
    this.updateGateStates(now);
    for (const player of this.players.values()) {
      if (!player.alive) continue;
      const behind = this.scores[1 - player.team] - this.scores[player.team] >= (this.control ? 45 : 2);
      player.energyScale = (surge ? 1.1 : 1) * (behind ? 1.12 : 1);
      gainEnergy(player, elapsed * ULTIMATE_ENERGY.perSecond[this.mode] / 1000);
      const input = now - (this.inputReceivedAt.get(player.id) ?? 0) <= 150
        ? this.inputs.get(player.id)
        : undefined;
      player.dashStart = undefined;
      this.updatePlayer(player, input, now, dt);
    }
    this.updateProjectiles(now, dt);
    this.updateStrikes(now);
    this.updateObjects(now);
    this.checkRoundEnd(now);
    if (this.phase === "round") {
      this.updateBots(now, dt);
      this.recordPositionHistory(now);
    }

    if (now - this.lastSnapshotAt >= 1000 / SNAPSHOT_RATE) {
      this.lastSnapshotAt = now;
    }
  }

  snapshot(players = [...this.players.values()], now = Date.now()): BattleSnapshot {
    const picking = isPickingHeroes(this.phase);
    const control = this.control?.state;
    return {
      mode: this.mode,
      control: control && { ...control, zones: control.zones.map(zone => ({ ...zone, progress: Math.round(zone.progress * 100) / 100 })) },
      packReadyAt: this.packReadyAt.slice(),
      phase: this.phase,
      result: this.phase === "matchEnd" ? this.result : undefined,
      roundWinner: this.phase === "roundEnd" || this.phase === "matchEnd" ? this.roundWinners[this.round - 1] ?? null : undefined,
      roundOutcomeEndsAt: this.phase === "roundEnd" ? this.roundEndsAt - INTERMISSION_MS :
        this.phase === "matchEnd" ? this.roundEndsAt : undefined,
      roundReady: picking ? this.readyCount() : undefined,
      botFillAt: this.phase === "lobby" ? this.botFillAt : undefined,
      round: this.round,
      scores: [...this.scores],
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
      players: players.map(({ id, name, team, hero, bot, x, y, aimAngle, hp, maxHp, alive, shield, guard, guardUntil, healingReducedUntil, revealedUntil, abilityCooldownUntil, tacticalCooldownUntil, abilityCharges, shieldUntil, slowUntil, ultimateEnergy, ultimateUntil, connected, lastInputSeq, downedUntil, rescueProgress, respawnAt, protectedUntil, rallyUntil, markedUntil }) => ({
        id, name, team, hero, x, y, aimAngle, hp, maxHp, alive, shield, guard, guardUntil, healingReducedUntil,
        downedUntil, rescueProgress, respawnAt, protectedUntil, rallyUntil, markedUntil,
        roundReady: picking ? connected && (bot || this.roundReady.has(id)) : undefined,
        revealedUntil, abilityCooldownUntil, tacticalCooldownUntil, abilityCharges, shieldUntil, slowUntil,
        ultimateEnergy: Math.floor(ultimateEnergy), ultimateUntil, connected, lastInputSeq
      }))
    };
  }

  filterSnapshotFor(snapshot: BattleSnapshot, viewerId: string): BattleSnapshot {
    const viewer = this.players.get(viewerId);
    if (!viewer) return { ...snapshot, players: [], effects: [], objects: [], combat: [] };
    if (snapshot.phase === "lobby") return snapshot;
    if (snapshot.phase === "heroSelect") {
      return { ...snapshot, players: snapshot.players.filter(player => player.team === viewer.team), effects: [], objects: [], combat: [] };
    }

    const teammates = [...this.players.values()].filter(player => player.team === viewer.team && player.alive);
    const sight = this.highCovers();
    const recentKnockouts = new Set(snapshot.combat
      .filter(event => event.lethal && snapshot.serverTime - event.startedAt < 520)
      .map(event => event.targetId));
    const visibleEnemies = [...this.players.values()].filter(player =>
      player.team !== viewer.team && (player.alive || player.downedUntil || recentKnockouts.has(player.id)) &&
      (player.alive && player.revealedUntil > snapshot.serverTime || teammates.some(teammate =>
        distance(teammate, player) <= VISION_RANGE && hasLineOfSight(teammate, player, sight)))
    );
    const allowed = new Set([
      ...[...this.players.values()].filter(player => player.team === viewer.team).map(player => player.id),
      ...visibleEnemies.map(player => player.id)
    ]);
    const visibleEffects = snapshot.effects.filter(effect => effect.kind === "debris" || effect.team === viewer.team || effect.ownerId === viewerId || teammates.some(teammate =>
      distance(teammate, effect) <= VISION_RANGE && (hasLineOfSight(teammate, effect, sight) || ["blast", "scan", "shockwave", "bomb", "mortar", "purge", "surge"].includes(effect.kind) && distance(teammate, effect) < effect.radius + 160)
    ));
    return {
      ...snapshot,
      effects: visibleEffects,
      combat: snapshot.combat.filter(event => event.team === viewer.team || event.targetId === viewerId || event.targetTeam === viewer.team || teammates.some(teammate =>
        distance(teammate, event) <= VISION_RANGE && hasLineOfSight(teammate, event, sight))),
      objects: snapshot.objects.filter(object => isArenaFixture(object) || object.team === viewer.team || teammates.some(teammate =>
        distance(teammate, object) <= VISION_RANGE && this.isVisible(teammate, object, object.id))),
      players: snapshot.players.filter(player => allowed.has(player.id))
    };
  }

  // Count both teams before snapshot filtering hides opponents.
  private readyCount() {
    let count = 0, total = 0;
    for (const player of this.players.values()) {
      if (!player.connected) continue;
      total++;
      if (player.bot || this.roundReady.has(player.id)) count++;
    }
    return { count, total };
  }

  setRoundChoice(id: string, choice: RoundChoice, now = Date.now()): boolean {
    const player = this.players.get(id);
    // A draw repeats the same round number, but each break has its own deadline.
    if (!isPickingHeroes(this.phase) || choice?.roundEndsAt !== this.roundEndsAt ||
      now < this.roundEndsAt - INTERMISSION_MS || now >= this.roundEndsAt ||
      !player?.connected || player.bot || !isHeroId(choice.hero) || typeof choice.ready !== "boolean") return false;
    if (player.hero !== choice.hero) {
      this.changeHero(id, choice.hero);
      if (this.mode === "5v5") this.balanceBots(player.team);
    }
    if (choice.ready) this.roundReady.add(id);
    else this.roundReady.delete(id);
    return true;
  }

  private balanceBots(team: TeamId): void {
    const allies = [...this.players.values()].filter(p => p.team === team);
    const taken = allies.filter(p => !p.bot).map(p => p.hero);
    for (const bot of allies.filter(p => p.bot)) {
      const hero = !taken.some(isSupport) ? "medic" : !taken.some(isFrontline) ? "tank" :
        taken.includes(bot.hero) ? botRoster(taken)[0] : bot.hero;
      taken.push(hero);
      if (bot.hero !== hero) {
        this.changeHero(bot.id, hero);
        bot.name = "AI · " + HEROES[hero].name;
      }
    }
  }

  changeHero(id: string, hero: HeroId): boolean {
    const player = this.players.get(id);
    if (!player || !isPickingHeroes(this.phase) || !isHeroId(hero)) return false;
    if (player.hero !== hero) this.roundReady.delete(id);
    player.hero = hero;
    player.maxHp = maxHealth(this.mode, hero);
    player.hp = player.maxHp;
    player.alive = true;
    player.shield = 0;
    player.guard = player.guardUntil = player.healingReducedUntil = player.revealedUntil = 0;
    player.ultimateEnergy = 0;
    player.guardSourceId = undefined;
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
    this.roundReady.clear();
    this.phase = "round";
    if (this.round === 0) {
      this.startedAt = now;
      this.roundWinners = [];
      this.result = undefined;
      for (const p of this.players.values()) {
        p.kills = p.deaths = p.damage = p.healing = p.blocked = p.rescues = 0;
      }
    }
    if (!this.replayRound) this.round += 1;
    this.replayRound = false;
    this.control = this.mode === "5v5" ? new ControlMatch(now) : undefined;
    this.roundEndsAt = now + (this.control ? CONTROL.limit : ROUND_DURATION_MS);
    this.lastNow = now;
    this.fields.length = 0;
    this.shots.length = 0;
    this.objects.length = 0;
    this.projectiles.length = 0;
    this.combat.length = 0;
    this.recentAttackers.clear();
    this.strikes.length = 0;
    this.packReadyAt.fill(0);
    this.navigation = undefined;
    this.botStates.clear();
    this.positionHistory.forEach(history => { history.length = 0; });
    this.placePlayersAtSpawns();
    this.spawnArenaMechanisms(now);
    for (const player of this.players.values()) {
      player.spawn = { x: player.x, y: player.y };
      player.ultimateEnergy = Math.min(75, player.ultimateEnergy);
      this.resetLife(player, now);
    }
    this.inputs.clear();
    this.events.push({ message: this.control ? "夺取 A、C 两翼 · 60 秒后中区 B 开放" : `第 ${this.round} 回合开始` });
  }

  private resetLife(player: SimPlayer, now: number): void {
    player.downedUntil = player.downedHp = player.rescueProgress = player.respawnAt = undefined;
    player.downedBy = undefined;
    player.rescued = false;
    player.markedUntil = player.protectedUntil = player.rallyUntil = player.reviveUntil = undefined;
    player.maxHp = maxHealth(this.mode, player.hero);
    player.hp = player.maxHp;
    player.alive = true;
    player.shield = player.shieldUntil = 0;
    player.guard = player.guardUntil = player.healingReducedUntil = 0;
    player.revealedUntil = 0;
    player.abilityCooldownUntil = player.tacticalCooldownUntil = 0;
    player.abilityCharges = player.hero === "assault" ? 2 : 1;
    player.guardSourceId = undefined;
    player.guardFromUltimate = false;
    player.fireReadyAt = now;
    player.fireLockedUntil = 0;
    player.dashRecharges = [];
    player.trapHitUntil = player.fenceHitUntil = 0;
    player.ultimateUntil = player.slowUntil = 0;
    player.turnScale = 1;
    this.recentAttackers.delete(player.id);
    this.positionHistory.get(player.id)?.splice(0);
    this.botStates.delete(player.id);
    this.neutralizeInput(player.id);
  }

  private placePlayersAtSpawns(): void {
    const teamIndex: Record<TeamId, number> = { 0: 0, 1: 0 };
    for (const player of this.players.values()) {
      const index = teamIndex[player.team];
      const spawn = this.arena.spawns[player.team][index % this.arena.spawns[player.team].length];
      teamIndex[player.team] += 1;
      player.x = spawn.x;
      player.y = spawn.y;
      player.aimAngle = player.team === 0 ? 0 : Math.PI;
    }
  }

  private spawnArenaMechanisms(now: number): void {
    const add = (kind: "cover" | "gate", x: number, y: number, hp: number, groupId: string, phase = 0) => {
      this.objects.push({
        id: `arena-${kind}-${++this.nextObjectId}`, ownerId: "arena", team: 0,
        x, y, kind, hp, maxHp: hp, angle: 0, activeAt: now,
        expiresAt: this.roundEndsAt, groupId,
        gateState: kind === "gate" ? "closed" : undefined,
        gateChangesAt: kind === "gate" ? now + GATE_PHASE_MS + phase : undefined
      });
    };
    for (const fixture of this.arena.fixtures) {
      add(fixture.kind, fixture.x, fixture.y, fixture.kind === "cover" ? 105 : 1, fixture.id, fixture.phase);
    }
  }

  private updatePlayer(player: SimPlayer, input: PlayerInput | undefined, now: number, dt: number): void {
    if (player.shieldUntil <= now) player.shield = 0;
    if (player.guardUntil <= now) player.guard = 0;
    if (player.hero === "assault") {
      player.dashRecharges = player.dashRecharges.filter(readyAt => readyAt > now);
      player.abilityCharges = 2 - player.dashRecharges.length;
      player.abilityCooldownUntil = player.dashRecharges[0] ?? 0;
    }
    if (!input) return;
    const inStaticField = this.fields.some(field => field.team !== player.team && distance(player, field) <= field.radius);
    if (inStaticField && (player.protectedUntil ?? 0) <= now) player.slowUntil = Math.max(player.slowUntil, now + 50);
    player.turnScale = 1;
    const requestedAngle = normalizeAngle(input.aimAngle);
    player.aimAngle = requestedAngle;

    const movement = normalize(input.moveX, input.moveY);
    const botSpeedScale = player.bot ? BOT_BEHAVIOR[player.botDifficulty].moveSpeedScale : 1;
    const speed = movementSpeed(player, now) * botSpeedScale;
    const next = {
      x: player.x + movement.x * speed * dt,
      y: player.y + movement.y * speed * dt
    };
    this.movePlayer(player, next);
    if (!player.alive) return;

    if (player.bot) {
      const targetId = this.botStates.get(player.id)?.targetId;
      const target = targetId ? this.players.get(targetId) : undefined;
      const activelySupporting = (player.hero === "medic" || player.hero === "escort") && (input.abilityPressed || input.tacticalPressed ||
        input.ultimatePressed || (input.firePressed && this.aimedAlly(player, SKILL_RULES[player.hero].basicHealReach, true)));
      if (!activelySupporting && (!target?.alive || distance(player, target) > VISION_RANGE || !this.isVisible(player, target))) {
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
      if (!player.alive) return;
    }
    const hasBeacon = player.hero === "assault" && this.objects.some(object => object.ownerId === player.id && object.kind === "beacon" && object.hp > 0 && object.expiresAt > now);
    if (input.tacticalPressed && !player.previousTactical && (now >= player.tacticalCooldownUntil || hasBeacon)) {
      this.activateTactical(player, now, input.aimDistance);
      if (!player.alive) return;
    }
    if (input.ultimatePressed && !player.previousUltimate && canUseUltimate(player)) {
      this.activateUltimate(player, now, input.aimDistance);
    }
    if (input.firePressed && now >= player.fireReadyAt && now >= player.fireLockedUntil && !(player.hero === "tank" && player.shieldUntil > now && player.shield > 0)) this.fire(player, now);
    player.previousAbility = input.abilityPressed;
    player.previousUltimate = input.ultimatePressed;
    player.previousTactical = input.tacticalPressed;
  }

  private activateAbility(player: SimPlayer, movement: Vec2, now: number, aimDistance: number): void {
    if (player.hero === "medic") {
      const ally = this.aimedAlly(player, SKILL_RULES.medic.healReach);
      if (!ally || ally.hp >= ally.maxHp) {
        if (!player.bot) this.events.push({ message: "请瞄准视线内受伤的队友", team: player.team });
        return;
      }
      this.healTeammate(player, ally, SKILL_RULES.medic.heal, SKILL_NAMES.medic[0], now);
      this.addRepairBeam(player, ally, now, 470);
    }
    player.abilityCooldownUntil = now + skillCooldownMs(this.mode, player.hero, "ability");
    this.recordFeedback(player, "cast", SKILL_NAMES[player.hero][0], player, now);
    const direction = Math.hypot(movement.x, movement.y) > 0.01
      ? movement
      : { x: Math.cos(player.aimAngle), y: Math.sin(player.aimAngle) };
    if (player.hero === "assault") {
      player.abilityCharges -= 1;
      player.dashRecharges.push(now + 7000);
      player.abilityCooldownUntil = player.dashRecharges[0];
      const origin = { x: player.x, y: player.y };
      player.dashStart = origin;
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
    } else if (player.hero === "anchor") {
      this.launchProjectile(player, "hook", now, 680, 460);
      player.fireLockedUntil = now + 220;
    } else if (player.hero === "escort") {
      this.grantGuard(player, this.aimedAlly(player, SKILL_RULES.escort.guardReach) ?? player, SKILL_RULES.escort.guard, SKILL_RULES.escort.guardMs, now);
    } else if (player.hero === "jammer") {
      this.launchProjectile(player, "jamDart", now, 770, SKILL_RULES.jammer.dartReach);
      player.fireLockedUntil = now + 180;
    } else if (player.hero === "siege") {
      const { reach, radius, warningMs, damage, deviceDamage } = SKILL_RULES.siege;
      this.queueStrike(player, this.aimPosition(player, aimDistance, reach), radius, warningMs, damage, deviceDamage, 0, now);
    }
  }

  private activateTactical(player: SimPlayer, now: number, aimDistance: number): void {
    this.recordFeedback(player, "cast", SKILL_NAMES[player.hero][1], player, now);
    player.tacticalCooldownUntil = now + skillCooldownMs(this.mode, player.hero, "tactical");
    if (player.hero === "assault") {
      const beacon = this.objects.find(object => object.ownerId === player.id && object.kind === "beacon" && object.hp > 0 && object.expiresAt > now);
      if (beacon) {
        const origin = { x: player.x, y: player.y };
        const landing = recallLanding(beacon, [...this.arena.covers, ...this.activeBarriers()], this.arena) ?? origin;
        player.dashStart = undefined;
        player.x = landing.x;
        player.y = landing.y;
        this.shots.push({ id: `return-${player.id}-${now}`, kind: "dash", variant: "recall", team: player.team,
          ...origin, endX: player.x, endY: player.y, radius: 24, startedAt: now, expiresAt: now + 520 });
        beacon.hp = 0;
      } else this.addObject(player, "beacon", player, now, now + 3000, 25);
    } else if (player.hero === "tank") {
      const origin = { x: player.x, y: player.y };
      player.dashStart = origin;
      this.movePlayer(player, { x: player.x + Math.cos(player.aimAngle) * 130, y: player.y + Math.sin(player.aimAngle) * 130 });
      if (player.alive) this.pushEnemies(player, 115, 85, 800, now);
      this.shots.push({ id: `charge-${player.id}-${now}`, kind: "dash", variant: "charge", team: player.team,
        ...origin, endX: player.x, endY: player.y, radius: 30, startedAt: now, expiresAt: now + 450 });
    } else if (player.hero === "disruptor") {
      this.shots.push({
        id: `scan-${player.id}-${now}`, kind: "scan", team: player.team,
        x: player.x, y: player.y, endX: Math.cos(player.aimAngle), endY: Math.sin(player.aimAngle),
        radius: 480, startedAt: now, expiresAt: now + 680
      });
      for (const target of this.players.values()) {
        if (!target.alive || target.team === player.team || (target.protectedUntil ?? 0) > now) continue;
        const dx = target.x - player.x;
        const dy = target.y - player.y;
        const angle = Math.atan2(dy, dx);
        if (Math.hypot(dx, dy) <= 480 && Math.abs(angleDelta(player.aimAngle, angle)) <= Math.PI / 4) {
          target.revealedUntil = now + 3000;
          gainEnergy(player, ULTIMATE_ENERGY.skillHit);
          this.recordFeedback(player, "control", "已被扫描", target, now, target);
          this.shots.push({
            id: `reveal-${player.id}-${target.id}-${now}`, kind: "reveal", team: player.team,
            x: target.x, y: target.y, radius: 28, startedAt: now, expiresAt: now + 2200
          });
        }
      }
      this.events.push({ message: `${player.name} 脉冲扫描`, team: player.team });
    } else if (player.hero === "anchor") this.pushEnemies(player, 180, 105, 800, now);
    else if (player.hero === "medic") {
      for (const ally of this.nearbyPlayers(player, player, SKILL_RULES.medic.cleanseReach, true)) {
        if (ally.slowUntil > now || ally.revealedUntil > now) gainEnergy(player, ULTIMATE_ENERGY.skillHit);
        ally.slowUntil = 0;
        ally.revealedUntil = 0;
        ally.markedUntil = undefined;
      }
      this.addEffect(player, "purge", player, SKILL_RULES.medic.cleanseReach, now, 570);
    } else if (player.hero === "escort") {
      const { screenReach, screenMs, screenHp, screenDelay } = SKILL_RULES.escort;
      this.addObject(player, "screen", this.aimPosition(player, aimDistance, screenReach), now + screenDelay, now + screenDelay + screenMs, screenHp, player.aimAngle);
    } else if (player.hero === "jammer") {
      const { pulseReach, shieldDrain } = SKILL_RULES.jammer;
      for (const enemy of this.nearbyPlayers(player, player, pulseReach, false)) {
        if (Math.abs(angleDelta(player.aimAngle, Math.atan2(enemy.y - player.y, enemy.x - player.x))) <= Math.PI / 3) {
          const drained = this.drainShield(player, enemy, shieldDrain, SKILL_NAMES.jammer[1], now);
          if (drained > 0) chargeForHit(player, "skill", 0, drained);
        }
      }
      this.addEffect(player, "surge", player, pulseReach, now, 530, { x: Math.cos(player.aimAngle), y: Math.sin(player.aimAngle) });
    } else if (player.hero === "siege") {
      const origin = { x: player.x, y: player.y };
      player.dashStart = origin;
      const { retreat } = SKILL_RULES.siege;
      this.movePlayer(player, { x: player.x - Math.cos(player.aimAngle) * retreat, y: player.y - Math.sin(player.aimAngle) * retreat });
      this.addEffect(player, "dash", origin, 25, now, 520, player);
      player.fireLockedUntil = now + 170;
    }
  }

  private activateUltimate(player: SimPlayer, now: number, aimDistance: number): void {
    const hero = HEROES[player.hero];
    const position = this.aimPosition(player, aimDistance, 420);
    if (player.hero === "assault") this.launchProjectile(player, "bomb", now, 580, 500);
    else if (player.hero === "tank") {
      const center = this.aimPosition(player, aimDistance, 300);
      const segments = wallPlacement(center, player.aimAngle, this.arena, this.activeBarriers(),
        [...this.players.values()].filter(p => p.alive || p.downedUntil));
      for (const point of segments) {
        if (!point.valid) continue;
        this.addObject(player, "wall", point, now + 800, now + hero.ultimateDurationMs, 95);
      }
      if (!segments.some(p => p.valid)) {
        if (!player.bot) this.events.push({ message: "此处没有足够空间部署断路壁", team: player.team });
        return;
      }
    } else if (player.hero === "disruptor") {
      const group = `fence-${++this.nextObjectId}`;
      const { vertices, error } = fencePlacement(position, this.arena, this.activeBarriers());
      if (error) {
        if (!player.bot) this.events.push({ message: error, team: player.team });
        return;
      }
      for (const vertex of vertices) this.addObject(player, "node", vertex, now + 800, now + hero.ultimateDurationMs, 40, vertex.angle, group);
    } else if (player.hero === "anchor") this.addObject(player, "well", position, now + 800, now + hero.ultimateDurationMs, 80);
    else if (player.hero === "medic") {
      const { stationReach, stationHp } = SKILL_RULES.medic;
      this.addObject(player, "station", this.aimPosition(player, aimDistance, stationReach), now + SKILL_RULES.medic.stationDelay, now + hero.ultimateDurationMs, stationHp);
    } else if (player.hero === "escort") {
      const { rallyReach, rally, rallyMs } = SKILL_RULES.escort;
      for (const ally of this.nearbyPlayers(player, player, rallyReach, true)) {
        this.grantGuard(player, ally, rally, rallyMs, now, true);
        ally.rallyUntil = now + rallyMs;
      }
      this.addEffect(player, "guard", player, rallyReach, now, 720);
    } else if (player.hero === "jammer") {
      const { towerReach, towerHp } = SKILL_RULES.jammer;
      this.addObject(player, "jammer", this.aimPosition(player, aimDistance, towerReach), now + SKILL_RULES.jammer.towerDelay, now + hero.ultimateDurationMs, towerHp);
    } else if (player.hero === "siege") {
      const { salvoReach, salvoRadius, salvoDamage, salvoDeviceDamage } = SKILL_RULES.siege;
      for (const wave of [0, 1, 2]) {
        // At close range the three circles overlap. Each wave hits a hero only once.
        const hits = new Set<string>();
        for (let i = 0; i < 3; i++) {
          const point = this.aimPosition(player, aimDistance, salvoReach, player.aimAngle + (i - 1) * SKILL_RULES.siege.salvoSpread);
          this.queueStrike(player, point, salvoRadius, 900 + wave * 1450 + i * 230, salvoDamage, salvoDeviceDamage, 2, now, hits);
        }
      }
    }
    // Consume only after placement succeeds. A cancelled/invalid cast stays ready.
    player.ultimateEnergy = 0;
    player.ultimateUntil = now + hero.ultimateDurationMs;
    this.recordFeedback(player, "cast", SKILL_NAMES[player.hero][2], player, now);
    this.events.push({ message: `${player.name} 启动${HEROES[player.hero].name}终极技能`, team: player.team });
  }

  private fire(player: SimPlayer, now: number): void {
    const hero = HEROES[player.hero];
    player.fireReadyAt = now + hero.fireCooldownMs;
    if (player.hero === "medic" || player.hero === "escort") {
      const rule = player.hero === "medic" ? SKILL_RULES.medic : SKILL_RULES.escort;
      const ally = this.aimedAlly(player, rule.basicHealReach, true);
      if (ally) {
        const label = player.hero === "medic" ? "光针治疗" : "护航修复";
        this.healTeammate(player, ally, rule.basicHeal, label, now);
        this.addRepairBeam(player, ally, now, 400);
        this.recordFeedback(player, "cast", WEAPON_NAMES[player.hero], player, now);
        return;
      }
    }
    const kind = ({ assault: "bullet", tank: "pellet", disruptor: "slug", anchor: "bolt",
      medic: "bullet", escort: "bullet", jammer: "slug", siege: "bolt" } as const)[player.hero];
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

  private nearbyPlayers(player: SimPlayer, origin: Vec2, range: number, friendly: boolean): SimPlayer[] {
    return [...this.players.values()].filter(target => target.alive && (target.team === player.team) === friendly &&
      (friendly || (target.protectedUntil ?? 0) <= this.lastNow) && distance(target, origin) <= range && this.isVisible(origin, target));
  }

  private aimedAlly(player: SimPlayer, reach: number, woundedOnly = player.hero === "medic"): SimPlayer | undefined {
    return this.nearbyPlayers(player, player, reach, true).filter(ally =>
      ally !== player && (!woundedOnly || ally.hp < ally.maxHp) && inSupportAim(player, ally, reach))
      .sort((a, b) => aimOffset(player, a) - aimOffset(player, b))[0];
  }

  private addEffect(player: SimPlayer, kind: ActiveEffect["kind"], origin: Vec2, radius: number, now: number, duration: number, end?: Vec2, variant?: ActiveEffect["variant"]): void {
    this.shots.push({ id: `${kind}-${++this.nextObjectId}`, kind, variant, team: player.team,
      x: origin.x, y: origin.y, radius, endX: end?.x, endY: end?.y, startedAt: now, expiresAt: now + duration });
  }

  private addRepairBeam(source: SimPlayer, ally: SimPlayer, now: number, duration: number): void {
    const previous = this.shots.find(effect => effect.kind === "repair" && effect.ownerId === source.id && effect.targetId === ally.id);
    if (previous) previous.expiresAt = now;
    this.shots.push({ id: `repair-${++this.nextObjectId}`, kind: "repair", team: source.team,
      ownerId: source.id, targetId: ally.id, x: source.x, y: source.y, endX: ally.x, endY: ally.y,
      radius: 24, startedAt: now, expiresAt: now + duration });
  }

  private healTeammate(source: SimPlayer, ally: SimPlayer, amount: number, label: string, now: number): void {
    // Health packs and ultimate stations use heal directly and cannot recharge Q.
    const restored = this.heal(source, ally, amount, label, now);
    gainEnergy(source, restored * ULTIMATE_ENERGY.healing / MODE_BALANCE[this.mode].healingScale);
  }

  private heal(source: SimPlayer, ally: SimPlayer, amount: number, label: string, now: number, from: Vec2 = source): number {
    if (!ally.alive) return 0;
    const base = healingAmount(this.mode, amount);
    const healed = Math.min(ally.maxHp - ally.hp, base * (ally.healingReducedUntil > now ? SKILL_RULES.jammer.healScale : 1));
    if (healed <= 0) return 0;
    ally.hp += healed;
    if (source !== ally) source.healing += healed;
    this.recordFeedback(source, "heal", label, ally, now, ally, healed, 0, from);
    return healed;
  }

  private grantGuard(source: SimPlayer, ally: SimPlayer, amount: number, duration: number, now: number, ultimate = false): void {
    // Reapplying gear can replace the remaining charge. It cannot layer another shield.
    if (ally.guardUntil <= now || amount >= ally.guard) {
      ally.guard = amount;
      ally.guardUntil = now + duration;
      ally.guardSourceId = source.id;
      ally.guardFromUltimate = ultimate;
      this.addEffect(source, "guard", ally, 34, now, 530);
    }
  }

  private drainShield(source: SimPlayer, enemy: SimPlayer, amount: number, label: string, now: number, from: Vec2 = source): number {
    const guard = enemy.guardUntil > now ? Math.min(enemy.guard, amount) : 0;
    enemy.guard -= guard;
    const shield = enemy.shieldUntil > now ? Math.min(enemy.shield, amount - guard) : 0;
    enemy.shield -= shield;
    if (guard + shield > 0) this.recordFeedback(source, "block", label, enemy, now, enemy, 0, guard + shield, from);
    return guard + shield;
  }

  private inhibit(source: SimPlayer, enemy: SimPlayer, duration: number, label: string, now: number, origin: Vec2 = source): void {
    const alreadyActive = enemy.healingReducedUntil > now;
    enemy.healingReducedUntil = Math.max(enemy.healingReducedUntil, now + duration);
    if (!alreadyActive) this.recordFeedback(source, "control", label, enemy, now, enemy, 0, 0, origin);
  }

  private queueStrike(player: SimPlayer, point: Vec2, radius: number, delay: number, damage: number, deviceDamage: number, slot: 0 | 2, now: number, waveHits?: Set<string>): void {
    this.strikes.push({ ownerId: player.id, team: player.team, ...point, radius, damage, deviceDamage, impactAt: now + delay, slot, waveHits, warned: delay <= 1000 });
    if (delay <= 1000) this.addEffect(player, "mortar", point, radius, now, delay);
  }

  private updateStrikes(now: number): void {
    for (let i = 0; i < this.strikes.length;) {
      const strike = this.strikes[i];
      if (!strike.warned && now >= strike.impactAt - 1000) {
        strike.warned = true;
        const owner = this.players.get(strike.ownerId);
        if (owner) this.addEffect(owner, "mortar", strike, strike.radius, strike.impactAt - 1000, 1000);
      }
      if (now < strike.impactAt) { i++; continue; }
      this.strikes.splice(i, 1);
      const source = this.players.get(strike.ownerId);
      if (!source) continue;
      for (const enemy of this.nearbyPlayers(source, strike, strike.radius, false)) {
        if (strike.waveHits?.has(enemy.id)) continue;
        strike.waveHits?.add(enemy.id);
        this.applyDamage(source, enemy, strike.damage, normalize(enemy.x - strike.x, enemy.y - strike.y), now,
          strike.slot === 2 ? "ultimate" : "skill", SKILL_NAMES.siege[strike.slot], strike);
      }
      for (const object of this.objects) {
        if (object.hp <= 0 || object.expiresAt <= now || object.kind === "gate" || (object.team === strike.team && object.kind !== "cover")) continue;
        const rect = activeBarrier(object, now);
        const near = rect ? { x: clamp(strike.x, rect.x, rect.x + rect.width), y: clamp(strike.y, rect.y, rect.y + rect.height) } :
          object.kind === "screen" ? nearestOnSegment(strike, ...screenEnds(object)) : object;
        if (distance(strike, near) <= strike.radius && this.isVisible(strike, near, object.id)) {
          this.damageDevice(source, object, strike.deviceDamage, near, now);
        }
      }
      this.addEffect(source, "blast", strike, strike.radius, now, 500, undefined, "artillery");
    }
  }

  private applyDamage(source: SimPlayer, target: SimPlayer, amount: number, direction: Vec2, now: number, attack: AttackType, label: string, from: Vec2): void {
    if (!target.alive || (target.protectedUntil ?? 0) > now) return;
    amount = playerDamage(this.mode, amount);
    if ((target.reviveUntil ?? 0) > now) amount *= .65;
    if ((target.markedUntil ?? 0) > now && attack !== "ultimate") amount *= 1.2;
    const shielded = target.hero === "tank" && now < target.shieldUntil && Math.abs(angleDelta(target.aimAngle, Math.atan2(-direction.y, -direction.x))) <= Math.PI / 3;
    const frontal = shielded ? Math.min(target.shield, amount) : 0;
    target.shield -= frontal;
    const guard = target.guardUntil > now ? Math.min(target.guard, amount - frontal) : 0;
    target.guard -= guard;
    const absorbed = frontal + guard;
    const unblocked = amount - absorbed;
    const lost = Math.min(target.hp, this.healthDamageAfterFocusFire(source.id, target.id, unblocked, now));
    target.hp = Math.max(0, target.hp - lost);
    source.damage += lost;
    chargeForHit(source, attack, lost, absorbed);
    if (frontal > 0) {
      target.blocked += frontal;
      gainEnergy(target, frontal * ULTIMATE_ENERGY.shield);
    }
    if (guard > 0 && target.guardSourceId) {
      const protector = this.players.get(target.guardSourceId);
      if (protector) {
        protector.blocked += guard;
        if (!target.guardFromUltimate) gainEnergy(protector, guard * ULTIMATE_ENERGY.shield);
      }
    }
    const event = this.recordFeedback(source, lost > 0 ? "damage" : "block", label, target, now, target, lost, absorbed, from);
    if (target.hp > 0) return;
    if (target.rescued) {
      this.eliminate(source, target, event);
      return;
    }
    target.alive = false;
    target.downedUntil = now + RESCUE.window;
    target.downedBy = source.id;
    target.downedHp = Math.ceil(target.maxHp * .3);
    target.shield = target.guard = target.shieldUntil = target.guardUntil = 0;
    target.rallyUntil = target.markedUntil = undefined;
    this.neutralizeInput(target.id);
    this.botStates.delete(target.id);
    this.events.push({ message: `${target.name} 倒地 · 靠近停火救援`, team: target.team });
  }

  private updateRescues(now: number, elapsed: number): void {
    const roster = [...this.players.values()];
    const busy = new Set<string>();
    for (const player of roster) {
      if (player.respawnAt && now >= player.respawnAt && player.spawn) {
        this.resetLife(player, now);
        const spawn = recallLanding(player.spawn, [...this.arena.covers, ...this.activeBarriers()], this.arena) ?? player.spawn;
        player.x = spawn.x;
        player.y = spawn.y;
        player.aimAngle = player.team ? Math.PI : 0;
        player.protectedUntil = now + RESCUE.protection;
        this.addEffect(player, "guard", player, 52, now, RESCUE.protection);
      }
      if (!player.downedUntil) continue;
      if (now >= player.downedUntil) {
        this.finishDowned(player, now);
        continue;
      }
      const helper = roster.filter(p => {
        if (!p.alive || !p.connected || p.team !== player.team || busy.has(p.id) ||
          distance(p, player) > RESCUE.distance || !this.isVisible(p, player)) return false;
        const input = this.inputs.get(p.id);
        return !!input && now - (this.inputReceivedAt.get(p.id) ?? 0) <= 150 && !input.firePressed;
      }).sort((a, b) => Number(b.hero === "medic") - Number(a.hero === "medic") || distance(a, player) - distance(b, player))[0];
      if (!helper) {
        player.rescueProgress = undefined;
        continue;
      }
      busy.add(helper.id);
      const duration = helper.hero === "medic" ? RESCUE.medic : RESCUE.standard;
      player.rescueProgress = (player.rescueProgress ?? 0) + Math.min(100, elapsed) / duration;
      if (player.rescueProgress >= 1) this.revive(player, helper, now);
    }
  }

  private revive(player: SimPlayer, helper: SimPlayer, now: number): void {
    player.downedUntil = player.downedHp = player.rescueProgress = undefined;
    player.downedBy = undefined;
    player.rescued = true;
    player.alive = true;
    player.hp = Math.ceil(player.maxHp * RESCUE.health);
    player.reviveUntil = now + RESCUE.protection;
    player.slowUntil = player.revealedUntil = player.healingReducedUntil = 0;
    this.recentAttackers.delete(player.id);
    helper.rescues++;
    this.recordFeedback(helper, "heal", "救援成功", player, now, player, player.hp);
    this.addRepairBeam(helper, player, now, 430);
    this.events.push({ message: `${helper.name} 救起了 ${player.name}`, team: player.team });
  }

  private finishDowned(target: SimPlayer, now: number, attacker?: SimPlayer): void {
    const source = attacker ?? this.players.get(target.downedBy ?? "") ?? target;
    const event = this.recordFeedback(source, "damage", attacker ? "补击" : "倒地超时", target, now, target);
    this.eliminate(source, target, event);
  }

  // Preserve duels and the value of breaking shields. Only reduce health
  // damage after several different opponents have landed unblocked hits.
  private healthDamageAfterFocusFire(source: string, target: string, damage: number, now: number): number {
    if (this.mode !== "5v5" || damage <= 0) return damage;
    let attackers = this.recentAttackers.get(target);
    if (!attackers) this.recentAttackers.set(target, attackers = new Map());
    attackers.set(source, now);
    for (const [id, at] of attackers) {
      if (at + FOCUS_FIRE_WINDOW_MS < now) attackers.delete(id);
    }
    return Math.max(1, Math.round(damage / (1 + FOCUS_FIRE_FALLOFF * (attackers.size - 1))));
  }

  private eliminate(source: SimPlayer, target: SimPlayer, event: CombatFeedback): void {
    if (source.team !== target.team) source.kills++;
    target.deaths++;
    event.lethal = true;
    // The kill feed keeps the victim identity after their knockdown pose fades.
    event.victim = { name: target.name, hero: target.hero };
    target.alive = false;
    target.downedUntil = target.downedHp = target.rescueProgress = undefined;
    target.downedBy = undefined;
    target.respawnAt = this.control?.nextWave(event.startedAt);
    this.neutralizeInput(target.id);
    this.botStates.delete(target.id);
    for (const object of this.objects) {
      if (object.ownerId === target.id && object.kind === "beacon") object.hp = 0;
    }
    target.shield = 0;
    target.shieldUntil = 0;
    target.guard = target.guardUntil = target.healingReducedUntil = 0;
  }

  private movePlayer(player: SimPlayer, destination: Vec2, source = player): void {
    const resolved = resolvePlayerPosition(player, destination, [...this.arena.covers, ...this.activeBarriers()], this.arena);
    player.x = resolved.x;
    player.y = resolved.y;
    if (isPit(this.arena, resolved)) {
      const event = this.recordFeedback(source, "damage", "坠入裂谷", player, this.lastNow, player, player.hp);
      if (source === player) event.sourceName = "环境";
      player.hp = 0;
      this.eliminate(source, player, event);
      return;
    }
    if (player.hp >= player.maxHp) return;
    for (const [i, pack] of this.arena.packs.entries()) {
      const { radius, heal, respawnMs } = HEALTH_PACKS[pack.size];
      if (this.packReadyAt[i] > this.lastNow || distance(player, pack) > radius) continue;
      this.heal(player, player, heal, pack.size === "small" ? "小型血包" : "大型血包", this.lastNow, pack);
      this.packReadyAt[i] = this.lastNow + respawnMs;
      break;
    }
  }

  private activeBarriers(ignoredBarrierId?: string): MapRect[] {
    return this.objects
      .filter(object => object.id !== ignoredBarrierId)
      .map(object => activeBarrier(object, this.lastNow))
      .filter((barrier): barrier is MapRect => barrier !== undefined);
  }

  private highCovers(ignoredBarrierId?: string): MapRect[] {
    return [...this.arena.covers.filter(rect => rect.kind === "high"), ...this.activeBarriers(ignoredBarrierId)];
  }

  private addObject(player: SimPlayer, kind: ArenaObject["kind"], position: Vec2, activeAt: number, expiresAt: number, hp: number, angle = 0, groupId = ""): ArenaObject {
    const object: ArenaObject = { id: `object-${++this.nextObjectId}`, ownerId: player.id, team: player.team, kind,
      x: position.x, y: position.y, hp, maxHp: hp, angle, activeAt, expiresAt, groupId };
    this.objects.push(object);
    return object;
  }

  private aimPosition(player: SimPlayer, requested: number, maximum: number, aimAngle = player.aimAngle): Vec2 {
    return skillPosition({ x: player.x, y: player.y, aimAngle }, requested, maximum, this.highCovers(), this.arena);
  }

  private pushEnemies(player: SimPlayer, range: number, force: number, slowMs: number, now: number): void {
    for (const target of this.players.values()) {
      if (!target.alive || (target.protectedUntil ?? 0) > now || target.team === player.team || !this.isVisible(player, target)) continue;
      const dx = target.x - player.x, dy = target.y - player.y, length = Math.hypot(dx, dy);
      const forward = (dx * Math.cos(player.aimAngle) + dy * Math.sin(player.aimAngle)) / Math.max(1, length);
      if (length <= range && forward >= TANK_SHOCKWAVE_FORWARD_DOT) {
        const origin = { x: target.x, y: target.y };
        target.slowUntil = now + slowMs;
        gainEnergy(player, ULTIMATE_ENERGY.skillHit);
        const direction = normalize(dx, dy);
        this.movePlayer(target, { x: target.x + direction.x * force, y: target.y + direction.y * force }, player);
        this.recordFeedback(player, "control", player.hero === "tank" ? "肩撞 · 击退" : "震退", origin, now, target);
      }
    }
    this.shots.push({ id: `push-${player.id}-${now}`, kind: "shockwave", team: player.team,
      variant: player.hero === "anchor" ? "repulse" : "charge",
      x: player.x, y: player.y, endX: player.x + Math.cos(player.aimAngle) * range,
      endY: player.y + Math.sin(player.aimAngle) * range, radius: range, startedAt: now, expiresAt: now + 500 });
  }

  private launchProjectile(player: SimPlayer, kind: Projectile["kind"], now: number, speed: number, range: number, offset = 0): void {
    this.projectiles.push({ id: `${kind}-${++this.nextObjectId}`, ownerId: player.id, team: player.team, kind,
      x: player.x, y: player.y, startX: player.x, startY: player.y, dx: Math.cos(player.aimAngle + offset) * speed, dy: Math.sin(player.aimAngle + offset) * speed,
      damage: kind === "hook" ? 0 : kind === "bomb" ? (this.mode === "5v5" ? 65 : 34) : kind === "jamDart" ? SKILL_RULES.jammer.dartDamage : HEROES[player.hero].damage,
      label: kind === "hook" ? SKILL_NAMES.anchor[0] : kind === "bomb" ? SKILL_NAMES.assault[2] : kind === "jamDart" ? SKILL_NAMES.jammer[0] : WEAPON_NAMES[player.hero],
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
              this.applyDamage(owner, target, projectile.damage, normalize(target.x - projectile.x, target.y - projectile.y), now, "ultimate", projectile.label, projectile);
              if (target.alive && !(target.protectedUntil && target.protectedUntil > now)) {
                target.markedUntil = now + 4000;
                target.revealedUntil = Math.max(target.revealedUntil, target.markedUntil);
                this.recordFeedback(owner, "control", "追猎标记 · 易伤", target, now, target);
              }
            }
          }
          for (const object of this.objects) {
            if (object.kind !== "cover" || !activeBarrier(object, now)) continue;
            const rect = barrierFootprint(object);
            const near = { x: clamp(projectile.x, rect.x, rect.x + rect.width), y: clamp(projectile.y, rect.y, rect.y + rect.height) };
            if (distance(projectile, near) <= 105 && this.isVisible(projectile, near, object.id)) {
              this.damageDevice(owner, object, 60, near, now);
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
        const neutral = object.kind === "cover" || object.kind === "gate";
        if ((!neutral && object.team === projectile.team) || object.hp <= 0 || object.expiresAt <= now) continue;
        if (object.kind === "screen" && object.activeAt > now) continue;
        const barrier = activeBarrier(object, now);
        if (["wall", "cover", "gate"].includes(object.kind) && !barrier) continue;
        const hit = barrier
          ? rayRect(projectile, direction, hitAt, barrier)
          : object.kind === "screen" ? raySegment(projectile, direction, hitAt, ...screenEnds(object))
            : rayCircle(projectile, direction, object, 15);
        if (hit !== null && hit <= hitAt) { hitAt = hit; objectHit = object; targetHit = undefined; stop = true; }
      }
      for (const target of this.players.values()) {
        if (target.team === projectile.team || (target.protectedUntil ?? 0) > now) continue;
        if (!target.alive && (!target.downedUntil || target.downedUntil - now > RESCUE.window - RESCUE.grace ||
          projectile.kind === "hook" || projectile.kind === "bomb")) continue;
        const hit = rayCircle(projectile, direction, target, 23);
        if (hit !== null && hit <= hitAt) { hitAt = hit; targetHit = target; objectHit = undefined; stop = true; }
      }
      const shield = this.interceptShield(projectile.team, projectile, direction, hitAt, now);
      if (shield) hitAt = shield.distance;
      const damagingBullet = !["hook", "bomb"].includes(projectile.kind);
      const attack = projectile.kind === "bomb" ? "ultimate" :
        projectile.kind === "hook" || projectile.kind === "jamDart" ? "skill" : "weapon";
      if (damagingBullet && this.arena.covers.some(cover => cover.kind === "low" && rayRect(projectile, direction, hitAt, cover) !== null)) projectile.damageScale = 0.5;
      if (shield) {
        const amount = Math.min(shield.player.shield, damagingBullet ? playerDamage(this.mode, projectile.damage * projectile.damageScale) : 15);
        shield.player.shield = Math.max(0, shield.player.shield - amount);
        shield.player.blocked += amount;
        chargeForHit(owner, attack, 0, amount);
        gainEnergy(shield.player, amount * ULTIMATE_ENERGY.shield);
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
          this.damageDevice(owner, objectHit, damagingBullet ? damage : 15, projectile, now);
        } else if (!targetHit && !shield) this.recordFeedback(owner, "impact", "弹着", projectile, now);
        if (targetHit?.downedUntil) {
          targetHit.downedHp = (targetHit.downedHp ?? 0) - playerDamage(this.mode, damage);
          if (targetHit.downedHp <= 0) this.finishDowned(targetHit, now, owner);
        } else if (targetHit && projectile.kind === "hook") {
          const pull = normalize(owner.x - targetHit.x, owner.y - targetHit.y);
          const pullDistance = clamp(distance(owner, targetHit) - 65, 0, 180);
          this.movePlayer(targetHit, { x: targetHit.x + pull.x * pullDistance, y: targetHit.y + pull.y * pullDistance }, owner);
          targetHit.slowUntil = now + 650;
          gainEnergy(owner, ULTIMATE_ENERGY.skillHit);
          this.recordFeedback(owner, "control", "磁力钩 · 拉拽", targetHit, now, targetHit);
          this.shots.push({ id: `chain-${projectile.id}`, kind: "shot", variant: "chain", team: owner.team, x: owner.x, y: owner.y,
            endX: targetHit.x, endY: targetHit.y, radius: 0, startedAt: now, expiresAt: now + 300 });
        } else if (targetHit && damagingBullet) {
          this.applyDamage(owner, targetHit, damage, direction, now, attack, projectile.label, { x: projectile.startX, y: projectile.startY });
          if (projectile.kind === "jamDart" && targetHit.alive) this.inhibit(owner, targetHit, SKILL_RULES.jammer.inhibitMs, "抑疗镖 · 治疗降低", now);
        }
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

  private damageDevice(owner: SimPlayer, object: ArenaObject, amount: number, at: Vec2, now: number): void {
    if (object.kind === "screen") {
      const protector = this.players.get(object.ownerId);
      if (protector) {
        const absorbed = Math.min(amount, object.hp);
        protector.blocked += absorbed;
        gainEnergy(protector, absorbed * ULTIMATE_ENERGY.shield);
      }
    } else if (object.kind === "wall") {
      const owner = this.players.get(object.ownerId);
      if (owner) owner.blocked += Math.min(amount, object.hp);
    }
    if (object.kind !== "gate") object.hp -= amount;
    const destroyed = object.hp <= 0;
    const label = object.kind === "cover" ? (destroyed ? "掩体已破坏" : "命中掩体") :
      object.kind === "gate" ? "命中闸门" : destroyed ? "装置摧毁" : "装置命中";
    this.recordFeedback(owner, destroyed ? "destroy" : "impact", label, at, now);
    if (destroyed && object.kind === "cover") this.shots.push({
      id: `debris-${object.id}`, kind: "debris", team: owner.team, x: object.x, y: object.y,
      radius: 38, startedAt: now, expiresAt: now + 600
    });
  }

  private updateObjects(now: number): void {
    for (const object of this.objects) {
      if (object.hp <= 0 || object.expiresAt <= now) continue;
      if (object.kind === "gate") continue;
      if (object.kind === "wall" && object.activeAt <= now && object.groupId !== "raised") {
        if ([...this.players.values()].some(player => (player.alive || player.downedUntil) && Math.abs(player.x - object.x) < 42 && Math.abs(player.y - object.y) < 42)) {
          object.hp = 0;
          continue;
        }
        object.groupId = "raised";
        const owner = this.players.get(object.ownerId);
        if (owner) for (const ally of this.players.values()) {
          if (!ally.alive || ally.team !== owner.team || distance(ally, object) > 135 || !this.isVisible(object, ally, object.id)) continue;
          this.grantGuard(owner, ally, 26, 3500, now, true);
        }
      }
      if (object.activeAt > now) continue;
      if (object.kind === "station" || object.kind === "jammer") {
        if (now < (object.pulseAt ?? object.activeAt)) continue;
        const owner = this.players.get(object.ownerId);
        if (!owner) continue;
        if (object.kind === "station") {
          const { stationRadius, stationHeal, stationPulses } = SKILL_RULES.medic;
          const pulse = (object.pulseCount ?? 0) + 1;
          object.pulseCount = pulse;
          object.pulseAt = pulse >= stationPulses ? object.expiresAt : now + 760;
          for (const ally of this.players.values()) {
            if (ally.team !== object.team || distance(ally, object) > stationRadius || !this.isVisible(object, ally)) continue;
            if (ally.downedUntil) this.revive(ally, owner, now);
            else if (ally.alive) {
              ally.slowUntil = ally.revealedUntil = ally.markedUntil = ally.healingReducedUntil = 0;
              this.heal(owner, ally, stationHeal, SKILL_NAMES.medic[2], now, object);
            }
          }
          this.addEffect(owner, "repair", object, stationRadius, now, 630);
        } else {
          const { towerRadius, towerDrain } = SKILL_RULES.jammer;
          object.pulseAt = now + 840;
          for (const enemy of this.nearbyPlayers(owner, object, towerRadius, false)) {
            this.inhibit(owner, enemy, 950, "静频塔 · 治疗降低", now, object);
            this.drainShield(owner, enemy, towerDrain, SKILL_NAMES.jammer[2], now, object);
          }
          this.addEffect(owner, "surge", object, towerRadius, now, 630);
        }
      } else if (object.kind === "trap") {
        const a = { x: object.x - Math.cos(object.angle) * 65, y: object.y - Math.sin(object.angle) * 65 };
        const b = { x: object.x + Math.cos(object.angle) * 65, y: object.y + Math.sin(object.angle) * 65 };
        for (const target of this.players.values()) {
          if (!target.alive || target.team === object.team || (target.protectedUntil ?? 0) > now || now < target.trapHitUntil || !this.isVisible(object, target)) continue;
          if (touchesWire(target, a, b, 21)) {
            target.slowUntil = now + 1300; target.revealedUntil = now + 2000; target.trapHitUntil = now + 1200;
            object.hp = 0;
            const owner = this.players.get(object.ownerId);
            if (owner) {
              gainEnergy(owner, ULTIMATE_ENERGY.skillHit);
              this.recordFeedback(owner, "control", "绊线触发 · 减速", target, now, target, 0, 0, object);
            }
            this.shots.push({ id: `trap-hit-${object.id}`, kind: "reveal", variant: "trap", team: object.team,
              x: target.x, y: target.y, radius: 30, startedAt: now, expiresAt: now + 900 });
            break;
          }
        }
      } else if (object.kind === "well") {
        const owner = this.players.get(object.ownerId);
        for (const target of this.players.values()) {
          if (!target.alive || (target.protectedUntil ?? 0) > now || target.team === object.team || distance(target, object) > 160 || !this.isVisible(object, target)) continue;
          if (object.groupId !== "triggered") {
            const pull = normalize(object.x - target.x, object.y - target.y);
            this.movePlayer(target, { x: target.x + pull.x * Math.min(100, distance(target, object)), y: target.y + pull.y * Math.min(100, distance(target, object)) }, owner);
            if (owner) {
              this.recordFeedback(owner, "control", "重力绞盘 · 牵引", target, now, target, 0, 0, object);
              this.applyDamage(owner, target, 12, { x: -pull.x, y: -pull.y }, now, "ultimate", SKILL_NAMES.anchor[2], object);
            }
          }
          target.slowUntil = Math.max(target.slowUntil, now + 90);
        }
        object.groupId = "triggered";
      } else if (object.kind === "node") {
        for (const other of this.objects) {
          if (other.kind !== "node" || other.hp <= 0 || other.expiresAt <= now || other.groupId !== object.groupId || other.id <= object.id || !this.isVisible(object, other)) continue;
          for (const target of this.players.values()) {
            if (!target.alive || target.team === object.team || (target.protectedUntil ?? 0) > now || now < target.fenceHitUntil || !touchesWire(target, object, other, 20) || !this.isVisible(object, target)) continue;
            target.slowUntil = now + 900; target.fenceHitUntil = now + 1000;
            target.revealedUntil = Math.max(target.revealedUntil, now + 2200);
            const owner = this.players.get(object.ownerId);
            if (owner) this.applyDamage(owner, target, 18, normalize(target.x - object.x, target.y - object.y), now, "ultimate", SKILL_NAMES.disruptor[2], object);
          }
        }
      }
    }
    for (let index = this.objects.length - 1; index >= 0; index -= 1) if (this.objects[index].hp <= 0 || this.objects[index].expiresAt <= now) this.objects.splice(index, 1);
  }

  private updateGateStates(now: number): void {
    for (const object of this.objects) {
      if (object.kind !== "gate" || object.hp <= 0 || object.activeAt > now || object.expiresAt <= now) continue;
      const changesAt = object.gateChangesAt ?? now;
      if (object.gateState === "closed") {
        if (now >= changesAt) {
          object.gateState = "open";
          object.gateChangesAt = now + GATE_PHASE_MS;
        }
      } else if (now >= changesAt) {
        const rect = barrierFootprint(object);
        const occupied = [...this.players.values()].some(player => (player.alive || player.downedUntil) && overlapsPlayer(rect, player.x, player.y));
        if (!occupied) {
          object.gateState = "closed";
          object.gateChangesAt = now + GATE_PHASE_MS;
        } else object.gateState = "warning";
      } else if (now >= changesAt - GATE_WARNING_MS) object.gateState = "warning";
    }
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
    const players = [...this.players.values()];
    const bots = players.filter(player => player.bot && player.alive);
    if (!bots.length) return;
    const covers = [...this.arena.covers, ...this.activeBarriers()];
    const navigation = this.navigation ??= new Navigation(this.arena);
    navigation.update(covers);
    const rescuers = new Map<string, SimPlayer>();
    for (const ally of players) {
      if (!ally.downedUntil) continue;
      const helper = bots.filter(p => p.team === ally.team && !rescuers.has(p.id) &&
        distance(ally, p) < (isSupport(p.hero) ? 350 : 225) && this.isVisible(p, ally))
        .sort((a, b) => distance(a, ally) - distance(b, ally) + (Number(b.hero === "medic") - Number(a.hero === "medic")) * 105)[0];
      if (helper) rescuers.set(helper.id, ally);
    }
    for (const bot of bots) {
      const behavior = BOT_BEHAVIOR[bot.botDifficulty];
      const steer = (point: Vec2) => {
        const next = navigation.waypoint(bot, point, now);
        return normalize(next.x - bot.x, next.y - bot.y);
      };
      const downed = rescuers.get(bot.id);
      if (downed) {
        const gap = distance(bot, downed);
        const movement = gap > RESCUE.distance - 8 ? steer(downed) : { x: 0, y: 0 };
        const station = bot.hero === "medic" && gap <= SKILL_RULES.medic.stationReach &&
          canUseUltimate(bot) && (gap > RESCUE.distance || downed.downedUntil! - now < 1200);
        this.inputs.set(bot.id, {
          protocolVersion: PROTOCOL_VERSION, seq: bot.lastInputSeq + 1, clientTime: now,
          moveX: movement.x, moveY: movement.y, aimAngle: Math.atan2(downed.y - bot.y, downed.x - bot.x), aimDistance: gap,
          firePressed: false, abilityPressed: false, tacticalPressed: false, ultimatePressed: station
        });
        this.inputReceivedAt.set(bot.id, now);
        continue;
      }
      const allies = players.filter(p => p.team === bot.team && p.id !== bot.id && p.alive);
      const ally = bot.hero === "medic" || bot.hero === "escort" ? allies.filter(p =>
        distance(bot, p) <= (bot.hero === "medic" ? SKILL_RULES.medic.healReach : SKILL_RULES.escort.guardReach) &&
        hasLineOfSight(bot, p, covers)).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0] : undefined;
      const needsHeal = ally && bot.hero === "medic" && ally.hp <= ally.maxHp - 17 && now >= bot.abilityCooldownUntil &&
        (ally.healingReducedUntil <= now || this.mode === "5v5" && ally.hp <= ally.maxHp * .35);
      const saveAlly = ally && bot.hero === "escort" && ally.hp < ally.maxHp * .72 && distance(bot, ally) <= SKILL_RULES.escort.guardReach &&
        ally.guard <= 10 && now >= bot.abilityCooldownUntil;
      const basicHealReach = bot.hero === "medic" ? SKILL_RULES.medic.basicHealReach :
        bot.hero === "escort" ? SKILL_RULES.escort.basicHealReach : 0;
      const basicHealAlly = ally && ally.hp < ally.maxHp * .9 && distance(bot, ally) <= basicHealReach &&
        now >= bot.fireReadyAt ? ally : undefined;
      const targets = players
        .filter(target => target.alive && (target.protectedUntil ?? 0) <= now && target.team !== bot.team &&
          distance(bot, target) <= VISION_RANGE && hasLineOfSight(bot, target, covers))
        .sort((a, b) => distance(bot, a) - distance(bot, b));
      let state = this.botStates.get(bot.id);
      const target = targets.find(candidate => (candidate.markedUntil ?? 0) > now) ??
        targets.find(candidate => candidate.id === state?.targetId) ?? targets[0];
      if (basicHealAlly && !(needsHeal && basicHealAlly.hp <= basicHealAlly.maxHp * .4) && !saveAlly) {
        this.inputs.set(bot.id, {
          protocolVersion: PROTOCOL_VERSION, seq: bot.lastInputSeq + 1, clientTime: now,
          moveX: 0, moveY: 0, aimAngle: Math.atan2(basicHealAlly.y - bot.y, basicHealAlly.x - bot.x), aimDistance: distance(bot, basicHealAlly),
          firePressed: true, abilityPressed: false, tacticalPressed: false, ultimatePressed: false
        });
        this.inputReceivedAt.set(bot.id, now);
        continue;
      }
      if (ally && (needsHeal || saveAlly)) {
        this.inputs.set(bot.id, {
          protocolVersion: PROTOCOL_VERSION, seq: bot.lastInputSeq + 1, clientTime: now,
          moveX: 0, moveY: 0, aimAngle: Math.atan2(ally.y - bot.y, ally.x - bot.x), aimDistance: distance(bot, ally),
          firePressed: false, abilityPressed: !bot.previousAbility, tacticalPressed: false, ultimatePressed: false
        });
        this.inputReceivedAt.set(bot.id, now);
        continue;
      }
      if (this.mode === "5v5" && bot.hero === "medic" && canUseUltimate(bot) && !bot.previousUltimate) {
        const { stationReach, stationRadius } = SKILL_RULES.medic;
        const patients = [bot, ...allies].filter(p => p.hp <= p.maxHp * .65 &&
          distance(bot, p) <= stationReach && this.isVisible(bot, p));
        let placed = false;
        for (const patient of patients.sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)) {
          const aimAngle = patient === bot ? bot.aimAngle : Math.atan2(patient.y - bot.y, patient.x - bot.x);
          const aimDistance = Math.max(60, distance(bot, patient));
          const station = this.aimPosition(bot, aimDistance, stationReach, aimAngle);
          if (distance(patient, station) > stationRadius || !this.isVisible(station, patient)) continue;
          this.inputs.set(bot.id, {
            protocolVersion: PROTOCOL_VERSION, seq: bot.lastInputSeq + 1, clientTime: now,
            moveX: 0, moveY: 0, aimAngle, aimDistance,
            firePressed: false, abilityPressed: false, tacticalPressed: false, ultimatePressed: true
          });
          this.inputReceivedAt.set(bot.id, now);
          placed = true;
          break;
        }
        if (placed) continue;
      }
      const pack = bot.hp < bot.maxHp * .62 ? this.arena.packs.filter((p, i) =>
        this.packReadyAt[i] <= now && distance(bot, p) < (target ? 255 : 500))
        .sort((a, b) => distance(bot, a) - distance(bot, b))[0] : undefined;
      const objective = this.control && this.botObjective(bot, players, now);
      const healGoal = this.mode === "5v5" && bot.hero === "medic" ? allies.filter(p =>
        p.hp <= p.maxHp * .72 && distance(bot, p) <= (target ? 500 : 820))
        .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0] : undefined;
      if (!target) {
        this.botStates.delete(bot.id);
        const center = { x: this.arena.width / 2, y: this.arena.height / 2 };
        // Search public landmarks when no opponent is visible in the small arena.
        const patrol = Math.floor((now - (this.roundEndsAt - ROUND_DURATION_MS)) / 8000) % 3;
        const goal = pack ?? healGoal ?? objective ?? (patrol === 0 ? center : this.arena.spawns[1 - bot.team][patrol - 1]);
        const movement = distance(bot, goal) > 18 ? steer(goal) : { x: 0, y: 0 };
        this.inputs.set(bot.id, {
          protocolVersion: PROTOCOL_VERSION, seq: bot.lastInputSeq + 1, clientTime: now,
          moveX: movement.x, moveY: movement.y, aimAngle: bot.aimAngle,
          aimDistance: 240, firePressed: false, abilityPressed: false, tacticalPressed: false, ultimatePressed: false
        });
        this.inputReceivedAt.set(bot.id, now);
        continue;
      }
      if (!state || state.targetId !== target.id) {
        state = {
          targetId: target.id, spottedAt: now, nextAimAt: now, aimAngle: bot.aimAngle,
          observedPosition: { x: target.x, y: target.y }, observedVelocity: { x: 0, y: 0 }, observedTurn: 0
        };
        this.botStates.set(bot.id, state);
      }
      const dx = target.x - bot.x;
      const dy = target.y - bot.y;
      const range = distance(bot, target);
      if (behavior.lead) observeBotTarget(state, target, dt, behavior.predictTurns);
      if (now >= state.nextAimAt) {
        const point = predictBotIntercept(bot, target, state, behavior.lead, covers, this.arena);
        state.aimAngle = normalizeAngle(Math.atan2(point.y - bot.y, point.x - bot.x) + (Math.random() * 2 - 1) * behavior.aimError);
        state.nextAimAt = now + behavior.aimRefreshMs;
      }
      const idealRange = bot.hero === "tank" ? 170 : bot.hero === "anchor" ? 280 : bot.hero === "siege" ? 405 : 340;
      let movement = normalize(
        range < idealRange ? -dx + dy * 0.25 : dx,
        range < idealRange ? -dy - dx * 0.25 : dy
      );
      const aim = bot.aimAngle + clamp(angleDelta(bot.aimAngle, state.aimAngle), -behavior.turnSpeed * dt, behavior.turnSpeed * dt);
      const safe = (dir: Vec2, length: number) => !isPit(this.arena, resolvePlayerPosition(bot, {
        x: bot.x + dir.x * length, y: bot.y + dir.y * length
      }, covers, this.arena));
      if (pack) movement = steer(pack);
      else if (healGoal && (distance(bot, healGoal) > SKILL_RULES.medic.healReach - 40 || !this.isVisible(bot, healGoal))) movement = steer(healGoal);
      else if (objective && (distance(bot, objective) > objective.radius * .8 || isFrontline(bot.hero))) {
        movement = distance(bot, objective) > 42 ? steer(objective) : { x: 0, y: 0 };
      } else if (range > idealRange + 60) movement = steer(target);
      if (this.control && !safe(movement, 35)) movement = { x: 0, y: 0 };
      const contactMs = now - state.spottedAt;
      const firingMs = contactMs - behavior.reactionMs;
      const inBurst = firingMs >= 0 && firingMs % (behavior.burstMs + behavior.pauseMs) < behavior.burstMs;
      const aligned = Math.abs(angleDelta(bot.aimAngle, state.aimAngle)) < 0.25;
      // Hard bots wait for their weapon to come on target before spending a shot.
      const weapon = HEROES[bot.hero];
      const fireAligned = bot.botDifficulty === "hard"
        ? Math.abs(angleDelta(aim, state.aimAngle)) < clamp(Math.atan2(18, range) + weapon.spreadRadians / 4, 0.035, 0.18)
        : aligned;
      const returnBeacon = bot.hero === "assault" && bot.hp < bot.maxHp * 0.7 && this.objects.some(object => object.ownerId === bot.id && object.kind === "beacon" && object.hp > 0 && object.expiresAt - now < 1900);
      const cleanse = bot.hero === "medic" && (bot.slowUntil > now || bot.revealedUntil > now ||
        !!ally && distance(bot, ally) <= SKILL_RULES.medic.cleanseReach && (ally.slowUntil > now || ally.revealedUntil > now));
      let finishAbility = bot.hero === "medic" ? false : bot.hero === "escort" ? bot.hp <= bot.maxHp * .6 && bot.guard <= 10 :
        bot.hero === "jammer" ? aligned && range < SKILL_RULES.jammer.dartReach :
          bot.hero === "siege" ? aligned && range < SKILL_RULES.siege.reach :
            bot.hero === "anchor" ? aligned && range < 460 : range < idealRange * 1.5;
      let useTactical = bot.hero === "medic" ? cleanse : bot.hero === "escort" ? range < 360 : bot.hero === "jammer" ?
        range < SKILL_RULES.jammer.pulseReach && (target.shield + target.guard > 0) :
        bot.hero === "siege" ? range < 155 : bot.hero === "assault" || range < (bot.hero === "disruptor" ? 480 : 180);
      if (this.control) {
        const forward = { x: Math.cos(aim), y: Math.sin(aim) };
        if (bot.hero === "assault") finishAbility &&= safe(movement.x || movement.y ? movement : forward, 174);
        if (bot.hero === "tank") useTactical &&= safe(forward, 144);
        if (bot.hero === "siege") useTactical &&= safe(forward, -SKILL_RULES.siege.retreat - 14);
      }
      const woundedAlly = !!ally && ally.hp < ally.maxHp * .72 && distance(bot, ally) <= 215;
      const combo = this.objects.some(o => o.team === bot.team && (o.kind === "well" || o.kind === "node") &&
        distance(o, target) < 180 && o.expiresAt > now + 900);
      let useUltimate = bot.hero === "medic" && this.mode === "5v5" ? false :
        bot.hero === "medic" || bot.hero === "escort" ? bot.hp < bot.maxHp * .62 || woundedAlly :
        bot.hero === "jammer" ? range < 330 : bot.hero === "siege" ? aligned && range < 435 :
        aligned && range < (bot.hero === "tank" ? 295 : 420);
      let aimDistance = bot.hero === "medic" ? 60 : bot.hero === "escort" ? clamp(range * .5, 65, 220) : clamp(range, 60, 465);
      if (useUltimate && canUseUltimate(bot) && (bot.hero === "tank" || bot.hero === "disruptor")) {
        const barriers = this.activeBarriers();
        const standing = players.filter(p => p.alive || p.downedUntil);
        const wall = bot.hero === "tank";
        const at = (wall ? [range + 78, range - 78, 140] : [range, range - 60, range + 50]).find(d => {
          const point = this.aimPosition(bot, d, wall ? 300 : 420, aim);
          return wall ? wallPlacement(point, aim, this.arena, barriers, standing).some(p => p.valid) :
            !fencePlacement(point, this.arena, barriers).error;
        });
        if (at === undefined) useUltimate = false;
        else aimDistance = at;
      }
      this.inputs.set(bot.id, {
        protocolVersion: PROTOCOL_VERSION, seq: bot.lastInputSeq + 1, clientTime: now, moveX: movement.x, moveY: movement.y, aimAngle: aim,
        aimDistance,
        firePressed: inBurst && fireAligned && range <= weapon.range,
        abilityPressed: contactMs >= behavior.abilityDelayMs && finishAbility && now >= bot.abilityCooldownUntil,
        tacticalPressed: returnBeacon || contactMs >= behavior.abilityDelayMs + 700 && now >= bot.tacticalCooldownUntil && useTactical,
        ultimatePressed: contactMs >= (combo ? 350 : behavior.ultimateDelayMs) && canUseUltimate(bot) && useUltimate
      });
      this.inputReceivedAt.set(bot.id, now);
    }
  }

  private botObjective(bot: SimPlayer, roster: SimPlayer[], now: number) {
    const elapsed = now - this.startedAt;
    const squad = roster.filter(p => p.team === bot.team)
      .sort((a, b) => Number(isSupport(b.hero) || isFrontline(b.hero)) - Number(isSupport(a.hero) || isFrontline(a.hero)));
    const slot = squad.indexOf(bot);
    // Send a front line and support together. Rotate the pair between fights.
    const flank = (Math.floor(elapsed / 45_000) + bot.team) % 2 === 0 ? 0 : 2;
    const lane = elapsed < CONTROL.open ? (slot < 3 ? flank : 2 - flank) :
      slot < 2 ? 1 : slot < 4 ? flank : 2 - flank;
    const zones = this.control!.state.zones;
    if (zones[lane].owner === bot.team && !zones[lane].capturing && !zones[lane].contested) {
      const next = zones.findIndex((z, i) => i !== lane && (i !== 1 || elapsed >= CONTROL.open) &&
        (z.owner !== bot.team || z.contested || z.capturing !== null));
      if (next !== -1) return ZONES[next];
    }
    return ZONES[lane];
  }

  private checkRoundEnd(now: number): void {
    if (this.phase !== "round") return;
    const roster = [...this.players.values()];
    const alive = ([0, 1] as TeamId[]).map(team => roster.filter(player => player.team === team && player.alive));
    // A wipe cannot be rescued manually. A deployed repair station can still save the team.
    for (const player of roster) {
      if (player.downedUntil && !alive[player.team].length && !this.objects.some(o =>
        o.team === player.team && o.kind === "station" && o.hp > 0 && o.expiresAt > now &&
        (o.pulseAt ?? o.activeAt) < Math.min(o.expiresAt, player.downedUntil!) &&
        distance(o, player) <= SKILL_RULES.medic.stationRadius && this.isVisible(o, player))) {
        this.finishDowned(player, now);
      }
    }
    if (this.control) {
      this.control.update(roster, this.scores, now);
      if (!this.control.state.finish) return;
      if (this.scores[0] !== this.scores[1]) this.roundWinners.push(this.scores[0] > this.scores[1] ? 0 : 1);
      this.finishMatch(now);
      return;
    }
    if (now < this.roundEndsAt && roster.some(p => p.downedUntil && !alive[p.team].length)) return;
    let winner: TeamId | null = null;
    if (!alive[0].length && !alive[1].length) {
      this.phase = "roundEnd";
      this.roundEndsAt = now + ROUND_OUTCOME_MS + INTERMISSION_MS;
      this.replayRound = true;
      this.events.push({ message: "双方同时倒下，重赛本回合" });
      return;
    }
    if (!alive[0].length) winner = 1;
    else if (!alive[1].length) winner = 0;
    if (winner === null && this.phase === "round" && now >= this.roundEndsAt) {
      const health = alive.map(team => team.reduce((sum, player) => sum + player.hp / player.maxHp, 0));
      if (alive[0].length !== alive[1].length) winner = alive[0].length > alive[1].length ? 0 : 1;
      else if (Math.abs(health[0] - health[1]) > .0001) winner = health[0] > health[1] ? 0 : 1;
      else {
        this.phase = "roundEnd";
        this.roundEndsAt = now + ROUND_OUTCOME_MS + INTERMISSION_MS;
        this.replayRound = true;
        this.events.push({ message: "时间到，双方存活人数与剩余生命比例持平，重赛本回合" });
        return;
      }
    }
    if (winner !== null) {
      this.scores[winner] += 1;
      this.roundWinners.push(winner);
      this.phase = this.scores[winner] >= MATCH_WINS ? "matchEnd" : "roundEnd";
      this.roundEndsAt = now + ROUND_OUTCOME_MS + (this.phase === "roundEnd" ? INTERMISSION_MS : 0);
      this.events.push({ message: winner === 0 ? "蓝队赢下回合" : "红队赢下回合" });
      if (this.phase === "matchEnd") this.finishMatch(now);
    }
  }

  private finishMatch(now: number): void {
    this.phase = "matchEnd";
    this.roundEndsAt = now + ROUND_OUTCOME_MS;
    this.result = {
      durationMs: Math.min(now - this.startedAt, this.control ? CONTROL.limit : Infinity),
      roundWinners: [...this.roundWinners],
      players: [...this.players.values()].map(({ id, name, team, hero, bot, kills, deaths, damage, healing, blocked, rescues }) =>
        ({ id, name, team, hero, bot, kills, deaths, rescues, damage: Math.round(damage), healing: Math.round(healing), blocked: Math.round(blocked) }))
    };
    const [blue, red] = this.scores;
    this.events.push({ message: blue === red ? "双方平局" : blue > red ? "蓝队赢得比赛" : "红队赢得比赛" });
  }
}

export function wallPlacement(center: Vec2, aimAngle: number, arena: ArenaLayout, barriers: MapRect[], players: Vec2[]) {
  const blocked = [...arena.covers, ...barriers, ...arena.fixtures.filter(f => f.kind === "gate").map(barrierFootprint)];
  const angle = aimAngle + Math.PI / 2;
  return [-32, 0, 32].map(offset => {
    const point = { x: center.x + Math.cos(angle) * offset, y: center.y + Math.sin(angle) * offset };
    const rect = barrierFootprint({ kind: "wall", ...point });
    const valid = !players.some(p => distance(p, point) < 56) && !isPit(arena, point, 22) &&
      !blocked.some(cover => rectsOverlap(rect, cover)) &&
      point.x >= 40 && point.x <= arena.width - 40 && point.y >= 40 && point.y <= arena.height - 40;
    return { ...point, valid };
  });
}

export function fencePlacement(center: Vec2, arena: ArenaLayout, barriers: MapRect[]) {
  const covers = [...arena.covers, ...barriers];
  const vertices = [0, 1, 2].map(i => {
    const angle = -Math.PI / 2 + i * Math.PI * 2 / 3;
    return { x: clamp(center.x + Math.cos(angle) * 85, 25, arena.width - 25),
      y: clamp(center.y + Math.sin(angle) * 85, 25, arena.height - 25), angle };
  });
  const occupied = vertices.some(p => isPit(arena, p, 16) || covers.some(c =>
    p.x > c.x - 16 && p.x < c.x + c.width + 16 && p.y > c.y - 16 && p.y < c.y + c.height + 16));
  const error = occupied ? "围栏节点需要空旷位置，请调整鼠标落点" :
    vertices.some((p, i) => !hasLineOfSight(p, vertices[(i + 1) % 3], covers)) ? "电子围栏不能穿过高墙，请调整落点" : undefined;
  return { vertices, error };
}

export function skillPosition(player: Vec2 & { aimAngle: number }, requested: number, maximum: number, highCovers: MapRect[], arena: ArenaLayout): Vec2 {
  const direction = { x: Math.cos(player.aimAngle), y: Math.sin(player.aimAngle) };
  let range = clamp(requested, 60, maximum);
  for (const cover of highCovers) {
    const hit = rayRect(player, direction, range, cover);
    if (hit !== null) range = Math.min(range, Math.max(0, hit - 30));
  }
  let position: Vec2;
  do {
    position = { x: clamp(player.x + direction.x * range, 25, arena.width - 25), y: clamp(player.y + direction.y * range, 25, arena.height - 25) };
    const occupied = isPit(arena, position, 14) || [...arena.covers, ...highCovers].some(cover => position.x > cover.x - 16 && position.x < cover.x + cover.width + 16 && position.y > cover.y - 16 && position.y < cover.y + cover.height + 16);
    if (!occupied || range === 0) return position;
    range = Math.max(0, range - 10);
  } while (true);
}

export function hasLineOfSight(from: Vec2, to: Vec2, covers: MapRect[] = ARENAS.station.covers): boolean {
  const direction = normalize(to.x - from.x, to.y - from.y);
  const range = distance(from, to);
  return !covers.some(rect => rect.kind === "high" && rayRect(from, direction, range, rect) !== null);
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

export function rayCircle(origin: Vec2, direction: Vec2, center: Vec2, radius: number): number | null {
  const x = center.x - origin.x, y = center.y - origin.y;
  const along = x * direction.x + y * direction.y;
  const perpendicularSquared = x * x + y * y - along * along;
  if (perpendicularSquared > radius * radius || along < -radius) return null;
  return Math.max(0, along - Math.sqrt(Math.max(0, radius * radius - perpendicularSquared)));
}

export function rayArc(origin: Vec2, direction: Vec2, center: Vec2, radius: number, facing: number, halfAngle: number, maxDistance: number): number | null {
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

function nearestOnSegment(point: Vec2, a: Vec2, b: Vec2): Vec2 {
  const dx = b.x - a.x, dy = b.y - a.y;
  const amount = clamp(((point.x - a.x) * dx + (point.y - a.y) * dy) / Math.max(1, dx * dx + dy * dy), 0, 1);
  return { x: a.x + dx * amount, y: a.y + dy * amount };
}

function distanceToSegment(point: Vec2, a: Vec2, b: Vec2): number {
  return distance(point, nearestOnSegment(point, a, b));
}

// A dash crosses the space between frames. A beacon recall only touches its destination.
function touchesWire(target: SimPlayer, a: Vec2, b: Vec2, radius: number): boolean {
  if (distanceToSegment(target, a, b) <= radius) return true;
  const from = target.dashStart;
  if (!from) return false;
  const direction = normalize(target.x - from.x, target.y - from.y);
  return raySegment(from, direction, distance(from, target), a, b) !== null ||
    distanceToSegment(a, from, target) <= radius || distanceToSegment(b, from, target) <= radius;
}

export function raySegment(origin: Vec2, direction: Vec2, maxDistance: number, a: Vec2, b: Vec2): number | null {
  const dx = b.x - a.x, dy = b.y - a.y;
  const determinant = direction.x * dy - direction.y * dx;
  if (Math.abs(determinant) < .0001) return null;
  const x = a.x - origin.x, y = a.y - origin.y;
  const along = (x * dy - y * dx) / determinant;
  const across = (x * direction.y - y * direction.x) / determinant;
  return along >= 0 && along <= maxDistance && across >= 0 && across <= 1 ? along : null;
}

function rectsOverlap(a: {x: number; y: number; width: number; height: number}, b: {x: number; y: number; width: number; height: number}): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function rayRect(origin: Vec2, direction: Vec2, maxDistance: number, rect: MapRect): number | null {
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

function overlapsPlayer(rect: MapRect, x: number, y: number): boolean {
  const nearestX = clamp(x, rect.x, rect.x + rect.width);
  const nearestY = clamp(y, rect.y, rect.y + rect.height);
  return (x - nearestX) ** 2 + (y - nearestY) ** 2 < 20 ** 2;
}

// Recall ignores the path. A temporary wall can rise on the beacon after placement.
export function recallLanding(beacon: Vec2, covers: MapRect[], arena: ArenaLayout): Vec2 | undefined {
  if (!covers.some(rect => overlapsPlayer(rect, beacon.x, beacon.y))) return beacon;
  for (let radius = 4; radius <= 96; radius += 4) {
    for (let i = 0; i < 16; i++) {
      const angle = i * Math.PI / 8;
      const x = beacon.x + Math.cos(angle) * radius;
      const y = beacon.y + Math.sin(angle) * radius;
      if (x < 20 || x > arena.width - 20 || y < 20 || y > arena.height - 20) continue;
      if (!isPit(arena, { x, y }) && !covers.some(rect => overlapsPlayer(rect, x, y))) return { x, y };
    }
  }
}

function resolveMovement(origin: Vec2, destination: Vec2, covers: MapRect[], arena: ArenaLayout): Vec2 {
  let x = destination.x;
  let y = origin.y;
  for (const rect of covers) {
    if (overlapsPlayer(rect, x, y)) x = origin.x;
  }
  y = destination.y;
  for (const rect of covers) {
    if (overlapsPlayer(rect, x, y)) y = origin.y;
  }
  return {
    x: clamp(x, 20, arena.width - 20),
    y: clamp(y, 20, arena.height - 20)
  };
}

export function resolvePlayerPosition(origin: Vec2, destination: Vec2, covers: MapRect[], arena: ArenaLayout): Vec2 {
  const steps = Math.max(1, Math.ceil(distance(origin, destination) / 10));
  const increment = { x: (destination.x - origin.x) / steps, y: (destination.y - origin.y) / steps };
  let current = origin;
  for (let step = 1; step <= steps; step += 1) {
    const desired = {
      x: current.x + increment.x,
      y: current.y + increment.y
    };
    const resolved = resolveMovement(current, desired, covers, arena);
    if (isPit(arena, resolved)) return resolved;
    if (Math.abs(resolved.x - desired.x) > 0.01 && Math.abs(resolved.y - desired.y) > 0.01) break;
    current = resolved;
  }
  return current;
}
