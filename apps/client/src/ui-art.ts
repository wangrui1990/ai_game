import type { HeroId } from "@ai-game/shared";

export const HERO_UI: Record<HeroId, { en: string; number: string; tagline: string; color: string; dark: string; stats: [number, number, number]; style: string }> = {
  assault: { en: "FALCON", number: "01", tagline: "切入侧翼，掌握战局。", color: "#47aebd", dark: "#184a61", stats: [5, 3, 2], style: "机动突击" },
  tank: { en: "AEGIS", number: "02", tagline: "守住阵线，为队友开路。", color: "#c5a26c", dark: "#63513e", stats: [2, 4, 5], style: "前线重装" },
  disruptor: { en: "WEAVER", number: "03", tagline: "布下天罗，等待对手入局。", color: "#9582c7", dark: "#49446c", stats: [3, 3, 3], style: "战术控制" },
  anchor: { en: "ANCHOR", number: "04", tagline: "抓住破绽，让猎物无处可逃。", color: "#d38362", dark: "#754a3b", stats: [2, 4, 4], style: "强袭开团" },
  medic: { en: "HALO", number: "05", tagline: "接应陷入苦战的队友。", color: "#3d9985", dark: "#19594f", stats: [3, 2, 3], style: "治疗辅助" },
  escort: { en: "BASTION", number: "06", tagline: "挡住这一波，带队友穿过火线。", color: "#587fc9", dark: "#284479", stats: [3, 2, 4], style: "护盾辅助" },
  jammer: { en: "RELAY", number: "07", tagline: "趁对手需要支援时切断补给。", color: "#b263a8", dark: "#62385e", stats: [3, 3, 2], style: "反辅助" },
  siege: { en: "EMBER", number: "08", tagline: "炸开阵地，逼对手换位。", color: "#bb8644", dark: "#674b39", stats: [2, 4, 2], style: "远程攻坚" }
};

export const SKILL_PATHS: Record<HeroId, [string, string, string]> = {
  medic: ["M3 24l12-10M4 16l10-7M22 4v16M14 12h16", "M16 3l12 7v12l-12 7-12-7V10zM16 10v12M10 16h12", "M4 10h24v17H4zM10 10V5h12v5M16 13v11M11 18h10"],
  escort: ["M16 3l11 5v10l-11 11L5 18V8zM16 9v13M10 15h12", "M4 7h24v18H4zM9 7v18M23 7v18M12 16h8", "M16 4l12 12-12 12L4 16zM16 10l6 6-6 6-6-6z"],
  jammer: ["M5 27l8-13 13-8-4 12-14 8zM19 5l7 1 1 7", "M3 24l9-12 5 5 10-12M3 9l6 3-4 6M22 19l6 4-6 5", "M12 27h8l-4-13zM9 8a10 10 0 0 1 14 0M4 4a17 17 0 0 1 24 0M16 9v5"],
  siege: ["M16 3v7M16 22v7M3 16h7M22 16h7M16 9a7 7 0 1 0 0 14 7 7 0 0 0 0-14", "M14 5L4 16l10 11M25 8l-8 8 8 8M9 16h20", "M7 5v8M16 3v13M25 5v8M3 22l4-4 4 4-4 6zM12 25l4-5 4 5-4 5zM21 22l4-4 4 4-4 6z"],
  assault: ["M5 18L19 4l-4 11h12L13 29l4-11H5z", "M16 5a8 8 0 1 0 8 8M22 5h6v6M16 10v7l-5 3M10 28h12", "M13 10h7l4 6-2 10H10L8 16zM16 10V5h5M12 17h8M16 13v9"],
  tank: ["M16 3L5 8v9c0 6 11 12 11 12s11-6 11-12V8zM16 8v15M10 12h12", "M4 22l7-12h13l4 9-6 8H10zM3 14h6M1 19h6M18 9l4-5M15 16h9", "M4 8h24v18H4zM4 14h24M12 8v6M21 8v6M8 14v6M17 14v6M4 20h24M12 20v6M21 20v6"],
  disruptor: ["M5 24L16 5l11 19zM8 20h16M16 12v4M3 25h5M24 25h5", "M16 17l10-9M7 26a13 13 0 0 1 19-18M5 28a18 18 0 0 1 25-25M9 23a9 9 0 0 1 12-13", "M16 4L4 26h24zM16 4v16M4 26l12-6 12 6M14 2h4v4h-4zM2 24h4v4H2zM26 24h4v4h-4z"],
  anchor: ["M19 3v18a8 8 0 0 1-16 0v-5l5 4M19 7h9M15 7h4M5 17l-2-2-2 2", "M3 16h20M17 8l8 8-8 8M4 8l5 8-5 8M27 6v20", "M16 8a8 8 0 1 0 0 16 8 8 0 0 0 0-16M16 3v9M16 20v9M3 16h9M20 16h9M5 5l5 5M22 22l5 5M5 27l5-5M22 10l5-5"]
};

// One scalable illustration serves the showcase, roster and HUD portrait.
const finishes: Record<HeroId, [string, string, string, string]> = {
  medic: ["#eafff6", "#8fe6cf", "#238e79", "#57ffd2"],
  escort: ["#edf7ff", "#99bdff", "#384a9b", "#a3d3ff"],
  jammer: ["#ffebfc", "#d689c4", "#6d325e", "#ff86df"],
  siege: ["#fff2d1", "#ce9860", "#764a36", "#ffd273"],
  assault: ["#faffff", "#bbd6df", "#42637e", "#38ecff"],
  tank: ["#fff9df", "#e7c481", "#886036", "#ffbd41"],
  disruptor: ["#f6eaff", "#be9bff", "#66429f", "#cc88ff"],
  anchor: ["#ffe6b4", "#f99555", "#a34132", "#ff703d"]
};

function heroPortrait(hero: HeroId): string {
  const { number, dark } = HERO_UI[hero];
  const [pearl, base, shade, light] = finishes[hero];
  const plates: Record<HeroId, string> = {
    medic: `<ellipse cx="286" cy="154" rx="156" ry="108" fill="none" stroke="url(#plate)" stroke-width="24" transform="rotate(-22 286 154)"/><path d="M68 249l58-104 13 69-42 103zm295-55l96-67-21 127-62 31z" fill="url(#plate)"/>`,
    escort: `<path d="M291 325l32-153 88-62 77 51-18 159-69 78z" fill="url(#metal)" stroke="${light}" stroke-width="5"/><path d="M333 190l80-61 62 41-58 9-34 93z" fill="url(#plate)"/>`,
    jammer: `<path d="M135 231L82 118l-24-64 43 34 74 125zm217 17l1-146 46-79 20 34-34 34-10 170z" fill="url(#plate)"/><path d="M395 79l40-42m-21 68l60-18" stroke="${light}" stroke-width="7"/>`,
    siege: `<path d="M321 327l32-218 69-57 54 39-11 180-81 90z" fill="url(#metal)"/><path d="M354 111l66-44 38 29-56 18-30 145-32 12z" fill="url(#plate)"/><path d="M405 124l38-17-9 108-35 13z" fill="${light}"/>`,
    assault: `<path d="M322 261L429 96l19-15-26 131-42 65Z" fill="url(#metal)"/>
      <path d="M375 233l50-98-13 69Z" fill="${light}"/>
      <path d="M333 284L488 154l-27 81-52 67Z" fill="url(#plate)"/>
      <path d="M369 269l108-102-67 102Z" fill="#fff"/>`,
    tank: `<path d="M75 359L41 302 71 211 162 186 209 278Z" fill="url(#plate)"/>
      <path d="M298 223l8-91 78-4 65 42 12 164Z" fill="url(#metal)"/>
      <path d="M317 210l9-68 53-3 55 39 8 72Z" fill="url(#plate)"/>
      <path d="M364 160l48 32m-50-15l47 31m-48-13l45 31" stroke="#2a3444" stroke-width="8"/>`,
    disruptor: `<path d="M73 424L131 203 298 144 389 228 508 258 409 298 479 352 390 348 369 503Z" fill="url(#shade)"/>
      <path d="M309 182l74 59 88 23-93 14Z" fill="${shade}"/>`,
    anchor: `<path d="M322 321L364 77l37-35 47 12 23 61-50 44 12-42-20-30-16 13-24 221Z" fill="url(#metal)"/>
      <path d="M366 103l28-48 42 9 23 50-18 16 8-21-20-34-33-4Z" fill="url(#plate)"/>
      <path d="M352 200l38 8m-34-30l38 8" stroke="${light}" stroke-width="10"/>`
  };
  const helmets = {
    medic: `<path d="M132 136Q153 56 235 52Q319 45 345 123l-25 46-27-43-103 6-37 36z" fill="url(#plate)"/><path d="M202 68l32-14 36 12-16 13-29-3-11 18-15-7zM179 219l34-18-10 30-15 19-13-10z" fill="${light}"/>`,
    escort: `<path d="M126 130l35-61 103-27 78 47 9 73-45 49-14-97-91 26-46 35z" fill="url(#plate)"/><path d="M165 69l96-26-14 19-77 30zM259 70l51 20 9 60-24-39z" fill="${pearl}"/><path d="M179 186l39-16-8 31-40 27z" fill="url(#metal)"/>`,
    jammer: `<path d="M129 136l-10-30 64-57 95 7 63 58-30 56-31-59-111 44z" fill="url(#plate)"/><path d="M187 66l44-12 36 8-51 21-36 30-23-2z" fill="${pearl}"/><path d="M158 151l25-8 21 4-27 18zM247 123l35-14 5 19-34 16z" fill="${light}"/>`,
    siege: `<path d="M128 147l16-62 64-34 102 30 28 61-31 63-39-89-101 32-20 29z" fill="url(#plate)"/><path d="M141 97l68-35 63 14-80 11-25 46-23 7z" fill="${pearl}"/><path d="M166 227l25 8 43-24-9 38-29 25-31-16z" fill="url(#metal)" stroke="${light}" stroke-width="4"/>`,
    assault: `<path d="M137 148l24-63 60-33 73 5 48 50-11 61-36 32-27-77-89 40Z" fill="url(#plate)"/>
      <path d="M140 143l43-35 85 5-82 46Z" fill="url(#metal)"/>
      <path d="M162 115l43-46 57-9-45 25Z" fill="#fff"/>
      <path d="M177 97l60-19 54 19-76-8Z" fill="#368194"/>
      <path d="M279 121l111-65-51 90-44 27Z" fill="url(#plate)"/>
      <path d="M302 130l76-63-52 65Z" fill="#fff"/>
      <path d="M312 152l29-23-11 22-25 16Z" fill="${light}"/>`,
    tank: `<path d="M133 145l5-58 47-39 113 1 58 49-7 95-38 41-46-113-86 42Z" fill="url(#plate)"/>
      <path d="M146 98l40-41 94 1 40 35-113-4Z" fill="${pearl}"/>
      <path d="M167 135l15-59 38-25 27 1-39 30-14 49Z" fill="url(#metal)"/>
      <path d="M137 122l49 15 99-32 20 24-125 40-44-10Z" fill="#354457"/>
      <path d="M144 220l20 14 69-31 31 20-64 60-37-10Z" fill="url(#plate)"/>
      <path d="M176 246l45-21-29 42-13-2Z" fill="#19273a"/>`,
    disruptor: `<path d="M113 229L122 116Q135 59 244 27L324 60Q370 107 365 208L390 278 293 282 244 234 286 136 220 86 171 125 132 207Z" fill="url(#plate)"/>
      <path d="M115 224L141 111 228 62 316 106 345 196 330 245 256 267 297 133 219 97 151 150Z" fill="#34265c"/>
      <path d="M146 108L203 56 244 35 307 64 235 52Z" fill="${pearl}"/>
      <path d="M306 109l45 60-14 68-73 37 54-61Z" fill="${shade}"/>
      <path d="M212 89l17-14 17 16-17 25Z" fill="${light}" stroke="#47377a" stroke-width="5"/>
      <path d="M212 276l117-79 32 23-13 63-149 66-80-76 14-58Z" fill="url(#shade)"/>
      <path d="M148 264l54 33 125-72-82 72-47 25Z" fill="${shade}"/>`,
    anchor: `<path d="M132 149Q140 34 256 47L315 65 351 121 338 187 308 211 263 122 184 165Z" fill="url(#plate)"/>
      <path d="M144 114Q185 45 264 56L293 70 222 71Z" fill="${pearl}"/>
      <path d="M165 133l7-27 61-40 31-5-62 53-8 26Z" fill="#973c28"/>
      <path d="M165 239l49-26 25 28-21 37-47 5-16-26Z" fill="url(#metal)"/>
      <path d="M176 249l31-16 14 15-13 18-30 5Z" fill="${base}"/>`
  };
  const details = {
    medic: `<path d="M153 98Q231 -10 365 43L341 60Q240 28 164 110Z" fill="url(#metal)"/>
      <path d="M185 74Q255 19 351 50" fill="none" stroke="${light}" stroke-width="9"/>
      <g transform="translate(391 330) skewY(-20)"><circle r="45" fill="url(#metal)" stroke="${pearl}" stroke-width="6"/>
      <path d="M-10-29H10V-10H29V10H10V29H-10V10H-29V-10H-10Z" fill="${light}"/></g>
      <path d="M146 160Q188 172 268 121L244 185 174 215 145 199Z" fill="url(#glass)"/>
      <path d="M151 179L175 185 248 149" stroke="${light}" stroke-width="10" fill="none"/>
      <path d="M182 75l18-4-2 16 16-4-1 14-17 5-2 16-17 5 2-16-15 4 1-14 16-5z" fill="${shade}"/>`,
    escort: `<path d="M126 137L164 91 290 64 303 105 200 132 150 167Z" fill="url(#shade)"/>
      <path d="M137 156L181 168 278 125 264 190 196 264 164 260 136 209Z" fill="url(#metal)" stroke="${base}" stroke-width="5"/>
      <path d="M146 172L181 181 266 144 251 166 181 198 148 189Z" fill="${light}"/>
      <path d="M152 203L183 214 246 184 197 246 172 241Z" fill="url(#plate)"/>
      <path d="M330 286L409 242 482 270 464 361 395 428 337 391Z" fill="url(#shade)" stroke="${pearl}" stroke-width="6"/>
      <path d="M352 297L410 266 459 287 448 344 399 397 356 369Z" fill="url(#metal)"/>
      <path d="M370 312L410 287 442 301 433 336 400 372 375 352Z" fill="url(#plate)"/>`,
    jammer: `<path d="M136 130L180 144 268 107 279 175 187 252 146 212Z" fill="url(#glass)" stroke="${shade}" stroke-width="6"/>
      <path d="M147 188L169 200 261 150 254 174 178 222 150 207Z" fill="${shade}"/>
      <g transform="translate(183 179) rotate(-19)" fill="${light}" stroke="#fff" stroke-width="3">
      <circle cx="-23" cy="-8" r="8"/><circle cx="9" cy="-5" r="12"/><circle cx="49" cy="-8" r="10"/></g>
      <path d="M364 236L381 67 409 22 413 122 391 265Z" fill="url(#shade)"/>
      <path d="M380 209L399 70" stroke="${light}" stroke-width="8"/>
      <path d="M349 346l23-14 13-34 13 45 14-29 25-12" fill="none" stroke="${dark}" stroke-width="9"/>`,
    siege: `<path d="M136 144L255 105 285 134 266 196 184 237 129 208Z" fill="url(#metal)"/>
      <circle cx="194" cy="170" r="53" fill="url(#shade)" stroke="${pearl}" stroke-width="6"/>
      <circle cx="194" cy="170" r="40" fill="url(#glass)"/><circle cx="194" cy="170" r="31" fill="url(#core)" stroke="${light}" stroke-width="5"/>
      <circle cx="190" cy="167" r="12" fill="white"/>
      <path d="M355 126L416 93 463 113 440 246 383 258 345 229Z" fill="url(#metal)"/>
      <path d="M377 145L440 113M373 173L436 141M369 201L432 169M365 229L428 197" stroke="${light}" stroke-width="12"/>`
  };
  const shoulder = hero === "anchor"
    ? `<circle cx="387" cy="334" r="92" fill="url(#plate)"/><circle cx="387" cy="334" r="72" fill="url(#metal)"/>
       <circle cx="387" cy="334" r="55" fill="#17233b" stroke="${light}" stroke-width="7" stroke-dasharray="45 12"/>
       <circle cx="387" cy="334" r="29" fill="url(#core)" stroke="${pearl}" stroke-width="3"/>`
    : `<path d="${hero === "tank" ? "M287 328L326 233 398 210 470 254 501 385 462 423 326 401Z" :
      "M286 327L345 246 403 246 474 309 492 382 420 420 323 395Z"}" fill="url(#plate)"/>
       <path d="M298 330L351 254 401 254 454 302 377 286Z" fill="${pearl}"/>
       <path d="M333 367l105-45 34 17-108 47Z" fill="url(#shade)"/>
       <path d="M354 365l83-36 13 7-84 35Z" fill="${light}"/>
       <path d="M373 409l94-46 14 16-60 32Z" fill="${shade}"/>
       <text transform="translate(386 336) skewY(-20)" fill="${dark}" font-family="Arial,sans-serif" font-size="32" font-weight="900">${number}</text>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 530">
  <defs>
    <linearGradient id="plate" x2=".55" y2="1">
      <stop stop-color="#fff"/><stop offset=".32" stop-color="${pearl}"/><stop offset=".63" stop-color="${base}"/><stop offset="1" stop-color="${shade}"/>
    </linearGradient>
    <linearGradient id="shade" x1=".2" x2=".6" y2="1">
      <stop stop-color="${base}"/><stop offset=".5" stop-color="${shade}"/><stop offset="1" stop-color="#14243e"/>
    </linearGradient>
    <linearGradient id="metal" x2=".3" y2="1">
      <stop stop-color="#557089"/><stop offset=".42" stop-color="#273e59"/><stop offset="1" stop-color="#0a1428"/>
    </linearGradient>
    <linearGradient id="glass" x2=".2" y2="1">
      <stop stop-color="#0f1930"/><stop offset=".45" stop-color="#14223e"/><stop offset=".7" stop-color="${dark}"/><stop offset="1" stop-color="#0d1930"/>
    </linearGradient>
    <radialGradient id="core"><stop stop-color="white"/><stop offset=".3" stop-color="${light}"/><stop offset="1" stop-color="${light}" stop-opacity="0"/></radialGradient>
    <clipPath id="bust"><path d="M0 0H520V384L455 448 277 515 91 438 0 331Z"/></clipPath>
  </defs>
  <g clip-path="url(#bust)" fill="#13233a">
    ${plates[hero]}
    <path d="M55 410l33-115 81-57 21-80 106 26 20 48 91 50 58 183-122 78-210-31Z" fill="url(#metal)" stroke="#1c2d44" stroke-width="6"/>
    <path d="M72 357l-17-55 65-65 62 12-37 78Z" fill="url(#plate)"/>
    <path d="M69 297l55-45 29 4-37 7Z" fill="#fff"/>
    <path d="M67 331l90-40-23 29-61 32Z" fill="${shade}"/>
    <path d="M95 356l43-38 28-37 89 28 80-56 64 126-32 100-132 38-75-60Z" fill="url(#shade)"/>
    <path d="M115 346l53-58 52 30-23 67-47-12Z" fill="url(#plate)"/>
    <path d="M114 347l86 31-14 26-61-20Z" fill="url(#metal)"/>
    <path d="M154 304l48 21-7 17-52-23Z" fill="${shade}"/>
    <path d="M156 309l42 18-4 9-44-18Z" fill="${light}"/>
    <path d="M202 312l140-62-12 135-90 32-36-39Z" fill="url(#metal)"/>
    <path d="M227 330L333 267 312 354 239 387Z" fill="url(#plate)"/>
    <path d="M251 339l67-38-12 28-50 26Z" fill="${shade}"/>
    <path d="M259 339l51-29-6 13-43 24Z" fill="${light}"/>
    <path d="M193 329l29-8 13 72-21 23-20-32Z" fill="url(#metal)"/>
    <path d="M203 340l12-3 7 42-9 7Z" fill="${light}"/>
    <path d="M188 410l38 18 92-35-23 19-70 32-25-9Z" fill="#112038"/>
    <path d="M236 458l107-53-18 29-78 40Z" fill="${base}"/>
    <path d="M321 472l-23-78 72-52 90 33 10 122Z" fill="url(#metal)"/>
    <path d="M340 453l97-40 17 52-108 33Z" fill="url(#shade)"/>
    ${shoulder}
    <path d="M133 187l4-68 41-45 96-1 52 51-23 90-88 68-53-19Z" fill="url(#glass)" stroke="#1c2b41" stroke-width="5"/>
    <path d="M142 168l38 11 96-46-27 50-63 26-39-13Z" fill="${base}" opacity=".16"/>
    <path d="M144 163l35 6 92-39-32 31-62 24-29-8Z" fill="${light}"/>
    <path d="M154 171l25 4 70-28-31 19-42 13Z" fill="white"/>
    <ellipse cx="182" cy="174" rx="94" ry="13" fill="url(#core)" opacity=".75" transform="rotate(-12 182 174)"/>
    <path d="M150 207l26 12 76-34-31 70-34 20-25-12Z" fill="url(#plate)"/>
    <path d="M169 230l12 7 29-16-11 35-18 11-8-5Z" fill="url(#metal)"/>
    <path d="M218 196l55-53 48 36-31 49-78 38 26-45Z" fill="url(#shade)"/>
    <path d="M232 200l34-34-5 16-18 19Z" fill="${pearl}"/>
    <path d="M234 242l40-22 21-32" fill="none" stroke="${light}" stroke-width="4"/>
    ${helmets[hero]}
    ${hero in details ? details[hero as keyof typeof details] : ""}
    ${hero !== "disruptor" ? `<g transform="translate(305 175) rotate(15)">
      <rect x="-27" y="-43" rx="18" width="54" height="78" fill="url(#metal)" stroke="#0c1d31" stroke-width="4"/>
      <circle r="24" fill="url(#plate)"/><circle r="18" fill="#213044"/>
      <circle r="11" fill="none" stroke="${light}" stroke-width="5" stroke-dasharray="25 10"/>
      <circle r="6" fill="url(#core)"/></g>` : ""}
    <path d="M294 392l-5-15 13-32 24 31-2 9Z" fill="url(#shade)"/>
    <path d="M310 342l37-58 19 4-23 14Z" fill="#fff" opacity=".72"/>
  </g></svg>`;
}

const portraitUrls = new Map<HeroId, string>();
export function heroPortraitUrl(hero: HeroId): string {
  if (!portraitUrls.has(hero)) portraitUrls.set(hero, `data:image/svg+xml,${encodeURIComponent(heroPortrait(hero))}`);
  return portraitUrls.get(hero)!;
}

export function skillIcon(hero: HeroId, index: number): string {
  return `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="${SKILL_PATHS[hero][index]}"/></svg>`;
}
