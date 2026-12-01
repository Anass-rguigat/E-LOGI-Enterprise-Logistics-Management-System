import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import type { Warehouse } from '../../core/api/page.types'
import { Button, ErrorState, Field, Input, LoadingState, PageHeader, Select } from '../../shared/ui'
import { warehousesApi } from '../warehouse/warehouse.api'
import { SectionCard } from '@/shared/components/SectionCard'
import { StatusBadge } from '@/shared/components/StatusBadge'
import {
  logisticsRequestsApi,
  type LogisticsHistoryEvent,
} from './logistics.api'

const EVENT_OPTIONS = [
  { value: '', label: 'All event types' },
  { value: 'CREATED', label: 'Created' },
  { value: 'VALIDATED', label: 'Validated' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'TASKS_SPAWNED', label: 'Tasks spawned' },
  { value: 'ASSIGNED', label: 'Assigned' },
  { value: 'IN_PROGRESS', label: 'In progress' },
  { value: 'AWAITING_VALIDATION', label: 'Awaiting validation' },
  { value: 'EXECUTION_VALIDATED', label: 'Execution validated' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Cancelled' },
  { value: 'STOCK_POSTED', label: 'Stock posted' },
  { value: 'INCIDENT_REPORTED', label: 'Incident reported' },
  { value: 'DELAY_NOTIFIED', label: 'Delay notified' },
]

export function LogisticsHistoryPage() {
  const auth = useAuth()
  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [warehouseId, setWarehouseId] = useState('')
  const [eventType, setEventType] = useState('')
  const [q, setQ] = useState('')
  const [rows, setRows] = useState<LogisticsHistoryEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [wh, history] = await Promise.all([
        warehousesApi.list({ size: 100 }),
        logisticsRequestsApi.history({
          warehouseId: warehouseId || undefined,
          eventType: eventType || undefined,
          q: q.trim() || undefined,
          limit: 200,
        }),
      ])
      setWarehouses(wh.content.filter((w) => w.status === 'ACTIVE'))
      setRows(history)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load history'))
    } finally {
      setLoading(false)
    }
  }, [auth, warehouseId, eventType, q])

  useEffect(() => {
    void load()
  }, [load])

  async function exportCsv() {
    try {
      const blob = await logisticsRequestsApi.historyExport({
        warehouseId: warehouseId || undefined,
        eventType: eventType || undefined,
        q: q.trim() || undefined,
      })
      const href = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = href
      a.download = 'logistics-history.csv'
      a.click()
      URL.revokeObjectURL(href)
    } catch (err) {
      setError(auth.problemMessage(err, 'Export failed'))
    }
  }

  if (loading && rows.length === 0) return <LoadingState />
  if (error && rows.length === 0) {
    return (
      <ErrorState title="History unavailable" message={error}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Logistics history"
        subtitle="Cross-request timeline of validations, assignments, stock posts and incidents."
      >
        <Button type="button" variant="secondary" onClick={() => void exportCsv()}>
          Export CSV
        </Button>
      </PageHeader>

      <SectionCard title="Filters" description="Narrow by warehouse, event type, or search text.">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <Field label="Warehouse" htmlFor="hist-wh" className="min-w-0 flex-1">
            <Select
              id="hist-wh"
              value={warehouseId}
              onChange={(e) => setWarehouseId(e.target.value)}
              options={[
                { value: '', label: 'All warehouses' },
                ...warehouses.map((w) => ({ value: w.id, label: `${w.code} — ${w.name}` })),
              ]}
            />
          </Field>
          <Field label="Event type" htmlFor="hist-ev" className="min-w-0 flex-1">
            <Select
              id="hist-ev"
              value={eventType}
              onChange={(e) => setEventType(e.target.value)}
              options={EVENT_OPTIONS}
            />
          </Field>
          <Field label="Search" htmlFor="hist-q" className="min-w-0 flex-1">
            <Input
              id="hist-q"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Number, title, message…"
            />
          </Field>
          <Button type="button" onClick={() => void load()} loading={loading} className="shrink-0">
            Apply
          </Button>
        </div>
      </SectionCard>

      <SectionCard title="Events" description={`${rows.length} row(s)`}>
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">No events match these filters.</p>
        ) : (
          <ul className="grid gap-2">
            {rows.map((row) => (
              <li
                key={row.eventId}
                className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-border px-3 py-2.5 text-sm"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/logistics/requests/${row.requestId}`}
                      className="font-medium underline-offset-2 hover:underline"
                    >
                      {row.requestNumber}
                    </Link>
                    <StatusBadge status={row.requestStatus} />
                    <span className="rounded border border-border px-1.5 py-0.5 text-xs">
                      {row.eventType}
                    </span>
                  </div>
                  <p className="mt-0.5 text-muted-foreground">{row.requestTitle}</p>
                  <p className="mt-1">{row.message}</p>
                </div>
                <time className="shrink-0 text-xs text-muted-foreground">
                  {new Date(row.createdAt).toLocaleString()}
                </time>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  )
}
