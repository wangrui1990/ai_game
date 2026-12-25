import { CONTROL, DEFAULT_MATCH_MODE, HEROES, INTERMISSION_MS, isPickingHeroes, isFrontline, isSupport, type BattleSnapshot, type HeroId, type MatchMode } from "@ai-game/shared";
import { HERO_UI, heroPortraitUrl } from "./ui-art";
import { previewSkillKey, showSkillGuide } from "./skill-guide";
import "./round-break.css";

const dialog = document.querySelector<HTMLDialogElement>("#round-break")!;
const title = dialog.querySelector<HTMLElement>("#round-title")!;
const summary = dialog.querySelector<HTMLElement>("#round-summary")!;
const seconds = dialog.querySelector<HTMLElement>("#break-seconds")!;
const progress = dialog.querySelector<SVGCircleElement>("#break-progress")!;
const grid = dialog.querySelector<HTMLElement>("#break-heroes")!;
const self = dialog.querySelector<HTMLElement>("#break-self")!;
const squad = dialog.querySelector<HTMLElement>("#break-squad")!;
const duo = dialog.querySelector<HTMLElement>(".break-ally")!;
let lineup = "";
const allyName = dialog.querySelector<HTMLElement>("#break-name")!;
const allyPortrait = dialog.querySelector<HTMLImageElement>("#break-portrait")!;
const allyPick = dialog.querySelector<HTMLElement>("#break-pick")!;
const allyReady = dialog.querySelector<HTMLElement>("#break-ally-ready")!;
const readyButton = dialog.querySelector<HTMLButtonElement>("#break-ready")!;
const readyLabel = dialog.querySelector<HTMLElement>("#break-ready-label")!;
const readyCount = dialog.querySelector<HTMLElement>("#break-ready-count")!;
const readyHint = dialog.querySelector<HTMLElement>("#break-ready-hint")!;
const heroes = Object.keys(HEROES) as HeroId[];
let selected: HeroId | undefined;
let mode: MatchMode = DEFAULT_MATCH_MODE;
let teammate: HeroId | undefined;
let deadline = 0;
let phaseEndsAt = 0;
let lastSecond = -1;
let lastPercent = -1;

function highlight(hero: HeroId) {
  selected = hero;
  self.textContent = HEROES[hero].name;
  dialog.style.setProperty("--hero-accent", HERO_UI[hero].color);
  showSkillGuide(hero, mode, dialog);
  for (const card of Array.from(grid.children)) {
    card.setAttribute("aria-pressed", String(card.getAttribute("data-hero") === hero));
  }
}

function focusSelectedHero() {
  if (!grid.inert) grid.querySelector<HTMLButtonElement>('[aria-pressed="true"]')!.focus({ preventScroll: true });
}

function showReady(ready: boolean) {
  if (readyButton.getAttribute("aria-pressed") === String(ready)) return;
  readyButton.setAttribute("aria-pressed", String(ready));
  readyLabel.textContent = ready ? "取消准备" : "准备";
  readyHint.textContent = ready ? "已准备，等待其他玩家" : "全员准备后立即开战";
}

export function bindRoundChoices(send: (hero: HeroId, ready: boolean) => void) {
  function choose(hero: HeroId) {
    if (!dialog.open || performance.now() >= deadline || selected === hero) return;
    // Keep the player's latest click highlighted while older snapshots arrive.
    highlight(hero);
    showReady(false);
    send(hero, false);
  }
  readyButton.addEventListener("click", () => {
    if (!dialog.open || !selected || performance.now() >= deadline) return;
    send(selected, readyButton.getAttribute("aria-pressed") !== "true");
  });
  heroes.forEach((hero, index) => {
    const card = document.createElement("button");
    card.type = "button";
    card.dataset.hero = hero;
    card.style.setProperty("--hero-tint", HERO_UI[hero].color);
    card.innerHTML = `<kbd>${index + 1}</kbd><img alt="" draggable="false" src="${heroPortraitUrl(hero)}"/>
      <b>${HEROES[hero].name}</b><small>${HERO_UI[hero].style}</small><i aria-hidden="true">✓</i>`;
    card.addEventListener("click", () => choose(hero));
    grid.append(card);
  });
  dialog.addEventListener("cancel", event => event.preventDefault());
  dialog.addEventListener("keydown", event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
    const hero = heroes[Number(event.key) - 1];
    if (hero) {
      choose(hero);
      focusSelectedHero();
    } else previewSkillKey(event.key);
  });
}

export function updateRoundBreak(snapshot: BattleSnapshot, playerId: string, receivedAt: number) {
  if (!isPickingHeroes(snapshot.phase)) {
    if (dialog.open) dialog.close();
    return;
  }
  const own = snapshot.players.find(p => p.id === playerId);
  if (!own) return;
  mode = snapshot.mode;
  const allies = snapshot.players.filter(p => p.team === own.team && p.id !== playerId);
  const ally = allies[0];
  const end = receivedAt + snapshot.roundEndsAt - snapshot.serverTime;
  if (!dialog.open || phaseEndsAt !== snapshot.roundEndsAt) {
    const opening = !dialog.open;
    phaseEndsAt = snapshot.roundEndsAt;
    deadline = end;
    lastSecond = lastPercent = -1;
    const draw = snapshot.roundWinner === null;
    const verdict = draw ? "平局" : snapshot.roundWinner === undefined ? "结束" :
      snapshot.roundWinner === own.team ? "胜利" : "战败";
    const first = snapshot.phase === "heroSelect";
    summary.textContent = first ? "首回合 · 准备阶段" : `第 ${snapshot.round} 回合 · ${verdict}`;
    title.textContent = mode === "5v5" ? "据点争夺 · 选择英雄" : first ? "选择首回合英雄" : draw ? "选择重赛英雄" : "选择下一回合英雄";
    dialog.dataset.team = String(own.team);
    const control = mode === "5v5";
    dialog.classList.toggle("control-mode", control);
    dialog.querySelector("#break-blue")!.textContent = control ?
      `独占 ${CONTROL.capture / 1000} 秒夺点\n金色争夺时停分` : String(snapshot.scores[0]);
    dialog.querySelector("#break-red")!.textContent = control ?
      `${Math.floor(CONTROL.finish / 60000)}:${String(CONTROL.finish / 1000 % 60).padStart(2, "0")} 后达 ${CONTROL.target} 分\n${CONTROL.regulation / 60000} 分钟比积分` : String(snapshot.scores[1]);
    highlight(own.hero);
    if (opening) dialog.showModal();
    tickRoundClock();
    focusSelectedHero();
  } else {
    // Match the room clock without adding time when a packet arrives late.
    deadline = Math.min(deadline, end);
  }

  const large = snapshot.mode === "5v5";
  squad.hidden = !large;
  duo.hidden = large;
  if (large) {
    const picks = [own, ...allies].map(p => p.hero);
    const missing = [!picks.some(isFrontline) && "前排", !picks.some(isSupport) && "辅助"].filter(Boolean);
    const advice = missing.length ? "建议补充" + missing.join("、") : "前排与辅助已就位";
    if (summary.textContent !== advice) summary.textContent = advice;
    const key = JSON.stringify(allies.map(p => [p.name, p.hero, p.connected, p.roundReady]));
    if (key !== lineup) {
      lineup = key;
      squad.replaceChildren(...allies.map(p => {
        const slot = document.createElement("span");
        const portrait = new Image();
        portrait.src = heroPortraitUrl(p.hero);
        portrait.alt = "";
        const name = document.createElement("small");
        name.textContent = p.name;
        const pick = document.createElement("b");
        pick.textContent = p.connected ? HEROES[p.hero].name : "离线";
        slot.title = p.name + " · " + pick.textContent + (p.roundReady ? " 已准备" : " 未准备");
        slot.dataset.ready = String(!!p.roundReady);
        slot.append(portrait, name, pick);
        return slot;
      }));
    }
  }
  const name = ally?.name ?? "";
  if (allyName.textContent !== name) allyName.textContent = name;
  const hero = ally?.connected ? ally.hero : undefined;
  if (hero !== teammate) {
    teammate = hero;
    allyPortrait.hidden = !hero;
    if (hero) allyPortrait.src = heroPortraitUrl(hero);
  }
  const pick = hero ? HEROES[hero].name : ally ? "重连中" : "暂无队友";
  if (allyPick.textContent !== pick) allyPick.textContent = pick;
  const hideCheck = !ally?.roundReady;
  if (allyReady.hidden !== hideCheck) allyReady.hidden = hideCheck;

  showReady(own.roundReady === true && own.hero === selected);
  const status = snapshot.roundReady;
  const count = status ? `${status.count}/${status.total}` : "";
  if (readyCount.textContent !== count) readyCount.textContent = count;
  if (readyButton.hidden !== !status) readyButton.hidden = !status;
}

// The simulation continues during the break. Interpolate between online frames.
export function tickRoundClock() {
  if (!dialog.open) return;
  const remaining = Math.max(0, deadline - performance.now());
  const value = Math.ceil(remaining / 1000);
  if (value !== lastSecond) {
    lastSecond = value;
    seconds.textContent = String(value);
    dialog.classList.toggle("urgent", value <= 3);
    grid.inert = value === 0;
    readyButton.disabled = value === 0;
  }
  const percent = Math.min(100, Math.ceil(100 * remaining / INTERMISSION_MS));
  if (percent !== lastPercent) {
    progress.style.strokeDashoffset = String(100 - percent);
    lastPercent = percent;
  }
}
