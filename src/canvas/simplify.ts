/**
 * Ramer–Douglas–Peucker polyline simplification.
 *
 * `points` is a flat interleaved array [x0, y0, x1, y1, …].
 * `epsilon` is the maximum allowed perpendicular distance from the simplified
 * line to any omitted point. Returns a new flat array.
 */

function perpendicularDist(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const dx = bx - ax
  const dy = by - ay
  const len2 = dx * dx + dy * dy
  if (len2 === 0) return Math.hypot(px - ax, py - ay)
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2))
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy))
}

function rdp(
  pts: number[],
  first: number,
  last: number,
  epsilon: number,
  keep: boolean[],
): void {
  if (last - first < 2) return // fewer than 2 coords → nothing to simplify

  const ax = pts[first]
  const ay = pts[first + 1]
  const bx = pts[last - 2]
  const by = pts[last - 1]

  let maxDist = 0
  let maxIdx = -1
  for (let i = first + 2; i < last - 2; i += 2) {
    const d = perpendicularDist(pts[i], pts[i + 1], ax, ay, bx, by)
    if (d > maxDist) {
      maxDist = d
      maxIdx = i
    }
  }

  if (maxDist > epsilon) {
    rdp(pts, first, maxIdx + 2, epsilon, keep)
    rdp(pts, maxIdx, last, epsilon, keep)
  } else {
    // Mark interior points to be removed — keep only first and last.
    for (let i = first + 2; i < last - 2; i += 2) {
      keep[i] = false
      keep[i + 1] = false
    }
  }
}

export function simplifyPoints(points: number[], epsilon: number): number[] {
  if (points.length < 4) return points.slice() // need at least 2 points
  // keep[i] tracks whether the coord at index i is kept in the output.
  const keep = new Array<boolean>(points.length).fill(true)
  rdp(points, 0, points.length, epsilon, keep)
  const out: number[] = []
  for (let i = 0; i < points.length; i += 2) {
    if (keep[i] || keep[i + 1]) {
      out.push(points[i], points[i + 1])
    }
  }
  return out
}
