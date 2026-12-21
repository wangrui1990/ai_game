import Phaser from "phaser";
import { Client, type Room } from "@colyseus/sdk";
import { HERO_PRESENTATION, HeroVisual, installArenaArt } from "./art";
import { HERO_UI, heroPortraitUrl, skillIcon } from "./ui-art";
import { drawDevices, drawProjectile, Tracers } from "./combat-art";
import { CombatFeedbackView } from "./combat-feedback";
import { enableInvites, restoreSettings, saveSettings, scoreMatch } from "./iuiu";
import { joinArena, type ArenaRoom } from "./iuiu-room";
import {
  BattleSimulation,
  BOT_FILL_WAIT_MS,
  HEROES,
  MAP_RECTS,
  MATCH_PLAYERS,
  PROTOCOL_VERSION,
  TANK_SHOCKWAVE_FORWARD_DOT,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  resolvePlayerPosition,
  type BotDifficulty,
  type BattleSnapshot,
  type HeroId,
  type PlayerInput
} from "@ai-game/shared";
import "./style.css";

const lobby = document.querySelector<HTMLElement>("#lobby")!;
const hud = document.querySelector<HTMLElement>("#hud")!;
const nameInput = document.querySelector<HTMLInputElement>("#player-name")!;
const roomInput = document.querySelector<HTMLInputElement>("#room-id")!;
const heroSelect = document.querySelector<HTMLSelectElement>("#hero-select")!;
const status = document.querySelector<HTMLElement>("#connection-status")!;
const scoreCard = document.querySelector<HTMLElement>("#scoreboard")!;
const roundCard = document.querySelector<HTMLElement>("#round-status")!;
const playerCard = document.querySelector<HTMLElement>("#player-status")!;
const skillBar = document.querySelector<HTMLElement>("#skill-bar")!;
const log = document.querySelector<HTMLElement>("#event-log")!;
const roomStatus = document.querySelector<HTMLElement>("#room-status")!;
const roomCode = document.querySelector<HTMLElement>("#room-code")!;
const roomRoster = document.querySelector<HTMLElement>("#room-roster")!;
const matchWait = document.querySelector<HTMLElement>("#match-wait")!;
const offerFill = document.querySelector<HTMLButtonElement>("#offer-fill")!;
const fillDialog = document.querySelector<HTMLDialogElement>("#fill-dialog")!;
const fillDescription = document.querySelector<HTMLElement>("#fill-description")!;
const confirmFill = document.querySelector<HTMLButtonElement>("#confirm-fill")!;
const heroSwitch = document.querySelector<HTMLLabelElement>("#hero-switch")!;
const matchHeroSelect = document.querySelector<HTMLSelectElement>("#match-hero")!;
const heroButtons = Array.from(document.querySelectorAll<HTMLButtonElement>(".hero-option"));
const localButton = document.querySelector<HTMLButtonElement>("#play-local")!;
const practiceDialog = document.querySelector<HTMLDialogElement>("#practice-dialog")!;
const difficultyButtons = Array.from(practiceDialog.querySelectorAll<HTMLButtonElement>(".difficulty-option"));
const DIFFICULTY_NAMES: Record<BotDifficulty, string> = { easy: "简单", normal: "标准", hard: "困难" };
let localBotDifficulty: BotDifficulty = "easy";

function selectHero(hero: HeroId): void {
  heroSelect.value = hero;
  document.querySelector<HTMLElement>("#hero-description")!.textContent = HERO_PRESENTATION[hero].description;
  const ui = HERO_UI[hero];
  const presentation = HERO_PRESENTATION[hero];
  document.querySelector<HTMLElement>(".hero-showcase")!.style.setProperty("--hero-accent", ui.color);
  document.querySelector<HTMLElement>("#hero-artwork")!.style.backgroundImage = `url("${heroPortraitUrl(hero)}")`;
  document.querySelector<HTMLElement>(".showcase-watermark")!.textContent = ui.en;
  document.querySelector<HTMLElement>("#showcase-number")!.textContent = ui.number;
  document.querySelector<HTMLElement>("#showcase-role")!.textContent = ui.style;
  document.querySelector<HTMLElement>("#showcase-name")!.innerHTML = `${presentation.title}<small>${ui.en}</small>`;
  document.querySelector<HTMLElement>("#showcase-tagline")!.textContent = ui.tagline;
  document.querySelector<HTMLElement>("#hero-stats")!.innerHTML = ["机动", "火力", "防护"].map((label, index) => `<span><small>${label}</small><i>${Array.from({ length: 5 }, (_, bar) => `<b class="${bar < ui.stats[index] ? "filled" : ""}"></b>`).join("")}</i></span>`).join("");
  document.querySelector<HTMLElement>("#hero-loadout")!.innerHTML = [presentation.ability, presentation.tactical, presentation.ultimate].map((name, index) => `<span>${skillIcon(hero, index)}<span><kbd>${["E", "Shift", "Q"][index]}</kbd><b>${name}</b></span></span>`).join("");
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
selectHero(heroSelect.value as HeroId);
for (const button of heroButtons) button.addEventListener("click", () => selectHero(button.dataset.hero as HeroId));
heroSelect.addEventListener("change", () => selectHero(heroSelect.value as HeroId));

let mode: "local" | "online" = "local";
let simulation: BattleSimulation | null = null;
let room: Room | null = null;
let arena: ArenaRoom | null = null;
const params = new URLSearchParams(location.search);
const useLan = params.has("server") || params.get("mode") === "lan";
if (useLan) status.textContent = "局域网 · Colyseus 联机";
roomInput.value = (params.get("room") ?? "").slice(0, 12);
let customized = false;
lobby.addEventListener("input", () => { customized = true; });
lobby.addEventListener("click", event => {
  if ((event.target as HTMLElement).closest("button")) customized = true;
});
void restoreSettings((settings, displayName) => {
  if (customized || lobby.hidden) return;
  if (settings) {
    selectHero(settings.hero);
    localBotDifficulty = settings.difficulty;
  }
  nameInput.value = (settings?.name && settings.name !== "玩家" ? settings.name : displayName || "玩家").slice(0, 14);
}).catch(() => {
  if (!customized && !useLan) status.textContent = "云存档暂不可用 · 本地练习可正常开始";
});

function persistLoadout() {
  void saveSettings({ name: nameInput.value.trim(), hero: heroSelect.value as HeroId, difficulty: localBotDifficulty })
    .catch(() => setEvent("云存档暂未同步"));
}
let latestSnapshot: BattleSnapshot | null = null;
let previousSnapshot: BattleSnapshot | null = null;
let snapshotReceivedAt = 0;
let playerId = "local-player";
let playerHero: HeroId = "assault";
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
  const slow = player.slowUntil > snapshot.serverTime ? 0.4 : 1;
  const shieldSpeed = player.hero === "tank" && player.shield > 0 && player.shieldUntil > snapshot.serverTime ? 0.55 : 1;
  const speed = HEROES[player.hero].moveSpeed / 30 * slow * shieldSpeed;
  const walls = snapshot.objects.filter(object => object.kind === "wall" && object.activeAt <= snapshot.serverTime)
    .map(object => ({ x: object.x - 22, y: object.y - 22, width: 44, height: 44, kind: "high" as const }));
  return resolvePlayerPosition(position, { x: position.x + input.moveX / length * speed, y: position.y + input.moveY / length * speed }, [...MAP_RECTS, ...walls]);
}

const setEvent = (message: string): void => {
  eventLines = [message, ...eventLines].slice(0, 4);
  log.innerHTML = eventLines.map(line => `<div>${escapeHtml(line)}</div>`).join("");
};

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
}

let queueStartedAt = 0;
let fillOffered = false;
let fillRequestedAt = -Infinity;

function updateBotOffer(snapshot: BattleSnapshot) {
  if (snapshot.phase !== "lobby") {
    if (previousSnapshot?.phase !== "lobby") return;
    if (fillDialog.open) fillDialog.close();
    offerFill.hidden = true;
    matchWait.textContent = "";
    fillOffered = false;
    fillRequestedAt = -Infinity;
    return;
  }
  if (previousSnapshot && previousSnapshot.phase !== "lobby") queueStartedAt = performance.now();
  const now = performance.now();
  const elapsed = now - queueStartedAt;
  const remaining = Math.ceil(Math.max(BOT_FILL_WAIT_MS - elapsed, (snapshot.botFillAt ?? Infinity) - snapshot.serverTime) / 1000);
  const missing = MATCH_PLAYERS - snapshot.players.length;
  const available = remaining <= 0 && missing > 0 && snapshot.players.every(p => p.connected);
  const sending = now - fillRequestedAt < 3000;
  offerFill.hidden = !available || sending;
  const label = sending ? "正在补齐队伍…" : available ? `已等待 ${Math.floor(elapsed / 1000)} 秒`
    : remaining > 0 && Number.isFinite(remaining) ? `${remaining} 秒后可选 AI 补位` : "等待玩家连接…";
  if (matchWait.textContent !== label) matchWait.textContent = label;
  if (!available || sending) {
    if (fillDialog.open) fillDialog.close();
    return;
  }
  const message = `匹配已满 ${BOT_FILL_WAIT_MS / 1000} 秒。任一玩家确认后，将补入 ${missing} 名标准难度 AI，全房立即开战。`;
  if (fillDescription.textContent !== message) fillDescription.textContent = message;
  if (!fillOffered) {
    fillOffered = true;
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
  previousSnapshot = latestSnapshot;
  latestSnapshot = snapshot;
  snapshotReceivedAt = performance.now();
  updateBotOffer(snapshot);
  renderHud(snapshot);
  if (arena) scoreMatch(snapshot, playerId, setEvent);
}

function connectRoomSnapshot(nextRoom: Room): void {
  nextRoom.onMessage("snapshot", receiveSnapshot);
  nextRoom.onMessage("event", (payload: { message?: string }) => {
    if (payload?.message) setEvent(payload.message);
  });
}

async function enterOnline(): Promise<void> {
  queueStartedAt = performance.now();
  (document.activeElement as HTMLElement | null)?.blur();
  sequence = 0;
  lastInputSentAt = 0;
  latestSnapshot = null;
  previousSnapshot = null;
  pendingInputs = [];
  predictedPosition = null;
  const serverUrl = new URLSearchParams(location.search).get("server")
    ?? (location.protocol === "https:" ? `wss://${location.host}` : `ws://${location.hostname}:2567`);
  const options = { name: nameInput.value.trim() || "玩家", hero: heroSelect.value as HeroId };
  const requestedRoom = roomInput.value.trim().toUpperCase();
  status.textContent = requestedRoom ? "正在加入指定房间…" : "正在匹配有空位的 2v2 房间…";
  const onlineButton = document.querySelector<HTMLButtonElement>("#play-online")!;
  onlineButton.disabled = localButton.disabled = true;
  try {
    if (!useLan) {
      arena = await joinArena(requestedRoom, options.name === "玩家" ? "" : options.name, options.hero);
      mode = "online";
      playerId = arena.room.myPlayerId;
      playerHero = options.hero;
      status.textContent = `已加入房间 ${arena.room.roomCode}`;
      roomCode.textContent = `房间 ${arena.room.roomCode}`;
      enableInvites(arena.room.roomCode);
      lobby.hidden = true;
      hud.hidden = false;
      startGame();
      persistLoadout();
      arena.listen({ notice: setEvent, frame: receiveSnapshot });
      return;
    }
    const client = new Client(serverUrl);
    activeClient = client;
    room = requestedRoom
      ? await client.joinById(requestedRoom, options)
      : await client.joinOrCreate("battle_room", options);
    mode = "online";
    playerId = room.sessionId;
    playerHero = options.hero;
    connectRoomSnapshot(room);
    room.onLeave(code => {
      if (code === 4000 || !activeClient) {
        status.textContent = `连接已结束 (${code})`;
        setEvent("已离开房间");
        return;
      }
      status.textContent = "网络中断，正在尝试重连…";
      setEvent("网络中断，正在尝试恢复房间");
      void reconnectRoom(code);
    });
    status.textContent = `房间码：${room.roomId} · 将此代码分享给队友`;
    roomStatus.hidden = false;
    roomCode.textContent = `房间 ${room.roomId}`;
    lobby.hidden = true;
    hud.hidden = false;
    startGame();
    window.addEventListener("pagehide", () => { void room?.leave(); }, { once: true });
  } catch (error) {
    status.textContent = error instanceof Error ? `连接失败：${error.message}` : "连接失败，请确认服务器正在运行";
  } finally {
    onlineButton.disabled = localButton.disabled = false;
  }
}

async function reconnectRoom(_code: number): Promise<void> {
  const token = room?.reconnectionToken;
  if (!token || !activeClient) {
    status.textContent = "无法恢复房间，请重新加入";
    return;
  }
  const startedAt = Date.now();
  while (Date.now() - startedAt < 27_000) {
    await new Promise(resolve => setTimeout(resolve, 900));
    try {
      const resumed = await activeClient.reconnect(token);
      room = resumed;
      playerId = resumed.sessionId;
      connectRoomSnapshot(resumed);
      resumed.onLeave(code => { if (code !== 4000) void reconnectRoom(code); });
      status.textContent = `房间码：${resumed.roomId} · 已恢复连接`;
      setEvent("已重新连接，继续当前回合");
      return;
    } catch {
      // The room may not have registered its reconnect seat yet; retry within the 30 second window.
    }
  }
  status.textContent = "重连时间已过，请重新加入房间";
}

function enterLocal(): void {
  persistLoadout();
  (document.activeElement as HTMLElement | null)?.blur();
  mode = "local";
  room = null;
  sequence = 0;
  roomStatus.hidden = true;
  playerId = "local-player";
  playerHero = heroSelect.value as HeroId;
  simulation = new BattleSimulation();
  lastInputSentAt = 0;
  previousSnapshot = null;
  predictedPosition = null;
  pendingInputs = [];
  simulation.addPlayer({ id: playerId, name: nameInput.value.trim() || "玩家", team: 0, hero: playerHero, bot: false, connected: true });
  simulation.addPlayer({ id: "ally-bot", name: "蓝队 AI", team: 0, hero: "tank", bot: true, botDifficulty: "normal", connected: true });
  simulation.addPlayer({ id: "enemy-bot-a", name: "红队 AI-1", team: 1, hero: "anchor", bot: true, botDifficulty: localBotDifficulty, connected: true });
  simulation.addPlayer({ id: "enemy-bot-b", name: "红队 AI-2", team: 1, hero: "disruptor", bot: true, botDifficulty: localBotDifficulty, connected: true });
  simulation.start();
  latestSnapshot = simulation.snapshot();
  lobby.hidden = true;
  hud.hidden = false;
  startGame();
  setEvent(`${DIFFICULTY_NAMES[localBotDifficulty]} AI 练习开始：与蓝队队友一起击败红队`);
}

function startGame(): void {
  document.querySelector<HTMLElement>("#controls-hint")!.hidden = false;
  if (game) game.destroy(true);
  game = new Phaser.Game({
    type: Phaser.CANVAS,
    parent: "game-root",
    width: WORLD_WIDTH,
    height: WORLD_HEIGHT,
    backgroundColor: "#14283b",
    pixelArt: false,
    render: { antialias: true, roundPixels: false },
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: [ArenaScene]
  });
  game.canvas.tabIndex = 0;
  game.canvas.focus({ preventScroll: true });
}

class ArenaScene extends Phaser.Scene {
  private effectGraphics!: Phaser.GameObjects.Graphics;
  private feedback!: CombatFeedbackView;
  private tracers!: Tracers;
  private players = new Map<string, HeroVisual>();
  private readonly lastRenderPositions = new Map<string, { x: number; y: number }>();
  private readonly heldKeys = new Set<string>();
  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    const target = event.target;
    if (target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "SELECT", "TEXTAREA"].includes(target.tagName))) return;
    if (["KeyW", "KeyA", "KeyS", "KeyD", "KeyE", "KeyQ", "ShiftLeft", "ShiftRight", "Space"].includes(event.code)) event.preventDefault();
    this.heldKeys.add(event.code);
    if (event.repeat) return;
    if (event.code === "KeyE") this.abilityQueued = true;
    if (event.code === "ShiftLeft" || event.code === "ShiftRight") this.tacticalQueued = true;
    if (event.code === "KeyQ") this.ultimateQueued = true;
  };
  private readonly handleKeyUp = (event: KeyboardEvent): void => {
    this.heldKeys.delete(event.code);
  };
  private readonly handleWindowBlur = (): void => {
    this.heldKeys.clear();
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
  private pointerActive = false;

  constructor() { super("arena"); }

  create(): void {
    installArenaArt(this);
    this.effectGraphics = this.add.graphics();
    this.effectGraphics.setDepth(3);
    this.tracers = new Tracers(this);
    this.feedback = new CombatFeedbackView(this);
    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    this.cameras.main.setZoom(1.1);
    window.addEventListener("keydown", this.handleKeyDown);
    window.addEventListener("keyup", this.handleKeyUp);
    window.addEventListener("blur", this.handleWindowBlur);
    this.events.once("shutdown", () => {
      window.removeEventListener("keydown", this.handleKeyDown);
      window.removeEventListener("keyup", this.handleKeyUp);
      window.removeEventListener("blur", this.handleWindowBlur);
    });
    this.input.mouse?.disableContextMenu();
    this.input.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      if (pointer.button === 0) this.localInput.firePressed = true;
    });
    this.input.on("pointerup", (pointer: Phaser.Input.Pointer) => {
      if (pointer.button === 0) this.localInput.firePressed = false;
    });
    this.input.on("pointermove", (pointer: Phaser.Input.Pointer) => {
      this.pointerActive = true;
      const worldPoint = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      const own = latestSnapshot?.players.find(player => player.id === playerId);
      if (own) {
        this.localInput.aimAngle = Math.atan2(worldPoint.y - own.y, worldPoint.x - own.x);
        this.localInput.aimDistance = Math.hypot(worldPoint.y - own.y, worldPoint.x - own.x);
      }
    });
  }

  update(_time: number, deltaMs: number): void {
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
    if (latestSnapshot) this.drawPlayers(latestSnapshot);
  }

  private readKeys(): void {
    const own = latestSnapshot?.players.find(player => player.id === playerId);
    if (this.pointerActive && own) {
      const pointer = this.input.activePointer;
      const world = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      this.localInput.aimAngle = Math.atan2(world.y - own.y, world.x - own.x);
      this.localInput.aimDistance = Math.hypot(world.x - own.x, world.y - own.y);
    }
    this.localInput.moveX = Number(this.heldKeys.has("KeyD")) - Number(this.heldKeys.has("KeyA"));
    this.localInput.moveY = Number(this.heldKeys.has("KeyS")) - Number(this.heldKeys.has("KeyW"));
    this.localInput.abilityPressed = this.abilityQueued;
    this.localInput.ultimatePressed = this.ultimateQueued;
    this.localInput.tacticalPressed = this.tacticalQueued;
  }

  private clearQueuedActions(): void {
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
    this.effectGraphics.clear();
    drawDevices(this.effectGraphics, visualSnapshot);
    for (const effect of snapshot.effects ?? []) {
      if (["hook", "bolt", "bomb", "blast", "bullet", "pellet", "slug"].includes(effect.kind)) {
        const previous = mode === "online" && !effect.stuck ? previousSnapshot?.effects.find(previous => previous.id === effect.id) : undefined;
        const fraction = Math.min(1, (performance.now() - snapshotReceivedAt) / (1000 / 15));
        const rendered = previous ? { ...effect, x: previous.x + (effect.x - previous.x) * fraction, y: previous.y + (effect.y - previous.y) * fraction } : effect;
        drawProjectile(this.effectGraphics, this.tracers, rendered, now);
        continue;
      }
      const remaining = Math.max(0, effect.expiresAt - snapshot.serverTime);
      const lifetime = Math.max(1, effect.expiresAt - effect.startedAt);
      const progress = Phaser.Math.Clamp((snapshot.serverTime - effect.startedAt) / lifetime, 0, 1);
      const fadeWindow = effect.kind === "shot" ? lifetime : Math.min(800, lifetime * 0.34);
      const alpha = 0.78 * Math.min(1, remaining / fadeWindow);
      const color = effect.team === 0 ? 0x69e6ed : 0xff7184;
      if (effect.kind === "stasis") {
        const beat = 0.5 + Math.sin(snapshot.serverTime / 125) * 0.5;
        this.effectGraphics.fillStyle(0x9a85ff, 0.09 + beat * 0.06);
        this.effectGraphics.fillCircle(effect.x, effect.y, effect.radius * (0.72 + beat * 0.08));
        this.effectGraphics.lineStyle(2, 0x8c77ff, alpha * 0.56);
        this.effectGraphics.strokeCircle(effect.x, effect.y, effect.radius * 0.96);
        this.effectGraphics.lineStyle(3, 0xd2c6ff, 0.72);
        this.effectGraphics.beginPath();
        this.effectGraphics.arc(effect.x, effect.y, effect.radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - progress));
        this.effectGraphics.strokePath();
        for (let node = 0; node < 8; node += 1) {
          const angle = node * Math.PI / 4 + snapshot.serverTime / 1200;
          const x = effect.x + Math.cos(angle) * effect.radius * 0.84;
          const y = effect.y + Math.sin(angle) * effect.radius * 0.84;
          this.effectGraphics.fillStyle(0xe5dbff, 0.42 + beat * 0.42);
          this.effectGraphics.fillCircle(x, y, node % 2 === 0 ? 2.6 : 1.7);
        }
        this.effectGraphics.fillStyle(0xa999ff, 0.32);
        this.effectGraphics.fillCircle(effect.x, effect.y, 20 + beat * 5);
        this.effectGraphics.lineStyle(1, 0xebdcff, 0.85);
        this.effectGraphics.strokeCircle(effect.x, effect.y, 16);
        this.effectGraphics.fillStyle(0xf0dfff, 0.95);
        this.effectGraphics.fillCircle(effect.x, effect.y, 3);
      } else if (effect.kind === "shot") {
        if (effect.id.startsWith("trail-")) {
          this.effectGraphics.lineStyle(2, color, alpha * 0.4).lineBetween(effect.x, effect.y, effect.endX ?? effect.x, effect.endY ?? effect.y);
          continue;
        }
        this.effectGraphics.lineStyle(8, color, alpha * 0.17);
        this.effectGraphics.lineBetween(effect.x, effect.y, effect.endX ?? effect.x, effect.endY ?? effect.y);
        this.effectGraphics.lineStyle(2, color, alpha * 0.96);
        this.effectGraphics.lineBetween(effect.x, effect.y, effect.endX ?? effect.x, effect.endY ?? effect.y);
        this.effectGraphics.lineStyle(1, 0xffffff, alpha * 0.9);
        this.effectGraphics.lineBetween(effect.x, effect.y, effect.endX ?? effect.x, effect.endY ?? effect.y);
        this.effectGraphics.fillStyle(0xffe2a3, alpha);
        this.effectGraphics.fillCircle(effect.endX ?? effect.x, effect.endY ?? effect.y, 2 + remaining / 60);
      } else if (effect.kind === "dash") {
        const endX = effect.endX ?? effect.x;
        const endY = effect.endY ?? effect.y;
        this.effectGraphics.lineStyle(25, color, alpha * 0.12);
        this.effectGraphics.lineBetween(effect.x, effect.y, endX, endY);
        this.effectGraphics.lineStyle(13, 0xd9fbef, alpha * 0.14);
        this.effectGraphics.lineBetween(effect.x, effect.y, endX, endY);
        for (let echo = 0; echo < 4; echo += 1) {
          const at = Math.max(0, progress - echo * 0.13);
          const x = effect.x + (endX - effect.x) * at;
          const y = effect.y + (endY - effect.y) * at;
          this.effectGraphics.lineStyle(echo === 0 ? 2 : 1, color, alpha * (0.74 - echo * 0.13));
          this.effectGraphics.strokeCircle(x, y, 16 - echo * 1.5);
        }
        this.effectGraphics.fillStyle(0xf2fff3, alpha * 0.6);
        this.effectGraphics.fillCircle(endX, endY, 3 + Math.sin(progress * Math.PI) * 7);
      } else if (effect.kind === "shockwave") {
        const direction = Math.atan2((effect.endY ?? effect.y) - effect.y, (effect.endX ?? effect.x) - effect.x);
        const halfArc = Math.acos(TANK_SHOCKWAVE_FORWARD_DOT);
        const radius = effect.radius;
        const left = direction - halfArc;
        const right = direction + halfArc;
        this.effectGraphics.fillStyle(0xffc36f, alpha * 0.13);
        this.effectGraphics.fillTriangle(
          effect.x, effect.y,
          effect.x + Math.cos(left) * radius, effect.y + Math.sin(left) * radius,
          effect.x + Math.cos(right) * radius, effect.y + Math.sin(right) * radius
        );
        this.effectGraphics.lineStyle(3, 0xffd17e, alpha * 0.88);
        this.effectGraphics.lineBetween(effect.x, effect.y, effect.x + Math.cos(left) * radius, effect.y + Math.sin(left) * radius);
        this.effectGraphics.lineBetween(effect.x, effect.y, effect.x + Math.cos(right) * radius, effect.y + Math.sin(right) * radius);
        this.effectGraphics.lineStyle(2, 0xffedbb, alpha * 0.78);
        for (let band = 1; band <= 3; band += 1) {
          this.effectGraphics.beginPath();
          this.effectGraphics.arc(effect.x, effect.y, radius * band / 3, left, right);
          this.effectGraphics.strokePath();
        }
        this.effectGraphics.lineStyle(3, 0xf4e4bb, alpha * 0.84);
        this.effectGraphics.strokeCircle(effect.x, effect.y, 8 + Math.sin(progress * Math.PI) * 13);
      } else if (effect.kind === "scan") {
        const direction = Math.atan2(effect.endY ?? 0, effect.endX ?? 1);
        const halfArc = Math.PI / 4;
        const radius = effect.radius;
        const left = direction - halfArc;
        const right = direction + halfArc;
        this.effectGraphics.fillStyle(0x63e9ff, alpha * 0.12);
        this.effectGraphics.fillTriangle(
          effect.x, effect.y,
          effect.x + Math.cos(left) * radius, effect.y + Math.sin(left) * radius,
          effect.x + Math.cos(right) * radius, effect.y + Math.sin(right) * radius
        );
        this.effectGraphics.lineStyle(1, 0x9bf4ff, alpha * 0.8);
        this.effectGraphics.lineBetween(effect.x, effect.y, effect.x + Math.cos(direction) * radius, effect.y + Math.sin(direction) * radius);
        this.effectGraphics.lineBetween(effect.x, effect.y, effect.x + Math.cos(left) * radius, effect.y + Math.sin(left) * radius);
        this.effectGraphics.lineBetween(effect.x, effect.y, effect.x + Math.cos(right) * radius, effect.y + Math.sin(right) * radius);
        this.effectGraphics.lineStyle(2, 0x7beaff, alpha * 0.86);
        for (let band = 1; band <= 3; band += 1) {
          this.effectGraphics.beginPath();
          this.effectGraphics.arc(effect.x, effect.y, radius * band / 3, left, right);
          this.effectGraphics.strokePath();
        }
        for (let band = 1; band <= 3; band += 1) {
          const bandRadius = radius * (band / 3);
          const left = direction - halfArc;
          const right = direction + halfArc;
          this.effectGraphics.lineStyle(1, 0xb8fbff, alpha * (0.42 - band * 0.07));
          this.effectGraphics.beginPath();
          this.effectGraphics.arc(effect.x, effect.y, bandRadius, left, right);
          this.effectGraphics.strokePath();
        }
        this.effectGraphics.fillStyle(0xd8feff, alpha);
        this.effectGraphics.fillCircle(effect.x, effect.y, 5);
      } else if (effect.kind === "reveal") {
        const wave = 0.5 + Math.sin(snapshot.serverTime / 85) * 0.5;
        const radius = effect.radius + progress * 14;
        this.effectGraphics.fillStyle(0xffd871, alpha * 0.11);
        this.effectGraphics.fillCircle(effect.x, effect.y, radius);
        this.effectGraphics.lineStyle(3, 0xffe184, alpha * 0.9);
        this.effectGraphics.strokeCircle(effect.x, effect.y, radius);
        this.effectGraphics.lineStyle(1, 0xfff0bf, alpha * 0.85);
        this.effectGraphics.strokeCircle(effect.x, effect.y, radius * 0.7);
        for (let spark = 0; spark < 4; spark += 1) {
          const angle = spark * Math.PI / 2 + snapshot.serverTime / 240;
          this.effectGraphics.fillStyle(0xfff2be, alpha * (0.5 + wave * 0.5));
          this.effectGraphics.fillCircle(effect.x + Math.cos(angle) * (radius + 5), effect.y + Math.sin(angle) * (radius + 5), 2.5);
        }
      }
    }
    this.tracers.finishFrame();
    const active = new Set(snapshot.players.map(player => player.id));
    for (const [id, visual] of this.players) {
      if (!active.has(id)) {
        visual.destroy();
        this.players.delete(id);
        this.lastRenderPositions.delete(id);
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
      const ownMoving = player.id === playerId && (this.localInput.moveX !== 0 || this.localInput.moveY !== 0);
      const previousPosition = this.lastRenderPositions.get(player.id);
      const otherMoving = previousPosition !== undefined && Math.hypot(player.x - previousPosition.x, player.y - previousPosition.y) > 1;
      const visual = this.players.get(player.id) ?? new HeroVisual(this, player, player.id === playerId);
      this.players.set(player.id, visual);
      visual.update(player, displayX, displayY, displayAngle, ownMoving || otherMoving, now);
      this.lastRenderPositions.set(player.id, { x: player.x, y: player.y });
    }
    for (const visual of this.players.values()) visual.placeVitals(this.players.values());
    const own = snapshot.players.find(player => player.id === playerId);
    this.feedback.update(snapshot, playerId, now, this.effectGraphics);
    renderSkillBar(snapshot, now);
    const follow = own?.alive
      ? own
      : own && snapshot.players.find(player => player.team === own.team && player.alive);
    if (follow && this.followTargetId !== follow.id) {
      const target = this.players.get(follow.id)?.container;
      if (target) {
        this.followTargetId = follow.id;
        this.cameras.main.startFollow(target, false, 0.12, 0.12);
      }
    }
  }

  private followTargetId: string | null = null;
}

function renderHud(snapshot: BattleSnapshot): void {
  roomStatus.hidden = snapshot.phase !== "lobby";
  if (snapshot.phase === "lobby") {
    const roster = snapshot.players.map(player => {
      const team = player.team === 0 ? '<span class="team-blue">蓝队</span>' : '<span class="team-red">红队</span>';
      const state = player.connected ? "已准备" : "重连中";
      return `${team} · ${escapeHtml(player.name)} · ${HEROES[player.hero].name} · ${state}`;
    }).join("<br>");
    if (roomRoster.innerHTML !== roster) roomRoster.innerHTML = roster;
  }
  heroSwitch.hidden = snapshot.phase !== "roundEnd";
  playerCard.hidden = snapshot.phase === "lobby";
  document.querySelector<HTMLElement>("#controls-hint")!.hidden = snapshot.phase === "lobby" || snapshot.phase === "roundEnd" || snapshot.phase === "matchEnd";
  const score = snapshot.scores;
  const remainMs = snapshot.phase === "countdown"
    ? snapshot.countdownEndsAt - snapshot.serverTime
    : snapshot.roundEndsAt - snapshot.serverTime;
  const seconds = Math.max(0, Math.ceil(remainMs / 1000));
  const scoreMarkup = `<div class="score-team blue-team"><span><small>BLUE TEAM</small><i>${Array.from({ length: 5 }, (_, index) => `<b class="${index < score[0] ? "won" : ""}"></b>`).join("")}</i></span><strong>${score[0]}</strong></div><span class="score-divider">VS</span><div class="score-team red-team"><strong>${score[1]}</strong><span><small>RED TEAM</small><i>${Array.from({ length: 5 }, (_, index) => `<b class="${index < score[1] ? "won" : ""}"></b>`).join("")}</i></span></div>`;
  if (scoreCard.innerHTML !== scoreMarkup) scoreCard.innerHTML = scoreMarkup;
  const clock = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  roundCard.classList.toggle("pregame", snapshot.phase === "lobby" || snapshot.phase === "countdown");
  const roundMarkup = snapshot.phase === "lobby"
    ? `<span>已准备</span><strong>${snapshot.players.filter(p => p.connected).length} / ${MATCH_PLAYERS}</strong><span class="round-clock">满员自动开始</span>`
    : snapshot.phase === "countdown"
      ? `<span>即将开战</span><strong>${seconds}</strong><span class="round-clock">秒后开始</span>`
      : `<span class="round-kicker">ROUND ${String(snapshot.round).padStart(2, "0")}</span><strong>${clock}</strong><span class="round-clock">${phaseLabel(snapshot.phase)}</span>`;
  if (roundCard.innerHTML !== roundMarkup) roundCard.innerHTML = roundMarkup;
  const own = snapshot.players.find(player => player.id === playerId);
  if (own && document.activeElement !== matchHeroSelect) matchHeroSelect.value = own.hero;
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
    const vitals = `${own.hero}/${own.team}/${own.alive}/${own.hp}/${own.maxHp}/${own.shield}`;
    if (vitals === lastVitals) return;
    lastVitals = vitals;
    const hero = HEROES[own.hero];
    const hpRatio = Phaser.Math.Clamp(own.hp / own.maxHp, 0, 1);
    playerCard.classList.toggle("critical-health", own.alive && hpRatio < 0.3);
    const playerMarkup = `<div class="pilot-portrait" style="background-image:url('${heroPortraitUrl(own.hero)}')"></div><div class="pilot-vitals"><div class="pilot-topline"><span>${hero.name}<small>${HERO_UI[own.hero].en}</small></span><i class="team-led team-${own.team}"></i></div><div class="vital-copy"><span>${own.alive ? "生命值" : "已被击倒"}</span><b>${Math.ceil(own.hp)}<small> / ${own.maxHp}</small></b></div><div class="hp-meter"><i style="--hp:${hpRatio * 100}%"></i></div>${own.shield ? `<div class="shield-copy">◈ 护盾 ${Math.ceil(own.shield)} / 150</div>` : ""}</div>`;
    playerCard.innerHTML = playerMarkup;
  }
}

function renderSkillBar(snapshot: BattleSnapshot, now: number): void {
  if (now - lastSkillRenderAt < 80) return;
  lastSkillRenderAt = now;
  const own = snapshot.players.find(player => player.id === playerId);
  skillBar.hidden = !own || snapshot.phase === "lobby";
  if (!own) return;
  const presentation = HERO_PRESENTATION[own.hero];
  const coreMs = Math.max(0, own.abilityCooldownUntil - now);
  const tacticalMs = Math.max(0, own.tacticalCooldownUntil - now);
  const shielding = own.hero === "tank" && own.shield > 0 && own.shieldUntil > now;
  const beacon = snapshot.objects.some(object => object.kind === "beacon" && object.ownerId === own.id && object.expiresAt > now);
  const coreReady = own.hero === "assault" ? own.abilityCharges > 0 : coreMs === 0 || shielding;
  const tacticalReady = tacticalMs === 0 || beacon;
  const locked = !own.alive || snapshot.phase !== "round";
  const entries = [
    { key: "E", name: presentation.ability, ready: coreReady, remaining: coreMs, total: HEROES[own.hero].abilityCooldownMs, active: shielding, detail: own.hero === "assault" ? `${own.abilityCharges}/2 次${coreMs ? ` · ${Math.ceil(coreMs / 1000)}s 恢复` : ""}` : shielding ? "举盾中 · 按 E 收盾" : "核心技能" },
    { key: "Shift", name: presentation.tactical, ready: tacticalReady, remaining: tacticalMs, total: HEROES[own.hero].tacticalCooldownMs, active: beacon, detail: beacon ? "信标已部署 · 再按返回" : "战术技能" },
    { key: "Q", name: presentation.ultimate, ready: !own.ultimateUsed, remaining: 0, total: 1, active: false, detail: own.ultimateUsed ? "下回合恢复" : "每回合一次" }
  ];
  const markup = entries.map((entry, index) => {
    const ready = entry.ready && !locked;
    const state = locked ? "locked" : entry.active ? "active" : ready ? "ready" : entry.remaining > 0 ? "cooling" : "spent";
    const countdown = entry.remaining > 0 && !entry.ready ? (entry.remaining / 1000).toFixed(entry.remaining < 10_000 ? 1 : 0) : "";
    const status = locked ? own.alive ? "回合等待" : "已倒下" : entry.active ? "再次释放" : ready ? "可释放" : countdown ? `${countdown}s` : "已使用";
    const fill = entry.remaining && !ready ? Math.min(100, entry.remaining / entry.total * 100) : 0;
    return `<div class="skill-slot ${state}${index === 2 ? " ultimate-slot" : ""}" data-key="${entry.key}" style="--cooldown:${fill.toFixed(1)}%"><div class="skill-shade"></div><div class="skill-top"><kbd>${entry.key}</kbd><span class="skill-glyph">${skillIcon(own.hero, index)}</span><strong class="skill-countdown">${status}</strong></div><b class="skill-name">${entry.name}</b><small>${entry.detail}</small><i class="skill-status-dot"></i></div>`;
  }).join("");
  if (skillBar.innerHTML !== markup) skillBar.innerHTML = markup;
}

function phaseLabel(phase: BattleSnapshot["phase"]): string {
  return ({ lobby: "大厅", countdown: "准备", round: "进行中", roundEnd: "回合结束", matchEnd: "比赛结束" })[phase];
}

localButton.addEventListener("click", () => {
  practiceDialog.showModal();
  difficultyButtons.find(button => button.dataset.difficulty === localBotDifficulty)?.focus();
});
document.querySelector<HTMLButtonElement>("#close-practice")!.addEventListener("click", () => practiceDialog.close());
for (const button of difficultyButtons) {
  button.addEventListener("click", () => {
    localBotDifficulty = button.dataset.difficulty as BotDifficulty;
    practiceDialog.close();
    enterLocal();
  });
}
document.querySelector<HTMLButtonElement>("#play-online")!.addEventListener("click", () => { void enterOnline(); });
document.querySelector<HTMLButtonElement>("#copy-room")!.addEventListener("click", async () => {
  const code = arena?.room.roomCode ?? room?.roomId;
  if (!code) return;
  try {
    await navigator.clipboard.writeText(code);
    setEvent("房间码已复制");
  } catch {
    setEvent(`房间码：${code}`);
  }
});
matchHeroSelect.addEventListener("change", () => {
  const hero = matchHeroSelect.value as HeroId;
  selectHero(hero);
  persistLoadout();
  if (mode === "local") simulation?.changeHero(playerId, hero);
  else if (arena) arena.changeHero(hero);
  else if (room) room.send("hero", hero);
});

void playerHero;
