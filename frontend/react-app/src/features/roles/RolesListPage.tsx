import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { ColumnDef } from '@tanstack/react-table'
import { useAuth } from '../../core/auth/AuthContext'
import { usePermissions } from '../../core/permissions/PermissionContext'
import type { Role } from '../../core/api/page.types'
import {
  Button,
  ErrorState,
  LoadingState,
  PageHeader,
  Pagination,
} from '../../shared/ui'
import { rolesApi } from './roles.api'
import { SectionCard } from '@/shared/components/SectionCard'
import { FilterSelect, FilterToolbar } from '@/shared/components/FilterToolbar'
import { DataTable } from '@/shared/components/DataTable'
import { TableActions, TableEditAction, TableViewAction } from '@/shared/components/TableRowActions'
import { Badge } from '@/components/ui/badge'
import { useAutoReload } from '@/shared/hooks/useAutoReload'

const TYPE_OPTIONS = [
  { value: '', label: 'Any type' },
  { value: 'custom', label: 'Custom' },
  { value: 'system', label: 'System' },
]

export function RolesListPage() {
  const auth = useAuth()
  const perms = usePermissions()

  const [roles, setRoles] = useState<Role[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')
  const [typeFilter, setTypeFilter] = useState('')
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(20)
  const isFiltered = Boolean(debouncedQ.trim() || typeFilter)

  useEffect(() => {
    const handle = window.setTimeout(() => setDebouncedQ(q), 250)
    return () => window.clearTimeout(handle)
  }, [q])

  useEffect(() => {
    setPage(0)
  }, [debouncedQ, typeFilter, pageSize])

  const reload = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setRoles(await rolesApi.list())
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load roles'))
    } finally {
      setLoading(false)
    }
  }, [auth])

  useEffect(() => {
    void reload()
  }, [reload])

  useAutoReload(
    useCallback(() => {
      void reload()
    }, [reload]),
  )

  const filtered = useMemo(() => {
    const needle = debouncedQ.trim().toLowerCase()
    return roles.filter((r) => {
      if (typeFilter === 'system' && !r.systemRole) return false
      if (typeFilter === 'custom' && r.systemRole) return false
      if (!needle) return true
      return (
        r.code.toLowerCase().includes(needle) ||
        r.name.toLowerCase().includes(needle) ||
        (r.description || '').toLowerCase().includes(needle)
      )
    })
  }, [roles, debouncedQ, typeFilter])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize) || 1)
  const pageRows = useMemo(() => {
    const start = page * pageSize
    return filtered.slice(start, start + pageSize)
  }, [filtered, page, pageSize])

  const columns = useMemo<ColumnDef<Role, unknown>[]>(
    () => [
      {
        accessorKey: 'code',
        header: 'Code',
        cell: ({ row }) => (
          <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{row.original.code}</code>
        ),
      },
      {
        accessorKey: 'name',
        header: 'Name',
        cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
      },
      {
        id: 'type',
        header: 'Type',
        cell: ({ row }) => (
          <Badge variant={row.original.systemRole ? 'warning' : 'secondary'}>
            {row.original.systemRole ? 'System' : 'Custom'}
          </Badge>
        ),
      },
      {
        accessorKey: 'permissionCodes',
        header: 'Permissions',
        cell: ({ row }) => (
          <span className="text-muted-foreground">{row.original.permissionCodes.length}</span>
        ),
      },
      {
        accessorKey: 'assignedUserCount',
        header: 'Users',
        cell: ({ row }) => (
          <span className="text-muted-foreground">{row.original.assignedUserCount}</span>
        ),
      },
      {
        id: 'actions',
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => (
          <TableActions>
            <TableViewAction
              to={`/roles/${encodeURIComponent(row.original.code)}`}
              label={`View ${row.original.code}`}
            />
            {perms.has('ROLE_UPDATE') || perms.has('ROLE_ASSIGN_PERMISSION') ? (
              <TableEditAction
                to={`/roles/${encodeURIComponent(row.original.code)}/edit`}
                label={`Edit ${row.original.code}`}
              />
            ) : null}
          </TableActions>
        ),
      },
    ],
    [perms],
  )

  return (
    <div className="grid gap-6">
      <PageHeader title="Roles" subtitle="Organize access by role for your teams.">
        {perms.has('ROLE_CREATE') ? (
          <Link to="/roles/new">
            <Button type="button">Create role</Button>
          </Link>
        ) : null}
      </PageHeader>

      <SectionCard
        title="Role catalog"
        description="Search the catalog. View details or open the edit form from Actions."
      >
        <FilterToolbar
          search={q}
          onSearchChange={setQ}
          searchPlaceholder="Filter roles…"
          isFiltered={isFiltered}
          onReset={() => {
            setQ('')
            setTypeFilter('')
          }}
        >
          <FilterSelect
            value={typeFilter}
            onValueChange={setTypeFilter}
            options={TYPE_OPTIONS}
            placeholder="Type"
            aria-label="Role type"
          />
        </FilterToolbar>

        {loading ? (
          <LoadingState />
        ) : error ? (
          <ErrorState title="Failed to load roles" message={error}>
            <Button variant="secondary" type="button" onClick={() => void reload()}>
              Retry
            </Button>
          </ErrorState>
        ) : (
          <>
            <DataTable
              columns={columns}
              data={pageRows}
              emptyTitle="No roles found"
              emptyMessage="Try a different search or create a role."
            />
            {filtered.length > 0 ? (
              <Pagination
                page={page + 1}
                totalPages={totalPages}
                totalItems={filtered.length}
                pageSize={pageSize}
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
