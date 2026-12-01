import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { ColumnDef } from '@tanstack/react-table'
import { Trash2 } from 'lucide-react'
import { useAuth } from '../../core/auth/AuthContext'
import { Can } from '../../core/permissions/Can'
import type { Product, ProductCategory, UnitOfMeasure } from '../../core/api/page.types'
import {
  Button,
  ErrorState,
  LoadingState,
  PageHeader,
  Pagination,
  useToast,
} from '../../shared/ui'
import { productCategoriesApi, productsApi, unitsOfMeasureApi } from './product.api'
import { PRODUCT_STATUS_OPTIONS } from './product.options'
import { ProductPermissions } from './product.permissions'
import { SectionCard } from '@/shared/components/SectionCard'
import { FilterSelect, FilterToolbar } from '@/shared/components/FilterToolbar'
import { DataTable } from '@/shared/components/DataTable'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { TableActions, TableEditAction, TableViewAction } from '@/shared/components/TableRowActions'
import { ConfirmDialog } from '@/shared/components/ConfirmDialog'
import { useAutoReload } from '@/shared/hooks/useAutoReload'

export function ProductsListPage() {
  const auth = useAuth()
  const toast = useToast()

  const [q, setQ] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')
  const [status, setStatus] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [unitOfMeasureId, setUnitOfMeasureId] = useState('')
  const [categories, setCategories] = useState<ProductCategory[]>([])
  const [units, setUnits] = useState<UnitOfMeasure[]>([])
  const [rows, setRows] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(20)
  const [totalPages, setTotalPages] = useState(1)
  const [totalElements, setTotalElements] = useState(0)
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null)
  const [busy, setBusy] = useState(false)

  const isFiltered = Boolean(debouncedQ.trim() || status || categoryId || unitOfMeasureId)

  useEffect(() => {
    void productCategoriesApi.listActive().then(setCategories).catch(() => setCategories([]))
    void unitsOfMeasureApi.listActive().then(setUnits).catch(() => setUnits([]))
  }, [])

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setDebouncedQ(q)
      setPage(0)
    }, 300)
    return () => window.clearTimeout(handle)
  }, [q])

  useEffect(() => {
    setPage(0)
  }, [status, categoryId, unitOfMeasureId, pageSize])

  const reload = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await productsApi.list({
        q: debouncedQ.trim() || undefined,
        status: status || undefined,
        categoryId: categoryId || undefined,
        unitOfMeasureId: unitOfMeasureId || undefined,
        page,
        size: pageSize,
      })
      setRows(result.content)
      setTotalPages(Math.max(result.totalPages, 1))
      setTotalElements(result.totalElements)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load products'))
    } finally {
      setLoading(false)
    }
  }, [auth, categoryId, debouncedQ, page, pageSize, status, unitOfMeasureId])

  useEffect(() => {
    void reload()
  }, [reload])

  useAutoReload(
    useCallback(() => {
      void reload()
    }, [reload]),
  )

  async function confirmDelete() {
    if (!deleteTarget) return
    setBusy(true)
    try {
      await productsApi.remove(deleteTarget.id)
      toast.success('Product deleted')
      setDeleteTarget(null)
      await reload()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Delete failed'))
      setDeleteTarget(null)
    } finally {
      setBusy(false)
    }
  }

  const categoryOptions = useMemo(
    () => [
      { value: '', label: 'Any category' },
      ...categories.map((c) => ({ value: c.id, label: `${c.code} — ${c.name}` })),
    ],
    [categories],
  )
  const unitOptions = useMemo(
    () => [
      { value: '', label: 'Any unit' },
      ...units.map((u) => ({ value: u.id, label: `${u.code} — ${u.name}` })),
    ],
    [units],
  )

  const columns = useMemo<ColumnDef<Product, unknown>[]>(
    () => [
      {
        accessorKey: 'sku',
        header: 'SKU',
        cell: ({ row }) => (
          <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{row.original.sku}</code>
        ),
      },
      {
        accessorKey: 'name',
        header: 'Name',
        cell: ({ row }) => <span className="font-medium">{row.original.name}</span>,
      },
      {
        id: 'category',
        header: 'Category',
        cell: ({ row }) => (
          <span className="text-muted-foreground">{row.original.categoryName || '—'}</span>
        ),
      },
      {
        id: 'uom',
        header: 'UOM',
        cell: ({ row }) => row.original.unitOfMeasureCode || '—',
      },
      {
        accessorKey: 'barcode',
        header: 'Barcode',
        cell: ({ row }) => (
          <span className="text-muted-foreground">{row.original.barcode || '—'}</span>
        ),
      },
      {
        id: 'stock',
        header: 'Min / Max',
        cell: ({ row }) => (
          <span className="text-muted-foreground">
            {row.original.minStock ?? '—'} / {row.original.maxStock ?? '—'}
          </span>
        ),
      },
      {
        id: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        id: 'actions',
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => (
          <TableActions>
            <TableViewAction to={`/products/${row.original.id}`} label={`View ${row.original.sku}`} />
            <Can permission={ProductPermissions.UPDATE}>
              <TableEditAction
                to={`/products/${row.original.id}/edit`}
                label={`Edit ${row.original.sku}`}
              />
            </Can>
            <Can permission={ProductPermissions.DELETE}>
              <button
                type="button"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition-colors hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
                title="Delete"
                aria-label={`Delete ${row.original.sku}`}
                onClick={() => setDeleteTarget(row.original)}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </Can>
          </TableActions>
        ),
      },
    ],
    [],
  )

  if (loading && rows.length === 0) return <LoadingState />
  if (error && rows.length === 0) {
    return (
      <ErrorState title="Products unavailable" message={error}>
        <Button variant="secondary" type="button" onClick={() => void reload()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Products & items"
        subtitle="Central catalog used by inventory, purchasing, orders and delivery."
      >
        <Can permission={ProductPermissions.CATEGORY_MANAGE}>
          <Link to="/product-catalog">
            <Button type="button" variant="secondary">
              Categories & UOM
            </Button>
          </Link>
        </Can>
        <Can permission={ProductPermissions.CREATE}>
          <Link to="/products/new">
            <Button type="button">Create product</Button>
          </Link>
        </Can>
      </PageHeader>

      <SectionCard title="Catalog">
        <FilterToolbar
          search={q}
          onSearchChange={setQ}
          searchPlaceholder="SKU, name or barcode…"
          isFiltered={isFiltered}
          onReset={() => {
            setQ('')
            setStatus('')
            setCategoryId('')
            setUnitOfMeasureId('')
          }}
        >
          <FilterSelect
            value={status}
            onValueChange={setStatus}
            options={[...PRODUCT_STATUS_OPTIONS]}
            placeholder="Status"
            aria-label="Status"
          />
          <FilterSelect
            value={categoryId}
            onValueChange={setCategoryId}
            options={categoryOptions}
            placeholder="Category"
            aria-label="Category"
          />
          <FilterSelect
            value={unitOfMeasureId}
            onValueChange={setUnitOfMeasureId}
            options={unitOptions}
            placeholder="Unit"
            aria-label="Unit"
          />
        </FilterToolbar>

        <DataTable columns={columns} data={rows} />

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
      </SectionCard>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this product?"
        description="The product will be soft-deleted and hidden from the active catalog."
        confirmLabel="Delete"
        danger
        confirmLoading={busy}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
