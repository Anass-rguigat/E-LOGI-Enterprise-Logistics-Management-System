import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  Box,
  FileText,
  Fuel,
  Gauge,
  History,
  MapPin,
  Pencil,
  Plus,
  Ruler,
  Scale,
  ShieldCheck,
  Trash2,
  Truck,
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
  tmsModesApi,
  tmsVehiclesApi,
  type TmsDriver,
  type TmsLocation,
  type TmsMode,
  type TmsVehicle,
  type TmsVehicleAssignment,
  type TmsVehicleDocType,
  type TmsVehicleDocument,
} from './tms.api'
import { TmsPermissions } from './tms.permissions'

const DOC_OPTIONS: { value: TmsVehicleDocType; label: string }[] = [
  { value: 'INSURANCE', label: 'Insurance' },
  { value: 'REGISTRATION', label: 'Registration' },
  { value: 'TECHNICAL_INSPECTION', label: 'Technical inspection' },
  { value: 'PERMIT', label: 'Permit' },
  { value: 'OWNERSHIP', label: 'Ownership' },
  { value: 'OTHER', label: 'Other' },
]

const TYPE_LABEL: Record<string, string> = {
  TRUCK: 'Truck',
  VAN: 'Van',
  TRAILER: 'Trailer',
  REEFER: 'Reefer',
  TANKER: 'Tanker',
  PICKUP: 'Pickup',
  OTHER: 'Other',
}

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

function expiryTone(value: string | null | undefined): 'success' | 'warning' | 'destructive' | 'outline' {
  if (!value) return 'outline'
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const expiry = new Date(value)
  const diffDays = Math.ceil((expiry.getTime() - today.getTime()) / 86_400_000)
  if (diffDays < 0) return 'destructive'
  if (diffDays <= 30) return 'warning'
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

type DocForm = {
  docType: TmsVehicleDocType
  title: string
  documentNumber: string
  issuedOn: string
  expiresOn: string
  notes: string
}

const emptyDocForm = (): DocForm => ({
  docType: 'INSURANCE',
  title: '',
  documentNumber: '',
  issuedOn: '',
  expiresOn: '',
  notes: '',
})

function SpecRow({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Truck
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

export function TmsVehicleDetailPage() {
  const { vehicleId } = useParams<{ vehicleId: string }>()
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const [vehicle, setVehicle] = useState<TmsVehicle | null>(null)
  const [mode, setMode] = useState<TmsMode | null>(null)
  const [home, setHome] = useState<TmsLocation | null>(null)
  const [documents, setDocuments] = useState<TmsVehicleDocument[]>([])
  const [assignments, setAssignments] = useState<TmsVehicleAssignment[]>([])
  const [drivers, setDrivers] = useState<TmsDriver[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [docForm, setDocForm] = useState<DocForm>(emptyDocForm)
  const [savingDoc, setSavingDoc] = useState(false)
  const [docOpen, setDocOpen] = useState(false)

  const driverName = useMemo(() => {
    const map = new Map(drivers.map((d) => [d.id, d.fullName || d.code]))
    return (id: string | null) => (id ? map.get(id) || '—' : '—')
  }, [drivers])

  const load = useCallback(async () => {
    if (!vehicleId) return
    setLoading(true)
    setError(null)
    try {
      const v = await tmsVehiclesApi.get(vehicleId)
      const [docs, history, modes, locs, driverList] = await Promise.all([
        tmsVehiclesApi.listDocuments(vehicleId),
        tmsVehiclesApi.listAssignments(vehicleId),
        tmsModesApi.list({ organisationId: v.organisationId }),
        tmsLocationsApi.list({ organisationId: v.organisationId }),
        tmsDriversApi.list({ organisationId: v.organisationId }),
      ])
      setVehicle(v)
      setDocuments(docs)
      setAssignments(history)
      setDrivers(driverList)
      setMode(modes.find((m) => m.id === v.modeId) ?? null)
      setHome(v.homeLocationId ? locs.find((l) => l.id === v.homeLocationId) ?? null : null)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load vehicle'))
    } finally {
      setLoading(false)
    }
  }, [auth, vehicleId])

  useEffect(() => {
    void load()
  }, [load])

  async function addDocument(event: FormEvent) {
    event.preventDefault()
    if (!vehicleId) return
    setSavingDoc(true)
    try {
      await tmsVehiclesApi.createDocument(vehicleId, {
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

  async function removeDocument(doc: TmsVehicleDocument) {
    try {
      await tmsVehiclesApi.removeDocument(doc.id)
      toast.success('Document removed')
      void load()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Delete failed'))
    }
  }

  if (loading) return <LoadingState label="Loading vehicle…" />
  if (error || !vehicle) {
    return (
      <ErrorState message={error || 'Vehicle not found'}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  const displayName =
    vehicle.name || [vehicle.make, vehicle.model].filter(Boolean).join(' ') || 'Fleet vehicle'

  return (
    <section className="space-y-5">
      <BackNav to="/tms/vehicles" label="Back to fleet" />

      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        <div className="relative border-b border-border bg-gradient-to-br from-muted/60 via-card to-card px-5 py-6 sm:px-7">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-start">
              <div className="flex size-14 shrink-0 items-center justify-center rounded-xl border border-border bg-background shadow-sm">
                <Truck className="size-6 text-muted-foreground" />
              </div>
              <div className="min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-semibold tracking-wide text-muted-foreground">
                    {vehicle.code}
                  </span>
                  <Badge variant="outline">{TYPE_LABEL[vehicle.vehicleType] ?? vehicle.vehicleType}</Badge>
                </div>
                <div>
                  <h1 className="font-display text-2xl font-semibold tracking-tight text-foreground">
                    {displayName}
                  </h1>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {mode ? `${mode.code} · ${mode.name}` : 'Transport unit'}
                  </p>
                </div>
                <div className="inline-flex items-center rounded-md border-2 border-foreground/80 bg-background px-3 py-1.5 font-mono text-lg font-bold tracking-[0.2em] shadow-sm">
                  {vehicle.plateNumber}
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <Badge variant={vehicle.active ? 'success' : 'outline'}>
                    {vehicle.active ? 'Active in registry' : 'Inactive'}
                  </Badge>
                  <Badge variant={vehicle.availableForAssignment ? 'success' : 'warning'}>
                    {vehicle.availableForAssignment ? 'Available for assignment' : 'Not assignable'}
                  </Badge>
                  <Badge variant="secondary">{vehicle.operationalStatus.replaceAll('_', ' ')}</Badge>
                </div>
              </div>
            </div>

            <Can any={[TmsPermissions.FLEET_MANAGE]}>
              <ShadcnButton
                type="button"
                variant="outline"
                className="gap-1.5 self-start"
                onClick={() => void navigate(`/tms/vehicles/${vehicle.id}/edit`)}
              >
                <Pencil className="size-4" />
                Edit vehicle
              </ShadcnButton>
            </Can>
          </div>
        </div>

        <div className="grid gap-px bg-border sm:grid-cols-2 xl:grid-cols-4">
          <div className="bg-card p-4">
            <p className="text-xs text-muted-foreground">Max weight</p>
            <p className="mt-1 font-display text-xl font-semibold tabular-nums">{vehicle.maxWeightKg ?? 0} kg</p>
          </div>
          <div className="bg-card p-4">
            <p className="text-xs text-muted-foreground">Volume capacity</p>
            <p className="mt-1 font-display text-xl font-semibold tabular-nums">{vehicle.maxVolumeM3 ?? 0} m³</p>
          </div>
          <div className="bg-card p-4">
            <p className="text-xs text-muted-foreground">Mileage</p>
            <p className="mt-1 font-display text-xl font-semibold tabular-nums">{vehicle.odometerKm ?? 0} km</p>
          </div>
          <div className="bg-card p-4">
            <p className="text-xs text-muted-foreground">Dimensions</p>
            <p className="mt-1 font-display text-xl font-semibold tabular-nums">
              {vehicle.lengthM ?? 0}×{vehicle.widthM ?? 0}×{vehicle.heightM ?? 0}
              <span className="ml-1 text-sm font-normal text-muted-foreground">m</span>
            </p>
          </div>
        </div>
      </div>

      <Tabs defaultValue="overview">
        <TabsList className="w-full justify-start overflow-x-auto sm:w-auto">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="compliance">
            Documents & compliance
            {documents.length > 0 ? (
              <Badge variant="secondary" className="ml-2">
                {documents.length}
              </Badge>
            ) : null}
          </TabsTrigger>
          <TabsTrigger value="history">
            Assignment history
            {assignments.length > 0 ? (
              <Badge variant="secondary" className="ml-2">
                {assignments.length}
              </Badge>
            ) : null}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <SectionCard title="Vehicle registry" description="Identity and home base for dispatch.">
              <div className="grid gap-2 sm:grid-cols-2">
                <SpecRow icon={Truck} label="Registration number" value={vehicle.plateNumber} />
                <SpecRow
                  icon={Box}
                  label="Vehicle type"
                  value={TYPE_LABEL[vehicle.vehicleType] ?? vehicle.vehicleType}
                />
                <SpecRow
                  icon={MapPin}
                  label="Home location"
                  value={home ? `${home.code} — ${home.name}` : 'No home base'}
                />
                <SpecRow
                  icon={Gauge}
                  label="Make / model / year"
                  value={[vehicle.make, vehicle.model, vehicle.modelYear].filter(Boolean).join(' ') || '—'}
                />
                <SpecRow icon={FileText} label="VIN" value={vehicle.vin || '—'} />
                <SpecRow icon={Fuel} label="Fuel type" value={`${vehicle.fuelType}${vehicle.fuelCapacityL != null ? ` · ${vehicle.fuelCapacityL} L` : ''}`} />
              </div>
              {vehicle.notes ? (
                <>
                  <Separator />
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap">{vehicle.notes}</p>
                </>
              ) : null}
            </SectionCard>

            <SectionCard title="Capacity & status" description="Load limits used when attaching shipments to trips.">
              <div className="grid gap-2 sm:grid-cols-2">
                <SpecRow icon={Scale} label="Maximum weight" value={`${vehicle.maxWeightKg ?? 0} kg`} />
                <SpecRow icon={Box} label="Volume capacity" value={`${vehicle.maxVolumeM3 ?? 0} m³`} />
                <SpecRow icon={Box} label="Max pallets" value={String(vehicle.maxPallets ?? 0)} />
                <SpecRow
                  icon={Ruler}
                  label="Vehicle dimensions"
                  value={`${vehicle.lengthM ?? 0} × ${vehicle.widthM ?? 0} × ${vehicle.heightM ?? 0} m`}
                />
                <SpecRow icon={Gauge} label="Mileage (odometer)" value={`${vehicle.odometerKm ?? 0} km`} />
                <SpecRow
                  icon={ShieldCheck}
                  label="Vehicle status"
                  value={`${vehicle.operationalStatus.replaceAll('_', ' ')}${vehicle.active ? '' : ' · Inactive'}`}
                />
              </div>
              <div className="rounded-md border border-border bg-muted/30 px-3 py-3 text-sm text-muted-foreground">
                Availability for trips requires an active unit in Available or In use status, plus valid
                insurance, registration and technical inspection dates.
              </div>
            </SectionCard>
          </div>
        </TabsContent>

        <TabsContent value="compliance" className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              label="Insurance expiration"
              value={fmtDate(vehicle.insuranceExpiry)}
              hint={expiryHint(vehicle.insuranceExpiry)}
              icon={ShieldCheck}
            />
            <KpiCard
              label="Registration expiry"
              value={fmtDate(vehicle.registrationExpiry)}
              hint={expiryHint(vehicle.registrationExpiry)}
              icon={FileText}
            />
            <KpiCard
              label="Technical inspection"
              value={fmtDate(vehicle.technicalInspectionExpiry)}
              hint={expiryHint(vehicle.technicalInspectionExpiry)}
              icon={ShieldCheck}
            />
            <KpiCard
              label="Next service"
              value={fmtDate(vehicle.nextServiceAt)}
              hint={expiryHint(vehicle.nextServiceAt)}
              icon={Gauge}
            />
          </div>

          <SectionCard
            title="Vehicle documents"
            description="Certificates and permits linked to this unit. Expiry dates sync onto compliance fields."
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
                      <DialogTitle>Add vehicle document</DialogTitle>
                      <DialogDescription>
                        Insurance, registration, technical inspection and other fleet papers.
                      </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={addDocument} className="grid gap-3">
                      <Field label="Document type">
                        <Select
                          value={docForm.docType}
                          onChange={(e) =>
                            setDocForm((f) => ({ ...f, docType: e.target.value as TmsVehicleDocType }))
                          }
                          options={DOC_OPTIONS}
                        />
                      </Field>
                      <Field label="Title">
                        <Input
                          value={docForm.title}
                          onChange={(e) => setDocForm((f) => ({ ...f, title: e.target.value }))}
                          placeholder="Policy / certificate title"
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
                      No documents registered for this vehicle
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
                            aria-label="Remove document"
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

        <TabsContent value="history">
          <SectionCard
            title="Vehicle assignment history"
            description="Trips this unit has been assigned to across the TMS pipeline."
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
                  <TableHead>Driver</TableHead>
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
                      <TableCell>{driverName(row.driverId)}</TableCell>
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
      </Tabs>
    </section>
  )
}
