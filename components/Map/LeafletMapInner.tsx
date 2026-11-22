'use client';

import 'leaflet/dist/leaflet.css';

import { memo, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  GeoJSON,
  LayersControl,
  MapContainer,
  Marker,
  CircleMarker,
  Polyline,
  TileLayer,
  Tooltip,
  useMap,
} from 'react-leaflet';
import type { Feature } from 'geojson';
import { boundaryForEvent, type BoundaryData, type EventBoundary } from '@/lib/boundaries';
import { CATEGORY_STYLES, categoryMarkSvg } from '@/lib/categoryStyles';
import { spokenLanguage, titleIn } from '@/lib/narration';
import { clusterSize, layoutMarkers } from '@/lib/cluster';
import { useTimelineStore } from '@/store/useTimelineStore';
import { CATEGORIES, type Category, type HistoricalEvent } from '@/types/event';

export interface LeafletMapInnerProps {
  events: HistoricalEvent[];
  selectedEventId: string | null;
  onSelectEvent: (event: HistoricalEvent) => void;
  /** true: open and return to the India view; false: the whole world */
  indiaFocus: boolean;
  /** Present-day state/province outlines, used to highlight where an event happened */
  boundaries: BoundaryData | null;
  /** true while the drawer and list cover part of the map (not during the tour) */
  reservePanels: boolean;
  /** Stops of a custom tour in order, drawn as a dotted route line (null otherwise) */
  route: Array<[number, number]> | null;
}

const WORLD_CENTER: [number, number] = [20, 0];
const WORLD_ZOOM = 2.5;
/** Centered slightly west of India so it stays clear of the events panel. */
const INDIA_CENTER: [number, number] = [22.5, 77];
const INDIA_ZOOM = 4.5;
const FLY_ZOOM = 5;
const FLY_DURATION_SECONDS = 1.5;

/**
 * Real-world basemaps. All are free and need no API key.
 * "Dark" is the standard OpenStreetMap tile set recolored with a CSS filter
 * (see .geo-tiles-dark in globals.css).
 */
const TOPO_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}';
const TOPO_ATTRIBUTION = 'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ, USGS, and contributors';
const OSM_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const SATELLITE_URL =
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const SATELLITE_ATTRIBUTION =
  'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics, and the GIS User Community';

/**
 * Icon cache: one icon per category x size x selected state (16 in total),
 * shared by all markers, so scrubbing never rebuilds marker DOM.
 * Markers are inline SVG shapes (square, circle, triangle, diamond) with a
 * paper-coloured outline. Major events are larger; nothing pulses.
 * The icon box is larger than the shape so the mark is easy to tap.
 */
const iconCache = new Map<string, L.DivIcon>();

/** Below this zoom (the whole-world view) markers are drawn smaller, so crowded areas stay readable. */
const SMALL_MARKER_ZOOM = 4;

/** Badge radius in pixels, matching getIcon(); used to keep markers from overlapping. */
export const badgeRadius = (isMajor: boolean, small: boolean): number => (small ? (isMajor ? 12 : 9) : isMajor ? 19 : 14);

function getIcon(category: Category, isMajor: boolean, isSelected: boolean, touring = false, small = false): L.DivIcon {
  const spotlight = isSelected && touring;
  const compact = small && !spotlight && !isSelected;
  const key = `${category}-${isMajor ? 'major' : 'minor'}-${isSelected ? 'selected' : 'idle'}${spotlight ? '-tour' : ''}${compact ? '-small' : ''}`;
  const cached = iconCache.get(key);
  if (cached) return cached;

  // The stop the tour is showing is drawn much larger, with a ripple in its category colour.
  const box = spotlight ? 64 : compact ? (isMajor ? 30 : 24) : isMajor ? 44 : 36; // touch target
  const badge = spotlight ? 50 : compact ? (isMajor ? 24 : 18) : isMajor ? 38 : 28; // white round badge
  const mark = spotlight ? 32 : compact ? (isMajor ? 15 : 11) : isMajor ? 24 : 17; // coloured shape inside the badge
  const ring = badge + 12;
  const icon = L.divIcon({
    className: 'geo-divicon',
    html:
      `<div class="geo-mark${isMajor ? ' is-major' : ''}${isSelected ? ' is-selected' : ''}${spotlight ? ' is-touring' : ''}" style="--ring:${ring}px;--badge:${badge}px;--c:${CATEGORY_STYLES[category].color}">` +
      (spotlight ? '<span class="geo-ripple"></span><span class="geo-ripple geo-ripple-late"></span>' : '') +
      `<span class="geo-badge">${categoryMarkSvg(category, mark, '#ffffff', 1.2)}</span>` +
      '</div>',
    iconSize: [box, box],
    iconAnchor: [box / 2, box / 2],
  });
  iconCache.set(key, icon);
  return icon;
}

/**
 * Space to keep clear around the highlighted state so it is never hidden by
 * the top bar, the folded events list, the drawer or the timeline bar.
 * Browsing: desktop has the drawer on the right (24rem) and the timeline bar
 * below; phones have the bottom sheet (up to 58% of the height).
 * Touring: the timeline bar is hidden and only the tour card sits at the bottom.
 */
function framePadding(browsing: boolean): { topLeft: L.Point; bottomRight: L.Point } {
  const desktop = window.matchMedia('(min-width: 768px)').matches;
  const root = getComputedStyle(document.documentElement);
  const dockOffset = parseFloat(root.getPropertyValue('--dock-offset')) || 0;
  // Real height of the top bar, published by TopBar (it grows when filters wrap).
  const top = (parseFloat(root.getPropertyValue('--topbar-offset')) || 130) + 12;

  if (!browsing) {
    // Cinematic tour: slim tour panel at the bottom and, on desktop, the photo
    // and documentation panel on the right.
    return { topLeft: L.point(40, top), bottomRight: L.point(desktop ? 400 : 40, 250) };
  }
  if (desktop) {
    // Below the top bar and the events list title bar (about 56 px), left of the
    // 384 px drawer, above the timeline bar.
    return { topLeft: L.point(40, top + 60), bottomRight: L.point(410, dockOffset + 24) };
  }
  // Phones: the bottom sheet takes the lower part of the screen.
  return { topLeft: L.point(24, top), bottomRight: L.point(24, Math.round(window.innerHeight * 0.6)) };
}

interface MapControllerProps {
  events: HistoricalEvent[];
  selectedEventId: string | null;
  boundary: EventBoundary | null;
  indiaFocus: boolean;
  reservePanels: boolean;
}

/**
 * The only place that moves the camera. When an event is selected (marker,
 * list, drawer arrows or tour) it flies to the whole state/province outline
 * if one is known, otherwise to the event's point.
 */
function MapController({
  events,
  selectedEventId,
  boundary,
  indiaFocus,
  reservePanels,
}: MapControllerProps) {
  const map = useMap();

  // Fly between the India view and the world view when the focus toggles.
  const previousFocusRef = useRef(indiaFocus);
  useEffect(() => {
    if (previousFocusRef.current === indiaFocus) return;
    previousFocusRef.current = indiaFocus;
    if (indiaFocus) map.flyTo(INDIA_CENTER, INDIA_ZOOM, { duration: 1.2 });
    else map.flyTo(WORLD_CENTER, WORLD_ZOOM, { duration: 1.2 });
  }, [indiaFocus, map]);

  // Fly to the selected event. The key stops repeat flights when only the
  // event list or the loaded outlines change underneath.
  const lastKeyRef = useRef<string | null>(null);
  useEffect(() => {
    if (selectedEventId === null) {
      lastKeyRef.current = null;
      return;
    }
    const key = `${selectedEventId}|${boundary?.id ?? ''}`;
    if (lastKeyRef.current === key) return;

    const target = events.find((e) => e.id === selectedEventId);
    if (!target) return;
    lastKeyRef.current = key;

    if (boundary) {
      const [west, south, east, north] = boundary.bounds;
      const { topLeft, bottomRight } = framePadding(reservePanels);
      map.flyToBounds(L.latLngBounds([south, west], [north, east]), {
        paddingTopLeft: topLeft,
        paddingBottomRight: bottomRight,
        maxZoom: 9,
        duration: FLY_DURATION_SECONDS,
      });
    } else {
      map.flyTo([target.lat, target.lng], FLY_ZOOM, { duration: FLY_DURATION_SECONDS });
    }
  }, [events, selectedEventId, boundary, reservePanels, map]);

  return null;
}

/** The whole world with holes cut out where the region is: dims everything else. */
const WORLD_RING: Array<[number, number]> = [[-540, -85], [540, -85], [540, 85], [-540, 85], [-540, -85]];

/**
 * The spotlight gets its own SVG layer with a very large clip margin. With the
 * default margin (10% of the view) the dimmed area shrinks to a small box while
 * the camera zooms out during a flight between stops.
 */
let spotlightRenderer: L.SVG | null = null;
const getSpotlightRenderer = (): L.SVG => (spotlightRenderer ??= L.svg({ padding: 4 }));

function spotlightFeature(geometry: EventBoundary['geometry']): Feature {
  const polygons =
    geometry.type === 'MultiPolygon' ? geometry.coordinates : geometry.type === 'Polygon' ? [geometry.coordinates] : [];
  const holes = polygons.map((poly) => poly[0]);
  return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [WORLD_RING, ...holes] } };
}

/**
 * The state or province where the event happened: a bold outline in the
 * category colour on a white glow, a tinted fill and a coloured name label.
 * During the tour everything outside the region is gently dimmed.
 */
function RegionOutline({ boundary, color, touring }: { boundary: EventBoundary; color: string; touring: boolean }) {
  const feature = useMemo<Feature>(
    () => ({ type: 'Feature', properties: {}, geometry: boundary.geometry }),
    [boundary]
  );
  const spotlight = useMemo(() => spotlightFeature(boundary.geometry), [boundary]);
  return (
    <>
      {touring && (
        <GeoJSON
          key={`${boundary.id}-spotlight`}
          data={spotlight}
          // GeoJSON passes its options on to the polygon it creates, renderer included.
          {...({ renderer: getSpotlightRenderer() } as object)}
          style={{ stroke: false, fillColor: '#1c1915', fillOpacity: 0.42, fillRule: 'evenodd', interactive: false }}
        />
      )}
      {/* White glow underneath keeps the outline readable on any basemap. */}
      <GeoJSON
        key={`${boundary.id}-halo`}
        data={feature}
        style={{ color: '#ffffff', weight: touring ? 11 : 8, opacity: 0.9, fill: false, interactive: false }}
      />
      <GeoJSON
        key={`${boundary.id}-${touring ? 'tour' : 'pick'}`}
        data={feature}
        style={{
          className: 'geo-region',
          color,
          weight: touring ? 4.5 : 3.5,
          lineJoin: 'round',
          fillColor: color,
          fillOpacity: touring ? 0.24 : 0.18,
          interactive: false,
        }}
        onEachFeature={(_feature, layer) => {
          // Build the label as DOM nodes, not a string: Leaflet inserts string content as HTML.
          const label = document.createElement('span');
          label.className = 'geo-region-chip';
          label.style.setProperty('--c', color);
          label.textContent = `${boundary.name}, ${boundary.country}`;
          layer.bindTooltip(label, {
            permanent: true,
            direction: 'center',
            className: 'geo-region-label',
            interactive: false,
          });
        }}
      />
    </>
  );
}

interface EventMarkerProps {
  event: HistoricalEvent;
  /** Where the marker is drawn: the real location, or fanned out next to it */
  position: [number, number];
  isSelected: boolean;
  /** true for the stop the tour is showing: bigger marker and a permanent callout */
  touring: boolean;
  /** Title in the visitor's language, for the tour callout */
  calloutTitle: string;
  /** Draw the smaller marker (whole-world zoom) */
  small: boolean;
  onSelectEvent: (event: HistoricalEvent) => void;
}

/** Memoized so unchanged markers skip rendering while the timeline moves. */
const EventMarker = memo(function EventMarker({ event, position, isSelected, touring, calloutTitle, small, onSelectEvent }: EventMarkerProps) {
  const spotlight = isSelected && touring;
  const icon = getIcon(event.category, event.isMajor, isSelected, touring, small);
  const style = CATEGORY_STYLES[event.category];
  const eventHandlers = useMemo(
    () => ({ click: () => onSelectEvent(event) }),
    [event, onSelectEvent]
  );

  return (
    <Marker
      position={position}
      icon={icon}
      eventHandlers={eventHandlers}
      title={event.title}
      riseOnHover
      zIndexOffset={isSelected ? 1000 : 0}
    >
      {spotlight ? (
        // During the tour the current stop always shows its year and title above the marker.
        <Tooltip key="callout" permanent direction="top" offset={[0, -30]} opacity={1} className="geo-callout">
          <span className="geo-callout-inner" style={{ '--c': style.color } as React.CSSProperties}>
            <span className="geo-callout-year">{event.year}</span>
            <span className="geo-callout-title">{calloutTitle}</span>
          </span>
        </Tooltip>
      ) : (
        <Tooltip key="hover" direction="top" offset={[0, event.isMajor ? -20 : -14]} opacity={1}>
          <span className="geo-popup-title">{event.title}</span>
          <span className="geo-popup-meta">
            {style.label} · {event.dateString} · {event.country}
          </span>
        </Tooltip>
      )}
    </Marker>
  );
});

/** Zoom from which events that share one spot are fanned out instead of grouped. */
const FAN_ZOOM = 6;
const MAX_ZOOM = 10;

/** One numbered dot standing for several nearby events; its ring shows the mix of categories. */
function clusterIcon(members: HistoricalEvent[]): L.DivIcon {
  const n = members.length;
  const size = clusterSize(n) * 2;
  let start = 0;
  const stops = CATEGORIES.map((c) => {
    const share = (members.filter((e) => e.category === c).length / n) * 100;
    const stop = share > 0 ? `${CATEGORY_STYLES[c].color} ${start}% ${start + share}%` : '';
    start += share;
    return stop;
  }).filter(Boolean);
  return L.divIcon({
    className: 'geo-divicon',
    html:
      `<div class="geo-cluster" style="--size:${size}px;background:conic-gradient(${stops.join(',')})">` +
      `<span class="geo-cluster-count">${n}</span></div>`,
    iconSize: [size + 8, size + 8],
    iconAnchor: [(size + 8) / 2, (size + 8) / 2],
  });
}

const ClusterMarker = memo(function ClusterMarker({
  members,
  position,
  splitsOnZoom,
}: {
  members: HistoricalEvent[];
  position: [number, number];
  splitsOnZoom: boolean;
}) {
  const map = useMap();
  const icon = useMemo(() => clusterIcon(members), [members]);
  const years = members.map((e) => e.year);
  const from = Math.min(...years);
  const to = Math.max(...years);
  const eventHandlers = useMemo(
    () => ({
      // Tapping zooms in until the events separate (or fan out, if they share one spot).
      click: () => {
        const bounds = L.latLngBounds(members.map((e) => [e.lat, e.lng] as [number, number]));
        if (splitsOnZoom) map.flyToBounds(bounds, { padding: [80, 80], maxZoom: MAX_ZOOM, duration: 0.8 });
        else map.flyTo(bounds.getCenter(), Math.max(map.getZoom() + 2, FAN_ZOOM + 1), { duration: 0.8 });
      },
    }),
    [map, members, splitsOnZoom]
  );
  return (
    <Marker
      position={position}
      icon={icon}
      eventHandlers={eventHandlers}
      title={`${members.length} events, ${from}${to > from ? `–${to}` : ''}. Tap to zoom in.`}
      keyboard
      riseOnHover
    >
      <Tooltip direction="top" offset={[0, -clusterSize(members.length) - 4]} opacity={1}>
        <span className="geo-popup-title">{members.length} events here</span>
        <span className="geo-popup-meta">
          {from}
          {to > from ? `–${to}` : ''} · Tap to zoom in
        </span>
      </Tooltip>
    </Marker>
  );
});

/**
 * Draws the events. Zoomed out, nearby events become one numbered dot that
 * splits as you zoom in; events that share one spot (such as the many in
 * Delhi) fan out once you are zoomed in close, with thin lines and a dot at
 * the real place. The open or touring event is always drawn on its own.
 */
function SpreadMarkers({
  events,
  selectedEventId,
  touring,
  language,
  onSelectEvent,
}: {
  events: HistoricalEvent[];
  selectedEventId: string | null;
  touring: boolean;
  language: 'en' | 'hi';
  onSelectEvent: (event: HistoricalEvent) => void;
}) {
  const map = useMap();
  const [zoom, setZoom] = useState(() => map.getZoom());
  useEffect(() => {
    const update = () => setZoom(map.getZoom());
    map.on('zoomend', update);
    return () => {
      map.off('zoomend', update);
    };
  }, [map]);

  const small = zoom < SMALL_MARKER_ZOOM;
  const layout = useMemo(() => {
    const byId = new Map(events.map((e) => [e.id, e]));
    const points = events.map((e) => {
      const p = map.project([e.lat, e.lng], zoom);
      const f = map.project([e.lat, e.lng], MAX_ZOOM);
      const enlarged = e.id === selectedEventId;
      return { id: e.id, x: p.x, y: p.y, fx: f.x, fy: f.y, r: enlarged ? (touring ? 26 : 20) : badgeRadius(e.isMajor, small) };
    });
    const items = layoutMarkers(points, { zoom, maxZoom: MAX_ZOOM, fanZoom: FAN_ZOOM, pinnedId: selectedEventId });
    const toLatLng = (x: number, y: number): [number, number] => {
      const ll = map.unproject([x, y], zoom);
      return [ll.lat, ll.lng];
    };
    const singles: Array<{ event: HistoricalEvent; position: [number, number] }> = [];
    const clusters: Array<{ key: string; members: HistoricalEvent[]; position: [number, number]; splitsOnZoom: boolean }> = [];
    const legs: Array<[[number, number], [number, number]]> = [];
    const hubs = new Map<string, [number, number]>();
    for (const it of items) {
      if (it.type === 'cluster') {
        const members = it.ids.map((id) => byId.get(id)!);
        clusters.push({ key: it.ids.join('|'), members, position: toLatLng(it.x, it.y), splitsOnZoom: it.splitsOnZoom });
      } else if (it.type === 'single') {
        const e = byId.get(it.id)!;
        singles.push({ event: e, position: [e.lat, e.lng] });
      } else {
        const e = byId.get(it.id)!;
        const at = toLatLng(it.x, it.y);
        const home = toLatLng(it.homeX, it.homeY);
        singles.push({ event: e, position: at });
        legs.push([home, at]);
        hubs.set(`${Math.round(it.homeX)},${Math.round(it.homeY)}`, home);
      }
    }
    return { singles, clusters, legs, hubs: [...hubs.values()] };
  }, [events, zoom, map, small, selectedEventId, touring]);

  return (
    <>
      {layout.legs.length > 0 && (
        <Polyline
          positions={layout.legs}
          pathOptions={{ color: '#1c1915', weight: 1.5, opacity: 0.55, interactive: false }}
        />
      )}
      {layout.hubs.map((hub) => (
        <CircleMarker
          key={`${hub[0]},${hub[1]}`}
          center={hub}
          radius={4}
          pathOptions={{ color: '#ffffff', weight: 2, fillColor: '#1c1915', fillOpacity: 1, interactive: false }}
        />
      ))}
      {layout.clusters.map((c) => (
        <ClusterMarker key={c.key} members={c.members} position={c.position} splitsOnZoom={c.splitsOnZoom} />
      ))}
      {layout.singles.map(({ event, position }) => (
        <EventMarker
          key={event.id}
          event={event}
          position={position}
          isSelected={event.id === selectedEventId}
          touring={touring && event.id === selectedEventId}
          calloutTitle={event.id === selectedEventId ? titleIn(event, spokenLanguage(event, language)) : event.title}
          small={small}
          onSelectEvent={onSelectEvent}
        />
      ))}
    </>
  );
}

export default function LeafletMapInner({
  events,
  selectedEventId,
  onSelectEvent,
  indiaFocus,
  boundaries,
  reservePanels,
  route,
}: LeafletMapInnerProps) {
  // Only the first value matters: MapContainer reads center and zoom once.
  const initialIndiaFocus = useRef(indiaFocus).current;

  const boundary = useMemo(
    () => boundaryForEvent(boundaries, selectedEventId),
    [boundaries, selectedEventId]
  );
  const selectedCategory = events.find((e) => e.id === selectedEventId)?.category;
  // reservePanels is false while a tour is running.
  const touring = !reservePanels && selectedEventId !== null;
  const language = useTimelineStore((s) => s.language);
  const outlineColor = selectedCategory ? CATEGORY_STYLES[selectedCategory].color : '#1c1915';

  return (
    <MapContainer
      center={initialIndiaFocus ? INDIA_CENTER : WORLD_CENTER}
      zoom={initialIndiaFocus ? INDIA_ZOOM : WORLD_ZOOM}
      minZoom={2}
      maxZoom={10}
      zoomSnap={0.5}
      zoomDelta={0.5}
      worldCopyJump={true}
      zoomControl={false}
      attributionControl={true}
      style={{ width: '100%', height: '100%' }}
    >
      <LayersControl position="bottomleft" collapsed={false}>
        <LayersControl.BaseLayer checked name="Colourful">
          <TileLayer url={TOPO_URL} attribution={TOPO_ATTRIBUTION} maxNativeZoom={18} />
        </LayersControl.BaseLayer>
        <LayersControl.BaseLayer name="Street">
          <TileLayer url={OSM_URL} attribution={OSM_ATTRIBUTION} maxNativeZoom={19} />
        </LayersControl.BaseLayer>
        <LayersControl.BaseLayer name="Satellite">
          <TileLayer url={SATELLITE_URL} attribution={SATELLITE_ATTRIBUTION} maxNativeZoom={18} />
        </LayersControl.BaseLayer>
        <LayersControl.BaseLayer name="Dark">
          <TileLayer
            url={OSM_URL}
            attribution={OSM_ATTRIBUTION}
            className="geo-tiles-dark"
            maxNativeZoom={19}
          />
        </LayersControl.BaseLayer>
      </LayersControl>

      <MapController
        events={events}
        selectedEventId={selectedEventId}
        boundary={boundary}
        indiaFocus={indiaFocus}
        reservePanels={reservePanels}
      />

      {route && route.length > 1 && (
        <Polyline
          positions={route}
          pathOptions={{ color: '#1c1915', weight: 2, opacity: 0.8, dashArray: '1 7', lineCap: 'round', interactive: false }}
        />
      )}

      {boundary && <RegionOutline boundary={boundary} color={outlineColor} touring={touring} />}

      <SpreadMarkers
        events={events}
        selectedEventId={selectedEventId}
        touring={touring}
        language={language}
        onSelectEvent={onSelectEvent}
      />
    </MapContainer>
  );
}
