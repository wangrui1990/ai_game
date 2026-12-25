import { createGameClient, type AuthSession, type GameClientConfig, type ScoreRunToken } from "@iuiu-game/sdk";
import { createGameUIController, mountGameOverlay, type GameOverlayController } from "@iuiu-game/ui";
import { MATCH_WINS, type BattleSnapshot, type BotDifficulty } from "@ai-game/shared";

declare const __IUIU_PUBLIC__: GameClientConfig;
declare global {
  interface Window {
    iuiu?: { getSession?: () => Promise<AuthSession | null> };
  }
}

type Settings = { difficulty: BotDifficulty };
let overlay: GameOverlayController | undefined;

async function connect() {
  // Hosted pages own the overlay and can supply the platform's current player.
  const hosted = window.iuiu;
  const session = await hosted?.getSession?.().catch(() => null);
  const game = createGameClient({
    ...__IUIU_PUBLIC__,
    initialSession: session?.player?.projectId === __IUIU_PUBLIC__.projectId ? session : undefined
  });
  if (!hosted) {
    const controller = createGameUIController(game, { locale: "zh-CN", autoEnsureSession: false });
    const pushOptions = { serviceWorkerUrl: new URL("./iuiu-sw.js", location.href).href, tags: ["arena"] };
    overlay = mountGameOverlay(game, {
      position: "top-right", leaderboardBoard: "global", locale: "zh-CN",
      tabs: ["profile", "leaderboard", "friends"],
      themeTokens: { accent: "#ff9867", radius: "10px", surface: "#14263a" },
      controller: {
        ...controller,
        // Web Push requires a same-origin worker. Permission is requested on click only.
        enablePush: () => controller.enablePush(pushOptions)
      }
    });
  }
  return game;
}

export const platform = connect();

export async function restoreSettings(): Promise<BotDifficulty | undefined> {
  const game = await platform;
  const { data } = await game.storage.get<Settings>("arena");
  const difficulty = data?.difficulty;
  if (difficulty === "easy" || difficulty === "normal" || difficulty === "hard") return difficulty;
}

export async function saveSettings(difficulty: BotDifficulty): Promise<void> {
  const game = await platform;
  await game.storage.patch("arena", { difficulty });
}

let run: Promise<ScoreRunToken | null> | undefined;
let submitted = false;

export function resetScoreMatch(): void {
  run = undefined;
  submitted = false;
}

export function scoreMatch(snapshot: BattleSnapshot, playerId: string, notice: (message: string) => void): void {
  if (snapshot.phase === "lobby") {
    resetScoreMatch();
    return;
  }
  if (!run && snapshot.phase === "round") {
    run = platform.then(game => game.leaderboards.startRun("global")).catch(() => null);
  }
  if (snapshot.phase !== "matchEnd" || submitted || !run) return;
  const own = snapshot.players.find(player => player.id === playerId);
  if (!own || (snapshot.mode === "2v2" && Math.max(...snapshot.scores) !== MATCH_WINS)) return;
  submitted = true;
  const won = snapshot.scores[own.team];
  const lost = snapshot.scores[1 - own.team];
  // Keep both modes on the existing 0–1100 point leaderboard scale.
  const score = snapshot.mode === "5v5" ?
    won === lost ? 800 : won > lost ? 1000 + Math.round(100 * (won - lost) / won) : Math.round(800 * won / lost)
    : won * 200 + (won === MATCH_WINS ? (MATCH_WINS - lost) * 20 : 0);
  void Promise.all([platform, run]).then(async ([game, signed]) => {
    if (!signed) throw new Error("No signed run");
    const result = await game.leaderboards.submit("global", score, {
      runToken: signed.token, metadata: { won, lost, hero: own.hero, mode: snapshot.mode }
    });
    if (!result.accepted) throw new Error("Score rejected");
    notice(`已提交全球榜 · ${score} 分`);
    void overlay?.refreshLeaderboard().catch(() => {});
  }).catch(() => notice("本场成绩未同步到全球榜"));
}
