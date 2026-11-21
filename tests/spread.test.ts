import { describe, expect, it } from 'vitest';
import { spreadPoints } from '@/lib/spread';

const minGap = (pts: Array<{ x: number; y: number }>) => {
  let min = Infinity;
  for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) min = Math.min(min, Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y));
  return min;
};

describe('spreadPoints', () => {
  it('leaves markers that are far apart where they are', () => {
    const out = spreadPoints([{ id: 'a', x: 0, y: 0 }, { id: 'b', x: 200, y: 0 }]);
    expect(out.get('a')).toMatchObject({ x: 0, y: 0, moved: false });
    expect(out.get('b')).toMatchObject({ x: 200, y: 0, moved: false });
  });

  it.each([2, 3, 5, 8, 9, 15, 25])('fans out %i markers at the same spot so none overlap', (n) => {
    const points = Array.from({ length: n }, (_, i) => ({ id: String(i), x: 100 + (i % 3), y: 100 }));
    const out = spreadPoints(points, 30, 38);
    expect(out.size).toBe(n);
    const placed = [...out.values()];
    expect(placed.filter((p) => p.moved).length).toBeGreaterThanOrEqual(n - 1);
    expect(minGap(placed)).toBeGreaterThanOrEqual(30); // markers are up to 38 px wide
    for (const p of placed) expect(Math.hypot(p.x - p.cx, p.y - p.cy)).toBeLessThan(38 * Math.sqrt(n) + 40); // stays near its real place
  });

  it('separates markers by their real sizes', () => {
    const points = Array.from({ length: 12 }, (_, i) => ({ id: String(i), x: 50, y: 50, r: i % 2 ? 19 : 14 }));
    const out = spreadPoints(points);
    const placed = points.map((p) => ({ ...out.get(p.id)!, r: p.r }));
    for (let i = 0; i < placed.length; i++)
      for (let j = i + 1; j < placed.length; j++)
        expect(Math.hypot(placed[i].x - placed[j].x, placed[i].y - placed[j].y)).toBeGreaterThanOrEqual(placed[i].r + placed[j].r);
  });

  it('keeps every id', () => {
    const points = Array.from({ length: 40 }, (_, i) => ({ id: `e${i}`, x: (i % 4) * 10, y: Math.floor(i / 4) * 200 }));
    expect([...spreadPoints(points).keys()].sort()).toEqual(points.map((p) => p.id).sort());
  });
});
