import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  Droplets,
  Fuel,
  Gauge,
  Plus,
  Trash2,
  Wallet,
} from 'lucide-react'
import { useAuth } from '../../core/auth/AuthContext'
import {
  Button,
  Checkbox,
  ErrorState,
  Field,
  Input,
  LoadingState,
  PageHeader,
  Select,
  useToast,
} from '../../shared/ui'
import { Can } from '../../core/permissions/Can'
import { organisationApi } from '../warehouse/warehouse.api'
import { KpiCard } from '@/shared/components/KpiCard'
import { SectionCard } from '@/shared/components/SectionCard'
import { Badge } from '@/components/ui/badge'
import { Button as ShadcnButton } from '@/components/ui/button'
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
  tmsFuelApi,
  tmsVehiclesApi,
  type TmsFuelRecord,
  type TmsFuelReport,
  type TmsVehicle,
} from './tms.api'
import { TmsPermissions } from './tms.permissions'

function fmtMoney(value: number | null | undefined, currency = 'MAD') {
  if (value == null) return '—'
  return `${Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 })} ${currency}`
}

function fmtNum(value: number | null | undefined, digits = 1) {
  if (value == null) return '—'
  return Number(value).toLocaleString(undefined, {
    maximumFractionDigits: digits,
    minimumFractionDigits: 0,
  })
}

function fmtDateTime(value: string | null | undefined) {
  if (!value) return '—'
  try {
    return new Date(value).toLocaleString()
  } catch {
    return value
  }
}

function startOfMonthIso() {
  const d = new Date()
  d.setDate(1)
  d.setHours(0, 0, 0, 0)
  return d.toISOString().slice(0, 10)
}

function todayIso() {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d.toISOString().slice(0, 10)
}

function dayBounds(fromDay: string, toDay: string) {
  const from = new Date(`${fromDay}T00:00:00`)
  const to = new Date(`${toDay}T00:00:00`)
  to.setDate(to.getDate() + 1)
  return { from: from.toISOString(), to: to.toISOString() }
}

export function TmsFuelPage() {
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const [records, setRecords] = useState<TmsFuelRecord[]>([])
  const [alerts, setAlerts] = useState<TmsFuelRecord[]>([])
  const [report, setReport] = useState<TmsFuelReport | null>(null)
  const [vehicles, setVehicles] = useState<TmsVehicle[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [vehicleId, setVehicleId] = useState('')
  const [abnormalOnly, setAbnormalOnly] = useState(false)
  const [fromDay, setFromDay] = useState(startOfMonthIso)
  const [toDay, setToDay] = useState(todayIso)

  const vehicleLabel = useMemo(() => {
    const map = new Map(vehicles.map((v) => [v.id, `${v.code} · ${v.plateNumber}`]))
    return (id: string) => map.get(id) || id.slice(0, 8)
  }, [vehicles])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const org = await organisationApi.get()
      const range = dayBounds(fromDay, toDay)
      const [recs, alertList, rep, vehicleList] = await Promise.all([
        tmsFuelApi.list({
          organisationId: org.id,
          vehicleId: vehicleId || undefined,
          abnormalOnly: abnormalOnly || undefined,
          from: range.from,
          to: range.to,
        }),
        tmsFuelApi.alerts({ organisationId: org.id, from: range.from, to: range.to }),
        tmsFuelApi.report({ organisationId: org.id, from: range.from, to: range.to }),
        tmsVehiclesApi.list({ organisationId: org.id, activeOnly: true }),
      ])
      setRecords(recs)
      setAlerts(alertList)
      setReport(rep)
      setVehicles(vehicleList)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load fuel data'))
    } finally {
      setLoading(false)
    }
  }, [auth, abnormalOnly, fromDay, toDay, vehicleId])

  useEffect(() => {
    void load()
  }, [load])

  async function remove(row: TmsFuelRecord) {
    try {
      await tmsFuelApi.remove(row.id)
      toast.success('Fuel record removed')
      void load()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Delete failed'))
    }
  }

  const currency = records[0]?.currency || 'MAD'

  return (
    <section className="space-y-5">
      <PageHeader
        title="Fuel management"
        subtitle="Refueling records, consumption, cost and abnormal usage alerts for the fleet."
      >
        <Can any={[TmsPermissions.FLEET_MANAGE]}>
          <Link to="/tms/fuel/new">
            <Button type="button" className="gap-1.5">
              <Plus className="size-4" />
              Log refuel
            </Button>
          </Link>
        </Can>
      </PageHeader>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Fuel quantity"
          value={`${fmtNum(report?.totalQuantityL, 1)} L`}
          hint="Selected period"
          icon={Droplets}
        />
        <KpiCard
          label="Fuel cost"
          value={fmtMoney(report?.totalCost, currency)}
          hint={`${report?.records ?? 0} records`}
          icon={Wallet}
        />
        <KpiCard
          label="Avg fleet use"
          value={
            report?.vehicles?.length
              ? `${fmtNum(
                  report.vehicles
                    .filter((v) => v.avgConsumptionLPer100Km != null)
                    .reduce((s, v) => s + (v.avgConsumptionLPer100Km || 0), 0) /
                    Math.max(
                      1,
                      report.vehicles.filter((v) => v.avgConsumptionLPer100Km != null).length,
                    ),
                  1,
                )} L/100km`
              : '—'
          }
          hint="From full-tank fill-ups"
          icon={Gauge}
        />
        <KpiCard
          label="Abnormal alerts"
          value={report?.abnormalCount ?? alerts.length}
          hint=">25% over expected"
          icon={AlertTriangle}
        />
      </div>

      <SectionCard title="Filters" description="Scope records and reports by date and vehicle.">
        <div className="flex flex-wrap items-end gap-3">
          <Field label="From" className="w-44">
            <Input type="date" value={fromDay} onChange={(e) => setFromDay(e.target.value)} />
          </Field>
          <Field label="To" className="w-44">
            <Input type="date" value={toDay} onChange={(e) => setToDay(e.target.value)} />
          </Field>
          <Field label="Vehicle" className="min-w-[14rem] flex-1">
            <Select
              value={vehicleId}
              onChange={(e) => setVehicleId(e.target.value)}
              options={[
                { value: '', label: 'All vehicles' },
                ...vehicles.map((v) => ({
                  value: v.id,
                  label: `${v.code} · ${v.plateNumber}`,
                })),
              ]}
            />
          </Field>
          <div className="pb-2">
            <Checkbox checked={abnormalOnly} onChange={(e) => setAbnormalOnly(e.target.checked)}>
              Abnormal only
            </Checkbox>
          </div>
        </div>
      </SectionCard>

      {loading ? (
        <LoadingState label="Loading fuel data…" />
      ) : error ? (
        <ErrorState message={error}>
          <Button variant="secondary" type="button" onClick={() => void load()}>
            Retry
          </Button>
        </ErrorState>
      ) : (
        <Tabs defaultValue="records">
          <TabsList className="w-full justify-start overflow-x-auto sm:w-auto">
            <TabsTrigger value="records">
              Fuel records
              <Badge variant="secondary" className="ml-2">
                {records.length}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="alerts">
              Abnormal alerts
              <Badge variant={alerts.length ? 'warning' : 'secondary'} className="ml-2">
                {alerts.length}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="report">Consumption report</TabsTrigger>
          </TabsList>

          <TabsContent value="records">
            <SectionCard
              title="Fuel records"
              description="Quantity, cost and mileage captured at each refill."
              flush
            >
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>When</TableHead>
                    <TableHead>Vehicle</TableHead>
                    <TableHead>Quantity</TableHead>
                    <TableHead>Cost</TableHead>
                    <TableHead>Mileage</TableHead>
                    <TableHead>Consumption</TableHead>
                    <TableHead>Station</TableHead>
                    <TableHead className="w-12" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {records.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="h-24 text-center text-muted-foreground">
                        No fuel records in this period
                      </TableCell>
                    </TableRow>
                  ) : (
                    records.map((row) => (
                      <TableRow
                        key={row.id}
                        className="cursor-pointer"
                        onClick={() => void navigate(`/tms/fuel/${row.id}/edit`)}
                      >
                        <TableCell className="text-xs tabular-nums text-muted-foreground">
                          {fmtDateTime(row.fueledAt)}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Fuel className="size-3.5 text-muted-foreground" />
                            <span className="text-sm font-medium">{vehicleLabel(row.vehicleId)}</span>
                          </div>
                        </TableCell>
                        <TableCell className="tabular-nums font-medium">{fmtNum(row.quantityL, 2)} L</TableCell>
                        <TableCell className="tabular-nums">{fmtMoney(row.totalCost, row.currency)}</TableCell>
                        <TableCell className="tabular-nums text-muted-foreground">
                          {fmtNum(row.odometerKm, 1)} km
                        </TableCell>
                        <TableCell>
                          {row.consumptionLPer100Km == null ? (
                            <span className="text-xs text-muted-foreground">—</span>
                          ) : (
                            <Badge variant={row.abnormal ? 'destructive' : 'success'}>
                              {fmtNum(row.consumptionLPer100Km, 1)} L/100km
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="max-w-[10rem] truncate text-muted-foreground">
                          {row.stationName || '—'}
                        </TableCell>
                        <TableCell>
                          <Can any={[TmsPermissions.FLEET_MANAGE]}>
                            <ShadcnButton
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="size-8 text-destructive hover:text-destructive"
                              onClick={(e) => {
                                e.stopPropagation()
                                void remove(row)
                              }}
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

          <TabsContent value="alerts">
            <SectionCard
              title="Abnormal consumption alerts"
              description="Fill-ups where measured L/100km exceeds expected consumption by more than 25%."
              flush
            >
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>When</TableHead>
                    <TableHead>Vehicle</TableHead>
                    <TableHead>Measured</TableHead>
                    <TableHead>Expected</TableHead>
                    <TableHead>Distance</TableHead>
                    <TableHead>Quantity</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {alerts.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">
                        No abnormal consumption in this period
                      </TableCell>
                    </TableRow>
                  ) : (
                    alerts.map((row) => (
                      <TableRow key={row.id}>
                        <TableCell className="text-xs tabular-nums">{fmtDateTime(row.fueledAt)}</TableCell>
                        <TableCell className="font-medium">{vehicleLabel(row.vehicleId)}</TableCell>
                        <TableCell>
                          <Badge variant="destructive">{fmtNum(row.consumptionLPer100Km, 1)} L/100km</Badge>
                        </TableCell>
                        <TableCell className="tabular-nums text-muted-foreground">
                          {fmtNum(row.expectedLPer100Km, 1)} L/100km
                        </TableCell>
                        <TableCell className="tabular-nums">{fmtNum(row.distanceSincePrevKm, 1)} km</TableCell>
                        <TableCell className="tabular-nums">{fmtNum(row.quantityL, 2)} L</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </SectionCard>
          </TabsContent>

          <TabsContent value="report">
            <SectionCard
              title="Fuel consumption report"
              description="Totals by vehicle for quantity, cost, distance and average consumption."
              flush
            >
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Vehicle</TableHead>
                    <TableHead>Records</TableHead>
                    <TableHead>Quantity</TableHead>
                    <TableHead>Cost</TableHead>
                    <TableHead>Distance</TableHead>
                    <TableHead>Avg consumption</TableHead>
                    <TableHead>Alerts</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {!report || report.vehicles.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                        No consumption data for this period
                      </TableCell>
                    </TableRow>
                  ) : (
                    report.vehicles.map((row) => (
                      <TableRow key={row.vehicleId}>
                        <TableCell className="font-medium">{vehicleLabel(row.vehicleId)}</TableCell>
                        <TableCell className="tabular-nums">{row.records}</TableCell>
                        <TableCell className="tabular-nums">{fmtNum(row.totalQuantityL, 1)} L</TableCell>
                        <TableCell className="tabular-nums">{fmtMoney(row.totalCost, currency)}</TableCell>
                        <TableCell className="tabular-nums">{fmtNum(row.totalDistanceKm, 1)} km</TableCell>
                        <TableCell className="tabular-nums">
                          {row.avgConsumptionLPer100Km == null
                            ? '—'
                            : `${fmtNum(row.avgConsumptionLPer100Km, 1)} L/100km`}
                        </TableCell>
                        <TableCell>
                          {row.abnormalCount > 0 ? (
                            <Badge variant="warning">{row.abnormalCount}</Badge>
                          ) : (
                            <span className="text-muted-foreground">0</span>
                          )}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </SectionCard>
          </TabsContent>
        </Tabs>
      )}
    </section>
  )
}
