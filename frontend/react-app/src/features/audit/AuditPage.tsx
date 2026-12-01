import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import { useAuth } from '../../core/auth/AuthContext'
import type { AuditEventType, AuditLog } from '../../core/api/page.types'
import {
  Button,
  ErrorState,
  LoadingState,
  PageHeader,
  Pagination,
} from '../../shared/ui'
import { auditApi } from './audit.api'
import { SectionCard } from '@/shared/components/SectionCard'
import { FilterSelect, FilterToolbar } from '@/shared/components/FilterToolbar'
import { DataTable } from '@/shared/components/DataTable'
import { TableActions, TableViewAction } from '@/shared/components/TableRowActions'
import { Badge } from '@/components/ui/badge'
import { useAutoReload } from '@/shared/hooks/useAutoReload'

function formatDate(value: string): string {
  try {
    return new Date(value).toLocaleString()
  } catch {
    return value
  }
}

function outcomeVariant(outcome: string): 'success' | 'destructive' | 'warning' {
  const upper = (outcome || '').toUpperCase()
  if (upper === 'SUCCESS' || upper === 'OK') return 'success'
  if (upper === 'FAILURE' || upper === 'DENIED' || upper === 'ERROR') return 'destructive'
  return 'warning'
}

export function AuditPage() {
  const auth = useAuth()
  const [eventTypes, setEventTypes] = useState<AuditEventType[]>([])
  const [eventType, setEventType] = useState('')
  const [actor, setActor] = useState('')
  const [debouncedActor, setDebouncedActor] = useState('')
  const [rows, setRows] = useState<AuditLog[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(20)
  const [totalPages, setTotalPages] = useState(1)
  const [totalElements, setTotalElements] = useState(0)
  const isFiltered = Boolean(eventType || debouncedActor.trim())

  useEffect(() => {
    void auditApi
      .eventTypes()
      .then(setEventTypes)
      .catch(() => setEventTypes([]))
  }, [])

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setDebouncedActor(actor)
      setPage(0)
    }, 300)
    return () => window.clearTimeout(handle)
  }, [actor])

  useEffect(() => {
    setPage(0)
  }, [eventType, pageSize])

  const reload = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await auditApi.search({
        eventType: eventType || undefined,
        actor: debouncedActor.trim() || undefined,
        page,
        size: pageSize,
      })
      setRows(result.content)
      setTotalPages(Math.max(result.totalPages, 1))
      setTotalElements(result.totalElements)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load activity'))
    } finally {
      setLoading(false)
    }
  }, [auth, debouncedActor, eventType, page, pageSize])

  useEffect(() => {
    void reload()
  }, [reload])

  useAutoReload(
    useCallback(() => {
      void reload()
    }, [reload]),
  )

  const eventOptions = useMemo(
    () => [
      { value: '', label: 'All activities' },
      ...eventTypes.map((t) => ({ value: t.code, label: `${t.title} (${t.category})` })),
    ],
    [eventTypes],
  )

  const columns = useMemo<ColumnDef<AuditLog, unknown>[]>(
    () => [
      {
        accessorKey: 'createdAt',
        header: 'When',
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-muted-foreground">
            {formatDate(row.original.createdAt)}
          </span>
        ),
      },
      {
        id: 'what',
        header: 'What happened',
        cell: ({ row }) => (
          <div>
            <div className="font-medium">{row.original.actionTitle || row.original.eventType}</div>
            <div className="text-xs text-muted-foreground">{row.original.category}</div>
          </div>
        ),
      },
      {
        accessorKey: 'outcome',
        header: 'Result',
        cell: ({ row }) => (
          <Badge variant={outcomeVariant(row.original.outcome)}>
            {row.original.outcomeLabel || row.original.outcome}
          </Badge>
        ),
      },
      {
        id: 'who',
        header: 'Who',
        cell: ({ row }) =>
          row.original.actorDisplayName || row.original.actorEmail || '—',
      },
      {
        id: 'target',
        header: 'Affected user',
        cell: ({ row }) =>
          row.original.targetDisplayName || row.original.targetEmail || '—',
      },
      {
        id: 'where',
        header: 'Where',
        cell: ({ row }) => (
          <span className="text-muted-foreground">
            {row.original.locationSummary || row.original.country || '—'}
          </span>
        ),
      },
      {
        id: 'actions',
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => (
          <TableActions>
            <TableViewAction to={`/audit/${row.original.id}`} label="View details" />
          </TableActions>
        ),
      },
    ],
    [],
  )

  return (
    <div className="grid w-full gap-6">
      <PageHeader
        title="Activity log"
        subtitle="Recent sign-ins, account changes, and security actions."
      />

      <SectionCard
        title="What happened"
        description="Filter by activity or person. Open an event to see who did what, and from where."
      >
        <FilterToolbar
          search={actor}
          onSearchChange={setActor}
          searchPlaceholder="Filter by person…"
          isFiltered={isFiltered}
          onReset={() => {
            setActor('')
            setEventType('')
          }}
        >
          <FilterSelect
            value={eventType}
            onValueChange={setEventType}
            options={eventOptions}
            placeholder="Activity"
            aria-label="Activity"
            className="sm:w-[220px]"
          />
        </FilterToolbar>

        {loading ? (
          <LoadingState />
        ) : error ? (
          <ErrorState title="Could not load activity" message={error}>
            <Button variant="secondary" type="button" onClick={() => void reload()}>
              Retry
            </Button>
          </ErrorState>
        ) : (
          <>
            <DataTable
              columns={columns}
              data={rows}
              emptyTitle="No matching activity"
              emptyMessage="Try a different activity type or person."
            />
            {totalElements > 0 ? (
              <Pagination
                page={page + 1}
                totalPages={totalPages}
                totalItems={totalElements}
                pageSize={pageSize}
                pageSizeOptions={[10, 20, 25, 50]}
                onPageChange={(oneBased) => setPage(oneBased - 1)}
                onPageSizeChange={(size) => {
                  setPageSize(size)
                  setPage(0)
                }}
              />
            ) : null}
          </>
        )}
      </SectionCard>
    </div>
  )
}
