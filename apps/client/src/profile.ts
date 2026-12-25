import { platform } from "./iuiu";

const adjectives = ["星河", "银翼", "雾海", "逐光", "晴空", "流萤", "云端", "霜月", "暮光", "晨曦", "极昼", "微风"];
const nouns = ["白鹭", "旅人", "信使", "渡鸦", "飞鱼", "鲸鱼", "游侠", "飞鸟", "灯塔", "航标", "山雀", "雨燕"];
const storageKey = "greybox-arena:profile";

function randomNickname() {
  return adjectives[Math.floor(Math.random() * adjectives.length)] +
    nouns[Math.floor(Math.random() * nouns.length)] + (10 + Math.floor(Math.random() * 90));
}

type Profile = { name: string; playerId?: string; pending?: boolean };
const sanitize = (name: unknown) => typeof name === "string" ? name.replace(/[<>\p{Cc}]/gu, "").trim().slice(0, 14) : "";
const isDefault = (name: string) => !name || name === "玩家" || /^Player-[\da-z]+$/i.test(name);

function readProfile(): Profile {
  try {
    const saved: Profile | null = JSON.parse(localStorage.getItem(storageKey) ?? "null");
    const name = sanitize(saved?.name);
    if (!isDefault(name)) return { ...saved, name };
  } catch {
    // Private browser contexts can block storage.
  }
  return { name: randomNickname() };
}

let profile = readProfile();
function cache(next: Profile) {
  profile = next;
  try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* Memory fallback. */ }
}
cache(profile);

let syncing: Promise<void> | undefined;
let initialized = false;

function syncProfile(): Promise<void> {
  if (syncing) return syncing;
  if (initialized && !profile.pending) return Promise.resolve();
  const current = profile;
  const run = async () => {
    const game = await platform;
    const { player } = await game.auth.ensureSession({ displayName: current.name });
    const me = await game.auth.getMe();
    const accountName = sanitize(me.displayName);
    let name = accountName;
    if ((current.pending && (!current.playerId || current.playerId === player.id)) ||
      (me.isGuest && isDefault(accountName))) {
      // Migrate the old in-game callsign for guests who had customized it.
      const legacy = !current.pending && !current.playerId
        ? await game.storage.get<{ name?: string }>("arena").catch(() => null) : null;
      const oldName = sanitize(legacy?.data?.name);
      const nextName = !isDefault(oldName) ? oldName : current.name;
      name = sanitize((await game.auth.updateProfile({ displayName: nextName })).displayName) || nextName;
    }
    if (profile === current) cache({ name: isDefault(name) ? current.name : name, playerId: me.id });
    initialized = true;
  };
  syncing = run().finally(() => { syncing = undefined; });
  return syncing;
}

export function nickname(): string { return profile.name; }

export async function onlineNickname(): Promise<string> {
  if (!initialized || profile.pending) {
    // Identity sync may be delayed. Matchmaking can use the cached nickname.
    let timer: number | undefined;
    try {
      const syncLatest = async () => {
        const current = profile;
        await syncProfile();
        if (profile === current && profile.pending) await syncProfile();
      };
      await Promise.race([syncLatest(), new Promise<void>(resolve => { timer = window.setTimeout(resolve, 4000); })]);
    } catch {
      // The online room connection will independently check auth.
    } finally { clearTimeout(timer); }
  }
  return nickname();
}

const dialog = document.querySelector<HTMLDialogElement>("#profile-dialog")!;
const input = dialog.querySelector<HTMLInputElement>("#profile-name")!;
const status = dialog.querySelector<HTMLElement>("#profile-status")!;
const save = dialog.querySelector<HTMLButtonElement>("#save-profile")!;
const random = dialog.querySelector<HTMLButtonElement>("#random-name")!;

document.querySelector("#open-profile")!.addEventListener("click", () => {
  input.value = nickname();
  const shown = input.value;
  status.textContent = profile.pending ? "昵称已存到本机，等待同步" : "";
  dialog.showModal();
  void syncProfile().then(() => {
    if (dialog.open && input.value === shown) input.value = nickname();
  }).catch(() => undefined);
});
document.querySelector("#close-profile")!.addEventListener("click", () => dialog.close());
random.addEventListener("click", () => { input.value = randomNickname(); });
dialog.querySelector("form")!.addEventListener("submit", async event => {
  event.preventDefault();
  const name = sanitize(input.value);
  if (!name || save.disabled) {
    status.textContent = "请输入昵称";
    return;
  }
  cache({ ...profile, name, pending: true });
  input.value = name;
  input.readOnly = save.disabled = random.disabled = true;
  status.textContent = "已保存到本机，正在同步…";
  await onlineNickname();
  status.textContent = profile.pending ? "昵称已存到本机，联网后同步" : "昵称已保存";
  input.readOnly = save.disabled = random.disabled = false;
});

void syncProfile().catch(() => undefined);
