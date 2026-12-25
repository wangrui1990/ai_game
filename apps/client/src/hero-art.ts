import type { HeroId, TeamId } from "@ai-game/shared";
import { circle, glow, gradient, line, panel, plate, polygon, surface, type Context, type Paint } from "./paint";

const sprites = new Map<string, HTMLCanvasElement>();
let shadow: HTMLCanvasElement | undefined;
const edge = "#081324";

const suits: Record<HeroId, [string, string, string, string]> = {
  assault: ["#ffffff", "#daffff", "#6edaff", "#1e59c8"],
  tank: ["#fffdeb", "#ffdf63", "#ffa609", "#9b3913"],
  disruptor: ["#fff8ff", "#efaaff", "#aa41ff", "#501580"],
  anchor: ["#fff5d2", "#ff9350", "#f33316", "#941936"],
  medic: ["#f2fff9", "#a1f3d7", "#36b69e", "#145957"],
  escort: ["#f0f7ff", "#a4c4ff", "#5370c6", "#253c7a"],
  jammer: ["#fff0fd", "#f4aedc", "#b353a0", "#52264d"],
  siege: ["#fff3d4", "#f1c17e", "#c38642", "#693f28"]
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

// Armour is drawn around the same hit centre for every class. The space outside
// the chassis is reserved for light fins, cables and cloth, not a larger hitbox.
function wing(ctx: Context, light: string) {
  const pearl = gradient(ctx, 6, 30, 30, 57, "#f9ffff", "#ace8ff", "#3578be", "#193873");
  form(ctx, "M4 31L15 19 22 23 35 57 16 47 10 50Z", pearl, edge, 2);
  form(ctx, "M17 27L32 53 22 44 17 39Z", "#007fd0");
  form(ctx, "M12 38L21 42 31 52 19 47Z", "#d7ffff");
  form(ctx, "M6 40L15 34 17 51 12 59 7 52Z", "#163c69", edge, 1.4);
  line(ctx, [8, 48, 12, 51, 16, 48], light, 3);
  form(ctx, "M9 53L15 53 12 64Z", "#77ffff");
  glow(ctx, 12, 54, 8, 12, "#29eaffcd");
  line(ctx, [13, 23, 16, 21, 21, 24, 24, 32], "#fff", 1.6);
  form(ctx, "M9 31L17 24 19 32 14 36Z", "#2464a7");
  form(ctx, "M11 31L17 26 17 30Z", "#99faff");
}

function bulwark(ctx: Context, light: string) {
  const yellow = gradient(ctx, 8, 13, 31, 44, "#fffbd3", "#ffd244", "#f8a018", "#b14c09");
  plate(ctx, 6, 18, 28, 35, 6, "#101d34", edge, 2);
  plate(ctx, 12, 14, 21, 29, 5, yellow, edge, 1.7);
  form(ctx, "M13 21L18 16H27L31 20 22 21 15 32Z", "#fff3a9");
  form(ctx, "M14 35L31 31V39L27 42H17Z", "#303248", edge);
  line(ctx, [16, 38, 27, 36, 30, 34], light, 2.5);
  line(ctx, [14, 26, 19, 22, 27, 22], "#713d20", 2.4);
  for (let n = 0; n < 3; n++) form(ctx, `M${9 + n * 6} 46l3 -1 -2 6h-3Z`, "#f9bf4b");
  plate(ctx, 29, 21, 6, 20, 2, "#273348", edge);
  line(ctx, [32, 24, 32, 36], "#ffdf7a", 2);
}

function mantle(ctx: Context, light: string) {
  const cloak = gradient(ctx, 1, 26, 21, 62, "#eb93ff", "#9628e8", "#5626be", "#28105b");
  form(ctx, "M0 23L17 18Q15 41 30 60L14 55 4 69 0 63Z", cloak, edge, 1.9);
  form(ctx, "M4 47L13 35 24 56 12 50 6 64Z", "#cd78ff");
  line(ctx, [6, 57, 12, 48, 20, 52], "#ffdeff", 1.8);
  form(ctx, "M5 31L25 14 21 34 31 44 16 43 7 49Z", cloak, edge, 1.5);
  form(ctx, "M14 30L23 18 19 32 25 39Z", "#f0ccff");
  line(ctx, [12, 38, 17, 34, 21, 39], light, 1.8);
  form(ctx, "M23 29L29 37 25 46 21 38Z", light, edge, 1.5);
  glow(ctx, 25, 38, 7, 10, "#dd62ffa6");
}

function winch(ctx: Context, light: string, side: number) {
  const copper = gradient(ctx, 5, 19, 23, 50, "#ffdb9b", "#ff8644", "#e33816", "#8b2032");
  form(ctx, "M4 35L13 20 24 23 27 42 20 53 6 55Z", copper, edge, 2);
  if (side === 1) {
    // A single, oversized cable reel counterbalances the claw on the left.
    circle(ctx, 21, 34, 14, copper, edge, 2);
    circle(ctx, 21, 34, 10, "#311d31", "#ffc173", 1.5);
    for (let n = 0; n < 6; n++) {
      const a = n * Math.PI / 3;
      line(ctx, [21 + 6 * Math.cos(a), 34 + 6 * Math.sin(a), 21 + 9 * Math.cos(a + .25), 34 + 9 * Math.sin(a + .25)], "#ff8b41", 2.4);
    }
    circle(ctx, 21, 34, 5, "#172a3f", light, 2.3);
    circle(ctx, 21, 34, 2, "#fff6ca");
    line(ctx, [9, 47, 17, 51, 13, 54, 7, 52], edge, 3);
  } else {
    form(ctx, "M12 39L18 13 24 7 30 9 35 20 31 27 26 24 30 20 27 15 24 17 20 42Z",
      gradient(ctx, 10, 11, 34, 33, "#f6ffff", "#879eaf", "#28324a", "#f8af6e"), edge, 2);
    form(ctx, "M16 37L19 19 25 15 22 34Z", "#ff6c18");
    plate(ctx, 9, 31, 18, 17, 4, copper, edge, 1.5);
    line(ctx, [12, 36, 21, 34, 24, 36], "#ffdcaa", 2);
    line(ctx, [13, 43, 23, 41], light, 2.4);
  }
}

function armor(ctx: Context, hero: HeroId, light: string): void {
  plate(ctx, 16, 22, 32, 30, 8, gradient(ctx, 12, 22, 47, 50, "#203448", "#09142f", "#315575"), edge, 2);
  for (const dir of [-1, 1]) {
    ctx.save();
    ctx.translate(32, 0);
    ctx.scale(dir, 1);
    if (hero === "assault") wing(ctx, light);
    else if (hero === "tank") bulwark(ctx, light);
    else if (hero === "disruptor") mantle(ctx, light);
    else if (hero === "anchor") winch(ctx, light, dir);
    ctx.restore();
  }
  if (hero !== "disruptor") {
    plate(ctx, 25, 40, 14, 13, 3, "#21354c", edge, 1.5);
    line(ctx, [27, 46, 32, 49, 37, 46], light, 2.5);
  }
}

function supportArmor(ctx: Context, hero: "medic" | "escort" | "jammer" | "siege"): void {
  const shell = gradient(ctx, 10, 11, 53, 61, ...suits[hero]);
  const dark = suits[hero][3];
  const base = "#14243a";
  if (hero === "medic") {
    ctx.beginPath(); ctx.ellipse(32, 31, 28, 25, 0, 0, Math.PI * 2);
    ctx.strokeStyle = edge; ctx.lineWidth = 9; ctx.stroke();
    ctx.strokeStyle = shell; ctx.lineWidth = 5; ctx.stroke();
    for (const side of [-1, 1]) {
      ctx.save(); ctx.translate(32, 0); ctx.scale(side, 1);
      form(ctx, "M11 33L29 23 35 38 24 63 18 47 8 46Z", shell, edge, 1.9);
      form(ctx, "M14 37L28 28 31 37 25 54 25 36Z", dark);
      line(ctx, [17, 39, 27, 34, 24, 50], "#caffef", 2);
      ctx.restore();
    }
  } else if (hero === "escort") {
    form(ctx, "M5 16L23 9 33 19 50 12 60 23 55 51 35 61 10 52 2 37Z", shell, edge, 2.5);
    form(ctx, "M4 24L19 16 19 52 9 49 3 38Z", dark, edge);
    form(ctx, "M43 22L57 18 59 29 52 53 39 55Z", base, edge);
    form(ctx, "M-2 16L10 6 19 10 20 42 11 56 1 46Z", shell, edge, 2);
    form(ctx, "M1 21L10 11 16 14 16 40 11 48 5 42Z", base);
    line(ctx, [5, 22, 10, 17, 12, 37, 10, 41], "#a7d6ff", 2);
    line(ctx, [45, 26, 53, 22, 54, 29, 49, 43], "#a7d6ff", 3);
  } else if (hero === "jammer") {
    form(ctx, "M7 28L2 2 13 9 25 32 46 23 50 4 59 0 56 30 62 44 50 55 31 48 14 57 6 47Z", shell, edge, 2);
    form(ctx, "M4 27L15 29 20 41 6 47Z M59 24L47 29 43 45 58 44Z", dark, edge);
    line(ctx, [6, 13, 11, 23, 15, 25], "#ffc2ed", 2);
    line(ctx, [5, 30, 13, 33, 9, 40], "#ffbce6", 2);
    line(ctx, [53, 10, 49, 23, 54, 32], "#ffc2ed", 2);
  } else {
    form(ctx, "M4 45L8 20 18 11 33 24 46 10 59 14 64 47 57 55 38 50 24 57 12 54Z", shell, edge, 2.2);
    form(ctx, "M2 21L10 9 19 13 12 28 17 43 6 47Z", dark, edge, 2);
    for (const y of [24, 30, 36]) line(ctx, [5, y, 12, y - 2], "#ffd594", 2);
    plate(ctx, 45, -4, 14, 52, 3, dark, edge, 2);
    plate(ctx, 43, -5, 18, 8, 2, base, edge, 1.7);
    line(ctx, [47, -1, 57, -1], "#ffd17b", 2);
    plate(ctx, 47, 2, 10, 27, 2, shell, edge);
    for (const y of [29, 34, 39]) line(ctx, [47, y, 57, y], "#ffcb7b", 2);
  }
}

function supportHelmet(ctx: Context, hero: "medic" | "escort" | "jammer" | "siege", light: string): void {
  const shell = gradient(ctx, 10, 11, 53, 61, ...suits[hero]);
  const dark = suits[hero][3];
  const base = "#14243a";
  glow(ctx, 32, 34, 22, 23, "#000a1efd");
  if (hero === "medic") {
    form(ctx, "M21 16Q32 7 43 16L48 31 42 43H22L16 31Z", shell, edge, 2);
    form(ctx, "M20 25L32 21 44 25 41 33 32 35 23 33Z", base);
    line(ctx, [23, 28, 32, 25, 41, 28], light, 2.8);
    line(ctx, [32, 42, 32, 54], "#a4ffe3", 3); line(ctx, [26, 48, 38, 48], "#a4ffe3", 3);
  } else if (hero === "escort") {
    form(ctx, "M24 15H40L47 29 41 42 32 49 22 42 18 29Z", shell, edge, 1.8);
    form(ctx, "M19 27H45L42 32H22Z", base);
    line(ctx, [23, 28, 41, 28], light, 2.5);
    form(ctx, "M32 34L39 40 32 45 25 40Z", dark);
  } else if (hero === "jammer") {
    form(ctx, "M21 18L35 12 47 21 49 32 39 45 25 43 16 30Z", shell, edge, 2);
    form(ctx, "M18 28l16-7 12 8-13 11z", base);
    for (const x of [24, 34, 42]) circle(ctx, x, 29 - Math.abs(x - 34) * .1, 2.3, light);
    line(ctx, [16, 47, 24, 51, 31, 46], "#ff9bdc", 2);
  } else {
    form(ctx, "M16 18L32 12 45 23 41 42 28 48 18 41 13 27Z", shell, edge, 2);
    form(ctx, "M16 26L25 20 41 24 37 34 24 37Z", base);
    circle(ctx, 27, 28, 5, "#fff4bd", light, 2);
    circle(ctx, 27, 28, 2, "#f8fff9");
  }
}

function helmet(ctx: Context, hero: HeroId, light: string): void {
  const shell = gradient(ctx, 23, 18, 40, 45, ...suits[hero]);
  const visor = gradient(ctx, 22, 20, 42, 20, light, "#fff", light);
  glow(ctx, 32, 32, 21, 23, "#00051ce8");
  if (hero === "assault") {
    form(ctx, "M17 29L22 20 32 14 42 20 47 29 39 43 32 49 25 43Z", shell, edge, 1.6);
    form(ctx, "M19 26L22 20 32 17 42 20 45 26 32 33Z", "#06214a");
    line(ctx, [21, 23, 32, 20, 43, 23], visor, 3);
    form(ctx, "M21 26L32 29 43 26 38 38 32 44 26 38Z", shell);
    form(ctx, "M25 32L32 35 39 32 32 41Z", "#1a5ea9");
    line(ctx, [27, 32, 32, 34, 37, 32], "#f9ffff", 1.5);
  } else if (hero === "tank") {
    plate(ctx, 19, 17, 26, 28, 5, shell, edge, 2);
    plate(ctx, 20, 18, 24, 12, 3, "#131f34", edge);
    line(ctx, [22, 23, 42, 23], visor, 3.5);
    form(ctx, "M21 29H43L40 41H24Z", "#ffd465");
    plate(ctx, 28, 26, 8, 18, 1, "#4e4030", edge);
    line(ctx, [32, 27, 32, 42], "#ffb62c", 3.8);
    for (const x of [23, 38]) line(ctx, [x, 32, x + 2, 36], "#94491a", 2);
  } else if (hero === "disruptor") {
    form(ctx, "M15 29L21 18 32 11 43 18 49 29 45 42 32 54 19 42Z", shell, edge, 2);
    form(ctx, "M18 27L32 15 46 27 40 37 32 41 24 37Z", "#210d47", edge);
    line(ctx, [22, 24, 32, 28, 42, 24], visor, 3);
    form(ctx, "M17 30L32 36 47 30 42 42 32 52 22 42Z", gradient(ctx, 19, 31, 45, 47, "#e2b9ff", "#932bed", "#521498"));
    line(ctx, [21, 36, 32, 45, 43, 36], "#f0bbff", 1.4);
    form(ctx, "M32 32L36 39 32 45 28 39Z", "#ffecff", "#6224bb", 1.3);
  } else {
    circle(ctx, 32, 32, 14, shell, edge, 1.8);
    form(ctx, "M18 29L20 20 30 16 42 18 46 26 40 31 26 32Z", "#14203a", edge);
    line(ctx, [22, 26, 36, 21, 43, 23], visor, 3);
    form(ctx, "M19 30L28 31 40 27 45 30 41 41 29 46 21 40Z", shell, edge);
    line(ctx, [26, 33, 30, 40, 40, 36], "#992023", 3);
    circle(ctx, 24, 24, 4, "#fff5ac", light, 2);
  }
  glow(ctx, 32, 23, 18, 8, light + "70");
}

// Leave space around the 64px chassis for the projecting armour and the outline.
export const HERO_TEXTURE_SIZE = 88;
export const HERO_LAYERS = ["weapon", "armor", "helmet"] as const;
export function createHeroCanvas(hero: HeroId, team: TeamId, layer?: typeof HERO_LAYERS[number]): HTMLCanvasElement {
  const key = `${hero}-${team}-${layer ?? "preview"}`;
  const cached = sprites.get(key);
  if (cached) return cached;
  const ctx = surface(HERO_TEXTURE_SIZE, HERO_TEXTURE_SIZE, 2);
  ctx.translate(12, 12);
  const light = team ? "#ff625d" : "#48f3ff";
  if (!layer || layer === "weapon") gear(ctx, hero, light);
  if (hero === "medic" || hero === "escort" || hero === "jammer" || hero === "siege") {
    if (!layer || layer === "armor") supportArmor(ctx, hero);
    if (!layer || layer === "helmet") supportHelmet(ctx, hero, light);
  } else {
    if (!layer || layer === "armor") armor(ctx, hero, light);
    if (!layer || layer === "helmet") helmet(ctx, hero, light);
  }
  ctx.save();
  ctx.globalCompositeOperation = "source-atop";
  ctx.fillStyle = gradient(ctx, 0, 0, 0, 68, "#fff5d833", "#00000000", "#000e390a", "#00124566");
  ctx.fillRect(-10, -10, 84, 84);
  ctx.restore();
  sprites.set(key, ctx.canvas);
  return ctx.canvas;
}

export function createBootCanvas(): HTMLCanvasElement {
  const ctx = surface(20, 30, 2);
  plate(ctx, 2, 1, 16, 27, 4, "#0c192c", "#050c18", 2);
  plate(ctx, 3, 3, 14, 16, 3, gradient(ctx, 3, 2, 15, 18, "#b1cad7", "#394e69", "#192b43"), edge);
  plate(ctx, 4, 16, 12, 10, 2, "#26384a", edge, 1.5);
  line(ctx, [5, 19, 15, 19], "#637c91", 2);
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
