import { ARENAS, MODES, activeBarrier, type BattleSnapshot } from "@ai-game/shared";

const map = document.querySelector<HTMLCanvasElement>("#tactical-map")!;
const ctx = map.getContext("2d")!;
let lastDraw = 0;

export function drawTacticalMap(snapshot: BattleSnapshot, viewer: string) {
  map.hidden = snapshot.phase !== "round" || snapshot.mode !== "5v5";
  if (map.hidden || performance.now() - lastDraw < 90) return;
  lastDraw = performance.now();
  const arena = ARENAS[MODES[snapshot.mode].map];
  ctx.setTransform(map.width / arena.width, 0, 0, map.height / arena.height, 0, 0);
  ctx.clearRect(0, 0, arena.width, arena.height);
  for (const r of arena.covers) {
    const hull = r.x === 0 || r.y === 0 || r.x + r.width === arena.width || r.y + r.height === arena.height;
    ctx.fillStyle = hull ? "#314457" : r.kind === "high" ? "#c4d8ea" : "#ffc966";
    ctx.fillRect(r.x, r.y, r.width, r.height);
  }
  for (const object of snapshot.objects) {
    const r = activeBarrier(object, snapshot.serverTime);
    if (!r) continue;
    ctx.fillStyle = object.kind === "gate" ? "#ff9465" : "#f9c98c";
    ctx.fillRect(r.x, r.y, r.width, r.height);
  }
  for (const pit of arena.pits) {
    ctx.fillStyle = "#030711";
    ctx.strokeStyle = "#ff643d";
    ctx.lineWidth = 18;
    ctx.fillRect(pit.x, pit.y, pit.width, pit.height);
    ctx.strokeRect(pit.x, pit.y, pit.width, pit.height);
  }
  for (const [i, pack] of arena.packs.entries()) {
    const r = pack.size === "large" ? 65 : 44;
    ctx.fillStyle = snapshot.packReadyAt[i] > snapshot.serverTime ? "#476768" : "#73ffd1";
    ctx.fillRect(pack.x-r, pack.y-14, r*2, 28);
    ctx.fillRect(pack.x-14, pack.y-r, 28, r*2);
  }
  for (const p of snapshot.players) {
    if (!p.alive) continue;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fillStyle = p.team ? "#ff7169" : "#42d7ff";
    ctx.lineWidth = 10;
    ctx.strokeStyle = "#0c2231";
    ctx.beginPath();
    if (p.id === viewer) {
      ctx.rotate(p.aimAngle);
      ctx.strokeStyle = "#fff";
      ctx.moveTo(90, 0);
      ctx.lineTo(-50, 58);
      ctx.lineTo(-25, 0);
      ctx.lineTo(-50, -58);
    } else ctx.arc(0, 0, 43, 0, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
