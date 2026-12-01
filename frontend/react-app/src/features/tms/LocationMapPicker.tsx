import { useEffect, useMemo } from 'react'
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png'
import markerIcon from 'leaflet/dist/images/marker-icon.png'
import markerShadow from 'leaflet/dist/images/marker-shadow.png'
import 'leaflet/dist/leaflet.css'

import { cn } from '@/lib/utils'

// Vite breaks Leaflet's default icon paths — rebind once.
delete (L.Icon.Default.prototype as unknown as { _getIconUrl?: unknown })._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
})

export type MapPoint = { lat: number; lng: number }

type Props = {
  value: MapPoint | null
  onChange: (point: MapPoint) => void
  className?: string
  heightClassName?: string
}

function MapClickHandler({ onPick }: { onPick: (point: MapPoint) => void }) {
  useMapEvents({
    click(e) {
      onPick({ lat: e.latlng.lat, lng: e.latlng.lng })
    },
  })
  return null
}

function Recenter({ point }: { point: MapPoint | null }) {
  const map = useMap()
  useEffect(() => {
    if (!point) return
    map.setView([point.lat, point.lng], Math.max(map.getZoom(), 13), { animate: true })
  }, [map, point?.lat, point?.lng])
  return null
}

const DEFAULT_CENTER: MapPoint = { lat: 33.5731, lng: -7.5898 } // Casablanca

export function LocationMapPicker({
  value,
  onChange,
  className,
  heightClassName = 'h-64',
}: Props) {
  const center = useMemo(() => value ?? DEFAULT_CENTER, [value])

  return (
    <div
      className={cn(
        'overflow-hidden rounded-xl border border-border bg-muted/20',
        heightClassName,
        className,
      )}
    >
      <MapContainer
        center={[center.lat, center.lng]}
        zoom={value ? 14 : 6}
        className="h-full w-full"
        scrollWheelZoom
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
          detectRetina={false}
        />
        <MapClickHandler onPick={onChange} />
        <Recenter point={value} />
        {value ? <Marker position={[value.lat, value.lng]} /> : null}
      </MapContainer>
    </div>
  )
}
