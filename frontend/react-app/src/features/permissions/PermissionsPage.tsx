import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import { useAuth } from '../../core/auth/AuthContext'
import type { CatalogPermission } from '../../core/api/page.types'
import { Button, ErrorState, LoadingState, PageHeader, Pagination } from '../../shared/ui'
import { permissionsApi } from './permissions.api'
import { SectionCard } from '@/shared/components/SectionCard'
import { DataTable } from '@/shared/components/DataTable'
import { FilterToolbar } from '@/shared/components/FilterToolbar'
import { Badge } from '@/components/ui/badge'
import { useAutoReload } from '@/shared/hooks/useAutoReload'

export function PermissionsPage() {
  const auth = useAuth()
  const [items, setItems] = useState<CatalogPermission[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(20)

  const reload = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setItems(await permissionsApi.list())
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load permissions'))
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

  useEffect(() => {
    setPage(0)
  }, [q, pageSize])

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase()
    if (!needle) return items
    return items.filter(
      (p) =>
        p.code.toLowerCase().includes(needle) ||
        p.module.toLowerCase().includes(needle) ||
        (p.description || '').toLowerCase().includes(needle),
    )
  }, [items, q])

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize) || 1)
  const pageRows = useMemo(() => {
    const start = page * pageSize
    return filtered.slice(start, start + pageSize)
  }, [filtered, page, pageSize])

  const columns = useMemo<ColumnDef<CatalogPermission, unknown>[]>(
    () => [
      {
        accessorKey: 'code',
        header: 'Code',
        cell: ({ row }) => (
          <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{row.original.code}</code>
        ),
      },
      {
        accessorKey: 'module',
        header: 'Module',
        cell: ({ row }) => <Badge variant="outline">{row.original.module}</Badge>,
      },
      {
        accessorKey: 'description',
        header: 'Description',
        cell: ({ row }) => (
          <span className="text-muted-foreground">{row.original.description || '—'}</span>
        ),
      },
    ],
    [],
  )

  return (
    <div className="grid gap-6">
      <PageHeader title="Permissions" subtitle="Available permissions in the system." />

      <SectionCard
        title="Permission catalog"
        description="Permissions that can be assigned through roles."
      >
        <FilterToolbar
          search={q}
          onSearchChange={setQ}
          searchPlaceholder="Filter permissions…"
          isFiltered={Boolean(q.trim())}
          onReset={() => setQ('')}
        />

        {loading ? (
          <LoadingState />
        ) : error ? (
          <ErrorState title="Failed to load permissions" message={error}>
            <Button variant="secondary" type="button" onClick={() => void reload()}>
              Retry
            </Button>
          </ErrorState>
        ) : (
          <>
            <DataTable
              columns={columns}
              data={pageRows}
              emptyTitle="No permissions in catalog"
              emptyMessage="Try a different search."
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
