import Phaser from "phaser";
import { circle, glow, gradient, polygon, surface } from "./paint";
import { MAP_RECTS, hasLineOfSight, type MapRect, type ActiveEffect, type BattleSnapshot } from "@ai-game/shared";

export function drawDevices(graphics: Phaser.GameObjects.Graphics, snapshot: BattleSnapshot): void {
  const now = snapshot.serverTime;
  const covers: MapRect[] = [...MAP_RECTS, ...snapshot.objects
    .filter(object => object.kind === "wall" && object.activeAt <= now)
    .map(object => ({ x: object.x - 22, y: object.y - 22, width: 44, height: 44, kind: "high" as const }))];
  for (const object of snapshot.objects) {
    const color = object.team === 0 ? 0x69e6ed : 0xff7184;
    const active = object.activeAt <= now;
    const pulse = 0.5 + Math.sin(now / 110) * 0.5;
    if (!active) {
      const duration = object.kind === "wall" ? 700 : object.kind === "trap" ? 500 : 800;
      const progress = 1 - Math.max(0, object.activeAt - now) / duration;
      graphics.lineStyle(3, 0xffdc8e, 0.95).beginPath().arc(object.x, object.y, 25, -Math.PI / 2, -Math.PI / 2 + Math.max(0.01, progress) * Math.PI * 2).strokePath();
    }
    if (object.kind === "wall") {
      if (active) graphics.fillStyle(0x1c3245, 0.93).fillRoundedRect(object.x - 22, object.y - 22, 44, 44, 3);
      graphics.fillStyle(color, active ? 0.18 : 0.08).fillRect(object.x - 22, object.y - 22, 44, 44);
      graphics.lineStyle(active ? 3 : 1, color, active ? 0.95 : 0.35 + pulse * 0.4).strokeRect(object.x - 22, object.y - 22, 44, 44);
      if (active) {
        graphics.lineStyle(1, 0xb6d6df, 0.45).strokeRoundedRect(object.x - 15, object.y - 15, 30, 30, 2);
        graphics.fillStyle(0xd3e1df, 0.95).fillRoundedRect(object.x - 17, object.y - 20, 34, 3, 1);
        graphics.fillStyle(color, 0.8).fillRoundedRect(object.x - 12, object.y + 17, 24, 2, 1);
      }
    } else if (object.kind === "beacon") {
      graphics.fillStyle(color, 0.12).fillCircle(object.x, object.y, 24 + pulse * 3);
      graphics.lineStyle(2, color, 0.8).strokeCircle(object.x, object.y, 21);
      graphics.fillStyle(color, 1).fillTriangle(object.x, object.y - 13, object.x - 9, object.y + 7, object.x + 9, object.y + 7);
      graphics.lineStyle(2, 0xffffff, 0.8).lineBetween(object.x - 5, object.y + 10, object.x + 5, object.y + 10);
    } else if (object.kind === "trap") {
      const dx = Math.cos(object.angle) * 65, dy = Math.sin(object.angle) * 65;
      graphics.lineStyle(5, color, 0.13).lineBetween(object.x - dx, object.y - dy, object.x + dx, object.y + dy);
      graphics.lineStyle(1, color, active ? 0.9 : 0.3).lineBetween(object.x - dx, object.y - dy, object.x + dx, object.y + dy);
      graphics.fillStyle(0x9fafb5, 1).fillRoundedRect(object.x - 11, object.y - 9, 22, 18, 4);
      graphics.fillStyle(0x243c50, 1).fillRoundedRect(object.x - 8, object.y - 6, 16, 12, 2);
      graphics.lineStyle(1, color, 0.9).strokeRoundedRect(object.x - 11, object.y - 9, 22, 18, 4);
      graphics.fillStyle(active ? 0xffda83 : color, 0.9).fillCircle(object.x, object.y, 4);
    } else if (object.kind === "node") {
      graphics.fillStyle(color, 0.13).fillCircle(object.x, object.y, 19);
      graphics.lineStyle(2, color, 0.95).strokeTriangle(object.x, object.y - 15, object.x - 12, object.y + 9, object.x + 12, object.y + 9);
      for (const other of snapshot.objects) {
        if (other.kind !== "node" || other.groupId !== object.groupId || other.id <= object.id || !hasLineOfSight(object, other, covers)) continue;
        graphics.lineStyle(active ? 5 : 2, color, active ? 0.14 : 0.18 + pulse * 0.15).lineBetween(object.x, object.y, other.x, other.y);
        graphics.lineStyle(active ? 2 : 1, active ? 0xf1d0ff : color, active ? 0.85 : 0.4).lineBetween(object.x, object.y, other.x, other.y);
      }
    } else if (object.kind === "well") {
      graphics.fillStyle(color, active ? 0.12 : 0.05).fillCircle(object.x, object.y, 160);
      graphics.lineStyle(active ? 3 : 2, color, active ? 0.8 : 0.25 + pulse * 0.4).strokeCircle(object.x, object.y, 160);
      for (let index = 0; index < 8; index += 1) {
        const angle = index * Math.PI / 4 + now / 700;
        const radius = active ? 145 - (now % 900) / 900 * 110 : 152;
        const x = object.x + Math.cos(angle) * radius, y = object.y + Math.sin(angle) * radius;
        graphics.lineStyle(2, 0xe7c9ff, 0.85).lineBetween(x, y, x - Math.cos(angle) * 12, y - Math.sin(angle) * 12);
      }
      graphics.fillStyle(0x1b1235, 1).fillCircle(object.x, object.y, 18);
      graphics.lineStyle(3, color, 1).strokeCircle(object.x, object.y, 18);
      graphics.fillStyle(0xeedbff, 0.9).fillCircle(object.x, object.y, 5);
    }
    graphics.fillStyle(0x08111b, 0.95).fillRect(object.x - 16, object.y - 29, 32, 4);
    graphics.fillStyle(color, 0.95).fillRect(object.x - 15, object.y - 28, 30 * object.hp / object.maxHp, 2);
    const remaining = Math.min(1, (object.expiresAt - now) / (object.kind === "trap" ? 25000 : object.kind === "beacon" ? 3000 : 4300));
    graphics.fillStyle(color, 0.4).fillRect(object.x - 15, object.y + 26, 30 * remaining, 2);
  }
  for (const player of snapshot.players) {
    if (!player.alive) continue;
    if (player.hero === "tank" && player.shield > 0 && player.shieldUntil > now) {
      graphics.lineStyle(10, 0x72bbff, 0.15);
      graphics.beginPath().arc(player.x, player.y, 55, player.aimAngle - Math.PI / 3, player.aimAngle + Math.PI / 3).strokePath();
      graphics.lineStyle(4, player.team === 0 ? 0xa4e9ff : 0xffadb8, 0.95);
      graphics.beginPath().arc(player.x, player.y, 55, player.aimAngle - Math.PI / 3, player.aimAngle + Math.PI / 3).strokePath();
    }
    if (player.slowUntil > now) {
      graphics.lineStyle(1, 0xceb4ff, 0.9).strokeEllipse(player.x, player.y + 15, 44, 14);
      graphics.lineBetween(player.x - 16, player.y + 21, player.x - 12, player.y + 28);
      graphics.lineBetween(player.x + 16, player.y + 21, player.x + 12, player.y + 28);
    }
  }
}

// The bright tip is at the server position. Only the taper extends behind it.
function tracer(color: string): HTMLCanvasElement {
  const ctx = surface(64, 34, 2);
  glow(ctx, 43, 17, 21, 17, color + "8f");
  glow(ctx, 34, 17, 30, 10, color + "66");
  const streak = gradient(ctx, 0, 0, 45, 0, color + "00", color + "ba", color);
  polygon(ctx, [0, 17, 46, 12.5, 51, 17, 46, 21.5], streak);
  polygon(ctx, [17, 17, 46, 14.5, 50, 17, 46, 19.5], "#ecffff");
  circle(ctx, 46, 17, 5, "#fffce9", color, 1.5);
  glow(ctx, 46, 17, 2, 13, "#ffffffbb");
  return ctx.canvas;
}

export class Tracers {
  private readonly pool: Phaser.GameObjects.Image[] = [];
  private used = 0;

  constructor(private readonly scene: Phaser.Scene) {
    for (const [index, color] of ["#1becff", "#ff455d"].entries()) {
      const key = `tracer-${index}`;
      if (!scene.textures.exists(key)) scene.textures.addCanvas(key, tracer(color));
    }
  }

  draw(effect: ActiveEffect, angle: number): void {
    const key = `tracer-${effect.team}`;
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

export function drawProjectile(graphics: Phaser.GameObjects.Graphics, tracers: Tracers, effect: ActiveEffect, now: number): void {
  const color = effect.team === 0 ? 0x69e6ed : 0xff7184;
  if (effect.kind === "blast") {
    const progress = Math.max(0, Math.min(1, (now - effect.startedAt) / (effect.expiresAt - effect.startedAt)));
    graphics.fillStyle(0xffb66e, (1 - progress) * 0.25).fillCircle(effect.x, effect.y, effect.radius * progress);
    graphics.lineStyle(3, 0xffedaa, (1 - progress) * 0.95).strokeCircle(effect.x, effect.y, Math.max(1, effect.radius * progress));
    return;
  }
  const angle = Math.atan2(effect.endY ?? 0, effect.endX ?? 1);
  if (effect.kind === "bomb") {
    const remaining = Math.max(0, effect.expiresAt - now);
    if (effect.stuck) {
      graphics.fillStyle(effect.team === 0 ? 0x69e6ed : 0xff7184, 0.1 + Math.sin(now / 40) * 0.03).fillCircle(effect.x, effect.y, 105);
      graphics.lineStyle(3, color, 0.8).strokeCircle(effect.x, effect.y, 105);
    }
    graphics.fillStyle(0xffc36b, 1).fillCircle(effect.x, effect.y, 8);
    graphics.lineStyle(2, 0xfff6ca, 0.95).strokeCircle(effect.x, effect.y, 13 + Math.sin(now / 40) * 2);
    graphics.lineStyle(2, 0xffc36b, 0.8).beginPath().arc(effect.x, effect.y, 20, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, remaining / 800)).strokePath();
  } else if (effect.kind === "hook") {
    if (effect.sourceX !== undefined && effect.sourceY !== undefined) graphics.lineStyle(2, color, .7).lineBetween(effect.sourceX, effect.sourceY, effect.x, effect.y);
    graphics.fillStyle(0x142539).fillCircle(effect.x, effect.y, 9);
    graphics.lineStyle(2, 0xffd69c, 1).strokeCircle(effect.x, effect.y, 9);
    graphics.fillStyle(color).fillCircle(effect.x, effect.y, 5);
  } else {
    tracers.draw(effect, angle);
  }
}
