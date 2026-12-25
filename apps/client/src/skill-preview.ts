import { clamp, type HeroId } from "@ai-game/shared";
import { createHeroCanvas } from "./hero-art";
import { arc, circle, glow, line, plate, polygon, type Context } from "./paint";

const cyan = "#64f4ff";
const coral = "#ff786b";
const gold = "#ffcc6b";
const violet = "#c9a3ff";
const clear = "transparent";
const tau = Math.PI * 2;

// Each loop uses a 400 × 120 tactical view. Timings are illustrative.
function phase(t: number, start: number, end: number) {
  return clamp((t - start) / (end - start), 0, 1);
}

function unit(g: Context, hero: HeroId, x: number, y: number, enemy = false) {
  const tint = enemy ? coral : cyan;
  glow(g, x, y + 3, 31, 25, "#010915ee");
  circle(g, x, y, 18, "#091629", tint, 1.6);
  g.save();
  g.translate(x, y);
  g.rotate(enemy ? -Math.PI / 2 : Math.PI / 2);
  g.drawImage(createHeroCanvas(hero, enemy ? 1 : 0), -26, -26, 52, 52);
  polygon(g, [-4, -25, 0, -31, 4, -25], tint);
  g.restore();
}

function target(g: Context, x: number, y = 64) {
  unit(g, "anchor", x, y, true);
}

function pulse(g: Context, x: number, y: number, size: number, p: number, color: string) {
  if (p <= 0 || p >= 1) return;
  g.save();
  g.globalAlpha *= 1 - p;
  glow(g, x, y, size, size, color);
  circle(g, x, y, 6 + (size - 6) * p, color + "28", color, 2.5);
  g.restore();
}

function marker(g: Context, x: number, y: number, color: string) {
  glow(g, x, y, 18, 18, color);
  circle(g, x, y, 7, "#14223a", color, 2);
  circle(g, x, y, 3, "#ffffff");
}

function wall(g: Context, x: number, y: number, height: number, color: string) {
  plate(g, x - 12, y + 3, 24, height, 4, "#020b1c");
  plate(g, x - 12, y, 24, height, 4, "#3e5570", color, 1.3);
  for (let i = y + 8; i < y + height - 4; i += 8) line(g, [x - 6, i, x + 6, i - 3], "#142a42", 3);
}

function trail(g: Context, from: number, to: number, y: number, color: string) {
  if (from === to) return;
  line(g, [from, y, to, y], color + "30", 16);
  for (const dy of [-6, 6]) line(g, [from, y + dy, to, y + dy], color, 1.3);
  const dir = Math.sign(to - from);
  for (let x = from + dir * 26; Math.abs(x - from) < Math.abs(to - from); x += dir * 26) {
    line(g, [x - 5 * dir, y - 4, x, y, x - 5 * dir, y + 4], "#ffffffba", 1.6);
  }
}

function falcon(g: Context, skill: number, t: number) {
  if (skill === 0) {
    const x = 86 + 114 * phase(t, .16, .24) + 114 * phase(t, .54, .62);
    g.setLineDash([4, 6]);
    line(g, [86, 64, 314, 64], "#8eefff9c", 1.6);
    g.setLineDash([]);
    for (const at of [86, 200, 314]) circle(g, at, 64, 17, "#48f3ff0a", "#5bcfdf80");
    trail(g, 86, x, 64, cyan);
    pulse(g, 200, 64, 44, phase(t, .21, .48), cyan);
    pulse(g, 314, 64, 44, phase(t, .59, .88), cyan);
    unit(g, "assault", x, 64);
  } else if (skill === 1) {
    // Walk around the wall, then recall directly across it.
    const path = phase(t, .08, .51);
    const back = phase(t, .59, .65);
    const x = 96 + 208 * phase(path, .26, .74) * (1 - back);
    const y = 78 - 52 * (phase(path, 0, .26) - phase(path, .74, 1));
    g.setLineDash([4, 5]);
    line(g, [96, 78, 96, 26, 304, 26, 304, 78], "#86d8e589", 1.4);
    g.setLineDash([]);
    wall(g, 200, 50, 58, "#99b4c2");
    if (back < 1) {
      marker(g, 96, 78, violet);
      circle(g, 96, 78, 14 + 4 * Math.sin(t * 27), clear, violet);
    }
    if (back > 0) trail(g, 304, x, 78, violet);
    pulse(g, 96, 78, 38, phase(t, .63, .92), violet);
    unit(g, "assault", x, y);
  } else {
    const hit = phase(t, .1, .37);
    const x = 288 + 28 * phase(t, .37, .59);
    unit(g, "assault", 84, 64);
    target(g, x);
    if (t < .6) {
      const bomb = 108 + (x - 108) * hit;
      if (hit < 1) line(g, [bomb - 19, 64, bomb, 64], gold, 2);
      marker(g, bomb, 64, gold);
      if (hit === 1) circle(g, bomb, 64, 48 - 22 * phase(t, .37, .6), "#ff603844", coral, 2);
    }
    pulse(g, x, 64, 56, phase(t, .6, .91), gold);
    if (t > .6) for (let i = 0; i < 4; i++) arc(g, x, 64, 32, i * tau / 4 - .32, i * tau / 4 + .32, gold, 3);
  }
}

function barrier(g: Context, x: number, radius: number, tint: string) {
  const a = Math.PI / 3;
  g.beginPath();
  g.arc(x, 64, radius, -a, a);
  g.fillStyle = tint + "35";
  g.fill();
  arc(g, x, 64, radius, -a, a, tint + "45", 9);
  arc(g, x, 64, radius, -a, a, tint, 3);
  arc(g, x, 64, radius - 4, -a, a, "#ffffffb0", 1);
}

function push(g: Context, t: number, charge: boolean) {
  const x = charge ? 78 + 99 * phase(t, .19, .34) : 118;
  const impact = phase(t, .39, .54);
  if (charge) trail(g, 78, x, 64, gold);
  unit(g, charge ? "tank" : "anchor", x, 64);
  target(g, 226 + 89 * impact);
  if (t >= .31 && t < .69) {
    g.save();
    g.globalAlpha = 1 - phase(t, .46, .69);
    barrier(g, x, 24 + (charge ? 52 : 102) * phase(t, .31, .46), charge ? gold : coral);
    g.restore();
  }
  pulse(g, 226, 64, 43, phase(t, .39, .65), gold);
}

function aegis(g: Context, skill: number, t: number) {
  if (skill === 1) return push(g, t, true);
  const shield = skill === 0;
  const x = shield ? 100 + phase(t, .1, .84) * 65 : 86;
  unit(g, "tank", x, 64);
  target(g, 318);
  const stop = shield ? x + 45 : 212;
  if (shield) barrier(g, x, 45, cyan);
  else {
    for (let i = 0; i < 3; i++) {
      g.save();
      g.globalAlpha = t < .19 ? .38 : 1;
      wall(g, 200, 16 + i * 32 - 9 * (1 - phase(t, .18, .28)), 30, gold);
      g.restore();
    }
  }
  for (const start of [.26, .46, .66]) {
    const p = phase(t, start, start + .13);
    const bullet = 294 + (stop - 294) * p;
    if (p > 0 && p < 1) line(g, [bullet, 64, bullet + 15, 64], coral, 3.5);
    pulse(g, stop, 64, 25, phase(t, start + .13, start + .29), gold);
  }
}

function reveal(g: Context, x: number) {
  for (const dx of [-1, 1]) for (const dy of [-1, 1]) {
    line(g, [x + dx * 15, 64 + dy * 24, x + dx * 24, 64 + dy * 24, x + dx * 24, 64 + dy * 15], gold, 2);
  }
}

function weaver(g: Context, skill: number, t: number) {
  unit(g, "disruptor", 79, 64);
  if (skill === 1) {
    wall(g, 190, 28, 72, "#9fb9c9");
    const radius = 22 + 253 * phase(t, .08, .63);
    g.beginPath();
    g.moveTo(79, 64);
    g.arc(79, 64, radius, -.785, .785);
    g.closePath();
    g.fillStyle = "#8d70ff40";
    g.fill();
    arc(g, 79, 64, radius, -.785, .785, violet, 3);
    if (radius >= 204) {
      target(g, 285);
      reveal(g, 285);
    }
    return;
  }
  const trap = skill === 0;
  const contact = trap ? 208 : 262;
  const x = 327 - (327 - contact) * phase(t, .17, .54) - 35 * phase(t, .54, .95);
  const nodes = trap ? [[208, 20], [208, 106]] : [[236, 12], [181, 99], [291, 99]];
  if (!trap || t < .54) {
    g.save();
    g.globalAlpha = t < .16 ? .4 : 1;
    const points = nodes.flat();
    if (!trap) points.push(...nodes[0]);
    line(g, points, "#a569ff60", 9);
    line(g, points, violet, 3);
    line(g, points, "#fffaff", 1);
    for (const [nx, ny] of nodes) marker(g, nx, ny, violet);
    g.restore();
  }
  target(g, x);
  pulse(g, contact, 64, 43, phase(t, .53, .8), violet);
  if (t >= .54 && trap) reveal(g, x);
}

function anchor(g: Context, skill: number, t: number) {
  if (skill === 1) return push(g, t, false);
  unit(g, "anchor", 83, 64);
  if (skill === 0) {
    const x = 312 - 129 * phase(t, .46, .69);
    target(g, x);
    if (t < .72) {
      const hook = 108 + (x - 108) * phase(t, .1, .43);
      line(g, [108, 64, hook, 64], "#081321", 6);
      g.setLineDash([6, 3]);
      line(g, [108, 64, hook, 64], gold, 3);
      g.setLineDash([]);
      arc(g, hook, 64, 9, -1.9, 1.9, "#ffe2aa", 4);
    }
    pulse(g, x, 64, 35, phase(t, .43, .67), gold);
  } else {
    const pull = phase(t, .33, .47);
    const radius = 49 - pull * 23 + 16 * phase(t, .52, .95);
    circle(g, 242, 63, 54, "#ff863522", gold);
    for (let i = 0; i < 4; i++) {
      const angle = i * tau / 4 + t * 5;
      arc(g, 242, 63, 37, angle, angle + 1, "#ffbf62ad", 3);
    }
    marker(g, 242, 63, gold);
    pulse(g, 242, 63, 52, phase(t, .31, .62), gold);
    target(g, 242 - radius, 52);
    target(g, 242 + radius, 74);
  }
}

const mint = "#62ffc1";
const ice = "#92caff";
const pink = "#ff7bd7";

function meter(g: Context, x: number, amount: number, color: string) {
  plate(g, x - 26, 29, 52, 7, 2, "#071123");
  if (amount > 0) plate(g, x - 24, 31, 48 * amount, 3, 0, color);
}

function medic(g: Context, skill: number, t: number) {
  const ally = skill === 0 ? 305 : 235;
  const caster = skill === 0 ? 86 : skill === 1 ? 165 : 95;
  if (skill === 0) {
    const reach = phase(t, .16, .37);
    const x = caster + 20 + (ally - caster - 40) * reach;
    if (t < .7) {
      line(g, [caster + 20, 64, x, 64], mint + "42", 14);
      line(g, [caster + 20, 64, x, 64], mint, 3);
      marker(g, x, 64, mint);
    }
    meter(g, ally, .38 + .44 * phase(t, .37, .59), mint);
    pulse(g, ally, 64, 46, phase(t, .36, .78), mint);
  } else if (skill === 1) {
    const sweep = phase(t, .18, .62);
    circle(g, caster, 64, 90 * sweep, mint + "18", mint, 2);
    if (sweep < .8) {
      circle(g, ally, 64, 25, violet + "40", violet, 2);
      line(g, [ally - 12, 92, ally, 101, ally + 12, 92], violet, 3);
    }
    pulse(g, ally, 64, 43, phase(t, .51, .77), mint);
  } else {
    const x = 266;
    circle(g, x, 64, 52, mint + "17", mint);
    marker(g, x, 64, mint);
    let hp = .35 * phase(t, .12, .18);
    for (const start of [.12, .26, .4, .54, .68, .82]) {
      pulse(g, x, 64, 53, phase(t, start, start + .18), mint);
      hp += .1 * phase(t, start, start + .09);
    }
    meter(g, ally, hp, mint);
  }
  unit(g, "medic", caster, 64);
  unit(g, "tank", ally, 64);
  if (skill !== 1 && t > .35) {
    line(g, [ally + 24, 44, ally + 36, 44], mint, 4);
    line(g, [ally + 30, 38, ally + 30, 50], mint, 4);
  }
}

function escort(g: Context, skill: number, t: number) {
  if (skill === 1) {
    unit(g, "escort", 91, 64);
    target(g, 319);
    const h = phase(t, .09, .22) * 42;
    line(g, [180, 64 - h, 180, 64 + h], ice + "55", 15);
    line(g, [180, 64 - h, 180, 64 + h], ice, 4);
    for (const start of [.22, .45, .68]) {
      const shot = phase(t, start, start + .14);
      const x = 295 - 115 * shot;
      if (shot > 0 && shot < 1) line(g, [x, 64, x + 17, 64], coral, 4);
      pulse(g, 180, 64, 29, phase(t, start + .14, start + .25), gold);
    }
    return;
  }
  const advance = skill === 2 ? 59 * phase(t, .26, .84) : 0;
  const x = skill === 0 ? 89 : 158 + advance, ally = 249 + advance;
  const charge = phase(t, .14, .39);
  if (skill === 0 && t < .55) line(g, [x, 64, x + (ally - x) * charge, 64], ice, 4);
  if (skill === 2) pulse(g, x, 64, 125, phase(t, .1, .55), ice);
  unit(g, "escort", x, 64);
  unit(g, "tank", ally, 64);
  for (const at of skill === 0 ? [ally] : [x, ally]) {
    const guard = phase(t, .32, .46) * (1 - phase(t, .8, .9));
    meter(g, at, guard * (skill === 0 ? .67 : 1), ice);
    if (!guard) continue;
    for (let i = 0; i < 6; i++) {
      const a = i * tau / 6 + t * 3;
      arc(g, at, 64, 27, a, a + .86, ice, 3 * guard);
    }
  }
}

function jammer(g: Context, skill: number, t: number) {
  const x = skill === 1 ? 220 : 284;
  const hit = skill === 2 ? .25 : .48;
  unit(g, "jammer", 95, 64);
  if (skill === 0) {
    const tip = 117 + (x - 135) * phase(t, .12, hit);
    if (t < hit) {
      line(g, [tip - 21, 64, tip, 64], pink, 3);
      polygon(g, [tip, 64, tip - 10, 58, tip - 10, 70], pink);
    }
  } else if (skill === 1) {
    const sweep = phase(t, .18, .57);
    if (sweep < 1) arc(g, 95, 64, 161 * sweep, -.47, .47, pink, 5);
    if (t < hit) circle(g, x, 64, 26, ice + "24", ice, 3);
    meter(g, x, .84 * (1 - phase(t, hit, hit + .12)), ice);
  } else {
    circle(g, 248, 64, 52, pink + "20", pink);
    marker(g, 248, 64, pink);
    let armor = .9;
    for (const start of [.15, .41, .67]) {
      pulse(g, 248, 64, 54, phase(t, start, start + .27), pink);
      armor -= .3 * phase(t, start, start + .12);
    }
    meter(g, x, armor, ice);
  }
  unit(g, "escort", x, 64, true);
  pulse(g, x, 64, 40, phase(t, hit, hit + .26), pink);
  if (t >= hit && skill !== 1) {
    circle(g, x + 26, 46, 10, "#241434", pink, 2);
    line(g, [x + 20, 46, x + 32, 46], pink, 3);
    line(g, [x + 26, 40, x + 26, 52], pink, 3);
    line(g, [x + 19, 53, x + 33, 39], coral, 2);
  }
}

function siege(g: Context, skill: number, t: number) {
  if (skill === 1) {
    const x = 214 - 134 * phase(t, .26, .42);
    trail(g, 214, x, 64, gold);
    pulse(g, 221, 64, 39, phase(t, .24, .56), gold);
    unit(g, "siege", x, 64);
    target(g, 290 - 48 * phase(t, .06, .84));
    return;
  }
  unit(g, "siege", 80, 64);
  target(g, 250);
  if (skill === 2) t = (t * 3) % 1;
  for (const offset of skill === 0 ? [0] : [-1, 0, 1]) {
    const x = 250 + 58 * offset, radius = skill === 0 ? 46 : 32;
    const hit = .54 + offset * .17;
    const left = 1 - phase(t, .1, hit);
    if (left > 0) {
      circle(g, x, 64, radius, gold + "20", gold, 2);
      circle(g, x, 64, radius * left, clear, "#fff4c6", 1.5);
      line(g, [x, -10, x, 64 - left * 310], gold, 4);
    }
    pulse(g, x, 64, radius + 7, phase(t, hit, hit + .24), gold);
  }
}

const animations = {
  assault: falcon, tank: aegis, disruptor: weaver, anchor, medic, escort, jammer, siege
} satisfies Record<HeroId, (g: Context, skill: number, t: number) => void>;

function basicAttack(g: Context, hero: HeroId, t: number) {
  const caster = 88;
  const targetX = 292;
  const support = hero === "medic" || hero === "escort";
  const color = hero === "medic" ? mint : hero === "escort" ? ice : gold;
  unit(g, hero, caster, 64);
  unit(g, support ? "tank" : "escort", targetX, 64, !support);
  const shot = phase(t, .12, .48);
  if (support) {
    const end = caster + 30 + (targetX - caster - 52) * shot;
    line(g, [caster + 24, 64, end, 64], color, 4);
    pulse(g, targetX, 64, 34, phase(t, .42, .68), color);
    meter(g, targetX, .32 + .48 * phase(t, .42, .68), color);
  } else {
    const x = caster + 30 + (targetX - caster - 52) * shot;
    if (shot > 0 && shot < 1) line(g, [x - 18, 64, x, 64], color, 4);
    pulse(g, targetX, 64, 30, phase(t, .48, .7), coral);
  }
}

export function drawPreview(g: Context, hero: HeroId, skill: number, t: number) {
  g.clearRect(0, 0, 400, 120);
  g.save();
  g.globalAlpha = 1 - phase(t, .94, 1);
  if (skill === 0) basicAttack(g, hero, t);
  else animations[hero](g, skill - 1, t);
  g.restore();
}
