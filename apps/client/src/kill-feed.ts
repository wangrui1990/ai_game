import { HEROES, SKILL_NAMES, WEAPON_NAMES, isHeroId, type BattleSnapshot, type CombatFeedback, type HeroId, type TeamId } from "@ai-game/shared";
import { heroPortraitUrl, skillIcon } from "./ui-art";

const weaponIcons: Record<HeroId, string> = {
  assault: "M2 10h25v6h-9l-3 5H9l-1 5H2l4-10H2z M10 16l-1 5h6l3-5z M20 10V7h4v3",
  tank: "M1 11h30v4H16l-6 4-7 5-2-5 6-4H1z M16 16h13v3H16z",
  disruptor: "M1 13h21v2h9v2h-9v2h-8l-3 6-4-2 2-5-8 3z M9 8h11v4H9z",
  anchor: "M2 10h18v2h9v6h-9v2H9l-2 6H2l2-8H2z M15 12h3v6h-3z M22 12v6M26 12v6",
  medic: "M5 13h9V4h5v9h9v5h-9v9h-5v-9H5z",
  escort: "M3 8h26v16H3z M9 8v16 M23 8v16 M12 16h8",
  jammer: "M3 25l8-12 6 5 10-14 M3 8l8 4 M22 20l7 4",
  siege: "M4 16h8l3-6 4 12 3-6h8"
};

function fighter(name: string, hero: HeroId | undefined, team: TeamId, self: boolean) {
  const side = document.createElement("span");
  side.className = `feed-player side-${team}${self ? " self" : ""}`;
  const portrait = document.createElement("i");
  if (hero && isHeroId(hero)) {
    portrait.style.backgroundImage = `url("${heroPortraitUrl(hero)}")`;
    portrait.setAttribute("aria-label", HEROES[hero].name);
  }
  const text = document.createElement("b");
  text.textContent = name;
  side.append(portrait, text);
  return side;
}

export class KillFeed {
  private readonly root = document.querySelector<HTMLOListElement>("#kill-feed")!;
  private readonly entries = new Map<string, { row: HTMLElement; until: number }>();
  private roundStart = 0;

  update(snapshot: BattleSnapshot, viewerId: string, now: number) {
    if (snapshot.phase === "lobby" || snapshot.phase === "heroSelect" ||
      (snapshot.phase === "round" && this.roundStart !== snapshot.roundEndsAt)) {
      if (this.entries.size) {
        this.entries.clear();
        this.root.replaceChildren();
      }
      this.roundStart = snapshot.roundEndsAt;
    }
    for (const [id, entry] of this.entries) {
      if (now >= entry.until) {
        entry.row.remove();
        this.entries.delete(id);
      }
    }
    for (const hit of snapshot.combat) {
      if (!hit.lethal || !hit.targetId || hit.targetTeam === undefined || this.entries.has(hit.id)) continue;
      const until = hit.startedAt + 5500;
      if (now >= until) continue;
      const row = this.createRow(hit, hit.targetTeam, viewerId, snapshot);
      this.entries.set(hit.id, { row, until });
      this.root.prepend(row);
      // Keep IDs until expiry even if the row is pushed out by a simultaneous kill.
      if (this.root.childElementCount > 4) this.root.lastElementChild?.remove();
    }
  }

  private createRow(hit: CombatFeedback, team: TeamId, viewerId: string, snapshot: BattleSnapshot) {
    const row = document.createElement("li");
    const killer = fighter(hit.sourceName, hit.sourceHero, hit.team, viewerId === hit.sourceId);
    const victim = hit.victim ?? snapshot.players.find(p => p.id === hit.targetId);
    const target = fighter(victim?.name ?? "对手", victim?.hero, team, viewerId === hit.targetId);
    const cause = document.createElement("span");
    cause.className = "feed-cause";
    if (isHeroId(hit.sourceHero)) {
      if (WEAPON_NAMES[hit.sourceHero] === hit.label) {
        cause.innerHTML = `<svg viewBox="0 0 32 32" fill="currentColor" fill-rule="evenodd"><path d="${weaponIcons[hit.sourceHero]}"/></svg>`;
      } else {
        const index = SKILL_NAMES[hit.sourceHero].findIndex(name => name === hit.label);
        if (index === 2) cause.classList.add("ultimate");
        if (index !== -1) cause.innerHTML = skillIcon(hit.sourceHero, index);
      }
    }
    const label = document.createElement("b");
    label.textContent = hit.label;
    cause.append(label);
    target.classList.add("victim");
    if (hit.sourceId === hit.targetId) {
      row.setAttribute("aria-label", hit.sourceName + " " + hit.label);
      row.append(cause, target);
      return row;
    }
    row.setAttribute("aria-label", `${hit.sourceName} 使用${hit.label}击倒 ${victim?.name ?? "对手"}`);
    row.append(killer, cause, target);
    return row;
  }
}
