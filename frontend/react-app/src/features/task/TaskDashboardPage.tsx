import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import type { Warehouse } from '../../core/api/page.types'
import { Button, ErrorState, Field, LoadingState, PageHeader, Select } from '../../shared/ui'
import { warehousesApi } from '../warehouse/warehouse.api'
import {
  warehouseTasksApi,
  type ProductivityDashboard,
  type WorkloadDashboard,
} from './task.api'
import { BackNav } from '@/shared/components/BackNav'
import { SectionCard } from '@/shared/components/SectionCard'

export function TaskDashboardPage() {
  const auth = useAuth()
  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [warehouseId, setWarehouseId] = useState('')
  const [workload, setWorkload] = useState<WorkloadDashboard | null>(null)
  const [productivity, setProductivity] = useState<ProductivityDashboard | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadWarehouses = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const wh = await warehousesApi.list({ size: 100 })
      const active = wh.content.filter((w) => w.status === 'ACTIVE')
      setWarehouses(active)
      if (active[0] && !warehouseId) setWarehouseId(active[0].id)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load warehouses'))
    } finally {
      setLoading(false)
    }
  }, [auth, warehouseId])

  useEffect(() => {
    void loadWarehouses()
  }, [loadWarehouses])

  const loadDash = useCallback(async () => {
    if (!warehouseId) return
    setError(null)
    try {
      const [w, p] = await Promise.all([
        warehouseTasksApi.workload(warehouseId),
        warehouseTasksApi.productivity(warehouseId),
      ])
      setWorkload(w)
      setProductivity(p)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load dashboard'))
    }
  }, [auth, warehouseId])

  useEffect(() => {
    void loadDash()
  }, [loadDash])

  if (loading && !workload) return <LoadingState />
  if (error && !workload) {
    return (
      <ErrorState title="Dashboard unavailable" message={error}>
        <Button variant="secondary" type="button" onClick={() => void loadWarehouses()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  return (
    <div className="grid gap-6">
      <BackNav to="/warehouse-tasks" label="Tasks" />
      <PageHeader
        title="Task workload & productivity"
        subtitle="Open load by employee and completion indicators."
      >
        <Link to="/warehouse-tasks">
          <Button type="button" variant="secondary">
            All tasks
          </Button>
        </Link>
      </PageHeader>

      <Field label="Warehouse" htmlFor="dash-wh">
        <Select
          id="dash-wh"
          value={warehouseId}
          onChange={(e) => setWarehouseId(e.target.value)}
          options={warehouses.map((w) => ({ value: w.id, label: w.name }))}
        />
      </Field>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      {workload ? (
        <SectionCard title="Workload">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <Kpi label="Open" value={workload.openCount} />
            <Kpi label="Assigned" value={workload.assignedCount} />
            <Kpi label="In progress" value={workload.inProgressCount} />
            <Kpi label="Overdue" value={workload.overdueCount} />
            <Kpi label="Due in 24h" value={workload.dueSoonCount} />
          </div>
          <h3 className="mt-4 text-sm font-medium">Employee load</h3>
          <ul className="mt-2 grid gap-2">
            {workload.employeeLoads.length === 0 ? (
              <li className="text-sm text-muted-foreground">No assigned open work.</li>
            ) : (
              workload.employeeLoads.map((row) => (
                <li key={row.employeeId} className="text-sm">
                  {row.employeeId.slice(0, 8)}… — {row.openTaskCount} open
                </li>
              ))
            )}
          </ul>
        </SectionCard>
      ) : null}

      {productivity ? (
        <SectionCard title="Productivity">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Kpi label="Completed today" value={productivity.completedToday} />
            <Kpi label="Completed (range)" value={productivity.completedInRange} />
            <Kpi
              label="Avg minutes"
              value={
                productivity.avgCompletionMinutes == null
                  ? '—'
                  : Math.round(productivity.avgCompletionMinutes * 10) / 10
              }
            />
            <Kpi
              label="Completion rate"
              value={`${Math.round(productivity.completionRate * 100)}%`}
            />
            <Kpi
              label="Late completion ratio"
              value={`${Math.round(productivity.overdueCompletionRatio * 100)}%`}
            />
          </div>
          <h3 className="mt-4 text-sm font-medium">Completed by type</h3>
          <ul className="mt-2 grid gap-2">
            {productivity.completedByType.length === 0 ? (
              <li className="text-sm text-muted-foreground">No completions in range.</li>
            ) : (
              productivity.completedByType.map((row) => (
                <li key={row.taskType} className="text-sm">
                  {row.taskType} — {row.completedCount}
                </li>
              ))
            )}
          </ul>
        </SectionCard>
      ) : null}
    </div>
  )
}

function Kpi({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-md border border-border px-3 py-2">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-xl font-semibold tabular-nums">{value}</div>
    </div>
  )
}
