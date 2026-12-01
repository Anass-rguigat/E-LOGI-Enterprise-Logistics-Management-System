import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { ColumnDef } from '@tanstack/react-table'
import { useAuth } from '../../core/auth/AuthContext'
import { usePermissions } from '../../core/permissions/PermissionContext'
import type { DocumentType } from '../../core/api/page.types'
import {
  Button,
  ErrorState,
  LoadingState,
  PageHeader,
  Pagination,
} from '../../shared/ui'
import { documentTypesApi } from './documentTypes.api'
import { SectionCard } from '@/shared/components/SectionCard'
import { FilterToolbar } from '@/shared/components/FilterToolbar'
import { DataTable } from '@/shared/components/DataTable'
import { TableActions, TableEditAction, TableViewAction } from '@/shared/components/TableRowActions'
import { useAutoReload } from '@/shared/hooks/useAutoReload'

export function DocumentTypesListPage() {
  const auth = useAuth()
  const perms = usePermissions()
  const [q, setQ] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')
  const [rows, setRows] = useState<DocumentType[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(20)
  const [totalPages, setTotalPages] = useState(1)
  const [totalElements, setTotalElements] = useState(0)
  const isFiltered = Boolean(debouncedQ.trim())

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setDebouncedQ(q)
      setPage(0)
    }, 300)
    return () => window.clearTimeout(handle)
  }, [q])

  useEffect(() => {
    setPage(0)
  }, [pageSize])

  const reload = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await documentTypesApi.list({
        q: debouncedQ.trim() || undefined,
        page,
        size: pageSize,
      })
      setRows(result.content)
      setTotalPages(Math.max(result.totalPages, 1))
      setTotalElements(result.totalElements)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load document types'))
    } finally {
      setLoading(false)
    }
  }, [auth, debouncedQ, page, pageSize])

  useEffect(() => {
    void reload()
  }, [reload])

  useAutoReload(
    useCallback(() => {
      void reload()
    }, [reload]),
  )

  const columns = useMemo<ColumnDef<DocumentType, unknown>[]>(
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
        accessorKey: 'description',
        header: 'Description',
        cell: ({ row }) => (
          <span className="text-muted-foreground">{row.original.description || '—'}</span>
        ),
      },
      {
        id: 'actions',
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => (
          <TableActions>
            <TableViewAction
              to={`/document-types/${row.original.id}`}
              label={`View ${row.original.code}`}
            />
            {perms.has('DOCUMENT_TYPE_UPDATE') ? (
              <TableEditAction
                to={`/document-types/${row.original.id}/edit`}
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
      <PageHeader
        title="Document types"
        subtitle="Define the kinds of files you can attach to employees (CIN, contract…)."
      >
        {perms.has('DOCUMENT_TYPE_CREATE') ? (
          <Link to="/document-types/new">
            <Button type="button">New type</Button>
          </Link>
        ) : null}
      </PageHeader>

      <SectionCard title="Catalog" description="Search by code or name.">
        <FilterToolbar
          search={q}
          onSearchChange={setQ}
          searchPlaceholder="Filter document types…"
          isFiltered={isFiltered}
          onReset={() => setQ('')}
        />

        {loading ? (
          <LoadingState />
        ) : error ? (
          <ErrorState title="Failed to load document types" message={error}>
            <Button variant="secondary" type="button" onClick={() => void reload()}>
              Retry
            </Button>
          </ErrorState>
        ) : (
          <>
            <DataTable
              columns={columns}
              data={rows}
              emptyTitle="No document types"
              emptyMessage="Create a type such as CIN or employment contract."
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
