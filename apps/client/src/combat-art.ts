import Phaser from "phaser";
import { circle, glow, gradient, polygon, surface } from "./paint";
import { ARENAS, MODES, HEALTH_PACKS, GATE_WARNING_MS, SKILL_RULES, activeBarrier, hasLineOfSight, type ArenaObject, type MapRect, type ActiveEffect, type BattleSnapshot, type PlayerSnapshot } from "@ai-game/shared";
import { chain, teamLight } from "./skill-art";
import { RESCUE } from "@ai-game/shared";

type Graphics = Phaser.GameObjects.Graphics;
const TAU = Math.PI * 2;

function wall(g: Graphics, team: number, active: boolean, pulse: number) {
  if (active) {
    g.fillStyle(0x08182d).fillRoundedRect(-22, -19, 44, 41, 4);
    g.lineStyle(2, team).lineBetween(-18, 19, 18, 19);
    for (let x = -16; x <= 16; x += 8) g.lineStyle(4, 0x384e64).lineBetween(x, 5, x, 16);
    g.save().translateCanvas(0, -17);
  }
  g.fillStyle(0x101e30, active ? .99 : .36).fillRoundedRect(-22, -22, 44, 44, 4);
  g.lineStyle(2, team, active ? .94 : .4 + pulse * .5).strokeRoundedRect(-21, -21, 42, 42, 3);
  if (active) {
    g.fillStyle(0x53667a).fillRoundedRect(-18, -18, 36, 29, 4);
    g.fillStyle(0x293a50).fillTriangle(-18, 11, 18, 11, 18, -18);
    g.lineStyle(2, 0xe6f8ff, .8).lineBetween(-14, -17, 14, -17);
    g.lineStyle(3, 0x132033).beginPath().moveTo(-18, -11).lineTo(0, 0).lineTo(18, -11).strokePath();
    g.lineStyle(3, team).beginPath().moveTo(-13, -4).lineTo(0, 4).lineTo(13, -4).strokePath();
  }
  for (let x = -16; x < 16; x += 8) {
    g.lineStyle(4, 0xffc455, active ? .96 : .6).lineBetween(x, active ? 18 : 9, x + 5, active ? 13 : -9);
  }
  if (active) g.restore();
}

function destructibleCover(g: Graphics, hp: number, maxHp: number, cargo: boolean) {
  const ratio = Math.max(0, Math.min(1, hp / maxHp));
  g.fillStyle(0x060c19, .55).fillRoundedRect(-26, -15, 66, 49, 6);
  g.fillStyle(0x0b1728).fillRoundedRect(-31, -14, 62, 37, 5);
  g.fillStyle(cargo ? 0x9a571e : 0x315369).fillRoundedRect(-28, -3, 56, 22, 4);
  for (const x of [-20, -5, 10]) {
    g.fillStyle(0x17283c).fillRect(x, 6, 10, 12);
    g.lineStyle(2, 0x7189a3).lineBetween(x + 1, 8, x + 1, 16);
  }
  g.save().translateCanvas(0, -11);
  g.fillStyle(0x182c43, .98).fillRoundedRect(-30, -21, 60, 42, 5);
  g.lineStyle(6, 0x08121f).strokeRoundedRect(-30, -21, 60, 42, 5);
  g.lineStyle(2.5, 0xe6f2ff).strokeRoundedRect(-30, -21, 60, 42, 5);
  if (cargo) {
    g.fillStyle(0x975518).fillRoundedRect(-26, -14, 52, 32, 4);
    g.fillStyle(0xf7ad30).fillRoundedRect(-27, -18, 54, 29, 4);
    g.fillStyle(0xffd66c).fillRoundedRect(-25, -17, 50, 13, 3);
    g.lineStyle(2, 0x7f501c).lineBetween(-25, -3, 25, -3);
    for (const x of [-17, 17]) {
      g.fillStyle(0x384053).fillRect(x - 3, -18, 6, 35);
      g.fillStyle(0xc6d4e3).fillRect(x - 2, -17, 3, 24);
      g.fillStyle(0x1b2435).fillRoundedRect(x - 5, 3, 10, 7, 2);
    }
    g.fillStyle(0x273043).fillRect(-5, -6, 10, 7);
    g.fillStyle(0xffdf9e).fillRect(-3, -4, 6, 2);
  } else {
    g.fillStyle(0x7199aa, .9).fillRoundedRect(-27, -18, 54, 28, 4);
    g.fillStyle(0x365467).fillRect(-26, 5, 52, 5);
    g.fillStyle(0x0b1727).fillRect(-24, -13, 48, 13);
    for (let i = -20; i <= 17; i += 7) {
      g.lineStyle(2, 0x3e6072).lineBetween(i, -11, i + 4, -3);
    }
  }
  const light = ratio > .35 ? 0x6fe7ef : 0xff766f;
  g.lineStyle(1, 0xc8efff, .84).lineBetween(-23, -17, 23, -17);
  g.lineStyle(3, light, .86).lineBetween(-21, 14, -12, 14).lineBetween(12, 14, 21, 14);
  if (ratio < .8) {
    g.lineStyle(3, 0x0d1524).beginPath().moveTo(3, -17).lineTo(-5, -7).lineTo(1, -3).lineTo(-7, 8).strokePath();
    if (ratio < .4) g.lineStyle(2, 0xff9a73).beginPath().moveTo(18, -10).lineTo(12, 2).lineTo(17, 6).lineTo(13, 14).strokePath();
  }
  g.restore();
  g.fillStyle(0x07111e, .95).fillRect(-22, 25, 44, 4);
  g.fillStyle(light, .95).fillRect(-21, 26, 42 * ratio, 2);
}

function gate(g: Graphics, object: ArenaObject, now: number) {
  const closed = object.gateState === "closed";
  const warning = object.gateState === "warning";
  const light = closed ? 0xff9750 : warning ? 0xffd368 : 0x86ffe6;
  const pulse = warning ? .76 + .24 * Math.sin(now / 72) : 1;
  if (closed) {
    g.fillStyle(0x071322, .6).fillRoundedRect(-50, -11, 104, 35, 5);
    g.fillStyle(0x182c43).fillRoundedRect(-48, -12, 96, 27, 3);
    g.lineStyle(3, light).lineBetween(-30, 11, 30, 11);
    g.save().translateCanvas(0, -10);
    g.fillStyle(0x122032).fillRoundedRect(-48, -15, 96, 30, 4);
    g.lineStyle(7, 0x071322).strokeRoundedRect(-48, -15, 96, 30, 4);
    g.lineStyle(3, 0xe6f2ff).strokeRoundedRect(-48, -15, 96, 30, 4);
    for (const side of [-1, 1]) {
      for (const x of [17, 27, 37]) {
        g.lineStyle(6, light).lineBetween(side * (x - 3), -9, side * (x + 3), 7);
      }
    }
    g.lineStyle(4, 0xfff2dc).lineBetween(-7, -7, 7, 7).lineBetween(7, -7, -7, 7);
    g.restore();
  } else {
    // Both open and warning states allow passage. Keep the floor visible between the posts.
    g.fillStyle(light, .12).fillRect(-40, -24, 80, 48);
    for (const side of [-1, 1]) {
      const x = side * 17;
      for (const y of [-6, 6]) {
        for (const outline of [true, false]) {
          g.lineStyle(outline ? 7 : 4, outline ? 0x133141 : light, outline ? .7 : pulse)
            .beginPath().moveTo(x - 10, y + side * 4).lineTo(x, y - side * 4).lineTo(x + 10, y + side * 4).strokePath();
        }
      }
    }
    if (warning) {
      const timeLeft = Phaser.Math.Clamp(((object.gateChangesAt ?? now) - now) / GATE_WARNING_MS, 0, 1);
      g.fillStyle(0x20181a, .85).fillRect(-37, 19, 74, 6);
      g.fillStyle(light, pulse).fillRect(-36, 20, 72 * timeLeft, 4);
    }
  }
  for (const side of [-1, 1]) {
    g.fillStyle(0x37566b).fillRoundedRect(side * 48 - 5, -17, 10, 34, 3);
    g.fillStyle(light, pulse).fillRect(side * 48 - 2, -8, 4, 16);
  }
}

function beacon(g: Graphics, team: number, now: number) {
  const t = (now % 950) / 950;
  g.fillStyle(0x082346, .82).fillCircle(0, 0, 20);
  g.fillStyle(team, .16).fillRect(-13, -30, 26, 30);
  g.lineStyle(2.5, team, 1 - t).strokeEllipse(0, -38 * t, 32, 14);
  g.lineStyle(2, team, 1 - t).strokeCircle(0, 0, 22 + t * 15);
  g.lineStyle(1, team, .8).strokeCircle(0, 0, 18);
  for (let i = 0; i < 3; i++) {
    const a = now / 520 + i * TAU / 3;
    g.lineStyle(4, team).beginPath().arc(0, 0, 22, a, a + 1.5).strokePath();
    g.fillStyle(0xfaffff).fillCircle(Math.cos(a) * 22, Math.sin(a) * 22, 2.5);
  }
  g.fillStyle(0x96faff).fillTriangle(-13, -6, -3, -2, -3, 8);
  g.fillTriangle(13, -6, 3, -2, 3, 8);
  g.fillStyle(0xffffff).fillTriangle(0, -13, -4, 0, 4, 0);
  g.lineStyle(2, team).lineBetween(-7, 11, 7, 11);
}

function prism(g: Graphics, team: number, active: boolean) {
  g.fillStyle(0x190f31, .79).fillEllipse(1, 6, 30, 21);
  g.lineStyle(2, team, .8).strokeEllipse(0, 4, 27, 18);
  g.save().translateCanvas(0, active ? -10 : 0);
  g.fillStyle(team, .19).fillCircle(0, 0, 19);
  g.fillStyle(0x240e46).beginPath().moveTo(0, -16).lineTo(12, 0).lineTo(0, 16).lineTo(-12, 0).closePath().fillPath();
  g.lineStyle(2, team).strokePath();
  g.fillStyle(0xc982ff).fillTriangle(-8, 0, 0, -11, 0, 11);
  g.fillStyle(0x7e4ede).fillTriangle(8, 0, 0, -11, 0, 11);
  g.fillStyle(active ? 0xffffff : 0x653696).fillCircle(0, 0, 4);
  g.restore();
}

function electricLine(g: Graphics, dx: number, dy: number, team: number, now: number, active: boolean, fence = false) {
  g.lineStyle(active ? 10 : 3, team, .25).lineBetween(0, 0, dx, dy);
  g.lineStyle(active ? 3 : 1, team, active ? 1 : .65).lineBetween(0, 0, dx, dy);
  if (!active) return;
  if (fence) {
    g.fillStyle(0xc07aff, .17).beginPath().moveTo(0, 0).lineTo(dx, dy)
      .lineTo(dx, dy - 25).lineTo(0, -25).closePath().fillPath();
    g.lineStyle(2, team, .85).lineBetween(0, -25, dx, dy - 25);
  }
  g.save().translateCanvas(0, fence ? -14 : 0);
  const t = (now % 860) / 860;
  g.lineStyle(1.6, 0xf6caff).beginPath().moveTo(0, 0);
  for (let i = 1; i < 12; i++) {
    const jitter = .038 * Math.sin(i * 2.4 + now / 48);
    g.lineTo(dx * i / 12 - dy * jitter, dy * i / 12 + dx * jitter);
  }
  g.lineTo(dx, dy).strokePath();
  g.fillStyle(0xc16aff, .4).fillCircle(dx * t, dy * t, 8);
  g.fillStyle(0xffffff).fillCircle(dx * t, dy * t, 3);
  g.restore();
}

function well(g: Graphics, team: number, now: number, active: boolean) {
  const spin = now / (active ? 390 : 980);
  g.fillStyle(0x170c2b, active ? .46 : .23).fillCircle(0, 0, 160);
  g.lineStyle(9, team, .14).strokeCircle(0, 0, 156);
  g.lineStyle(active ? 3 : 1.5, team, .92).strokeCircle(0, 0, 160);
  g.save().rotateCanvas(spin);
  for (let i = 0; i < 6; i++) {
    g.rotateCanvas(TAU / 6);
    g.lineStyle(3, 0xff9963, .8).beginPath().arc(0, 0, 150, 0, .34).strokePath();
    const r = active ? 147 - 114 * ((now / 850 + i * .5) % 1) : 142;
    g.fillStyle(0xffad78, .85).fillTriangle(r, -6, r - 13, 0, r, 6);
    if (!active) continue;
    g.lineStyle(2, i % 2 ? team : 0xffb47f, .58).beginPath();
    for (let step = 0; step <= 18; step++) {
      const a = step * .09;
      const radius = 149 - step * 7;
      const x = Math.cos(a) * radius, y = Math.sin(a) * radius;
      if (!step) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.strokePath();
  }
  g.fillStyle(0xff6926, .24).fillCircle(0, 0, 39);
  g.fillStyle(0x080d20).fillCircle(0, 0, 24);
  g.lineStyle(3, 0xff9251).strokeCircle(0, 0, 21);
  for (let i = 0; i < 4; i++) {
    g.rotateCanvas(Math.PI / 2);
    g.lineStyle(4, team).beginPath().arc(0, 0, 15, 0, .95).strokePath();
    g.fillStyle(0xffecd6).fillRect(21, -2, 6, 4);
  }
  g.fillStyle(0xffe3bd).fillCircle(0, 0, 5);
  g.restore();
}

// The foot of each light panel is the blocking segment, even when viewed edge on.
function lightPanel(g: Graphics, x1: number, y1: number, x2: number, y2: number, height: number, team: number, strength: number) {
  g.fillStyle(team, strength * .22).beginPath().moveTo(x1, y1).lineTo(x2, y2)
    .lineTo(x2, y2 - height).lineTo(x1, y1 - height).closePath().fillPath();
  g.lineStyle(2, team, strength * .75).lineBetween(x1, y1, x1, y1 - height);
  g.lineStyle(4, team, strength).lineBetween(x1, y1 - height, x2, y2 - height);
  g.lineStyle(1.5, 0xf1ffff, strength).lineBetween(x1, y1 - height, x2, y2 - height);
}

function shield(g: Graphics, team: number, now: number, angle: number) {
  const half = Math.PI / 3;
  const height = 34 + Math.sin(now / 140) * 2;
  for (let i = 0; i < 8; i++) {
    const a = angle - half + i * half / 4;
    const b = a + half / 4;
    lightPanel(g, 55 * Math.cos(a), 55 * Math.sin(a), 55 * Math.cos(b), 55 * Math.sin(b),
      height, team, .85 + .15 * Math.cos(now / 120 - i));
  }
  g.rotateCanvas(angle);
  g.fillStyle(team, .09).slice(0, 0, 55, -half, half).fillPath();
  g.lineStyle(14, team, .26).beginPath().arc(0, 0, 49, -half, half).strokePath();
  g.lineStyle(4, team).beginPath().arc(0, 0, 55, -half, half).strokePath();
  g.lineStyle(1.5, 0xffffff).beginPath().arc(0, 0, 55, -half, half).strokePath();
  for (let i = 0; i < 7; i++) {
    const a = ((i + .5) / 7 * 2 - 1) * half;
    const intensity = .55 + .4 * Math.cos(now / 155 - Math.abs(i - 3));
    g.save().rotateCanvas(a);
    g.fillStyle(team, intensity * .5).beginPath().moveTo(54, 0).lineTo(51, 7).lineTo(44, 7)
      .lineTo(40, 0).lineTo(44, -7).lineTo(51, -7).closePath().fillPath();
    g.lineStyle(1, 0xe0ffff, .75).strokePath();
    g.lineStyle(2, 0xffd77e, intensity).lineBetween(57, -5, 57, 5);
    g.restore();
  }
  for (const a of [-half, half]) {
    g.save().rotateCanvas(a);
    g.fillStyle(0x152037).fillRoundedRect(40, -4, 20, 8, 2);
    g.fillStyle(0xffcd69).fillRect(43, -2, 14, 4);
    g.restore();
  }
}

function supportDevice(g: Graphics, object: ArenaObject, team: number, now: number, active: boolean) {
  const opacity = active ? 1 : .42;
  if (object.kind === "screen") {
    const half = SKILL_RULES.escort.screenHalf;
    const dx = -Math.sin(object.angle) * half, dy = Math.cos(object.angle) * half;
    for (let i = -3; i < 3; i++) {
      lightPanel(g, dx * i / 3, dy * i / 3, dx * (i + 1) / 3, dy * (i + 1) / 3, active ? 36 : 8, team, opacity);
    }
    g.save().rotateCanvas(object.angle);
    g.fillStyle(0x679bff, opacity * .36).fillRect(-7, -half, 14, half * 2);
    g.lineStyle(4, team, opacity).lineBetween(0, -half, 0, half);
    g.lineStyle(1.5, 0xffffff, opacity).lineBetween(-1, -half, -1, half);
    for (let i = -4; i <= 4; i++) {
      const y = i * 10;
      g.lineStyle(2, 0xb0daff, opacity * (.7 + .3 * Math.cos(i - now / 120)))
        .beginPath().moveTo(3, y - 4).lineTo(8, y).lineTo(3, y + 4).strokePath();
    }
    for (const y of [-half, half]) {
      g.fillStyle(0x142741).fillRoundedRect(-11, y - 6, 22, 12, 4);
      g.lineStyle(3, team).lineBetween(-7, y, 7, y);
    }
    g.restore();
    return;
  }
  const heal = object.kind === "station";
  const accent = heal ? 0x56ffbf : 0xff61cd;
  const radius = heal ? SKILL_RULES.medic.stationRadius : SKILL_RULES.jammer.towerRadius;
  g.fillStyle(accent, opacity * .08).fillCircle(0, 0, radius);
  g.lineStyle(2, team, opacity * .85).strokeCircle(0, 0, radius);
  for (let i = 0; i < 6; i++) {
    const a = i * TAU / 6 + now / 1800;
    g.lineStyle(3, accent, opacity).beginPath().arc(0, 0, radius - 5, a, a + .38).strokePath();
  }
  const lift = active ? 16 + 3 * Math.sin(now / 175) : 3;
  g.fillStyle(0x030d21, .7).fillEllipse(2, 9, 43, 26);
  g.fillStyle(0x102136).fillEllipse(0, 4, 40, 27);
  g.lineStyle(2, team, opacity).strokeEllipse(0, 4, 40, 27);
  g.fillStyle(accent, .26).fillRect(-12, -lift, 24, lift + 6);
  g.save().translateCanvas(0, -lift);
  g.fillStyle(0x172d49).fillCircle(0, 0, 18);
  g.lineStyle(3, team, opacity).strokeCircle(0, 0, 17);
  g.lineStyle(1, 0xffffff, opacity * .65).beginPath().arc(0, 0, 14, Math.PI, TAU).strokePath();
  if (heal) {
    g.fillStyle(accent, opacity).fillRect(-3, -10, 6, 20).fillRect(-10, -3, 20, 6);
  } else {
    g.fillStyle(accent, opacity).fillTriangle(4, -12, -9, 2, 2, 2).fillTriangle(-4, 12, 9, -2, -2, -2);
    for (const a of [0, Math.PI]) {
      g.lineStyle(2, accent, opacity).beginPath().arc(0, 0, 22 + 2 * Math.sin(now / 95), a - .7, a + .7).strokePath();
    }
  }
  g.restore();
}

const deviceDelay: Partial<Record<ArenaObject["kind"], number>> = {
  wall: 800, trap: 500, screen: SKILL_RULES.escort.screenDelay,
  station: SKILL_RULES.medic.stationDelay, jammer: SKILL_RULES.jammer.towerDelay
};

export function drawDevices(g: Graphics, snapshot: BattleSnapshot): void {
  const now = snapshot.serverTime;
  const arena = ARENAS[MODES[snapshot.mode].map];
  for (const [i, pack] of arena.packs.entries()) {
    const big = pack.size === "large";
    const { x, y } = pack;
    const r = big ? 30 : 23;
    const c = big ? 0x8effb2 : 0x66edca;
    const wait = snapshot.packReadyAt[i] - now;
    g.fillStyle(0x051b2d, .87).fillCircle(x, y, r);
    g.lineStyle(2, c, .45).strokeCircle(x, y, r);
    if (wait > 0) {
      const progress = 1 - wait / HEALTH_PACKS[pack.size].respawnMs;
      g.lineStyle(3, c, .85).beginPath().arc(x, y, r - 4, -Math.PI / 2, (2 * progress - .5) * Math.PI).strokePath();
      g.lineStyle(3, c, .38).lineBetween(x-7, y, x+7, y).lineBetween(x, y-7, x, y+7);
      continue;
    }
    const pulse = Math.sin(now * .004 + i);
    g.fillStyle(c, .12 + .04 * pulse).fillCircle(x, y, r + 6);
    const w = big ? 42 : 30;
    const top = y - w * .5 - 4 + pulse * 2.5;
    g.fillStyle(0x0c4352).fillRoundedRect(x-w/2, top+5, w, w*.8, 5);
    g.fillStyle(0xe4fff9).fillRoundedRect(x-w/2, top, w, w*.8, 5);
    g.lineStyle(2, c).strokeRoundedRect(x-w/2, top, w, w*.8, 5);
    g.fillStyle(big ? 0x138747 : 0x078768).fillRect(x-w*.08, top+w*.1, w*.16, w*.6)
      .fillRect(x-w*.3, top+w*.32, w*.6, w*.16);
    g.lineStyle(3, c, .8).lineBetween(x-9, y+r-5, x+9, y+r-5);
  }
  if (snapshot.objects.some(o => o.kind === "node")) {
    const covers: MapRect[] = [...arena.covers, ...snapshot.objects
      .map(object => activeBarrier(object, now))
      .filter((barrier): barrier is MapRect => barrier !== undefined)];
    for (const node of snapshot.objects) {
      if (node.kind !== "node") continue;
      for (const other of snapshot.objects) {
        if (other.kind !== "node" || other.groupId !== node.groupId || other.id <= node.id || !hasLineOfSight(node, other, covers)) continue;
        g.save().translateCanvas(node.x, node.y);
        electricLine(g, other.x - node.x, other.y - node.y, teamLight(node.team), now, node.activeAt <= now, true);
        g.restore();
      }
    }
  }
  for (const object of snapshot.objects) {
    const { x, y, kind, activeAt, expiresAt } = object;
    const team = teamLight(object.team);
    const active = activeAt <= now;
    g.save().translateCanvas(x, y);
    if (kind === "wall") wall(g, team, active, .5 + .5 * Math.sin(now / 100));
    if (kind === "cover") destructibleCover(g, object.hp, object.maxHp, arena.id === "rift");
    if (kind === "gate") gate(g, object, now);
    if (kind === "beacon") beacon(g, team, now);
    if (kind === "well") well(g, team, now, active);
    if (kind === "station" || kind === "jammer" || kind === "screen") supportDevice(g, object, team, now, active);
    if (kind === "trap") {
      g.save().rotateCanvas(object.angle).translateCanvas(-65, 0);
      electricLine(g, 130, 0, team, now, active);
      g.fillStyle(team).fillRect(-2, -5, 4, 10).fillRect(128, -5, 4, 10);
      g.restore();
    }
    if (kind === "node" || kind === "trap") prism(g, team, active);
    if (!active) {
      const duration = deviceDelay[kind] ?? 800;
      const progress = Math.max(.01, 1 - (activeAt - now) / duration);
      g.lineStyle(3, 0xffdc8e).beginPath().arc(0, 0, 25, -Math.PI / 2, -Math.PI / 2 + progress * TAU).strokePath();
    }
    if (kind !== "cover" && kind !== "gate") {
      const top = kind === "well" ? -31 : -48;
      g.fillStyle(0x08111b, .95).fillRect(-16, top, 32, 4);
      g.fillStyle(team, .95).fillRect(-15, top + 1, 30 * object.hp / object.maxHp, 2);
      const remaining = Math.max(0, Math.min(1, (expiresAt - now) / (expiresAt - activeAt)));
      g.fillStyle(team, .65).fillRect(-15, 27, 30 * remaining, 2);
    }
    g.restore();
  }
}

// Draw from the same interpolated position and heading as the hero.
export function drawPlayerEffects(g: Graphics, player: PlayerSnapshot, x: number, y: number, angle: number, now: number) {
  if (player.downedUntil) {
    const time = Math.max(0, (player.downedUntil - now) / RESCUE.window);
    g.lineStyle(7, 0x0b1928, .88).strokeCircle(x, y, 39);
    g.lineStyle(4, teamLight(player.team)).beginPath().arc(x, y, 39, -Math.PI / 2, (2 * time - .5) * Math.PI).strokePath();
    if (player.rescueProgress) g.lineStyle(5, 0x76ffad).beginPath()
      .arc(x, y, 46, -Math.PI / 2, (2 * player.rescueProgress - .5) * Math.PI).strokePath();
    g.fillStyle(0x092432).fillCircle(x, y - 47, 14);
    g.lineStyle(5, 0x9affde).lineBetween(x - 8, y - 47, x + 8, y - 47).lineBetween(x, y - 55, x, y - 39);
  }
  if (!player.alive) return;
  if ((player.protectedUntil ?? 0) > now) {
    g.fillStyle(0x94ddff, .16).fillCircle(x, y, 44);
    g.lineStyle(3, 0xc6f8ff, .9).strokeCircle(x, y, 44);
  }
  if ((player.markedUntil ?? 0) > now) {
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2;
      g.lineStyle(5, 0xffb658).beginPath().arc(x, y, 42, a - .33, a + .33).strokePath();
    }
  }
  if (player.guard > 0 && player.guardUntil > now) {
    g.lineStyle(6, 0x659cff, .35).strokeCircle(x, y, 32);
    for (let i = 0; i < 6; i++) {
      const start = i * TAU / 6 + now / 1450;
      g.lineStyle(2, 0xb2dcff, .98).beginPath().arc(x, y, 33, start, start + .82).strokePath();
    }
  }
  if (player.healingReducedUntil > now) {
    g.save().translateCanvas(x + 34, y - 33);
    g.fillStyle(0x290e2a).fillCircle(0, 0, 11);
    g.lineStyle(3, 0xff90cb).lineBetween(-6, 0, 6, 0).lineBetween(0, -6, 0, 6);
    g.lineStyle(2, 0xff488c).strokeCircle(0, 0, 10).lineBetween(-7, 7, 7, -7);
    g.restore();
  }
  if (player.hero === "tank" && player.shield > 0 && player.shieldUntil > now) {
    g.save().translateCanvas(x, y);
    shield(g, teamLight(player.team), now, angle);
    g.restore();
  }
  if (player.slowUntil > now) {
    g.lineStyle(2, 0xd4a8ff, .95).strokeEllipse(x, y + 19, 57, 20);
    g.lineBetween(x - 21, y + 25, x - 17, y + 32);
    g.lineBetween(x + 21, y + 25, x + 17, y + 32);
  }
}

// The bright tip is at the server position. Only the taper extends behind it.
function tracer(color: string, kind: string): HTMLCanvasElement {
  const ctx = surface(64, 34, 2);
  glow(ctx, 43, 17, 21, 17, color + "a6");
  glow(ctx, 34, 17, 30, 10, color + "66");
  const streak = gradient(ctx, 0, 0, 45, 0, color + "00", color + "ba", color);
  polygon(ctx, [0, 17, 46, 12.5, 51, 17, 46, 21.5], streak);
  if (kind === "slug") {
    polygon(ctx, [0, 17, 41, 15.5, 49, 17, 41, 18.5], "#fff3ff");
    polygon(ctx, [32, 17, 45, 9, 53, 17, 45, 25], "#eac4ff", color, 2);
    polygon(ctx, [37, 17, 45, 14, 50, 17, 45, 20], "#ffffff");
  } else if (kind === "bolt") {
    polygon(ctx, [25, 12, 43, 12, 53, 17, 43, 22, 25, 22], "#481e2b", color, 2.5);
    polygon(ctx, [30, 16, 43, 13, 51, 17, 43, 21, 30, 18], "#ffdc81");
    polygon(ctx, [26, 9, 30, 9, 30, 25, 26, 25], "#ff9d4d");
  } else if (kind === "pellet") {
    circle(ctx, 46, 17, 8, "#ffe184", color, 3);
    circle(ctx, 46, 17, 4, "#fffffa");
  } else {
    polygon(ctx, [17, 17, 46, 14.5, 50, 17, 46, 19.5], "#ecffff");
    circle(ctx, 46, 17, 5, "#fffce9", color, 1.5);
  }
  glow(ctx, 46, 17, 2, 13, "#ffffffbb");
  return ctx.canvas;
}


export class Tracers {
  private readonly pool: Phaser.GameObjects.Image[] = [];
  private used = 0;

  constructor(private readonly scene: Phaser.Scene) {
    for (const [index, color] of ["#1becff", "#ff455d"].entries()) {
      for (const kind of ["bullet", "slug", "pellet", "bolt"]) {
        const key = `tracer-${kind}-${index}`;
        if (!scene.textures.exists(key)) scene.textures.addCanvas(key, tracer(color, kind));
      }
    }
  }

  draw(effect: ActiveEffect, angle: number): void {
    const key = `tracer-${effect.kind}-${effect.team}`;
    let image = this.pool[this.used];
    if (!image) {
      image = this.scene.add.image(0, 0, key).setOrigin(46 / 64, .5).setDepth(4);
      this.pool.push(image);
    }
    this.used++;
    if (image.texture.key !== key) image.setTexture(key);
    const pellet = effect.kind === "pellet";
    const w = pellet ? 37 : effect.kind === "slug" ? 86 : effect.kind === "bolt" ? 48 : 58;
    image.setVisible(true).setPosition(effect.x, effect.y).setRotation(angle)
      .setDisplaySize(w, pellet ? 22 : effect.kind === "bolt" ? 44 : 34);
  }

  finishFrame(): void {
    for (let i = this.used; i < this.pool.length; i++) this.pool[i].setVisible(false);
    this.used = 0;
  }
}

function blast(g: Graphics, radius: number, team: number, t: number, artillery: boolean) {
  const alpha = 1 - t;
  const ring = radius * (1 - alpha ** 3);
  g.fillStyle(0xffb969, alpha * .2).fillCircle(0, 0, ring);
  g.lineStyle(8, team, alpha * .5).strokeCircle(0, 0, ring);
  g.lineStyle(2, 0xfff4bc, alpha).strokeCircle(0, 0, ring);
  g.fillStyle(0xff7439, alpha * .65).fillCircle(0, 0, 42 * alpha);
  g.fillStyle(0xffffdd, alpha).fillCircle(0, 0, 22 * alpha);
  if (artillery) {
    const height = 145 * alpha;
    g.fillStyle(team, alpha * .6).fillTriangle(-20, -height, 20, -height, 0, 3);
    g.lineStyle(9 * alpha, 0xffefaf, alpha).lineBetween(0, 0, 0, -height);
  }
  for (let i = 0; i < 8; i++) {
    const a = i * TAU / 8 + .23;
    const reach = ring * .58;
    const x = Math.cos(a) * reach, y = Math.sin(a) * reach;
    const h = (i % 2 ? 55 : 80) * 4 * t * (1 - t);
    g.fillStyle(0x351633, .32 * alpha).fillEllipse(x, y, 11, 6);
    g.lineStyle(3, 0xffa04e, alpha).lineBetween(x * .8, y * .8 - h * .8, x, y - h);
    g.fillStyle(0xfff1bc, alpha).fillCircle(x, y - h, 3);
  }
  for (let i = 0; i < 14; i++) {
    g.rotateCanvas(TAU / 14);
    const tip = ring * (i % 2 ? .78 : 1.1);
    const tail = tip * t;
    g.fillStyle(i % 2 ? team : 0xff923e, alpha).fillTriangle(tip, 0, tail, -9 * alpha, tail, 9 * alpha);
    g.lineStyle(2, 0xfff3cd, alpha).lineBetween(tail, 0, tip, 0);
    g.fillStyle(0xffffec, alpha).fillRect(tip + 4, -2, 5, 4);
  }
}

function bomb(g: Graphics, team: number, now: number, remaining: number, stuck: boolean) {
  if (stuck) {
    // The outer ring stays at the damage radius. Only the inner fuse moves.
    const fuse = Math.max(0, Math.min(1, remaining / 800));
    g.fillStyle(team, .12 + .05 * Math.cos(now / 43)).fillCircle(0, 0, 105);
    g.lineStyle(3, team).strokeCircle(0, 0, 105);
    g.lineStyle(5, 0xffd580, .92).beginPath().arc(0, 0, 97, -Math.PI / 2, TAU * fuse - Math.PI / 2).strokePath();
    for (let i = 0; i < 8; i++) {
      g.rotateCanvas(TAU / 8);
      g.fillStyle(team, .95).fillTriangle(89, -6, 78, 0, 89, 6);
      g.fillStyle(0xffffff, .8).fillRect(96, -1, 10, 2);
    }
  } else {
    g.fillStyle(team, .7).fillTriangle(-42, 0, -8, 7, -8, -7);
    g.fillStyle(0xffefab).fillTriangle(-30, 0, -9, 4, -9, -4);
  }
  g.fillStyle(0x162542).fillCircle(0, 0, 13);
  g.lineStyle(3, team).strokeCircle(0, 0, 12);
  g.fillStyle(0xff8743).fillCircle(0, 0, 8);
  g.fillStyle(0xfff5be).fillCircle(0, 0, 5 + 2 * Math.sin(now / 40));
  for (let i = 0; i < 3; i++) {
    const angle = i * TAU / 3 + now / 140;
    g.lineStyle(2, 0xffe09e).beginPath().arc(0, 0, 17, angle, angle + 1.1).strokePath();
  }
}

function claw(g: Graphics, team: number) {
  for (const side of [-1, 1]) {
    g.save().scaleCanvas(1, side);
    g.fillStyle(0xff8743).beginPath().moveTo(-12, 2).lineTo(-4, 12).lineTo(10, 13)
      .lineTo(16, 3).lineTo(6, 7).lineTo(-1, 6).lineTo(-5, 2).closePath().fillPath();
    g.lineStyle(2, 0x181e31).strokePath();
    g.lineStyle(2, 0xffedc2).beginPath().moveTo(-5, 11).lineTo(10, 12).lineTo(15, 5).strokePath();
    g.restore();
  }
  g.fillStyle(0x132337).fillCircle(-5, 0, 8);
  g.lineStyle(3, team).strokeCircle(-5, 0, 7);
  g.fillStyle(0xfff3c8).fillCircle(-5, 0, 3);
}

export function drawProjectile(g: Graphics, tracers: Tracers, effect: ActiveEffect, now: number): void {
  const { kind, x, y, sourceX, sourceY } = effect;
  const team = teamLight(effect.team);
  const angle = Math.atan2(effect.endY ?? 0, effect.endX ?? 1);
  if (kind === "blast") {
    const progress = Math.max(0, Math.min(1, (now - effect.startedAt) / (effect.expiresAt - effect.startedAt)));
    g.save().translateCanvas(x, y);
    blast(g, effect.radius, team, progress, effect.variant === "artillery");
    g.restore();
  } else if (kind === "bomb") {
    g.save().translateCanvas(x, y).rotateCanvas(angle);
    bomb(g, team, now, effect.expiresAt - now, !!effect.stuck);
    g.restore();
  } else if (kind === "jamDart") {
    g.save().translateCanvas(x, y).rotateCanvas(angle);
    g.fillStyle(team, .58).fillTriangle(-52, 0, -6, -6, -6, 6);
    g.lineStyle(3, 0xff66c5).lineBetween(-33, 0, 0, 0);
    g.fillStyle(0xff67cb).fillTriangle(7, 0, -12, -9, -12, 9);
    g.fillStyle(0xffffff).fillTriangle(4, 0, -10, -3, -10, 3);
    g.restore();
  } else if (kind === "hook") {
    if (sourceX !== undefined && sourceY !== undefined) chain(g, sourceX, sourceY, x, y, team, 1);
    g.save().translateCanvas(x, y).rotateCanvas(angle);
    claw(g, team);
    g.restore();
  } else {
    tracers.draw(effect, angle);
  }
}
