/**
 * Keeps every marker visible when several events happened in (almost) the same
 * place, such as the many events in Delhi. Markers closer than `threshold`
 * pixels form a group; a group's markers are fanned out around the group's
 * real location (a circle for small groups, a sunflower pattern for big ones). The map
 * draws a thin line from each fanned-out marker back to the real spot.
 * Works in screen pixels, so it is recomputed whenever the zoom changes.
 */

export interface PixelPoint {
  id: string;
  x: number;
  y: number;
  /** Radius of the drawn marker in pixels (big events have bigger markers) */
  r?: number;
}

export interface SpreadPoint {
  x: number;
  y: number;
  /** true if the marker was moved away from its real location */
  moved: boolean;
  /** The group's real location (the centre of the fan) */
  cx: number;
  cy: number;
}

export function spreadPoints(points: PixelPoint[], threshold = 30, spacing = 38): Map<string, SpreadPoint> {
  const fanned = fanOut(points, threshold, spacing);
  return relax(points, fanned, spacing / 2);
}

/**
 * Fans and neighbouring markers can still touch (for example the Delhi fan and
 * the markers in Punjab). Gently push apart any two markers closer than
 * their two radii plus a small margin, while a weak pull keeps each one near where it really is.
 */
function relax(points: PixelPoint[], placed: Map<string, SpreadPoint>, defaultRadius: number): Map<string, SpreadPoint> {
  const ids = points.map((p) => p.id);
  const home = new Map(points.map((p) => [p.id, p]));
  const pos = ids.map((id) => ({ ...placed.get(id)! }));
  const radius = points.map((p) => p.r ?? defaultRadius);
  for (let iter = 0; iter < 600; iter++) {
    // Weak pull towards the real location keeps the layout compact; the last
    // rounds only separate, so the result never ends with two markers touching.
    const pull = iter < 500 ? 0.01 : 0;
    for (let i = 0; pull > 0 && i < pos.length; i++) {
      const h = home.get(ids[i])!;
      pos[i].x += (h.x - pos[i].x) * pull;
      pos[i].y += (h.y - pos[i].y) * pull;
    }
    let worst = 0;
    for (let i = 0; i < pos.length; i++) {
      for (let j = i + 1; j < pos.length; j++) {
        let dx = pos[j].x - pos[i].x;
        let dy = pos[j].y - pos[i].y;
        let d = Math.hypot(dx, dy);
        const minGap = radius[i] + radius[j] + 3;
        if (d >= minGap) continue;
        if (d < 0.01) {
          dx = Math.cos(i + j);
          dy = Math.sin(i + j);
          d = 1;
        }
        const push = (minGap - d) / 2;
        worst = Math.max(worst, minGap - d);
        pos[i].x -= (dx / d) * push;
        pos[i].y -= (dy / d) * push;
        pos[j].x += (dx / d) * push;
        pos[j].y += (dy / d) * push;
      }
    }
    if (worst < 0.5 && (pull === 0 || iter > 60)) break;
  }
  const out = new Map<string, SpreadPoint>();
  ids.forEach((id, i) => {
    const h = home.get(id)!;
    const moved = Math.hypot(pos[i].x - h.x, pos[i].y - h.y) > 4;
    // The line from a moved marker goes back to its own real location.
    out.set(id, { x: pos[i].x, y: pos[i].y, moved, cx: h.x, cy: h.y });
  });
  return out;
}

function fanOut(points: PixelPoint[], threshold: number, spacing: number): Map<string, SpreadPoint> {
  // Group points that are within `threshold` pixels of a group's first point.
  const groups: Array<{ x: number; y: number; members: PixelPoint[] }> = [];
  for (const p of points) {
    const group = groups.find((g) => Math.hypot(g.x - p.x, g.y - p.y) <= threshold);
    if (group) group.members.push(p);
    else groups.push({ x: p.x, y: p.y, members: [p] });
  }

  const out = new Map<string, SpreadPoint>();
  for (const g of groups) {
    const n = g.members.length;
    if (n === 1) {
      const [p] = g.members;
      out.set(p.id, { x: p.x, y: p.y, moved: false, cx: p.x, cy: p.y });
      continue;
    }
    const cx = g.members.reduce((s, p) => s + p.x, 0) / n;
    const cy = g.members.reduce((s, p) => s + p.y, 0) / n;
    g.members.forEach((p, i) => {
      let dx: number;
      let dy: number;
      if (n <= 8) {
        // Circle with room for every marker, starting at the top.
        const radius = Math.max(spacing * 0.75, (n * spacing) / (2 * Math.PI));
        const angle = -Math.PI / 2 + (i / n) * 2 * Math.PI;
        dx = radius * Math.cos(angle);
        dy = radius * Math.sin(angle);
      } else {
        // Sunflower pattern (golden angle): even spacing for big groups, centre left free.
        const radius = spacing * 0.64 * Math.sqrt(i + 1.6);
        const angle = i * 2.39996;
        dx = radius * Math.cos(angle);
        dy = radius * Math.sin(angle);
      }
      out.set(p.id, { x: cx + dx, y: cy + dy, moved: true, cx, cy });
    });
  }
  return out;
}
