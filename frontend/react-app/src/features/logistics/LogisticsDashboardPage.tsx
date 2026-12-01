import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  CheckCircle2,
  CircleDashed,
  ClipboardList,
  PlayCircle,
  ShieldAlert,
  Timer,
  XCircle,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Label,
  LabelList,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from 'recharts'
import { useAuth } from '../../core/auth/AuthContext'
import type { Employee, Warehouse } from '../../core/api/page.types'
import { Button, ErrorState, LoadingState, PageHeader, Select } from '../../shared/ui'
import { warehousesApi } from '../warehouse/warehouse.api'
import { employeesApi } from '../hr/employees.api'
import { KpiCard } from '@/shared/components/KpiCard'
import { SectionCard } from '@/shared/components/SectionCard'
import { StatusBadge } from '@/shared/components/StatusBadge'
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'
import {
  logisticsRequestsApi,
  logisticsTeamsApi,
  type LogisticsDashboard,
  type LogisticsRequest,
  type LogisticsTeam,
} from './logistics.api'

const pipelineChartConfig = {
  count: { label: 'Requests' },
  draft: { label: 'Draft', color: 'var(--chart-5)' },
  validated: { label: 'Validated', color: 'var(--chart-4)' },
  approved: { label: 'Approved', color: 'var(--chart-3)' },
  inProgress: { label: 'In progress', color: 'var(--chart-2)' },
  awaitingValidation: { label: 'Awaiting confirm', color: 'var(--chart-3)' },
  completed: { label: 'Completed', color: 'var(--chart-1)' },
  cancelled: { label: 'Cancelled', color: '#d4d4d8' },
} satisfies ChartConfig

const attentionChartConfig = {
  value: { label: 'Requests' },
  delayed: { label: 'Delayed', color: 'var(--chart-1)' },
  incidents: { label: 'Incidents', color: 'var(--chart-3)' },
  healthy: { label: 'On track', color: 'var(--chart-5)' },
} satisfies ChartConfig

const loadChartConfig = {
  estimatedHours: { label: 'Est. hours', color: 'var(--chart-1)' },
  utilizationPercent: { label: 'Utilization %', color: 'var(--chart-3)' },
  label: { color: 'var(--foreground)' },
} satisfies ChartConfig

export function LogisticsDashboardPage() {
  const auth = useAuth()
  const [data, setData] = useState<LogisticsDashboard | null>(null)
  const [delayed, setDelayed] = useState<LogisticsRequest[]>([])
  const [teams, setTeams] = useState<LogisticsTeam[]>([])
  const [employees, setEmployees] = useState<Employee[]>([])
  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [warehouseId, setWarehouseId] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [wh, dash, delayedRows, teamRows, empPage] = await Promise.all([
        warehousesApi.list({ size: 100 }),
        logisticsRequestsApi.dashboard(warehouseId || undefined),
        logisticsRequestsApi.delayed(warehouseId || undefined),
        logisticsTeamsApi.list({ activeOnly: true }),
        employeesApi.list({ size: 200, status: 'ACTIVE' }),
      ])
      setWarehouses(wh.content.filter((w) => w.status === 'ACTIVE'))
      setData(dash)
      setDelayed(delayedRows.slice(0, 8))
      setTeams(teamRows)
      setEmployees(empPage.content)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load dashboard'))
    } finally {
      setLoading(false)
    }
  }, [auth, warehouseId])

  useEffect(() => {
    void load()
  }, [load])

  const teamName = useMemo(() => {
    const m = new Map(teams.map((t) => [t.id, `${t.code} — ${t.name}`]))
    return (id: string) => m.get(id) || id.slice(0, 8)
  }, [teams])

  const empName = useMemo(() => {
    const m = new Map(
      employees.map((e) => [e.id, `${e.employeeNumber} — ${e.firstName} ${e.lastName}`]),
    )
    return (id: string) => m.get(id) || id.slice(0, 8)
  }, [employees])

  const pipelineData = useMemo(() => {
    if (!data) return []
    return [
      { stage: 'draft', count: data.draftCount, fill: 'var(--color-draft)' },
      { stage: 'validated', count: data.validatedCount, fill: 'var(--color-validated)' },
      { stage: 'approved', count: data.approvedCount, fill: 'var(--color-approved)' },
      { stage: 'inProgress', count: data.inProgressCount, fill: 'var(--color-inProgress)' },
      {
        stage: 'awaitingValidation',
        count: data.awaitingValidationCount || 0,
        fill: 'var(--color-awaitingValidation)',
      },
      { stage: 'completed', count: data.completedCount, fill: 'var(--color-completed)' },
      { stage: 'cancelled', count: data.cancelledCount, fill: 'var(--color-cancelled)' },
    ]
  }, [data])

  const attentionStats = useMemo(() => {
    if (!data) return { delayed: 0, incidents: 0, healthy: 0, total: 0 }
    const openOps =
      (Number(data.draftCount) || 0) +
      (Number(data.validatedCount) || 0) +
      (Number(data.approvedCount) || 0) +
      (Number(data.inProgressCount) || 0) +
      (Number(data.awaitingValidationCount) || 0)
    const delayed = Number(data.delayedCount) || 0
    const incidents = Number(data.openIncidentCount) || 0
    const healthy = Math.max(0, openOps - delayed)
    return { delayed, incidents, healthy, total: delayed + incidents + healthy }
  }, [data])

  const attentionData = useMemo(
    () =>
      [
        {
          status: 'delayed',
          value: attentionStats.delayed,
          fill: attentionChartConfig.delayed.color,
        },
        {
          status: 'incidents',
          value: attentionStats.incidents,
          fill: attentionChartConfig.incidents.color,
        },
        {
          status: 'healthy',
          value: attentionStats.healthy,
          fill: attentionChartConfig.healthy.color,
        },
      ].filter((d) => d.value > 0),
    [attentionStats],
  )

  const teamLoadData = useMemo(() => {
    if (!data) return []
    return data.teamLoads.slice(0, 6).map((t) => ({
      name: teamName(t.teamId),
      openCount: t.openCount,
      estimatedHours: t.estimatedHours,
      capacityHours: t.capacityHours,
      utilizationPercent: t.utilizationPercent,
    }))
  }, [data, teamName])

  const employeeLoadData = useMemo(() => {
    if (!data) return []
    return data.employeeLoads.slice(0, 6).map((e) => ({
      name: empName(e.employeeId),
      openCount: e.openCount,
      estimatedHours: e.estimatedHours,
      capacityHours: e.capacityHours,
      utilizationPercent: e.utilizationPercent,
    }))
  }, [data, empName])

  if (loading && !data) return <LoadingState />
  if (error && !data) {
    return (
      <ErrorState title="Dashboard unavailable" message={error}>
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
        title="Logistics operations"
        subtitle="Live pipeline across requests, delays, incidents and crew workload."
      >
        <Select
          value={warehouseId}
          onChange={(e) => setWarehouseId(e.target.value)}
          options={[
            { value: '', label: 'All warehouses' },
            ...warehouses.map((w) => ({ value: w.id, label: `${w.code} — ${w.name}` })),
          ]}
        />
        <Link to="/logistics/requests/new">
          <Button type="button">New request</Button>
        </Link>
        <Link to="/logistics/alerts">
          <Button type="button" variant="secondary">
            All delayed alerts
          </Button>
        </Link>
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-5">
        <SectionCard
          title="Request pipeline"
          description="Counts by lifecycle stage"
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
                tickFormatter={(value: string) =>
                  pipelineChartConfig[value as keyof typeof pipelineChartConfig]?.label?.toString() ||
                  value
                }
              />
              <ChartTooltip
                cursor={false}
                content={<ChartTooltipContent hideLabel nameKey="stage" />}
              />
              <Bar dataKey="count" radius={8}>
                {pipelineData.map((entry) => (
                  <Cell key={entry.stage} fill={entry.fill} />
                ))}
                <LabelList
                  dataKey="count"
                  position="top"
                  offset={8}
                  className="fill-foreground"
                  fontSize={12}
                />
              </Bar>
            </BarChart>
          </ChartContainer>
        </SectionCard>

        <SectionCard
          title="Attention mix"
          description="Delayed, incidents, and on-track volume"
          className="lg:col-span-2"
          bodyClassName="overflow-visible"
        >
          {attentionStats.total === 0 ? (
            <p className="py-16 text-center text-sm text-muted-foreground">
              No open logistics volume yet.
            </p>
          ) : (
            <div className="grid gap-3">
              <ChartContainer
                config={attentionChartConfig}
                className="mx-auto aspect-square h-[240px] w-full max-w-[260px]"
              >
                <PieChart>
                  <ChartTooltip
                    cursor={false}
                    content={<ChartTooltipContent hideLabel nameKey="status" />}
                  />
                  <Pie
                    data={attentionData}
                    dataKey="value"
                    nameKey="status"
                    innerRadius={56}
                    outerRadius={88}
                    strokeWidth={4}
                    stroke="var(--card)"
                  >
                    {attentionData.map((entry) => (
                      <Cell key={entry.status} fill={entry.fill} />
                    ))}
                    <Label
                      content={({ viewBox }) => {
                        if (viewBox && 'cx' in viewBox && 'cy' in viewBox) {
                          return (
                            <text
                              x={viewBox.cx}
                              y={viewBox.cy}
                              textAnchor="middle"
                              dominantBaseline="middle"
                            >
                              <tspan
                                x={viewBox.cx}
                                y={viewBox.cy}
                                className="fill-foreground text-3xl font-bold"
                              >
                                {attentionStats.total.toLocaleString()}
                              </tspan>
                              <tspan
                                x={viewBox.cx}
                                y={(viewBox.cy || 0) + 22}
                                className="fill-muted-foreground text-xs"
                              >
                                Open mix
                              </tspan>
                            </text>
                          )
                        }
                        return null
                      }}
                    />
                  </Pie>
                  <ChartLegend
                    content={<ChartLegendContent nameKey="status" />}
                    className="-translate-y-1 flex-wrap gap-2 [&>*]:basis-1/3 [&>*]:justify-center"
                  />
                </PieChart>
              </ChartContainer>
              <ul className="grid grid-cols-3 gap-2 text-center text-xs">
                <li>
                  <p className="text-muted-foreground">Delayed</p>
                  <p className="text-lg font-semibold tabular-nums text-foreground">
                    {attentionStats.delayed}
                  </p>
                </li>
                <li>
                  <p className="text-muted-foreground">Incidents</p>
                  <p className="text-lg font-semibold tabular-nums text-foreground">
                    {attentionStats.incidents}
                  </p>
                </li>
                <li>
                  <p className="text-muted-foreground">On track</p>
                  <p className="text-lg font-semibold tabular-nums text-foreground">
                    {attentionStats.healthy}
                  </p>
                </li>
              </ul>
            </div>
          )}
        </SectionCard>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Draft" value={data.draftCount} icon={CircleDashed} hint="Awaiting validate" />
        <KpiCard
          label="Validated"
          value={data.validatedCount}
          icon={ClipboardList}
          hint="Ready to approve"
        />
        <KpiCard
          label="Approved"
          value={data.approvedCount}
          icon={CheckCircle2}
          hint="Tasks spawned"
        />
        <KpiCard
          label="In progress"
          value={data.inProgressCount}
          icon={PlayCircle}
          hint="Execution underway"
        />
        <KpiCard
          label="Completed"
          value={data.completedCount}
          icon={CheckCircle2}
          hint="Closed operations"
        />
        <KpiCard label="Cancelled" value={data.cancelledCount} icon={XCircle} />
        <KpiCard
          label="Delayed"
          value={data.delayedCount}
          icon={Timer}
          hint="Past due · approved / in progress"
          className={data.delayedCount > 0 ? 'border-amber-600/40' : undefined}
        />
        <Link to="/logistics/incidents" className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <KpiCard
            label="Open incidents"
            value={data.openIncidentCount}
            icon={ShieldAlert}
            hint="Open inbox — assign / escalate / resolve"
            className={data.openIncidentCount > 0 ? 'border-rose-600/40' : undefined}
          />
        </Link>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard
          title="Attention — delayed operations"
          description="Approve with a past due date and leave tasks open to populate this list."
          headerAction={
            <Link
              to="/logistics/alerts"
              className="text-sm font-medium underline-offset-2 hover:underline"
            >
              View all
            </Link>
          }
        >
          {delayed.length === 0 ? (
            <p className="flex items-start gap-2 text-sm text-muted-foreground">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 opacity-60" />
              No delayed requests right now.
            </p>
          ) : (
            <ul className="grid gap-2">
              {delayed.map((r) => (
                <li
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-700/25 bg-amber-500/5 px-3 py-2.5 text-sm"
                >
                  <div>
                    <Link
                      to={`/logistics/requests/${r.id}`}
                      className="font-medium underline-offset-2 hover:underline"
                    >
                      {r.number}
                    </Link>
                    <p className="text-xs text-muted-foreground">{r.title}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={r.status} />
                    <span className="text-xs text-amber-900">
                      due {r.dueAt ? new Date(r.dueAt).toLocaleString() : '—'}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SectionCard>

        <SectionCard
          title="Crew workload"
          description="Estimated hours vs capacity (8h/person/day). Priority and WH→WH inflate load."
        >
          <div className="grid gap-6">
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Teams (est. hours)
              </p>
              {teamLoadData.length === 0 ? (
                <p className="text-sm text-muted-foreground">No team load.</p>
              ) : (
                <>
                  <ChartContainer config={loadChartConfig} className="aspect-auto h-[200px] w-full">
                    <BarChart
                      accessibilityLayer
                      data={teamLoadData}
                      layout="vertical"
                      margin={{ left: 0, right: 36, top: 0, bottom: 0 }}
                    >
                      <CartesianGrid horizontal={false} />
                      <YAxis
                        dataKey="name"
                        type="category"
                        tickLine={false}
                        axisLine={false}
                        width={118}
                        tickMargin={8}
                        tick={{ fontSize: 11 }}
                      />
                      <XAxis type="number" hide />
                      <ChartTooltip
                        cursor={false}
                        content={
                          <ChartTooltipContent
                            indicator="line"
                            formatter={(value, name, item) => {
                              const row = item?.payload as {
                                openCount?: number
                                capacityHours?: number
                                utilizationPercent?: number
                              }
                              if (name === 'estimatedHours') {
                                return (
                                  <span>
                                    {value}h est · {row?.openCount ?? 0} open ·{' '}
                                    {row?.utilizationPercent ?? 0}% of {row?.capacityHours ?? 0}h
                                  </span>
                                )
                              }
                              return String(value)
                            }}
                          />
                        }
                      />
                      <Bar
                        dataKey="estimatedHours"
                        fill="var(--color-estimatedHours)"
                        radius={5}
                        layout="vertical"
                      >
                        <LabelList
                          dataKey="estimatedHours"
                          position="right"
                          offset={8}
                          className="fill-foreground"
                          fontSize={12}
                          formatter={(v: number) => `${v}h`}
                        />
                      </Bar>
                    </BarChart>
                  </ChartContainer>
                  <ul className="mt-2 grid gap-1 text-xs text-muted-foreground">
                    {teamLoadData.map((t) => (
                      <li key={t.name}>
                        {t.name}: {t.openCount} open · {t.utilizationPercent}% util ({t.estimatedHours}/
                        {t.capacityHours}h)
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Employees (est. hours)
              </p>
              {employeeLoadData.length === 0 ? (
                <p className="text-sm text-muted-foreground">No employee load.</p>
              ) : (
                <>
                  <ChartContainer config={loadChartConfig} className="aspect-auto h-[200px] w-full">
                    <BarChart
                      accessibilityLayer
                      data={employeeLoadData}
                      layout="vertical"
                      margin={{ left: 0, right: 36, top: 0, bottom: 0 }}
                    >
                      <CartesianGrid horizontal={false} />
                      <YAxis
                        dataKey="name"
                        type="category"
                        tickLine={false}
                        axisLine={false}
                        width={118}
                        tickMargin={8}
                        tick={{ fontSize: 11 }}
                      />
                      <XAxis type="number" hide />
                      <ChartTooltip
                        cursor={false}
                        content={
                          <ChartTooltipContent
                            indicator="line"
                            formatter={(value, name, item) => {
                              const row = item?.payload as {
                                openCount?: number
                                capacityHours?: number
                                utilizationPercent?: number
                              }
                              if (name === 'estimatedHours') {
                                return (
                                  <span>
                                    {value}h est · {row?.openCount ?? 0} open ·{' '}
                                    {row?.utilizationPercent ?? 0}% util
                                  </span>
                                )
                              }
                              return String(value)
                            }}
                          />
                        }
                      />
                      <Bar
                        dataKey="estimatedHours"
                        fill="var(--color-estimatedHours)"
                        radius={5}
                        layout="vertical"
                      >
                        <LabelList
                          dataKey="estimatedHours"
                          position="right"
                          offset={8}
                          className="fill-foreground"
                          fontSize={12}
                          formatter={(v: number) => `${v}h`}
                        />
                      </Bar>
                    </BarChart>
                  </ChartContainer>
                  <ul className="mt-2 grid gap-1 text-xs text-muted-foreground">
                    {employeeLoadData.map((e) => (
                      <li key={e.name}>
                        {e.name}: {e.openCount} open · {e.utilizationPercent}% util ({e.estimatedHours}/
                        {e.capacityHours}h)
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </div>
        </SectionCard>
      </div>
    </div>
  )
}
