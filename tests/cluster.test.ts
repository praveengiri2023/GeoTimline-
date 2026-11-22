import { describe, expect, it } from 'vitest';
import { clusterSize, layoutMarkers, type LayoutItem, type MapPoint } from '@/lib/cluster';

const pt = (id: string, x: number, y: number, fx = x * 100, fy = y * 100): MapPoint => ({ id, x, y, fx, fy, r: 14 });
const ids = (items: LayoutItem[]) => items.flatMap((it) => (it.type === 'cluster' ? it.ids : [it.id])).sort();
const radiusOf = (it: LayoutItem) => (it.type === 'cluster' ? clusterSize(it.ids.length) : 14);

describe('layoutMarkers', () => {
  it('keeps far-apart events as single markers', () => {
    const items = layoutMarkers([pt('a', 0, 0), pt('b', 300, 0)], { zoom: 3 });
    expect(items.map((i) => i.type)).toEqual(['single', 'single']);
  });

  it('groups nearby events into one numbered dot when zoomed out', () => {
    const items = layoutMarkers([pt('a', 100, 100), pt('b', 110, 105), pt('c', 120, 95)], { zoom: 3 });
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ type: 'cluster', ids: ['a', 'b', 'c'], splitsOnZoom: true });
  });

  it('fans out events that share one spot once zoomed in close', () => {
    // Same place even at maximum zoom (like the events in Delhi).
    const same = ['a', 'b', 'c', 'd'].map((id, i) => pt(id, 200 + i, 200, 5000 + i, 5000));
    expect(layoutMarkers(same, { zoom: 4, fanZoom: 6 })[0].type).toBe('cluster');
    const zoomedIn = layoutMarkers(same, { zoom: 7, fanZoom: 6 });
    expect(zoomedIn.every((i) => i.type === 'fan')).toBe(true);
  });

  it('always fans out at the maximum zoom, where zooming cannot help any more', () => {
    const near = ['a', 'b', 'c'].map((id, i) => pt(id, 300 + i * 8, 300, 300 + i * 30, 300));
    expect(layoutMarkers(near, { zoom: 9, maxZoom: 10 })[0].type).toBe('cluster');
    expect(layoutMarkers(near, { zoom: 10, maxZoom: 10 }).every((i) => i.type === 'fan')).toBe(true);
  });

  it('never puts the open or touring event inside a cluster', () => {
    const items = layoutMarkers([pt('a', 100, 100), pt('b', 105, 100), pt('c', 110, 100)], { zoom: 3, pinnedId: 'b' });
    const pinned = items.find((i) => i.type === 'single' && i.id === 'b');
    expect(pinned).toMatchObject({ x: 100 + 5, y: 100 });
    expect(items.find((i) => i.type === 'cluster')).toMatchObject({ ids: ['a', 'c'] });
  });

  it('accounts for every event exactly once, with no dots overlapping', () => {
    const points = Array.from({ length: 120 }, (_, i) => pt(`e${i}`, (i * 37) % 400, (i * 53) % 300));
    for (const zoom of [2.5, 4.5, 7]) {
      const items = layoutMarkers(points, { zoom });
      expect(ids(items)).toEqual(points.map((p) => p.id).sort());
      for (let i = 0; i < items.length; i++)
        for (let j = i + 1; j < items.length; j++)
          expect(Math.hypot(items[i].x - items[j].x, items[i].y - items[j].y)).toBeGreaterThanOrEqual(radiusOf(items[i]) + radiusOf(items[j]));
    }
  });
});
