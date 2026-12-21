import Phaser from "phaser";
import { WORLD_HEIGHT, type HeroId, type PlayerSnapshot } from "@ai-game/shared";
import { createArenaCanvas, createTurbineCanvas, turbineMounts } from "./arena-art";
import { createHeroCanvas, createShadowCanvas } from "./hero-art";
export { createHeroCanvas } from "./hero-art";

export const HERO_PRESENTATION: Record<HeroId, { title: string; role: string; weapon: string; ability: string; tactical: string; ultimate: string; accent: string; description: string }> = {
  assault: { title: "游隼", role: "机动 · 侧翼切入", weapon: "脉冲短枪", ability: "折跃", tactical: "回身信标", ultimate: "追猎爆弹", accent: "#64dfeb", description: "E 两次短距折跃；Shift 留下信标，再按返回（不穿墙、不回血）；Q 投掷黏附爆弹，延时爆炸。" },
  tank: { title: "铁壁", role: "前线 · 保护推进", weapon: "破阵霰弹", ability: "推进盾", tactical: "肩撞", ultimate: "断路壁", accent: "#efbf72", description: "E 举起正面盾，再按收盾，举盾时不能射击；Shift 向前肩撞；Q 在鼠标方向升起可破坏屏障，双方都无法穿过。" },
  disruptor: { title: "织网", role: "陷阱 · 控制路线", weapon: "信标步枪", ability: "感应绊线", tactical: "脉冲扫描", ultimate: "电子围栏", accent: "#b4a2ef", description: "E 放置绊线（最多两条），触发减速与揭示；Shift 扫描前方；Q 放置三角围栏，打掉节点即可打开缺口。" },
  anchor: { title: "锚爪", role: "开团 · 破坏站位", weapon: "铆钉发射器", ability: "磁力钩", tactical: "震退", ultimate: "重力绞盘", accent: "#ed9b77", description: "E 发射可躲避钩索，把敌人拉离掩体；Shift 推开身前敌人；Q 放置绞盘，预告后牵引一次并留下减速区。" }
};

export function installArenaArt(scene: Phaser.Scene): void {
  for (const hero of Object.keys(HERO_PRESENTATION) as HeroId[]) {
    for (const team of [0, 1] as const) {
      const key = `hero-${hero}-${team}`;
      if (!scene.textures.exists(key)) scene.textures.addCanvas(key, createHeroCanvas(hero, team));
    }
  }
  if (!scene.textures.exists("hero-ground-shadow")) scene.textures.addCanvas("hero-ground-shadow", createShadowCanvas());
  if (!scene.textures.exists("arena-backdrop")) scene.textures.addCanvas("arena-backdrop", createArenaCanvas());
  scene.add.image(0, 0, "arena-backdrop").setOrigin(0).setDepth(-10);
  if (!scene.textures.exists("turbine")) scene.textures.addCanvas("turbine", createTurbineCanvas());
  const animate = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  for (const mount of turbineMounts) {
    const fan = scene.add.image(mount.x, mount.y, "turbine").setDepth(-9).setDisplaySize(76, 76);
    if (animate) scene.tweens.add({ targets: fan, angle: 360, duration: 12000, repeat: -1 });
  }
}

export class HeroVisual {
  readonly container: Phaser.GameObjects.Container;
  private readonly body: Phaser.GameObjects.Image;
  private readonly health: Phaser.GameObjects.Graphics;
  private readonly label: Phaser.GameObjects.Text;
  private readonly heading: Phaser.GameObjects.Graphics;
  private readonly scan: Phaser.GameObjects.Arc;
  private readonly ultimate: Phaser.GameObjects.Arc;
  private readonly hitFlash: Phaser.GameObjects.Arc;
  private hero: HeroId;
  private lastHp = -1;
  private lastMaxHp = -1;
  private lastShield = -1;
  private hitUntil = 0;

  constructor(scene: Phaser.Scene, player: PlayerSnapshot, own: boolean) {
    this.hero = player.hero;
    const color = player.team === 0 ? 0x59ebff : 0xff746b;
    const shadow = scene.add.image(-3, 7, "hero-ground-shadow").setDisplaySize(84, 65);
    const ring = scene.add.graphics();
    ring.lineStyle(4, 0x051328, .7).strokeCircle(0, 0, 27);
    ring.lineStyle(own ? 2 : 1.4, color, own ? .95 : .7).strokeCircle(0, 0, 27);
    this.heading = scene.add.graphics();
    if (own) {
      this.heading.lineStyle(4, 0x071721, .9).beginPath().moveTo(-6, -32).lineTo(0, -36).lineTo(6, -32).strokePath();
      this.heading.lineStyle(2, 0xf1ffff, 1).beginPath().moveTo(-6, -32).lineTo(0, -36).lineTo(6, -32).strokePath();
    }
    for (const side of [-1, 1]) {
      const angle = -Math.PI / 2 + side * 0.73;
      this.heading.lineStyle(3, color, .95).beginPath().arc(0, 0, 29, angle - .28, angle + .28).strokePath();
    }
    this.body = scene.add.image(0, 0, `hero-${player.hero}-${player.team}`).setDisplaySize(64, 64);
    this.scan = scene.add.circle(0, 0, 29, 0xffda80, 0.04).setStrokeStyle(2, 0xffda80, 0.95).setVisible(false);
    this.ultimate = scene.add.circle(0, 0, 33, 0xffd078, 0.035).setStrokeStyle(2, 0xffdf8a, 0.94).setVisible(false);
    this.hitFlash = scene.add.circle(0, 0, 22, 0xffc0a1, 0.25).setStrokeStyle(3, 0xffdfb4, 0.95).setVisible(false);
    this.health = scene.add.graphics();
    this.label = scene.add.text(0, 37, player.name, {
      fontFamily: '"Segoe UI", "Microsoft YaHei", sans-serif', fontSize: "12px", fontStyle: "bold", resolution: 2,
      color: own ? "#ffffff" : player.team === 0 ? "#a2f3ff" : "#ffb7a9", stroke: "#081529", strokeThickness: 3
    }).setOrigin(0.5, 0);
    this.container = scene.add.container(player.x, player.y, [shadow, ring, this.ultimate, this.heading, this.body, this.hitFlash, this.scan, this.health, this.label]).setDepth(1);
  }

  update(player: PlayerSnapshot, x: number, y: number, angle: number, moving: boolean, now: number): void {
    this.container.setPosition(x, y).setAlpha(player.alive ? 1 : 0.3);
    if (this.hero !== player.hero) {
      this.hero = player.hero;
      this.body.setTexture(`hero-${player.hero}-${player.team}`);
    }
    this.body.setRotation(angle + Math.PI / 2);
    this.body.y = player.alive && moving ? Math.sin(now / 90) * 1.1 : 0;
    this.heading.setRotation(angle + Math.PI / 2).setVisible(player.alive);
    this.scan.setVisible(player.alive && player.revealedUntil > now);
    this.ultimate.setVisible(player.alive && player.ultimateUntil > now);
    this.ultimate.setScale(1 + Math.sin(now / 105) * 0.045);
    if (this.lastHp >= 0 && player.hp < this.lastHp) this.hitUntil = now + 180;
    this.hitFlash.setVisible(now < this.hitUntil).setAlpha(Math.max(0, (this.hitUntil - now) / 180));
    if (this.lastHp !== player.hp || this.lastMaxHp !== player.maxHp || this.lastShield !== player.shield) {
      this.lastHp = player.hp;
      this.lastMaxHp = player.maxHp;
      this.lastShield = player.shield;
      const ratio = Phaser.Math.Clamp(player.hp / player.maxHp, 0, 1);
      this.health.clear();
      this.health.fillStyle(0x081426, 0.97).fillRoundedRect(-27, -46, 54, 8, 2);
      this.health.fillStyle(0x364354).fillRect(-25, -44, 50, 4);
      if (ratio > 0) {
        const tint = player.team === 0 ? 0x51e5f6 : 0xff716b;
        this.health.fillStyle(tint).fillRect(-25, -44, 50 * ratio, 4);
        this.health.fillStyle(0xffffff, .55).fillRect(-25, -44, 50 * ratio, 1);
        for (let i = 1; i < 5; i++) this.health.fillStyle(0x081426, .66).fillRect(-25 + 10 * i, -44, 1, 4);
      }
      if (player.shield > 0) {
        this.health.fillStyle(0x081426, .95).fillRoundedRect(-27, -51, 54, 6, 2);
        this.health.fillStyle(0xbddaff).fillRect(-25, -49, 50 * Math.min(1, player.shield / 150), 3);
      }
    }
  }

  // Use the interpolated centres of visible players only. Health takes priority over names.
  placeVitals(players: Iterable<HeroVisual>): void {
    const { x, y } = this.container;
    let above = y < 52;
    let below = y > WORLD_HEIGHT - 52;
    let nameFits = y < WORLD_HEIGHT - 69;
    for (const other of players) {
      if (other === this || other.container.alpha < 1) continue;
      const dx = Math.abs(other.container.x - x);
      const dy = other.container.y - y;
      if (dx < 56 && Math.abs(dy + 43) < 35) above = true;
      if (dx < 56 && Math.abs(dy - 43) < 35) below = true;
      if (dx < this.label.width / 2 + 28 && dy > 0 && dy < 116) nameFits = false;
    }
    const flip = above && !below;
    this.health.y = flip ? 88 : 0;
    this.label.setY(flip ? 52 : 37).setVisible(nameFits && !below);
  }

  destroy(): void { this.container.destroy(); }
}
