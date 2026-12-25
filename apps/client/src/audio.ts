import { SKILL_NAMES, WEAPON_NAMES, type CombatFeedback, type HeroId, type MatchPhase } from "@ai-game/shared";

// Trimmed and levelled MP3 excerpts from Kenney's CC0 sound effects.
// https://opengameart.org/content/sci-fi-sounds
// https://opengameart.org/content/63-digital-sound-effects-lasers-phasers-space-etc
const clips = [
  "station", "confirm", "pulse", "scatter", "bolt", "needle", "rail", "hit", "impact", "down",
  "shield", "blast", "beacon", "heal", "dash", "scan", "deploy", "ultimate", "disrupt"
] as const;
type Clip = typeof clips[number];
type Voice = { audio: HTMLAudioElement; priority: number; started: number };
const heroSounds: Record<HeroId, [Clip, Clip, Clip, Clip]> = {
  assault: ["pulse", "dash", "beacon", "blast"],
  tank: ["scatter", "shield", "impact", "deploy"],
  disruptor: ["bolt", "deploy", "scan", "disrupt"],
  anchor: ["rail", "deploy", "blast", "disrupt"],
  medic: ["needle", "beacon", "scan", "ultimate"],
  escort: ["pulse", "shield", "deploy", "ultimate"],
  jammer: ["bolt", "scan", "shield", "disrupt"],
  siege: ["rail", "blast", "dash", "ultimate"]
};

const preference = "greybox-arena:muted";
const buttons = document.querySelectorAll<HTMLButtonElement>(".sound-toggle");

class AudioDirector {
  private muted = false;
  private blocked = false;
  private active = false;
  private phase?: MatchPhase;
  private readonly bank = new Map<Clip, Voice[]>();
  private readonly playing = new Set<Voice>();

  constructor() {
    try { this.muted = localStorage.getItem(preference) === "1"; } catch { /* Sandboxed frame. */ }
    this.updateButtons();
    buttons.forEach(button => button.addEventListener("click", () => {
      this.toggle();
      button.blur();
    }));
    document.addEventListener("keydown", event => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey ||
        (event.target instanceof HTMLElement && event.target.closest("input, textarea, select, [contenteditable]"))) return;
      if (event.code === "KeyM") this.toggle();
      else if (this.blocked) this.retry();
    });
    // Start real playback inside the click, before any asynchronous room join.
    document.addEventListener("click", event => {
      const button = event.target instanceof Element && event.target.closest("button");
      if (!button || button.matches(".sound-toggle, .skill-slot")) return;
      if (this.blocked) this.retry();
      else this.play("confirm", .48, 2);
    }, true);
    document.addEventListener("pointerup", event => {
      if (this.blocked && event.target instanceof HTMLCanvasElement) this.retry();
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) this.silence();
      else this.ambience();
    });
  }

  private updateButtons() {
    const label = this.blocked ? "点击恢复音效" : this.muted ? "开启音效" : "关闭音效";
    buttons.forEach(button => {
      button.title = label + " (M)";
      button.setAttribute("aria-label", label);
      button.setAttribute("aria-pressed", String(!this.muted && !this.blocked));
      button.classList.toggle("blocked", this.blocked);
      const text = button.querySelector("span");
      if (text) text.textContent = this.blocked ? "恢复音效" : this.muted ? "音效关" : "音效开";
    });
  }

  private toggle() {
    this.muted = !this.muted && !this.blocked;
    try { localStorage.setItem(preference, this.muted ? "1" : "0"); } catch { /* In-memory setting. */ }
    if (this.muted) {
      this.silence();
      this.updateButtons();
    } else this.retry();
  }

  private retry() {
    this.blocked = false;
    this.updateButtons();
    if (this.active) this.prepare();
    this.play("confirm", .7, 2);
    this.ambience();
  }

  private voices(clip: Clip) {
    let pool = this.bank.get(clip);
    if (!pool) {
      // iuiu injects a base URL for the versioned CDN bundle.
      const url = new URL("audio/" + clip + ".mp3", document.baseURI).href;
      const overlap = ["pulse", "needle", "bolt", "rail", "hit", "heal"].includes(clip);
      pool = Array.from({ length: overlap ? 2 : 1 }, () => {
        const audio = new Audio(url);
        audio.preload = "auto";
        audio.loop = clip === "station";
        return { audio, started: -Infinity, priority: 0 };
      });
      this.bank.set(clip, pool);
    }
    return pool;
  }

  private prepare() {
    // Some browsers grant playback per element. Activate the fixed set during
    // the user's gesture, including the voices needed later for rapid fire.
    for (const clip of clips) {
      for (const { audio } of this.voices(clip)) {
        if (!audio.paused || clip === "station") continue;
        void audio.play().catch(() => { /* Real playback reports failures. */ });
        audio.pause();
      }
    }
  }

  private play(clip: Clip, volume: number, priority: number) {
    if (this.muted || this.blocked || document.hidden) return;
    const pool = this.voices(clip);
    const now = performance.now();
    // Coalesce pellet hits and simultaneous remote shots, keeping local feedback audible.
    if (pool.some(v => v.priority >= priority && now - v.started < (priority === 1 ? 105 : 50))) return;
    let voice = pool.find(v => v.audio.paused || v.audio.ended);
    if (!voice) {
      voice = pool.find(v => v.priority <= priority);
      if (!voice) return;
    }
    if (this.playing.size >= 10 && !this.playing.has(voice)) {
      const replace = Array.from(this.playing).find(v => v.priority < priority);
      if (!replace) return;
      replace.audio.pause();
      this.playing.delete(replace);
    }
    const current = voice;
    const { audio } = current;
    current.started = now;
    current.priority = priority;
    this.playing.add(current);
    audio.onended = () => this.playing.delete(current);
    audio.volume = volume;
    if (audio.currentTime) audio.currentTime = 0;
    void audio.play().catch((error: DOMException) => {
      if (current.started !== now) return;
      this.playing.delete(current);
      if (error.name === "AbortError" || this.muted) return;
      if (error.name === "NotAllowedError") {
        this.blocked = true;
        this.updateButtons();
      } else console.warn("音效文件播放失败", clip, error);
    });
  }

  private ambience() {
    if (!this.muted && this.active && this.phase !== "matchEnd" && this.voices("station")[0].audio.paused) {
      this.play("station", .42, 4);
    }
  }

  private silence() {
    for (const voice of this.playing) {
      voice.audio.pause();
      voice.started = -Infinity;
    }
    this.playing.clear();
  }

  start() {
    this.active = true;
    if (!this.muted) this.prepare();
    this.ambience();
  }

  stop() {
    this.active = false;
    this.phase = undefined;
    this.silence();
  }

  setPhase(phase: MatchPhase) {
    if (!this.active || this.phase === phase) return;
    this.phase = phase;
    if (phase === "matchEnd") this.silence();
    if (phase === "round") this.play("beacon", .55, 3);
    if (phase === "roundEnd" || phase === "matchEnd") this.play("down", .5, 3);
  }

  ultimateReady() {
    if (this.active && this.phase === "round") this.play("confirm", .55, 3);
  }

  playCombat(event: CombatFeedback, viewerId: string) {
    if (!this.active || this.phase !== "round") return;
    const mine = event.sourceId === viewerId;
    const received = event.targetId === viewerId;
    const local = mine || received;
    if (event.lethal) this.play("down", local ? .75 : .24, local ? 3 : 1);
    else if (event.kind === "heal" && local) this.play("heal", .55, 2);
    else if (event.kind === "damage" && received) this.play("impact", .86, 3);
    else if (event.kind === "damage" && mine) this.play("hit", .58, 2);
    else if (event.kind === "block" && local) this.play("shield", .45, 2);
    else if (event.kind === "control" && received) this.play("scan", .65, 3);
    else if (event.kind === "destroy") this.play("blast", local ? .54 : .18, local ? 2 : 1);
    else if (event.kind === "cast") {
      const weapon = event.label === WEAPON_NAMES[event.sourceHero];
      const index = weapon ? 0 : SKILL_NAMES[event.sourceHero].indexOf(event.label) + 1;
      if (!weapon && !index) return;
      if (index === 3) {
        this.play(heroSounds[event.sourceHero][index], mine ? .84 : .58, 4);
        return;
      }
      this.play(heroSounds[event.sourceHero][index], mine ? (weapon ? .48 : .68) : (weapon ? .13 : .22), mine ? (weapon ? 2 : 3) : 1);
    }
  }
}

export const gameAudio = new AudioDirector();
