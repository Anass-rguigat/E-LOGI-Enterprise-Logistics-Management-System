import { apiClient } from '../../core/auth/apiClient'
import type {
  Product,
  ProductCategory,
  SpringPage,
  UnitConversion,
  UnitOfMeasure,
} from '../../core/api/page.types'

export type ProductPayload = {
  name: string
  description?: string
  categoryId?: string | null
  unitOfMeasureId: string
  internalRef?: string | null
  qrPayload?: string | null
  standardCost?: number | null
  currency?: string
  status?: string
  trackingMode?: string
  shelfLifeDays?: number | null
  minStock?: number | null
  maxStock?: number | null
  weightKg?: number | null
  lengthCm?: number | null
  widthCm?: number | null
  heightCm?: number | null
  storageRequirements?: string
  notes?: string
}

export type UnitConversionPayload = {
  fromUomId: string
  toUomId: string
  factor: number
  description?: string
  active?: boolean
}

export type CatalogPayload = {
  code?: string
  name: string
  description?: string
  active?: boolean
}

export const productsApi = {
  list(opts: {
    q?: string
    status?: string
    categoryId?: string
    unitOfMeasureId?: string
    page?: number
    size?: number
  } = {}) {
    return apiClient
      .get<SpringPage<Product>>('/products', {
        params: {
          page: opts.page ?? 0,
          size: opts.size ?? 20,
          q: opts.q || undefined,
          status: opts.status || undefined,
          categoryId: opts.categoryId || undefined,
          unitOfMeasureId: opts.unitOfMeasureId || undefined,
        },
      })
      .then((r) => r.data)
  },

  get(id: string) {
    return apiClient.get<Product>(`/products/${id}`).then((r) => r.data)
  },

  create(payload: ProductPayload) {
    return apiClient.post<Product>('/products', payload).then((r) => r.data)
  },

  update(id: string, payload: ProductPayload) {
    return apiClient.put<Product>(`/products/${id}`, payload).then((r) => r.data)
  },

  remove(id: string) {
    return apiClient.delete(`/products/${id}`).then(() => undefined)
  },
}

export const productCategoriesApi = {
  list(opts: { q?: string; active?: boolean; page?: number; size?: number } = {}) {
    return apiClient
      .get<SpringPage<ProductCategory>>('/product-categories', {
        params: {
          page: opts.page ?? 0,
          size: opts.size ?? 50,
          q: opts.q || undefined,
          active: opts.active,
        },
      })
      .then((r) => r.data)
  },

  listActive() {
    return apiClient.get<ProductCategory[]>('/product-categories/active').then((r) => r.data)
  },

  create(payload: CatalogPayload) {
    return apiClient.post<ProductCategory>('/product-categories', payload).then((r) => r.data)
  },

  update(id: string, payload: CatalogPayload) {
    return apiClient.put<ProductCategory>(`/product-categories/${id}`, payload).then((r) => r.data)
  },

  remove(id: string) {
    return apiClient.delete(`/product-categories/${id}`).then(() => undefined)
  },
}

export const unitsOfMeasureApi = {
  list(opts: { q?: string; active?: boolean; page?: number; size?: number } = {}) {
    return apiClient
      .get<SpringPage<UnitOfMeasure>>('/units-of-measure', {
        params: {
          page: opts.page ?? 0,
          size: opts.size ?? 50,
          q: opts.q || undefined,
          active: opts.active,
        },
      })
      .then((r) => r.data)
  },

  listActive() {
    return apiClient.get<UnitOfMeasure[]>('/units-of-measure/active').then((r) => r.data)
  },

  create(payload: CatalogPayload) {
    return apiClient.post<UnitOfMeasure>('/units-of-measure', payload).then((r) => r.data)
  },

  update(id: string, payload: CatalogPayload) {
    return apiClient.put<UnitOfMeasure>(`/units-of-measure/${id}`, payload).then((r) => r.data)
  },

  remove(id: string) {
    return apiClient.delete(`/units-of-measure/${id}`).then(() => undefined)
  },
}

export const unitConversionsApi = {
  list(opts: { q?: string; active?: boolean } = {}) {
    return apiClient
      .get<UnitConversion[]>('/unit-conversions', {
        params: {
          q: opts.q || undefined,
          active: opts.active,
        },
      })
      .then((r) => r.data)
  },

  create(payload: UnitConversionPayload) {
    return apiClient.post<UnitConversion>('/unit-conversions', payload).then((r) => r.data)
  },

  update(id: string, payload: UnitConversionPayload) {
    return apiClient.put<UnitConversion>(`/unit-conversions/${id}`, payload).then((r) => r.data)
  },

  remove(id: string) {
    return apiClient.delete(`/unit-conversions/${id}`).then(() => undefined)
  },
}
