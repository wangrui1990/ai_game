import { touchLayout } from "./touch-controls";

const portrait = window.matchMedia("(orientation: portrait)");
const installed = window.matchMedia("(display-mode: standalone), (display-mode: fullscreen)");
const gate = document.querySelector<HTMLDialogElement>("#orientation-gate")!;
const toggleButtons = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-mobile-fullscreen]"));
const retry = document.querySelector<HTMLButtonElement>("#orientation-retry")!;
const hint = document.querySelector<HTMLElement>("#orientation-hint")!;

export const mobilePortrait = () => touchLayout() && portrait.matches;
const fullscreen = () => !!document.fullscreenElement ||
  installed.matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

function syncDisplay() {
  if (!gate.isConnected) return;
  const blocked = mobilePortrait();
  document.documentElement.classList.toggle("mobile-portrait", blocked);
  if (blocked && !gate.open) {
    hint.textContent = "请将手机横过来。支持自动旋转的浏览器也可点击下方按钮。";
    gate.showModal();
    document.dispatchEvent(new Event("mobileportrait"));
  } else if (!blocked && gate.open) gate.close();
  for (const button of toggleButtons) {
    button.hidden = !touchLayout() || blocked || fullscreen() || !document.fullscreenEnabled;
  }
}

// A new round or the results panel may open a native modal during rotation.
// Keep the orientation prompt above those dialogs without closing them.
const modals = new MutationObserver(records => {
  if (!gate.isConnected || !gate.open || !mobilePortrait() ||
    !records.some(({ target }) => (target as HTMLDialogElement).open)) return;
  gate.close();
  gate.showModal();
});
for (const dialog of Array.from(document.querySelectorAll("#app dialog"))) {
  modals.observe(dialog, { attributes: true, attributeFilter: ["open"] });
}

let requesting = false;
export async function enterMobileFullscreen(): Promise<void> {
  if (!touchLayout() || requesting) return;
  requesting = true;
  try {
    if (!fullscreen() && document.fullscreenEnabled && navigator.userActivation?.isActive !== false) {
      await document.documentElement.requestFullscreen({ navigationUI: "hide" });
    }
    const orientation = screen.orientation as (ScreenOrientation & { lock?: (mode: "landscape") => Promise<void> }) | undefined;
    if (fullscreen()) await orientation?.lock?.("landscape");
  } catch {
    // iOS Safari and restrictive iframe hosts may require manual rotation.
  } finally {
    requesting = false;
    syncDisplay();
    if (mobilePortrait()) hint.textContent = "请关闭手机的方向锁定，然后手动转为横屏。";
  }
}

gate.addEventListener("cancel", event => event.preventDefault());
retry.addEventListener("click", () => { void enterMobileFullscreen(); });
for (const button of toggleButtons) button.addEventListener("click", () => { void enterMobileFullscreen(); });
portrait.addEventListener("change", syncDisplay);
installed.addEventListener("change", syncDisplay);
document.addEventListener("fullscreenchange", syncDisplay);
document.addEventListener("touchlayout", syncDisplay);
syncDisplay();
