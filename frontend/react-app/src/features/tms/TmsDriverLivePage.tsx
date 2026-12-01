import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Crosshair,
  ExternalLink,
  Flag,
  MapPinned,
  Navigation,
  Radio,
  SatelliteDish,
  Target,
} from 'lucide-react'
import { useAuth } from '../../core/auth/AuthContext'
import {
  Button,
  ErrorState,
  Field,
  LoadingState,
  PageHeader,
  Select,
  useToast,
} from '../../shared/ui'
import { organisationApi } from '../warehouse/warehouse.api'
import { SectionCard } from '@/shared/components/SectionCard'
import { Badge } from '@/components/ui/badge'
import { Button as ShadcnButton } from '@/components/ui/button'
import { TrackingMap } from './TrackingMap'
import {
  LIVE_GEO_OPTIONS,
  LIVE_GEO_POLL_OPTIONS,
  bearingDeg,
  compassLabel,
  fetchRoadToTarget,
  formatDistance,
  formatEta,
  haversineKm,
  mapsVerifyUrl,
  parseDeviceFix,
  type LatLng,
} from './geo.nav'
import {
  clearOfflineQueue,
  enqueueOfflineFix,
  fixQualityFromAccuracy,
  fixQualityLabel,
  loadOfflineQueue,
  saveOfflineQueue,
  type FixQuality,
} from './gps.live'
import {
  tmsDriversApi,
  tmsTrackingApi,
  type TmsDriver,
  type TmsDriverLiveSession,
  type TmsTripTrack,
} from './tms.api'

type LiveFix = {
  lat: number
  lng: number
  accuracyM: number | null
  speedKmh: number | null
  headingDeg: number | null
  at: string
  quality: FixQuality
}

type GpsPhase = 'idle' | 'acquiring' | 'live' | 'error'

/**
 * WhatsApp-like live share for any browser device.
 * Exact GPS only when the device reports precise accuracy; otherwise labeled approximate.
 */
export function TmsDriverLivePage() {
  const auth = useAuth()
  const toast = useToast()
  const [drivers, setDrivers] = useState<TmsDriver[]>([])
  const [driverId, setDriverId] = useState('')
  const [session, setSession] = useState<TmsDriverLiveSession | null>(null)
  const [trip, setTrip] = useState<TmsTripTrack | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [phase, setPhase] = useState<GpsPhase>('idle')
  const [liveFix, setLiveFix] = useState<LiveFix | null>(null)
  const [trail, setTrail] = useState<LatLng[]>([])
  const [remainingPath, setRemainingPath] = useState<LatLng[]>([])
  const [roadKm, setRoadKm] = useState<number | null>(null)
  const [roadEtaMin, setRoadEtaMin] = useState<number | null>(null)
  const [geoError, setGeoError] = useState<string | null>(null)
  const [pageHidden, setPageHidden] = useState(false)
  const [online, setOnline] = useState(typeof navigator !== 'undefined' ? navigator.onLine : true)
  const [queuedCount, setQueuedCount] = useState(() => loadOfflineQueue().length)
  const [wakeLockActive, setWakeLockActive] = useState(false)

  const watchRef = useRef<number | null>(null)
  const pollRef = useRef<number | null>(null)
  const lastSentRef = useRef(0)
  const lastRouteFetchRef = useRef(0)
  const sharingRef = useRef(false)
  const hasFixRef = useRef(false)
  const driverIdRef = useRef(driverId)
  const targetRef = useRef<LatLng | null>(null)
  const wakeLockRef = useRef<WakeLockSentinel | null>(null)
  const flushBusyRef = useRef(false)

  const target = useMemo<LatLng | null>(() => {
    if (session?.target?.lat != null && session.target.lng != null) {
      return { lat: Number(session.target.lat), lng: Number(session.target.lng) }
    }
    if (session?.destination?.lat != null && session.destination.lng != null) {
      return { lat: Number(session.destination.lat), lng: Number(session.destination.lng) }
    }
    return null
  }, [session])

  const targetName = session?.targetLabel || session?.destCity || 'Destination'
  const sharing = phase === 'acquiring' || phase === 'live'

  useEffect(() => {
    driverIdRef.current = driverId
  }, [driverId])

  useEffect(() => {
    targetRef.current = target
  }, [target])

  const loadDrivers = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const org = await organisationApi.get()
      const list = await tmsDriversApi.list({ organisationId: org.id, activeOnly: true })
      setDrivers(list)
      setDriverId((prev) => prev || list[0]?.id || '')
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load drivers'))
    } finally {
      setLoading(false)
    }
  }, [auth])

  const refreshSession = useCallback(
    async (id: string) => {
      if (!id) return
      try {
        const s = await tmsTrackingApi.driverSession(id)
        setSession(s)
        if (s.tripId) setTrip(await tmsTrackingApi.tripTrack(s.tripId))
        else setTrip(null)
      } catch (err) {
        setSession(null)
        setTrip(null)
        toast.danger(auth.problemMessage(err, 'No live session'))
      }
    },
    [auth, toast],
  )

  useEffect(() => {
    void loadDrivers()
  }, [loadDrivers])

  useEffect(() => {
    if (!driverId) return
    void refreshSession(driverId)
    const t = window.setInterval(() => void refreshSession(driverId), 20000)
    return () => window.clearInterval(t)
  }, [driverId, refreshSession])

  useEffect(() => {
    const onVis = () => setPageHidden(document.visibilityState === 'hidden')
    const onOnline = () => setOnline(true)
    const onOffline = () => setOnline(false)
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)
    return () => {
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [])

  useEffect(() => {
    return () => {
      sharingRef.current = false
      if (watchRef.current != null) navigator.geolocation.clearWatch(watchRef.current)
      if (pollRef.current != null) window.clearInterval(pollRef.current)
      void wakeLockRef.current?.release().catch(() => undefined)
    }
  }, [])

  const refreshRemainingRoute = useCallback(async (from: LatLng, to: LatLng) => {
    const now = Date.now()
    if (now - lastRouteFetchRef.current < 12000) return
    lastRouteFetchRef.current = now
    const road = await fetchRoadToTarget(from, to)
    if (road) {
      setRemainingPath(road.points)
      setRoadKm(road.distanceKm)
      setRoadEtaMin(road.durationMin)
    } else {
      setRemainingPath([from, to])
      const km = haversineKm(from, to) * 1.3
      setRoadKm(km)
      setRoadEtaMin((km / 40) * 60)
    }
  }, [])

  const flushOfflineQueue = useCallback(async () => {
    if (flushBusyRef.current || !navigator.onLine) return
    const q = loadOfflineQueue()
    if (q.length === 0) return
    flushBusyRef.current = true
    const remaining = [...q]
    try {
      while (remaining.length > 0) {
        const item = remaining[0]
        await tmsTrackingApi.driverLive(item)
        remaining.shift()
        saveOfflineQueue(remaining)
        setQueuedCount(remaining.length)
      }
    } catch {
      /* keep remaining for next retry */
    } finally {
      flushBusyRef.current = false
      setQueuedCount(loadOfflineQueue().length)
    }
  }, [])

  useEffect(() => {
    if (online) void flushOfflineQueue()
  }, [online, flushOfflineQueue])

  const publishFix = useCallback(
    async (fix: LiveFix, id: string) => {
      const payload = {
        driverId: id,
        latitude: fix.lat,
        longitude: fix.lng,
        speedKmh: fix.speedKmh,
        headingDeg: fix.headingDeg,
        accuracyM: fix.accuracyM,
        recordedAt: fix.at,
      }
      if (!navigator.onLine) {
        enqueueOfflineFix(payload)
        setQueuedCount(loadOfflineQueue().length)
        setGeoError('Offline — positions queued until connection returns')
        return
      }
      try {
        await tmsTrackingApi.driverLive(payload)
        await flushOfflineQueue()
        const to = targetRef.current
        if (to) void refreshRemainingRoute(fix, to)
      } catch (err) {
        enqueueOfflineFix(payload)
        setQueuedCount(loadOfflineQueue().length)
        setGeoError(auth.problemMessage(err, 'Could not publish location — queued for retry'))
      }
    },
    [auth, flushOfflineQueue, refreshRemainingRoute],
  )

  const applyBrowserPosition = useCallback(
    (position: GeolocationPosition) => {
      if (!sharingRef.current) return
      const id = driverIdRef.current
      if (!id) return

      const parsed = parseDeviceFix(position.coords, position.timestamp)
      if (!parsed) {
        setGeoError('Browser returned invalid coordinates')
        return
      }

      const quality = fixQualityFromAccuracy(parsed.accuracyM)
      const fix: LiveFix = {
        lat: parsed.lat,
        lng: parsed.lng,
        accuracyM: parsed.accuracyM,
        speedKmh: parsed.speedKmh,
        headingDeg: parsed.headingDeg,
        at: new Date(position.timestamp || Date.now()).toISOString(),
        quality,
      }

      hasFixRef.current = true
      setLiveFix(fix)
      setPhase('live')
      if (navigator.onLine) setGeoError(null)
      setTrail((prev) => {
        const last = prev[prev.length - 1]
        if (last && last.lat === fix.lat && last.lng === fix.lng) return prev
        const next = [...prev, { lat: fix.lat, lng: fix.lng }]
        return next.length > 180 ? next.slice(-180) : next
      })

      const now = Date.now()
      if (now - lastSentRef.current < 1000) {
        const to = targetRef.current
        if (to) void refreshRemainingRoute(fix, to)
        return
      }
      lastSentRef.current = now
      void publishFix(fix, id)
    },
    [publishFix, refreshRemainingRoute],
  )

  const applyBrowserPositionRef = useRef(applyBrowserPosition)
  useEffect(() => {
    applyBrowserPositionRef.current = applyBrowserPosition
  }, [applyBrowserPosition])

  async function requestWakeLock() {
    try {
      if (!('wakeLock' in navigator)) {
        setWakeLockActive(false)
        return
      }
      wakeLockRef.current = await navigator.wakeLock.request('screen')
      setWakeLockActive(true)
      wakeLockRef.current.addEventListener('release', () => setWakeLockActive(false))
    } catch {
      setWakeLockActive(false)
    }
  }

  function clearWatch() {
    if (watchRef.current != null) {
      navigator.geolocation.clearWatch(watchRef.current)
      watchRef.current = null
    }
    if (pollRef.current != null) {
      window.clearInterval(pollRef.current)
      pollRef.current = null
    }
  }

  function resetGpsState() {
    sharingRef.current = false
    hasFixRef.current = false
    clearWatch()
    lastSentRef.current = 0
    void wakeLockRef.current?.release().catch(() => undefined)
    wakeLockRef.current = null
    setWakeLockActive(false)
    setLiveFix(null)
    setTrail([])
    setRemainingPath([])
    setRoadKm(null)
    setRoadEtaMin(null)
    setGeoError(null)
    setPhase('idle')
  }

  function armGeoListeners() {
    clearWatch()
    const onOk = (pos: GeolocationPosition) => applyBrowserPositionRef.current(pos)
    const onFatal = (err: GeolocationPositionError) => {
      if (!sharingRef.current) return
      if (hasFixRef.current) {
        setGeoError(err.message || 'Temporary GPS warning')
        return
      }
      sharingRef.current = false
      clearWatch()
      setPhase('error')
      setGeoError(
        err.code === err.PERMISSION_DENIED
          ? 'Location blocked — Allow + Precise location for this site'
          : err.message || 'Could not read browser location',
      )
    }
    watchRef.current = navigator.geolocation.watchPosition(onOk, onFatal, LIVE_GEO_OPTIONS)
    pollRef.current = window.setInterval(() => {
      if (!sharingRef.current) return
      navigator.geolocation.getCurrentPosition(onOk, () => {}, LIVE_GEO_POLL_OPTIONS)
    }, 1500)
    navigator.geolocation.getCurrentPosition(onOk, onFatal, LIVE_GEO_OPTIONS)
  }

  // Re-arm GPS when tab becomes visible again (browser throttles background geolocation).
  useEffect(() => {
    if (!sharing || pageHidden) return
    armGeoListeners()
    void requestWakeLock()
    void flushOfflineQueue()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- re-arm on visibility only
  }, [pageHidden, sharing])

  async function startSharing() {
    if (!navigator.geolocation) {
      toast.danger('This browser does not support geolocation')
      return
    }
    if (!window.isSecureContext) {
      toast.danger('Live location needs HTTPS or localhost (secure context)')
      return
    }
    if (!session?.tripId || !session.vehicleId) {
      toast.danger('Assign this driver to an active trip with a vehicle first')
      return
    }
    if (!target) {
      toast.danger('Trip target has no coordinates — set lat/lng on the destination location')
      return
    }

    setLiveFix(null)
    setTrail([])
    setRemainingPath([])
    setGeoError(null)
    setPhase('acquiring')
    sharingRef.current = true
    hasFixRef.current = false

    try {
      await tmsTrackingApi.startDriverShare(driverId)
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Could not start share session'))
    }

    await requestWakeLock()
    armGeoListeners()
  }

  async function stopSharing() {
    const id = driverId
    resetGpsState()
    try {
      await tmsTrackingApi.stopDriverShare(id)
    } catch {
      /* local stop still applies */
    }
    toast.success('Live location stopped')
  }

  const distanceToTargetKm = useMemo(() => {
    if (!liveFix || !target || phase !== 'live') return null
    return roadKm ?? haversineKm(liveFix, target)
  }, [liveFix, target, roadKm, phase])

  const bearingToTarget = useMemo(() => {
    if (!liveFix || !target) return null
    return bearingDeg(liveFix, target)
  }, [liveFix, target])

  const markers = useMemo(() => {
    const list = []
    if (session?.origin) {
      list.push({
        id: 'origin',
        lat: Number(session.origin.lat),
        lng: Number(session.origin.lng),
        label: session.originCity || 'Pickup',
        kind: 'origin' as const,
      })
    }
    if (target) {
      list.push({
        id: 'dest',
        lat: target.lat,
        lng: target.lng,
        label: targetName,
        kind: 'destination' as const,
      })
    }
    if (liveFix) {
      list.push({
        id: 'me',
        lat: liveFix.lat,
        lng: liveFix.lng,
        label: `YOU · ${fixQualityLabel(liveFix.quality)}`,
        kind: 'vehicle' as const,
        selected: true,
        headingDeg: liveFix.headingDeg,
        accuracyM: liveFix.accuracyM,
      })
    }
    return list
  }, [session, target, targetName, liveFix])

  const plannedPath = useMemo(
    () =>
      liveFix
        ? (trip?.plannedRoute || []).map((p) => ({ lat: Number(p.lat), lng: Number(p.lng) }))
        : [],
    [trip, liveFix],
  )

  if (loading) return <LoadingState label="Loading driver navigation…" />
  if (error) {
    return (
      <ErrorState message={error}>
        <Button type="button" variant="secondary" onClick={() => void loadDrivers()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  return (
    <section className="space-y-4">
      <PageHeader
        title="Driver live location"
        subtitle="Share this device’s location for the active trip. Managers see it live on Tracking."
        actions={
          <ShadcnButton asChild variant="outline">
            <Link to="/tms/tracking">Dispatch map</Link>
          </ShadcnButton>
        }
      />

      {session?.tripId && target ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border bg-red-50/80 px-4 py-3">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-red-700">
              <Target className="size-3.5" /> Target
            </p>
            <p className="mt-1 text-lg font-semibold text-red-950">{targetName}</p>
            <p className="text-xs text-red-800/80">
              {session.targetKind === 'STOP' ? 'Next stop' : 'Drop-off'}
            </p>
          </div>
          <div className="rounded-xl border bg-slate-50 px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Remaining</p>
            <p className="mt-1 text-lg font-semibold tabular-nums">
              {phase === 'live' ? formatDistance(distanceToTargetKm ?? NaN) : '—'}
            </p>
            <p className="text-xs text-muted-foreground">
              ETA {phase === 'live' ? formatEta(roadEtaMin) : '—'}
            </p>
          </div>
          <div className="rounded-xl border bg-slate-50 px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Heading</p>
            <p className="mt-1 text-lg font-semibold tabular-nums">
              {phase === 'live' && bearingToTarget != null
                ? `${compassLabel(bearingToTarget)} · ${Math.round(bearingToTarget)}°`
                : '—'}
            </p>
            <p className="text-xs text-muted-foreground">
              Speed {liveFix?.speedKmh != null ? `${liveFix.speedKmh.toFixed(0)} km/h` : '—'}
            </p>
          </div>
          <div className="rounded-xl border bg-slate-50 px-4 py-3">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <Crosshair className="size-3.5" /> Share status
            </p>
            <p className="mt-1 text-lg font-semibold">
              {phase === 'live' ? (
                <span className="text-teal-700">Sharing</span>
              ) : phase === 'acquiring' ? (
                <span className="text-slate-600">Acquiring…</span>
              ) : (
                <span className="text-slate-500">Off</span>
              )}
            </p>
            <p className="text-xs text-muted-foreground">
              {liveFix ? fixQualityLabel(liveFix.quality) : '—'}
              {liveFix?.accuracyM != null ? ` · ±${Math.round(liveFix.accuracyM)} m` : ''}
            </p>
          </div>
        </div>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(19rem,1fr)]">
        <TrackingMap
          markers={markers}
          plannedPath={plannedPath}
          remainingPath={phase === 'live' ? remainingPath : []}
          actualPath={phase === 'live' ? trail : []}
          heightClassName="h-[min(72vh,38rem)]"
          showLegend={phase === 'live'}
          followMode={!!liveFix && phase === 'live'}
          followZoom={17}
        />

        <div className="space-y-4">
          <SectionCard title="Live browser location">
            <Field label="Driver">
              <Select
                value={driverId}
                onChange={(e) => {
                  if (sharing) void stopSharing()
                  setDriverId(e.target.value)
                }}
                options={drivers.map((d) => ({ value: d.id, label: d.code }))}
              />
            </Field>

            {!session?.tripId ? (
              <p className="mt-4 text-sm text-muted-foreground">
                No active trip. Assign this driver to a vehicle/trip first.
              </p>
            ) : !target ? (
              <p className="mt-4 text-sm text-destructive">
                Target has no GPS coordinates. Edit the destination location latitude/longitude.
              </p>
            ) : (
              <div className="mt-4 space-y-3 text-sm">
                <div className="flex flex-wrap gap-2">
                  <Badge variant={phase === 'live' ? 'success' : phase === 'acquiring' ? 'warning' : 'outline'}>
                    {phase === 'live' ? 'Sharing live' : phase === 'acquiring' ? 'Acquiring…' : 'Off'}
                  </Badge>
                  {!online ? <Badge variant="warning">Offline queue</Badge> : null}
                  {pageHidden && sharing ? <Badge variant="warning">Tab hidden</Badge> : null}
                  {wakeLockActive ? <Badge variant="secondary">Screen wake lock</Badge> : null}
                  {queuedCount > 0 ? <Badge variant="secondary">{queuedCount} queued</Badge> : null}
                  {session.tripStatus ? (
                    <Badge variant="secondary">{session.tripStatus.replaceAll('_', ' ')}</Badge>
                  ) : null}
                </div>

                <div className="rounded-lg border bg-muted/30 p-3 space-y-2">
                  <p className="flex items-center gap-1.5 font-medium">
                    <Flag className="size-3.5 text-red-600" />
                    Target: {targetName}
                  </p>
                  <p className="flex items-center gap-1.5 text-muted-foreground">
                    <MapPinned className="size-3.5" />
                    From {session.originCity || 'pickup'}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {session.tripNumber} · {session.vehicleCode} · {session.plateNumber}
                  </p>
                </div>

                <div className="rounded-lg border border-teal-200 bg-teal-50/60 p-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-teal-800">
                    This device coordinates
                  </p>
                  <p className="mt-1 font-mono text-sm font-semibold text-teal-950">
                    {liveFix
                      ? `${liveFix.lat.toFixed(7)}, ${liveFix.lng.toFixed(7)}`
                      : phase === 'acquiring'
                        ? 'Waiting for navigator.geolocation…'
                        : 'Not started'}
                  </p>
                  {liveFix ? (
                    <div className="mt-2 space-y-1 text-xs text-teal-900/80">
                      <p>
                        {fixQualityLabel(liveFix.quality)}
                        {liveFix.accuracyM != null
                          ? ` · ±${Math.round(liveFix.accuracyM)} m`
                          : ''}{' '}
                        · {new Date(liveFix.at).toLocaleTimeString()}
                      </p>
                      {liveFix.quality !== 'PRECISE' ? (
                        <p className="text-amber-800">
                          Not labeled as exact GPS — this device reported weak/approximate location
                          (common on desktop Wi‑Fi). Use a phone with Precise location for meter-level
                          tracking, or attach a vehicle GPS device (Traccar / GENERIC).
                        </p>
                      ) : null}
                      <a
                        className="inline-flex items-center gap-1 font-medium text-teal-800 underline-offset-2 hover:underline"
                        href={mapsVerifyUrl(liveFix.lat, liveFix.lng)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Verify in Google Maps
                        <ExternalLink className="size-3" />
                      </a>
                    </div>
                  ) : null}
                </div>

                {geoError ? <p className="text-sm text-destructive">{geoError}</p> : null}

                <div className="flex flex-wrap gap-2 pt-1">
                  {!sharing ? (
                    <Button type="button" className="gap-1.5" onClick={() => void startSharing()}>
                      <Radio className="size-4" />
                      Start live location
                    </Button>
                  ) : (
                    <>
                      <Button
                        type="button"
                        variant="secondary"
                        className="gap-1.5"
                        onClick={() => void stopSharing()}
                      >
                        <SatelliteDish className="size-4" />
                        Stop
                      </Button>
                      <Button
                        type="button"
                        variant="secondary"
                        className="gap-1.5"
                        onClick={() => {
                          navigator.geolocation.getCurrentPosition(
                            (pos) => applyBrowserPositionRef.current(pos),
                            (err) => setGeoError(err.message),
                            LIVE_GEO_OPTIONS,
                          )
                        }}
                      >
                        <Crosshair className="size-4" />
                        Refresh now
                      </Button>
                      {queuedCount > 0 ? (
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => {
                            clearOfflineQueue()
                            setQueuedCount(0)
                          }}
                        >
                          Clear queue
                        </Button>
                      ) : null}
                    </>
                  )}
                </div>

                <p className="text-xs text-muted-foreground flex items-start gap-1.5">
                  <Navigation className="mt-0.5 size-3.5 shrink-0" />
                  Keep this tab open while driving for continuous share. Browsers pause GPS when the
                  screen locks or the tab is killed — for locked-screen reliability configure a vehicle
                  GPS device on the truck, or keep the phone awake with this page visible.
                </p>
              </div>
            )}
          </SectionCard>
        </div>
      </div>
    </section>
  )
}
