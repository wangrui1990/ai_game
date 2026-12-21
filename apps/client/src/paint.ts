export type Paint = string | CanvasGradient;
export type Context = CanvasRenderingContext2D;

export function panel(ctx: Context, x: number, y: number, width: number, height: number, radius: number, fill: Paint, stroke?: string, lineWidth = 1): void {
  ctx.beginPath(); ctx.roundRect(x, y, width, height, radius);
  ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineWidth; ctx.stroke(); }
}

export function polygon(ctx: Context, points: number[], fill: Paint, stroke?: string, lineWidth = 1): void {
  ctx.beginPath(); ctx.moveTo(points[0], points[1]);
  for (let index = 2; index < points.length; index += 2) ctx.lineTo(points[index], points[index + 1]);
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lineWidth; ctx.stroke(); }
}

export function gradient(ctx: Context, x: number, y: number, endX: number, endY: number, ...colors: string[]): CanvasGradient {
  const result = ctx.createLinearGradient(x, y, endX, endY);
  colors.forEach((color, index) => result.addColorStop(index / (colors.length - 1), color));
  return result;
}

export function line(ctx: Context, points: number[], color: Paint, width = 1): void {
  ctx.beginPath(); ctx.moveTo(points[0], points[1]);
  for (let index = 2; index < points.length; index += 2) ctx.lineTo(points[index], points[index + 1]);
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
}

export function circle(ctx: Context, x: number, y: number, radius: number, fill: Paint, stroke?: string, width = 1): void {
  ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
}

export function plate(ctx: Context, x: number, y: number, w: number, h: number, cut: number, fill: Paint, stroke?: string, width = 1): void {
  polygon(ctx, [x + cut, y, x + w - cut, y, x + w, y + cut, x + w, y + h - cut,
    x + w - cut, y + h, x + cut, y + h, x, y + h - cut, x, y + cut], fill, stroke, width);
}

export function glow(ctx: Context, x: number, y: number, rx: number, ry: number, color: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(rx, ry);
  const light = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  light.addColorStop(0, color);
  light.addColorStop(1, color.slice(0, 7) + "00");
  ctx.fillStyle = light;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

export function arc(ctx: Context, x: number, y: number, r: number, a: number, b: number, color: string, width: number): void {
  ctx.beginPath(); ctx.arc(x, y, r, a, b);
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
}

export function surface(width: number, height: number, scale = 1): Context {
  const canvas = document.createElement("canvas");
  canvas.width = width * scale; canvas.height = height * scale;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(scale, scale);
  ctx.lineJoin = "round";
  return ctx;
}
