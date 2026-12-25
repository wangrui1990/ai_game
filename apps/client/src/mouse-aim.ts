import type Phaser from "phaser";
import { SKILL_NAMES, canUseUltimate, type BattleSnapshot, type PlayerInput, type PlayerSnapshot, type Vec2 } from "@ai-game/shared";
import { drawAim, type SkillKey } from "./skill-art";

const bindings: Partial<Record<string, SkillKey>> = {
  KeyE: "E", ShiftLeft: "Shift", ShiftRight: "Shift", KeyQ: "Q"
};

export function skillAvailability(own: PlayerSnapshot, snapshot: BattleSnapshot, now: number) {
  const shielding = own.hero === "tank" && own.shield > 0 && own.shieldUntil > now;
  const beacon = own.hero === "assault" && snapshot.objects.some(o =>
    o.kind === "beacon" && o.ownerId === own.id && o.hp > 0 && o.expiresAt > now);
  return {
    shielding, beacon,
    E: own.hero === "assault" ? own.abilityCharges > 0 : own.abilityCooldownUntil <= now || shielding,
    Shift: own.tacticalCooldownUntil <= now || beacon,
    Q: canUseUltimate(own)
  };
}

// Keep the cursor in CSS pixels and project the aim into the same camera as the player.
export class MouseAim {
  private readonly cursor = document.querySelector<HTMLElement>("#aim-reticle")!;
  private readonly caption = this.cursor.querySelector("span")!;
  private readonly events = new AbortController();
  private readonly guide: Phaser.GameObjects.Graphics;
  private readonly canvas: HTMLCanvasElement;
  private pointer?: Vec2;
  private held?: SkillKey;
  private instruction = "";
  private released?: Pick<PlayerInput, "aimAngle" | "aimDistance">;
  private fadeUntil = 0;
  private noticeUntil = 0;

  constructor(private readonly scene: Phaser.Scene, onMouse: () => void) {
    this.guide = scene.add.graphics().setDepth(18);
    this.canvas = scene.game.canvas;
    const options = { signal: this.events.signal };
    const track = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      onMouse();
      this.pointer = { x: event.clientX, y: event.clientY };
      this.cursor.style.transform = `translate3d(${event.clientX}px,${event.clientY}px,0)`;
      this.cursor.classList.toggle("up", event.clientY > innerHeight - 90);
      const offset = Math.max(85 - event.clientX, Math.min(0, innerWidth - 85 - event.clientX));
      this.caption.style.marginLeft = offset + "px";
    };
    this.canvas.addEventListener("pointermove", track, options);
    this.canvas.addEventListener("pointerenter", track, options);
    this.canvas.addEventListener("pointerdown", event => {
      track(event);
      if (event.button === 2) this.cancel();
    }, options);
    this.canvas.addEventListener("pointerleave", () => this.reset(), options);
    document.addEventListener("pointerdown", event => {
      if (event.pointerType === "touch") this.reset();
    }, options);
  }

  private setVisible(visible: boolean) {
    if (this.cursor.hidden !== visible) return;
    this.cursor.hidden = !visible;
    this.canvas.classList.toggle("aiming", visible);
  }

  private cancel() {
    this.held = undefined;
    this.fadeUntil = this.noticeUntil = 0;
    delete this.cursor.dataset.key;
    this.cursor.classList.remove("warning");
    this.caption.textContent = "";
    this.guide.clear();
  }

  reset() {
    if (!this.pointer && !this.held && !this.fadeUntil && !this.noticeUntil) return;
    this.pointer = undefined;
    this.setVisible(false);
    this.cancel();
  }

  destroy() {
    this.reset();
    this.events.abort();
  }

  press(code: string, own: PlayerSnapshot, snapshot: BattleSnapshot) {
    if (code === "Escape") return this.cancel();
    const key = bindings[code];
    if (!key || !own.alive) return;
    this.cancel();
    const availability = skillAvailability(own, snapshot, snapshot.serverTime);
    if (!availability[key]) {
      this.caption.textContent = key === "Q" ? `能量不足 · ${own.ultimateEnergy}%` : "技能冷却中";
      this.noticeUntil = performance.now() + 650;
      return;
    }
    this.held = key;
    this.cursor.dataset.key = key;
    const name = SKILL_NAMES[own.hero][key === "E" ? 0 : key === "Shift" ? 1 : 2];
    this.instruction = name + " · 松开释放";
    this.caption.textContent = this.instruction;
  }

  release(code: string, own: PlayerSnapshot, snapshot: BattleSnapshot, position: Vec2, input: PlayerInput) {
    const key = this.held;
    if (!key || key !== bindings[code]) return;
    this.cancel();
    if (!own.alive || !skillAvailability(own, snapshot, snapshot.serverTime)[key]) return;
    // Preserve the aim at key-up until the next 30 Hz packet, even on a quick tap.
    this.released = this.direction(position) ?? { aimAngle: input.aimAngle, aimDistance: input.aimDistance };
    this.guide.setAlpha(1);
    drawAim(this.guide, position.x, position.y, own.hero, { ...input, ...this.released }, key, snapshot, own.id, false);
    this.fadeUntil = performance.now() + 340;
    return key;
  }

  private direction(position: Vec2) {
    if (!this.pointer) return;
    const { scale, cameras } = this.scene;
    const world = cameras.main.getWorldPoint(scale.transformX(this.pointer.x), scale.transformY(this.pointer.y));
    const dx = world.x - position.x, dy = world.y - position.y;
    return { aimAngle: Math.atan2(dy, dx), aimDistance: Math.hypot(dx, dy) };
  }

  apply(input: PlayerInput, position: Vec2) {
    const aim = this.released ?? this.direction(position);
    if (aim) Object.assign(input, aim);
  }

  consume() { this.released = undefined; }

  draw(own: PlayerSnapshot, snapshot: BattleSnapshot, position: Vec2, input: PlayerInput) {
    this.setVisible(!!this.pointer);
    const now = performance.now();
    if (this.noticeUntil && now >= this.noticeUntil) {
      this.caption.textContent = "";
      this.noticeUntil = 0;
    }
    if (now < this.fadeUntil) {
      this.guide.setAlpha(Math.min(1, (this.fadeUntil - now) / 230));
      return;
    }
    this.fadeUntil = 0;
    this.guide.clear().setAlpha(1);
    if (this.pointer || this.held) {
      const warning = drawAim(this.guide, position.x, position.y, own.hero, input, this.held, snapshot, own.id, false);
      if (this.held) {
        const text = warning ?? this.instruction;
        if (this.caption.textContent !== text) this.caption.textContent = text;
        this.cursor.classList.toggle("warning", !!warning);
      }
    }
  }
}
