import { DEFAULT_MATCH_MODE, HEROES, SKILL_RULES, ULTIMATE_ENERGY, WEAPON_NAMES, healingAmount, playerDamage, skillCooldownMs, type HeroId, type MatchMode } from "@ai-game/shared";
import { HERO_PRESENTATION } from "./art";
import { skillIcon } from "./ui-art";
import { touchLayout } from "./touch-controls";
import { drawPreview } from "./skill-preview";
import "./skill-guide.css";

const matchups: Record<HeroId, string> = {
  assault: "绕后追击余烬、断频。先拆织网的绊线，再折跃切入。",
  tank: "用霰弹压制贴脸的游隼。断频靠近时，留意破盾脉冲。",
  disruptor: "绊线能截住游隼的折跃。提防辉羽净化和余烬拆网。",
  anchor: "把辉羽钩出修复阵。先绕过霁盾的拦截幕再出钩。",
  medic: "净化能解织网的减速和扫描。断频的抑疗要等它结束。",
  escort: "展开拦截幕挡住锚爪的钩索。断频能削甲，余烬能拆幕。",
  jammer: "压制辉羽的治疗，削弱霁盾和铁壁。提防游隼绕后。",
  siege: "优先炸掉织网的节点和辉羽的修复阵。留滑步躲钩或拉开游隼。"
};

const hints: Partial<Record<HeroId, [string, string, string]>> = {
  escort: [
    "为瞄准的队友提供 32 点护甲，持续 2.2 秒。未瞄准队友时给自己。护甲不叠加。",
    "展开可穿行的拦截幕，持续 3 秒，能拦截敌方子弹和钩索。屏障只有 52 点耐久。",
    "给自己和附近队友各提供 48 点护甲，持续 2.85 秒。与护航甲只保留较高值。"
  ],
  assault: [
    "沿移动方向短距突进，静止时朝瞄准方向突进。可连续使用两次。",
    "原地留下信标，3 秒内再次使用即可穿墙返回，不恢复生命值。信标可被击毁。",
    "向前投掷爆弹，命中后黏住敌人，0.8 秒后爆炸，对附近敌人造成伤害。"
  ],
  tank: [
    "正面护盾持续 3 秒，最多吸收 150 点伤害。举盾时不能射击，再按收盾。",
    "向瞄准方向冲撞，击退前方近处的敌人，使其减速 0.5 秒。",
    "在目标位置升起可击毁的墙体，阻挡双方移动与射击，持续 3 秒。"
  ],
  disruptor: [
    "布下绊线，触发后使敌人减速 1 秒并暴露位置 2 秒。最多同时设置两条。",
    "扫描前方扇形区域，穿透掩体，为全队揭示敌人位置 3 秒。",
    "部署三角围栏，触碰电网的敌人会受伤并减速。摧毁节点可以打开缺口。"
  ],
  anchor: [
    "朝瞄准方向射出钩索，将命中的敌人拉向自己，并短暂减速。",
    "释放扇形冲击波，推开身前的敌人，使其减速 0.5 秒。",
    "绞盘启动时将范围内的敌人向中心拉拽一次并造成伤害，随后持续减速。"
  ]
};

function skillHint(hero: HeroId, index: number, mode: MatchMode): string {
  const { medic, jammer, siege } = SKILL_RULES;
  if (index === 0) {
    if (hero === "medic" || hero === "escort") {
      const heal = healingAmount(mode, SKILL_RULES[hero].basicHeal);
      return `瞄准视线内的受伤队友，每发优先回复 ${heal} 点生命。没有治疗目标时攻击敌人。`;
    }
    return `${WEAPON_NAMES[hero]}单次命中基础伤害 ${playerDamage(mode, HEROES[hero].damage)} 点。移动时持续瞄准射击。`;
  }
  const abilityIndex = index - 1;
  if (hero === "medic") return [
    `为瞄准的受伤队友恢复 ${healingAmount(mode, medic.heal)} 点生命。不能自疗，未命中或队友满血时不消耗冷却。`,
    "立即清除自己与附近队友的减速和暴露标记。无法解除抑疗。",
    `放置可击毁的修复阵，启动后分 ${medic.stationPulses} 次治疗阵内友方，每次恢复 ${healingAmount(mode, medic.stationHeal)} 点生命，包括自己。`
  ][abilityIndex];
  if (hero === "jammer") return [
    `发射可躲避的飞镖，命中造成 ${playerDamage(mode, jammer.dartDamage)} 点伤害，并使目标受到的治疗降低 60%，持续 2.8 秒。`,
    "削减前方扇形区域内敌人的护甲和护盾，最多 43 点。不会扣除生命。",
    "部署可击毁的静频塔，每次脉冲使范围内敌人受到的治疗降低 60%，并削减 13 点护甲或护盾。"
  ][abilityIndex];
  if (hero === "siege") return [
    `标记落点，0.75 秒后对圈内敌人造成 ${playerDamage(mode, siege.damage)} 点伤害，对装置造成 54 点伤害。及时出圈可躲避。`,
    "向瞄准方向的反方向滑步，短暂延迟开火。遇到掩体会停下。",
    `向扇形分布的 3 个落点依次炮击。每发造成 ${playerDamage(mode, siege.salvoDamage)} 点伤害，对装置造成 34 点伤害。预警圈会提前出现。`
  ][abilityIndex];
  return hints[hero]![abilityIndex];
}

const showcase = document.querySelector<HTMLElement>(".hero-showcase")!;
const guide = showcase.querySelector<HTMLElement>(".skill-guide")!;
const loadout = document.querySelector<HTMLElement>("#hero-loadout")!;
const title = document.querySelector<HTMLElement>("#preview-name")!;
const cooldown = document.querySelector<HTMLElement>("#preview-cooldown")!;
const matchup = document.querySelector<HTMLElement>("#hero-matchup")!;
const description = document.querySelector<HTMLElement>("#hero-description")!;
const toggle = document.querySelector<HTMLButtonElement>("#preview-toggle")!;
const progress = document.querySelector<HTMLElement>("#preview-progress")!;
const canvas = document.querySelector<HTMLCanvasElement>("#skill-preview")!;
const ctx = canvas.getContext("2d")!;
ctx.scale(2, 2);
ctx.lineJoin = ctx.lineCap = "round";

const duration = 3600;
// Hold a representative frame for each skill when motion is disabled.
const stills: Record<HeroId, [number, number, number, number]> = {
  medic: [.46, .55, .58, .62], escort: [.46, .45, .52, .61], jammer: [.46, .48, .57, .65], siege: [.46, .5, .55, .62],
  assault: [.46, .62, .68, .69],
  tank: [.46, .42, .46, .62],
  disruptor: [.46, .49, .61, .59],
  anchor: [.46, .48, .46, .61]
};
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
let paused = reducedMotion.matches;
let visible = false;
let hero: HeroId;
let mode: MatchMode = DEFAULT_MATCH_MODE;
let skill = 0;
let frame = 0;
let elapsed = 0;
let lastTime = 0;

function paint() {
  drawPreview(ctx, hero, skill, elapsed / duration);
  progress.style.transform = `scaleX(${elapsed / duration})`;
}

function tick(now: number) {
  if (now - lastTime >= 1000 / 30 - 1) {
    elapsed = (elapsed + now - lastTime) % duration;
    lastTime = now;
    paint();
  }
  frame = requestAnimationFrame(tick);
}

function syncPlayback() {
  cancelAnimationFrame(frame);
  toggle.classList.toggle("paused", paused);
  toggle.title = paused ? "播放演示" : "暂停演示";
  toggle.setAttribute("aria-label", toggle.title);
  if (document.hidden) return;
  lastTime = performance.now();
  paint();
  if (!paused && visible) frame = requestAnimationFrame(tick);
}

function selectSkill(index: number) {
  skill = index;
  title.textContent = buttons[index].querySelector("b")!.textContent;
  if (index === 0) {
    cooldown.textContent = touchLayout() ? "按住右摇杆 · 拖动瞄准" : "按住鼠标左键 · 普通攻击";
  } else if (index === 3) {
    cooldown.textContent = "满能量释放 · 用后重新充能";
  } else {
    const recovery = skillCooldownMs(mode, hero, index === 1 ? "ability" : "tactical");
    cooldown.textContent = (index === 1 && hero === "assault" ? "每次充能 " : "冷却 ") + recovery / 1000 + " 秒";
  }
  description.textContent = skillHint(hero, index, mode);
  matchup.textContent = index === 3
    ? `每回合从 0 开始，每秒 +${ULTIMATE_ENERGY.perSecond}。命中、治疗和格挡可加快充能。`
    : matchups[hero];
  buttons.forEach((button, i) => button.setAttribute("aria-pressed", String(i === index)));
  elapsed = paused ? duration * stills[hero][skill] : 0;
  syncPlayback();
}

const keys = ["鼠标左键", "E", "Shift", "Q"];
const basicIcon = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/><circle cx="12" cy="12" r="1.5"/></svg>`;
const buttons = keys.map((key, i) => {
  const button = document.createElement("button");
  button.type = "button";
  button.setAttribute("aria-controls", "skill-preview hero-description");
  button.addEventListener("click", () => selectSkill(i));
  loadout.append(button);
  return button;
});

export function previewSkillKey(key: string) {
  const index = keys.findIndex(label => label.toLowerCase() === key.toLowerCase());
  if (index !== -1) selectSkill(index);
}

// The lobby and the round picker never overlap. Share one canvas and playback loop.
export function showSkillGuide(selected: HeroId, matchMode: MatchMode, container: HTMLElement = showcase) {
  if (guide.parentElement !== container) {
    container.append(guide);
    // Re-parenting a hidden canvas into a modal can deliver multiple visibility changes together.
    observer.unobserve(canvas);
    observer.observe(canvas);
  } else if (hero === selected) {
    if (mode !== matchMode) {
      mode = matchMode;
      selectSkill(skill);
    }
    return;
  }
  hero = selected;
  mode = matchMode;
  const { weapon, ability, tactical, ultimate } = HERO_PRESENTATION[hero];
  [weapon, ability, tactical, ultimate].forEach((name, i) => {
    const icon = i === 0 ? basicIcon : skillIcon(hero, i - 1);
    buttons[i].innerHTML = `${icon}<b>${name}</b><kbd>${keys[i]}</kbd>`;
  });
  selectSkill(0);
}

toggle.addEventListener("click", () => {
  paused = !paused;
  syncPlayback();
});
document.addEventListener("touchlayout", () => {
  if (skill === 0) selectSkill(0);
});
reducedMotion.addEventListener("change", () => {
  paused = reducedMotion.matches;
  if (paused) elapsed = duration * stills[hero][skill];
  syncPlayback();
});
document.addEventListener("visibilitychange", syncPlayback);
const observer = new IntersectionObserver(entries => {
  visible = entries[entries.length - 1].isIntersecting;
  syncPlayback();
});
observer.observe(canvas);
