import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { ColumnDef } from '@tanstack/react-table'
import { useAuth } from '../../core/auth/AuthContext'
import type { Organisation, Warehouse } from '../../core/api/page.types'
import {
  Button,
  ErrorState,
  Field,
  Input,
  LoadingState,
  PageHeader,
  Select,
  useToast,
} from '../../shared/ui'
import { Can } from '../../core/permissions/Can'
import { organisationApi, warehousesApi } from '../warehouse/warehouse.api'
import { DataTable } from '@/shared/components/DataTable'
import { SectionCard } from '@/shared/components/SectionCard'
import { logisticsTeamsApi, type LogisticsTeam } from './logistics.api'
import { LogisticsPermissions } from './logistics.permissions'

export function TeamsListPage() {
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [rows, setRows] = useState<LogisticsTeam[]>([])
  const [org, setOrg] = useState<Organisation | null>(null)
  const [warehouses, setWarehouses] = useState<Warehouse[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [name, setName] = useState('')
  const [warehouseId, setWarehouseId] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [teams, organisation, wh] = await Promise.all([
        logisticsTeamsApi.list(),
        organisationApi.get().catch(() => null),
        warehousesApi.list({ size: 100 }),
      ])
      setRows(teams)
      setOrg(organisation)
      const active = wh.content.filter((w) => w.status === 'ACTIVE')
      setWarehouses(active)
      if (!warehouseId && active[0]) setWarehouseId(active[0].id)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load teams'))
    } finally {
      setLoading(false)
    }
  }, [auth, warehouseId])

  useEffect(() => {
    void load()
  }, [load])

  async function createTeam(event: FormEvent) {
    event.preventDefault()
    if (!org?.id || !name.trim()) {
      toast.danger('Name is required')
      return
    }
    setSaving(true)
    try {
      const created = await logisticsTeamsApi.create({
        organisationId: org.id,
        warehouseId: warehouseId || undefined,
        name: name.trim(),
      })
      toast.success(`Team created (${created.code})`)
      setName('')
      void navigate(`/logistics/teams/${created.id}`)
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Create failed'))
    } finally {
      setSaving(false)
    }
  }

  const columns = useMemo<ColumnDef<LogisticsTeam, unknown>[]>(
    () => [
      {
        accessorKey: 'code',
        header: 'Code',
        cell: ({ row }) => (
          <Link
            className="font-mono text-sm font-medium underline-offset-2 hover:underline"
            to={`/logistics/teams/${row.original.id}`}
          >
            {row.original.code}
          </Link>
        ),
      },
      {
        accessorKey: 'name',
        header: 'Name',
        cell: ({ row }) => (
          <Link
            className="font-medium underline-offset-2 hover:underline"
            to={`/logistics/teams/${row.original.id}`}
          >
            {row.original.name}
          </Link>
        ),
      },
      {
        accessorKey: 'active',
        header: 'Active',
        cell: ({ row }) => (row.original.active ? 'Yes' : 'No'),
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => (
          <Link to={`/logistics/teams/${row.original.id}`}>
            <Button type="button" variant="secondary">
              Open · add members
            </Button>
          </Link>
        ),
      },
    ],
    [],
  )

  if (loading && !rows.length) return <LoadingState />
  if (error && !rows.length) {
    return (
      <ErrorState title="Teams unavailable" message={error}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Logistics teams"
        subtitle="Create a team, then open it to add warehouse employees as members."
      />
      <Can permission={LogisticsPermissions.TEAM_MANAGE}>
        <SectionCard title="New team">
          <form onSubmit={createTeam} className="grid gap-3 sm:grid-cols-3">
            <Field label="Name" htmlFor="tm-name" required>
              <Input id="tm-name" value={name} onChange={(e) => setName(e.target.value)} required />
            </Field>
            <Field label="Home warehouse" htmlFor="tm-wh">
              <Select
                id="tm-wh"
                value={warehouseId}
                onChange={(e) => setWarehouseId(e.target.value)}
                options={[
                  { value: '', label: 'Any / none' },
                  ...warehouses.map((w) => ({ value: w.id, label: w.name })),
                ]}
              />
            </Field>
            <div className="flex items-end">
              <Button type="submit" loading={saving}>
                Create team
              </Button>
            </div>
          </form>
        </SectionCard>
      </Can>
      <SectionCard title="All teams" description="Click a team or Open · add members to manage people.">
        <DataTable columns={columns} data={rows} />
      </SectionCard>
    </div>
  )
}
