import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { ColumnDef } from '@tanstack/react-table'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useAuth } from '../../core/auth/AuthContext'
import { Button, ErrorState, Field, Input, LoadingState, PageHeader, useToast } from '../../shared/ui'
import { Can } from '../../core/permissions/Can'
import { organisationApi } from '../warehouse/warehouse.api'
import { DataTable } from '@/shared/components/DataTable'
import { SectionCard } from '@/shared/components/SectionCard'
import { tmsGroupsApi, type TmsShipmentGroup } from './tms.api'
import { formatDateTime } from './tms.helpers'
import { TmsPermissions } from './tms.permissions'

export function TmsGroupsPage() {
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [rows, setRows] = useState<TmsShipmentGroup[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [q, setQ] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const org = await organisationApi.get()
      setRows(await tmsGroupsApi.list({ organisationId: org.id, q: q.trim() || undefined }))
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load groups'))
    } finally {
      setLoading(false)
    }
  }, [auth, q])

  useEffect(() => {
    void load()
  }, [load])

  async function remove(group: TmsShipmentGroup) {
    if (!window.confirm(`Delete group ${group.code}? Linked shipments will be ungrouped.`)) return
    try {
      await tmsGroupsApi.remove(group.id)
      toast.success(`${group.code} deleted`)
      void load()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Delete failed'))
    }
  }

  const columns = useMemo<ColumnDef<TmsShipmentGroup, unknown>[]>(
    () => [
      {
        accessorKey: 'code',
        header: 'Code',
        cell: ({ row }) => (
          <span className="font-mono text-xs font-semibold">{row.original.code}</span>
        ),
      },
      {
        accessorKey: 'name',
        header: 'Group',
        cell: ({ row }) => (
          <div>
            <p className="font-medium">{row.original.name}</p>
            {row.original.notes ? (
              <p className="text-xs text-muted-foreground line-clamp-1">{row.original.notes}</p>
            ) : null}
          </div>
        ),
      },
      {
        accessorKey: 'shipmentCount',
        header: 'Shipments',
        cell: ({ row }) => (
          <span className="tabular-nums text-sm">{row.original.shipmentCount ?? 0}</span>
        ),
      },
      {
        accessorKey: 'updatedAt',
        header: 'Updated',
        cell: ({ row }) => (
          <span className="text-xs tabular-nums text-muted-foreground">
            {formatDateTime(row.original.updatedAt) || '—'}
          </span>
        ),
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => {
          const g = row.original
          return (
            <div className="flex justify-end gap-0.5">
              <Can any={[TmsPermissions.CREATE]}>
                <Button
                  type="button"
                  variant="ghost"
                  className="size-8 p-0"
                  title="Edit"
                  onClick={(e) => {
                    e.stopPropagation()
                    void navigate(`/tms/groups/${g.id}/edit`)
                  }}
                >
                  <Pencil className="size-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="size-8 p-0"
                  title="Delete"
                  onClick={(e) => {
                    e.stopPropagation()
                    void remove(g)
                  }}
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </Can>
            </div>
          )
        },
      },
    ],
    [navigate],
  )

  return (
    <section className="space-y-4">
      <PageHeader
        title="Shipment groups"
        subtitle="Consolidate ready shipments for joint assignment to trips"
      >
        <Can any={[TmsPermissions.CREATE]}>
          <Link to="/tms/groups/new">
            <Button type="button" className="gap-1.5">
              <Plus className="size-3.5" />
              New group
            </Button>
          </Link>
        </Can>
      </PageHeader>

      <SectionCard title="Groups">
        <div className="mb-4 flex flex-wrap items-end gap-3">
          <Field label="Search" className="min-w-[14rem] flex-1">
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Code or name…" />
          </Field>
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
          <DataTable
            columns={columns}
            data={rows}
            emptyMessage="No shipment groups yet"
            onRowClick={(row) => void navigate(`/tms/groups/${row.id}/edit`)}
          />
        )}
      </SectionCard>
    </section>
  )
}
