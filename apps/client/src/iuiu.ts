import { createGameClient, type AuthSession, type GameClientConfig, type ScoreRunToken } from "@iuiu-game/sdk";
import { createGameUIController, mountGameOverlay, type GameOverlayController } from "@iuiu-game/ui";
import { isHeroId, MATCH_WINS, type BattleSnapshot, type BotDifficulty, type HeroId } from "@ai-game/shared";

declare const __IUIU_PUBLIC__: GameClientConfig;
declare global {
  interface Window {
    iuiu?: { getSession?: () => Promise<AuthSession | null> };
  }
}

type Settings = { hero: HeroId; difficulty: BotDifficulty; name: string };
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

export function enableInvites(roomCode: string) {
  const root = document.querySelector<HTMLElement>("#invite-friends")!;
  const load = document.querySelector<HTMLButtonElement>("#load-friends")!;
  const target = document.querySelector<HTMLSelectElement>("#invite-target")!;
  const send = document.querySelector<HTMLButtonElement>("#send-invite")!;
  const status = document.querySelector<HTMLElement>("#invite-feedback")!;
  root.hidden = false;
  load.onclick = async () => {
    load.disabled = true;
    try {
      const friends = await (await platform).friends.list();
      target.replaceChildren(...friends.map(friend => new Option(friend.displayName, friend.playerId)));
      send.hidden = target.hidden = !friends.length;
      status.textContent = friends.length ? "" : "先在社交面板添加好友，再发送邀请。";
      if (friends.length) load.textContent = "刷新";
    } catch {
      status.textContent = "暂时无法加载好友，请稍后重试。";
    } finally { load.disabled = false; }
  };
  send.onclick = async () => {
    if (!target.value) return;
    send.disabled = true;
    try {
      const result = await (await platform).push.notifyFriend(target.value, {
        roomCode, message: `来灰盒战场一起组队，房间码 ${roomCode}`
      });
      status.textContent = result.delivered ? "已发送房间邀请" : "好友未收到通知，可直接分享房间码。";
    } catch {
      status.textContent = "发送失败，请检查好友关系或分享房间码。";
    } finally { send.disabled = false; }
  };
}

export async function restoreSettings(apply: (settings: Settings | null, profileName?: string) => void) {
  const game = await platform;
  const { player } = await game.auth.ensureSession();
  const { data } = await game.storage.get<Settings>("arena");
  const valid = data && isHeroId(data.hero) && typeof data.name === "string" &&
    ["easy", "normal", "hard"].includes(data.difficulty);
  apply(valid ? data : null, player.displayName);
}

export async function saveSettings(settings: Settings) {
  const game = await platform;
  await game.storage.set("arena", settings);
}

let run: Promise<ScoreRunToken | null> | undefined;
let submitted = false;

export function scoreMatch(snapshot: BattleSnapshot, playerId: string, notice: (message: string) => void): void {
  if (snapshot.phase === "lobby") {
    run = undefined;
    submitted = false;
    return;
  }
  if (!run && (snapshot.phase === "countdown" || snapshot.phase === "round")) {
    run = platform.then(game => game.leaderboards.startRun("global")).catch(() => null);
  }
  if (snapshot.phase !== "matchEnd" || submitted || !run) return;
  const own = snapshot.players.find(player => player.id === playerId);
  if (!own || Math.max(...snapshot.scores) !== MATCH_WINS) return;
  submitted = true;
  const won = snapshot.scores[own.team];
  const lost = snapshot.scores[1 - own.team];
  const score = won * 200 + (won === MATCH_WINS ? (MATCH_WINS - lost) * 20 : 0);
  void Promise.all([platform, run]).then(async ([game, signed]) => {
    if (!signed) throw new Error("No signed run");
    const result = await game.leaderboards.submit("global", score, {
      runToken: signed.token, metadata: { won, lost, hero: own.hero }
    });
    if (!result.accepted) throw new Error("Score rejected");
    notice(`已提交全球榜 · ${score} 分`);
    void overlay?.refreshLeaderboard().catch(() => {});
  }).catch(() => notice("本场成绩未同步到全球榜"));
}
