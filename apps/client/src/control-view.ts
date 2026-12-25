import type Phaser from "phaser";
import { CONTROL, HEROES, RESCUE, ZONES, distance, type BattleSnapshot, type ControlState, type PlayerSnapshot } from "@ai-game/shared";
import { DECK_SCALE_Y } from "./projection";
import { gameAudio } from "./audio";
import "./control-view.css";

const colors = [0x47e3ff, 0xff7667, 0xdcebf6];
const team = document.querySelector<HTMLElement>("#team-ultimates")!;
const hint = document.querySelector<HTMLElement>("#rescue-hint")!;

export function controlScore(snapshot: BattleSnapshot, state: ControlState): string {
  const marks = state.zones.map((zone, i) => {
    const locked = i === 1 && snapshot.serverTime - state.startedAt < CONTROL.open;
    const status = locked ? "locked" : zone.contested ? "contested" : "team-" + zone.owner;
    return `<span class="zone ${status}"><b>${ZONES[i].label}</b><i class="team-${zone.capturing}" style="width:${Math.round(zone.progress * 100)}%"></i></span>`;
  }).join("");
  return `<strong class="team-0">${snapshot.scores[0]}</strong><div class="control-zones">${marks}</div><strong class="team-1">${snapshot.scores[1]}</strong>`;
}

export function controlClock(snapshot: BattleSnapshot, state: ControlState): string {
  const elapsed = snapshot.serverTime - state.startedAt;
  const seconds = Math.max(0, Math.ceil(((state.overtime ? CONTROL.limit : CONTROL.regulation) - elapsed) / 1000));
  const phase = state.overtime ? "加时争夺" : elapsed < CONTROL.open ? `B 点 ${Math.ceil((CONTROL.open - elapsed) / 1000)}s` :
    elapsed >= CONTROL.surge ? "决胜加速" : "三点争夺";
  const target = state.overtime ? `领先守稳 ${CONTROL.secure / 1000}s` :
    Math.max(...snapshot.scores) >= CONTROL.target && elapsed < CONTROL.finish ?
    `${Math.ceil((CONTROL.finish - elapsed) / 1000)}s 后可胜` : `目标 ${CONTROL.target}`;
  return `<span class="phase-label">${phase}</span><strong>${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}</strong><span class="target-label">${target}</span>`;
}

export class ControlView {
  private readonly labels: Phaser.GameObjects.Text[];
  private previousReady = new Set<string>();

  constructor(scene: Phaser.Scene) {
    this.labels = ZONES.map(point => scene.add.text(point.x, point.y + point.radius - 8, point.label, {
      fontFamily: "Arial", fontSize: "19px", fontStyle: "bold", color: "#ffffff", resolution: 2,
      stroke: "#0c2136", strokeThickness: 6
    }).setOrigin(.5).setScale(1, 1 / DECK_SCALE_Y).setDepth(-.5).setVisible(false));
  }

  draw(g: Phaser.GameObjects.Graphics, snapshot: BattleSnapshot, own?: PlayerSnapshot): void {
    const { control, serverTime: now } = snapshot;
    if (!own || snapshot.phase !== "round") {
      if (!hint.hidden) hint.hidden = true;
      if (!team.hidden) team.hidden = true;
      this.previousReady.clear();
      for (const label of this.labels) label.setVisible(false);
      return;
    }
    if (control) for (const [index, zone] of control.zones.entries()) {
      const { x, y, radius } = ZONES[index];
      const locked = index === 1 && now - control.startedAt < CONTROL.open;
      const ink = zone.contested ? 0xffcf6b : colors[zone.owner ?? 2];
      const label = this.labels[index];
      label.setVisible(true).setAlpha(locked ? .54 : 1);
      g.fillStyle(ink, locked ? .018 : .078).fillCircle(x, y, radius);
      g.lineStyle(6, 0x081c30, .62).strokeCircle(x, y, radius);
      g.lineStyle(2, ink, locked ? .35 : 1).strokeCircle(x, y, radius);
      for (let j = 0; j < 12; j++) {
        const angle = j * Math.PI / 6;
        g.lineStyle(j % 3 === 0 ? 6 : 3, ink, locked ? .3 : .86).beginPath()
          .arc(x, y, radius - 7, angle - .09, angle + .09).strokePath();
      }
      if (zone.progress) g.lineStyle(7, colors[zone.capturing ?? 2]).beginPath()
        .arc(x, y, radius, -Math.PI / 2, (2 * zone.progress - .5) * Math.PI).strokePath();
    }
    const allies = snapshot.players.filter(p => p.team === own.team);
    const ready = allies.filter(p => p.alive && p.ultimateEnergy >= 100);
    if (ready.some(p => !this.previousReady.has(p.id))) gameAudio.ultimateReady();
    this.previousReady = new Set(ready.map(p => p.id));
    const roster = ready.filter(p => p.id !== own.id).map(p => HEROES[p.hero].name).join(" · ");
    if (team.hidden !== !roster) team.hidden = !roster;
    const text = "大招就绪  " + roster;
    if (team.textContent !== text) team.textContent = text;

    const nearby = allies.find(p => p.downedUntil && p.id !== own.id && distance(p, own) <= RESCUE.distance + 35);
    const patient = own.downedUntil ? own : own.alive ? nearby : undefined;
    if (hint.hidden !== !patient) hint.hidden = !patient;
    if (patient?.downedUntil) {
      const action = patient.rescueProgress ? `救援中 ${Math.floor(patient.rescueProgress * 100)}%` :
        own === patient ? "倒地 · 等待救援" : "靠近队友并停火救援";
      const msg = `${action}  ·  ${Math.max(0, (patient.downedUntil - now) / 1000).toFixed(1)}s`;
      if (msg !== hint.textContent) hint.textContent = msg;
    }
  }
}
