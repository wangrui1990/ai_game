import { drawTacticalMap } from "./tactical-map";
import { ControlView, controlScore, controlClock } from "./control-view";
import Phaser from "phaser";
import { Client, type Room } from "@colyseus/sdk";
import { HERO_PRESENTATION, HeroVisual, installArenaArt } from "./art";
import { preloadArena } from "./arena-art";
import { DECK_SCALE_Y } from "./projection";
import { HERO_UI, heroPortraitUrl, skillIcon } from "./ui-art";
import { drawDevices, drawPlayerEffects, drawProjectile, Tracers } from "./combat-art";
import { drawAbility, drawAim } from "./skill-art";
import { MouseAim, skillAvailability } from "./mouse-aim";
import { CombatFeedbackView } from "./combat-feedback";
import { gameAudio } from "./audio";
import { restoreSettings, saveSettings, resetScoreMatch, scoreMatch } from "./iuiu";
import { joinArena, type ArenaRoom } from "./iuiu-room";
import { nickname, onlineNickname } from "./profile";
import { TouchControls, touchLayout } from "./touch-controls";
import { enterMobileFullscreen, mobilePortrait } from "./mobile-display";
import { bindResultActions, showMatchResult } from "./match-result";
import { resetRoundOutcome, updateRoundOutcome } from "./round-outcome";
import {
  BattleSimulation,
  BOT_FILL_WAIT_MS,
  ARENAS,
  MODES,
  type MatchMode,
  type MapRect,
  DEFAULT_HERO,
  DEFAULT_MATCH_MODE,
  HEROES,
  activeBarrier,
  PROTOCOL_VERSION,
  ULTIMATE_ENERGY,
  isPickingHeroes,
  maxHealth,
  movementSpeed,
  skillCooldownMs,
  resolvePlayerPosition,
  type BotDifficulty,
  type BattleSnapshot,
  type HeroId,
  type PlayerInput
} from "@ai-game/shared";
import "./style.css";
import "./touch.css";
import { showSkillGuide } from "./skill-guide";
import { bindRoundChoices, tickRoundClock, updateRoundBreak } from "./round-break";

const lobby = document.querySelector<HTMLElement>("#lobby")!;
const hud = document.querySelector<HTMLElement>("#hud")!;
const status = document.querySelector<HTMLElement>("#connection-status")!;
const scoreCard = document.querySelector<HTMLElement>("#scoreboard")!;
const roundCard = document.querySelector<HTMLElement>("#round-status")!;
const playerCard = document.querySelector<HTMLElement>("#player-status")!;
const skillBar = document.querySelector<HTMLElement>("#skill-bar")!;
const log = document.querySelector<HTMLElement>("#event-log")!;
const roomStatus = document.querySelector<HTMLElement>("#room-status")!;
const roomRoster = document.querySelector<HTMLElement>("#room-roster")!;
const matchWait = document.querySelector<HTMLElement>("#match-wait")!;
const offerFill = document.querySelector<HTMLButtonElement>("#offer-fill")!;
const fillDialog = document.querySelector<HTMLDialogElement>("#fill-dialog")!;
const fillDescription = document.querySelector<HTMLElement>("#fill-description")!;
const confirmFill = document.querySelector<HTMLButtonElement>("#confirm-fill")!;
const controlsHint = document.querySelector<HTMLElement>("#controls-hint")!;
const heroButtons = Array.from(document.querySelectorAll<HTMLButtonElement>(".hero-option"));
const onlineButton = document.querySelector<HTMLButtonElement>("#play-online")!;
const localButton = document.querySelector<HTMLButtonElement>("#play-local")!;
const practiceDialog = document.querySelector<HTMLDialogElement>("#practice-dialog")!;
const difficultyButtons = Array.from(practiceDialog.querySelectorAll<HTMLButtonElement>(".difficulty-option"));
const DIFFICULTY_NAMES: Record<BotDifficulty, string> = { easy: "简单", normal: "标准", hard: "困难" };
const VIEW_WIDTH = 1600;
const VIEW_HEIGHT = 900;

// Chromium device emulation can give a sandboxed frame only 1/DPR of the
// available width. The game cannot resize its host from inside that frame.
if (window.iuiu && window.self !== window.top) {
  const hint = document.querySelector<HTMLElement>("#preview-size-hint")!;
  const updatePreviewHint = () => {
    const { innerWidth, innerHeight, devicePixelRatio, screen } = window;
    const undersized = Math.min(innerWidth, innerHeight) < 240 && devicePixelRatio > 1 &&
      Math.abs(innerWidth - screen.width / devicePixelRatio) <= 1;
    hint.hidden = !undersized;
  };
  updatePreviewHint();
  window.addEventListener("resize", updatePreviewHint);
}

let matchMode: MatchMode = DEFAULT_MATCH_MODE;
const modeButtons = document.querySelectorAll<HTMLButtonElement>(".mode-switch button");
modeButtons.forEach(button => button.addEventListener("click", () => {
  matchMode = button.dataset.mode === "2v2" ? "2v2" : "5v5";
  const arena = ARENAS[MODES[matchMode].map];
  modeButtons.forEach(el => el.setAttribute("aria-pressed", String(el === button)));
  document.querySelector("#play-title")!.textContent = arena.name;
  document.querySelector(".intro")!.textContent = matchMode === "5v5" ?
    "占领三处据点积累积分，阵亡后随队复活。" : "与队友并肩作战，率先拿下五个回合。";
  document.querySelector(".play-heading .section-kicker")!.textContent = matchMode === "5v5" ? "RIFT JUNCTION" : "ORBITAL ARENA";
  document.querySelector(".lobby-label")!.textContent = arena.name + " · " + matchMode + " 英雄对决";
  document.querySelector("#play-local small")!.textContent = "与 " + (MODES[matchMode].players - 1) + " 名 AI 对战";
  status.textContent = lobbyStatus;
  document.querySelector("#hero-health")!.textContent = String(maxHealth(matchMode, browsedHero));
  showSkillGuide(browsedHero, matchMode);
}));
let localBotDifficulty: BotDifficulty = "easy";
let browsedHero: HeroId = DEFAULT_HERO;

function browseHero(hero: HeroId): void {
  browsedHero = hero;
  const presentation = HERO_PRESENTATION[hero];
  const stats = HEROES[hero];
  document.querySelector("#hero-health")!.textContent = String(maxHealth(matchMode, hero));
  document.querySelector("#hero-weapon")!.textContent = presentation.weapon;
  document.querySelector("#hero-rate")!.textContent = `${Number((1000 / stats.fireCooldownMs).toFixed(1))} 发/秒`;
  const ui = HERO_UI[hero];
  document.querySelector<HTMLElement>(".hero-showcase")!.style.setProperty("--hero-accent", ui.color);
  document.querySelector<HTMLElement>("#hero-artwork")!.style.backgroundImage = `url("${heroPortraitUrl(hero)}")`;
  document.querySelector<HTMLElement>(".showcase-watermark")!.textContent = ui.en;
  document.querySelector<HTMLElement>("#showcase-number")!.textContent = ui.number;
  document.querySelector<HTMLElement>("#showcase-role")!.textContent = ui.style;
  document.querySelector<HTMLElement>("#showcase-name")!.innerHTML = `${presentation.title}<small>${ui.en}</small>`;
  document.querySelector<HTMLElement>("#showcase-tagline")!.textContent = ui.tagline;
  document.querySelector<HTMLElement>("#hero-stats")!.innerHTML = ["机动", "火力", "防护"].map((label, index) => `<span><small>${label}</small><i>${Array.from({ length: 5 }, (_, bar) => `<b class="${bar < ui.stats[index] ? "filled" : ""}"></b>`).join("")}</i></span>`).join("");
  showSkillGuide(hero, matchMode);
  for (const button of heroButtons) {
    const selected = button.dataset.hero === hero;
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-pressed", String(selected));
  }
}

for (const hero of Object.keys(HERO_PRESENTATION) as HeroId[]) {
  for (const button of heroButtons.filter(option => option.dataset.hero === hero)) {
    button.style.setProperty("--hero-accent", HERO_PRESENTATION[hero].accent);
  }
  const sprite = document.querySelector<HTMLElement>(`[data-sprite="${hero}"]`);
  if (sprite) sprite.style.backgroundImage = `url("${heroPortraitUrl(hero)}")`;
}
browseHero(browsedHero);
for (const button of heroButtons) button.addEventListener("click", () => browseHero(button.dataset.hero as HeroId));

let mode: "local" | "online" = "local";
let simulation: BattleSimulation | null = null;
let room: Room | null = null;
let arena: ArenaRoom | null = null;
const params = new URLSearchParams(location.search);
const useLan = params.has("server") || params.get("mode") === "lan";
if (useLan) status.textContent = "局域网 · Colyseus 联机";
const lobbyStatus = status.textContent;
let choseDifficulty = false;
void restoreSettings().then(difficulty => {
  if (difficulty && !choseDifficulty) localBotDifficulty = difficulty;
}).catch(() => undefined);
let latestSnapshot: BattleSnapshot | null = null;
let previousSnapshot: BattleSnapshot | null = null;
let snapshotReceivedAt = 0;
let playerId = "local-player";
let sequence = 0;
let lastInputSentAt = 0;
let game: Phaser.Game | null = null;
let eventLines: string[] = [];
let activeClient: Client | null = null;
let predictedPosition: { x: number; y: number } | null = null;
let pendingInputs: PlayerInput[] = [];
let lastSkillRenderAt = 0;
let lastVitals = "";

function predictMovement(position: {x: number; y: number}, input: PlayerInput, player: BattleSnapshot["players"][number], snapshot: BattleSnapshot): {x: number; y: number} {
  if (!player.alive || snapshot.phase !== "round") return { x: player.x, y: player.y };
  const length = Math.hypot(input.moveX, input.moveY);
  if (length === 0) return position;
  const speed = movementSpeed(player, snapshot.serverTime) / 30;
  const layout = ARENAS[MODES[snapshot.mode].map];
  const barriers = snapshot.objects
    .map(object => activeBarrier(object, snapshot.serverTime))
    .filter((barrier): barrier is MapRect => barrier !== undefined);
  return resolvePlayerPosition(position, { x: position.x + input.moveX / length * speed, y: position.y + input.moveY / length * speed }, [...layout.covers, ...barriers], layout);
}

const setEvent = (message: string): void => {
  eventLines = [touchLayout() ? message.replace("鼠标落点", "落点") : message, ...eventLines].slice(0, 4);
  log.innerHTML = eventLines.map(line => `<div>${escapeHtml(line)}</div>`).join("");
};

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
}

let fillOffered = false;
let fillRequestedAt = -Infinity;
let waitTimer: number | undefined;

function updateBotOffer(snapshot: BattleSnapshot) {
  if (snapshot.phase !== "lobby") {
    if (waitTimer === undefined) return;
    window.clearInterval(waitTimer);
    waitTimer = undefined;
    if (fillDialog.open) fillDialog.close();
    offerFill.hidden = true;
    matchWait.textContent = "";
    fillOffered = false;
    fillRequestedAt = -Infinity;
    return;
  }
  if (waitTimer === undefined) {
    // Continue the room clock between snapshots, including when another
    // browser has stopped rendering the game in a background tab.
    waitTimer = window.setInterval(() => {
      if (latestSnapshot?.phase === "lobby") updateBotOffer(latestSnapshot);
    }, 200);
  }
  const now = performance.now();
  const roomTime = snapshot.serverTime + Math.max(0, now - snapshotReceivedAt);
  const remaining = Math.ceil(((snapshot.botFillAt ?? Infinity) - roomTime) / 1000);
  const missing = MODES[snapshot.mode].players - snapshot.players.length;
  const available = remaining <= 0 && missing > 0 && snapshot.players.every(p => p.connected);
  const sending = now - fillRequestedAt < 3000;
  offerFill.hidden = !available || sending;
  const label = sending ? "正在补齐队伍…" : available ? "任意玩家可确认 AI 补位"
    : remaining > 0 && Number.isFinite(remaining) ? `全房倒计时 · ${remaining} 秒后可选 AI 补位` : "等待玩家连接…";
  if (matchWait.textContent !== label) matchWait.textContent = label;
  if (!available || sending) {
    if (fillDialog.open) fillDialog.close();
    return;
  }
  const message = `已等待 ${BOT_FILL_WAIT_MS / 1000} 秒。任一玩家确认后，将补入 ${missing} 名标准难度 AI，全房进入选人。`;
  if (fillDescription.textContent !== message) fillDescription.textContent = message;
  if (!fillOffered) {
    fillOffered = true;
    fillDialog.querySelector(".section-kicker")!.textContent = "QUICK MATCH · " + snapshot.mode.replace("v", " VS ");
    fillDialog.showModal();
  }
}

offerFill.addEventListener("click", () => fillDialog.showModal());
document.querySelector("#wait-for-players")!.addEventListener("click", () => fillDialog.close());
confirmFill.addEventListener("click", () => {
  fillDialog.close();
  if (offerFill.hidden || latestSnapshot?.phase !== "lobby") return;
  fillRequestedAt = performance.now();
  offerFill.hidden = true;
  if (arena) arena.requestBotFill();
  else room?.send("fill-bots");
});

function receiveSnapshot(snapshot: BattleSnapshot) {
  if (latestSnapshot?.phase === "matchEnd") return;
  previousSnapshot = latestSnapshot;
  latestSnapshot = snapshot;
  snapshotReceivedAt = performance.now();
  updateBotOffer(snapshot);
  const current = arena;
  if (current) scoreMatch(snapshot, playerId, message => {
    if (arena === current) setEvent(message);
  });
  renderHud(snapshot);
}

function connectRoomSnapshot(nextRoom: Room): void {
  nextRoom.onMessage("snapshot", (snapshot: BattleSnapshot) => {
    if (nextRoom === room) receiveSnapshot(snapshot);
  });
  nextRoom.onMessage("event", (payload: { message?: string }) => {
    if (nextRoom === room && payload?.message) setEvent(payload.message);
  });
  nextRoom.onLeave(code => {
    if (nextRoom !== room || latestSnapshot?.phase === "matchEnd") return;
    if (code === 4000 || !activeClient) {
      status.textContent = `连接已结束 (${code})`;
      setEvent("已离开房间");
      return;
    }
    status.textContent = "网络中断，正在尝试重连…";
    setEvent("网络中断，正在尝试恢复房间");
    void reconnectRoom();
  });
}

window.addEventListener("pagehide", () => { gameAudio.stop(); void room?.leave(); });

async function enterOnline(): Promise<void> {
  if (mobilePortrait()) return;
  (document.activeElement as HTMLElement | null)?.blur();
  sequence = 0;
  lastInputSentAt = 0;
  latestSnapshot = null;
  previousSnapshot = null;
  pendingInputs = [];
  predictedPosition = null;
  const serverUrl = new URLSearchParams(location.search).get("server")
    ?? (location.protocol === "https:" ? `wss://${location.host}` : `ws://${location.hostname}:2567`);
  status.textContent = `正在匹配有空位的 ${matchMode} 房间…`;
  onlineButton.disabled = localButton.disabled = true;
  modeButtons.forEach(button => button.disabled = true);
  gameAudio.start();
  void enterMobileFullscreen();
  try {
    if (!useLan) {
      arena = await joinArena(await onlineNickname(), matchMode,
        message => { status.textContent = message; });
      mode = "online";
      playerId = arena.room.myPlayerId;
      status.textContent = "已加入匹配，正在等待其他玩家";
      lobby.hidden = true;
      hud.hidden = false;
      startGame();
      arena.listen({ notice: setEvent, frame: receiveSnapshot });
      return;
    }
    const client = new Client(serverUrl);
    activeClient = client;
    room = await client.joinOrCreate("battle_room", { name: nickname(), mode: matchMode });
    mode = "online";
    playerId = room.sessionId;
    connectRoomSnapshot(room);
    status.textContent = "已加入局域网匹配";
    roomStatus.hidden = false;
    lobby.hidden = true;
    hud.hidden = false;
    startGame();
  } catch (error) {
    gameAudio.stop();
    status.textContent = error instanceof Error ? `连接失败：${error.message}` : "连接失败，请确认服务器正在运行";
  } finally {
    onlineButton.disabled = localButton.disabled = false;
    modeButtons.forEach(button => button.disabled = false);
  }
}

async function reconnectRoom(): Promise<void> {
  const token = room?.reconnectionToken;
  const client = activeClient;
  if (!token || !client) {
    status.textContent = "无法恢复房间，请重新加入";
    return;
  }
  const startedAt = Date.now();
  while (Date.now() - startedAt < 27_000) {
    await new Promise(resolve => setTimeout(resolve, 900));
    if (client !== activeClient) return;
    try {
      const resumed = await client.reconnect(token);
      if (client !== activeClient) { void resumed.leave(); return; }
      room = resumed;
      playerId = resumed.sessionId;
      connectRoomSnapshot(resumed);
      status.textContent = "已恢复连接";
      setEvent("已重新连接，继续对战");
      return;
    } catch {
      // The room may not have registered its reconnect seat yet; retry within the 30 second window.
    }
  }
  status.textContent = "重连时间已过，请重新加入房间";
}

function enterLocal(): void {
  if (mobilePortrait()) return;
  (document.activeElement as HTMLElement | null)?.blur();
  mode = "local";
  room = null;
  sequence = 0;
  roomStatus.hidden = true;
  playerId = "local-player";
  simulation = new BattleSimulation(matchMode);
  lastInputSentAt = 0;
  previousSnapshot = null;
  predictedPosition = null;
  pendingInputs = [];
  simulation.addPlayer({ id: playerId, name: nickname(), team: 0, hero: DEFAULT_HERO, bot: false, connected: true });
  simulation.addBots(localBotDifficulty);
  simulation.start();
  latestSnapshot = simulation.snapshot();
  lobby.hidden = true;
  hud.hidden = false;
  gameAudio.start();
  startGame();
  setEvent(`${DIFFICULTY_NAMES[localBotDifficulty]} AI 练习 · 先选择英雄`);
}

function startGame(): void {
  controlsHint.hidden = false;
  game = new Phaser.Game({
    type: Phaser.CANVAS,
    parent: "game-root",
    width: VIEW_WIDTH,
    height: VIEW_HEIGHT,
    backgroundColor: "#14283b",
    audio: { noAudio: true },
    pixelArt: false,
    input: { touch: false },
    render: { antialias: true, roundPixels: false },
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [ArenaScene]
  });
  game.canvas.tabIndex = 0;
  game.canvas.focus({ preventScroll: true });
}

bindResultActions(async again => {
  if (again && !mobilePortrait()) void enterMobileFullscreen();
  const online = mode === "online";
  const previousGame = game;
  const previousRoom = room;
  game = null;
  room = null;
  activeClient = null;
  arena?.leave();
  arena = null;
  void previousRoom?.leave();
  gameAudio.stop();
  resetScoreMatch();
  resetRoundOutcome();
  simulation = null;
  latestSnapshot = previousSnapshot = null;
  lastSkillRenderAt = 0;
  lastVitals = "";
  eventLines = [];
  log.replaceChildren();
  document.querySelector("#kill-feed")!.replaceChildren();
  for (const id of ["incoming-damage", "combat-status", "hit-confirm", "death-recap", "team-ultimates", "rescue-hint"]) {
    document.getElementById(id)!.hidden = true;
  }
  (document.querySelector<HTMLDetailsElement>("#death-recap")!).open = false;
  document.getElementById("damage-flash")!.style.opacity = "0";
  roomStatus.hidden = true;
  skillBar.hidden = true;
  playerCard.hidden = true;
  scoreCard.replaceChildren();
  roundCard.replaceChildren();
  status.textContent = lobbyStatus;
  // Phaser destroys its scene and input handlers on the next frame.
  if (previousGame) {
    await new Promise<void>(resolve => {
      previousGame.events.once(Phaser.Core.Events.DESTROY, () => resolve());
      previousGame.destroy(true);
    });
  }
  if (again && !online && !mobilePortrait()) {
    enterLocal();
    return;
  }
  showSkillGuide(browsedHero, matchMode);
  lobby.hidden = false;
  if (again && online) await enterOnline();
  else onlineButton.focus({ preventScroll: true });
});

class ArenaScene extends Phaser.Scene {
  private readonly touch = new TouchControls();
  private mouseAim!: MouseAim;
  private mouseHeld = false;
  private readonly resizeView = () => {
    if (mobilePortrait()) return;
    const frame = this.game.canvas.parentElement!;
    const availableHeight = Math.round(VIEW_WIDTH * frame.clientHeight / Math.max(1, frame.clientWidth));
    const height = touchLayout() ? Phaser.Math.Clamp(availableHeight, 600, 1200) : VIEW_HEIGHT;
    // Match the fitted canvas to physical pixels, bounding the cost on high-DPI displays.
    const fit = Math.min(frame.clientWidth / VIEW_WIDTH, frame.clientHeight / height);
    const density = Phaser.Math.Clamp(fit * window.devicePixelRatio, .8, 1.35);
    const pixelWidth = Math.round(VIEW_WIDTH * density);
    const pixelHeight = Math.round(height * density);
    if (this.scale.width !== pixelWidth || this.scale.height !== pixelHeight) {
      this.scale.setGameSize(pixelWidth, pixelHeight);
    }
    const layout = ARENAS[MODES[matchMode].map];
    const zoom = Math.max(1.2, height / (layout.height * DECK_SCALE_Y));
    this.cameras.main.setZoom(zoom * pixelWidth / VIEW_WIDTH, zoom * DECK_SCALE_Y * pixelHeight / height);
  };
  private groundEffects!: Phaser.GameObjects.Graphics;
  private controlView!: ControlView;
  private effectGraphics!: Phaser.GameObjects.Graphics;
  private feedback!: CombatFeedbackView;
  private tracers!: Tracers;
  private players = new Map<string, HeroVisual>();
  private readonly displayedPosition = (id: string) => this.players.get(id)?.container;
  private readonly heldKeys = new Set<string>();
  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    if (mobilePortrait() || latestSnapshot?.phase !== "round") return;
    const target = event.target;
    if (target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "SELECT", "TEXTAREA"].includes(target.tagName))) return;
    if (["KeyW", "KeyA", "KeyS", "KeyD", "KeyE", "KeyQ", "ShiftLeft", "ShiftRight", "Space"].includes(event.code)) event.preventDefault();
    this.heldKeys.add(event.code);
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    const own = latestSnapshot.players.find(p => p.id === playerId);
    if (own) this.mouseAim.press(event.code, own, latestSnapshot);
  };
  private readonly handleKeyUp = (event: KeyboardEvent): void => {
    this.heldKeys.delete(event.code);
    if (mobilePortrait() || latestSnapshot?.phase !== "round") return;
    const own = latestSnapshot.players.find(p => p.id === playerId);
    if (!own) return;
    const key = this.mouseAim.release(event.code, own, latestSnapshot, predictedPosition ?? own, this.localInput);
    if (key === "E") this.abilityQueued = true;
    if (key === "Shift") this.tacticalQueued = true;
    if (key === "Q") this.ultimateQueued = true;
  };
  private readonly handleWindowBlur = (): void => {
    this.heldKeys.clear();
    this.mouseAim.reset();
    this.touch.reset();
    this.mouseHeld = false;
    this.localInput.firePressed = false;
    this.clearQueuedActions();
  };
  private localInput: PlayerInput = {
    protocolVersion: PROTOCOL_VERSION, seq: 0, clientTime: 0, moveX: 0, moveY: 0, aimAngle: 0, aimDistance: 240,
    firePressed: false, abilityPressed: false, tacticalPressed: false, ultimatePressed: false
  };
  private abilityQueued = false;
  private ultimateQueued = false;
  private tacticalQueued = false;
  private wasInRound = false;

  constructor() { super("arena"); }

  preload(): void {
    preloadArena(this, ARENAS[MODES[matchMode].map]);
  }

  create(): void {
    const layout = ARENAS[MODES[matchMode].map];
    installArenaArt(this, layout);
    this.groundEffects = this.add.graphics().setDepth(-1);
    this.controlView = new ControlView(this);
    this.effectGraphics = this.add.graphics();
    this.effectGraphics.setDepth(3);
    this.tracers = new Tracers(this);
    this.feedback = new CombatFeedbackView(this);
    this.mouseAim = new MouseAim(this, () => this.touch.useMouse());
    this.resizeView();
    window.addEventListener("resize", this.resizeView);
    document.addEventListener("touchlayout", this.resizeView);
    this.cameras.main.setBounds(0, 0, layout.width, layout.height);
    window.addEventListener("keydown", this.handleKeyDown);
    window.addEventListener("keyup", this.handleKeyUp);
    window.addEventListener("blur", this.handleWindowBlur);
    document.addEventListener("mobileportrait", this.handleWindowBlur);
    this.events.once(Phaser.Scenes.Events.DESTROY, () => {
      this.mouseAim.destroy();
      this.touch.destroy();
      window.removeEventListener("resize", this.resizeView);
      document.removeEventListener("touchlayout", this.resizeView);
      window.removeEventListener("keydown", this.handleKeyDown);
      window.removeEventListener("keyup", this.handleKeyUp);
      window.removeEventListener("blur", this.handleWindowBlur);
      document.removeEventListener("mobileportrait", this.handleWindowBlur);
    });
    this.input.mouse?.disableContextMenu();
    this.input.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      if (pointer.button === 0) this.mouseHeld = true;
    });
    this.input.on("pointerup", (pointer: Phaser.Input.Pointer) => {
      if (pointer.button === 0) this.mouseHeld = false;
    });
    this.input.on("pointerupoutside", () => { this.mouseHeld = false; });
  }

  update(_time: number, deltaMs: number): void {
    if (latestSnapshot) this.touch.sync(latestSnapshot, playerId);
    if (simulation && mode === "local") {
      this.readKeys();
      const acceptsInput = simulation.phase === "round";
      if (!acceptsInput) this.clearQueuedActions();
      if (acceptsInput && Date.now() - lastInputSentAt >= 1000 / 30) {
        lastInputSentAt = Date.now();
        this.localInput.seq = ++sequence;
        this.localInput.clientTime = Date.now();
        simulation.setInput(playerId, this.localInput);
        this.clearQueuedActions();
      }
      simulation.tick(Date.now(), Math.min(deltaMs / 1000, 0.05));
      latestSnapshot = simulation.filterSnapshotFor(simulation.snapshot(), playerId);
      snapshotReceivedAt = performance.now();
      const ownTeam = simulation.players.get(playerId)?.team;
      for (const event of simulation.drainEvents()) {
        if (event.team === undefined || event.team === ownTeam) setEvent(event.message);
      }
      renderHud(latestSnapshot);
    } else if (mode === "online" && (room || arena)) {
      arena?.tick(Math.min(deltaMs / 1000, .05));
      this.readKeys();
      const acceptsInput = latestSnapshot?.phase === "round";
      if (!acceptsInput) this.clearQueuedActions();
      if (acceptsInput && Date.now() - lastInputSentAt >= 1000 / 30) {
        lastInputSentAt = Date.now();
        const input = { ...this.localInput, protocolVersion: PROTOCOL_VERSION, seq: ++sequence, clientTime: Date.now() };
        if (arena) arena.input(input);
        else room?.send("input", input);
        this.clearQueuedActions();
        pendingInputs.push(input);
        if (pendingInputs.length > 12) pendingInputs.shift();
        const own = latestSnapshot?.players.find(player => player.id === playerId);
        if (own) {
          const current = predictedPosition ?? { x: own.x, y: own.y };
          predictedPosition = predictMovement(current, input, own, latestSnapshot!);
        }
      }
    }
    if (this.wasInRound && latestSnapshot?.phase !== "round") {
      this.mouseAim.reset();
      this.cameras.main.stopFollow();
      this.followTargetId = null;
      this.groundEffects.clear();
      this.effectGraphics.clear();
      this.tracers.finishFrame();
      this.feedback.endRound();
    }
    this.wasInRound = latestSnapshot?.phase === "round";
    if (latestSnapshot && (isPickingHeroes(latestSnapshot.phase) || latestSnapshot.phase === "matchEnd")) {
      this.mouseHeld = false;
      this.heldKeys.clear();
      tickRoundClock();
    } else if (latestSnapshot && !mobilePortrait()) this.drawPlayers(latestSnapshot);
  }

  private readKeys(): void {
    // Keep the room clock running and send neutral input while the phone is upright.
    if (mobilePortrait()) {
      this.localInput.moveX = this.localInput.moveY = 0;
      this.localInput.firePressed = false;
      this.clearQueuedActions();
      return;
    }
    const own = latestSnapshot?.players.find(player => player.id === playerId);
    if (own?.alive) this.mouseAim.apply(this.localInput, predictedPosition ?? own);
    this.localInput.moveX = Number(this.heldKeys.has("KeyD")) - Number(this.heldKeys.has("KeyA"));
    this.localInput.moveY = Number(this.heldKeys.has("KeyS")) - Number(this.heldKeys.has("KeyW"));
    this.localInput.firePressed = this.mouseHeld;
    this.localInput.abilityPressed = this.abilityQueued;
    this.localInput.ultimatePressed = this.ultimateQueued;
    this.localInput.tacticalPressed = this.tacticalQueued;
    this.touch.apply(this.localInput);
  }

  private clearQueuedActions(): void {
    this.mouseAim.consume();
    this.touch.consume();
    this.abilityQueued = false;
    this.ultimateQueued = false;
    this.tacticalQueued = false;
    this.localInput.abilityPressed = false;
    this.localInput.ultimatePressed = false;
    this.localInput.tacticalPressed = false;
  }

  private drawPlayers(snapshot: BattleSnapshot): void {
    const now = snapshot.serverTime + (mode === "online" ? Math.min(150, performance.now() - snapshotReceivedAt) : 0);
    const visualSnapshot = { ...snapshot, serverTime: now };
    const own = snapshot.players.find(player => player.id === playerId);
    this.groundEffects.clear();
    this.effectGraphics.clear();
    this.controlView.draw(this.groundEffects, visualSnapshot, own);
    drawDevices(this.groundEffects, visualSnapshot);
    for (const effect of snapshot.effects ?? []) {
      if (["hook", "bolt", "bomb", "blast", "bullet", "pellet", "slug", "jamDart"].includes(effect.kind)) {
        const previous = mode === "online" && !effect.stuck ? previousSnapshot?.effects.find(previous => previous.id === effect.id) : undefined;
        const fraction = Math.min(1, (performance.now() - snapshotReceivedAt) / (1000 / 15));
        const rendered = previous ? { ...effect, x: previous.x + (effect.x - previous.x) * fraction, y: previous.y + (effect.y - previous.y) * fraction } : effect;
        drawProjectile(this.effectGraphics, this.tracers, rendered, now);
        continue;
      }
      if (effect.kind === "repair" && effect.endX !== undefined) continue;
      drawAbility(effect.kind === "shot" ? this.effectGraphics : this.groundEffects, effect, now, own?.team);
    }
    this.tracers.finishFrame();
    const active = new Set(snapshot.players.map(player => player.id));
    for (const [id, visual] of this.players) {
      if (!active.has(id)) {
        visual.destroy();
        this.players.delete(id);
      }
    }
    const interpolation = previousSnapshot
      ? Math.max(0, Math.min(1, (performance.now() - snapshotReceivedAt) / (1000 / 15)))
      : 1;
    for (const player of snapshot.players) {
      const ownPosition = player.id === playerId && mode === "online" ? predictedPosition : null;
      const previousPlayer = mode === "online" ? previousSnapshot?.players.find(previous => previous.id === player.id) : undefined;
      const smoothed = arena?.position(player.id, this.game.loop.delta / 1000);
      const displayX = ownPosition?.x ?? smoothed?.x ?? (previousPlayer
        ? previousPlayer.x + (player.x - previousPlayer.x) * interpolation
        : player.x);
      const displayY = ownPosition?.y ?? smoothed?.y ?? (previousPlayer
        ? previousPlayer.y + (player.y - previousPlayer.y) * interpolation
        : player.y);
      const displayAngle = player.id === playerId && mode === "online" ? this.localInput.aimAngle : player.aimAngle;
      const visual = this.players.get(player.id) ?? new HeroVisual(this, player, player.id === playerId, player.team === own?.team);
      this.players.set(player.id, visual);
      for (const event of snapshot.combat) visual.receive(event, player.id, now);
      visual.update(player, displayX, displayY, displayAngle, now);
      drawPlayerEffects(this.groundEffects, player, displayX, displayY, displayAngle, now);
      if (player.id === playerId && player.alive && snapshot.phase === "round" && (this.touch.shooting || this.touch.targeting)) {
        drawAim(this.effectGraphics, displayX, displayY, player.hero, this.localInput, this.touch.targeting, visualSnapshot, playerId, this.touch.aimingDash);
      }
    }
    for (const effect of snapshot.effects) {
      if (effect.kind !== "repair" || effect.endX === undefined || effect.expiresAt <= now) continue;
      if (!effect.ownerId || !effect.targetId) {
        drawAbility(this.effectGraphics, effect, now);
        continue;
      }
      const caster = this.displayedPosition(effect.ownerId);
      const patient = this.displayedPosition(effect.targetId);
      if (!caster || !patient) continue;
      drawAbility(this.effectGraphics, { ...effect, x: caster.x, y: caster.y, endX: patient.x, endY: patient.y }, now);
    }
    const visuals = [...this.players.values()];
    const placed: Phaser.GameObjects.Image[] = [];
    for (const visual of visuals) visual.placeVitals(visuals, ARENAS[MODES[snapshot.mode].map].height, placed);
    if (own?.alive && snapshot.phase === "round") {
      this.mouseAim.draw(own, visualSnapshot, this.displayedPosition(playerId) ?? own, this.localInput);
    } else this.mouseAim.reset();
    const follow = own?.alive || own?.downedUntil
      ? own
      : own && snapshot.players.find(player => player.team === own.team && player.alive);
    this.feedback.update(snapshot, playerId, now, this.effectGraphics, this.displayedPosition, follow);
    renderSkillBar(snapshot, now);
    if (follow && this.followTargetId !== follow.id) {
      const target = this.players.get(follow.id)?.container;
      if (target) {
        this.followTargetId = follow.id;
        this.cameras.main.startFollow(target, false, 0.12, 0.12);
      }
    } else if (!follow && this.followTargetId !== null) {
      this.cameras.main.stopFollow();
      this.followTargetId = null;
    }
  }

  private followTargetId: string | null = null;
}

function renderHud(snapshot: BattleSnapshot): void {
  gameAudio.setPhase(snapshot.phase);
  drawTacticalMap(snapshot, playerId);
  const picking = isPickingHeroes(snapshot.phase);
  const finished = snapshot.phase === "matchEnd";
  const hideHud = picking || finished;
  if (hud.hidden !== hideHud) hud.hidden = hideHud;
  const own = snapshot.players.find(player => player.id === playerId);
  controlsHint.hidden = hideHud || snapshot.phase === "lobby" || own?.alive === false;
  const showingOutcome = updateRoundOutcome(snapshot, playerId, snapshotReceivedAt, () => {
    if (latestSnapshot) renderHud(latestSnapshot);
  });
  if (showingOutcome) return;
  updateRoundBreak(snapshot, playerId, snapshotReceivedAt);
  if (picking) return;
  if (snapshot.phase === "matchEnd") {
    game?.pause();
    const label = snapshot.mode + (mode === "local" ? " 本地练习 · " + DIFFICULTY_NAMES[localBotDifficulty] : " 在线对战");
    showMatchResult(snapshot, playerId, label, mode === "online");
    return;
  }
  roomStatus.hidden = snapshot.phase !== "lobby";
  if (snapshot.phase === "lobby") {
    const roster = snapshot.players.map(player => {
      const state = player.connected ? "已准备" : "重连中";
      return `<span class="team-${player.team === 0 ? "blue" : "red"}">${escapeHtml(player.name)}</span> · ${state}`;
    }).join("<br>");
    if (roomRoster.innerHTML !== roster) roomRoster.innerHTML = roster;
  }
  playerCard.hidden = snapshot.phase === "lobby" || own?.alive === false;
  const score = snapshot.scores;
  const remainMs = snapshot.roundEndsAt - snapshot.serverTime;
  const seconds = Math.max(0, Math.ceil(remainMs / 1000));
  scoreCard.classList.toggle("control-score", !!snapshot.control);
  const scoreMarkup = snapshot.control ? controlScore(snapshot, snapshot.control) : `<div class="score-team blue-team"><span><small>BLUE TEAM</small><i>${Array.from({ length: 5 }, (_, index) => `<b class="${index < score[0] ? "won" : ""}"></b>`).join("")}</i></span><strong>${score[0]}</strong></div><span class="score-divider">VS</span><div class="score-team red-team"><strong>${score[1]}</strong><span><small>RED TEAM</small><i>${Array.from({ length: 5 }, (_, index) => `<b class="${index < score[1] ? "won" : ""}"></b>`).join("")}</i></span></div>`;
  if (scoreCard.innerHTML !== scoreMarkup) scoreCard.innerHTML = scoreMarkup;
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  roundCard.classList.toggle("pregame", snapshot.phase === "lobby");
  const roundMarkup = snapshot.phase === "lobby"
    ? `<span>已匹配</span><strong>${snapshot.players.filter(p => p.connected).length} / ${MODES[snapshot.mode].players}</strong><span class="round-clock">满员后选英雄</span>`
    : snapshot.control ? controlClock(snapshot, snapshot.control)
    : `<span class="round-kicker">ROUND ${String(snapshot.round).padStart(2, "0")}</span><strong>${clock}</strong><span class="round-clock">进行中</span>`;
  if (roundCard.innerHTML !== roundMarkup) roundCard.innerHTML = roundMarkup;
  const serverAck = own?.lastInputSeq ?? 0;
  if (own && mode === "online") {
    pendingInputs = pendingInputs.filter(input => input.seq > serverAck);
    let position = { x: own.x, y: own.y };
    for (const input of pendingInputs) {
      position = predictMovement(position, input, own, snapshot);
    }
    predictedPosition = position;
  }
  if (own) {
    // Avoid serializing the SVG portrait in the DOM on every simulation tick.
    const vitals = `${own.hero}/${own.team}/${own.alive}/${own.hp}/${own.maxHp}/${own.shield}/${own.guard}`;
    if (vitals === lastVitals) return;
    lastVitals = vitals;
    const hero = HEROES[own.hero];
    const hpRatio = Phaser.Math.Clamp(own.hp / own.maxHp, 0, 1);
    playerCard.classList.toggle("critical-health", own.alive && hpRatio < 0.3);
    const playerMarkup = `<div class="pilot-portrait" style="background-image:url('${heroPortraitUrl(own.hero)}')"></div><div class="pilot-vitals"><div class="pilot-topline"><span>${hero.name}<small>${HERO_UI[own.hero].en}</small></span><i class="team-led team-${own.team}"></i></div><div class="vital-copy"><span>${own.alive ? "生命值" : "已被击倒"}</span><b>${Math.ceil(own.hp)}<small> / ${own.maxHp}</small></b></div><div class="hp-meter"><i style="--hp:${hpRatio * 100}%"></i></div>${own.shield || own.guard ? `<div class="shield-copy">${own.shield ? "◈ 护盾 " + Math.ceil(own.shield) : ""} ${own.guard ? "◇ 护甲 " + Math.ceil(own.guard) : ""}</div>` : ""}</div>`;
    playerCard.innerHTML = playerMarkup;
  }
}

function renderSkillBar(snapshot: BattleSnapshot, now: number): void {
  if (now - lastSkillRenderAt < 80) return;
  lastSkillRenderAt = now;
  const own = snapshot.players.find(player => player.id === playerId);
  skillBar.hidden = !own?.alive || snapshot.phase === "lobby";
  if (!own?.alive) return;
  const presentation = HERO_PRESENTATION[own.hero];
  const coreMs = Math.max(0, own.abilityCooldownUntil - now);
  const tacticalMs = Math.max(0, own.tacticalCooldownUntil - now);
  const { shielding, beacon, E: coreReady, Shift: tacticalReady, Q: ultimateReady } = skillAvailability(own, snapshot, now);
  const locked = !own.alive || snapshot.phase !== "round";
  const entries = [
    { key: "E", name: presentation.ability, ready: coreReady, remaining: coreMs, total: skillCooldownMs(snapshot.mode, own.hero, "ability"), active: shielding, detail: own.hero === "assault" ? `${own.abilityCharges}/2 次${coreMs ? ` · ${Math.ceil(coreMs / 1000)}s 恢复` : ""}` : shielding ? "举盾中 · 按 E 收盾" : own.hero === "medic" ? "瞄准受伤队友" : own.hero === "escort" ? "瞄准队友或自用" : "核心技能" },
    { key: "Shift", name: presentation.tactical, ready: tacticalReady, remaining: tacticalMs, total: skillCooldownMs(snapshot.mode, own.hero, "tactical"), active: beacon, detail: beacon ? "再按可穿墙返回" : "战术技能" },
    { key: "Q", name: presentation.ultimate, ready: ultimateReady, remaining: 0, total: 1, active: false,
      detail: ultimateReady ? "能量已满 · 可释放" : "自动充能 · 命中加速" }
  ];
  // Keep each button mounted while a finger is captured, even as another
  // skill updates its cooldown or a beacon changes the available action.
  if (skillBar.dataset.hero !== own.hero) {
    skillBar.dataset.hero = own.hero;
    skillBar.style.setProperty("--skill-color", presentation.accent);
    skillBar.style.setProperty("--skill-base", HERO_UI[own.hero].dark);
    skillBar.innerHTML = entries.map((entry, index) =>
      `<button type="button" class="skill-slot" data-key="${entry.key}" tabindex="-1"><span class="skill-shade"></span><span class="skill-top"><kbd>${entry.key}</kbd><span class="skill-glyph">${skillIcon(own.hero, index)}</span><strong class="skill-countdown"></strong></span><b class="skill-name">${entry.name}</b><small></small><i class="skill-status-dot"></i></button>`
    ).join("");
  }
  entries.forEach((entry, index) => {
    const ready = entry.ready && !locked;
    const ultimate = entry.key === "Q";
    const state = locked ? "locked" : entry.active ? "active" : ready ? "ready" : ultimate ? "charging" : "cooling";
    const countdown = entry.remaining > 0 && !entry.ready ? (entry.remaining / 1000).toFixed(entry.remaining < 10_000 ? 1 : 0) : "";
    const status = locked ? "回合等待" : ultimate ? `${own.ultimateEnergy}%` :
      entry.active ? "再次释放" : ready ? "可释放" : `${countdown}s`;
    const fill = entry.remaining && !ready ? Math.min(100, entry.remaining / entry.total * 100) : 0;
    const button = skillBar.children[index] as HTMLButtonElement;
    if (own.hero === "assault" && index === 0 && state === "ready") {
      if (button.dataset.charges !== String(own.abilityCharges)) button.dataset.charges = String(own.abilityCharges);
    } else if (button.hasAttribute("data-charges")) button.removeAttribute("data-charges");
    const className = `skill-slot ${state}${ultimate ? " ultimate-slot" : ""}`;
    if (button.dataset.state !== state) {
      button.dataset.state = state;
      button.className = className;
      button.disabled = !ready;
    }
    const property = ultimate ? "--energy" : "--cooldown";
    const progress = ultimate ? String(own.ultimateEnergy / ULTIMATE_ENERGY.max) : fill.toFixed(1) + "%";
    if (button.style.getPropertyValue(property) !== progress) button.style.setProperty(property, progress);
    const counter = button.querySelector<HTMLElement>(".skill-countdown")!;
    const detail = button.querySelector<HTMLElement>("small")!;
    if (counter.textContent !== status) counter.textContent = status;
    if (detail.textContent !== entry.detail) detail.textContent = entry.detail;
  });
}

localButton.addEventListener("click", () => {
  if (mobilePortrait()) return;
  practiceDialog.showModal();
  void enterMobileFullscreen();
  difficultyButtons.find(button => button.dataset.difficulty === localBotDifficulty)?.focus();
});
document.querySelector<HTMLButtonElement>("#close-practice")!.addEventListener("click", () => practiceDialog.close());
for (const button of difficultyButtons) {
  button.addEventListener("click", () => {
    if (mobilePortrait()) return;
    choseDifficulty = true;
    localBotDifficulty = button.dataset.difficulty as BotDifficulty;
    void saveSettings(localBotDifficulty).catch(() => undefined);
    practiceDialog.close();
    enterLocal();
  });
}
onlineButton.addEventListener("click", () => { void enterOnline(); });
bindRoundChoices((hero, ready) => {
  if (mobilePortrait() || !latestSnapshot || !isPickingHeroes(latestSnapshot.phase)) return;
  const choice = { hero, ready, roundEndsAt: latestSnapshot.roundEndsAt };
  if (mode === "local") simulation?.setRoundChoice(playerId, choice);
  else if (arena) arena.setRoundChoice(choice);
  else room?.send("round-choice", choice);
});
