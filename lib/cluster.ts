import { spreadPoints } from './spread';

/**
 * Decides what the map draws at the current zoom:
 *   single  - one event on its own, at its real place
 *   cluster - several nearby events shown as one numbered dot; zooming in splits it
 *   fan     - events at (almost) the same spot, which zooming cannot separate,
 *             fanned out around that spot once the map is zoomed in close
 * Works in screen pixels at the current zoom; `fx`/`fy` are the same point in
 * pixels at the map's maximum zoom, used to tell whether zooming in would help.
 */

export interface MapPoint {
  id: string;
  x: number;
  y: number;
  /** Pixel position at the map's maximum zoom */
  fx: number;
  fy: number;
  /** Marker radius in pixels */
  r: number;
}

export type LayoutItem =
  | { type: 'single'; id: string; x: number; y: number }
  | { type: 'cluster'; ids: string[]; x: number; y: number; splitsOnZoom: boolean }
  | { type: 'fan'; id: string; x: number; y: number; homeX: number; homeY: number };

export interface LayoutOptions {
  /** Points closer than this (pixels) are grouped */
  radius?: number;
  /** From this zoom on, groups that zooming cannot separate are fanned out instead of clustered */
  fanZoom?: number;
  zoom: number;
  /** The map's maximum zoom: there, nothing can be split by zooming, so groups always fan out */
  maxZoom?: number;
  /** Radius (pixels) of a cluster dot, by number of events */
  clusterRadius?: (count: number) => number;
  /** An event that must always be drawn on its own at its real place (the open or touring event) */
  pinnedId?: string | null;
}

export const clusterSize = (count: number): number => Math.round(18 + Math.min(12, 3.2 * Math.log2(count)));

export function layoutMarkers(points: MapPoint[], options: LayoutOptions): LayoutItem[] {
  const radius = options.radius ?? 46;
  const fanZoom = options.fanZoom ?? 6;
  const clusterRadius = options.clusterRadius ?? clusterSize;

  // Greedy grouping around the first point of each group.
  const groups: Array<{ x: number; y: number; members: MapPoint[] }> = [];
  const pinned = points.find((p) => p.id === options.pinnedId);
  if (pinned) groups.push({ x: pinned.x, y: pinned.y, members: [pinned] });
  for (const p of points) {
    if (p === pinned) continue;
    const g = groups.find((gr) => gr.members[0] !== pinned && Math.hypot(gr.x - p.x, gr.y - p.y) <= radius);
    if (g) g.members.push(p);
    else groups.push({ x: p.x, y: p.y, members: [p] });
  }

  const items: LayoutItem[] = [];
  for (const g of groups) {
    const n = g.members.length;
    if (n === 1) {
      const [p] = g.members;
      items.push({ type: 'single', id: p.id, x: p.x, y: p.y });
      continue;
    }
    // Would zooming all the way in separate these events?
    const fcx = g.members.reduce((s, p) => s + p.fx, 0) / n;
    const fcy = g.members.reduce((s, p) => s + p.fy, 0) / n;
    const atMaxZoom = options.zoom >= (options.maxZoom ?? Infinity) - 0.01;
    const splitsOnZoom = !atMaxZoom && g.members.some((p) => Math.hypot(p.fx - fcx, p.fy - fcy) > radius / 2);
    const cx = g.members.reduce((s, p) => s + p.x, 0) / n;
    const cy = g.members.reduce((s, p) => s + p.y, 0) / n;

    if (!splitsOnZoom && options.zoom >= fanZoom) {
      // Zoomed in close on events that share a spot: show them all, fanned out.
      const spread = spreadPoints(g.members.map((p) => ({ id: p.id, x: p.x, y: p.y, r: p.r })), radius, 40);
      for (const p of g.members) {
        const s = spread.get(p.id)!;
        items.push({ type: 'fan', id: p.id, x: s.x, y: s.y, homeX: p.x, homeY: p.y });
      }
    } else {
      items.push({ type: 'cluster', ids: g.members.map((p) => p.id), x: cx, y: cy, splitsOnZoom });
    }
  }

  return separate(items, points, clusterRadius, pinned?.id ?? null);
}

/** Pushes apart any dots that still touch (for example a cluster next to a single event). */
function separate(items: LayoutItem[], points: MapPoint[], clusterRadius: (n: number) => number, pinnedId: string | null): LayoutItem[] {
  const byId = new Map(points.map((p) => [p.id, p]));
  const r = items.map((it) => (it.type === 'cluster' ? clusterRadius(it.ids.length) : byId.get(it.id)!.r));
  const pos = items.map((it) => ({ x: it.x, y: it.y }));
  // The pinned event never moves; whatever touches it steps aside fully.
  const fixed = items.map((it) => it.type === 'single' && it.id === pinnedId);
  for (let iter = 0; iter < 200; iter++) {
    let worst = 0;
    for (let i = 0; i < pos.length; i++) {
      for (let j = i + 1; j < pos.length; j++) {
        let dx = pos[j].x - pos[i].x;
        let dy = pos[j].y - pos[i].y;
        let d = Math.hypot(dx, dy);
        const min = r[i] + r[j] + 3;
        if (d >= min) continue;
        if (d < 0.01) {
          dx = Math.cos(i + j);
          dy = Math.sin(i + j);
          d = 1;
        }
        worst = Math.max(worst, min - d);
        const share = fixed[i] ? [0, 1] : fixed[j] ? [1, 0] : [0.5, 0.5];
        pos[i].x -= (dx / d) * (min - d) * share[0];
        pos[i].y -= (dy / d) * (min - d) * share[0];
        pos[j].x += (dx / d) * (min - d) * share[1];
        pos[j].y += (dy / d) * (min - d) * share[1];
      }
    }
    if (worst < 0.5) break;
  }
  return items.map((it, i) => {
    if (it.type === 'single') {
      const moved = Math.hypot(pos[i].x - it.x, pos[i].y - it.y) > 4;
      // A single event that had to step aside gets a line back to its real place, like a fan.
      return moved ? { type: 'fan', id: it.id, x: pos[i].x, y: pos[i].y, homeX: it.x, homeY: it.y } : it;
    }
    return { ...it, x: pos[i].x, y: pos[i].y };
  });
}
