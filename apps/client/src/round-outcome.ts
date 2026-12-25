import { ROUND_OUTCOME_MS, type BattleSnapshot } from "@ai-game/shared";
import "./round-outcome.css";

const dialog = document.querySelector<HTMLDialogElement>("#round-outcome")!;
const title = dialog.querySelector<HTMLElement>("#outcome-title")!;
const round = dialog.querySelector<HTMLElement>("#outcome-round")!;
const scores = dialog.querySelector<HTMLElement>("#outcome-scores")!;
const sides = ([0, 1] as const).map(team => {
  const side = scores.querySelector<HTMLElement>(`[data-team="${team}"]`)!;
  return {
    team,
    side,
    before: side.querySelector<HTMLElement>(".outcome-before")!,
    after: side.querySelector<HTMLElement>(".outcome-after")!
  };
});

let roundKey = "";
let finishTimer: number | undefined;

function close(): void {
  window.clearTimeout(finishTimer);
  finishTimer = undefined;
  if (dialog.open) dialog.close();
}

export function updateRoundOutcome(
  snapshot: BattleSnapshot, playerId: string, receivedAt: number, onFinish: () => void
): boolean {
  if (snapshot.mode === "5v5" || (snapshot.phase !== "roundEnd" && snapshot.phase !== "matchEnd")) {
    if (dialog.open) close();
    return false;
  }

  // Older room servers only reserve time for hero selection on ordinary rounds.
  const endsAt = snapshot.roundOutcomeEndsAt ??
    (snapshot.phase === "matchEnd" ? snapshot.serverTime + ROUND_OUTCOME_MS : snapshot.serverTime);
  const remaining = Math.min(ROUND_OUTCOME_MS, receivedAt + endsAt - snapshot.serverTime - performance.now());
  const key = `${snapshot.phase}:${snapshot.round}:${snapshot.roundEndsAt}`;
  if (roundKey === key) {
    if (dialog.open && remaining <= 0) close();
    return dialog.open;
  }
  if (dialog.open) close();
  if (remaining <= 0) return false;

  const own = snapshot.players.find(player => player.id === playerId);
  if (!own) return false;

  roundKey = key;
  const [blue, red] = snapshot.scores;
  const winner = snapshot.roundWinner === undefined && snapshot.phase === "matchEnd"
    ? blue > red ? 0 : 1
    : snapshot.roundWinner;
  const draw = winner == null;
  const won = winner === own.team;
  dialog.dataset.outcome = draw ? "draw" : won ? "win" : "loss";
  dialog.dataset.team = String(own.team);
  round.textContent = `第 ${snapshot.round} 回合`;
  title.textContent = draw ? "回合平局" : won ? "回合胜利" : "回合失利";
  scores.setAttribute("aria-label", `蓝队 ${blue} 比红队 ${red}`);

  for (const { team, side, before, after } of sides) {
    const score = snapshot.scores[team];
    const scored = winner === team;
    side.classList.toggle("scored", scored);
    before.textContent = String(Math.max(0, score - Number(scored)));
    after.textContent = String(score);
  }

  dialog.style.setProperty("--outcome-duration", `${ROUND_OUTCOME_MS}ms`);
  dialog.style.setProperty("--outcome-delay", `${remaining - ROUND_OUTCOME_MS}ms`);
  dialog.showModal();
  // The final result can arrive in a single frame with no later snapshot.
  finishTimer = window.setTimeout(() => {
    close();
    onFinish();
  }, remaining);
  return true;
}

export function resetRoundOutcome(): void {
  close();
  roundKey = "";
}

dialog.addEventListener("cancel", event => event.preventDefault());
