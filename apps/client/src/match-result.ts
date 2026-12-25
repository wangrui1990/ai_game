import { HEROES, type BattleSnapshot, type MatchResult } from "@ai-game/shared";
import { heroPortraitUrl } from "./ui-art";
import "./match-result.css";

const dialog = document.querySelector<HTMLDialogElement>("#match-result")!;
const title = dialog.querySelector<HTMLElement>("#result-title")!;
const info = dialog.querySelector<HTMLElement>("#result-info")!;
const rounds = dialog.querySelector<HTMLOListElement>("#result-rounds")!;
const roster = dialog.querySelector<HTMLTableSectionElement>("#result-roster")!;
const againInfo = dialog.querySelector<HTMLElement>("#result-rematch-info")!;

dialog.addEventListener("cancel", event => event.preventDefault());

function playerRow(player: MatchResult["players"][number], viewerId: string) {
  const row = document.createElement("tr");
  row.dataset.team = String(player.team);
  row.classList.toggle("self", player.id === viewerId);
  const label = document.createElement("th");
  label.scope = "row";
  const fighter = document.createElement("div");
  fighter.className = "result-player";
  const image = document.createElement("img");
  image.src = heroPortraitUrl(player.hero);
  image.alt = "";
  const identity = document.createElement("div");
  const name = document.createElement("b");
  name.textContent = player.name;
  name.title = player.name;
  const hero = document.createElement("small");
  hero.textContent = (player.team === 0 ? "蓝队" : "红队") + " · " + HEROES[player.hero].name;
  identity.append(name, hero);
  fighter.append(image, identity);
  if (player.id === viewerId || player.bot) {
    const badge = document.createElement("span");
    badge.textContent = player.bot ? "AI" : "你";
    fighter.append(badge);
  }
  label.append(fighter);
  row.append(label);
  for (const number of [player.kills, player.deaths, player.damage, player.healing, player.blocked, player.rescues]) {
    row.insertCell().textContent = String(number);
  }
  return row;
}

export function showMatchResult(snapshot: BattleSnapshot, playerId: string, mode: string, online: boolean) {
  if (dialog.open) return;
  const result = snapshot.result;
  const own = snapshot.players.find(p => p.id === playerId);
  const [blue, red] = snapshot.scores;
  const winner = blue === red ? null : blue > red ? 0 : 1;
  const won = own?.team === winner;
  dialog.dataset.outcome = winner === null ? "draw" : won ? "win" : "loss";
  title.textContent = winner === null ? "平局" : won ? "胜利" : "战败";
  dialog.querySelector("#result-blue")!.textContent = String(blue);
  dialog.querySelector("#result-red")!.textContent = String(red);
  const seconds = result ? Math.floor(result.durationMs / 1000) : 0;
  const time = result ? " · " + Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0") : "";
  const finish = snapshot.control?.finish;
  const reason = finish ? { domination: "压制结算", points: "据点达标", time: "时间到", draw: "同分" }[finish] : (blue + red) + " 回合";
  info.textContent = mode + " · " + reason + time;
  againInfo.textContent = online ? "再来一局将重新匹配" : "沿用当前难度，重新选择英雄";
  dialog.querySelector<HTMLElement>(".result-history")!.hidden = !result || snapshot.mode === "5v5";
  dialog.querySelector<HTMLElement>(".result-table")!.hidden = !result;
  rounds.replaceChildren();
  roster.replaceChildren();
  if (result) {
    for (const [index, team] of result.roundWinners.entries()) {
      const tile = document.createElement("li");
      tile.dataset.team = String(team);
      tile.textContent = String(index + 1);
      tile.title = "第 " + (index + 1) + " 回合 · " + (team === 0 ? "蓝队" : "红队") + "获胜";
      tile.setAttribute("aria-label", tile.title);
      rounds.append(tile);
    }
    const players = [...result.players].sort((a, b) => a.team - b.team || b.kills - a.kills || b.damage - a.damage);
    roster.append(...players.map(player => playerRow(player, playerId)));
  }
  dialog.showModal();
  dialog.querySelector(".result-body")!.scrollTop = 0;
}

export function bindResultActions(onExit: (again: boolean) => void) {
  function choose(again: boolean) {
    if (!dialog.open) return;
    dialog.close();
    onExit(again);
  }
  dialog.querySelector("#result-home")!.addEventListener("click", () => choose(false));
  dialog.querySelector("#result-again")!.addEventListener("click", () => choose(true));
}
