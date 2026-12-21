import type { HeroId, TeamId } from "@ai-game/shared";
import { circle, glow, gradient, line, panel, plate, polygon, surface, type Context, type Paint } from "./paint";

const sprites = new Map<string, HTMLCanvasElement>();
let shadow: HTMLCanvasElement | undefined;
const edge = "#081324";

const suits: Record<HeroId, [string, string, string, string]> = {
  assault: ["#ffffff", "#d1ecfa", "#6f99ae", "#285175"],
  tank: ["#ffffec", "#f8d88e", "#b38b47", "#6c4729"],
  disruptor: ["#fff8ff", "#d1b1ff", "#9267df", "#49337a"],
  anchor: ["#ffe9bd", "#ffac68", "#d05b38", "#75332a"]
};

function form(ctx: Context, path: string, fill: Paint, stroke?: string, width = 1.1): void {
  const shape = new Path2D(path);
  ctx.fillStyle = fill; ctx.fill(shape);
  if (stroke) { ctx.lineWidth = width; ctx.strokeStyle = stroke; ctx.stroke(shape); }
}

function gear(ctx: Context, hero: HeroId, light: string): void {
  const steel = gradient(ctx, 25, 0, 39, 0, "#274359", "#d6f0ff", "#48758c", "#19293f", "#87b3c9");
  // Both gauntlets converge on the forward axis, aligned with the projectile.
  for (const dir of [-1, 1]) {
    ctx.save(); ctx.translate(32, 0); ctx.scale(dir, 1);
    form(ctx, "M8 13L14 14 22 24 18 33 5 29 1 18Z", "#22364b", edge, 2);
    form(ctx, "M7 14L13 13 19 20 14 27 6 22Z", gradient(ctx, 10, 13, 15, 24, ...suits[hero]), edge);
    line(ctx, [9, 15, 14, 20], "#ffffffb3", 1.2);
    plate(ctx, 3, 10, 7, 9, 2, "#395065", edge);
    for (let i = 0; i < 3; i++) line(ctx, [5, 12 + 2 * i, 9, 12 + 2 * i], "#122033");
    ctx.restore();
  }
  if (hero === "anchor") {
    plate(ctx, 25, 8, 14, 17, 3, steel, edge, 1.5);
    for (const d of [-1, 1]) {
      ctx.save(); ctx.translate(32, 0); ctx.scale(d, 1);
      form(ctx, "M1 6L9 1 12 5 10 14 6 16 7 8 2 12Z", gradient(ctx, 6, 2, 12, 17, "#fffbe4", "#95b2be", "#33445e"), edge, 1.5);
      ctx.restore();
    }
    circle(ctx, 32, 11, 4, "#173147", edge);
    circle(ctx, 32, 11, 2.5, light);
  } else if (hero === "tank") {
    plate(ctx, 23, 6, 18, 18, 3, "#182537", edge);
    for (const x of [25, 33]) {
      plate(ctx, x, 2, 6, 15, 1.5, gradient(ctx, x, 0, x + 6, 0, "#648193", "#d6e8ea", "#334c67"), edge);
      panel(ctx, x - .4, 3, 6.8, 3, .6, "#20314a");
      panel(ctx, x, 4, 6, 1, .4, light);
    }
    plate(ctx, 24, 13, 16, 10, 2, "#987542", edge);
    line(ctx, [26, 14, 38, 14], "#f6ddae", 1.4);
  } else {
    const rifle = hero === "disruptor";
    plate(ctx, 29, rifle ? 1 : 4, 6, 19, 1.2, steel, edge, 1.4);
    plate(ctx, 27.5, rifle ? 9 : 6, 9, 18, 2, "#273753", edge);
    plate(ctx, 29, rifle ? 10 : 7, 6, 15, 1, steel);
    line(ctx, [32, 10, 32, 17], light, 2);
    if (rifle) {
      plate(ctx, 25, 6, 3.5, 11, 1.2, "#544681", edge);
      panel(ctx, 25, 6, 3.5, 1.5, .5, "#efd4ff");
    }
  }
}

function armor(ctx: Context, hero: HeroId, light: string): void {
  const colors = suits[hero];
  const steel = gradient(ctx, 0, 36, 0, 55, "#607287", "#192c47", "#0f192a");
  plate(ctx, 15, 25, 34, 28, 7, steel, edge, 1.8);
  for (const d of [-1, 1]) {
    ctx.save(); ctx.translate(32, 0); ctx.scale(d, 1);
    const shell = gradient(ctx, 14, 21, 23, 47, ...colors);
    if (hero === "disruptor") {
      form(ctx, "M1 32L19 29Q17 43 24 59L11 53 5 62 0 56Z", gradient(ctx, 4, 39, 19, 57, "#9c84e4", "#4e3885", "#231d4e"), edge, 1.6);
      form(ctx, "M12 35L16 46 20 55 12 50 6 58Z", "#a88cef88");
      form(ctx, "M8 33L20 22 24 25 21 38 11 48 7 39Z", shell, edge, 1.6);
      line(ctx, [12, 42, 20, 35, 22, 27], light, 2);
      line(ctx, [17, 29, 19, 22, 23, 19], "#ded1ff", 1.2);
    } else if (hero === "tank") {
      plate(ctx, 12, 24, 17, 24, 4, steel, edge, 1.6);
      form(ctx, "M9 26L16 19 26 20 30 26 30 38 25 43 12 43Z", shell, edge, 1.6);
      form(ctx, "M14 26L18 21 25 22 28 26 27 33 16 34Z", "#fff6ca8c");
      line(ctx, [16, 22, 25, 22, 28, 26], "#ffffe8", 1.3);
      plate(ctx, 14, 34, 15, 6, 1.6, "#202a38");
      line(ctx, [16, 37, 27, 37], light, 2.7);
      plate(ctx, 6, 43, 16, 10, 2, steel, edge);
      for (let i = 0; i < 3; i++) line(ctx, [10 + i * 4, 45, 10 + i * 4, 51], "#dac98f", 1.6);
    } else if (hero === "anchor") {
      circle(ctx, 19, 34, 11.5, shell, edge, 1.7);
      circle(ctx, 20, 34, 8.1, "#583323", "#ffd197", 1.2);
      circle(ctx, 20, 34, 6.3, steel, edge);
      circle(ctx, 20, 34, 4.2, "#122436", light, 2);
      circle(ctx, 20, 34, 1.7, light);
      form(ctx, "M9 41L18 43 22 49 18 54 7 51Z", shell, edge);
      line(ctx, [12, 46, 18, 48], "#522f28", 2);
    } else {
      // Swept fins and twin ion vents.
      form(ctx, "M10 32L20 24 25 30 26 51 14 44 10 49Z", shell, edge, 1.6);
      form(ctx, "M14 30L20 25 23 30 23 37 14 35Z", "#e5f9ff");
      form(ctx, "M16 41L25 51 22 32Z", "#277799");
      line(ctx, [14, 38, 21, 40, 24, 44], edge, 4);
      line(ctx, [14, 38, 21, 40, 24, 44], light, 2.2);
      form(ctx, "M5 42L13 38 18 50 12 56 6 55Z", steel, edge, 1.4);
      line(ctx, [7, 48, 11, 46, 15, 51], "#dbf5ff", 2.2);
      line(ctx, [9, 54, 14, 53], light, 2);
      glow(ctx, 11, 55, 6, 7, light + "99");
    }
    ctx.restore();
  }
  plate(ctx, 26, 40, 12, 13, 3, steel, edge);
  line(ctx, [28, 46, 32, 48, 36, 46], light, 1.8);
}

function helmet(ctx: Context, hero: HeroId, light: string): void {
  const colors = suits[hero];
  const shell = gradient(ctx, 26, 24, 40, 42, ...colors);
  const hood = hero === "disruptor";
  const tank = hero === "tank";
  glow(ctx, 32, 36, 19, 17, "#000614f5");
  if (!hood) {
    for (const x of [18, 41]) {
      plate(ctx, x, 25, 5, 13, 2, "#4e6377", edge, 1.6);
      line(ctx, [x + 2.5, 27, x + 2.5, 33], light, 1.3);
    }
  }
  form(ctx, "M21 31L21 23 26 17 38 17 43 23 43 31 38 37 26 37Z", "#0a192e", edge, 1.7);
  const visor = gradient(ctx, 22, 20, 42, 20, light, "#ffffff", light);
  form(ctx, "M22 23L27 19 37 19 42 23 40 26 36 23 28 23 24 26Z", visor);
  glow(ctx, 32, 22, 18, 7, light + "80");
  if (hood) {
    form(ctx, "M18 26L24 16 32 13 40 16 46 26 45 39 32 50 19 39ZM21 26L32 32 43 26 37 18 27 18Z", shell, edge, 1.4);
    polygon(ctx, [20, 28, 31, 34, 32, 47, 21, 38], "#9168bf");
    polygon(ctx, [43, 28, 33, 34, 32, 47, 43, 37], "#533c8c");
    line(ctx, [20, 24, 25, 17, 32, 14, 39, 17], "#ffe7ff", 1.2);
    line(ctx, [22, 33, 32, 42, 42, 33], "#d7b1ff", 1.2);
  } else {
    form(ctx, tank ? "M20 25L26 23H38L44 25V38L39 43H25L20 38Z" :
      "M21 26L27 23H37L43 26 42 37 37 43H27L22 37Z", shell, edge, 1.5);
    form(ctx, "M23 27L28 24H36L41 27 38 33H26Z", "#fffff982");
    form(ctx, "M23 30L27 34 29 41 24 36ZM41 30L37 34 35 41 40 36Z", colors[3]);
    line(ctx, [24, 27, 28, 25, 36, 25, 39, 27], "#ffffff", 1);
    if (hero === "assault") {
      polygon(ctx, [26, 29, 32, 31, 38, 29, 32, 36], "#37779b");
      line(ctx, [29, 29, 32, 31, 35, 29], "#66f9ff", 1.2);
    } else {
      plate(ctx, 29, 24, 6, 15, 1, colors[3]);
      line(ctx, [32, 25, 32, 36], colors[1], 2);
    }
  }
}

// Render once at 3x for smooth rotation at the 64px in-game footprint.
export function createHeroCanvas(hero: HeroId, team: TeamId): HTMLCanvasElement {
  const key = `${hero}-${team}`;
  const cached = sprites.get(key);
  if (cached) return cached;
  const ctx = surface(64, 64, 3);
  const light = team ? "#ff625d" : "#48f3ff";
  gear(ctx, hero, light);
  armor(ctx, hero, light);
  helmet(ctx, hero, light);
  sprites.set(key, ctx.canvas);
  return ctx.canvas;
}

export function createShadowCanvas(): HTMLCanvasElement {
  if (shadow) return shadow;
  const ctx = surface(112, 72);
  glow(ctx, 56, 36, 56, 36, "#010915ef");
  glow(ctx, 56, 36, 43, 32, "#010915ce");
  shadow = ctx.canvas;
  return shadow;
}
