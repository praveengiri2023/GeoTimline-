'use client';

import 'leaflet/dist/leaflet.css';

import { memo, useEffect, useMemo, useRef } from 'react';
import L from 'leaflet';
import {
  GeoJSON,
  LayersControl,
  MapContainer,
  Marker,
  Polyline,
  TileLayer,
  Tooltip,
  useMap,
} from 'react-leaflet';
import type { Feature } from 'geojson';
import { boundaryForEvent, type BoundaryData, type EventBoundary } from '@/lib/boundaries';
import { CATEGORY_STYLES, categoryMarkSvg } from '@/lib/categoryStyles';
import type { Category, HistoricalEvent } from '@/types/event';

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

function getIcon(category: Category, isMajor: boolean, isSelected: boolean): L.DivIcon {
  const key = `${category}-${isMajor ? 'major' : 'minor'}-${isSelected ? 'selected' : 'idle'}`;
  const cached = iconCache.get(key);
  if (cached) return cached;

  const box = isMajor ? 44 : 36; // touch target
  const badge = isMajor ? 38 : 28; // white round badge
  const mark = isMajor ? 24 : 17; // coloured shape inside the badge
  const ring = badge + 12;
  const icon = L.divIcon({
    className: 'geo-divicon',
    html:
      `<div class="geo-mark${isMajor ? ' is-major' : ''}${isSelected ? ' is-selected' : ''}" style="--ring:${ring}px;--badge:${badge}px">` +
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

/** Thin dashed, lightly filled outline of the state/province, with its name. */
function RegionOutline({ boundary, color }: { boundary: EventBoundary; color: string }) {
  const feature = useMemo<Feature>(
    () => ({ type: 'Feature', properties: {}, geometry: boundary.geometry }),
    [boundary]
  );
  return (
    <>
      {/* Paper-coloured halo underneath keeps the outline readable on any basemap. */}
      <GeoJSON
        key={`${boundary.id}-halo`}
        data={feature}
        style={{ color: '#fbf9f4', weight: 6, opacity: 0.85, fill: false, interactive: false }}
      />
      <GeoJSON
        key={boundary.id}
        data={feature}
        style={{
          color,
          weight: 2.5,
          dashArray: '6 4',
          fillColor: color,
          fillOpacity: 0.12,
          interactive: false,
        }}
      onEachFeature={(_feature, layer) => {
        // Pass a DOM node, not a string: Leaflet inserts string content as HTML.
        const label = document.createElement('span');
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
  isSelected: boolean;
  onSelectEvent: (event: HistoricalEvent) => void;
}

/** Memoized so unchanged markers skip rendering while the timeline moves. */
const EventMarker = memo(function EventMarker({ event, isSelected, onSelectEvent }: EventMarkerProps) {
  const position = useMemo<[number, number]>(() => [event.lat, event.lng], [event.lat, event.lng]);
  const icon = getIcon(event.category, event.isMajor, isSelected);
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
      <Tooltip direction="top" offset={[0, event.isMajor ? -20 : -14]} opacity={1}>
        <span className="geo-popup-title">{event.title}</span>
        <span className="geo-popup-meta">
          {CATEGORY_STYLES[event.category].label} · {event.dateString} · {event.country}
        </span>
      </Tooltip>
    </Marker>
  );
});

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

      {boundary && <RegionOutline boundary={boundary} color={outlineColor} />}

      {events.map((event) => (
        <EventMarker
          key={event.id}
          event={event}
          isSelected={event.id === selectedEventId}
          onSelectEvent={onSelectEvent}
        />
      ))}
    </MapContainer>
  );
}
