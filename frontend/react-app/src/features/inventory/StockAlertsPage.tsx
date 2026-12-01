import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import { useAuth } from '../../core/auth/AuthContext'
import type { StockAlert } from '../../core/api/page.types'
import { Button, ErrorState, LoadingState, PageHeader, useToast } from '../../shared/ui'
import { inventoryApi } from './inventory.api'
import { DataTable } from '@/shared/components/DataTable'
import { BackNav } from '@/shared/components/BackNav'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { TableActions } from '@/shared/components/TableRowActions'

export function StockAlertsPage() {
  const auth = useAuth()
  const toast = useToast()
  const [rows, setRows] = useState<StockAlert[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setRows(await inventoryApi.alerts({ acknowledged: false }))
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load alerts'))
    } finally {
      setLoading(false)
    }
  }, [auth])

  useEffect(() => {
    void load()
  }, [load])

  async function acknowledge(id: string) {
    setBusyId(id)
    try {
      await inventoryApi.acknowledgeAlert(id)
      toast.success('Alert acknowledged')
      await load()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Acknowledge failed'))
    } finally {
      setBusyId(null)
    }
  }

  const columns = useMemo<ColumnDef<StockAlert>[]>(
    () => [
      {
        accessorKey: 'alertType',
        header: 'Type',
        cell: ({ row }) => <StatusBadge status={row.original.alertType} />,
      },
      {
        accessorKey: 'severity',
        header: 'Severity',
        cell: ({ row }) => <StatusBadge status={row.original.severity} />,
      },
      { accessorKey: 'message', header: 'Message' },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => (
          <TableActions>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              loading={busyId === row.original.id}
              onClick={() => void acknowledge(row.original.id)}
            >
              Acknowledge
            </Button>
          </TableActions>
        ),
      },
    ],
    [busyId],
  )

  if (loading) return <LoadingState />
  if (error) {
    return (
      <ErrorState title="Alerts unavailable" message={error}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  return (
    <div className="grid gap-6">
      <BackNav to="/inventory" label="Inventory" />
      <PageHeader title="Stock alerts" subtitle="Min/max breaches and lots nearing expiry." />
      <DataTable
        columns={columns}
        data={rows}
        emptyTitle="No open alerts"
        emptyMessage="Alerts appear when stock crosses min/max or lots expire soon."
      />
    </div>
  )
}
