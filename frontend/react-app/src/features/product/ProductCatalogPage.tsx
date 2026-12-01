import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import type { ColumnDef } from '@tanstack/react-table'
import { Power } from 'lucide-react'
import { useAuth } from '../../core/auth/AuthContext'
import type { ProductCategory, UnitConversion, UnitOfMeasure } from '../../core/api/page.types'
import {
  Button,
  ErrorState,
  Input,
  LoadingState,
  PageHeader,
  useToast,
} from '../../shared/ui'
import { productCategoriesApi, unitConversionsApi, unitsOfMeasureApi } from './product.api'
import { BackNav } from '@/shared/components/BackNav'
import { SectionCard } from '@/shared/components/SectionCard'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { DataTable } from '@/shared/components/DataTable'
import { FilterSelect, FilterToolbar } from '@/shared/components/FilterToolbar'
import { TableActions } from '@/shared/components/TableRowActions'
import { cn } from '@/lib/utils'

type StatusFilter = '' | 'true' | 'false'

function matchesFilter(active: boolean, filter: StatusFilter) {
  if (filter === 'true') return active
  if (filter === 'false') return !active
  return true
}

function matchesSearch(code: string, name: string, q: string) {
  if (!q.trim()) return true
  const needle = q.trim().toLowerCase()
  return code.toLowerCase().includes(needle) || name.toLowerCase().includes(needle)
}

export function ProductCatalogPage() {
  const auth = useAuth()
  const toast = useToast()

  const [categories, setCategories] = useState<ProductCategory[]>([])
  const [units, setUnits] = useState<UnitOfMeasure[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [catQ, setCatQ] = useState('')
  const [unitQ, setUnitQ] = useState('')
  const [catStatus, setCatStatus] = useState<StatusFilter>('')
  const [unitStatus, setUnitStatus] = useState<StatusFilter>('')

  const [catName, setCatName] = useState('')
  const [unitName, setUnitName] = useState('')
  const [savingCat, setSavingCat] = useState(false)
  const [savingUnit, setSavingUnit] = useState(false)
  const [togglingId, setTogglingId] = useState<string | null>(null)

  const [conversions, setConversions] = useState<UnitConversion[]>([])
  const [fromUomId, setFromUomId] = useState('')
  const [toUomId, setToUomId] = useState('')
  const [factor, setFactor] = useState('1')
  const [savingConv, setSavingConv] = useState(false)

  const reload = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [cats, uoms, convs] = await Promise.all([
        productCategoriesApi.list({ size: 100 }),
        unitsOfMeasureApi.list({ size: 100 }),
        unitConversionsApi.list(),
      ])
      setCategories(cats.content)
      setUnits(uoms.content)
      setConversions(convs)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load catalog settings'))
    } finally {
      setLoading(false)
    }
  }, [auth])

  useEffect(() => {
    void reload()
  }, [reload])

  const filteredCategories = useMemo(
    () =>
      categories.filter(
        (c) => matchesFilter(c.active, catStatus) && matchesSearch(c.code, c.name, catQ),
      ),
    [categories, catQ, catStatus],
  )

  const filteredUnits = useMemo(
    () =>
      units.filter(
        (u) => matchesFilter(u.active, unitStatus) && matchesSearch(u.code, u.name, unitQ),
      ),
    [units, unitQ, unitStatus],
  )

  const activeUnits = units.filter((u) => u.active).length
  const activeCategories = categories.filter((c) => c.active).length
  const readyForProducts = activeUnits > 0

  async function submitCategory(event: FormEvent) {
    event.preventDefault()
    if (!catName.trim()) {
      toast.danger('Category name is required')
      return
    }
    setSavingCat(true)
    try {
      await productCategoriesApi.create({
        name: catName.trim(),
        active: true,
      })
      toast.success('Category created')
      setCatName('')
      await reload()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Create category failed'))
    } finally {
      setSavingCat(false)
    }
  }

  async function submitUnit(event: FormEvent) {
    event.preventDefault()
    if (!unitName.trim()) {
      toast.danger('Unit name is required')
      return
    }
    setSavingUnit(true)
    try {
      await unitsOfMeasureApi.create({
        name: unitName.trim(),
        active: true,
      })
      toast.success('Unit created')
      setUnitName('')
      await reload()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Create unit failed'))
    } finally {
      setSavingUnit(false)
    }
  }

  async function toggleCategory(category: ProductCategory) {
    setTogglingId(category.id)
    try {
      await productCategoriesApi.update(category.id, {
        code: category.code,
        name: category.name,
        description: category.description,
        active: !category.active,
      })
      toast.success(category.active ? 'Category deactivated' : 'Category activated')
      await reload()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Update category failed'))
    } finally {
      setTogglingId(null)
    }
  }

  async function toggleUnit(unit: UnitOfMeasure) {
    setTogglingId(unit.id)
    try {
      await unitsOfMeasureApi.update(unit.id, {
        code: unit.code,
        name: unit.name,
        description: unit.description,
        active: !unit.active,
      })
      toast.success(unit.active ? 'Unit deactivated' : 'Unit activated')
      await reload()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Update unit failed'))
    } finally {
      setTogglingId(null)
    }
  }

  async function submitConversion(event: FormEvent) {
    event.preventDefault()
    if (!fromUomId || !toUomId) {
      toast.danger('From and to units are required')
      return
    }
    const n = Number(factor)
    if (!Number.isFinite(n) || n <= 0) {
      toast.danger('Factor must be > 0')
      return
    }
    setSavingConv(true)
    try {
      await unitConversionsApi.create({
        fromUomId,
        toUomId,
        factor: n,
        active: true,
      })
      toast.success('Conversion created')
      setFactor('1')
      await reload()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Create conversion failed'))
    } finally {
      setSavingConv(false)
    }
  }

  async function removeConversion(id: string) {
    setTogglingId(id)
    try {
      await unitConversionsApi.remove(id)
      toast.success('Conversion removed')
      await reload()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Remove conversion failed'))
    } finally {
      setTogglingId(null)
    }
  }

  const categoryColumns = useMemo<ColumnDef<ProductCategory, unknown>[]>(
    () => [
      {
        accessorKey: 'code',
        header: 'Code',
        cell: ({ row }) => (
          <code className="rounded bg-muted px-1.5 py-0.5 text-xs font-medium">
            {row.original.code}
          </code>
        ),
      },
      {
        accessorKey: 'name',
        header: 'Name',
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="font-medium">{row.original.name}</p>
            {row.original.description ? (
              <p className="truncate text-xs text-muted-foreground">{row.original.description}</p>
            ) : null}
          </div>
        ),
      },
      {
        accessorKey: 'active',
        header: 'Status',
        cell: ({ row }) => (
          <StatusBadge status={row.original.active ? 'ACTIVE' : 'INACTIVE'} />
        ),
      },
      {
        id: 'actions',
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => {
          const c = row.original
          const busy = togglingId === c.id
          return (
            <TableActions>
              <button
                type="button"
                className={cn(
                  'inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-card transition-colors',
                  c.active
                    ? 'text-muted-foreground hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive'
                    : 'text-muted-foreground hover:border-primary/40 hover:bg-accent hover:text-accent-foreground',
                )}
                title={c.active ? 'Deactivate' : 'Activate'}
                aria-label={`${c.active ? 'Deactivate' : 'Activate'} ${c.name}`}
                disabled={busy}
                onClick={() => void toggleCategory(c)}
              >
                <Power className={cn('h-4 w-4', busy && 'opacity-40')} />
              </button>
            </TableActions>
          )
        },
      },
    ],
    [togglingId],
  )

  const unitColumns = useMemo<ColumnDef<UnitOfMeasure, unknown>[]>(
    () => [
      {
        accessorKey: 'code',
        header: 'Code',
        cell: ({ row }) => (
          <code className="rounded bg-muted px-1.5 py-0.5 text-xs font-medium">
            {row.original.code}
          </code>
        ),
      },
      {
        accessorKey: 'name',
        header: 'Name',
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="font-medium">{row.original.name}</p>
            {row.original.description ? (
              <p className="truncate text-xs text-muted-foreground">{row.original.description}</p>
            ) : null}
          </div>
        ),
      },
      {
        accessorKey: 'active',
        header: 'Status',
        cell: ({ row }) => (
          <StatusBadge status={row.original.active ? 'ACTIVE' : 'INACTIVE'} />
        ),
      },
      {
        id: 'actions',
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => {
          const u = row.original
          const busy = togglingId === u.id
          return (
            <TableActions>
              <button
                type="button"
                className={cn(
                  'inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-card transition-colors',
                  u.active
                    ? 'text-muted-foreground hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive'
                    : 'text-muted-foreground hover:border-primary/40 hover:bg-accent hover:text-accent-foreground',
                )}
                title={u.active ? 'Deactivate' : 'Activate'}
                aria-label={`${u.active ? 'Deactivate' : 'Activate'} ${u.name}`}
                disabled={busy}
                onClick={() => void toggleUnit(u)}
              >
                <Power className={cn('h-4 w-4', busy && 'opacity-40')} />
              </button>
            </TableActions>
          )
        },
      },
    ],
    [togglingId],
  )

  if (loading && categories.length === 0 && units.length === 0) return <LoadingState />
  if (error && categories.length === 0 && units.length === 0) {
    return (
      <ErrorState title="Catalog settings unavailable" message={error}>
        <Button variant="secondary" type="button" onClick={() => void reload()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  return (
    <div className="grid gap-6">
      <BackNav to="/products" label="Products" />
      <PageHeader
        title="Categories & units"
        subtitle="Reference data for the product catalog. Codes are generated from the name."
      >
        {readyForProducts ? (
          <Link to="/products/new">
            <Button type="button">Create product</Button>
          </Link>
        ) : null}
      </PageHeader>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-border px-4 py-3">
          <p className="text-xs text-muted-foreground">Active categories</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight">{activeCategories}</p>
        </div>
        <div className="rounded-lg border border-border px-4 py-3">
          <p className="text-xs text-muted-foreground">Active units</p>
          <p className="mt-1 text-2xl font-semibold tracking-tight">{activeUnits}</p>
        </div>
        <div className="rounded-lg border border-border px-4 py-3">
          <p className="text-xs text-muted-foreground">Ready for products</p>
          <p className="mt-1 text-sm font-medium">
            {readyForProducts ? (
              <span className="text-foreground">Yes — units available</span>
            ) : (
              <span className="text-muted-foreground">Add at least one active unit</span>
            )}
          </p>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <SectionCard
          title="Categories"
          description="Optional grouping for products. Inactive categories cannot be selected on new items."
          headerAction={
            <span className="text-xs text-muted-foreground">
              {filteredCategories.length}/{categories.length}
            </span>
          }
        >
          <form
            onSubmit={submitCategory}
            className="flex flex-col gap-2 sm:flex-row sm:items-center"
          >
            <Input
              id="cat-name"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="New category name…"
              aria-label="Category name"
              className="sm:flex-1"
            />
            <Button type="submit" loading={savingCat} className="sm:shrink-0">
              Add category
            </Button>
          </form>

          <FilterToolbar
            search={catQ}
            onSearchChange={setCatQ}
            searchPlaceholder="Filter categories…"
            isFiltered={Boolean(catQ.trim() || catStatus)}
            onReset={() => {
              setCatQ('')
              setCatStatus('')
            }}
          >
            <FilterSelect
              value={catStatus}
              onValueChange={(v) => setCatStatus(v as StatusFilter)}
              options={[
                { value: '', label: 'Any status' },
                { value: 'true', label: 'Active' },
                { value: 'false', label: 'Inactive' },
              ]}
              placeholder="Status"
              aria-label="Category status"
            />
          </FilterToolbar>

          <DataTable
            columns={categoryColumns}
            data={filteredCategories}
            emptyTitle="No categories"
            emptyMessage="Add a name above — code is generated automatically."
          />
        </SectionCard>

        <SectionCard
          title="Units of measure"
          description="Required for products (Piece, Box, kg…). Inactive units cannot be selected on new items."
          headerAction={
            <span className="text-xs text-muted-foreground">
              {filteredUnits.length}/{units.length}
            </span>
          }
        >
          <form
            onSubmit={submitUnit}
            className="flex flex-col gap-2 sm:flex-row sm:items-center"
          >
            <Input
              id="uom-name"
              value={unitName}
              onChange={(e) => setUnitName(e.target.value)}
              placeholder="New unit name…"
              aria-label="Unit name"
              className="sm:flex-1"
            />
            <Button type="submit" loading={savingUnit} className="sm:shrink-0">
              Add unit
            </Button>
          </form>

          <FilterToolbar
            search={unitQ}
            onSearchChange={setUnitQ}
            searchPlaceholder="Filter units…"
            isFiltered={Boolean(unitQ.trim() || unitStatus)}
            onReset={() => {
              setUnitQ('')
              setUnitStatus('')
            }}
          >
            <FilterSelect
              value={unitStatus}
              onValueChange={(v) => setUnitStatus(v as StatusFilter)}
              options={[
                { value: '', label: 'Any status' },
                { value: 'true', label: 'Active' },
                { value: 'false', label: 'Inactive' },
              ]}
              placeholder="Status"
              aria-label="Unit status"
            />
          </FilterToolbar>

          <DataTable
            columns={unitColumns}
            data={filteredUnits}
            emptyTitle="No units"
            emptyMessage="Add at least one unit before creating products."
          />
        </SectionCard>

        <SectionCard
          title="Unit conversions"
          description="Convert between units (e.g. 1 BOX = 12 PCS). Used for catalog planning."
        >
          <form
            onSubmit={submitConversion}
            className="grid gap-2 sm:grid-cols-4 sm:items-end"
          >
            <label className="grid gap-1 text-sm">
              <span className="text-muted-foreground">From</span>
              <select
                className="h-9 rounded-md border border-input bg-background px-2"
                value={fromUomId}
                onChange={(e) => setFromUomId(e.target.value)}
              >
                <option value="">Select…</option>
                {units.filter((u) => u.active).map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.code}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-sm">
              <span className="text-muted-foreground">To</span>
              <select
                className="h-9 rounded-md border border-input bg-background px-2"
                value={toUomId}
                onChange={(e) => setToUomId(e.target.value)}
              >
                <option value="">Select…</option>
                {units.filter((u) => u.active).map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.code}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-sm">
              <span className="text-muted-foreground">Factor</span>
              <Input
                type="number"
                min={0}
                step="0.000001"
                value={factor}
                onChange={(e) => setFactor(e.target.value)}
              />
            </label>
            <Button type="submit" loading={savingConv}>
              Add conversion
            </Button>
          </form>

          <ul className="mt-4 grid gap-2">
            {conversions.length === 0 ? (
              <li className="text-sm text-muted-foreground">No conversions yet.</li>
            ) : (
              conversions.map((c) => (
                <li
                  key={c.id}
                  className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2 text-sm"
                >
                  <span>
                    1 {c.fromUomCode} = {c.factor} {c.toUomCode}
                    {!c.active ? ' (inactive)' : ''}
                  </span>
                  <Button
                    type="button"
                    variant="secondary"
                    loading={togglingId === c.id}
                    onClick={() => void removeConversion(c.id)}
                  >
                    Remove
                  </Button>
                </li>
              ))
            )}
          </ul>
        </SectionCard>
      </div>
    </div>
  )
}
