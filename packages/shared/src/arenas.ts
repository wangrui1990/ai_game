export type MatchMode = "2v2" | "5v5";
export type ArenaId = "station" | "rift";
export type Point = { x: number; y: number };
export type Bounds = Point & { width: number; height: number };
export type MapRect = Bounds & { kind: "high" | "low" };
export type Fixture = Point & { id: string; kind: "gate" | "cover"; phase?: number };
export type PackSize = "small" | "large";
export type HealthPack = Point & { size: PackSize };

export type ArenaLayout = {
  id: ArenaId;
  name: string;
  width: number;
  height: number;
  covers: MapRect[];
  pits: Bounds[];
  fixtures: Fixture[];
  spawns: [Point[], Point[]];
  packs: HealthPack[];
};

export const MODES = {
  "2v2": { players: 4, map: "station" },
  "5v5": { players: 10, map: "rift" }
} as const satisfies Record<MatchMode, { players: number; map: ArenaId }>;

export const HEALTH_PACKS = {
  small: { heal: 25, respawnMs: 10_000, radius: 30 },
  large: { heal: 50, respawnMs: 20_000, radius: 36 }
} as const;

function mirror(p: Point, width: number, height: number): Point {
  return { x: width - p.x, y: height - p.y };
}

function mirrorRects<T extends Bounds>(rects: T[], width: number, height: number): T[] {
  return rects.flatMap(r => [r, { ...r, x: width - r.x - r.width, y: height - r.y - r.height }]);
}

const station: ArenaLayout = {
  id: "station", name: "轨道空间站", width: 1760, height: 990,
  covers: mirrorRects<MapRect>([
    { x: 815, y: 175, width: 130, height: 150, kind: "high" },
    { x: 282, y: 366, width: 250, height: 52, kind: "high" },
    { x: 495, y: 175, width: 160, height: 38, kind: "low" },
    { x: 618, y: 475, width: 150, height: 40, kind: "low" },
    { x: 214, y: 734, width: 170, height: 42, kind: "low" }
  ], 1760, 990),
  pits: [], packs: [],
  fixtures: [
    { id: "deck-cover-a", kind: "cover", x: 574, y: 378 },
    { id: "deck-cover-b", kind: "cover", x: 1186, y: 612 },
    { id: "deck-gate-a", kind: "gate", x: 759, y: 395 },
    { id: "deck-gate-b", kind: "gate", x: 1001, y: 595 }
  ],
  spawns: [[{ x: 158, y: 435 }, { x: 158, y: 555 }], [{ x: 1602, y: 435 }, { x: 1602, y: 555 }]]
};

const w = 2688, h = 1560;
// World coordinates. The 1792 × 1040 deck artwork maps to 1.5 units per pixel.
const riftSpawns = [
  { x: 165, y: 648 }, { x: 219, y: 711 }, { x: 243, y: 780 },
  { x: 219, y: 849 }, { x: 165, y: 912 }
];
const riftFixtures: Fixture[] = [
  { id: "bay", kind: "cover", x: 675, y: 780 },
  { id: "bridge", kind: "cover", x: 1095, y: 780 },
  { id: "hub", kind: "cover", x: 1344, y: 450 },
  { id: "north-lift", kind: "gate", x: 688.5, y: 447, phase: 900 },
  { id: "south-lift", kind: "gate", x: 688.5, y: 1113, phase: 1800 }
];
const riftPacks: HealthPack[] = [
  { size: "small", x: 501, y: 312 },
  { size: "small", x: 501, y: 1248 },
  { size: "large", x: 1344, y: 294 }
];
const rift: ArenaLayout = {
  id: "rift", name: "裂谷枢纽", width: w, height: h,
  covers: mirrorRects<MapRect>([
    // Outer hull, including the recesses for the two launch bays.
    { x: 0, y: 0, width: w, height: 174, kind: "high" },
    { x: 0, y: 174, width: 240, height: 390, kind: "high" },
    { x: 0, y: 564, width: 84, height: 432, kind: "high" },
    { x: 0, y: 996, width: 240, height: 390, kind: "high" },
    // Bay deflectors, flank machinery and staggered walls across mid.
    { x: 480, y: 600, width: 60, height: 138, kind: "high" },
    { x: 480, y: 870, width: 60, height: 114, kind: "high" },
    { x: 762, y: 315, width: 144, height: 162, kind: "high" },
    { x: 762, y: 1083, width: 144, height: 162, kind: "high" },
    { x: 834, y: 642, width: 102, height: 207, kind: "high" },
    { x: 540, y: 603, width: 81, height: 36, kind: "low" },
    { x: 540, y: 948, width: 81, height: 36, kind: "low" },
    { x: 372, y: 426, width: 243, height: 42, kind: "low" },
    { x: 372, y: 1092, width: 243, height: 42, kind: "low" },
    { x: 1059, y: 306, width: 120, height: 36, kind: "low" },
    { x: 1059, y: 1218, width: 120, height: 36, kind: "low" }
  ], w, h),
  pits: mirrorRects([
    { x: 1065, y: 474, width: 150, height: 171 },
    { x: 1473, y: 474, width: 150, height: 171 }
  ], w, h),
  fixtures: riftFixtures.flatMap(p => [p, { ...p, ...mirror(p, w, h), id: p.id + "-b" }]),
  spawns: [riftSpawns, riftSpawns.map(p => mirror(p, w, h)).reverse()],
  packs: riftPacks.flatMap(p => [p, { ...p, ...mirror(p, w, h) }])
};

export const ARENAS: Record<ArenaId, ArenaLayout> = { station, rift };

export function isPit(arena: ArenaLayout, point: Point, margin = 0): boolean {
  return arena.pits.some(r => point.x > r.x - margin && point.x < r.x + r.width + margin &&
    point.y > r.y - margin && point.y < r.y + r.height + margin);
}
