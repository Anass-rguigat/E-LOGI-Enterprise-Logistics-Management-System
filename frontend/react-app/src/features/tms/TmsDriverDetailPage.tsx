import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  Clock3,
  FileText,
  History,
  IdCard,
  MapPin,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  UserRound,
} from 'lucide-react'
import { useAuth } from '../../core/auth/AuthContext'
import {
  Button,
  ErrorState,
  Field,
  Input,
  LoadingState,
  Select,
  Textarea,
  useToast,
} from '../../shared/ui'
import { Can } from '../../core/permissions/Can'
import { BackNav } from '@/shared/components/BackNav'
import { KpiCard } from '@/shared/components/KpiCard'
import { SectionCard } from '@/shared/components/SectionCard'
import { Badge } from '@/components/ui/badge'
import { Button as ShadcnButton } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Separator } from '@/components/ui/separator'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  tmsDriversApi,
  tmsLocationsApi,
  tmsVehiclesApi,
  type TmsDriver,
  type TmsDriverAssignment,
  type TmsDriverDocType,
  type TmsDriverDocument,
  type TmsDriverPerformance,
  type TmsDriverShift,
  type TmsDriverShiftType,
  type TmsLocation,
  type TmsVehicle,
} from './tms.api'
import { TmsPermissions } from './tms.permissions'

const DOC_OPTIONS: { value: TmsDriverDocType; label: string }[] = [
  { value: 'LICENSE', label: 'License' },
  { value: 'MEDICAL_CERT', label: 'Medical certificate' },
  { value: 'ADR', label: 'ADR' },
  { value: 'WORK_PERMIT', label: 'Work permit' },
  { value: 'ID_CARD', label: 'ID card' },
  { value: 'OTHER', label: 'Other' },
]

const SHIFT_OPTIONS: { value: TmsDriverShiftType; label: string }[] = [
  { value: 'PLANNED', label: 'Planned' },
  { value: 'ON_CALL', label: 'On call' },
  { value: 'OFF', label: 'Off' },
  { value: 'TRAINING', label: 'Training' },
]

function fmtDate(value: string | null | undefined) {
  if (!value) return '—'
  return value.slice(0, 10)
}

function fmtDateTime(value: string | null | undefined) {
  if (!value) return '—'
  try {
    return new Date(value).toLocaleString()
  } catch {
    return value
  }
}

function toLocalInput(iso: string) {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function fromLocalInput(value: string) {
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? '' : d.toISOString()
}

function expiryTone(value: string | null | undefined): 'success' | 'warning' | 'destructive' | 'outline' {
  if (!value) return 'outline'
  const days = Math.ceil((new Date(value).getTime() - Date.now()) / 86_400_000)
  if (days < 0) return 'destructive'
  if (days <= 30) return 'warning'
  return 'success'
}

function expiryHint(value: string | null | undefined) {
  if (!value) return 'Not set'
  const days = Math.ceil((new Date(value).getTime() - Date.now()) / 86_400_000)
  if (days < 0) return `${Math.abs(days)}d overdue`
  if (days === 0) return 'Expires today'
  if (days <= 30) return `${days}d remaining`
  return 'Valid'
}

function SpecRow({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof UserRound
  label: string
  value: string
}) {
  return (
    <div className="flex items-start gap-3 rounded-md border border-border/80 bg-muted/20 px-3 py-2.5">
      <div className="mt-0.5 rounded-md bg-background p-1.5 text-muted-foreground shadow-sm">
        <Icon className="size-3.5" />
      </div>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="truncate text-sm font-medium">{value}</p>
      </div>
    </div>
  )
}

type DocForm = {
  docType: TmsDriverDocType
  title: string
  documentNumber: string
  issuedOn: string
  expiresOn: string
  notes: string
}

type ShiftForm = {
  shiftType: TmsDriverShiftType
  startsAt: string
  endsAt: string
  notes: string
}

const emptyDocForm = (): DocForm => ({
  docType: 'LICENSE',
  title: '',
  documentNumber: '',
  issuedOn: '',
  expiresOn: '',
  notes: '',
})

const emptyShiftForm = (): ShiftForm => {
  const start = new Date()
  start.setMinutes(0, 0, 0)
  const end = new Date(start)
  end.setHours(end.getHours() + 8)
  return {
    shiftType: 'PLANNED',
    startsAt: toLocalInput(start.toISOString()),
    endsAt: toLocalInput(end.toISOString()),
    notes: '',
  }
}

export function TmsDriverDetailPage() {
  const { driverId } = useParams<{ driverId: string }>()
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const [driver, setDriver] = useState<TmsDriver | null>(null)
  const [home, setHome] = useState<TmsLocation | null>(null)
  const [documents, setDocuments] = useState<TmsDriverDocument[]>([])
  const [shifts, setShifts] = useState<TmsDriverShift[]>([])
  const [assignments, setAssignments] = useState<TmsDriverAssignment[]>([])
  const [performance, setPerformance] = useState<TmsDriverPerformance | null>(null)
  const [vehicles, setVehicles] = useState<TmsVehicle[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [docForm, setDocForm] = useState<DocForm>(emptyDocForm)
  const [shiftForm, setShiftForm] = useState<ShiftForm>(emptyShiftForm)
  const [docOpen, setDocOpen] = useState(false)
  const [shiftOpen, setShiftOpen] = useState(false)
  const [savingDoc, setSavingDoc] = useState(false)
  const [savingShift, setSavingShift] = useState(false)

  const vehicleLabel = useMemo(() => {
    const map = new Map(vehicles.map((v) => [v.id, `${v.code} · ${v.plateNumber}`]))
    return (id: string | null) => (id ? map.get(id) || '—' : '—')
  }, [vehicles])

  const onTimePct = useMemo(() => {
    if (!performance) return 0
    const scored = performance.onTimeCompletions + performance.lateCompletions
    if (scored === 0) return 0
    return Math.round((performance.onTimeCompletions / scored) * 100)
  }, [performance])

  const load = useCallback(async () => {
    if (!driverId) return
    setLoading(true)
    setError(null)
    try {
      const d = await tmsDriversApi.get(driverId)
      const [docs, shiftList, history, perf, locs, vehicleList] = await Promise.all([
        tmsDriversApi.listDocuments(driverId),
        tmsDriversApi.listShifts(driverId),
        tmsDriversApi.listAssignments(driverId),
        tmsDriversApi.performance(driverId),
        tmsLocationsApi.list({ organisationId: d.organisationId }),
        tmsVehiclesApi.list({ organisationId: d.organisationId }),
      ])
      setDriver(d)
      setDocuments(docs)
      setShifts(shiftList)
      setAssignments(history)
      setPerformance(perf)
      setVehicles(vehicleList)
      setHome(d.homeLocationId ? locs.find((l) => l.id === d.homeLocationId) ?? null : null)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load driver'))
    } finally {
      setLoading(false)
    }
  }, [auth, driverId])

  useEffect(() => {
    void load()
  }, [load])

  async function addDocument(event: FormEvent) {
    event.preventDefault()
    if (!driverId) return
    setSavingDoc(true)
    try {
      await tmsDriversApi.createDocument(driverId, {
        docType: docForm.docType,
        title: docForm.title.trim() || undefined,
        documentNumber: docForm.documentNumber.trim() || undefined,
        issuedOn: docForm.issuedOn || null,
        expiresOn: docForm.expiresOn || null,
        notes: docForm.notes.trim() || undefined,
      })
      toast.success('Document added')
      setDocForm(emptyDocForm())
      setDocOpen(false)
      void load()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Could not add document'))
    } finally {
      setSavingDoc(false)
    }
  }

  async function removeDocument(doc: TmsDriverDocument) {
    try {
      await tmsDriversApi.removeDocument(doc.id)
      toast.success('Document removed')
      void load()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Delete failed'))
    }
  }

  async function addShift(event: FormEvent) {
    event.preventDefault()
    if (!driverId) return
    const startsAt = fromLocalInput(shiftForm.startsAt)
    const endsAt = fromLocalInput(shiftForm.endsAt)
    if (!startsAt || !endsAt) {
      toast.danger('Shift start and end are required')
      return
    }
    setSavingShift(true)
    try {
      await tmsDriversApi.createShift(driverId, {
        startsAt,
        endsAt,
        shiftType: shiftForm.shiftType,
        notes: shiftForm.notes.trim() || undefined,
      })
      toast.success('Shift planned')
      setShiftForm(emptyShiftForm())
      setShiftOpen(false)
      void load()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Could not save shift'))
    } finally {
      setSavingShift(false)
    }
  }

  async function removeShift(shift: TmsDriverShift) {
    try {
      await tmsDriversApi.removeShift(shift.id)
      toast.success('Shift removed')
      void load()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Delete failed'))
    }
  }

  if (loading) return <LoadingState label="Loading driver…" />
  if (error || !driver) {
    return (
      <ErrorState message={error || 'Driver not found'}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  return (
    <section className="space-y-5">
      <BackNav to="/tms/drivers" label="Back to drivers" />

      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <div className="relative border-b border-border bg-gradient-to-br from-muted/60 via-card to-card px-5 py-6 sm:px-7">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-start">
              <div className="flex size-14 shrink-0 items-center justify-center rounded-xl border border-border bg-background shadow-sm">
                <UserRound className="size-6 text-muted-foreground" />
              </div>
              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold tracking-wide text-muted-foreground">
                    {driver.code}
                  </span>
                  {driver.employeeNumber ? <Badge variant="outline">{driver.employeeNumber}</Badge> : null}
                  <Badge variant="secondary">Class {driver.licenseClass}</Badge>
                </div>
                <div>
                  <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground">
                    {driver.fullName || 'Driver'}
                  </h1>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {[driver.phone, driver.email].filter(Boolean).join(' · ') || 'No contact details'}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Badge variant={driver.active ? 'success' : 'outline'}>
                    {driver.active ? 'Active in roster' : 'Inactive'}
                  </Badge>
                  <Badge variant={driver.availableForAssignment ? 'success' : 'warning'}>
                    {driver.availableForAssignment ? 'Available for assignment' : 'Not assignable'}
                  </Badge>
                  <Badge variant="secondary">{driver.operationalStatus.replaceAll('_', ' ')}</Badge>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 self-start">
              {driver.employeeId ? (
                <ShadcnButton type="button" variant="outline" asChild>
                  <Link to={`/employees/${driver.employeeId}`}>HR profile</Link>
                </ShadcnButton>
              ) : null}
              <Can any={[TmsPermissions.FLEET_MANAGE]}>
                <ShadcnButton
                  type="button"
                  variant="outline"
                  className="gap-1.5"
                  onClick={() => void navigate(`/tms/drivers/${driver.id}/edit`)}
                >
                  <Pencil className="size-4" />
                  Edit driver
                </ShadcnButton>
              </Can>
            </div>
          </div>
        </div>

        <div className="grid gap-px bg-border sm:grid-cols-2 xl:grid-cols-4">
          <div className="bg-card p-4">
            <p className="text-xs text-muted-foreground">Trips completed</p>
            <p className="mt-1 font-display text-xl font-semibold tabular-nums">
              {performance?.tripsCompleted ?? 0}
            </p>
          </div>
          <div className="bg-card p-4">
            <p className="text-xs text-muted-foreground">On-time rate</p>
            <p className="mt-1 font-display text-xl font-semibold tabular-nums">{onTimePct}%</p>
          </div>
          <div className="bg-card p-4">
            <p className="text-xs text-muted-foreground">Distance driven</p>
            <p className="mt-1 font-display text-xl font-semibold tabular-nums">
              {performance?.totalDistanceKm ?? 0}
              <span className="ml-1 text-sm font-normal text-muted-foreground">km</span>
            </p>
          </div>
          <div className="bg-card p-4">
            <p className="text-xs text-muted-foreground">Daily / weekly hours</p>
            <p className="mt-1 font-display text-xl font-semibold tabular-nums">
              {driver.maxDailyHours ?? 9}/{driver.maxWeeklyHours ?? 56}
              <span className="ml-1 text-sm font-normal text-muted-foreground">h</span>
            </p>
          </div>
        </div>
      </div>

      <Tabs defaultValue="overview">
        <TabsList className="w-full justify-start overflow-x-auto sm:w-auto">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="compliance">License & documents</TabsTrigger>
          <TabsTrigger value="shifts">Shift planning</TabsTrigger>
          <TabsTrigger value="history">Trip history</TabsTrigger>
          <TabsTrigger value="performance">Performance</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <SectionCard title="Driver profile" description="Identity linked to HR employee record.">
              <div className="grid gap-2 sm:grid-cols-2">
                <SpecRow icon={UserRound} label="Full name" value={driver.fullName || '—'} />
                <SpecRow icon={IdCard} label="License number" value={driver.licenseNo || '—'} />
                <SpecRow icon={ShieldCheck} label="License category" value={driver.licenseClass} />
                <SpecRow
                  icon={MapPin}
                  label="Home location"
                  value={home ? `${home.code} — ${home.name}` : 'No home base'}
                />
                <SpecRow
                  icon={Clock3}
                  label="Working hours"
                  value={`${driver.maxDailyHours ?? 9}h/day · ${driver.maxWeeklyHours ?? 56}h/week · rest ${driver.restHoursMin ?? 11}h`}
                />
                <SpecRow
                  icon={ShieldCheck}
                  label="Availability"
                  value={`${driver.operationalStatus.replaceAll('_', ' ')}${driver.availableForAssignment ? ' · Assignable' : ' · Blocked'}`}
                />
              </div>
              {driver.notes ? (
                <>
                  <Separator />
                  <p className="whitespace-pre-wrap text-sm text-muted-foreground">{driver.notes}</p>
                </>
              ) : null}
            </SectionCard>

            <SectionCard title="Assignment rules" description="Trip assign checks these conditions.">
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li>Driver must be active in the roster.</li>
                <li>Status cannot be Off duty, Suspended or Out of service.</li>
                <li>License and medical certificate must not be expired.</li>
                <li>Dispatch sets status to On trip; completion returns Available.</li>
              </ul>
            </SectionCard>
          </div>
        </TabsContent>

        <TabsContent value="compliance" className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <KpiCard
              label="License expiration"
              value={fmtDate(driver.licenseExpiry)}
              hint={expiryHint(driver.licenseExpiry)}
              icon={IdCard}
            />
            <KpiCard
              label="Medical expiration"
              value={fmtDate(driver.medicalExpiry)}
              hint={expiryHint(driver.medicalExpiry)}
              icon={ShieldCheck}
            />
          </div>

          <SectionCard
            title="Driver documents"
            description="License, medical and permits. Expiry syncs onto compliance fields when newer."
            headerAction={
              <Can any={[TmsPermissions.FLEET_MANAGE]}>
                <Dialog open={docOpen} onOpenChange={setDocOpen}>
                  <DialogTrigger asChild>
                    <ShadcnButton type="button" size="sm" className="gap-1.5">
                      <Plus className="size-4" />
                      Add document
                    </ShadcnButton>
                  </DialogTrigger>
                  <DialogContent className="max-w-lg">
                    <DialogHeader>
                      <DialogTitle>Add driver document</DialogTitle>
                      <DialogDescription>License paperwork and medical certificates.</DialogDescription>
                    </DialogHeader>
                    <form onSubmit={addDocument} className="grid gap-3">
                      <Field label="Document type">
                        <Select
                          value={docForm.docType}
                          onChange={(e) =>
                            setDocForm((f) => ({ ...f, docType: e.target.value as TmsDriverDocType }))
                          }
                          options={DOC_OPTIONS}
                        />
                      </Field>
                      <Field label="Title">
                        <Input
                          value={docForm.title}
                          onChange={(e) => setDocForm((f) => ({ ...f, title: e.target.value }))}
                        />
                      </Field>
                      <Field label="Document number">
                        <Input
                          value={docForm.documentNumber}
                          onChange={(e) => setDocForm((f) => ({ ...f, documentNumber: e.target.value }))}
                        />
                      </Field>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <Field label="Issued on">
                          <Input
                            type="date"
                            value={docForm.issuedOn}
                            onChange={(e) => setDocForm((f) => ({ ...f, issuedOn: e.target.value }))}
                          />
                        </Field>
                        <Field label="Expires on">
                          <Input
                            type="date"
                            value={docForm.expiresOn}
                            onChange={(e) => setDocForm((f) => ({ ...f, expiresOn: e.target.value }))}
                          />
                        </Field>
                      </div>
                      <Field label="Notes">
                        <Textarea
                          value={docForm.notes}
                          onChange={(e) => setDocForm((f) => ({ ...f, notes: e.target.value }))}
                          rows={2}
                        />
                      </Field>
                      <DialogFooter>
                        <ShadcnButton type="button" variant="outline" onClick={() => setDocOpen(false)}>
                          Cancel
                        </ShadcnButton>
                        <Button type="submit" loading={savingDoc}>
                          Save document
                        </Button>
                      </DialogFooter>
                    </form>
                  </DialogContent>
                </Dialog>
              </Can>
            }
            flush
          >
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Type</TableHead>
                  <TableHead>Title / number</TableHead>
                  <TableHead>Issued</TableHead>
                  <TableHead>Expires</TableHead>
                  <TableHead className="w-12" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {documents.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                      No documents registered
                    </TableCell>
                  </TableRow>
                ) : (
                  documents.map((doc) => (
                    <TableRow key={doc.id}>
                      <TableCell>
                        <Badge variant="secondary">{doc.docType.replaceAll('_', ' ')}</Badge>
                      </TableCell>
                      <TableCell>
                        <p className="font-medium">{doc.title || '—'}</p>
                        <p className="text-xs text-muted-foreground">{doc.documentNumber || '—'}</p>
                      </TableCell>
                      <TableCell className="tabular-nums">{fmtDate(doc.issuedOn)}</TableCell>
                      <TableCell>
                        <Badge variant={expiryTone(doc.expiresOn)}>{fmtDate(doc.expiresOn)}</Badge>
                      </TableCell>
                      <TableCell>
                        <Can any={[TmsPermissions.FLEET_MANAGE]}>
                          <ShadcnButton
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-8 text-destructive hover:text-destructive"
                            onClick={() => void removeDocument(doc)}
                          >
                            <Trash2 className="size-3.5" />
                          </ShadcnButton>
                        </Can>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </SectionCard>
        </TabsContent>

        <TabsContent value="shifts">
          <SectionCard
            title="Driver shift planning"
            description="Planned duty windows used alongside the TMS plan board."
            headerAction={
              <Can any={[TmsPermissions.FLEET_MANAGE]}>
                <Dialog open={shiftOpen} onOpenChange={setShiftOpen}>
                  <DialogTrigger asChild>
                    <ShadcnButton type="button" size="sm" className="gap-1.5">
                      <Plus className="size-4" />
                      Plan shift
                    </ShadcnButton>
                  </DialogTrigger>
                  <DialogContent className="max-w-lg">
                    <DialogHeader>
                      <DialogTitle>Plan driver shift</DialogTitle>
                      <DialogDescription>Define when the driver is on duty, off, or on call.</DialogDescription>
                    </DialogHeader>
                    <form onSubmit={addShift} className="grid gap-3">
                      <Field label="Shift type">
                        <Select
                          value={shiftForm.shiftType}
                          onChange={(e) =>
                            setShiftForm((f) => ({ ...f, shiftType: e.target.value as TmsDriverShiftType }))
                          }
                          options={SHIFT_OPTIONS}
                        />
                      </Field>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <Field label="Starts at">
                          <Input
                            type="datetime-local"
                            value={shiftForm.startsAt}
                            onChange={(e) => setShiftForm((f) => ({ ...f, startsAt: e.target.value }))}
                          />
                        </Field>
                        <Field label="Ends at">
                          <Input
                            type="datetime-local"
                            value={shiftForm.endsAt}
                            onChange={(e) => setShiftForm((f) => ({ ...f, endsAt: e.target.value }))}
                          />
                        </Field>
                      </div>
                      <Field label="Notes">
                        <Textarea
                          value={shiftForm.notes}
                          onChange={(e) => setShiftForm((f) => ({ ...f, notes: e.target.value }))}
                          rows={2}
                        />
                      </Field>
                      <DialogFooter>
                        <ShadcnButton type="button" variant="outline" onClick={() => setShiftOpen(false)}>
                          Cancel
                        </ShadcnButton>
                        <Button type="submit" loading={savingShift}>
                          Save shift
                        </Button>
                      </DialogFooter>
                    </form>
                  </DialogContent>
                </Dialog>
              </Can>
            }
            flush
          >
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Type</TableHead>
                  <TableHead>Starts</TableHead>
                  <TableHead>Ends</TableHead>
                  <TableHead>Notes</TableHead>
                  <TableHead className="w-12" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {shifts.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                      No shifts planned yet
                    </TableCell>
                  </TableRow>
                ) : (
                  shifts.map((shift) => (
                    <TableRow key={shift.id}>
                      <TableCell>
                        <Badge variant="secondary">{shift.shiftType.replaceAll('_', ' ')}</Badge>
                      </TableCell>
                      <TableCell className="text-xs tabular-nums">{fmtDateTime(shift.startsAt)}</TableCell>
                      <TableCell className="text-xs tabular-nums">{fmtDateTime(shift.endsAt)}</TableCell>
                      <TableCell className="max-w-[16rem] truncate text-muted-foreground">
                        {shift.notes || '—'}
                      </TableCell>
                      <TableCell>
                        <Can any={[TmsPermissions.FLEET_MANAGE]}>
                          <ShadcnButton
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-8 text-destructive hover:text-destructive"
                            onClick={() => void removeShift(shift)}
                          >
                            <Trash2 className="size-3.5" />
                          </ShadcnButton>
                        </Can>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </SectionCard>
        </TabsContent>

        <TabsContent value="history">
          <SectionCard
            title="Driver trip history"
            description="Assignments linked through trip.driverId."
            headerAction={
              <Badge variant="outline" className="gap-1">
                <History className="size-3.5" />
                {assignments.length}
              </Badge>
            }
            flush
          >
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Trip</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Vehicle</TableHead>
                  <TableHead>Scheduled</TableHead>
                  <TableHead>Actual departure</TableHead>
                  <TableHead>Distance</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {assignments.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                      No assignment history yet
                    </TableCell>
                  </TableRow>
                ) : (
                  assignments.map((row) => (
                    <TableRow key={row.tripId}>
                      <TableCell>
                        <Link
                          to={`/tms/trips/${row.tripId}`}
                          className="font-mono text-xs font-semibold text-primary hover:underline"
                        >
                          {row.tripNumber}
                        </Link>
                        <p className="text-xs text-muted-foreground">{row.title || '—'}</p>
                      </TableCell>
                      <TableCell>
                        <Badge variant="secondary">{row.status.replaceAll('_', ' ')}</Badge>
                      </TableCell>
                      <TableCell className="text-xs">{vehicleLabel(row.vehicleId)}</TableCell>
                      <TableCell className="text-xs tabular-nums text-muted-foreground">
                        {fmtDateTime(row.scheduledDeparture)}
                      </TableCell>
                      <TableCell className="text-xs tabular-nums text-muted-foreground">
                        {fmtDateTime(row.actualDeparture)}
                      </TableCell>
                      <TableCell className="tabular-nums">{row.plannedDistanceKm ?? '—'} km</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </SectionCard>
        </TabsContent>

        <TabsContent value="performance">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard label="Total trips" value={performance?.tripsTotal ?? 0} icon={History} />
            <KpiCard label="Active trips" value={performance?.tripsActive ?? 0} icon={UserRound} />
            <KpiCard label="Cancelled" value={performance?.tripsCancelled ?? 0} icon={FileText} />
            <KpiCard
              label="On-time completions"
              value={`${performance?.onTimeCompletions ?? 0} / ${(performance?.onTimeCompletions ?? 0) + (performance?.lateCompletions ?? 0)}`}
              hint={`${onTimePct}% on time`}
              icon={ShieldCheck}
            />
          </div>
          <SectionCard title="Performance summary" description="Derived from completed trip schedules vs actual arrivals.">
            <p className="text-sm text-muted-foreground">
              Distance totals use planned trip distance when actual distance is not recorded. On-time compares
              actual arrival against scheduled arrival for completed trips.
            </p>
          </SectionCard>
        </TabsContent>
      </Tabs>
    </section>
  )
}
