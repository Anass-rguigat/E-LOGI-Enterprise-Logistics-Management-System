import { useCallback, useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import { Can } from '../../core/permissions/Can'
import type { Product } from '../../core/api/page.types'
import { Button, ErrorState, LoadingState, PageHeader } from '../../shared/ui'
import { productsApi } from './product.api'
import { storageRequirementLabels } from './product.options'
import { ProductPermissions } from './product.permissions'
import { BackNav } from '@/shared/components/BackNav'
import { SectionCard } from '@/shared/components/SectionCard'
import { StatusBadge } from '@/shared/components/StatusBadge'

export function ProductDetailPage() {
  const { productId } = useParams()
  const auth = useAuth()
  const [product, setProduct] = useState<Product | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!productId) return
    setLoading(true)
    setError(null)
    try {
      setProduct(await productsApi.get(productId))
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load product'))
    } finally {
      setLoading(false)
    }
  }, [auth, productId])

  useEffect(() => {
    void load()
  }, [load])

  if (loading) return <LoadingState />
  if (error || !product) {
    return (
      <ErrorState title="Product unavailable" message={error || 'Not found'}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  return (
    <div className="grid gap-6">
      <BackNav to="/products" label="Products" />
      <PageHeader title={product.name} subtitle={`${product.sku} · ${product.unitOfMeasureCode || '—'}`}>
        <StatusBadge status={product.status} />
        <Can permission={ProductPermissions.UPDATE}>
          <Link to={`/products/${product.id}/edit`}>
            <Button type="button">Edit</Button>
          </Link>
        </Can>
      </PageHeader>

      <SectionCard title="Identity">
        <dl className="grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-xs text-muted-foreground">SKU</dt>
            <dd className="font-medium">{product.sku}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Barcode</dt>
            <dd>
              <span className="font-medium">{product.barcode || '—'}</span>
              <p className="mt-0.5 text-xs text-muted-foreground">
                For warehouse scanners (receiving, picking, inventory)
              </p>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Status</dt>
            <dd>
              <StatusBadge status={product.status} />
              <p className="mt-0.5 text-xs text-muted-foreground">
                {product.status === 'ACTIVE'
                  ? 'Usable in warehouse operations'
                  : 'Blocked from new receipts, picks and transfers'}
              </p>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Category</dt>
            <dd>
              {product.categoryName
                ? `${product.categoryCode} — ${product.categoryName}`
                : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Unit</dt>
            <dd>
              {product.unitOfMeasureCode} — {product.unitOfMeasureName}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Internal ref</dt>
            <dd>{product.internalRef || '—'}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">QR payload</dt>
            <dd className="font-mono text-sm">{product.qrPayload || '—'}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Standard cost</dt>
            <dd>
              {product.standardCost != null
                ? `${product.standardCost} ${product.currency || 'MAD'}`
                : '—'}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs text-muted-foreground">Description</dt>
            <dd className="whitespace-pre-wrap">{product.description || '—'}</dd>
          </div>
        </dl>
      </SectionCard>

      <SectionCard title="Traceability">
        <dl className="grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-xs text-muted-foreground">Tracking mode</dt>
            <dd className="font-medium">{product.trackingMode || 'NONE'}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Shelf life</dt>
            <dd>{product.shelfLifeDays != null ? `${product.shelfLifeDays} days` : '—'}</dd>
          </div>
        </dl>
        <div className="mt-4">
          <Link className="text-sm underline" to={`/inventory/movements?productId=${product.id}`}>
            View product movement timeline
          </Link>
        </div>
      </SectionCard>

      <SectionCard title="Stock & dimensions">
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <dt className="text-xs text-muted-foreground">Min stock</dt>
            <dd>{product.minStock ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Max stock</dt>
            <dd>{product.maxStock ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Weight</dt>
            <dd>{product.weightKg != null ? `${product.weightKg} kg` : '—'}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Length</dt>
            <dd>{product.lengthCm != null ? `${product.lengthCm} cm` : '—'}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Width</dt>
            <dd>{product.widthCm != null ? `${product.widthCm} cm` : '—'}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Height</dt>
            <dd>{product.heightCm != null ? `${product.heightCm} cm` : '—'}</dd>
          </div>
        </dl>
      </SectionCard>

      <SectionCard title="Storage requirements">
        {(() => {
          const labels = storageRequirementLabels(product.storageRequirements)
          if (labels.length === 0) {
            return <p className="text-sm text-muted-foreground">None selected</p>
          }
          return (
            <ul className="flex flex-wrap gap-2">
              {labels.map((label) => (
                <li
                  key={label}
                  className="rounded-md border border-border px-2.5 py-1 text-sm"
                >
                  {label}
                </li>
              ))}
            </ul>
          )
        })()}
        {product.notes ? (
          <div className="mt-4">
            <p className="text-xs text-muted-foreground">Notes</p>
            <p className="whitespace-pre-wrap text-sm">{product.notes}</p>
          </div>
        ) : null}
      </SectionCard>
    </div>
  )
}
