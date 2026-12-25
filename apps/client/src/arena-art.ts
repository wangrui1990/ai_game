import type Phaser from "phaser";
import { ARENAS, type ArenaLayout, type Bounds, type MapRect } from "@ai-game/shared";
import { arc, circle, glow, gradient, line, panel, plate, polygon, surface, type Context } from "./paint";

const { width: W, height: H, spawns: SPAWNS } = ARENAS.station;
let backdrop: { id: string; canvas: HTMLCanvasElement } | undefined;
let turbineCanvas: HTMLCanvasElement | undefined;
const TAU = 2 * Math.PI;
const clear = "#00000000";
const cyan = "#44dfff";
const coral = "#ff806e";

// Bake the deck once near the camera's pixel density. Keep the larger map below 7 MP.
function deckSurface(arena: ArenaLayout): Context {
  return surface(arena.width, arena.height, arena.id === "rift" ? 1.25 : 1.5);
}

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
  ctx.resetTransform();
  ctx.fillStyle = ctx.createPattern(tile.canvas, "repeat")!;
  ctx.globalCompositeOperation = "overlay"; ctx.globalAlpha = .058;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.restore();
}

function floor(ctx: Context, W: number, H: number): void {
  ctx.fillStyle = gradient(ctx, 0, 0, 0, H, "#102038", "#2c4058", "#273950", "#202f45", "#101c31");
  ctx.fillRect(0, 0, W, H);
  glow(ctx, W * .62, H * .29, 730, 560, "#8eacbf60");
  glow(ctx, W * .27, H * .72, 520, 510, "#39638a71");
  for (let i = 0; i < Math.ceil(W / 160); i++) {
    for (let j = 0; j < Math.ceil((H + 30) / 120); j++) {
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
  if (W !== ARENAS.station.width) return;
  // Markings are drawn in deck-plan coordinates, then fitted to the full floor.
  ctx.save();
  ctx.scale(W / 1600, H / 900);
  polygon(ctx, [242, 402, 612, 402, 702, 312, 898, 312, 988, 402, 1358, 402,
    1358, 498, 988, 498, 898, 588, 702, 588, 612, 498, 242, 498], "#071b321c", "#c4e8ff23");
  for (const side of [0, 1]) {
    ctx.save();
    if (side) { ctx.translate(1600, 900); ctx.rotate(Math.PI); }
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
    ctx.restore();
  }
  // Struts overhead cast bands of soft, slanted light.
  ctx.save();
  ctx.transform(1, 0, -.62, 1, 0, 0);
  for (const x of [460, 591, 1235, 1550, 1672]) {
    ctx.fillStyle = gradient(ctx, x, 0, x + 133, 0, "#01061900", "#030b2090", "#0a112962", "#0a122800");
    ctx.fillRect(x, 0, 133, 900);
  }
  ctx.fillStyle = gradient(ctx, 930, 0, 1510, 0, "#ffdaa500", "#ffdfa319", "#ffd4972c", "#ffdaa500");
  ctx.fillRect(930, 0, 580, 900);
  ctx.restore();
  for (const [x, y, n] of [[380, 280, 1], [1220, 646, 2]]) {
    stencil(ctx, `0${n}`, x, y, 46, "#d5eaff35");
    stencil(ctx, "S E C T O R", x, y + 13, 9, "#d5eaff66");
  }
  stencil(ctx, "H E L I O S    /    0 1", 119, 139, 14, "#d4f5ff8c");
  stencil(ctx, "ORBITAL   •   STATION", 119, 155, 9, "#91bed991");
  ctx.restore();
}

// Broken guide lines carry through a walkable feature. Solid rims are reserved for obstacles.
function crossing(ctx: Context, x: number, y: number, angle: number, halfLength: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = "#7fffe61c";
  ctx.fillRect(-halfLength, -28, halfLength * 2, 56);
  ctx.setLineDash([15, 12]);
  for (const y of [-28, 28]) line(ctx, [-halfLength, y, halfLength, y], "#adfff1a8", 2.5);
  ctx.setLineDash([]);
  for (const side of [-1, 1]) {
    for (const inset of [29, 44]) {
      const x = side * (halfLength - inset);
      const arrow = [x, -12, x - side * 10, 0, x, 12];
      line(ctx, arrow, "#103146a6", 9);
      line(ctx, arrow, "#91ffe5de", 5);
    }
  }
  ctx.restore();
}

// Flush glass above service conduits.
function serviceTrench(ctx: Context, y: number, accent: string, label: string): void {
  const w = 422, h = 48, x = (W - w) / 2;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = .48;
  glow(ctx, w / 2, h / 2, w * .66, 55, accent + "1e");
  plate(ctx, -5, -4, w + 10, h + 8, 13, "#132338", "#abbfd145");
  plate(ctx, 0, 0, w, h, 10, gradient(ctx, 0, 0, 0, h, "#060f20", "#101f35", "#233e56"), "#0c1829", 2);
  for (const at of [11, 20, 32, 39]) {
    line(ctx, [13, at + 2, 83, at + 2, 96, at, w - 96, at, w - 83, at + 2, w - 13, at + 2], "#050e1c", 6);
    line(ctx, [13, at, 83, at, 96, at - 2, w - 96, at - 2, w - 83, at, w - 13, at], accent + (at === 20 ? "91" : "47"), at === 20 ? 3 : 1.5);
  }
  for (let at = 62; at < w - 42; at += 60) {
    polygon(ctx, [at - 6, 1, at - 1, 1, at + 11, h - 1, at + 3, h - 1], "#13243b");
    line(ctx, [at - 1, 2, at + 11, h - 2], "#94bed46a");
  }
  plate(ctx, 2, 2, w - 4, h - 4, 9, gradient(ctx, 0, 0, 0, h, "#090f1d84", "#bedcff16", "#78cad815", "#e8f6ff34"), "#8bb4c25c");
  line(ctx, [14, h - 1, w - 14, h - 1], "#b9d6e877", 1.4);
  stencil(ctx, label, w / 2, h + 16, 9, "#b7cedb9a");
  ctx.restore();
  crossing(ctx, W / 2, y + h / 2, 0, w / 2 + 12);
}

function dockingBay(ctx: Context, right: boolean): void {
  ctx.save();
  const color = right ? coral : cyan;
  const spawn = SPAWNS[right ? 1 : 0][0];
  const offset = right ? W - spawn.x : spawn.x;
  ctx.translate(right ? W : 0, H / 2);
  ctx.scale(right ? -1 : 1, 1);
  glow(ctx, 32, 0, 430, 368, color + "42");
  plate(ctx, -50, -143, offset + 159, 286, 49, "#0c1b2d70", "#0414238c", 4);
  plate(ctx, -52, -138, offset + 154, 276, 47, color + "0c", color + "66", 1.5);
  for (const sign of [-1, 1]) {
    const y = sign * 127;
    line(ctx, [40, y, offset + 49, y, offset + 81, y - sign * 32], color + "96", 2);
    for (let j = 0; j < 6; j++) {
      const x = 58 + j * 15;
      polygon(ctx, [x, y, x + 5, y, x, y + sign * 8, x - 5, y + sign * 8], color + "72");
    }
  }
  for (let k = 0; k < 3; k++) {
    const x = offset + 127 + k * 25;
    polygon(ctx, [x, -14, x + 8, -14, x + 20, 0, x + 8, 14, x, 14, x + 12, 0], color + ["92", "68", "41"][k]);
  }
  ctx.translate(offset, 0);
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
  stencil(ctx, right ? "R E D     /     0 2" : "B L U E     /     0 1", spawn.x, H / 2 - 103, 11, color + "dc");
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
  // The two gates flank the glass on the opposite diagonal.
  crossing(ctx, W / 2, H / 2, -Math.PI / 4, 153);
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

function rails(ctx: Context, W: number, H: number): void {
  ctx.save();
  rail(ctx, W);
  ctx.translate(W, 0); ctx.rotate(Math.PI / 2); rail(ctx, H, coral);
  ctx.translate(H, 0); ctx.rotate(Math.PI / 2); rail(ctx, W);
  ctx.translate(W, 0); ctx.rotate(Math.PI / 2); rail(ctx, H, cyan);
  ctx.restore();
}

function coverGeometry(rect: MapRect) {
  const tower = rect.kind === "high" && rect.height >= 136 && rect.width >= 118;
  const face = tower ? 46 : rect.kind === "high" ? 31 : 13;
  const side = tower ? 15 : rect.kind === "high" ? 12 : 5;
  const rise = tower ? 23 : rect.kind === "high" ? 16 : 6;
  return { tower, face, side, rise, roofWidth: rect.width - side, roofHeight: rect.height + rise - face };
}

// The base stays aligned with the collision rectangle. Bevels and lighting are baked into the deck.
function cover(ctx: Context, rect: MapRect): void {
  const { x, y, width: w, kind } = rect;
  const high = kind === "high";
  const { tower, face, side, rise, roofWidth: rw, roofHeight: rh } = coverGeometry(rect);
  const h = rect.height + rise;
  const cut = high ? 5 : 3;
  const led = high ? "#86eaff" : "#ffc069";
  ctx.save();
  ctx.translate(x, y - rise);

  const shadow = high ? (tower ? 56 : 35) : 15;
  ctx.save();
  const scale = ctx.getTransform().a;
  ctx.shadowColor = "#020817bd"; ctx.shadowBlur = (high ? 12 : 7) * scale;
  ctx.shadowOffsetX = shadow * .5 * scale; ctx.shadowOffsetY = shadow * .72 * scale;
  plate(ctx, 0, 0, w, h, 5, "#061120");
  ctx.restore();
  glow(ctx, w * .58, h + 3, w * .75, high ? 24 : 13, "#060d19a0");
  if (high) {
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      const bx = sx === -1 ? -10 : w + 10;
      const by = sy === -1 ? -9 : h + 9;
      line(ctx, [bx - sx * 13, by, bx, by, bx, by - sy * 11], "#9cb7cb62", 1.8);
    }
  }
  plate(ctx, -1, -1, w + 2, h + 2, 6, "#091626", "#93a9ba50");
  polygon(ctx, [rw - cut, 1, w - 4, face + 2, w, face + 7, w, h - 5, w - 5, h, rw - cut, rh],
    gradient(ctx, rw - 4, 0, w, 0, "#4d6a82", "#243b51", "#101e31"), "#152738");
  polygon(ctx, [0, rh - cut, rw - cut, rh - cut, w - 4, h, side + 5, h, side, h - 5],
    gradient(ctx, 0, rh - cut, 0, h, "#70899a", "#354c62", "#22364e", "#101c2c"), "#21364b");
  line(ctx, [side + 6, h - 2, w - 5, h - 2], "#060e1d", 2);
  if (tower) {
    line(ctx, [rw + 3, face + 15, rw + 3, h - 20], "#91bed459", 2);
    line(ctx, [w - 3, face + 12, w - 3, h - 7], "#060f1f", 2);
    for (const dx of [28, 56, 84, w - 18]) {
      polygon(ctx, [dx - 8, rh + 3, dx, rh + 3, dx + 10, h - 5, dx + 2, h - 5], "#18293e", "#69859b61");
    }
  } else if (high) {
    for (let dx = 22; dx < w - 28; dx += 32) {
      polygon(ctx, [dx - 7, rh + 3, dx + 11, rh + 3, dx + 17, h - 4, dx, h - 4], "#14253a", "#56718a90");
    }
  }

  const steel = high
    ? gradient(ctx, 0, 0, rw, rh * .95, "#daeaf0", "#a4bcc8", "#677f94", "#49647b")
    : gradient(ctx, 0, 0, rw * .68, rh, "#667d8f", "#485e73", "#2b3f55");
  plate(ctx, 0, 0, rw, rh, cut, steel, high ? "#9eb9c8" : "#879ca966", 1.4);
  line(ctx, [1, rh - cut, cut, rh - 1, rw - cut, rh - 1, rw - 2, rh - cut], high ? "#c1d9e2" : "#718b9d", high ? 2 : 1.2);
  line(ctx, [1, cut, cut, 1, rw - cut, 1], "#e5f5ffc4", high ? 2 : 1);
  if (tower) {
    plate(ctx, 9, 8, rw - 18, rh - 16, 11, "#3c596f", "#28465c", 2);
    plate(ctx, 11, 10, rw - 22, rh - 20, 10,
      gradient(ctx, 0, 10, rw, rh, "#7d9cac", "#49697f", "#2a485d"), "#d3eaf07a");
    circle(ctx, rw / 2, rh / 2, 48, "#31485a", "#b5d3df", 2.5);
    circle(ctx, rw / 2, rh / 2, 43, "#081526", "#13273e", 4);
    circle(ctx, rw / 2, rh / 2, 38, "#0b1b2d", "#51bbdac4", 2);
    for (let i = 0; i < 12; i++) {
      const a = i * TAU / 12;
      arc(ctx, rw / 2, rh / 2, 45, a + .045, a + .48, i % 3 ? "#628396" : "#c4dce1", 2);
    }
    for (const xx of [13, rw - 13]) for (const yy of [13, rh - 13]) circle(ctx, xx, yy, 2.5, "#172e44", "#d2e4e6a0");
  } else if (rh > rw) {
    plate(ctx, 6, 11, rw - 12, rh - 22, 4, "#253e56", "#c9e4ee99");
    for (let dy = 20; dy < rh - 15; dy += 9) line(ctx, [10, dy, rw - 10, dy - 4], "#607e93", 4);
    for (const dy of [5, rh - 8]) panel(ctx, 9, dy, rw - 18, 3, 1, led);
  } else if (high) {
    plate(ctx, 24, 5, rw - 48, rh - 10, 4, "#2f4e65", "#d3e6ed8c");
    plate(ctx, 26, 6, rw - 52, rh - 12, 4, gradient(ctx, 26, 6, rw, rh, "#7b9aaa", "#425f77"));
    for (let i = 0; i < 8 && 41 + i * 7 < rw - 28; i++) line(ctx, [41 + i * 7, 10, 37 + i * 7, rh - 8], "#284459b8", 3);
    for (const dx of [12, rw - 19]) polygon(ctx, [dx, 3, dx + 7, 3, dx + 7, rh - 4, dx, rh - 4], "#ce8551");
    if (rw > 183) stencil(ctx, "BULKHEAD", rw - 68, rh / 2 + 3, 9, "#d7e6ecce");
  } else {
    plate(ctx, 13, 10, rw - 26, rh - 14, 4, "#182b3d", "#6c8ba16b");
    for (let dx = 22; dx < rw - 14; dx += 8) line(ctx, [dx, 13, dx - 5, rh - 7], "#4f657888", 2);
    panel(ctx, 12, 4, rw - 24, 3, 1, "#f4b961");
    glow(ctx, rw / 2, 5, rw * .57, 12, "#ffae4964");
  }

  const lightY = rh + face * .5;
  const lightX = rw / 2 + side * .55;
  glow(ctx, lightX, lightY + 6, tower ? 62 : 43, tower ? 24 : 14, led + "50");
  panel(ctx, lightX - 19, lightY - 1, 38, high ? 3 : 1, 1, led);
  if (!high) {
    panel(ctx, 10, 4, w - 20, 9, 1, "#ffc352");
    for (let x = 16; x < w - 12; x += 15) line(ctx, [x, 4, x - 5, 13], "#162336", 6);
  }
  plate(ctx, 0, 0, w, h, cut, clear, "#060f1e", 8);
  plate(ctx, 0, 0, w, h, cut, clear, high ? "#d9ecff" : "#ffcb5b", 3);
  ctx.restore();
}

export const turbineMounts = (arena: ArenaLayout) => arena.covers.filter(r => coverGeometry(r).tower)
  .map(r => {
    const { roofWidth, roofHeight, rise } = coverGeometry(r);
    return { x: r.x + roofWidth / 2, y: r.y - rise + roofHeight / 2 };
  });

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

function chasm(ctx: Context, pit: Bounds): void {
  const { width: w, height: h } = pit;
  ctx.save();
  ctx.translate(pit.x, pit.y);
  plate(ctx, -9, -9, w + 18, h + 18, 12, "#111927");
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  ctx.clip();
  ctx.fillStyle = gradient(ctx, 0, 0, 0, h, "#371f2e", "#090c1a", "#020612", "#160e21");
  ctx.fillRect(0, 0, w, h);
  glow(ctx, w / 2, h, w * .6, h * .55, "#f84c4160");
  for (const side of [0, 1]) {
    ctx.save();
    if (side) { ctx.translate(w, 0); ctx.scale(-1, 1); }
    polygon(ctx, [0, 0, 34, 64, 34, h, 0, h], gradient(ctx, 0, 0, 34, 0, "#513a42", "#080d18"));
    for (let i = 0; i < 6; i++) {
      line(ctx, [0, 16 + i * 20, 34, 80 + i * 12], "#080d18", 4);
      const x = 44 + i * 20;
      line(ctx, [x, h, x + 5, h - 19 - (i % 3) * 9], "#ff785130", 2);
    }
    ctx.restore();
  }
  for (let x = 11; x < w - 8; x += 48) {
    polygon(ctx, [x, 0, x + 5, 0, x + 23, 54, x + 16, 54], "#0b0d19");
    line(ctx, [x + 3, 4, x + 9, 23], "#8b4c43", 1.5);
    glow(ctx, x + 8, 18, 25, 32, "#ff613669");
    panel(ctx, x + 3, 10, 12, 3, 1, "#ff9756");
  }
  for (const y of [31, 38]) line(ctx, [0, y, 66, y + 14, 162, y + 22, w, y - 4], "#060a12", 3);
  ctx.restore();
  plate(ctx, 0, 0, w, h, 6, "#04061070", "#ff552f", 5);
  for (const x of [0, w]) {
    line(ctx, [x, 18, x, h - 18], "#ff9653", 2);
    for (const y of [23, h - 23]) line(ctx, [x, y - 9, x, y + 9], "#ffdfab", 4);
  }
  for (const y of [-10, h + 2]) {
    for (let x = 3; x < w - 12; x += 16) {
      polygon(ctx, [x, y, x + 8, y, x + 13, y + 8, x + 5, y + 8], "#ff6c39");
    }
    for (const x of [0, w]) {
      glow(ctx, x, y + 4, 29, 21, "#ff401a9e");
      circle(ctx, x, y + 4, 4, "#ffefae", "#ff6135", 2);
    }
  }
  ctx.translate(w / 2, h / 2);
  polygon(ctx, [0, -35, -25, 9, 25, 9], "#19090b", "#ff804d", 4);
  line(ctx, [0, -18, 0, -7], "#ffdaaf", 5);
  circle(ctx, 0, 0, 2.5, "#ffdaaf");
  for (const y of [20, 32]) line(ctx, [-15, y, 0, y + 7, 15, y], "#ff7041", 4);
  ctx.restore();
}

// Keep the same collision layout playable if the static deck cannot be loaded.
function riftDeck(ctx: Context, arena: ArenaLayout): void {
  for (const [team, pads] of arena.spawns.entries()) {
    const color = team ? coral : cyan;
    for (const { x, y } of pads) {
      glow(ctx, x, y, 48, 48, color + "66");
      circle(ctx, x, y, 27, "#10203888", color, 2);
    }
  }
  for (const r of [112, 130]) circle(ctx, arena.width / 2, arena.height / 2, r, clear, "#bfd6d869", 2);
  for (const angle of [0, Math.PI / 2]) crossing(ctx, arena.width / 2, arena.height / 2, angle, 171);
  for (const pit of arena.pits) chasm(ctx, pit);
}

export function createArenaCanvas(arena: ArenaLayout): HTMLCanvasElement {
  if (backdrop?.id === arena.id) return backdrop.canvas;
  const ctx = deckSurface(arena);
  floor(ctx, arena.width, arena.height);
  if (arena.id === "rift") riftDeck(ctx, arena);
  else {
    serviceTrench(ctx, 83, cyan, "SERVICE CONDUITS  /  A");
    serviceTrench(ctx, H - 131, "#f7a577", "SERVICE CONDUITS  /  B");
    observatory(ctx);
    dockingBay(ctx, false);
    dockingBay(ctx, true);
  }
  rails(ctx, arena.width, arena.height);
  arena.covers.forEach(rect => cover(ctx, rect));
  grain(ctx);
  backdrop = { id: arena.id, canvas: ctx.canvas };
  return backdrop.canvas;
}

const riftTexture = "arena-rift-v2";

// Trace the deck's painted wayfinding at the same resolution as the obstacles.
function riftMarkings(ctx: Context, arena: ArenaLayout): void {
  ctx.save();
  ctx.translate(arena.width / 2, arena.height / 2);
  for (const radius of [34, 71, 124, 175, 229]) {
    circle(ctx, 0, 0, radius, clear, "#16325483", 3);
    circle(ctx, 0, 0, radius - 2, clear, "#b5f8ff85", 1.5);
  }
  for (let i = 0; i < 4; i++) {
    arc(ctx, 0, 0, 114, .39, 1.18, "#bcfff6a8", 3);
    for (let j = 0; j < 9; j++) {
      const angle = .42 + j * .09;
      arc(ctx, 0, 0, 78, angle, angle + .045, "#80e6ed99", 6);
    }
    ctx.rotate(Math.PI / 2);
  }
  function arrows(x: number, y: number, angle: number): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    for (const dx of [-8, 8]) {
      const points = [dx - 5, -13, dx + 6, 0, dx - 5, 13];
      line(ctx, points, "#193447cc", 11);
      line(ctx, points, "#a4ffee", 6);
    }
    ctx.restore();
  }
  for (const side of [-1, 1]) {
    const towardCenter = side === -1 ? 0 : Math.PI;
    arrows(side * 123, 0, towardCenter);
    arrows(0, side * 123, towardCenter + Math.PI / 2);
    arrows(side * 905, 0, towardCenter);
    for (const sign of [-1, 1]) {
      arrows(side * 515, sign * 540, towardCenter);
      arrows(side * 363, sign * 327, sign * Math.PI / 2);
    }
  }
  ctx.restore();
}

// Only machine tops are sampled from the artwork. Build faces, low walls and
// drop-offs at deck resolution directly from their collision footprints.
function raisedRift(image: HTMLImageElement | HTMLCanvasElement, arena: ArenaLayout): HTMLCanvasElement {
  const ctx = deckSurface(arena);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, 0, 0, arena.width, arena.height);
  riftMarkings(ctx, arena);
  const scale = ctx.getTransform().a;
  const sourceScale = image.width / arena.width;
  for (const rect of arena.covers) {
    const { x, y, width: w, height: h } = rect;
    if (!x || !y || x + w === arena.width || y + h === arena.height) continue;
    if (rect.kind === "low") {
      cover(ctx, rect);
      continue;
    }
    const { rise, face } = coverGeometry(rect);
    const cut = 9;
    const top = h - face;
    ctx.save();
    ctx.translate(x, y);
    ctx.save();
    ctx.shadowColor = "#01091fbc";
    ctx.shadowOffsetX = face * .42 * scale;
    ctx.shadowOffsetY = face * .58 * scale;
    ctx.shadowBlur = face * .38 * scale;
    plate(ctx, 0, 0, w, h, cut, "#0c1525");
    ctx.restore();
    plate(ctx, 0, -rise, w, h + rise, cut,
      gradient(ctx, 0, top, 0, h, "#0a1324", "#415672", "#25394e", "#101c30"), "#081322", 6);
    for (const sx of [6, w - 15]) {
      plate(ctx, sx, top + 1, 9, face - 5, 2, "#465975", "#0a1629", 2);
      line(ctx, [sx + 2, top + 3, sx + 2, h - 9], "#9eb6cf", 2);
    }
    for (let i = 23; i < w - 18; i += 12) {
      line(ctx, [i, top + 4, i - 5, h - 14], "#0c192b", 6);
      line(ctx, [i + 3, top + 5, i - 2, h - 13], "#5c7890", 2);
    }
    const lamp = "#84e3ff";
    const half = Math.min(w * .24, 26);
    glow(ctx, w / 2, h - 5, half * 1.6, 12, lamp + "80");
    line(ctx, [w / 2 - half, h - 6, w / 2 + half, h - 6], lamp, 4);
    plate(ctx, 0, -rise, w, h + rise, cut, clear, "#cfe7ff", 2);
    ctx.beginPath();
    ctx.roundRect(0, -rise, w, top + rise, cut);
    ctx.clip();
    ctx.drawImage(image, x * sourceScale, y * sourceScale, w * sourceScale, h * sourceScale, 0, -rise, w, top + rise);
    plate(ctx, 4, 4 - rise, w - 8, top + rise - 8, cut - 2, clear, "#132335cc", 3);
    ctx.restore();
    plate(ctx, x, y - rise, w, top + rise, cut, clear, "#ecf9ff", 3);
  }
  for (const pit of arena.pits) chasm(ctx, pit);
  return ctx.canvas;
}

export function preloadArena(scene: Phaser.Scene, arena: ArenaLayout): void {
  if (arena.id === "rift") scene.load.image(riftTexture, "./arena-rift-v2.png");
}

export function installArenaBackdrop(scene: Phaser.Scene, arena: ArenaLayout): void {
  if (arena.id === "rift" && scene.textures.exists(riftTexture)) {
    const key = "raised-rift";
    const source = scene.textures.get(riftTexture).getSourceImage();
    if (!scene.textures.exists(key) && (source instanceof HTMLImageElement || source instanceof HTMLCanvasElement)) {
      scene.textures.addCanvas(key, raisedRift(source, arena));
    }
    if (scene.textures.exists(key)) {
      scene.add.image(0, 0, key).setOrigin(0).setDisplaySize(arena.width, arena.height).setDepth(-10);
      return;
    }
  }
  const key = "arena-" + arena.id;
  if (!scene.textures.exists(key)) scene.textures.addCanvas(key, createArenaCanvas(arena));
  scene.add.image(0, 0, key).setOrigin(0).setDisplaySize(arena.width, arena.height).setDepth(-10);
  if (!scene.textures.exists("turbine")) scene.textures.addCanvas("turbine", createTurbineCanvas());
  const animate = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  for (const mount of turbineMounts(arena)) {
    const fan = scene.add.image(mount.x, mount.y, "turbine").setDepth(-9).setDisplaySize(76, 76);
    if (animate) scene.tweens.add({ targets: fan, angle: 360, duration: 12000, repeat: -1 });
  }
}
