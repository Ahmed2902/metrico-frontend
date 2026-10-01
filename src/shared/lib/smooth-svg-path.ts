export type SmoothPoint = { x: number; y: number };

/**
 * Build a monotone cubic Hermite curve through the supplied points.
 * The tangent limiter prevents the curve from inventing peaks between observed values while
 * still removing the harsh point-to-point corners of a polyline.
 */
export function smoothSvgPath(points: SmoothPoint[]) {
  if (!points.length) return "";
  if (points.length === 1) return `M${n(points[0]!.x)},${n(points[0]!.y)}`;

  const deltas = points.slice(0, -1).map((point, index) => {
    const next = points[index + 1]!;
    const dx = Math.max(0.0001, next.x - point.x);
    return (next.y - point.y) / dx;
  });
  const tangents = new Array<number>(points.length).fill(0);
  tangents[0] = deltas[0] ?? 0;
  tangents[tangents.length - 1] = deltas.at(-1) ?? 0;

  for (let index = 1; index < points.length - 1; index += 1) {
    const before = deltas[index - 1] ?? 0;
    const after = deltas[index] ?? 0;
    tangents[index] = before * after <= 0 ? 0 : (before + after) / 2;
  }

  for (let index = 0; index < deltas.length; index += 1) {
    const delta = deltas[index]!;
    if (Math.abs(delta) < 1e-9) {
      tangents[index] = 0;
      tangents[index + 1] = 0;
      continue;
    }
    const alpha = tangents[index]! / delta;
    const beta = tangents[index + 1]! / delta;
    const magnitude = alpha * alpha + beta * beta;
    if (magnitude <= 9) continue;
    const limiter = 3 / Math.sqrt(magnitude);
    tangents[index] = limiter * alpha * delta;
    tangents[index + 1] = limiter * beta * delta;
  }

  let path = `M${n(points[0]!.x)},${n(points[0]!.y)}`;
  for (let index = 0; index < points.length - 1; index += 1) {
    const point = points[index]!;
    const next = points[index + 1]!;
    const dx = next.x - point.x;
    const third = dx / 3;
    path += ` C${n(point.x + third)},${n(point.y + tangents[index]! * third)} ${n(next.x - third)},${n(next.y - tangents[index + 1]! * third)} ${n(next.x)},${n(next.y)}`;
  }
  return path;
}

export function smoothSvgAreaPath(points: SmoothPoint[], baseline: number) {
  if (points.length < 2) return "";
  const first = points[0]!;
  const last = points.at(-1)!;
  return `${smoothSvgPath(points)} L${n(last.x)},${n(baseline)} L${n(first.x)},${n(baseline)} Z`;
}

function n(value: number) {
  return value.toFixed(1);
}
