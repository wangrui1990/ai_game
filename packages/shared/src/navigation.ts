import { isPit, type ArenaLayout, type MapRect, type Point } from "./arenas.js";

const step = 32;

// Cache a clearance grid for the whole squad. Gates and player walls can change it.
export class Navigation {
  private readonly cols: number;
  private readonly rows: number;
  private readonly blocked: Uint8Array;
  private readonly queue: Int32Array;
  private readonly firstStep: Int32Array;
  private readonly paths = new Map<string, { goal: number; next: Point; until: number }>();
  private layout = "";

  constructor(private readonly arena: ArenaLayout) {
    this.cols = Math.ceil(arena.width / step);
    this.rows = Math.ceil(arena.height / step);
    const size = this.cols * this.rows;
    this.blocked = new Uint8Array(size);
    this.queue = new Int32Array(size);
    this.firstStep = new Int32Array(size);
  }

  update(covers: MapRect[]) {
    const layout = covers.slice(this.arena.covers.length).map(r => [r.x, r.y, r.width].join(",")).join("/") || "open";
    if (layout === this.layout) return;
    this.layout = layout;
    this.paths.clear();
    for (let i = 0; i < this.blocked.length; i++) {
      const p = this.point(i);
      this.blocked[i] = Number(p.x < 20 || p.y < 20 || p.x > this.arena.width - 20 ||
        p.y > this.arena.height - 20 || isPit(this.arena, p, 25) ||
        covers.some(r => p.x > r.x - 23 && p.x < r.x + r.width + 23 &&
          p.y > r.y - 23 && p.y < r.y + r.height + 23));
    }
  }

  private point(i: number) {
    const x = i % this.cols * step, y = Math.floor(i / this.cols) * step;
    return { x: x + Math.min(step, this.arena.width - x) / 2, y: y + Math.min(step, this.arena.height - y) / 2 };
  }

  private cell(p: Point) {
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) return -1;
    const col = Math.max(0, Math.min(this.cols - 1, Math.floor(p.x / step)));
    const row = Math.max(0, Math.min(this.rows - 1, Math.floor(p.y / step)));
    return row * this.cols + col;
  }

  waypoint(bot: Point & { id: string }, target: Point, now: number): Point {
    const goal = this.cell(target);
    const start = this.cell(bot);
    if (start < 0 || goal < 0) return bot;
    const path = this.paths.get(bot.id);
    if (path && path.goal === goal && now < path.until && Math.hypot(path.next.x - bot.x, path.next.y - bot.y) > 10) return path.next;
    if (start === goal) return target;
    const { queue, firstStep, blocked, cols } = this;
    // Record the first move on discovery so blocked starts need no path backtracking.
    firstStep.fill(-1);
    firstStep[start] = start;
    queue[0] = start;
    let best = start, gap = Infinity;
    const offsets = [1, -1, cols, -cols, cols + 1, cols - 1, 1 - cols, -cols - 1];
    for (let head = 0, tail = 1; head < tail; head++) {
      const i = queue[head];
      const cost = (i % cols - goal % cols) ** 2 + (Math.floor(i / cols) - Math.floor(goal / cols)) ** 2;
      if (cost < gap) { best = i; gap = cost; }
      if (!cost) break;
      for (const d of offsets) {
        const j = i + d;
        if (j < 0 || j >= blocked.length || blocked[j] || firstStep[j] !== -1 || Math.abs(i % cols - j % cols) > 1) continue;
        if (Math.abs(d) > 1 && Math.abs(d) !== cols && (blocked[i + Math.sign(d) * cols] || blocked[j - Math.sign(d) * cols])) continue;
        firstStep[j] = i === start ? j : firstStep[i];
        queue[tail++] = j;
      }
    }
    if (best === start) return bot;
    const next = this.point(firstStep[best]);
    this.paths.set(bot.id, { goal, next, until: now + 350 });
    return next;
  }
}
