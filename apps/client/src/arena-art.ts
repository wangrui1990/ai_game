import { MAP_RECTS, WORLD_HEIGHT as H, WORLD_WIDTH as W, type MapRect } from "@ai-game/shared";
import { arc, circle, glow, gradient, line, panel, plate, polygon, surface, type Context } from "./paint";

let arenaCanvas: HTMLCanvasElement | undefined;
let turbineCanvas: HTMLCanvasElement | undefined;
const TAU = 2 * Math.PI;
const clear = "#00000000";
const cyan = "#44dfff";
const coral = "#ff806e";

function stencil(ctx: Context, text: string, x: number, y: number, size: number, color: string): void {
  ctx.font = `bold ${size}px Bahnschrift, Arial, sans-serif`;
  ctx.textAlign = "center"; ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// Seeded grain is tiled once when the deck is painted. No frame-time pixel reads.
function grain(ctx: Context): void {
  const tile = surface(192, 192);
  const image = tile.createImageData(192, 192);
  let seed = 419;
  for (let i = 0; i < image.data.length; i += 4) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    image.data[i] = image.data[i + 1] = image.data[i + 2] = seed >>> 24;
    image.data[i + 3] = 255;
  }
  tile.putImageData(image, 0, 0);
  ctx.save();
  ctx.fillStyle = ctx.createPattern(tile.canvas, "repeat")!;
  ctx.globalCompositeOperation = "overlay"; ctx.globalAlpha = .058;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

function floor(ctx: Context): void {
  ctx.fillStyle = gradient(ctx, 0, 0, 0, H, "#112037", "#31465e", "#293952", "#1d2c41", "#0c192b");
  ctx.fillRect(0, 0, W, H);
  glow(ctx, 960, 288, 690, 550, "#89abbe58");
  glow(ctx, 452, 641, 470, 500, "#46728e66");
  for (let i = 0; i < 10; i++) {
    for (let j = 0; j < 8; j++) {
      const x = i * 160, y = j * 120 - 30;
      const light = (i * 5 + j * 3) % 7;
      plate(ctx, x + 1, y + 1, 158, 118, 7, light < 3 ? "#151f310c" : "#afdaff04", "#09152768");
      line(ctx, [x + 2, y + 9, x + 9, y + 2, x + 150, y + 2], "#c4e6ff23");
      for (const dx of [10, 150]) for (const dy of [10, 110]) {
        circle(ctx, x + dx, y + dy + 1, 1.3, "#b4ccdd27");
        circle(ctx, x + dx, y + dy, 1.4, "#0c1b2c88");
      }
      if (light === 2 || light === 4) {
        plate(ctx, x + 53, y + 106, 54, 8, 3, "#0b21324d", "#cddeed12");
        for (let k = 0; k < 9; k++) line(ctx, [x + 59 + k * 5, y + 112, x + 61 + k * 5, y + 108], "#91a9bf40", 2);
      }
    }
  }
  // Transparent service lanes running between the four main columns.
  polygon(ctx, [242, 402, 612, 402, 702, 312, 898, 312, 988, 402, 1358, 402,
    1358, 498, 988, 498, 898, 588, 702, 588, 612, 498, 242, 498], "#071b321c", "#c4e8ff23");
  for (const side of [0, 1]) {
    ctx.save();
    if (side) { ctx.translate(W, H); ctx.rotate(Math.PI); }
    const team = side ? coral : cyan;
    const path = [14, 300, 186, 300, 365, 121, 590, 121, 666, 45, 930, 45, 1006, 121, 1374, 121, 1553, 300, 1590, 300];
    line(ctx, path, "#10182b70", 8);
    line(ctx, path, "#6c8a9e55", 4);
    line(ctx, path, "#172637ba", 2);
    line(ctx, [48, 285, 178, 285, 357, 106, 580, 106], team + "66", 2);
    line(ctx, [390, 305, 474, 221, 560, 221, 580, 241], "#ffbb774a", 2);
    line(ctx, [246, 570, 336, 570, 388, 518, 592, 518, 625, 551], team + "42", 2);
    line(ctx, [932, 280, 986, 334, 1144, 334, 1165, 313], "#c8dfec40", 2);
    for (let k = 0; k < 4; k++) {
      const x = 1152 + k * 12;
      line(ctx, [x, 331, x + 16, 315], "#d8ebff40", 5);
    }
    for (let k = 0; k < 10; k++) {
      const x = 230 + k * 13;
      line(ctx, [x - 5, 278 - k * 13, x + 2, 271 - k * 13], "#b5def647", 2);
    }
    // Equipment tie-down markings around each high cover.
    for (const [x, y] of [[230, 310], [530, 310], [230, 410], [530, 410], [709, 136], [891, 136]]) {
      const dx = x === 530 || x === 891 ? -1 : 1;
      line(ctx, [x, y + (y === 410 ? -18 : 18), x, y, x + dx * 18, y], "#bbdae455", 2);
    }
    ctx.restore();
  }
  // Struts overhead cast bands of soft, slanted light.
  ctx.save();
  ctx.transform(1, 0, -.62, 1, 0, 0);
  for (const x of [460, 591, 1235, 1550, 1672]) {
    ctx.fillStyle = gradient(ctx, x, 0, x + 133, 0, "#01061900", "#030b2090", "#0a112962", "#0a122800");
    ctx.fillRect(x, 0, 133, H);
  }
  ctx.fillStyle = gradient(ctx, 930, 0, 1510, 0, "#ffdaa500", "#ffdfa319", "#ffd4972c", "#ffdaa500");
  ctx.fillRect(930, 0, 580, H);
  ctx.restore();
  for (const [x, y, n] of [[380, 280, 1], [1220, 646, 2]]) {
    stencil(ctx, `0${n}`, x, y, 46, "#d5eaff35");
    stencil(ctx, "S E C T O R", x, y + 13, 9, "#d5eaff66");
  }
  stencil(ctx, "H E L I O S    /    0 1", 119, 139, 14, "#d4f5ff8c");
  stencil(ctx, "ORBITAL   •   STATION", 119, 155, 9, "#91bed991");
}

function dockingBay(ctx: Context, right: boolean): void {
  ctx.save();
  const color = right ? coral : cyan;
  ctx.translate(right ? W : 0, 450);
  ctx.scale(right ? -1 : 1, 1);
  glow(ctx, 32, 0, 430, 368, color + "42");
  plate(ctx, -50, -143, 278, 286, 49, "#0c1b2d70", "#0414238c", 4);
  plate(ctx, -52, -138, 275, 276, 47, color + "0c", color + "66", 1.5);
  for (const sign of [-1, 1]) {
    const y = sign * 127;
    line(ctx, [40, y, 168, y, 200, y - sign * 32], color + "96", 2);
    for (let j = 0; j < 6; j++) {
      const x = 58 + j * 15;
      polygon(ctx, [x, y, x + 5, y, x, y + sign * 8, x - 5, y + sign * 8], color + "72");
    }
  }
  for (let k = 0; k < 3; k++) {
    const x = 250 + k * 25;
    polygon(ctx, [x, -14, x + 8, -14, x + 20, 0, x + 8, 14, x, 14, x + 12, 0], color + ["92", "68", "41"][k]);
  }
  ctx.translate(119, 0);
  circle(ctx, 0, 0, 94, "#06152966", "#091729", 4);
  circle(ctx, 0, 0, 89, clear, "#abdae742", 2);
  circle(ctx, 0, 0, 80, "#628bb11a", color + "87", 1.5);
  glow(ctx, 0, 0, 105, 105, color + "5c");
  for (let i = 0; i < 64; i++) {
    const a = TAU * i / 64;
    arc(ctx, 0, 0, 85, a, a + .064, i % 8 === 0 ? "#dcffff" : color + "73", 3);
    if (i % 16 === 0) {
      arc(ctx, 0, 0, 95, a - .43, a + .43, color + "af", 3);
      arc(ctx, 0, 0, 72, a - .26, a + .26, color + "4f", 5);
    }
  }
  // Winged team insignia on the landing pad.
  for (const dir of [1, -1]) {
    ctx.save(); ctx.scale(dir, 1);
    polygon(ctx, [0, -15, 10, -6, 50, -24, 36, -4, 0, 19], color + "a0");
    polygon(ctx, [4, 22, 27, 9, 15, 23, 4, 30], color + "77");
    ctx.restore();
  }
  ctx.restore();
  stencil(ctx, right ? "R E D     /     0 2" : "B L U E     /     0 1", right ? W - 119 : 119, 347, 11, color + "dc");
}

// A glazed observation port set flush with the walkable centre of the deck.
function observatory(ctx: Context): void {
  ctx.save();
  ctx.translate(W / 2, H / 2);
  glow(ctx, 0, 0, 225, 222, "#6397af53");
  circle(ctx, 0, 0, 125, "#1d3146", "#98c6d94d", 2);
  circle(ctx, 0, 0, 122, clear, "#0e1c30", 3);
  for (let i = 0; i < 24; i++) {
    const a = i * TAU / 24;
    arc(ctx, 0, 0, 114, a + .012, a + .25, i % 3 === 0 ? "#42556a" : "#32475c", 11);
    arc(ctx, 0, 0, 116, a + .018, a + .24, "#b1d6e44d", 1);
    arc(ctx, 0, 0, 129, a + .08, a + .18, "#b1d6e467", 2);
  }
  circle(ctx, 0, 0, 105, "#0b182b", "#8daac454", 1);
  ctx.save();
  ctx.beginPath(); ctx.arc(0, 0, 99, 0, TAU); ctx.clip();
  ctx.rotate(-.34);
  ctx.fillStyle = gradient(ctx, 0, -92, 0, 92, "#0d182f", "#153255", "#22527b", "#284766");
  ctx.fillRect(-100, -100, 200, 200);
  for (let i = 0; i < 212; i++) {
    circle(ctx, Math.sin(i * 117.52) * 95, Math.cos(i * 32.32) * 98, .3 + i % 6 * .09, i % 5 ? "#bedfff80" : "#ffffffd4");
  }
  // Planet rim, atmosphere and a sliver of reflected sunlight.
  const planet = ctx.createRadialGradient(0, 296, 215, 0, 296, 307);
  ["#162c49", "#274163", "#345e7f", "#357099", "#5eb0ce", "#c7f1fe", "#68c9ef7d", "#55b5ff26", "#3282fe00"].forEach((s, i) => planet.addColorStop(i / 8, s));
  circle(ctx, 0, 296, 307, planet);
  for (let i = 0; i < 135; i++) {
    const a = -1.98 + (i % 28) * .03;
    arc(ctx, 0, 296, 208 + (i * 13 % 60), a, a + (i % 8) * .016, "#b0ddff16", 1 + i % 3);
  }
  glow(ctx, 56, 29, 54, 48, "#ff9b439f");
  glow(ctx, 56, 29, 60, 4, "#ffecd199");
  glow(ctx, 56, 29, 13, 10, "#fffbe1");
  ctx.restore();
  circle(ctx, 0, 0, 98, "#16294140", "#6dd3e099", 1.4);
  for (let i = 0; i < 60; i++) {
    const a = TAU * i / 60;
    arc(ctx, 0, 0, 92, a, a + .012, "#d9f2ff7a", i % 5 ? 3 : 7);
    if (i % 15 === 0) arc(ctx, 0, 0, 103, a - .31, a + .31, "#8de7f5ab", 2);
  }
  circle(ctx, 0, 0, 62, "#10283c4a", "#9acade54", 1);
  line(ctx, [-25, 10, 0, -32, 25, 10, -25, 10, -13, 10, 0, -13, 13, 10], "#e5f7ffe0", 3.2);
  stencil(ctx, "H E L I O S", 0, 31, 10, "#e3f3ffcc");
  ctx.restore();
}

function rail(ctx: Context, length: number, sideColor?: string): void {
  ctx.fillStyle = gradient(ctx, 0, 0, 0, 84, "#040b19ed", "#06162b77", "#06142b00");
  ctx.fillRect(0, 0, length, 84);
  panel(ctx, 0, 0, length, 21, 0, "#061223");
  panel(ctx, 0, 14, length, 5, 0, "#2c4257");
  for (let x = 0; x + 42 < length; x += 52) {
    plate(ctx, x, -5, 50, 18, 3, gradient(ctx, 0, 0, 0, 14, "#42576c", "#182635"), "#63809960");
    for (let i = 0; i < 3; i++) line(ctx, [x + 16 + i * 7, 4, x + 12 + i * 7, 9], "#081420", 3);
    panel(ctx, x + 8, 15, 34, 4, 1, "#6e8090");
  }
  for (let x = 90; x < length - 38; x += sideColor ? 180 : 320) {
    const lamp = sideColor ?? (x < length / 2 ? "#9ff4ff" : "#ffb579");
    plate(ctx, x - 45, 5, 90, 18, 5, "#213245", "#526b81");
    panel(ctx, x - 32, 11, 64, 7, 2, "#061424");
    glow(ctx, x, 24, 125, 88, lamp + "50");
    glow(ctx, x, 19, 68, 22, lamp + "99");
    panel(ctx, x - 29, 13, 58, 4, 2, lamp);
    panel(ctx, x - 25, 14, 50, 2, 1, "#ffffffdf");
  }
}

function rails(ctx: Context): void {
  ctx.save();
  rail(ctx, W);
  ctx.translate(W, 0); ctx.rotate(Math.PI / 2); rail(ctx, H, coral);
  ctx.translate(H, 0); ctx.rotate(Math.PI / 2); rail(ctx, W);
  ctx.translate(W, 0); ctx.rotate(Math.PI / 2); rail(ctx, H, cyan);
  ctx.restore();
}

// Each top face, front lip and chamfer fits inside the shared collision rectangle.
function cover(ctx: Context, { x, y, width: w, height: h, kind }: MapRect): void {
  const high = kind === "high", tower = h > 90;
  const lip = high ? 15 : 8, top = h - lip;
  ctx.save();
  ctx.translate(x, y);
  ctx.save();
  ctx.shadowColor = "#020913db"; ctx.shadowBlur = high ? 14 : 7;
  ctx.shadowOffsetX = -lip * .8; ctx.shadowOffsetY = lip * 1.45;
  plate(ctx, -1, 1, w, h, 6, "#06111d");
  ctx.restore();
  plate(ctx, -2, 1, w + 4, h + 3, 7, "#091320a6");
  plate(ctx, 0, 0, w, h, 6, gradient(ctx, 0, top - 6, 0, h, "#06101c", "#405267", "#132539", "#061426"), "#081627");
  for (let i = 12; i < w - 12; i += 8) line(ctx, [i, top + 1, i, h - 2], "#081322a8", 3);
  const steel = high ? gradient(ctx, 0, top, w * .65, 0, "#667d92", "#aec5cf", "#e4e7de", "#fff4d8")
    : gradient(ctx, 0, 0, 0, top, "#9aabba", "#54657c", "#384b62", "#213449");
  plate(ctx, 0, 0, w, top, 6, steel, high ? "#fff5db" : "#8c9baa", 1.2);
  line(ctx, [1, top - 6, 7, top, w - 7, top, w - 1, top - 6], high ? "#708da3" : "#091c32", 2);
  for (const sign of [1, -1]) {
    ctx.save();
    ctx.translate(sign === 1 ? 0 : w, 0); ctx.scale(sign, 1);
    plate(ctx, 7, top - 2, 16, lip + 1, 2, high ? "#51697d" : "#19293f", "#06162b");
    line(ctx, [10, top - 1, 20, top - 1], high ? "#e6fbff" : "#7992a5", 2);
    line(ctx, [28, 2, 28, top - 8, 35, top], "#172e3e73", 1.5);
    line(ctx, [29, 2, 29, top - 8, 36, top], "#ffffff5c", 1);
    for (const dy of [6, top - 6]) circle(ctx, 8, dy, 1.9, "#12273b", "#c6e2edbb", .8);
    ctx.restore();
  }
  if (tower) {
    plate(ctx, 14, 9, w - 28, top - 18, 14, "#415974", "#fffdfa");
    plate(ctx, 16, 11, w - 32, top - 22, 13, steel);
    ctx.save(); ctx.translate(w / 2, top / 2);
    circle(ctx, 0, 0, 47, "#334252", "#e9f4eb", 2);
    circle(ctx, 0, 0, 42, "#091829", "#111f31", 2);
    circle(ctx, 0, 0, 38, "#0f2b3e", "#6fd3ef", 2);
    for (let i = 0; i < 12; i++) {
      const a = i * TAU / 12;
      arc(ctx, 0, 0, 44, a + .04, a + .48, i % 3 ? "#7a90a2" : "#e2eee3", 4);
    }
    for (const d of [-1, 1]) {
      plate(ctx, -19, d * 54 - 3, 38, 6, 2, "#2a3c50");
      line(ctx, [-14, d * 54, 14, d * 54], "#9dfcff", 2);
      for (let j = 0; j < 10; j++) line(ctx, [d * 61, j * 6 - 27, d * 54, j * 6 - 30], "#304359", 3);
    }
    ctx.restore();
  } else if (high) {
    plate(ctx, 37, 5, w - 74, top - 10, 7, "#617588", "#fff9e6");
    plate(ctx, 39, 6, w - 78, top - 13, 6, steel);
    for (let i = 0; i < 6; i++) line(ctx, [52 + i * 7, 13, 48 + i * 7, 23], "#445366", 4);
    for (const dx of [28, w - 37]) polygon(ctx, [dx, 0, dx + 9, 0, dx + 9, top - 7, dx, top - 7], "#de723a");
    stencil(ctx, "H  /  0 1", w - 77, 22, 10, "#40566b");
  } else {
    plate(ctx, 14, 10, w - 28, top - 14, 4, "#192a3b", "#627f93");
    for (let k = 24; k < w - 19; k += 7) line(ctx, [k, 13, k - 4, top - 7], "#445263", 3);
    panel(ctx, 13, 3, w - 26, 6, 1, "#593421");
    panel(ctx, 14, 4, w - 28, 3, 1, "#ffc069");
    glow(ctx, w / 2, 5, w * .6, 15, "#ff91378c");
    for (const dx of [28, w - 39]) {
      plate(ctx, dx, 2, 11, top - 1, 2, "#263849", "#17283c");
      plate(ctx, dx + 1, 3, 9, top - 6, 2, steel);
      line(ctx, [dx + 2, 4, dx + 9, 4], "#b6c6d0", 1.5);
    }
  }
  const led = high ? "#8dfdff" : "#ffb65a";
  glow(ctx, w / 2, h + 2, w * .55, high ? 42 : 17, led + "38");
  panel(ctx, w / 2 - 22, top + lip * .32, 44, high ? 3 : 1.5, .7, led);
  ctx.restore();
}

export const turbineMounts = MAP_RECTS.filter(r => r.kind === "high" && r.height > 90)
  .map(r => ({ x: r.x + r.width / 2, y: r.y + (r.height - 15) / 2 }));

export function createTurbineCanvas(): HTMLCanvasElement {
  if (turbineCanvas) return turbineCanvas;
  const ctx = surface(76, 76, 2);
  ctx.translate(38, 38);
  for (let i = 0; i < 12; i++) {
    ctx.rotate(TAU / 12);
    polygon(ctx, [0, -10, 1, -24, 8, -35, 17, -31, 10, -22, 6, -9],
      gradient(ctx, 2, -11, 13, -31, "#19384a", "#548093", "#1c3f54"), "#0d2736", 1);
    line(ctx, [1, -13, 2, -23, 9, -34], "#7ddbecaa", 1.2);
  }
  circle(ctx, 0, 0, 14, "#101e2d", "#97afba", 1.5);
  circle(ctx, 0, 0, 10, "#153747", "#6edfff", 2);
  glow(ctx, 0, 0, 25, 25, "#2ad6ed78");
  circle(ctx, 0, 0, 5, "#a1f7ff");
  turbineCanvas = ctx.canvas;
  return turbineCanvas;
}

export function createArenaCanvas(): HTMLCanvasElement {
  if (arenaCanvas) return arenaCanvas;
  const ctx = surface(W, H);
  floor(ctx);
  observatory(ctx);
  dockingBay(ctx, false);
  dockingBay(ctx, true);
  rails(ctx);
  MAP_RECTS.forEach(rect => cover(ctx, rect));
  grain(ctx);
  arenaCanvas = ctx.canvas;
  return arenaCanvas;
}
