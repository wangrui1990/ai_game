// Orthographic view. The simulation, pathfinding and impact areas stay in deck coordinates.
export const DECK_SCALE_Y = .8;

export function deckAngle(x: number, y: number): number {
  return Math.atan2(y, x * DECK_SCALE_Y);
}
