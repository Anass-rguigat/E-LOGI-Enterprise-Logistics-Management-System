import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { ColumnDef } from '@tanstack/react-table'
import { useAuth } from '../../core/auth/AuthContext'
import { Button, ErrorState, LoadingState, PageHeader } from '../../shared/ui'
import { Can } from '../../core/permissions/Can'
import { warehouseTasksApi, type WarehouseTask } from './task.api'
import { TaskPermissions } from './task.permissions'
import { DataTable } from '@/shared/components/DataTable'
import { FilterToolbar } from '@/shared/components/FilterToolbar'
import { StatusBadge } from '@/shared/components/StatusBadge'

export function TasksListPage() {
  const auth = useAuth()
  const [rows, setRows] = useState<WarehouseTask[]>([])
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [priority, setPriority] = useState('')
  const [taskType, setTaskType] = useState('')
  const [overdueOnly, setOverdueOnly] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setRows(
        await warehouseTasksApi.list({
          q: q || undefined,
          status: status || undefined,
          priority: priority || undefined,
          taskType: taskType || undefined,
          overdueOnly: overdueOnly || undefined,
        }),
      )
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load tasks'))
    } finally {
      setLoading(false)
    }
  }, [auth, overdueOnly, priority, q, status, taskType])

  useEffect(() => {
    void load()
  }, [load])

  const columns = useMemo<ColumnDef<WarehouseTask>[]>(
    () => [
      {
        accessorKey: 'number',
        header: 'Number',
        cell: ({ row }) => (
          <Link className="underline" to={`/warehouse-tasks/${row.original.id}`}>
            {row.original.number}
          </Link>
        ),
      },
      { accessorKey: 'title', header: 'Title' },
      { accessorKey: 'taskType', header: 'Type' },
      { accessorKey: 'priority', header: 'Priority' },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        accessorKey: 'dueAt',
        header: 'Due',
        cell: ({ row }) =>
          row.original.dueAt ? new Date(row.original.dueAt).toLocaleString() : '—',
      },
    ],
    [],
  )

  if (loading) return <LoadingState />
  if (error) {
    return (
      <ErrorState title="Tasks unavailable" message={error}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  return (
    <div className="grid gap-6">
      <PageHeader title="Warehouse tasks" subtitle="Labor tasks with assignment, deadlines and confirmation.">
        <Can permission={TaskPermissions.DASHBOARD}>
          <Link to="/warehouse-tasks/dashboard">
            <Button type="button" variant="secondary">
              Dashboard
            </Button>
          </Link>
        </Can>
        <Can permission={TaskPermissions.CREATE}>
          <Link to="/warehouse-tasks/new">
            <Button type="button">New task</Button>
          </Link>
        </Can>
      </PageHeader>

      <FilterToolbar
        search={q}
        onSearchChange={setQ}
        searchPlaceholder="Search number / title / ref…"
        isFiltered={Boolean(q.trim() || status || priority || taskType || overdueOnly)}
        onReset={() => {
          setQ('')
          setStatus('')
          setPriority('')
          setTaskType('')
          setOverdueOnly(false)
        }}
      >
        <select
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          aria-label="Status"
        >
          <option value="">All statuses</option>
          {['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'DONE', 'CANCELLED'].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          value={priority}
          onChange={(e) => setPriority(e.target.value)}
          aria-label="Priority"
        >
          <option value="">All priorities</option>
          {['LOW', 'NORMAL', 'HIGH', 'URGENT'].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          className="h-9 rounded-md border border-input bg-background px-3 text-sm"
          value={taskType}
          onChange={(e) => setTaskType(e.target.value)}
          aria-label="Type"
        >
          <option value="">All types</option>
          {['PUTAWAY', 'PICK', 'PACK', 'REPLENISH', 'RELOCATE', 'COUNT', 'TRANSFER_PREP', 'TRANSFER_IN', 'GENERAL'].map(
            (s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ),
          )}
        </select>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={overdueOnly}
            onChange={(e) => setOverdueOnly(e.target.checked)}
          />
          Overdue only
        </label>
      </FilterToolbar>

      <DataTable
        columns={columns}
        data={rows}
        emptyTitle="No tasks"
        emptyMessage="Create a warehouse task to assign work."
      />
    </div>
  )
}
