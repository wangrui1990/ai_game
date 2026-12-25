import Phaser from "phaser";
import { HERO_IDS, HEROES, SKILL_NAMES, type ArenaLayout, WEAPON_NAMES, type CombatFeedback, type HeroId, type PlayerSnapshot } from "@ai-game/shared";
import { installArenaBackdrop } from "./arena-art";
import { createBootCanvas, createHeroCanvas, createShadowCanvas, HERO_LAYERS, HERO_TEXTURE_SIZE } from "./hero-art";
import { DECK_SCALE_Y } from "./projection";
import { plate, surface } from "./paint";
import { SKILL_PATHS } from "./ui-art";
export { createHeroCanvas } from "./hero-art";

const heroAccents: Record<HeroId, string> = {
  assault: "#64dfeb", tank: "#efbf72", disruptor: "#b4a2ef", anchor: "#ed9b77",
  medic: "#70ead0", escort: "#92bfff", jammer: "#f1a8df", siege: "#ffd38c"
};

export const HERO_PRESENTATION = Object.fromEntries(HERO_IDS.map(hero => {
  const [ability, tactical, ultimate] = SKILL_NAMES[hero];
  return [hero, { title: HEROES[hero].name, weapon: WEAPON_NAMES[hero], ability, tactical, ultimate, accent: heroAccents[hero] }];
})) as Record<HeroId, { title: string; weapon: string; ability: string; tactical: string; ultimate: string; accent: string }>;

// Skill order is E, Shift, Q. Each pose sets duration, forward lean, twist, width and lift.
const CAST_POSES = {
  assault: [[300, 11, -.2, -.13, 5], [440, -5, .28, -.15, 8], [430, 6, -.30, .06, 6]],
  tank: [[420, -4, .02, .16, -3], [390, 14, -.15, .08, -4], [510, 4, .12, .22, -5]],
  disruptor: [[400, 5, -.24, -.12, 3], [480, -3, .20, .12, 6], [560, 0, .32, .19, 8]],
  anchor: [[420, -10, -.27, .08, 3], [430, 11, .24, .12, -2], [560, -6, -.28, .19, 5]],
  medic: [[420, 4, -.08, .08, 2], [470, -2, .12, .12, 4], [540, 2, -.17, .08, 5]],
  escort: [[385, 4, -.13, .11, 2], [440, 6, .1, .14, 1], [555, 0, -.07, .15, 7]],
  jammer: [[330, -5, .16, -.06, 2], [390, 8, -.21, .13, 3], [540, 2, .22, .14, 4]],
  siege: [[410, -8, -.09, .12, 0], [380, -8, .11, -.08, 5], [520, -5, -.15, .17, 2]]
} as const;

function elapsed(event: CombatFeedback | undefined, now: number, duration: number): number {
  return event ? Phaser.Math.Clamp((now - event.startedAt) / duration, 0, 1) : 1;
}

function controlStyle(event: CombatFeedback | undefined) {
  const label = event?.label ?? "";
  if (label.includes("治疗降低")) return "inhibit";
  if (label.includes("爆弹")) return "bomb";
  if (label.includes("扫描")) return "scan";
  if (label.includes("拉拽") || label.includes("牵引")) return "pull";
  if (label.includes("击退") || label.includes("震退")) return "push";
  return "slow";
}

export function installArenaArt(scene: Phaser.Scene, arena: ArenaLayout): void {
  for (const hero of HERO_IDS) {
    for (const team of [0, 1] as const) {
      for (const layer of HERO_LAYERS) {
        const key = `hero-${hero}-${team}-${layer}`;
        if (!scene.textures.exists(key)) scene.textures.addCanvas(key, createHeroCanvas(hero, team, layer));
      }
    }
  }
  if (!scene.textures.exists("hero-ground-shadow")) scene.textures.addCanvas("hero-ground-shadow", createShadowCanvas());
  if (!scene.textures.exists("hero-boot")) scene.textures.addCanvas("hero-boot", createBootCanvas());
  installArenaBackdrop(scene, arena);
}

type Relation = "我" | "友" | "敌";

function castBadge(hero: HeroId, slot: number, relation: Relation) {
  const name = SKILL_NAMES[hero][slot];
  const width = 60 + name.length * 16;
  const ctx = surface(width, 30, 2);
  const hostile = relation === "敌";
  const accent = hostile ? "#ff8376" : relation === "我" ? "#ffffff" : "#69f5ff";
  const ink = slot === 2 ? "#ffe184" : "#f5fbff";
  plate(ctx, 1, 1, width - 2, 28, 6, hostile ? "#381422f7" : "#082537f7", accent, 1.5);
  plate(ctx, 2, 2, 24, 26, 5, accent);
  ctx.font = 'bold 16px "Microsoft YaHei", sans-serif';
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#08172b";
  ctx.fillText(relation, 6, 15);
  ctx.fillStyle = ink;
  ctx.fillText(name, 51, 15);
  ctx.translate(28, 4);
  ctx.scale(.68, .68);
  ctx.strokeStyle = slot === 2 ? ink : accent;
  ctx.lineCap = "round";
  ctx.lineWidth = 2.6;
  ctx.stroke(new Path2D(SKILL_PATHS[hero][slot]));
  return ctx.canvas;
}

export class HeroVisual {
  readonly container: Phaser.GameObjects.Container;
  private readonly body: Phaser.GameObjects.Image;
  private readonly helmet: Phaser.GameObjects.Image;
  private readonly weapon: Phaser.GameObjects.Image;
  private readonly boots: Phaser.GameObjects.Image[];
  private stride = 0;
  private walkX = 0;
  private walkY = 0;
  private lastUpdate = 0;
  private readonly shadow: Phaser.GameObjects.Image;
  private readonly health: Phaser.GameObjects.Graphics;
  private readonly label: Phaser.GameObjects.Text;
  private readonly castTag: Phaser.GameObjects.Image;
  private readonly castLink: Phaser.GameObjects.Graphics;
  private readonly relation: Relation;
  private lastTagSlot = 0;
  private readonly heading: Phaser.GameObjects.Graphics;
  private readonly scan: Phaser.GameObjects.Graphics;
  private readonly ultimate: Phaser.GameObjects.Graphics;
  private readonly skillPulse: Phaser.GameObjects.Graphics;
  private readonly healFx: Phaser.GameObjects.Graphics;
  private readonly reactionFx: Phaser.GameObjects.Graphics;
  private readonly shieldFx: Phaser.GameObjects.Graphics;
  private readonly hitFlash: Phaser.GameObjects.Arc;
  private hero: HeroId;
  private lastHp = -1;
  private lastMaxHp = -1;
  private lastShield = -1;
  private lastGuard = -1;
  private hitUntil = 0;
  private cast?: CombatFeedback;
  private fire?: CombatFeedback;
  private damage?: CombatFeedback;
  private control?: CombatFeedback;
  private block?: CombatFeedback;
  private heal?: CombatFeedback;

  constructor(scene: Phaser.Scene, player: PlayerSnapshot, own: boolean, ally: boolean) {
    this.hero = player.hero;
    this.relation = own ? "我" : ally ? "友" : "敌";
    const color = player.team === 0 ? 0x59ebff : 0xff746b;
    this.shadow = scene.add.image(4, 9, "hero-ground-shadow").setDisplaySize(84, 65);
    const ring = scene.add.graphics();
    ring.fillStyle(0x041329, .33).fillCircle(0, 0, 27);
    ring.lineStyle(5, 0x031225, .72).strokeCircle(0, 0, 28);
    ring.lineStyle(own ? 2.2 : 1.5, color, own ? .95 : .72).strokeCircle(0, 0, 28);
    this.heading = scene.add.graphics();
    if (own) {
      this.heading.fillStyle(0x071721, .95).fillTriangle(-8, -33, 0, -42, 8, -33);
      this.heading.fillStyle(0xffffff).fillTriangle(-6, -34, 0, -40, 6, -34);
    }
    for (const side of [-1, 1]) {
      const angle = -Math.PI / 2 + side * 0.73;
      this.heading.lineStyle(4, color, .95).beginPath().arc(0, 0, 30, angle - .30, angle + .30).strokePath();
    }
    this.boots = [-1, 1].map(() => scene.add.image(0, 0, "hero-boot").setDisplaySize(19, 29));
    const torso = scene.add.graphics();
    torso.fillStyle(0x081528).fillRoundedRect(-17, -12, 34, 31, 8);
    torso.fillStyle(0x354a63).fillRoundedRect(-15, 2, 30, 12, 4);
    torso.lineStyle(3, color).lineBetween(-8, 13, 8, 13);
    [this.weapon, this.body, this.helmet] = HERO_LAYERS.map(layer =>
      scene.add.image(0, 0, `hero-${player.hero}-${player.team}-${layer}`).setDisplaySize(HERO_TEXTURE_SIZE, HERO_TEXTURE_SIZE));
    this.scan = scene.add.graphics().setVisible(false);
    for (let i = 0; i < 4; i++) {
      this.scan.rotateCanvas(Math.PI / 2);
      this.scan.lineStyle(3, 0xffda80).beginPath().moveTo(17, 29).lineTo(29, 29).lineTo(29, 17).strokePath();
    }
    this.ultimate = scene.add.graphics().setVisible(false);
    this.drawUltimate();
    this.skillPulse = scene.add.graphics().setVisible(false);
    this.healFx = scene.add.graphics().setVisible(false);
    this.reactionFx = scene.add.graphics().setVisible(false);
    this.shieldFx = scene.add.graphics().setVisible(false);
    this.hitFlash = scene.add.circle(0, 0, 22, 0xffc0a1, 0.25).setStrokeStyle(3, 0xffdfb4, 0.95).setVisible(false);
    this.health = scene.add.graphics();
    this.label = scene.add.text(0, 40, heroLabel(player), {
      fontFamily: '"Segoe UI", "Microsoft YaHei", sans-serif', fontSize: "12px", fontStyle: "bold", resolution: 2,
      color: own ? "#ffffff" : player.team === 0 ? "#a2f3ff" : "#ffb7a9", stroke: "#081529", strokeThickness: 3
    }).setOrigin(0.5, 0).setScale(1, 1 / DECK_SCALE_Y);
    this.castLink = scene.add.graphics().setDepth(14).setVisible(false);
    this.castTag = scene.add.image(0, 0, "__WHITE").setDepth(17).setScale(.5, .5 / DECK_SCALE_Y).setVisible(false);
    this.container = scene.add.container(player.x, player.y, [this.shadow, ring, this.ultimate, this.heading,
      ...this.boots, torso, this.weapon, this.body, this.helmet, this.hitFlash, this.healFx, this.skillPulse,
      this.reactionFx, this.shieldFx, this.scan, this.health, this.label]).setDepth(1);
  }

  receive(event: CombatFeedback, playerId: string, now: number): void {
    if (now - event.startedAt > 1000) return;
    if (event.kind === "cast" && event.sourceId === playerId) {
      if (event.label === WEAPON_NAMES[event.sourceHero]) this.fire = event;
      else this.cast = event;
    }
    if (event.targetId !== playerId) return;
    if (event.kind === "damage") this.damage = event;
    if (event.kind === "heal") this.heal = event;
    if (event.kind === "control") this.control = event;
    if (event.kind === "block" || event.shieldAmount > 0) this.block = event;
  }

  private drawUltimate() {
    const color = Number.parseInt(HERO_PRESENTATION[this.hero].accent.slice(1), 16);
    const segments = { assault: 2, tank: 4, disruptor: 3, anchor: 6, medic: 4, escort: 5, jammer: 3, siege: 4 }[this.hero];
    const step = Math.PI * 2 / segments;
    this.ultimate.clear();
    for (let i = 0; i < segments; i++) {
      const start = i * step;
      this.ultimate.lineStyle(6, color, .24).beginPath().arc(0, 0, 34, start, start + step * .78).strokePath();
      this.ultimate.lineStyle(2, color).beginPath().arc(0, 0, 34, start, start + step * .78).strokePath();
      this.ultimate.fillStyle(0xffedaa).fillCircle(34 * Math.cos(start), 34 * Math.sin(start), 2.5);
    }
  }

  update(player: PlayerSnapshot, x: number, y: number, angle: number, now: number): void {
    // Advance the gait by distance travelled. Teleports never turn into rapid steps.
    const dt = Phaser.Math.Clamp(now - this.lastUpdate, 0, 100);
    const dx = x - this.container.x, dy = y - this.container.y;
    const distance = Math.hypot(dx, dy);
    const moving = player.alive && distance > .01 && distance < 40;
    const blend = 1 - Math.exp(-dt / 70);
    this.walkX += ((moving ? dx / distance : 0) - this.walkX) * blend;
    this.walkY += ((moving ? dy / distance : 0) - this.walkY) * blend;
    if (moving) this.stride += distance * .081;
    this.lastUpdate = now;
    this.container.setPosition(x, y);
    const depth = player.alive ? 1 + y / 2000 : .5;
    if (this.container.depth !== depth) this.container.setDepth(depth);
    if (this.hero !== player.hero) {
      this.hero = player.hero;
      this.weapon.setTexture(`hero-${player.hero}-${player.team}-weapon`);
      this.body.setTexture(`hero-${player.hero}-${player.team}-armor`);
      this.helmet.setTexture(`hero-${player.hero}-${player.team}-helmet`);
      this.label.setText(heroLabel(player));
      this.drawUltimate();
    }
    const names = HERO_PRESENTATION[player.hero];
    const skill = this.cast?.label === names.ultimate ? 2 : this.cast?.label === names.tactical ? 1 : 0;
    const [duration, lean, twist, width, rise] = CAST_POSES[player.hero][skill];
    const progress = this.cast?.sourceHero === player.hero ? elapsed(this.cast, now, duration) : 1;
    const pose = progress < 1 ? Math.sin(Math.PI * Math.min(1, progress / .28) / 2) * (1 - progress) ** .58 : 0;
    const hitProgress = elapsed(this.damage, now, this.damage?.lethal ? 490 : 240);
    const healProgress = elapsed(this.heal, now, 760);
    const mode = controlStyle(this.control);
    const controlProgress = elapsed(this.control, now, mode === "bomb" ? 800 : mode === "scan" ? 520 : 420);
    const hitter = this.damage && hitProgress < 1 ? this.damage : this.control && controlProgress < 1 ? this.control : undefined;
    const hitAngle = hitter && Math.hypot(x - hitter.fromX, y - hitter.fromY) > 1
      ? Math.atan2(y - hitter.fromY, x - hitter.fromX) : angle + Math.PI;
    const shove = (1 - hitProgress) * (this.damage?.label === "追猎爆弹" ? 13 : 7)
      + (1 - controlProgress) * (mode === "pull" ? -9 : mode === "push" ? 10 : 0);
    const shieldFlash = 1 - elapsed(this.block, now, 250);
    const recoil = (1 - elapsed(this.fire, now, player.hero === "tank" ? 130 : 92)) ** 2 * (player.hero === "tank" ? 6 : 3);
    const fall = !player.alive ? hitProgress : 0;
    const forward = player.alive ? pose * lean - recoil - shieldFlash * 4 : 0;
    const walk = Math.hypot(this.walkX, this.walkY);
    const step = Math.sin(this.stride);
    const bob = Math.abs(step) * walk * 3;
    const lift = player.alive ? 9 + bob + pose * rise : -4 * fall;
    const facing = angle + Math.PI / 2;
    const ax = Math.cos(angle), ay = Math.sin(angle);
    for (let i = 0; i < this.boots.length; i++) {
      const side = i ? 1 : -1;
      const kick = 14 * step * side;
      this.boots[i].setPosition(-ay * side * 12 + this.walkX * kick,
        12 + ax * side * 12 + this.walkY * kick - Math.max(0, side * Math.cos(this.stride)) * walk * 6)
        .setRotation(facing + side * .13).setVisible(player.alive);
    }
    const torsoX = ax * forward + Math.cos(hitAngle) * shove + this.walkX * 3;
    const torsoY = ay * forward + Math.sin(hitAngle) * shove + this.walkY * 3 - lift;
    const turn = pose * twist + shove * .017 + fall * .62;
    this.body.setPosition(torsoX, torsoY).setRotation(facing + turn + step * walk * .09)
      .setDisplaySize(HERO_TEXTURE_SIZE * (1 + width * pose), HERO_TEXTURE_SIZE * (1 - .24 * fall));
    const reach = 8 + pose * (skill === 2 ? 14 : 10) - recoil;
    this.weapon.setPosition(torsoX + ax * reach, torsoY + ay * reach - pose * 4)
      .setRotation(facing + turn * .35);
    this.helmet.setPosition(torsoX * .74 + ax * 2, torsoY - 12 * (1 - fall) + ay * 2 - pose * 4)
      .setRotation(facing + turn * .38);
    const falling = !player.alive && this.damage?.label === "坠入裂谷";
    this.container.setScale(falling ? 1 - fall * .94 : 1)
      .setAlpha(player.alive ? 1 : player.downedUntil ? .74 : falling ? 1 - fall : .84 * (1 - fall));
    this.health.setVisible(player.alive);
    this.container.setRotation(falling ? fall * Math.PI : 0);
    this.shadow.setAlpha(.96 - Math.max(0, lift) * .03).setDisplaySize(84 + lift * 1.1, 65 + lift * .7);
    this.heading.setY(-lift).setRotation(facing).setVisible(player.alive);
    this.scan.setVisible(player.alive && player.revealedUntil > now);
    this.ultimate.setVisible(player.alive && player.ultimateUntil > now);
    if (this.ultimate.visible) this.ultimate.setRotation(now / 590);
    if (this.lastHp >= 0 && player.hp < this.lastHp) this.hitUntil = now + 155;
    const flash = Math.max(0, 1 - hitProgress, (this.hitUntil - now) / 155);
    const hitColor = this.damage?.label === "电子围栏" ? 0xf0a0ff : this.damage?.label === "追猎爆弹" ? 0xffcf8d : 0xff8b75;
    this.hitFlash.setPosition(this.body.x, this.body.y).setFillStyle(hitColor, .28).setStrokeStyle(2, hitColor, .8)
      .setVisible(flash > 0).setAlpha(flash);
    const heal = this.healFx.setVisible(player.alive && healProgress < 1);
    if (heal.visible) {
      const pulse = 1 - healProgress;
      heal.clear().setPosition(0, -1);
      heal.fillStyle(0x58ffc2, .1 + pulse * .08).fillCircle(0, 0, 29 + pulse * 13);
      heal.lineStyle(3 + pulse * 2, 0xd7fff0, .75 + pulse * .2).strokeCircle(0, 0, 31 + pulse * 10);
      heal.lineStyle(2, 0x5dffc4, .9).strokeCircle(0, 0, 42 + pulse * 8);
      heal.lineStyle(4, 0xeafff7, .95).lineBetween(-10, 0, 10, 0).lineBetween(0, -10, 0, 10);
    }
    const tagTime = elapsed(this.cast, now, skill === 2 ? 1350 : 900);
    this.castTag.setVisible(player.alive && this.cast?.sourceHero === player.hero && tagTime < 1);
    if (this.castTag.visible && this.cast) {
      const key = `cast-${this.relation}-${player.hero}-${skill}`;
      if (this.castTag.texture.key !== key) {
        const textures = this.castTag.scene.textures;
        if (!textures.exists(key)) textures.addCanvas(key, castBadge(player.hero, skill, this.relation));
        this.castTag.setTexture(key);
      }
      this.castTag.setAlpha(Math.min(1, (1 - tagTime) * 5));
    }
    if (progress < 1) this.drawCast(player.alive, progress, skill, angle, Number.parseInt(names.accent.slice(1), 16));
    else this.skillPulse.setVisible(false);
    this.drawReaction(player.alive, mode, controlProgress, hitAngle, player.slowUntil > now, now);
    const shield = this.shieldFx;
    shield.setVisible(player.alive && shieldFlash > 0);
    if (shield.visible) {
      shield.clear().lineStyle(3 + shieldFlash * 5, 0xfff2b6, shieldFlash)
        .beginPath().arc(0, 0, 49 + (1 - shieldFlash) * 12, angle - .86, angle + .86).strokePath();
    }
    if (this.lastHp !== player.hp || this.lastMaxHp !== player.maxHp || this.lastShield !== player.shield || this.lastGuard !== player.guard) {
      this.lastHp = player.hp;
      this.lastMaxHp = player.maxHp;
      this.lastShield = player.shield;
      this.lastGuard = player.guard;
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
      if (player.guard > 0) {
        const y = player.shield > 0 ? -56 : -51;
        this.health.fillStyle(0x081426, .95).fillRoundedRect(-27, y, 54, 6, 2);
        this.health.fillStyle(0x78afff).fillRect(-25, y + 2, 50 * Math.min(1, player.guard / 48), 3);
      }
      if (player.shield > 0) {
        this.health.fillStyle(0x081426, .95).fillRoundedRect(-27, -51, 54, 6, 2);
        this.health.fillStyle(0xbddaff).fillRect(-25, -49, 50 * Math.min(1, player.shield / 150), 3);
      }
    }
  }

  private drawCast(alive: boolean, t: number, skill: number, angle: number, color: number): void {
    const g = this.skillPulse.setVisible(alive && t < 1);
    if (!g.visible) return;
    g.clear().setPosition(this.body.x, this.body.y).setRotation(angle);
    const a = 1 - t, r = 27 + t * 20;
    const accent = skill === 2 ? 0xffe5a3 : color;
    if (this.hero === "assault" && skill === 0) {
      for (const y of [-13, 13]) g.lineStyle(3, color, a).lineBetween(-r - 13, y, r - 11, y);
    } else if (this.hero === "assault" && skill === 1) {
      g.lineStyle(3, color, a).strokeEllipse(0, 0, r * 2.1, r * 1.5);
      g.fillStyle(color, a).fillTriangle(-r, 0, -r + 9, -5, -r + 9, 5);
    } else if (this.hero === "tank") {
      g.lineStyle(5, accent, a).beginPath().moveTo(r - 13, -25).lineTo(r, -14).lineTo(r, 14).lineTo(r - 13, 25).strokePath();
      if (skill !== 0) g.lineStyle(2, 0xffefce, a).lineBetween(r - 13, -15, r - 13, 15);
    } else if (this.hero === "disruptor") {
      if (skill === 0) g.lineStyle(3, color, a).strokeRect(14, -r / 2, 16, r);
      if (skill === 1) g.lineStyle(3, color, a).beginPath().arc(0, 0, r, -.8, .8).strokePath();
      if (skill === 2) g.lineStyle(3, accent, a).strokeTriangle(r, 0, -r / 2, -r * .84, -r / 2, r * .84);
    } else if (this.hero === "anchor" && skill === 0) {
      for (let i = 0; i < 3; i++) g.lineStyle(2, color, a).strokeEllipse(25 + i * 7, 0, 8, 5);
    } else if (this.hero === "medic") {
      g.lineStyle(2, color, a).strokeCircle(0, 0, r);
      for (const x of [-r, r]) g.lineStyle(3, color, a).lineBetween(x - 5, 0, x + 5, 0).lineBetween(x, -5, x, 5);
    } else if (this.hero === "escort") {
      g.lineStyle(3, color, a).beginPath().moveTo(-r, 0).lineTo(0, -r * .8).lineTo(r, 0).lineTo(0, r * .8).closePath().strokePath();
    } else if (this.hero === "jammer") {
      for (const side of [-1, 1]) g.lineStyle(3, color, a).lineBetween(r * .58, side * 14, r, side * 5);
    } else if (this.hero === "siege") {
      for (const y of [-12, 12]) g.lineStyle(3, color, a).lineBetween(-r, y, -31, y * .65);
    } else {
      g.lineStyle(3, accent, a).beginPath().arc(0, 0, r, skill === 2 ? -1.7 : -.8, skill === 2 ? 1.7 : .8).strokePath();
      g.fillStyle(accent, a).fillCircle(r * .72, 0, 3 + a * 3);
    }
  }

  private drawReaction(alive: boolean, mode: ReturnType<typeof controlStyle>, t: number, angle: number, slowed: boolean, now: number): void {
    const g = this.reactionFx.setVisible(alive && (t < 1 || slowed));
    if (!g.visible) return;
    g.clear().setRotation(0);
    if (t >= 1 || mode === "slow") {
      g.lineStyle(2, 0xca95ff, .52).strokeEllipse(0, 15, 57, 19);
      g.lineStyle(2, 0xf0cfff, .8).lineBetween(-22, 19, -17, 25).lineBetween(22, 19, 17, 25);
    } else if (mode === "inhibit") {
      g.lineStyle(3, 0xff69ca, 1 - t).strokeCircle(0, 0, 40 - t * 14).lineBetween(-21, 21, 21, -21);
    } else if (mode === "bomb") {
      const pulse = .45 + .5 * Math.abs(Math.sin(now / (70 - t * 37)));
      g.lineStyle(3, 0xffcc6e, pulse).strokeCircle(0, 0, 27 + 9 * t);
      g.fillStyle(0xffb34d, pulse).fillTriangle(0, -44, -6, -34, 6, -34);
    } else if (mode === "scan") {
      const y = -23 + 46 * t;
      g.lineStyle(3, 0xedd1ff, 1 - t).lineBetween(-29, y, 29, y);
      g.lineStyle(1, 0xde99ff, 1 - t).strokeRect(-25, -25, 50, 50);
    } else if (mode === "pull") {
      g.setRotation(angle + Math.PI);
      for (const y of [-10, 10]) {
        for (let i = 0; i < 3; i++) g.lineStyle(2, 0xffb582, 1 - t).strokeEllipse(18 + i * 7, y, 9, 5);
      }
    } else {
      g.setRotation(angle);
      for (let i = 0; i < 2; i++) {
        const r = 20 + t * 13 + i * 7;
        g.lineStyle(3, 0xffd897, 1 - t).beginPath().moveTo(r - 8, -12).lineTo(r, 0).lineTo(r - 8, 12).strokePath();
      }
    }
  }

  // Use the interpolated centres of visible players only. Health takes priority over names.
  placeVitals(players: HeroVisual[], worldHeight: number, placed: Phaser.GameObjects.Image[]): void {
    const { x, y } = this.container;
    let above = y < 69;
    let below = y > worldHeight - 52;
    let nameFits = y < worldHeight - 69;
    for (const other of players) {
      if (other === this || other.container.alpha < 1) continue;
      const dx = Math.abs(other.container.x - x);
      const dy = other.container.y - y;
      if (dx < 56 && Math.abs(dy + 59) < 35) above = true;
      if (dx < 56 && Math.abs(dy - 43) < 35) below = true;
      if (dx < this.label.width / 2 + 28 && dy > 0 && dy < 116) nameFits = false;
    }
    const flip = above && !below;
    this.health.y = flip ? 88 : -16;
    this.label.setY(flip ? 52 : 40).setVisible(!this.castTag.visible && nameFits && !below);
    this.castLink.setVisible(false);
    if (!this.castTag.visible) return;
    const tag = this.castTag;
    const half = tag.displayWidth / 2;
    const view = tag.scene.cameras.main.worldView;
    if (!view.contains(x, y)) { tag.setVisible(false); return; }
    const left = view.left + half + 4, right = view.right - half - 4;
    const first = flip ? 77 : 61;
    const side = half + 47;
    // Prefer a stable nearby label. Reserve lateral space when several heroes cast together.
    const slots = [[0, first], [0, -97], [-side, 0], [side, 0], [0, first + 42], [0, -139],
      [-side, first], [side, first], [-side, -97], [side, -97]];
    let bestX = x, bestY = y + first, bestCost = Infinity;
    const previous = this.lastTagSlot;
    for (const [i, [dx, dy]] of slots.entries()) {
      const tx = Phaser.Math.Clamp(x + dx, left, right);
      const row = y + dy;
      if (dx && Math.abs(tx - x) < side - 3) continue;
      let cost = i * .25 + (previous === i ? 0 : .4);
      if (row < view.top + 20 || row > view.bottom - 20) cost += 100;
      if (Math.abs(tx - view.centerX) < view.width * .16 + half &&
          (row > view.bottom - view.height * .17 || row < view.top + view.height * .14)) cost += 6;
      for (const other of players) {
        if (other === this || other.container.alpha < 1) continue;
        if (Math.abs(other.container.x - tx) < half + 31 && Math.abs(other.container.y - 17 - row) < 66) cost += 12;
      }
      for (const other of placed) {
        if (Math.abs(other.x - tx) < half + other.displayWidth / 2 + 4 && Math.abs(other.y - row) < 41) cost += 35;
      }
      if (cost < bestCost) {
        bestX = tx; bestY = row; bestCost = cost; this.lastTagSlot = i;
      }
      if (!cost) break;
    }
    if (this.lastTagSlot >= 2 || Math.abs(bestX - x) > 30) {
      const angle = Math.atan2(bestY - y, bestX - x);
      const sx = x + Math.cos(angle) * 36, sy = y + Math.sin(angle) * 36;
      const color = this.relation === "敌" ? 0xff8376 : 0x92eeff;
      this.castLink.clear().setVisible(true).setAlpha(tag.alpha)
        .lineStyle(4, 0x081426, .75).lineBetween(sx, sy, bestX, bestY)
        .lineStyle(1.5, color).lineBetween(sx, sy, bestX, bestY).fillStyle(color).fillCircle(sx, sy, 3);
    }
    placed.push(tag.setPosition(bestX, bestY));
  }

  destroy(): void {
    this.castLink.destroy();
    this.castTag.destroy();
    this.container.destroy();
  }
}

function heroLabel(player: PlayerSnapshot): string {
  const title = HERO_PRESENTATION[player.hero].title;
  return player.name.endsWith(title) ? player.name : `${player.name} · ${title}`;
}
