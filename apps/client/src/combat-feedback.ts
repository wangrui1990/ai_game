import Phaser from "phaser";
import { WEAPON_NAMES, type BattleSnapshot, type CombatFeedback, type HeroId, type PlayerSnapshot, type Vec2 } from "@ai-game/shared";
import { KillFeed } from "./kill-feed";
import { gameAudio } from "./audio";

const muzzleColors: Record<HeroId, number> = { assault: 0x80efff, tank: 0xffc857, disruptor: 0xe3a1ff, anchor: 0xff8652, medic: 0x62f4d2, escort: 0x9ac7ff, jammer: 0xff9de7, siege: 0xffc66e };
const escape = (value: string): string => value.replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
const amountText = (amount: number): string => Number.isInteger(amount) ? String(amount) : amount.toFixed(1);

export class CombatFeedbackView {
  private readonly kills = new KillFeed();
  private readonly seen = new Map<string, number>();
  private readonly labels = new Map<string, { text: Phaser.GameObjects.Text; event: CombatFeedback }>();
  private history: CombatFeedback[] = [];
  private lastHit: CombatFeedback | null = null;
  private lastConfirm: CombatFeedback | null = null;
  private lastControl: CombatFeedback | null = null;
  private roundStamp = 0;
  private previousViewerAlive: boolean | null = null;
  private readonly flash = document.querySelector<HTMLElement>("#damage-flash")!;
  private readonly incoming = document.querySelector<HTMLElement>("#incoming-damage")!;
  private readonly confirmation = document.querySelector<HTMLElement>("#hit-confirm")!;
  private readonly status = document.querySelector<HTMLElement>("#combat-status")!;
  private readonly recap = document.querySelector<HTMLDetailsElement>("#death-recap")!;
  private readonly recapSpectator = document.querySelector<HTMLElement>("#recap-spectator")!;
  private readonly recapDamage = document.querySelector<HTMLElement>("#recap-damage")!;

  constructor(private readonly scene: Phaser.Scene) {}

  endRound(): void {
    for (const label of this.labels.values()) label.text.destroy();
    this.labels.clear();
    this.recap.open = false;
    this.recap.classList.remove("recap-arrival");
    this.recap.hidden = true;
    this.previousViewerAlive = null;
    this.flash.style.opacity = "0";
    this.incoming.hidden = this.confirmation.hidden = this.status.hidden = true;
  }

  update(snapshot: BattleSnapshot, viewerId: string, now: number, graphics: Phaser.GameObjects.Graphics,
    positionOf: (id: string) => Vec2 | undefined, follow?: PlayerSnapshot): void {
    this.kills.update(snapshot, viewerId, now);
    if (snapshot.phase === "round" && this.roundStamp !== snapshot.roundEndsAt) {
      this.roundStamp = snapshot.roundEndsAt;
      this.history = []; this.lastHit = null; this.lastConfirm = null; this.lastControl = null;
      this.seen.clear();
      for (const label of this.labels.values()) label.text.destroy();
      this.labels.clear();
    }
    const viewer = snapshot.players.find(player => player.id === viewerId);
    if (!viewer) return;
    for (const event of snapshot.combat) {
      if (this.seen.has(event.id)) continue;
      this.seen.set(event.id, event.expiresAt);
      if (now - event.startedAt < 500) gameAudio.playCombat(event, viewerId);
      if (event.targetId === viewerId && (event.kind === "damage" || event.kind === "block")) {
        this.lastHit = event;
        if (event.kind === "damage") this.history.push(event);
      }
      if (event.sourceId === viewerId && event.targetId !== viewerId && (event.kind === "damage" || event.kind === "block" || event.kind === "destroy")) this.lastConfirm = event;
      if (event.targetId === viewerId && event.kind === "control") this.lastControl = event;
      if (now - event.startedAt > 950 || this.labels.size >= 70) continue;
      let text = "", color = "#ffffff";
      if (event.kind === "damage") { text = event.label === "坠入裂谷" ? event.label : `−${amountText(event.amount)}`; color = event.targetTeam === viewer.team ? "#ff897a" : event.sourceId === viewerId ? "#ffe495" : "#f4d4bd"; }
      if (event.kind === "heal") { text = `+${amountText(event.amount)} 治疗`; color = event.team === viewer.team ? "#9dffd3" : "#b5e6d0"; }
      if (event.kind === "block") { text = `护盾 ${amountText(event.shieldAmount)}`; color = "#9be8ff"; }
      if (event.kind === "control" || event.kind === "destroy") { text = event.label; color = "#e5c3ff"; }
      if (event.kind === "cast" && event.label !== WEAPON_NAMES[event.sourceHero]) { text = event.label; color = event.team === viewer.team ? "#a4f0df" : "#ffb5ad"; }
      if (text) {
        const label = this.scene.add.text(event.x, event.y - 44, text, {
          fontFamily: '"Microsoft YaHei", sans-serif', fontSize: event.kind === "heal" ? "28px" : event.kind === "damage" ? "22px" : "13px",
          fontStyle: "bold", color, stroke: event.kind === "heal" ? "#071b19" : "#10151d", strokeThickness: event.kind === "heal" ? 6 : 4
        }).setOrigin(0.5).setDepth(event.kind === "heal" ? 16 : 15);
        this.labels.set(event.id, { text: label, event });
      }
    }
    for (const [id, expiresAt] of this.seen) if (expiresAt < now - 1000) this.seen.delete(id);
    if (viewer.alive) this.history = this.history.filter(event => now - event.startedAt < 10_000).slice(-40);
    for (const [id, label] of this.labels) {
      const age = Math.max(0, now - label.event.startedAt);
      const isHeal = label.event.kind === "heal";
      const duration = isHeal ? 1250 : 1050;
      if (age >= duration) { label.text.destroy(); this.labels.delete(id); continue; }
      const offset = Number(id.split("-").at(-1)) % 3 - 1;
      if (isHeal) {
        const target = label.event.targetId ? positionOf(label.event.targetId) : undefined;
        const { x, y } = target ?? label.event;
        label.text.setPosition(x + 53 + offset * 17, y - 43 - (offset + 1) * 12 - age * .035);
      } else {
        label.text.setPosition(label.event.x + offset * 12, label.event.y - 64 - (offset + 1) * 17 - age * .035);
      }
      label.text.setAlpha(Math.min(1, (duration - age) / 350));
    }
    for (const event of snapshot.combat) {
      const age = now - event.startedAt;
      if (age < 0 || age > 450) continue;
      const fade = 1 - age / 450;
      const hit = ["damage", "block", "impact", "destroy", "control"].includes(event.kind);
      if (hit) {
        const color = event.kind === "block" ? 0x8edfff : event.kind === "control" ? 0xcfa1ff : event.targetTeam === viewer.team ? 0xff796d : 0xffe7a3;
        graphics.lineStyle(3, color, fade).strokeCircle(event.x, event.y, 8 + age * 0.07);
        for (let index = 0; index < 6; index += 1) {
          const angle = index * Math.PI / 3 + age / 600;
          const radius = 7 + age * 0.065;
          graphics.lineStyle(2, color, fade).lineBetween(event.x + Math.cos(angle) * radius, event.y + Math.sin(angle) * radius, event.x + Math.cos(angle) * (radius + 8), event.y + Math.sin(angle) * (radius + 8));
        }
        if (event.kind === "control" || event.label === "电子围栏" || event.label === "重力绞盘") {
          graphics.lineStyle(3, color, fade * 0.7).lineBetween(event.fromX, event.fromY, event.x, event.y);
        }
      } else if (event.kind === "cast") {
        const isWeapon = event.label === WEAPON_NAMES[event.sourceHero];
        if (isWeapon && age < 100) {
          const facing = snapshot.players.find(player => player.id === event.sourceId)?.aimAngle ?? 0;
          const dx = Math.cos(facing), dy = Math.sin(facing);
          const x = event.x + dx * 30, y = event.y + dy * 30, flash = 1 - age / 100;
          const color = muzzleColors[event.sourceHero];
          graphics.fillStyle(color, flash * .36).fillCircle(x, y, 14);
          graphics.fillStyle(color, flash).fillTriangle(x - dy * 6, y + dx * 6, x + dy * 6, y - dx * 6, x + dx * 18 * flash, y + dy * 18 * flash);
          graphics.fillStyle(0xfffff0, flash).fillCircle(x, y, 4);
        }
      }
    }
    const hitAge = this.lastHit ? now - this.lastHit.startedAt : Infinity;
    this.flash.classList.toggle("shield-impact", this.lastHit?.kind === "block" && hitAge < 420);
    this.flash.style.opacity = String(hitAge < 420 ? (1 - hitAge / 420) * 0.65 : viewer.alive && viewer.hp / viewer.maxHp < 0.3 ? 0.18 : 0);
    const incomingVisible = viewer.alive && this.lastHit && hitAge < 2800;
    this.incoming.hidden = !incomingVisible;
    if (incomingVisible && this.lastHit) {
      const angle = Math.atan2(this.lastHit.fromY - this.lastHit.y, this.lastHit.fromX - this.lastHit.x);
      this.incoming.style.setProperty("--incoming-angle", `${angle + Math.PI / 2}rad`);
      const value = this.lastHit.kind === "block" ? `护盾 −${amountText(this.lastHit.shieldAmount)}` : `−${amountText(this.lastHit.amount)}${this.lastHit.shieldAmount ? ` · 挡 ${amountText(this.lastHit.shieldAmount)}` : ""}`;
      const markup = `<i class="damage-bearing">▲</i><b>${value}</b><span>${escape(this.lastHit.sourceName)} · ${escape(this.lastHit.label)}</span>`;
      if (this.incoming.innerHTML !== markup) this.incoming.innerHTML = markup;
    }
    this.confirmation.hidden = !viewer.alive || !this.lastConfirm || now - this.lastConfirm.startedAt > 650;
    if (!this.confirmation.hidden && this.lastConfirm) this.confirmation.textContent = this.lastConfirm.kind === "block" ? "◇ 护盾命中" : this.lastConfirm.kind === "destroy" ? "✕ 装置摧毁" : `${this.lastConfirm.lethal ? "✕ 击倒" : "✕ 命中"} ${amountText(this.lastConfirm.amount)}`;
    const controls = [
      viewer.slowUntil > now ? "减速中" : "", viewer.revealedUntil > now ? "已被揭示" : "",
      viewer.healingReducedUntil > now ? "治疗降低 60%" : "",
      viewer.guardUntil > now && viewer.guard > 0 ? "护甲 " + Math.ceil(viewer.guard) : "",
      this.lastControl && now - this.lastControl.startedAt < 1500 && !this.lastControl.label.includes("治疗降低") ? this.lastControl.label : ""
    ].filter(Boolean);
    this.status.hidden = !viewer.alive || controls.length === 0;
    this.status.textContent = controls.join(" · ");
    const spectating = snapshot.phase === "round" && !viewer.alive;
    if (spectating && this.previousViewerAlive !== false) {
      this.recap.classList.remove("recap-arrival");
      void this.recap.offsetWidth;
      this.recap.classList.add("recap-arrival");
    }
    if (!spectating) {
      this.recap.open = false;
      this.recap.classList.remove("recap-arrival");
    }
    this.previousViewerAlive = viewer.alive;
    this.recap.hidden = !spectating;
    if (spectating) {
      const spectator = follow ? `观战 · ${follow.name}` : "等待下一回合";
      if (this.recapSpectator.textContent !== spectator) this.recapSpectator.textContent = spectator;
    }
    if (spectating && this.recap.open) {
      const groups = new Map<string, { name: string; label: string; amount: number }>();
      for (const event of this.history) {
        const key = `${event.sourceId}/${event.label}`;
        const group = groups.get(key) ?? { name: event.sourceName, label: event.label, amount: 0 };
        group.amount += event.amount; groups.set(key, group);
      }
      const fatal = [...this.history].reverse().find(event => event.lethal);
      const markup = `${fatal ? `<p>${escape(fatal.sourceName)} · ${escape(fatal.label)}</p>` : ""}<small>${groups.size ? "击倒前 10 秒受到的伤害" : "没有可显示的伤害记录"}</small>${[...groups.values()].sort((a, b) => b.amount - a.amount).slice(0, 4).map(group => `<div><span>${escape(group.name)} · ${escape(group.label)}</span><b>${amountText(group.amount)}</b></div>`).join("")}`;
      if (this.recapDamage.innerHTML !== markup) this.recapDamage.innerHTML = markup;
    }
  }
}
