import type Phaser from "phaser";
import {
  HEROES, ARENAS, MODES, RESCUE, isPit, type MapRect, SKILL_RULES, TANK_SHOCKWAVE_FORWARD_DOT, activeBarrier, skillPosition,
  hasLineOfSight, aimOffset, inSupportAim, resolvePlayerPosition, screenEnds, recallLanding,
  rayRect, rayArc, rayCircle, raySegment, wallPlacement, fencePlacement,
  type ActiveEffect, type TeamId, type BattleSnapshot, type HeroId, type PlayerInput, type Vec2
} from "@ai-game/shared";

type Graphics = Phaser.GameObjects.Graphics;
const TAU = Math.PI * 2;
export const teamLight = (team: TeamId) => team === 0 ? 0x55eaff : 0xff536e;

export type SkillKey = "E" | "Shift" | "Q";

// Only use visible snapshot objects. Moving targets can still dodge after launch.
function projectileDistance(origin: Vec2, dir: Vec2, range: number, snapshot: BattleSnapshot, playerId: string, canFinish: boolean) {
  const team = snapshot.players.find(p => p.id === playerId)?.team;
  for (const rect of ARENAS[MODES[snapshot.mode].map].covers) {
    if (rect.kind === "high") range = rayRect(origin, dir, range, rect) ?? range;
  }
  for (const object of snapshot.objects) {
    if (object.hp <= 0 || object.expiresAt <= snapshot.serverTime) continue;
    const barrier = activeBarrier(object, snapshot.serverTime);
    if (barrier) range = rayRect(origin, dir, range, barrier) ?? range;
    else if (object.team !== team && object.kind !== "gate" && object.kind !== "wall" && object.kind !== "cover") {
      if (object.kind === "screen") {
        if (object.activeAt <= snapshot.serverTime) range = raySegment(origin, dir, range, ...screenEnds(object)) ?? range;
      } else range = Math.min(range, rayCircle(origin, dir, object, 15) ?? range);
    }
  }
  for (const enemy of snapshot.players) {
    if (enemy.team === team || (enemy.protectedUntil ?? 0) > snapshot.serverTime) continue;
    if (!enemy.alive && (!canFinish || !enemy.downedUntil || enemy.downedUntil - snapshot.serverTime > RESCUE.window - RESCUE.grace)) continue;
    range = Math.min(range, rayCircle(origin, dir, enemy, 23) ?? range);
    if (enemy.hero === "tank" && enemy.shield > 0 && enemy.shieldUntil > snapshot.serverTime) {
      range = rayArc(origin, dir, enemy, 55, enemy.aimAngle, Math.PI / 3, range) ?? range;
    }
  }
  return range;
}

function marker(g: Graphics, point: Vec2, color: number, radius = 0) {
  const { x, y } = point;
  if (radius) {
    g.fillStyle(color, .12).fillCircle(x, y, radius);
    g.lineStyle(5, 0x061020, .6).strokeCircle(x, y, radius);
    g.lineStyle(2.4, color, .95).strokeCircle(x, y, radius);
  }
  g.lineStyle(5, 0x071523, .92).strokeCircle(x, y, 11);
  g.lineStyle(2.6, color, 1).strokeCircle(x, y, 11).fillStyle(color).fillCircle(x, y, 3);
}

// Both mouse and touch use the same world-space guides.
export function drawAim(g: Graphics, x: number, y: number, hero: HeroId, input: PlayerInput,
  key: SkillKey | undefined, snapshot: BattleSnapshot, playerId: string, aimingDash: boolean): string | undefined {
  const arena = ARENAS[MODES[snapshot.mode].map];
  let color = key === "Q" ? 0xffd18a : key ? 0x89faff : 0xffffff;
  const dash = hero === "assault" && key === "E";
  const angle = dash && !aimingDash && (input.moveX || input.moveY) ? Math.atan2(input.moveY, input.moveX) : input.aimAngle;
  const dx = Math.cos(angle), dy = Math.sin(angle);
  const bomb = hero === "assault" && key === "Q";
  if ((hero === "medic" || hero === "escort") && (!key || key === "E")) {
    const origin = { x, y, aimAngle: angle };
    const reach = !key ? SKILL_RULES[hero].basicHealReach :
      hero === "medic" ? SKILL_RULES.medic.healReach : SKILL_RULES.escort.guardReach;
    const me = snapshot.players.find(p => p.id === playerId);
    const guard = key === "E" && hero === "escort";
    const candidates = snapshot.players.filter(p => p.team === me?.team && p.id !== playerId && p.alive &&
      (guard || p.hp < p.maxHp) && inSupportAim(origin, p, reach));
    if (candidates.length) {
      const walls = snapshot.objects.map(o => activeBarrier(o, snapshot.serverTime)).filter((r): r is MapRect => !!r);
      const covers = [...arena.covers, ...walls];
      const ally = candidates.sort((a, b) => aimOffset(origin, a) - aimOffset(origin, b))
        .find(p => hasLineOfSight(origin, p, covers));
      if (ally) {
        g.lineStyle(key ? 3 : 2, guard ? 0x93c6ff : 0x6affc9, key ? .96 : .66)
          .strokeCircle(ally.x, ally.y, 34).lineBetween(x, y, ally.x, ally.y);
        return;
      }
    }
    if (key) {
      g.lineStyle(2, color, .46).lineBetween(x, y, x + dx * reach, y + dy * reach);
      if (guard) g.lineStyle(3, 0x93c6ff, .96).strokeCircle(x, y, 34);
      return guard ? undefined : "请瞄准受伤队友";
    }
  }
  if (!key || bomb || (key === "E" && (hero === "anchor" || hero === "jammer"))) {
    const reach = !key ? HEROES[hero].range : bomb ? 500 : hero === "anchor" ? 460 : SKILL_RULES.jammer.dartReach;
    const limit = projectileDistance({ x, y }, { x: dx, y: dy }, reach, snapshot, playerId, !key || hero === "jammer");
    const length = key ? limit : Math.min(limit, input.aimDistance - 22);
    const blocked = limit < Math.min(reach, input.aimDistance - 15);
    if (!key) color = blocked ? 0xffac68 : 0xdfff83;
    if (length > 44) {
      g.lineStyle(key ? 3 : 1.8, color, key ? .95 : .72).beginPath();
      for (let i = 38; i < length; i += 21) {
        const end = Math.min(i + 10, length);
        g.moveTo(x + dx * i, y + dy * i).lineTo(x + dx * end, y + dy * end);
      }
      g.strokePath();
    }
    if (key || limit < input.aimDistance - 20) {
      marker(g, { x: x + dx * limit, y: y + dy * limit }, color, bomb ? 105 : 0);
    }
    return;
  }
  if (hero === "medic" || hero === "escort" || hero === "jammer" || hero === "siege") {
    const { medic, escort, jammer, siege } = SKILL_RULES;
    const walls = snapshot.objects.map(o => activeBarrier(o, snapshot.serverTime))
      .filter((wall): wall is MapRect => wall !== undefined);
    const covers = [...arena.covers, ...walls];
    const origin = { x, y, aimAngle: angle };
    const high = covers.filter(wall => wall.kind === "high");
    const point = (reach: number, aimAngle = angle) => skillPosition({ x, y, aimAngle }, input.aimDistance, reach, high, arena);
    g.lineStyle(2, color, .85);
    if (hero === "medic" && key === "Shift" || hero === "escort" && key === "Q") {
      g.strokeCircle(x, y, hero === "medic" ? medic.cleanseReach : escort.rallyReach);
    } else if (hero === "jammer" && key === "Shift") {
      g.slice(x, y, jammer.pulseReach, angle - Math.PI / 3, angle + Math.PI / 3).strokePath();
    } else if (hero === "siege" && key === "Shift") {
      const dest = resolvePlayerPosition(origin, { x: x - dx * siege.retreat, y: y - dy * siege.retreat }, covers, arena);
      const unsafe = isPit(arena, dest);
      if (unsafe) g.lineStyle(3, 0xff6746);
      g.lineBetween(x, y, dest.x, dest.y).strokeCircle(dest.x, dest.y, 20);
      if (unsafe) return "危险 · 落点在悬崖";
    } else if (hero === "escort") {
      const center = point(escort.screenReach);
      const [a, b] = screenEnds({ ...center, angle });
      g.lineBetween(x, y, center.x, center.y).lineStyle(6, color, .85).lineBetween(a.x, a.y, b.x, b.y);
    } else {
      const salvo = hero === "siege" && key === "Q";
      const reach = hero === "medic" ? medic.stationReach : hero === "jammer" ? jammer.towerReach : salvo ? siege.salvoReach : siege.reach;
      const radius = hero === "medic" ? medic.stationRadius : hero === "jammer" ? jammer.towerRadius : salvo ? siege.salvoRadius : siege.radius;
      for (const i of salvo ? [-1, 0, 1] : [0]) {
        const center = point(reach, angle + i * siege.salvoSpread);
        if (!i) g.lineBetween(x, y, center.x, center.y);
        marker(g, center, color, radius);
      }
    }
    return;
  }
  const trap = hero === "disruptor" && key === "E";
  const ground = trap || (key === "Q" && hero !== "assault");
  const length = dash ? 160 : hero === "tank" ? 130 : hero === "anchor" ? 180 : 480;
  let target = { x: x + dx * length, y: y + dy * length };
  let walls: MapRect[] = [];
  let warning: string | undefined;
  if (ground || dash || (hero === "tank" && key === "Shift")) {
    walls = snapshot.objects.map(o => activeBarrier(o, snapshot.serverTime))
      .filter((barrier): barrier is MapRect => barrier !== undefined);
    if (!ground) {
      target = resolvePlayerPosition({ x, y }, target, [...arena.covers, ...walls], arena);
      if (isPit(arena, target)) {
        color = 0xff6746;
        warning = "危险 · 落点在悬崖";
      }
    } else target = skillPosition({ x, y, aimAngle: angle }, input.aimDistance, trap || hero === "tank" ? 300 : 420,
      [...arena.covers.filter(r => r.kind === "high"), ...walls], arena);
  }
  g.save().translateCanvas(x, y).rotateCanvas(angle);
  g.lineStyle(3, color, .9);
  if (hero === "tank" && key === "E") {
    g.beginPath().arc(0, 0, 55, -Math.PI / 3, Math.PI / 3).strokePath().restore();
    return;
  }
  if (hero === "assault" && key === "Shift") {
    const beacon = snapshot.objects.find(o => o.kind === "beacon" && o.ownerId === playerId);
    g.strokeCircle(0, 0, 39).restore();
    if (beacon) {
      const walls = snapshot.objects.map(o => activeBarrier(o, snapshot.serverTime)).filter((r): r is MapRect => !!r);
      const landing = recallLanding(beacon, [...arena.covers, ...walls], arena) ?? { x, y };
      g.lineStyle(2, color, .8).lineBetween(x, y, landing.x, landing.y);
      marker(g, landing, color, 30);
    }
    return;
  }
  if (key === "Shift" && hero !== "tank") {
    const half = hero === "anchor" ? Math.acos(TANK_SHOCKWAVE_FORWARD_DOT) : Math.PI / 4;
    g.lineStyle(2, color, .55).slice(0, 0, length, -half, half).strokePath();
  }
  g.restore();
  const distance = Math.hypot(target.x - x, target.y - y);
  g.save().translateCanvas(x, y).rotateCanvas(Math.atan2(target.y - y, target.x - x));
  g.lineStyle(2.5, color, .8).beginPath();
  for (let at = 42; at < distance - 10; at += 24) g.moveTo(at, 0).lineTo(at + 11, 0);
  g.strokePath().restore();
  if (ground && hero === "disruptor") {
    const { vertices: [a, b, c], error } = fencePlacement(target, arena, walls);
    const tint = error ? 0xff684b : color;
    g.fillStyle(tint, .12).fillTriangle(a.x, a.y, b.x, b.y, c.x, c.y);
    g.lineStyle(3, tint, .95).strokeTriangle(a.x, a.y, b.x, b.y, c.x, c.y);
    for (const p of [a, b, c]) marker(g, p, tint);
    return error ? "无法部署 · 请移至空地" : undefined;
  }
  if (ground && hero === "tank") {
    const segments = wallPlacement(target, angle, arena, walls, snapshot.players.filter(p => p.alive || p.downedUntil));
    for (const p of segments) {
      const tint = p.valid ? color : 0xff684b;
      g.fillStyle(tint, .16).fillRect(p.x - 22, p.y - 22, 44, 44);
      g.lineStyle(3, tint, .95).strokeRect(p.x - 22, p.y - 22, 44, 44);
    }
    return segments.some(p => p.valid) ? undefined : "无法部署 · 空间不足";
  }
  marker(g, target, color, ground && hero === "anchor" ? 160 : 0);
  g.save().translateCanvas(target.x, target.y);
  if (trap) {
    g.rotateCanvas(angle).lineBetween(0, -65, 0, 65);
  } else if (hero === "tank" && key === "Shift") {
    const half = Math.acos(TANK_SHOCKWAVE_FORWARD_DOT);
    g.lineStyle(2, color, .65).slice(0, 0, 115, angle - half, angle + half).strokePath();
  }
  g.restore();
  return warning;
}

// All paths use a local +X firing axis. Team colours mark the perimeter, hero colours the interior.
export function chain(g: Graphics, x: number, y: number, endX: number, endY: number, team: number, alpha: number) {
  const span = Math.hypot(endX - x, endY - y);
  const lift = Math.min(13, span * .1);
  g.lineStyle(6, 0x11172e, .32 * alpha).lineBetween(x, y + 4, endX, endY + 4);
  y -= lift;
  const length = Math.hypot(endX - x, endY - y);
  g.save().translateCanvas(x, y).rotateCanvas(Math.atan2(endY - y, endX - x));
  g.lineStyle(6, 0x121a2c, alpha).lineBetween(0, 0, length, 0);
  g.lineStyle(2, team, alpha).lineBetween(0, 0, length, 0);
  g.lineStyle(1.8, 0xffce92, alpha).beginPath();
  for (let at = 7; at < length - 5; at += 15) {
    g.moveTo(at - 5, 0).lineTo(at - 2, -3).lineTo(at + 2, -3).lineTo(at + 5, 0)
      .lineTo(at + 2, 3).lineTo(at - 2, 3).lineTo(at - 5, 0);
  }
  g.strokePath().restore();
}

function dash(g: Graphics, length: number, variant: ActiveEffect["variant"], team: number, t: number, alpha: number) {
  const heavy = variant === "charge";
  const recall = variant === "recall";
  const accent = heavy ? 0xffb643 : recall ? 0x99a4ff : 0x6ffaff;
  g.lineStyle(6, team, alpha * .8).lineBetween(length * t, 0, length, 0);
  for (let i = 0; i < 3; i++) {
    const x = length * (i + 1) * .25;
    const height = (heavy ? 30 : 19) * (1 - t);
    g.lineStyle(3, team, alpha * .65).beginPath().moveTo(x - 7, -height)
      .lineTo(x + 6, 0).lineTo(x - 7, height).strokePath();
  }
  g.lineStyle(heavy ? 40 : 31, team, alpha * .14).lineBetween(0, 0, length, 0);
  for (const side of [-1, 1]) {
    const y = side * (heavy ? 20 : 13);
    g.fillStyle(accent, alpha * .38).fillTriangle(0, y, length, y * 1.6, length, 0);
    g.lineStyle(heavy ? 4 : 2, accent, alpha).lineBetween(0, y, length, y);
    g.lineStyle(1, 0xffffff, alpha).lineBetween(length * .18, y + side, length, y + side);
    if (heavy) {
      for (let at = 0; at < length - 10; at += 16) {
        g.lineStyle(4, 0xffd673, alpha * .8).lineBetween(at, y, at + 9, y * .55);
      }
    } else {
      for (let i = 0; i < 3; i++) {
        const head = length * ((t * .8 + i / 3) % 1);
        g.fillStyle(team, alpha * .6).fillTriangle(head, 0, head - 18, y * 2, head - 11, y * .6);
        g.lineStyle(2, 0xeaffff, alpha).lineBetween(head, 0, head - 18, y * 2);
      }
    }
  }
  if (recall) {
    g.lineStyle(4, accent, alpha).strokeEllipse(length, 0, 28, 78);
    g.lineStyle(1.5, 0xf6ffff, alpha).strokeEllipse(length, 0, 38, 86);
  }
}

function wave(g: Graphics, effect: ActiveEffect, t: number, alpha: number, team: number, angle: number) {
  const scan = effect.kind === "scan";
  const repulse = effect.variant === "repulse";
  const accent = scan ? 0xc582ff : repulse ? 0xff7543 : 0xffc247;
  const arc = scan ? Math.PI / 4 : Math.acos(TANK_SHOCKWAVE_FORWARD_DOT);
  const radius = effect.radius;
  const front = radius * (1 - (1 - t) ** 3);
  g.fillStyle(accent, alpha * .12).slice(0, 0, radius, -arc, arc).fillPath();
  g.lineStyle(1.7, team, alpha * .85).slice(0, 0, radius, -arc, arc).strokePath();
  if (scan) {
    for (let i = 1; i <= 4; i++) {
      g.lineStyle(1, 0xe5caff, alpha * .32).beginPath().arc(0, 0, radius * i / 4, -arc, arc).strokePath();
    }
    const sweep = (2 * t - 1) * arc;
    g.fillStyle(team, alpha * .18).slice(0, 0, radius, Math.max(-arc, sweep - .28), sweep).fillPath();
    const x = radius * Math.cos(sweep), y = radius * Math.sin(sweep);
    // Counterrotate the height vector so the moving scan always rises off the deck.
    const upX = -36 * Math.sin(angle), upY = -36 * Math.cos(angle);
    g.fillStyle(0xb373ff, alpha * .3).beginPath().moveTo(0, 0).lineTo(x, y)
      .lineTo(x + upX, y + upY).lineTo(upX, upY).closePath().fillPath();
    g.lineStyle(3, 0xf3d6ff, alpha).lineBetween(0, 0, x, y);
    g.lineStyle(2, team, alpha).lineBetween(upX, upY, x + upX, y + upY);
    for (let i = 1; i <= 8; i++) {
      const u = i / 8;
      g.lineStyle(2, 0xf3daff, alpha * .7).lineBetween(u * x, u * y, u * x + upX, u * y + upY);
    }
  }
  g.lineStyle(scan ? 10 : 18, accent, alpha * .3).beginPath().arc(0, 0, front, -arc, arc).strokePath();
  g.lineStyle(3, 0xfff5ee, alpha).beginPath().arc(0, 0, front, -arc, arc).strokePath();
  const count = scan ? 32 : 12;
  for (let i = 0; i <= count; i++) {
    g.save().rotateCanvas(-arc + i * 2 * arc / count);
    if (scan) {
      g.lineStyle(i % 4 ? 1 : 2, 0xf8deff, alpha).lineBetween(radius, 0, radius - (i % 4 ? 7 : 18), 0);
    } else if (repulse) {
      g.fillStyle(accent, alpha).fillTriangle(front, 0, front * .65, -6, front * .75, 5);
      g.lineStyle(2, 0xffdfb4, alpha).lineBetween(front, 0, front * .72, 0);
    } else {
      g.fillStyle(accent, alpha).fillRect(front * .82, -4, 12, 8);
      g.fillStyle(0xffffbd, alpha).fillRect(front * .6, -2, 6, 4);
    }
    g.restore();
  }
}

function reveal(g: Graphics, trap: boolean, t: number, team: number, alpha: number) {
  if (trap) {
    g.rotateCanvas(t * .45);
    for (let i = 0; i < 6; i++) {
      g.rotateCanvas(TAU / 6);
      g.lineStyle(1.5, 0xefcaff, alpha).lineBetween(0, 0, 46, 0);
      for (const r of [18, 34]) {
        g.lineStyle(2, team, alpha).lineBetween(r, 0, r * .5, r * .866);
      }
    }
  } else {
    const r = 28 + 36 * (1 - t) ** 4;
    g.lineStyle(2, 0xe0adff, alpha).lineBetween(-r, (t * 2 - 1) * r, r, (t * 2 - 1) * r);
    for (let i = 0; i < 4; i++) {
      g.rotateCanvas(TAU / 4);
      g.lineStyle(3, team, alpha).beginPath().moveTo(r - 12, r).lineTo(r, r).lineTo(r, r - 12).strokePath();
    }
  }
}

export function drawAbility(g: Graphics, effect: ActiveEffect, now: number, viewerTeam?: TeamId) {
  const { x, y, radius, variant, kind } = effect;
  const team = teamLight(effect.team);
  const t = Math.max(0, Math.min(1, (now - effect.startedAt) / Math.max(1, effect.expiresAt - effect.startedAt)));
  const alpha = Math.min(1, (1 - t) * 2.3);
  const dx = (effect.endX ?? x) - x, dy = (effect.endY ?? y) - y;
  if (kind === "shot") {
    if (variant === "chain") chain(g, x, y, x + dx, y + dy, team, alpha);
    else g.lineStyle(1.5, team, .32 * (1 - t)).lineBetween(x, y, x + dx, y + dy);
    return;
  }
  if (kind === "debris") {
    g.save().translateCanvas(x, y);
    g.lineStyle(4 * (1 - t), 0xffd392, alpha * .8).strokeEllipse(0, 0, 48 + t * 72, 23 + t * 56);
    for (let i = 0; i < 8; i++) {
      const angle = i * 2.4;
      const reach = 14 + (34 + (i % 3) * 8) * t;
      const px = Math.cos(angle) * reach;
      const py = Math.sin(angle) * reach * .68 - Math.sin(t * Math.PI) * 16;
      g.fillStyle(i % 3 ? 0x85baca : 0xffca7a, alpha).fillTriangle(px - 4, py + 3, px + 6, py, px, py - 5);
    }
    g.restore();
    return;
  }
  g.save().translateCanvas(x, y);
  if (kind === "mortar") {
    // The perimeter is the hit area. The shrinking ring is the time to impact.
    const intensity = .7 + .3 * Math.cos(t * 23);
    const danger = effect.team !== viewerTeam;
    const ink = danger ? 0xff5743 : 0x64ecff;
    g.fillStyle(ink, danger ? .14 + .19 * t : .08).fillCircle(0, 0, radius);
    g.lineStyle(7, 0x0e1a30, .64).strokeCircle(0, 0, radius);
    g.lineStyle(3.5, ink).strokeCircle(0, 0, radius);
    g.lineStyle(3, danger ? 0xffd17c : 0xc2ffff, intensity).strokeCircle(0, 0, radius * (1 - t));
    if (danger) {
      g.fillStyle(0x531b25, .9).fillTriangle(0, -21, -19, 14, 19, 14);
      g.lineStyle(2, 0xffc877).strokeTriangle(0, -21, -19, 14, 19, 14);
      g.lineStyle(4, 0xfffbe7).lineBetween(0, -10, 0, 2);
      g.fillStyle(0xfffbe7).fillCircle(0, 8, 2.5);
    } else {
      g.lineStyle(2, 0xd9ffff).strokeCircle(0, 0, 12).lineBetween(-16, 0, 16, 0).lineBetween(0, -16, 0, 16);
    }
    const drop = Math.min(1, (1 - t) * 2.4);
    const h = 140 * drop;
    g.lineStyle(3, ink, .44).lineBetween(0, -140, 0, -19);
    g.fillStyle(ink, .82).fillTriangle(-8, -h - 26, 8, -h - 26, 0, -h);
    g.lineStyle(3, 0xffffff, .94).lineBetween(0, -h - 26, 0, -h - 6);
    for (let i = 0; i < 8; i++) {
      g.rotateCanvas(TAU / 8);
      if (danger) g.fillStyle(0xffb85e, intensity).fillTriangle(radius - 4, -6, radius - 17, 0, radius - 4, 6);
      else g.lineStyle(3, ink).lineBetween(radius, 0, radius - 10, 0);
    }
  } else if (kind === "repair" && effect.endX !== undefined) {
    // A layered beam makes basic support fire readable during crowded fights.
    const pulse = .5 + .5 * Math.sin(t * TAU * 3);
    const height = Math.min(44, Math.hypot(dx, dy) * .16);
    const beamY = (u: number) => dy * u - 13 - 4 * u * (1 - u) * height;
    g.lineStyle(5, 0x091b29, alpha * .34).lineBetween(0, 2, dx, dy + 2);
    for (const [width, tint, opacity] of [[18, team, .3], [9, 0x37f4ab, .76], [3, 0xf0fffb, 1]]) {
      g.lineStyle(width, tint, alpha * opacity).beginPath().moveTo(0, beamY(0));
      for (let i = 1; i <= 16; i++) g.lineTo(dx * i / 16, beamY(i / 16));
      g.strokePath();
    }
    for (const amount of [.15, .65]) {
      const u = (amount + t * .92) % 1;
      const px = dx * u, py = beamY(u);
      g.fillStyle(0x074e4e, alpha).fillCircle(px, py, 10);
      g.lineStyle(3, 0xa8ffdf, alpha).lineBetween(px - 6, py, px + 6, py).lineBetween(px, py - 6, px, py + 6);
    }
    g.fillStyle(0x6dffc2, alpha * .2).fillCircle(dx, dy, radius + 17 + pulse * 5);
    g.lineStyle(4, 0xe0fff1, alpha).strokeCircle(dx, dy, radius + 8 + pulse * 4);
  } else if (kind === "surge" && effect.endX !== undefined) {
    g.rotateCanvas(Math.atan2(effect.endY ?? 0, effect.endX));
    const half = Math.PI / 3;
    g.fillStyle(0xff57cd, .15 * alpha).slice(0, 0, radius, -half, half).fillPath();
    g.lineStyle(2, team, alpha).slice(0, 0, radius, -half, half).strokePath();
    for (const r of [radius * t, radius * Math.sqrt(t)]) {
      g.lineStyle(4, 0xff96e1, alpha).beginPath().arc(0, 0, r, -half, half).strokePath();
    }
  } else if (kind === "purge" || kind === "repair" || kind === "guard" || kind === "surge") {
    const tint = kind === "guard" ? 0x8abaff : kind === "surge" ? 0xff65cf : kind === "purge" ? 0x96fff6 : 0x55ffc2;
    const r = radius * (1 - (1 - t) ** 2);
    g.fillStyle(tint, alpha * .12).fillCircle(0, 0, r);
    g.lineStyle(1.5, team, alpha * .84).strokeCircle(0, 0, radius);
    g.lineStyle(4, tint, alpha).strokeCircle(0, 0, r);
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8;
      const px = r * .78 * Math.cos(a), py = r * .78 * Math.sin(a) - 26 * t;
      if (kind === "repair") {
        g.lineStyle(4, tint, alpha).lineBetween(px - 7, py, px + 7, py).lineBetween(px, py - 7, px, py + 7);
      } else if (kind === "guard") {
        g.lineStyle(3, tint, alpha).beginPath().moveTo(px - 8, py - 7).lineTo(px + 8, py - 7)
          .lineTo(px + 7, py + 3).lineTo(px, py + 10).lineTo(px - 7, py + 3).closePath().strokePath();
      } else if (kind === "surge") {
        g.lineStyle(3, tint, alpha).beginPath().moveTo(px + 5, py - 11).lineTo(px - 5, py + 1)
          .lineTo(px + 5, py - 1).lineTo(px - 5, py + 11).strokePath();
      } else {
        g.fillStyle(0xdbffff, alpha).fillTriangle(px, py - 14, px - 5, py, px + 5, py);
        g.fillTriangle(px, py + 14, px - 5, py, px + 5, py);
        g.lineStyle(2, tint, alpha).beginPath().arc(0, -26 * t, r * .78, a + .13, a + .64).strokePath();
      }
    }
  } else if (kind === "scan" || kind === "shockwave") {
    // The scan stores a unit direction, whereas impacts carry a world endpoint.
    const angle = kind === "scan" ? Math.atan2(effect.endY ?? 0, effect.endX ?? 1) : Math.atan2(dy, dx);
    g.rotateCanvas(angle);
    wave(g, effect, t, alpha, team, angle);
  } else if (kind === "dash") {
    g.rotateCanvas(Math.atan2(dy, dx));
    dash(g, Math.hypot(dx, dy), variant, team, t, alpha);
  } else if (kind === "reveal") {
    reveal(g, variant === "trap", t, team, alpha);
  } else if (kind === "stasis") {
    g.fillStyle(0x9a85ff, alpha * .14).fillCircle(0, 0, radius);
    g.lineStyle(2, team, alpha).strokeCircle(0, 0, radius);
    g.lineStyle(3, 0xd2c6ff, alpha).beginPath().arc(0, 0, radius, 0, TAU * (1 - t)).strokePath();
  }
  g.restore();
}
