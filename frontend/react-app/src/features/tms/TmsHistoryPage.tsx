import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { ColumnDef } from '@tanstack/react-table'
import { useAuth } from '../../core/auth/AuthContext'
import { Button, ErrorState, Field, Input, LoadingState, PageHeader } from '../../shared/ui'
import { organisationApi } from '../warehouse/warehouse.api'
import { DataTable } from '@/shared/components/DataTable'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { tmsHistoryApi, type TmsHistoryEvent } from './tms.api'

export function TmsHistoryPage() {
  const auth = useAuth()
  const [rows, setRows] = useState<TmsHistoryEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [eventType, setEventType] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const org = await organisationApi.get()
      setRows(
        await tmsHistoryApi.list({
          organisationId: org.id,
          q: q.trim() || undefined,
          eventType: eventType || undefined,
          limit: 200,
        }),
      )
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load history'))
    } finally {
      setLoading(false)
    }
  }, [auth, q, eventType])

  useEffect(() => {
    void load()
  }, [load])

  const columns = useMemo<ColumnDef<TmsHistoryEvent, unknown>[]>(
    () => [
      {
        accessorKey: 'createdAt',
        header: 'When',
        cell: ({ row }) => new Date(row.original.createdAt).toLocaleString(),
      },
      {
        id: 'trip',
        header: 'Trip',
        cell: ({ row }) => (
          <Link
            className="font-mono text-sm underline-offset-2 hover:underline"
            to={`/tms/trips/${row.original.tripId}`}
          >
            {row.original.tripNumber}
          </Link>
        ),
      },
      {
        accessorKey: 'tripStatus',
        header: 'Trip status',
        cell: ({ row }) => <StatusBadge status={row.original.tripStatus} />,
      },
      { accessorKey: 'eventType', header: 'Event' },
      { accessorKey: 'message', header: 'Message' },
    ],
    [],
  )

  return (
    <section className="space-y-4">
      <PageHeader title="Transport history" />
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Search">
          <Input value={q} onChange={(e) => setQ(e.target.value)} />
        </Field>
        <Field label="Event type">
          <Input value={eventType} onChange={(e) => setEventType(e.target.value)} placeholder="e.g. DISPATCHED" />
        </Field>
        <Button onClick={() => void load()}>Apply</Button>
      </div>
      {loading ? (
        <LoadingState label="Loading…" />
      ) : error ? (
        <ErrorState message={error}>
          <Button variant="secondary" type="button" onClick={() => void load()}>
            Retry
          </Button>
        </ErrorState>
      ) : (
        <DataTable columns={columns} data={rows} emptyMessage="No events" />
      )}
    </section>
  )
}