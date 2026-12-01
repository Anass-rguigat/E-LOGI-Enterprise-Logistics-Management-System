import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { ColumnDef } from '@tanstack/react-table'
import { useAuth } from '../../core/auth/AuthContext'
import { usePermissions } from '../../core/permissions/PermissionContext'
import type { AdminUser } from '../../core/api/page.types'
import {
  Button,
  ErrorState,
  LoadingState,
  PageHeader,
  Pagination,
} from '../../shared/ui'
import { usersApi } from './users.api'
import { SectionCard } from '@/shared/components/SectionCard'
import { FilterSelect, FilterToolbar } from '@/shared/components/FilterToolbar'
import { DataTable } from '@/shared/components/DataTable'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { TableActions, TableEditAction, TableViewAction } from '@/shared/components/TableRowActions'
import { useAutoReload } from '@/shared/hooks/useAutoReload'

const STATUS_OPTIONS = [
  { value: '', label: 'Any status' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'PENDING_ACTIVATION', label: 'Pending activation' },
  { value: 'SUSPENDED', label: 'Suspended' },
  { value: 'DISABLED', label: 'Disabled' },
]

function loginLabel(u: AdminUser): string {
  return u.status === 'ACTIVE' && u.emailVerified ? 'Enabled' : 'Disabled'
}

export function UsersListPage() {
  const auth = useAuth()
  const perms = usePermissions()

  const [q, setQ] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')
  const [status, setStatus] = useState('')
  const [users, setUsers] = useState<AdminUser[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(20)
  const [totalPages, setTotalPages] = useState(1)
  const [totalElements, setTotalElements] = useState(0)
  const isFiltered = Boolean(debouncedQ.trim() || status)

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setDebouncedQ(q)
      setPage(0)
    }, 300)
    return () => window.clearTimeout(handle)
  }, [q])

  useEffect(() => {
    setPage(0)
  }, [status, pageSize])

  const reload = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await usersApi.list({
        q: debouncedQ.trim() || undefined,
        status: status || undefined,
        page,
        size: pageSize,
      })
      setUsers(result.content)
      setTotalPages(Math.max(result.totalPages, 1))
      setTotalElements(result.totalElements)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load users'))
    } finally {
      setLoading(false)
    }
  }, [auth, debouncedQ, page, pageSize, status])

  useEffect(() => {
    void reload()
  }, [reload])

  useAutoReload(
    useCallback(() => {
      void reload()
    }, [reload]),
  )

  const columns = useMemo<ColumnDef<AdminUser, unknown>[]>(
    () => [
      {
        accessorKey: 'email',
        header: 'Email',
        cell: ({ row }) => (
          <span className="font-medium text-foreground">{row.original.email}</span>
        ),
      },
      {
        id: 'name',
        header: 'Name',
        cell: ({ row }) => `${row.original.firstName} ${row.original.lastName}`,
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => (
          <StatusBadge status={row.original.status.replace(/_/g, ' ')} />
        ),
      },
      {
        accessorKey: 'emailVerified',
        header: 'Verified',
        cell: ({ row }) => (
          <span className="text-muted-foreground">
            {row.original.emailVerified ? 'Yes' : 'No'}
          </span>
        ),
      },
      {
        id: 'login',
        header: 'Login',
        cell: ({ row }) => (
          <span className="text-muted-foreground">{loginLabel(row.original)}</span>
        ),
      },
      {
        accessorKey: 'roles',
        header: 'Roles',
        cell: ({ row }) => (
          <span className="text-muted-foreground">
            {row.original.roles.join(', ') || '—'}
          </span>
        ),
      },
      {
        id: 'actions',
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => (
          <TableActions>
            <TableViewAction to={`/users/${row.original.id}`} label={`View ${row.original.email}`} />
            {perms.has('USER_UPDATE') ? (
              <TableEditAction
                to={`/users/${row.original.id}/edit`}
                label={`Edit ${row.original.email}`}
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
      <PageHeader title="Users" subtitle="Invite people and manage their access.">
        {perms.has('USER_CREATE') ? (
          <Link to="/users/new">
            <Button type="button">Create user</Button>
          </Link>
        ) : null}
      </PageHeader>

      <SectionCard
        title="All users"
        description="Search and filter the directory. Open a row to view details."
      >
        <FilterToolbar
          search={q}
          onSearchChange={setQ}
          searchPlaceholder="Filter by email or name…"
          isFiltered={isFiltered}
          onReset={() => {
            setQ('')
            setStatus('')
          }}
        >
          <FilterSelect
            value={status}
            onValueChange={setStatus}
            options={STATUS_OPTIONS}
            placeholder="Status"
            aria-label="Status"
          />
        </FilterToolbar>

        {loading ? (
          <LoadingState />
        ) : error ? (
          <ErrorState title="Failed to load users" message={error}>
            <Button variant="secondary" type="button" onClick={() => void reload()}>
              Retry
            </Button>
          </ErrorState>
        ) : (
          <>
            <DataTable
              columns={columns}
              data={users}
              emptyTitle="No users found"
              emptyMessage="Try a different search or create a user."
            />
            {totalElements > 0 ? (
              <Pagination
                page={page + 1}
                totalPages={totalPages}
                totalItems={totalElements}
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
