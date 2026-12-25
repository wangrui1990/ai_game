import type { PlayerSnapshot, TeamId } from "./index.js";

export const CONTROL = {
  open: 60_000, surge: 270_000, finish: 315_000, regulation: 420_000, limit: 480_000,
  target: 360, lead: 180, capture: 3000, secure: 3000, wave: 8000, lateWave: 7000,
  surgeRate: 1.5
} as const;

// The two outer zones straddle the large health packs. The centre fits between the pits.
export const ZONES = [
  { label: "A", x: 1344, y: 372, radius: 116 },
  { label: "B", x: 1344, y: 780, radius: 150 },
  { label: "C", x: 1344, y: 1188, radius: 116 }
] as const;

export type ZoneState = {
  owner: TeamId | null;
  capturing: TeamId | null;
  progress: number;
  contested: boolean;
};
export type ControlState = {
  startedAt: number;
  zones: ZoneState[];
  overtime: boolean;
  finish?: "domination" | "points" | "time" | "draw";
};

export class ControlMatch {
  readonly state: ControlState;
  private points = [0, 0];
  private wipes = [0, 0];
  private eliminated = [false, false];
  private secureSince?: number;
  private lastLeader?: TeamId;
  private lastTick: number;

  constructor(start: number) {
    this.lastTick = start;
    this.state = {
      startedAt: start, overtime: false,
      zones: ZONES.map(() => ({ owner: null, capturing: null, progress: 0, contested: false }))
    };
  }

  nextWave(now: number): number {
    const elapsed = now - this.state.startedAt;
    const transition = Math.ceil(CONTROL.surge / CONTROL.wave) * CONTROL.wave;
    const late = elapsed >= transition;
    const origin = this.state.startedAt + (late ? transition : 0);
    const interval = late ? CONTROL.lateWave : CONTROL.wave;
    return origin + (Math.floor((now - origin) / interval) + 1) * interval;
  }

  update(players: PlayerSnapshot[], scores: [number, number], now: number): void {
    const elapsed = now - this.state.startedAt;
    const previous = this.lastTick;
    this.lastTick = now;
    const active = players.filter(p => p.alive && p.connected);
    const out = [0, 1].map(team => !players.some(p => p.team === team && (p.alive || p.downedUntil)));
    if (out[0] && out[1]) this.wipes.fill(0);
    else for (const team of [0, 1]) {
      if (!out[team] || this.eliminated[team]) continue;
      this.wipes[team]++;
      this.wipes[1 - team] = 0;
    }
    this.eliminated = out;
    for (const [i, zone] of this.state.zones.entries()) {
      const point = ZONES[i];
      const unlocked = this.state.startedAt + (i === 1 ? CONTROL.open : 0);
      if (now < unlocked) continue;
      const dt = Math.max(0, Math.min(now, this.state.startedAt + CONTROL.limit) - Math.max(previous, unlocked));
      const inside = active.filter(p => Math.hypot(p.x - point.x, p.y - point.y) <= point.radius);
      const team = inside[0]?.team;
      zone.contested = inside.some(p => p.team !== team);
      if (zone.contested) continue;
      if (team !== undefined && team !== zone.owner) {
        if (zone.capturing !== team) zone.progress = 0;
        zone.capturing = team;
        zone.progress += dt / CONTROL.capture;
        if (zone.progress < 1) continue;
        zone.owner = team;
        zone.capturing = null;
        zone.progress = 0;
      } else {
        zone.progress = Math.max(0, zone.progress - dt / CONTROL.capture);
        if (!zone.progress) zone.capturing = null;
      }
      if (zone.owner !== null) {
        const rate = elapsed >= CONTROL.surge ? CONTROL.surgeRate : i === 1 ? 1 : .75;
        this.points[zone.owner] += dt * rate / 1000;
        scores[zone.owner] = Math.floor(this.points[zone.owner]);
      }
    }
    const leader = scores[0] === scores[1] ? undefined : scores[0] > scores[1] ? 0 : 1;
    const margin = Math.abs(scores[0] - scores[1]);
    const sweep = leader !== undefined && elapsed >= CONTROL.surge && margin >= CONTROL.lead && this.wipes[1 - leader] >= 2;
    const atGoal = elapsed >= CONTROL.finish && Math.max(...scores) >= CONTROL.target;
    const timed = elapsed >= CONTROL.regulation;
    const remainingPoints = Math.ceil((CONTROL.limit - elapsed) / 1000 * CONTROL.surgeRate * ZONES.length);
    if (elapsed >= CONTROL.limit || timed && margin > remainingPoints) {
      this.state.finish = leader === undefined ? "draw" : "time";
      return;
    }
    if (leader !== this.lastLeader) this.secureSince = undefined;
    this.lastLeader = leader;
    const challenged = leader === undefined || this.state.zones.some(z =>
      z.owner === leader && (z.contested || z.capturing !== null) || z.owner === null && z.contested);
    if (!sweep && !atGoal && !timed) {
      this.state.overtime = false;
      this.secureSince = undefined;
      return;
    }
    if (challenged) {
      this.secureSince = undefined;
      this.state.overtime = true;
      return;
    }
    this.secureSince ??= now;
    if (!this.state.overtime || now - this.secureSince >= CONTROL.secure) {
      this.state.finish = sweep ? "domination" : timed ? "time" : "points";
    }
  }
}
