import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Download } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Line,
  LineChart,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from 'recharts'
import { useAuth } from '../../core/auth/AuthContext'
import type { Organisation } from '../../core/api/page.types'
import {
  Button,
  ErrorState,
  Field,
  Input,
  LoadingState,
  PageHeader,
  useToast,
} from '../../shared/ui'
import { organisationApi } from '../warehouse/warehouse.api'
import { KpiCard } from '@/shared/components/KpiCard'
import { SectionCard } from '@/shared/components/SectionCard'
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'
import {
  tmsCapacityApi,
  tmsDashboardApi,
  tmsReportsApi,
  type TmsCapacityHorizon,
  type TmsDashboard,
  type TmsPerformanceReport,
} from './tms.api'

const pipelineChartConfig = {
  count: { label: 'Count' },
  draft: { label: 'Draft req', color: 'var(--chart-5)' },
  submitted: { label: 'Submitted', color: 'var(--chart-4)' },
  approved: { label: 'Approved', color: 'var(--chart-3)' },
  inProgress: { label: 'In progress', color: 'var(--chart-2)' },
  ready: { label: 'Ready shp', color: 'var(--chart-1)' },
  assigned: { label: 'Assigned shp', color: 'var(--chart-2)' },
  inTransit: { label: 'In transit', color: 'var(--chart-3)' },
  planned: { label: 'Planned trips', color: 'var(--chart-4)' },
  active: { label: 'Active trips', color: 'var(--chart-1)' },
} satisfies ChartConfig

const trendChartConfig = {
  tripsCompleted: { label: 'Completed', color: 'var(--chart-1)' },
  tripsCancelled: { label: 'Cancelled', color: 'var(--chart-5)' },
  deliveriesOk: { label: 'Delivered', color: 'var(--chart-2)' },
  deliveriesFailed: { label: 'Failed', color: 'var(--chart-3)' },
  incidents: { label: 'Incidents', color: 'var(--chart-4)' },
} satisfies ChartConfig

const capacityChartConfig = {
  weightUtilizationPct: { label: 'Weight %', color: 'var(--chart-1)' },
  volumeUtilizationPct: { label: 'Volume %', color: 'var(--chart-2)' },
  palletUtilizationPct: { label: 'Pallets %', color: 'var(--chart-3)' },
} satisfies ChartConfig

const mixChartConfig = {
  value: { label: 'Share' },
  completed: { label: 'Completed', color: 'var(--chart-1)' },
  cancelled: { label: 'Cancelled', color: 'var(--chart-5)' },
  active: { label: 'Active', color: 'var(--chart-2)' },
  openIncidents: { label: 'Open incidents', color: 'var(--chart-3)' },
} satisfies ChartConfig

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

function toRange(fromDay: string, toDay: string) {
  const from = new Date(`${fromDay}T00:00:00`)
  const to = new Date(`${toDay}T00:00:00`)
  to.setDate(to.getDate() + 1)
  return { from: from.toISOString(), to: to.toISOString() }
}

function pct(v: number | null | undefined) {
  if (v == null) return '—'
  return `${v.toFixed(1)}%`
}

function shortDay(isoDay: string) {
  const d = new Date(`${isoDay}T12:00:00`)
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export function TmsDashboardPage() {
  const auth = useAuth()
  const toast = useToast()
  const [org, setOrg] = useState<Organisation | null>(null)
  const [orgId, setOrgId] = useState('')
  const [data, setData] = useState<TmsDashboard | null>(null)
  const [capacity, setCapacity] = useState<TmsCapacityHorizon | null>(null)
  const [report, setReport] = useState<TmsPerformanceReport | null>(null)
  const [fromDay, setFromDay] = useState(startOfMonthIso)
  const [toDay, setToDay] = useState(todayIso)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [exporting, setExporting] = useState(false)

  const range = useMemo(() => toRange(fromDay, toDay), [fromDay, toDay])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const organisation = await organisationApi.get()
      setOrg(organisation)
      setOrgId(organisation.id)
      const capFrom = new Date()
      capFrom.setHours(0, 0, 0, 0)
      const capTo = new Date(capFrom)
      capTo.setDate(capTo.getDate() + 7)
      const [dash, cap, perf] = await Promise.all([
        tmsDashboardApi.get(organisation.id),
        tmsCapacityApi
          .horizon({
            organisationId: organisation.id,
            from: capFrom.toISOString(),
            to: capTo.toISOString(),
          })
          .catch(() => null),
        tmsReportsApi.performance({
          organisationId: organisation.id,
          from: range.from,
          to: range.to,
        }),
      ])
      setData(dash)
      setCapacity(cap)
      setReport(perf)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load dashboard'))
    } finally {
      setLoading(false)
    }
  }, [auth, range.from, range.to])

  useEffect(() => {
    void load()
  }, [load])

  async function exportCsv() {
    if (!orgId) return
    setExporting(true)
    try {
      const blob = await tmsReportsApi.performanceCsv({
        organisationId: orgId,
        from: range.from,
        to: range.to,
      })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'tms-performance.csv'
      a.click()
      URL.revokeObjectURL(url)
      toast.success('CSV downloaded')
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Export failed'))
    } finally {
      setExporting(false)
    }
  }

  const pipelineData = useMemo(() => {
    if (!data) return []
    return [
      { stage: 'draft', count: data.draftRequests, fill: 'var(--chart-5)' },
      { stage: 'submitted', count: data.submittedRequests, fill: 'var(--chart-4)' },
      { stage: 'approved', count: data.approvedRequests, fill: 'var(--chart-3)' },
      { stage: 'inProgress', count: data.inProgressRequests, fill: 'var(--chart-2)' },
      { stage: 'ready', count: data.readyShipments, fill: 'var(--chart-1)' },
      { stage: 'assigned', count: data.assignedShipments, fill: 'var(--chart-2)' },
      { stage: 'inTransit', count: data.inTransitShipments, fill: 'var(--chart-3)' },
      { stage: 'planned', count: data.plannedTrips, fill: 'var(--chart-4)' },
      { stage: 'active', count: data.activeTrips, fill: 'var(--chart-1)' },
    ]
  }, [data])

  const trendData = useMemo(
    () =>
      (report?.daily || []).map((row) => ({
        ...row,
        label: shortDay(row.day),
      })),
    [report],
  )

  const capacityData = useMemo(
    () =>
      (capacity?.vehicles || [])
        .slice()
        .sort(
          (a, b) =>
            Math.max(b.weightUtilizationPct, b.volumeUtilizationPct, b.palletUtilizationPct) -
            Math.max(a.weightUtilizationPct, a.volumeUtilizationPct, a.palletUtilizationPct),
        )
        .slice(0, 8)
        .map((v) => ({
          name: v.plateNumber || v.code,
          weightUtilizationPct: v.weightUtilizationPct,
          volumeUtilizationPct: v.volumeUtilizationPct,
          palletUtilizationPct: v.palletUtilizationPct,
        })),
    [capacity],
  )

  const mixData = useMemo(() => {
    if (!report) return []
    return [
      {
        status: 'completed',
        value: report.tripsCompleted,
        fill: 'var(--chart-1)',
      },
      {
        status: 'cancelled',
        value: report.tripsCancelled,
        fill: 'var(--chart-5)',
      },
      {
        status: 'active',
        value: report.tripsActive,
        fill: 'var(--chart-2)',
      },
      {
        status: 'openIncidents',
        value: report.openIncidents + report.escalatedIncidents,
        fill: 'var(--chart-3)',
      },
    ].filter((d) => d.value > 0)
  }, [report])

  if (loading && !data) return <LoadingState label="Loading transport dashboard…" />
  if (error && !data) {
    return (
      <ErrorState message={error}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }
  if (!data) return null

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Transport operations"
        subtitle={
          org
            ? `${org.tradeName || org.legalName} — live pipeline, performance and fleet capacity`
            : 'Live pipeline, performance and fleet capacity'
        }
      >
        <Field label="From" className="w-[9.5rem]">
          <Input type="date" value={fromDay} onChange={(e) => setFromDay(e.target.value)} />
        </Field>
        <Field label="To" className="w-[9.5rem]">
          <Input type="date" value={toDay} onChange={(e) => setToDay(e.target.value)} />
        </Field>
        <Button type="button" variant="secondary" disabled={loading} onClick={() => void load()}>
          Refresh
        </Button>
        <Button
          type="button"
          variant="secondary"
          className="gap-1.5"
          disabled={exporting || loading}
          onClick={() => void exportCsv()}
        >
          <Download className="size-3.5" />
          Export CSV
        </Button>
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Ready shipments" value={data.readyShipments} hint="Awaiting trip" />
        <KpiCard label="Active trips" value={data.activeTrips} hint="Dispatched / in transit" />
        <KpiCard label="Open incidents" value={data.openIncidents} hint="Need action" />
        <KpiCard
          label="On-time arrival"
          value={pct(report?.onTimeArrivalPct)}
          hint="In selected period"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard label="Delivery OTIF" value={pct(report?.deliveryOtifPct)} />
        <KpiCard label="Fleet utilization" value={pct(report?.fleetUtilizationPct)} />
        <KpiCard
          label="Avg distance"
          value={report?.avgDistanceKm != null ? `${report.avgDistanceKm.toFixed(1)} km` : '—'}
        />
        <KpiCard
          label="Trips completed"
          value={report?.tripsCompleted ?? 0}
          hint={`${report?.tripsCancelled ?? 0} cancelled`}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <SectionCard
          title="Operations pipeline"
          description="Live counts across requests, shipments and trips"
          className="lg:col-span-3"
        >
          <ChartContainer config={pipelineChartConfig} className="aspect-auto h-[280px] w-full">
            <BarChart
              accessibilityLayer
              data={pipelineData}
              margin={{ left: 8, right: 8, top: 16, bottom: 0 }}
            >
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="stage"
                tickLine={false}
                axisLine={false}
                tickMargin={10}
                interval={0}
                tickFormatter={(value: string) =>
                  pipelineChartConfig[value as keyof typeof pipelineChartConfig]?.label?.toString() ||
                  value
                }
              />
              <ChartTooltip
                cursor={false}
                content={<ChartTooltipContent hideLabel nameKey="stage" />}
              />
              <Bar dataKey="count" radius={6}>
                {pipelineData.map((entry) => (
                  <Cell key={entry.stage} fill={entry.fill} />
                ))}
                <LabelList
                  dataKey="count"
                  position="top"
                  offset={8}
                  className="fill-foreground"
                  fontSize={11}
                />
              </Bar>
            </BarChart>
          </ChartContainer>
        </SectionCard>

        <SectionCard
          title="Period mix"
          description="Completed vs cancelled vs active"
          className="lg:col-span-2"
          bodyClassName="overflow-visible"
        >
          {mixData.length === 0 ? (
            <p className="py-16 text-center text-sm text-muted-foreground">
              No period activity yet — adjust the date range.
            </p>
          ) : (
            <ChartContainer
              config={mixChartConfig}
              className="mx-auto aspect-square h-[240px] w-full max-w-[260px]"
            >
              <PieChart>
                <ChartTooltip
                  cursor={false}
                  content={<ChartTooltipContent hideLabel nameKey="status" />}
                />
                <Pie
                  data={mixData}
                  dataKey="value"
                  nameKey="status"
                  innerRadius={52}
                  strokeWidth={2}
                >
                  {mixData.map((entry) => (
                    <Cell key={entry.status} fill={entry.fill} />
                  ))}
                </Pie>
                <ChartLegend content={<ChartLegendContent nameKey="status" />} />
              </PieChart>
            </ChartContainer>
          )}
        </SectionCard>
      </div>

      <SectionCard
        title="Daily performance"
        description="Completed, cancelled, deliveries and incidents in the selected period"
      >
        {trendData.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">No daily rows yet.</p>
        ) : (
          <ChartContainer config={trendChartConfig} className="aspect-auto h-[300px] w-full">
            <LineChart
              accessibilityLayer
              data={trendData}
              margin={{ left: 8, right: 12, top: 12, bottom: 0 }}
            >
              <CartesianGrid vertical={false} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
              <YAxis tickLine={false} axisLine={false} width={32} allowDecimals={false} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <ChartLegend content={<ChartLegendContent />} />
              <Line
                type="monotone"
                dataKey="tripsCompleted"
                stroke="var(--color-tripsCompleted)"
                strokeWidth={2}
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="deliveriesOk"
                stroke="var(--color-deliveriesOk)"
                strokeWidth={2}
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="incidents"
                stroke="var(--color-incidents)"
                strokeWidth={2}
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="tripsCancelled"
                stroke="var(--color-tripsCancelled)"
                strokeWidth={2}
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="deliveriesFailed"
                stroke="var(--color-deliveriesFailed)"
                strokeWidth={2}
                dot={false}
              />
            </LineChart>
          </ChartContainer>
        )}
      </SectionCard>

      <SectionCard
        title="Fleet capacity (next 7 days)"
        description="Utilization by vehicle — weight, volume and pallets"
      >
        {capacityData.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            No active vehicles in the capacity horizon.
          </p>
        ) : (
          <ChartContainer config={capacityChartConfig} className="aspect-auto h-[280px] w-full">
            <BarChart
              accessibilityLayer
              data={capacityData}
              margin={{ left: 8, right: 8, top: 12, bottom: 0 }}
            >
              <CartesianGrid vertical={false} />
              <XAxis dataKey="name" tickLine={false} axisLine={false} tickMargin={8} />
              <YAxis
                tickLine={false}
                axisLine={false}
                width={36}
                domain={[0, 100]}
                tickFormatter={(v) => `${v}%`}
              />
              <ChartTooltip content={<ChartTooltipContent />} />
              <ChartLegend content={<ChartLegendContent />} />
              <Bar
                dataKey="weightUtilizationPct"
                fill="var(--color-weightUtilizationPct)"
                radius={4}
              />
              <Bar
                dataKey="volumeUtilizationPct"
                fill="var(--color-volumeUtilizationPct)"
                radius={4}
              />
              <Bar
                dataKey="palletUtilizationPct"
                fill="var(--color-palletUtilizationPct)"
                radius={4}
              />
            </BarChart>
          </ChartContainer>
        )}
      </SectionCard>

      <SectionCard title="Shortcuts">
        <ul className="flex flex-wrap gap-3 text-sm">
          <li>
            <Link className="underline-offset-2 hover:underline" to="/tms/plan">
              Planning
            </Link>
          </li>
          <li>
            <Link className="underline-offset-2 hover:underline" to="/tms/trips">
              Trips
            </Link>
          </li>
          <li>
            <Link className="underline-offset-2 hover:underline" to="/tms/shipments">
              Shipments
            </Link>
          </li>
          <li>
            <Link className="underline-offset-2 hover:underline" to="/tms/groups">
              Groups
            </Link>
          </li>
          <li>
            <Link className="underline-offset-2 hover:underline" to="/tms/incidents">
              Incidents
            </Link>
          </li>
          <li>
            <Link className="underline-offset-2 hover:underline" to="/tms/history">
              History
            </Link>
          </li>
        </ul>
      </SectionCard>
    </div>
  )
}
