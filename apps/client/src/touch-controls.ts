import type { BattleSnapshot, PlayerInput } from "@ai-game/shared";
import { DECK_SCALE_Y, deckAngle } from "./projection";

const coarsePointer = window.matchMedia("(pointer: coarse)");
let touchEnabled = coarsePointer.matches;
let touchOnHybridDevice = false;
export const touchLayout = () => touchEnabled;
document.documentElement.classList.toggle("touch-layout", touchEnabled);

function syncTouchLayout() {
  const enabled = coarsePointer.matches || touchOnHybridDevice;
  if (touchEnabled === enabled) return;
  touchEnabled = enabled;
  document.documentElement.classList.toggle("touch-layout", enabled);
  document.dispatchEvent(new Event("touchlayout"));
}

coarsePointer.addEventListener("change", syncTouchLayout);

// A convertible laptop can report a mouse as its primary pointing device.
document.addEventListener("pointerdown", event => {
  if (event.pointerType !== "touch") return;
  if (!touchEnabled) {
    touchOnHybridDevice = true;
    syncTouchLayout();
  }
  // Ignore compatibility mouse events when fingers land outside the controls.
  if (event.target instanceof HTMLCanvasElement) event.preventDefault();
}, true);

type Action = "E" | "Shift" | "Q";
type Aim = { angle: number; distance: number };
type Stick = {
  pointer: number;
  element: HTMLElement;
  centerX: number;
  centerY: number;
  radius: number;
  x: number;
  y: number;
};
type Cast = {
  pointer: number;
  element: HTMLElement;
  key: Action;
  startX: number;
  startY: number;
  moved: boolean;
  cancelled: boolean;
  aim?: Aim;
};

export class TouchControls {
  private readonly root = document.querySelector<HTMLElement>("#touch-controls")!;
  private readonly hint = document.querySelector<HTMLElement>("#cast-hint")!;
  private readonly events = new AbortController();
  private move?: Stick;
  private fire?: Stick;
  private aim?: Aim;
  private cast?: Cast;
  private pending?: { key: Action; aim?: Aim };
  private shot = false;
  private enabled = false;
  private round = -1;
  private canDash = false;

  constructor() {
    const hud = document.querySelector<HTMLElement>("#hud")!;
    const options = { signal: this.events.signal };
    hud.addEventListener("pointerdown", this.press, options);
    hud.addEventListener("pointermove", this.drag, options);
    hud.addEventListener("pointerup", this.release, options);
    hud.addEventListener("pointercancel", this.release, options);
    hud.addEventListener("lostpointercapture", this.release, options);
    hud.addEventListener("contextmenu", event => {
      if ((event.target as Element).closest(".stick, .skill-slot")) event.preventDefault();
    }, options);
    window.addEventListener("resize", this.reset, options);
    window.addEventListener("pagehide", this.reset, options);
    document.addEventListener("visibilitychange", this.reset, options);
  }

  sync(snapshot: BattleSnapshot, playerId: string) {
    const player = snapshot.players.find(p => p.id === playerId);
    const visible = touchEnabled && !!player?.alive && snapshot.phase === "round";
    if (this.root.hidden === visible) this.root.hidden = !visible;
    const changed = this.round > 0 && this.round !== snapshot.round;
    if (this.enabled && (!visible || changed)) this.reset();
    if (player && visible && (!this.enabled || changed)) {
      this.aim = { angle: player.team === 0 ? 0 : Math.PI, distance: 240 };
      this.canDash = player.hero === "assault";
    }
    this.round = snapshot.round;
    this.enabled = visible;
  }

  private press = (event: PointerEvent) => {
    if (!touchLayout() || event.button !== 0) return;
    const control = (event.target as Element).closest<HTMLElement>(".stick, .skill-slot");
    if (!control) return;
    event.preventDefault();
    if (!this.enabled) return;
    if (control.classList.contains("stick")) {
      const moving = control.id === "move-stick";
      if (moving ? this.move : this.fire) return;
      const rect = control.getBoundingClientRect();
      const stick = {
        pointer: event.pointerId, element: control, x: 0, y: 0,
        centerX: rect.left + rect.width / 2, centerY: rect.top + rect.height / 2,
        radius: rect.width * .31
      };
      if (moving) this.move = stick;
      else {
        this.fire = stick;
        this.shot = true;
      }
      this.setStick(stick, event);
    } else {
      if (this.cast || this.pending || !control.matches(".ready, .active")) return;
      this.cast = {
        pointer: event.pointerId, element: control, key: control.dataset.key as Action,
        startX: event.clientX, startY: event.clientY, moved: false, cancelled: false
      };
      this.hint.textContent = "拖动瞄准 · 松开释放";
      this.hint.hidden = false;
    }
    control.classList.add("pressed");
    control.setPointerCapture(event.pointerId);
  };

  private setStick(stick: Stick, event: PointerEvent) {
    const x = event.clientX - stick.centerX, y = event.clientY - stick.centerY;
    const length = Math.hypot(x, y);
    const scale = Math.max(length, stick.radius);
    const neutral = length < stick.radius * .21;
    stick.x = neutral ? 0 : x / scale;
    stick.y = neutral ? 0 : y / scale;
    stick.element.style.setProperty("--dx", stick.x * stick.radius + "px");
    stick.element.style.setProperty("--dy", stick.y * stick.radius + "px");
    if (stick === this.fire && !neutral) {
      this.aim = { angle: deckAngle(x, y), distance: Math.max(60, 465 * length / scale) };
    }
  }

  private drag = (event: PointerEvent) => {
    if (this.move?.pointer === event.pointerId) this.setStick(this.move, event);
    if (this.fire?.pointer === event.pointerId) this.setStick(this.fire, event);
    const cast = this.cast;
    if (!cast || cast.pointer !== event.pointerId) return;
    const x = event.clientX - cast.startX, y = event.clientY - cast.startY;
    const length = Math.hypot(x, y);
    if (length >= 10) cast.moved = true;
    if (!cast.moved) return;
    cast.cancelled = length < 9;
    cast.aim = cast.cancelled ? undefined : {
      angle: deckAngle(x, y), distance: Math.min(465, length * 8)
    };
    cast.element.classList.toggle("cancelled", cast.cancelled);
    this.hint.textContent = cast.cancelled ? "松开取消" : "松开释放 · 拉回取消";
  };

  private release = (event: PointerEvent) => {
    const normal = event.type === "pointerup";
    if (this.move?.pointer === event.pointerId) {
      this.stopStick(this.move);
      this.move = undefined;
    }
    if (this.fire?.pointer === event.pointerId) {
      this.stopStick(this.fire);
      this.fire = undefined;
      if (!normal) this.shot = false;
    }
    const cast = this.cast;
    if (cast?.pointer !== event.pointerId) return;
    if (normal) this.drag(event);
    if (normal && !cast.cancelled) {
      this.pending = { key: cast.key, aim: cast.aim };
      if (cast.aim && !this.fire) this.aim = cast.aim;
    }
    this.stopCast();
  };

  private stopCast() {
    this.cast?.element.classList.remove("pressed", "cancelled");
    this.cast = undefined;
    this.hint.hidden = true;
  }

  private stopStick(stick: Stick) {
    stick.element.classList.remove("pressed");
    stick.element.style.removeProperty("--dx");
    stick.element.style.removeProperty("--dy");
  }

  // Keep taps until the next 30 Hz input packet, including very short presses.
  apply(input: PlayerInput) {
    if (!this.enabled) return;
    if (this.move) {
      input.moveX = this.move.x * DECK_SCALE_Y;
      input.moveY = this.move.y;
    }
    const directed = this.pending ?? this.cast;
    const aim = directed?.aim ?? this.aim;
    if (aim) {
      input.aimAngle = aim.angle;
      input.aimDistance = aim.distance;
    }
    // A tap dashes along movement. A deliberate drag chooses its own direction.
    if (this.canDash && directed?.key === "E" && directed.aim && this.pending) {
      input.moveX = Math.cos(directed.aim.angle);
      input.moveY = Math.sin(directed.aim.angle);
    }
    input.firePressed ||= !!this.fire || this.shot;
    input.abilityPressed ||= this.pending?.key === "E";
    input.tacticalPressed ||= this.pending?.key === "Shift";
    input.ultimatePressed ||= this.pending?.key === "Q";
  }

  get targeting() {
    return this.cast?.cancelled ? undefined : this.cast?.key;
  }

  get shooting() { return !!this.fire; }
  get aimingDash() { return this.canDash && this.cast?.key === "E" && !!this.cast.aim; }
  useMouse() { this.aim = undefined; }

  consume() {
    this.shot = false;
    this.pending = undefined;
  }

  reset = () => {
    if (this.move) this.stopStick(this.move);
    if (this.fire) this.stopStick(this.fire);
    this.move = this.fire = undefined;
    this.stopCast();
    this.consume();
  };

  destroy() {
    this.reset();
    this.root.hidden = true;
    this.events.abort();
  }
}
