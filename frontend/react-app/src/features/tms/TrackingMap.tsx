import { useEffect, useMemo, useRef } from 'react'
import { Circle, MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from 'react-leaflet'
import L from 'leaflet'
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png'
import markerIcon from 'leaflet/dist/images/marker-icon.png'
import markerShadow from 'leaflet/dist/images/marker-shadow.png'
import 'leaflet/dist/leaflet.css'
import { cn } from '@/lib/utils'

delete (L.Icon.Default.prototype as unknown as { _getIconUrl?: unknown })._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
})

export type TrackMarker = {
  id: string
  lat: number
  lng: number
  label?: string
  kind?: 'vehicle' | 'origin' | 'destination' | 'geofence' | 'stop'
  selected?: boolean
  headingDeg?: number | null
  accuracyM?: number | null
}

export type TrackPath = { lat: number; lng: number }[]

type GeofenceCircle = {
  id: string
  lat: number
  lng: number
  radiusM: number
  label?: string
}

type Props = {
  markers?: TrackMarker[]
  plannedPath?: TrackPath
  remainingPath?: TrackPath
  actualPath?: TrackPath
  geofences?: GeofenceCircle[]
  className?: string
  heightClassName?: string
  showLegend?: boolean
  /** Follow selected/vehicle marker (Uber-style camera). */
  followMode?: boolean
  followZoom?: number
  onMarkerClick?: (id: string) => void
}

function pinIcon(kind: TrackMarker['kind'], selected?: boolean, label?: string) {
  const colors: Record<string, string> = {
    vehicle: selected ? '#0f766e' : '#115e59',
    origin: '#2563eb',
    destination: '#dc2626',
    stop: '#7c3aed',
    geofence: '#d97706',
  }
  const color = colors[kind || 'vehicle'] || '#0f766e'
  const text =
    kind === 'vehicle' ? 'YOU' : kind === 'destination' ? 'TARGET' : kind === 'origin' ? 'PICKUP' : 'STOP'
  // Use iconAnchor (not CSS transform) so Firefox does not warn about scroll-linked effects while panning.
  return L.divIcon({
    className: 'elogi-track-pin',
    html: `<div style="display:flex;flex-direction:column;align-items:center;width:140px;">
      <div style="background:${color};color:#fff;font:700 10px/1 system-ui,sans-serif;padding:4px 8px;border-radius:999px;box-shadow:0 2px 8px rgba(0,0,0,.25);white-space:nowrap;">${text}</div>
      <div style="width:0;height:0;border-left:7px solid transparent;border-right:7px solid transparent;border-top:10px solid ${color};"></div>
      ${label ? `<div style="margin-top:4px;max-width:140px;background:rgba(255,255,255,.95);border:1px solid #e2e8f0;border-radius:6px;padding:2px 6px;font:600 10px/1.2 system-ui;color:#0f172a;text-align:center;">${label}</div>` : ''}
    </div>`,
    iconSize: [140, 56],
    iconAnchor: [70, 22],
  })
}

/** Keep Leaflet marker glued to live lat/lng (Uber-style moving pin). */
function LiveMarker({
  marker,
  onClick,
}: {
  marker: TrackMarker
  onClick?: (id: string) => void
}) {
  const ref = useRef<L.Marker | null>(null)
  useEffect(() => {
    ref.current?.setLatLng([marker.lat, marker.lng])
  }, [marker.lat, marker.lng])

  return (
    <Marker
      ref={ref}
      position={[marker.lat, marker.lng]}
      icon={pinIcon(marker.kind, marker.selected, marker.label)}
      eventHandlers={{ click: () => onClick?.(marker.id) }}
    >
      {marker.label ? <Popup>{marker.label}</Popup> : null}
    </Marker>
  )
}

function FitOrFollow({
  markers,
  paths,
  followMode,
  followZoom,
}: {
  markers: TrackMarker[]
  paths: TrackPath[]
  followMode: boolean
  followZoom: number
}) {
  const map = useMap()
  const follow = markers.find((m) => m.selected || m.kind === 'vehicle')
  const lastFollowRef = useRef<string>('')

  useEffect(() => {
    // Live share: camera locks on YOU only — never re-fit to trip/target/roads.
    if (followMode && follow) {
      const key = `${follow.id}:${follow.lat.toFixed(6)},${follow.lng.toFixed(6)}`
      if (key === lastFollowRef.current) return
      lastFollowRef.current = key
      // panTo without animation avoids Firefox scroll-linked / async-pan warnings.
      if (map.getZoom() < followZoom) {
        map.setView([follow.lat, follow.lng], followZoom, { animate: false })
      } else {
        map.panTo([follow.lat, follow.lng], { animate: false })
      }
      return
    }
    lastFollowRef.current = ''
    const pts: [number, number][] = [
      ...markers.map((m) => [m.lat, m.lng] as [number, number]),
      ...paths.flatMap((p) => p.map((x) => [x.lat, x.lng] as [number, number])),
    ]
    if (pts.length === 0) return
    if (pts.length === 1) {
      map.setView(pts[0], followZoom, { animate: false })
      return
    }
    map.fitBounds(L.latLngBounds(pts), { padding: [40, 40], animate: false })
  }, [map, markers, paths, followMode, followZoom, follow?.lat, follow?.lng, follow?.id])

  return null
}

const DEFAULT: [number, number] = [33.5731, -7.5898]

export function TrackingMap({
  markers = [],
  plannedPath = [],
  remainingPath = [],
  actualPath = [],
  geofences = [],
  className,
  heightClassName = 'h-[28rem]',
  showLegend = false,
  followMode = false,
  followZoom = 15,
  onMarkerClick,
}: Props) {
  const center = useMemo<[number, number]>(() => {
    const first = markers.find((m) => m.selected) || markers.find((m) => m.kind === 'vehicle') || markers[0]
    return first ? [first.lat, first.lng] : DEFAULT
  }, [markers])

  const vehicle = markers.find((m) => m.kind === 'vehicle' || m.selected)

  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-xl border border-border bg-muted/20',
        heightClassName,
        className,
      )}
    >
      <MapContainer
        center={center}
        zoom={followMode ? followZoom : 12}
        className="h-full w-full"
        scrollWheelZoom
        zoomControl
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          // Free OSM tiles (no API key). Single host avoids CARTO "API KEY REQUIRED" watermarks.
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
          detectRetina={false}
        />
        <FitOrFollow
          markers={markers}
          paths={[plannedPath, remainingPath, actualPath]}
          followMode={followMode}
          followZoom={followZoom}
        />
        {plannedPath.length >= 2 ? (
          <Polyline
            positions={plannedPath.map((p) => [p.lat, p.lng] as [number, number])}
            pathOptions={{ color: '#94a3b8', dashArray: '6 10', weight: 4, opacity: 0.75 }}
          />
        ) : null}
        {remainingPath.length >= 2 ? (
          <Polyline
            positions={remainingPath.map((p) => [p.lat, p.lng] as [number, number])}
            pathOptions={{ color: '#2563eb', weight: 5, opacity: 0.95 }}
          />
        ) : null}
        {actualPath.length >= 2 ? (
          <Polyline
            positions={actualPath.map((p) => [p.lat, p.lng] as [number, number])}
            pathOptions={{ color: '#0f766e', weight: 4, opacity: 0.9 }}
          />
        ) : null}
        {geofences.map((g) => (
          <Circle
            key={g.id}
            center={[g.lat, g.lng]}
            radius={g.radiusM}
            pathOptions={{ color: '#d97706', fillOpacity: 0.08, weight: 1 }}
          >
            {g.label ? <Popup>{g.label}</Popup> : null}
          </Circle>
        ))}
        {vehicle?.accuracyM != null && vehicle.accuracyM > 0 ? (
          <Circle
            center={[vehicle.lat, vehicle.lng]}
            radius={vehicle.accuracyM}
            pathOptions={{ color: '#0f766e', fillColor: '#14b8a6', fillOpacity: 0.12, weight: 1 }}
          />
        ) : null}
        {markers.map((m) =>
          m.kind === 'vehicle' || m.selected ? (
            <LiveMarker key={m.id} marker={m} onClick={onMarkerClick} />
          ) : (
            <Marker
              key={m.id}
              position={[m.lat, m.lng]}
              icon={pinIcon(m.kind, m.selected, m.label)}
              eventHandlers={{ click: () => onMarkerClick?.(m.id) }}
            >
              {m.label ? <Popup>{m.label}</Popup> : null}
            </Marker>
          ),
        )}
      </MapContainer>
      {showLegend ? (
        <div className="pointer-events-none absolute bottom-3 left-3 rounded-lg border bg-white/95 px-3 py-2 text-[11px] shadow-sm">
          <div className="flex items-center gap-2">
            <span className="inline-block h-0.5 w-5 border-t-2 border-dashed border-slate-400" />
            Full planned road
          </div>
          <div className="mt-1 flex items-center gap-2">
            <span className="inline-block h-0.5 w-5 bg-blue-600" />
            Route to target
          </div>
          <div className="mt-1 flex items-center gap-2">
            <span className="inline-block h-0.5 w-5 bg-teal-700" />
            Driven trail
          </div>
        </div>
      ) : null}
    </div>
  )
}
