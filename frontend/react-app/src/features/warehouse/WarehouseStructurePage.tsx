import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import type { ColumnDef } from '@tanstack/react-table'
import { ChevronRight, Pencil, Trash2 } from 'lucide-react'
import { useAuth } from '../../core/auth/AuthContext'
import { usePermissions } from '../../core/permissions/PermissionContext'
import type {
  CapacitySummary,
  StorageAisle,
  StorageArea,
  StorageLocation,
  StorageRack,
  StorageShelf,
  StorageZone,
  StructureSummary,
  Warehouse,
} from '../../core/api/page.types'
import {
  Button,
  Dialog,
  ErrorState,
  Field,
  Input,
  LoadingState,
  PageHeader,
  Pagination,
  Select,
  useToast,
} from '../../shared/ui'
import { warehousesApi } from './warehouse.api'
import { warehouseStructureApi } from './location.api'
import { LocationPermissions } from './location.permissions'
import {
  LOCATION_STATUS_OPTIONS,
  LOCATION_TYPE_OPTIONS,
  LOCATION_TYPES_BY_ZONE,
  ZONE_TYPE_OPTIONS,
} from './location.options'
import { BackNav } from '@/shared/components/BackNav'
import { SectionCard } from '@/shared/components/SectionCard'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { DataTable } from '@/shared/components/DataTable'
import { FilterSelect, FilterToolbar } from '@/shared/components/FilterToolbar'
import { TableActions } from '@/shared/components/TableRowActions'
import { ConfirmDialog } from '@/shared/components/ConfirmDialog'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

type DeleteTarget =
  | { kind: 'zone'; id: string; label: string }
  | { kind: 'area'; id: string; label: string }
  | { kind: 'aisle'; id: string; label: string }
  | { kind: 'rack'; id: string; label: string }
  | { kind: 'shelf'; id: string; label: string }
  | { kind: 'location'; id: string; label: string }

type StatusFilter = '' | 'true' | 'false'

function matchesSearch(...parts: Array<string | null | undefined>) {
  return (q: string) => {
    if (!q.trim()) return true
    const needle = q.trim().toLowerCase()
    return parts.some((p) => (p || '').toLowerCase().includes(needle))
  }
}

function pageSlice<T>(rows: T[], page: number, pageSize: number) {
  const start = page * pageSize
  return rows.slice(start, start + pageSize)
}

export function WarehouseStructurePage() {
  const { warehouseId = '' } = useParams()
  const auth = useAuth()
  const perms = usePermissions()
  const toast = useToast()
  const canManage = perms.has(LocationPermissions.MANAGE)

  const [warehouse, setWarehouse] = useState<Warehouse | null>(null)
  const [summary, setSummary] = useState<StructureSummary | null>(null)
  const [capacity, setCapacity] = useState<CapacitySummary | null>(null)
  const [capacityEdit, setCapacityEdit] = useState<StorageLocation | null>(null)
  const [editWeight, setEditWeight] = useState('')
  const [editVolume, setEditVolume] = useState('')
  const [editQty, setEditQty] = useState('')
  const [editUsedWeight, setEditUsedWeight] = useState('')
  const [editUsedVolume, setEditUsedVolume] = useState('')
  const [editUsedQty, setEditUsedQty] = useState('')
  const [zones, setZones] = useState<StorageZone[]>([])
  const [areas, setAreas] = useState<StorageArea[]>([])
  const [aisles, setAisles] = useState<StorageAisle[]>([])
  const [racks, setRacks] = useState<StorageRack[]>([])
  const [shelves, setShelves] = useState<StorageShelf[]>([])
  const [locations, setLocations] = useState<StorageLocation[]>([])

  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null)
  const [selectedAreaId, setSelectedAreaId] = useState<string | null>(null)
  const [selectedAisleId, setSelectedAisleId] = useState<string | null>(null)
  const [selectedRackId, setSelectedRackId] = useState<string | null>(null)
  const [selectedShelfId, setSelectedShelfId] = useState<string | null>(null)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null)
  const [busy, setBusy] = useState(false)

  const [zoneName, setZoneName] = useState('')
  const [zoneType, setZoneType] = useState('STORAGE')
  const [areaName, setAreaName] = useState('')
  const [aisleName, setAisleName] = useState('')
  const [rackName, setRackName] = useState('')
  const [shelfName, setShelfName] = useState('')
  const [shelfLevel, setShelfLevel] = useState('')
  const [locType, setLocType] = useState('BIN')
  const [locStatus, setLocStatus] = useState('ACTIVE')
  const [locWeight, setLocWeight] = useState('')
  const [locVolume, setLocVolume] = useState('')
  const [locQty, setLocQty] = useState('')

  const [zoneQ, setZoneQ] = useState('')
  const [zoneStatus, setZoneStatus] = useState<StatusFilter>('')
  const [zonePage, setZonePage] = useState(0)
  const [zonePageSize, setZonePageSize] = useState(10)

  const [areaQ, setAreaQ] = useState('')
  const [areaStatus, setAreaStatus] = useState<StatusFilter>('')
  const [areaPage, setAreaPage] = useState(0)
  const [areaPageSize, setAreaPageSize] = useState(10)

  const [aisleQ, setAisleQ] = useState('')
  const [aisleStatus, setAisleStatus] = useState<StatusFilter>('')
  const [aislePage, setAislePage] = useState(0)
  const [aislePageSize, setAislePageSize] = useState(10)

  const [rackQ, setRackQ] = useState('')
  const [rackStatus, setRackStatus] = useState<StatusFilter>('')
  const [rackPage, setRackPage] = useState(0)
  const [rackPageSize, setRackPageSize] = useState(10)

  const [shelfQ, setShelfQ] = useState('')
  const [shelfStatus, setShelfStatus] = useState<StatusFilter>('')
  const [shelfPage, setShelfPage] = useState(0)
  const [shelfPageSize, setShelfPageSize] = useState(10)

  const [locQ, setLocQ] = useState('')
  const [locFilterStatus, setLocFilterStatus] = useState('')
  const [locPage, setLocPage] = useState(0)
  const [locPageSize, setLocPageSize] = useState(10)

  const selectedZone = zones.find((z) => z.id === selectedZoneId) || null
  const selectedArea = areas.find((a) => a.id === selectedAreaId) || null
  const selectedAisle = aisles.find((a) => a.id === selectedAisleId) || null
  const selectedRack = racks.find((r) => r.id === selectedRackId) || null
  const selectedShelf = shelves.find((s) => s.id === selectedShelfId) || null

  const filteredZones = useMemo(() => {
    return zones.filter((z) => {
      if (zoneStatus === 'true' && !z.active) return false
      if (zoneStatus === 'false' && z.active) return false
      return matchesSearch(z.code, z.name, z.zoneType)(zoneQ)
    })
  }, [zones, zoneQ, zoneStatus])

  const filteredAreas = useMemo(() => {
    return areas.filter((a) => {
      if (areaStatus === 'true' && !a.active) return false
      if (areaStatus === 'false' && a.active) return false
      return matchesSearch(a.code, a.name)(areaQ)
    })
  }, [areas, areaQ, areaStatus])

  const filteredAisles = useMemo(() => {
    return aisles.filter((a) => {
      if (aisleStatus === 'true' && !a.active) return false
      if (aisleStatus === 'false' && a.active) return false
      return matchesSearch(a.code, a.name)(aisleQ)
    })
  }, [aisles, aisleQ, aisleStatus])

  const filteredRacks = useMemo(() => {
    return racks.filter((r) => {
      if (rackStatus === 'true' && !r.active) return false
      if (rackStatus === 'false' && r.active) return false
      return matchesSearch(r.code, r.name)(rackQ)
    })
  }, [racks, rackQ, rackStatus])

  const filteredShelves = useMemo(() => {
    return shelves.filter((s) => {
      if (shelfStatus === 'true' && !s.active) return false
      if (shelfStatus === 'false' && s.active) return false
      return matchesSearch(s.code, s.name, s.levelNo != null ? String(s.levelNo) : '')(shelfQ)
    })
  }, [shelves, shelfQ, shelfStatus])

  const filteredLocations = useMemo(() => {
    return locations.filter((l) => {
      if (locFilterStatus && l.status !== locFilterStatus) return false
      return matchesSearch(l.code, l.fullCode, l.barcode, l.locationType, l.name)(locQ)
    })
  }, [locations, locQ, locFilterStatus])

  useEffect(() => setZonePage(0), [zoneQ, zoneStatus, zonePageSize])
  useEffect(() => setAreaPage(0), [areaQ, areaStatus, areaPageSize, selectedZoneId])
  useEffect(() => setAislePage(0), [aisleQ, aisleStatus, aislePageSize, selectedAreaId])
  useEffect(() => setRackPage(0), [rackQ, rackStatus, rackPageSize, selectedAisleId])
  useEffect(() => setShelfPage(0), [shelfQ, shelfStatus, shelfPageSize, selectedRackId])
  useEffect(() => setLocPage(0), [locQ, locFilterStatus, locPageSize, selectedShelfId])

  const pagedZones = useMemo(
    () => pageSlice(filteredZones, zonePage, zonePageSize),
    [filteredZones, zonePage, zonePageSize],
  )
  const pagedAreas = useMemo(
    () => pageSlice(filteredAreas, areaPage, areaPageSize),
    [filteredAreas, areaPage, areaPageSize],
  )
  const pagedAisles = useMemo(
    () => pageSlice(filteredAisles, aislePage, aislePageSize),
    [filteredAisles, aislePage, aislePageSize],
  )
  const pagedRacks = useMemo(
    () => pageSlice(filteredRacks, rackPage, rackPageSize),
    [filteredRacks, rackPage, rackPageSize],
  )
  const pagedShelves = useMemo(
    () => pageSlice(filteredShelves, shelfPage, shelfPageSize),
    [filteredShelves, shelfPage, shelfPageSize],
  )
  const pagedLocations = useMemo(
    () => pageSlice(filteredLocations, locPage, locPageSize),
    [filteredLocations, locPage, locPageSize],
  )

  const reloadRoot = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [w, sum, cap, z] = await Promise.all([
        warehousesApi.get(warehouseId),
        warehouseStructureApi.summary(warehouseId),
        warehouseStructureApi.capacity(warehouseId),
        warehouseStructureApi.listZones(warehouseId),
      ])
      setWarehouse(w)
      setSummary(sum)
      setCapacity(cap)
      setZones(z)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load warehouse structure'))
    } finally {
      setLoading(false)
    }
  }, [auth, warehouseId])

  useEffect(() => {
    void reloadRoot()
  }, [reloadRoot])

  useEffect(() => {
    if (!selectedZoneId) {
      setAreas([])
      setSelectedAreaId(null)
      setAisles([])
      setSelectedAisleId(null)
      setRacks([])
      setSelectedRackId(null)
      return
    }
    void warehouseStructureApi
      .listAreas(selectedZoneId)
      .then(setAreas)
      .catch((err) => toast.danger(auth.problemMessage(err, 'Failed to load storage areas')))
  }, [selectedZoneId, auth, toast])

  useEffect(() => {
    if (!selectedAreaId) {
      setAisles([])
      setSelectedAisleId(null)
      setRacks([])
      setSelectedRackId(null)
      setShelves([])
      setSelectedShelfId(null)
      return
    }
    void warehouseStructureApi
      .listAisles(selectedAreaId)
      .then(setAisles)
      .catch((err) => toast.danger(auth.problemMessage(err, 'Failed to load aisles')))
  }, [selectedAreaId, auth, toast])

  useEffect(() => {
    if (!selectedAisleId) {
      setRacks([])
      setSelectedRackId(null)
      setShelves([])
      setSelectedShelfId(null)
      return
    }
    void warehouseStructureApi
      .listRacks(selectedAisleId)
      .then(setRacks)
      .catch((err) => toast.danger(auth.problemMessage(err, 'Failed to load racks')))
  }, [selectedAisleId, auth, toast])

  useEffect(() => {
    if (!selectedRackId) {
      setShelves([])
      setSelectedShelfId(null)
      return
    }
    void warehouseStructureApi
      .listShelves(selectedRackId)
      .then(setShelves)
      .catch((err) => toast.danger(auth.problemMessage(err, 'Failed to load shelves')))
  }, [selectedRackId, auth, toast])

  useEffect(() => {
    if (!selectedShelfId) {
      setLocations([])
      return
    }
    void warehouseStructureApi
      .listLocationsByShelf(selectedShelfId)
      .then(setLocations)
      .catch((err) => toast.danger(auth.problemMessage(err, 'Failed to load locations')))
  }, [selectedShelfId, auth, toast])

  async function refreshSummary() {
    try {
      const [sum, cap] = await Promise.all([
        warehouseStructureApi.summary(warehouseId),
        warehouseStructureApi.capacity(warehouseId),
      ])
      setSummary(sum)
      setCapacity(cap)
    } catch {
      /* ignore */
    }
  }

  const allowedLocTypeOptions = useMemo(() => {
    const allowed = selectedZone
      ? LOCATION_TYPES_BY_ZONE[selectedZone.zoneType] ?? LOCATION_TYPE_OPTIONS.map((o) => o.value)
      : LOCATION_TYPE_OPTIONS.map((o) => o.value)
    return LOCATION_TYPE_OPTIONS.filter((o) => allowed.includes(o.value))
  }, [selectedZone])

  useEffect(() => {
    if (!allowedLocTypeOptions.some((o) => o.value === locType)) {
      setLocType(allowedLocTypeOptions[0]?.value ?? 'BIN')
    }
  }, [allowedLocTypeOptions, locType])

  function openCapacityEdit(loc: StorageLocation) {
    setCapacityEdit(loc)
    setEditWeight(loc.maxWeightKg != null ? String(loc.maxWeightKg) : '')
    setEditVolume(loc.maxVolumeM3 != null ? String(loc.maxVolumeM3) : '')
    setEditQty(loc.maxQty != null ? String(loc.maxQty) : '')
    setEditUsedWeight(String(loc.currentWeightKg ?? 0))
    setEditUsedVolume(String(loc.currentVolumeM3 ?? 0))
    setEditUsedQty(String(loc.currentQty ?? 0))
  }

  async function saveCapacityEdit() {
    if (!capacityEdit || !selectedShelfId) return
    setBusy(true)
    try {
      await warehouseStructureApi.updateLocation(capacityEdit.id, {
        locationType: capacityEdit.locationType,
        status: capacityEdit.status,
        maxWeightKg: parseOptionalNumber(editWeight),
        maxVolumeM3: parseOptionalNumber(editVolume),
        maxQty: parseOptionalInt(editQty),
      })
      if (capacityEdit.status === 'ACTIVE') {
        await warehouseStructureApi.adjustOccupancy(capacityEdit.id, {
          weightKg: parseOptionalNumber(editUsedWeight) ?? 0,
          volumeM3: parseOptionalNumber(editUsedVolume) ?? 0,
          qty: parseOptionalInt(editUsedQty) ?? 0,
          absolute: true,
        })
      }
      toast.success(`Capacity updated for ${capacityEdit.fullCode}`)
      setCapacityEdit(null)
      setLocations(await warehouseStructureApi.listLocationsByShelf(selectedShelfId))
      await refreshSummary()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Update capacity failed'))
    } finally {
      setBusy(false)
    }
  }

  async function toggleHold(loc: StorageLocation) {
    if (!selectedShelfId) return
    setBusy(true)
    try {
      if (loc.status === 'HOLD' || loc.status === 'BLOCKED') {
        await warehouseStructureApi.releaseLocation(loc.id)
        toast.success(`Released ${loc.fullCode}`)
      } else {
        await warehouseStructureApi.holdLocation(loc.id)
        toast.success(`Held ${loc.fullCode}`)
      }
      setLocations(await warehouseStructureApi.listLocationsByShelf(selectedShelfId))
      await refreshSummary()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Hold/release failed'))
    } finally {
      setBusy(false)
    }
  }

  function selectZone(id: string) {
    setSelectedZoneId(id)
    setSelectedAreaId(null)
    setSelectedAisleId(null)
    setSelectedRackId(null)
    setSelectedShelfId(null)
  }

  function selectArea(id: string) {
    setSelectedAreaId(id)
    setSelectedAisleId(null)
    setSelectedRackId(null)
    setSelectedShelfId(null)
  }

  function selectAisle(id: string) {
    setSelectedAisleId(id)
    setSelectedRackId(null)
    setSelectedShelfId(null)
  }

  function selectRack(id: string) {
    setSelectedRackId(id)
    setSelectedShelfId(null)
  }

  async function submitZone(event: FormEvent) {
    event.preventDefault()
    if (!zoneName.trim()) {
      toast.danger('Zone name is required')
      return
    }
    setSaving(true)
    try {
      const created = await warehouseStructureApi.createZone(warehouseId, {
        name: zoneName.trim(),
        zoneType,
        active: true,
      })
      toast.success(`Zone ${created.code} created`)
      setZoneName('')
      setZoneType('STORAGE')
      setZones(await warehouseStructureApi.listZones(warehouseId))
      selectZone(created.id)
      await refreshSummary()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Create zone failed'))
    } finally {
      setSaving(false)
    }
  }

  async function submitArea(event: FormEvent) {
    event.preventDefault()
    if (!selectedZoneId) return
    if (!areaName.trim()) {
      toast.danger('Storage area name is required')
      return
    }
    setSaving(true)
    try {
      const created = await warehouseStructureApi.createArea(selectedZoneId, {
        name: areaName.trim(),
        active: true,
      })
      toast.success(`Area ${created.code} created`)
      setAreaName('')
      setAreas(await warehouseStructureApi.listAreas(selectedZoneId))
      selectArea(created.id)
      await refreshSummary()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Create storage area failed'))
    } finally {
      setSaving(false)
    }
  }

  async function submitAisle(event: FormEvent) {
    event.preventDefault()
    if (!selectedAreaId) return
    if (!aisleName.trim()) {
      toast.danger('Aisle name is required')
      return
    }
    setSaving(true)
    try {
      const created = await warehouseStructureApi.createAisle(selectedAreaId, {
        name: aisleName.trim(),
        active: true,
      })
      toast.success(`Aisle ${created.code} created`)
      setAisleName('')
      setAisles(await warehouseStructureApi.listAisles(selectedAreaId))
      selectAisle(created.id)
      await refreshSummary()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Create aisle failed'))
    } finally {
      setSaving(false)
    }
  }

  async function submitRack(event: FormEvent) {
    event.preventDefault()
    if (!selectedAisleId) return
    if (!rackName.trim()) {
      toast.danger('Rack name is required')
      return
    }
    setSaving(true)
    try {
      const created = await warehouseStructureApi.createRack(selectedAisleId, {
        name: rackName.trim(),
        active: true,
      })
      toast.success(`Rack ${created.code} created`)
      setRackName('')
      setRacks(await warehouseStructureApi.listRacks(selectedAisleId))
      selectRack(created.id)
      await refreshSummary()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Create rack failed'))
    } finally {
      setSaving(false)
    }
  }

  async function submitShelf(event: FormEvent) {
    event.preventDefault()
    if (!selectedRackId) return
    if (!shelfName.trim()) {
      toast.danger('Shelf name is required')
      return
    }
    setSaving(true)
    try {
      const levelNo = shelfLevel.trim() ? Number(shelfLevel) : null
      const created = await warehouseStructureApi.createShelf(selectedRackId, {
        name: shelfName.trim(),
        levelNo: Number.isFinite(levelNo as number) ? levelNo : null,
        active: true,
      })
      toast.success(`Shelf ${created.code} created`)
      setShelfName('')
      setShelfLevel('')
      setShelves(await warehouseStructureApi.listShelves(selectedRackId))
      setSelectedShelfId(created.id)
      await refreshSummary()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Create shelf failed'))
    } finally {
      setSaving(false)
    }
  }

  async function submitLocation(event: FormEvent) {
    event.preventDefault()
    if (!selectedShelfId) return
    setSaving(true)
    try {
      const created = await warehouseStructureApi.createLocation(selectedShelfId, {
        locationType: locType,
        status: locStatus,
        maxWeightKg: parseOptionalNumber(locWeight),
        maxVolumeM3: parseOptionalNumber(locVolume),
        maxQty: parseOptionalInt(locQty),
      })
      toast.success(`Location ${created.fullCode} created`)
      setLocType('BIN')
      setLocStatus('ACTIVE')
      setLocWeight('')
      setLocVolume('')
      setLocQty('')
      setLocations(await warehouseStructureApi.listLocationsByShelf(selectedShelfId))
      await refreshSummary()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Create location failed'))
    } finally {
      setSaving(false)
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    setBusy(true)
    try {
      if (deleteTarget.kind === 'zone') {
        await warehouseStructureApi.removeZone(deleteTarget.id)
        if (selectedZoneId === deleteTarget.id) {
          setSelectedZoneId(null)
          setSelectedAreaId(null)
          setSelectedAisleId(null)
          setSelectedRackId(null)
          setSelectedShelfId(null)
        }
        setZones(await warehouseStructureApi.listZones(warehouseId))
      } else if (deleteTarget.kind === 'area') {
        await warehouseStructureApi.removeArea(deleteTarget.id)
        if (selectedAreaId === deleteTarget.id) {
          setSelectedAreaId(null)
          setSelectedAisleId(null)
          setSelectedRackId(null)
          setSelectedShelfId(null)
        }
        if (selectedZoneId) setAreas(await warehouseStructureApi.listAreas(selectedZoneId))
      } else if (deleteTarget.kind === 'aisle') {
        await warehouseStructureApi.removeAisle(deleteTarget.id)
        if (selectedAisleId === deleteTarget.id) {
          setSelectedAisleId(null)
          setSelectedRackId(null)
          setSelectedShelfId(null)
        }
        if (selectedAreaId) setAisles(await warehouseStructureApi.listAisles(selectedAreaId))
      } else if (deleteTarget.kind === 'rack') {
        await warehouseStructureApi.removeRack(deleteTarget.id)
        if (selectedRackId === deleteTarget.id) {
          setSelectedRackId(null)
          setSelectedShelfId(null)
        }
        if (selectedAisleId) setRacks(await warehouseStructureApi.listRacks(selectedAisleId))
      } else if (deleteTarget.kind === 'shelf') {
        await warehouseStructureApi.removeShelf(deleteTarget.id)
        if (selectedShelfId === deleteTarget.id) setSelectedShelfId(null)
        if (selectedRackId) setShelves(await warehouseStructureApi.listShelves(selectedRackId))
      } else {
        await warehouseStructureApi.removeLocation(deleteTarget.id)
        if (selectedShelfId) {
          setLocations(await warehouseStructureApi.listLocationsByShelf(selectedShelfId))
        }
      }
      toast.success('Deleted')
      setDeleteTarget(null)
      await refreshSummary()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Delete failed'))
      setDeleteTarget(null)
    } finally {
      setBusy(false)
    }
  }

  const deleteAction = useCallback(
    (target: DeleteTarget) =>
      canManage ? (
        <TableActions>
          <button
            type="button"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition-colors hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
            title={`Delete ${target.label}`}
            aria-label={`Delete ${target.label}`}
            onClick={(e) => {
              e.stopPropagation()
              setDeleteTarget(target)
            }}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </TableActions>
      ) : null,
    [canManage],
  )

  const zoneColumns = useMemo<ColumnDef<StorageZone, unknown>[]>(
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
        accessorKey: 'zoneType',
        header: 'Type',
        cell: ({ row }) => <Badge variant="outline">{row.original.zoneType}</Badge>,
      },
      {
        id: 'status',
        header: 'Status',
        cell: ({ row }) => (
          <StatusBadge status={row.original.active ? 'ACTIVE' : 'INACTIVE'} />
        ),
      },
      {
        id: 'actions',
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) =>
          deleteAction({ kind: 'zone', id: row.original.id, label: row.original.code }),
      },
    ],
    [deleteAction],
  )

  const areaColumns = useMemo<ColumnDef<StorageArea, unknown>[]>(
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
        id: 'status',
        header: 'Status',
        cell: ({ row }) => (
          <StatusBadge status={row.original.active ? 'ACTIVE' : 'INACTIVE'} />
        ),
      },
      {
        id: 'actions',
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) =>
          deleteAction({ kind: 'area', id: row.original.id, label: row.original.code }),
      },
    ],
    [deleteAction],
  )

  const aisleColumns = useMemo<ColumnDef<StorageAisle, unknown>[]>(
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
        id: 'status',
        header: 'Status',
        cell: ({ row }) => (
          <StatusBadge status={row.original.active ? 'ACTIVE' : 'INACTIVE'} />
        ),
      },
      {
        id: 'actions',
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) =>
          deleteAction({ kind: 'aisle', id: row.original.id, label: row.original.code }),
      },
    ],
    [deleteAction],
  )

  const rackColumns = useMemo<ColumnDef<StorageRack, unknown>[]>(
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
        id: 'status',
        header: 'Status',
        cell: ({ row }) => (
          <StatusBadge status={row.original.active ? 'ACTIVE' : 'INACTIVE'} />
        ),
      },
      {
        id: 'actions',
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) =>
          deleteAction({ kind: 'rack', id: row.original.id, label: row.original.code }),
      },
    ],
    [deleteAction],
  )

  const shelfColumns = useMemo<ColumnDef<StorageShelf, unknown>[]>(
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
        accessorKey: 'levelNo',
        header: 'Level',
        cell: ({ row }) => row.original.levelNo ?? '—',
      },
      {
        id: 'status',
        header: 'Status',
        cell: ({ row }) => (
          <StatusBadge status={row.original.active ? 'ACTIVE' : 'INACTIVE'} />
        ),
      },
      {
        id: 'actions',
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) =>
          deleteAction({ kind: 'shelf', id: row.original.id, label: row.original.code }),
      },
    ],
    [deleteAction],
  )

  const locationColumns = useMemo<ColumnDef<StorageLocation, unknown>[]>(
    () => [
      {
        accessorKey: 'fullCode',
        header: 'Full code',
        cell: ({ row }) => (
          <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{row.original.fullCode}</code>
        ),
      },
      {
        accessorKey: 'barcode',
        header: 'Barcode',
        cell: ({ row }) => (
          <span className="text-muted-foreground">{row.original.barcode || '—'}</span>
        ),
      },
      {
        accessorKey: 'locationType',
        header: 'Type',
        cell: ({ row }) => <Badge variant="outline">{row.original.locationType}</Badge>,
      },
      {
        id: 'capacity',
        header: 'Capacity / used',
        cell: ({ row }) => {
          const loc = row.original
          const caps = [
            loc.maxWeightKg != null ? `${loc.maxWeightKg} kg` : null,
            loc.maxVolumeM3 != null ? `${loc.maxVolumeM3} m³` : null,
            loc.maxQty != null ? `${loc.maxQty} qty` : null,
          ].filter(Boolean)
          return (
            <span className="text-xs text-muted-foreground">
              {caps.length ? caps.join(' · ') : '—'}
              <br />
              used {loc.currentWeightKg ?? 0}kg / {loc.currentVolumeM3 ?? 0}m³ /{' '}
              {loc.currentQty ?? 0}qty
            </span>
          )
        },
      },
      {
        accessorKey: 'status',
        header: 'Status',
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        id: 'actions',
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) =>
          canManage ? (
            <TableActions>
              {['DAMAGED', 'QUARANTINE', 'TRANSIT', 'STAGING'].includes(
                row.original.locationType,
              ) ||
              row.original.status === 'HOLD' ||
              row.original.status === 'BLOCKED' ? (
                <button
                  type="button"
                  className="inline-flex h-8 items-center justify-center rounded-md border border-border bg-card px-2 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:bg-accent hover:text-accent-foreground"
                  title={
                    row.original.status === 'HOLD' || row.original.status === 'BLOCKED'
                      ? 'Release'
                      : 'Hold'
                  }
                  onClick={(e) => {
                    e.stopPropagation()
                    void toggleHold(row.original)
                  }}
                >
                  {row.original.status === 'HOLD' || row.original.status === 'BLOCKED'
                    ? 'Release'
                    : 'Hold'}
                </button>
              ) : null}
              <button
                type="button"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition-colors hover:border-primary/40 hover:bg-accent hover:text-accent-foreground"
                title={`Edit capacity ${row.original.fullCode}`}
                aria-label={`Edit capacity ${row.original.fullCode}`}
                onClick={(e) => {
                  e.stopPropagation()
                  openCapacityEdit(row.original)
                }}
              >
                <Pencil className="h-4 w-4" />
              </button>
              <button
                type="button"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition-colors hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
                title={`Delete ${row.original.fullCode}`}
                aria-label={`Delete ${row.original.fullCode}`}
                onClick={(e) => {
                  e.stopPropagation()
                  setDeleteTarget({
                    kind: 'location',
                    id: row.original.id,
                    label: row.original.fullCode,
                  })
                }}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </TableActions>
          ) : null,
      },
    ],
    [canManage],
  )

  if (loading) return <LoadingState />
  if (error || !warehouse) {
    return (
      <ErrorState title="Structure unavailable" message={error || 'Not found'}>
        <Button variant="secondary" type="button" onClick={() => void reloadRoot()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  const statusFilterOptions = [
    { value: '', label: 'Any status' },
    { value: 'true', label: 'Active' },
    { value: 'false', label: 'Inactive' },
  ]

  return (
    <div className="grid gap-6">
      <BackNav to={`/warehouses/${warehouse.id}`} label={warehouse.name} />
      <PageHeader
        title="Storage structure"
        subtitle={`${warehouse.code} — codes are auto-generated (Z01 → A01 → AIS01 → R01 → S01 → B01)`}
      >
        <Link to={`/warehouses/${warehouse.id}/map`}>
          <Button type="button" variant="secondary">
            Floor map
          </Button>
        </Link>
      </PageHeader>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {[
          { label: 'Zones', value: summary?.zones ?? 0 },
          { label: 'Areas', value: summary?.areas ?? 0 },
          { label: 'Aisles', value: summary?.aisles ?? 0 },
          { label: 'Racks', value: summary?.racks ?? 0 },
          { label: 'Shelves', value: summary?.shelves ?? 0 },
          { label: 'Locations', value: summary?.locations ?? 0 },
        ].map((item) => (
          <div key={item.label} className="rounded-lg border border-border px-4 py-3">
            <p className="text-xs text-muted-foreground">{item.label}</p>
            <p className="mt-1 text-2xl font-semibold tracking-tight">{item.value}</p>
          </div>
        ))}
      </div>

      <SectionCard
        title="Capacity utilization"
        description="Live occupancy and configured caps vs warehouse storage capacity (m³)."
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-border px-4 py-3">
            <p className="text-xs text-muted-foreground">Live utilization</p>
            <p className="mt-1 text-xl font-semibold tracking-tight">
              {capacity?.liveVolumeUtilizationPct != null
                ? `${capacity.liveVolumeUtilizationPct}%`
                : '—'}
            </p>
          </div>
          <div className="rounded-lg border border-border px-4 py-3">
            <p className="text-xs text-muted-foreground">Used volume</p>
            <p className="mt-1 text-xl font-semibold tracking-tight">
              {capacity ? `${capacity.usedVolumeM3} m³` : '—'}
            </p>
          </div>
          <div className="rounded-lg border border-border px-4 py-3">
            <p className="text-xs text-muted-foreground">Configured utilization</p>
            <p className="mt-1 text-xl font-semibold tracking-tight">
              {capacity?.volumeUtilizationPct != null
                ? `${capacity.volumeUtilizationPct}%`
                : '—'}
            </p>
          </div>
          <div className="rounded-lg border border-border px-4 py-3">
            <p className="text-xs text-muted-foreground">Used weight / qty</p>
            <p className="mt-1 text-xl font-semibold tracking-tight">
              {capacity
                ? `${capacity.usedWeightKg} kg · ${capacity.usedQty} qty`
                : '—'}
            </p>
          </div>
        </div>
        {capacity?.alerts?.length ? (
          <ul className="mt-3 grid gap-2">
            {capacity.alerts.map((alert) => (
              <li
                key={alert.code}
                className={cn(
                  'rounded-md border px-3 py-2 text-sm',
                  alert.severity === 'CRITICAL' &&
                    'border-destructive/40 bg-destructive/10 text-destructive',
                  alert.severity === 'WARN' &&
                    'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200',
                  alert.severity === 'INFO' && 'border-border bg-muted/40 text-muted-foreground',
                )}
              >
                <span className="font-medium">{alert.severity}</span>
                <span className="mx-2 text-muted-foreground">·</span>
                {alert.message}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">No capacity alerts.</p>
        )}
      </SectionCard>

      <nav
        className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground"
        aria-label="Structure path"
      >
        <span className="font-medium text-foreground">{warehouse.code}</span>
        {selectedZone ? (
          <>
            <ChevronRight className="h-3.5 w-3.5" />
            <button
              type="button"
              className="hover:text-foreground"
              onClick={() => {
                setSelectedAreaId(null)
                setSelectedAisleId(null)
                setSelectedRackId(null)
                setSelectedShelfId(null)
              }}
            >
              {selectedZone.code}
            </button>
          </>
        ) : null}
        {selectedArea ? (
          <>
            <ChevronRight className="h-3.5 w-3.5" />
            <button
              type="button"
              className="hover:text-foreground"
              onClick={() => {
                setSelectedAisleId(null)
                setSelectedRackId(null)
                setSelectedShelfId(null)
              }}
            >
              {selectedArea.code}
            </button>
          </>
        ) : null}
        {selectedAisle ? (
          <>
            <ChevronRight className="h-3.5 w-3.5" />
            <button
              type="button"
              className="hover:text-foreground"
              onClick={() => {
                setSelectedRackId(null)
                setSelectedShelfId(null)
              }}
            >
              {selectedAisle.code}
            </button>
          </>
        ) : null}
        {selectedRack ? (
          <>
            <ChevronRight className="h-3.5 w-3.5" />
            <button
              type="button"
              className="hover:text-foreground"
              onClick={() => setSelectedShelfId(null)}
            >
              {selectedRack.code}
            </button>
          </>
        ) : null}
        {selectedShelf ? (
          <>
            <ChevronRight className="h-3.5 w-3.5" />
            <span className="text-foreground">{selectedShelf.code}</span>
          </>
        ) : null}
      </nav>

      <div className="grid gap-6 xl:grid-cols-2">
        <SectionCard
          title="1. Zones"
          description="Name only — code is generated (Z01, Z02…)."
          headerAction={
            <span className="text-xs text-muted-foreground">
              {filteredZones.length}/{zones.length}
            </span>
          }
        >
          {canManage ? (
            <form
              onSubmit={submitZone}
              className="flex flex-col gap-2 sm:flex-row sm:items-end"
            >
              <Field label="Name" htmlFor="zone-name" className="min-w-0 flex-1">
                <Input
                  id="zone-name"
                  value={zoneName}
                  onChange={(e) => setZoneName(e.target.value)}
                  placeholder="e.g. Storage A"
                />
              </Field>
              <Field label="Type" htmlFor="zone-type" className="sm:w-40">
                <Select
                  id="zone-type"
                  value={zoneType}
                  onChange={(e) => setZoneType(e.target.value)}
                  options={[...ZONE_TYPE_OPTIONS]}
                />
              </Field>
              <Button type="submit" loading={saving} className="sm:shrink-0">
                Add zone
              </Button>
            </form>
          ) : null}

          <FilterToolbar
            search={zoneQ}
            onSearchChange={setZoneQ}
            searchPlaceholder="Filter zones…"
            isFiltered={Boolean(zoneQ.trim() || zoneStatus)}
            onReset={() => {
              setZoneQ('')
              setZoneStatus('')
            }}
          >
            <FilterSelect
              value={zoneStatus}
              onValueChange={(v) => setZoneStatus(v as StatusFilter)}
              options={statusFilterOptions}
              placeholder="Status"
              aria-label="Zone status"
            />
          </FilterToolbar>

          <DataTable
            columns={zoneColumns}
            data={pagedZones}
            emptyTitle="No zones"
            emptyMessage="Add a zone name to start the structure."
            onRowClick={(row) => selectZone(row.id)}
            className={cn('[&_tbody_tr]:cursor-pointer')}
          />
          {filteredZones.length > 0 ? (
            <Pagination
              page={zonePage + 1}
              totalPages={Math.max(1, Math.ceil(filteredZones.length / zonePageSize))}
              totalItems={filteredZones.length}
              pageSize={zonePageSize}
              onPageChange={(oneBased) => setZonePage(oneBased - 1)}
              onPageSizeChange={(size) => {
                setZonePageSize(size)
                setZonePage(0)
              }}
            />
          ) : null}
          {selectedZoneId ? (
            <p className="text-xs text-muted-foreground">
              Selected: <code className="text-foreground">{selectedZone?.code}</code>
            </p>
          ) : null}
        </SectionCard>

        <SectionCard
          title="2. Storage areas"
          description={
            selectedZone
              ? `Inside ${selectedZone.code} — code auto (A01…)`
              : 'Select a zone first.'
          }
          headerAction={
            <span className="text-xs text-muted-foreground">
              {filteredAreas.length}/{areas.length}
            </span>
          }
        >
          {!selectedZoneId ? (
            <p className="text-sm text-muted-foreground">Choose a zone in the left table.</p>
          ) : (
            <>
              {canManage ? (
                <form
                  onSubmit={submitArea}
                  className="flex flex-col gap-2 sm:flex-row sm:items-end"
                >
                  <Field label="Name" htmlFor="area-name" className="min-w-0 flex-1">
                    <Input
                      id="area-name"
                      value={areaName}
                      onChange={(e) => setAreaName(e.target.value)}
                      placeholder="e.g. Area North"
                    />
                  </Field>
                  <Button type="submit" loading={saving} className="sm:shrink-0">
                    Add area
                  </Button>
                </form>
              ) : null}

              <FilterToolbar
                search={areaQ}
                onSearchChange={setAreaQ}
                searchPlaceholder="Filter areas…"
                isFiltered={Boolean(areaQ.trim() || areaStatus)}
                onReset={() => {
                  setAreaQ('')
                  setAreaStatus('')
                }}
              >
                <FilterSelect
                  value={areaStatus}
                  onValueChange={(v) => setAreaStatus(v as StatusFilter)}
                  options={statusFilterOptions}
                  placeholder="Status"
                  aria-label="Area status"
                />
              </FilterToolbar>

              <DataTable
                columns={areaColumns}
                data={pagedAreas}
                emptyTitle="No storage areas"
                emptyMessage="Add a storage area inside this zone."
                onRowClick={(row) => selectArea(row.id)}
                className="[&_tbody_tr]:cursor-pointer"
              />
              {filteredAreas.length > 0 ? (
                <Pagination
                  page={areaPage + 1}
                  totalPages={Math.max(1, Math.ceil(filteredAreas.length / areaPageSize))}
                  totalItems={filteredAreas.length}
                  pageSize={areaPageSize}
                  onPageChange={(oneBased) => setAreaPage(oneBased - 1)}
                  onPageSizeChange={(size) => {
                    setAreaPageSize(size)
                    setAreaPage(0)
                  }}
                />
              ) : null}
              {selectedAreaId ? (
                <p className="text-xs text-muted-foreground">
                  Selected: <code className="text-foreground">{selectedArea?.code}</code>
                </p>
              ) : null}
            </>
          )}
        </SectionCard>

        <SectionCard
          title="3. Aisles"
          description={
            selectedArea
              ? `Inside ${selectedArea.code} — code auto (AIS01…)`
              : 'Select a storage area first.'
          }
          headerAction={
            <span className="text-xs text-muted-foreground">
              {filteredAisles.length}/{aisles.length}
            </span>
          }
        >
          {!selectedAreaId ? (
            <p className="text-sm text-muted-foreground">Choose a storage area in the table above.</p>
          ) : (
            <>
              {canManage ? (
                <form
                  onSubmit={submitAisle}
                  className="flex flex-col gap-2 sm:flex-row sm:items-end"
                >
                  <Field label="Name" htmlFor="aisle-name" className="min-w-0 flex-1">
                    <Input
                      id="aisle-name"
                      value={aisleName}
                      onChange={(e) => setAisleName(e.target.value)}
                      placeholder="e.g. Aisle 01"
                    />
                  </Field>
                  <Button type="submit" loading={saving} className="sm:shrink-0">
                    Add aisle
                  </Button>
                </form>
              ) : null}

              <FilterToolbar
                search={aisleQ}
                onSearchChange={setAisleQ}
                searchPlaceholder="Filter aisles…"
                isFiltered={Boolean(aisleQ.trim() || aisleStatus)}
                onReset={() => {
                  setAisleQ('')
                  setAisleStatus('')
                }}
              >
                <FilterSelect
                  value={aisleStatus}
                  onValueChange={(v) => setAisleStatus(v as StatusFilter)}
                  options={statusFilterOptions}
                  placeholder="Status"
                  aria-label="Aisle status"
                />
              </FilterToolbar>

              <DataTable
                columns={aisleColumns}
                data={pagedAisles}
                emptyTitle="No aisles"
                emptyMessage="Add an aisle inside this storage area."
                onRowClick={(row) => selectAisle(row.id)}
                className="[&_tbody_tr]:cursor-pointer"
              />
              {filteredAisles.length > 0 ? (
                <Pagination
                  page={aislePage + 1}
                  totalPages={Math.max(1, Math.ceil(filteredAisles.length / aislePageSize))}
                  totalItems={filteredAisles.length}
                  pageSize={aislePageSize}
                  onPageChange={(oneBased) => setAislePage(oneBased - 1)}
                  onPageSizeChange={(size) => {
                    setAislePageSize(size)
                    setAislePage(0)
                  }}
                />
              ) : null}
              {selectedAisleId ? (
                <p className="text-xs text-muted-foreground">
                  Selected: <code className="text-foreground">{selectedAisle?.code}</code>
                </p>
              ) : null}
            </>
          )}
        </SectionCard>

        <SectionCard
          title="4. Racks"
          description={
            selectedAisle
              ? `Inside ${selectedAisle.code} — code auto (R01…)`
              : 'Select an aisle first.'
          }
          headerAction={
            <span className="text-xs text-muted-foreground">
              {filteredRacks.length}/{racks.length}
            </span>
          }
        >
          {!selectedAisleId ? (
            <p className="text-sm text-muted-foreground">Choose an aisle in the table above.</p>
          ) : (
            <>
              {canManage ? (
                <form
                  onSubmit={submitRack}
                  className="flex flex-col gap-2 sm:flex-row sm:items-end"
                >
                  <Field label="Name" htmlFor="rack-name" className="min-w-0 flex-1">
                    <Input
                      id="rack-name"
                      value={rackName}
                      onChange={(e) => setRackName(e.target.value)}
                      placeholder="e.g. Rack 01"
                    />
                  </Field>
                  <Button type="submit" loading={saving} className="sm:shrink-0">
                    Add rack
                  </Button>
                </form>
              ) : null}

              <FilterToolbar
                search={rackQ}
                onSearchChange={setRackQ}
                searchPlaceholder="Filter racks…"
                isFiltered={Boolean(rackQ.trim() || rackStatus)}
                onReset={() => {
                  setRackQ('')
                  setRackStatus('')
                }}
              >
                <FilterSelect
                  value={rackStatus}
                  onValueChange={(v) => setRackStatus(v as StatusFilter)}
                  options={statusFilterOptions}
                  placeholder="Status"
                  aria-label="Rack status"
                />
              </FilterToolbar>

              <DataTable
                columns={rackColumns}
                data={pagedRacks}
                emptyTitle="No racks"
                emptyMessage="Add racks inside this aisle."
                onRowClick={(row) => selectRack(row.id)}
                className="[&_tbody_tr]:cursor-pointer"
              />
              {filteredRacks.length > 0 ? (
                <Pagination
                  page={rackPage + 1}
                  totalPages={Math.max(1, Math.ceil(filteredRacks.length / rackPageSize))}
                  totalItems={filteredRacks.length}
                  pageSize={rackPageSize}
                  onPageChange={(oneBased) => setRackPage(oneBased - 1)}
                  onPageSizeChange={(size) => {
                    setRackPageSize(size)
                    setRackPage(0)
                  }}
                />
              ) : null}
              {selectedRackId ? (
                <p className="text-xs text-muted-foreground">
                  Selected: <code className="text-foreground">{selectedRack?.code}</code>
                </p>
              ) : null}
            </>
          )}
        </SectionCard>

        <SectionCard
          title="5. Shelves"
          description={
            selectedRack
              ? `Inside ${selectedRack.code} — code auto (S01…)`
              : 'Select a rack first.'
          }
          headerAction={
            <span className="text-xs text-muted-foreground">
              {filteredShelves.length}/{shelves.length}
            </span>
          }
        >
          {!selectedRackId ? (
            <p className="text-sm text-muted-foreground">Choose a rack to manage shelves.</p>
          ) : (
            <>
              {canManage ? (
                <form
                  onSubmit={submitShelf}
                  className="flex flex-col gap-2 sm:flex-row sm:items-end"
                >
                  <Field label="Name" htmlFor="shelf-name" className="min-w-0 flex-1">
                    <Input
                      id="shelf-name"
                      value={shelfName}
                      onChange={(e) => setShelfName(e.target.value)}
                      placeholder="e.g. Level 1"
                    />
                  </Field>
                  <Field label="Level" htmlFor="shelf-level" className="sm:w-24">
                    <Input
                      id="shelf-level"
                      type="number"
                      min={0}
                      value={shelfLevel}
                      onChange={(e) => setShelfLevel(e.target.value)}
                      placeholder="auto"
                    />
                  </Field>
                  <Button type="submit" loading={saving} className="sm:shrink-0">
                    Add shelf
                  </Button>
                </form>
              ) : null}

              <FilterToolbar
                search={shelfQ}
                onSearchChange={setShelfQ}
                searchPlaceholder="Filter shelves…"
                isFiltered={Boolean(shelfQ.trim() || shelfStatus)}
                onReset={() => {
                  setShelfQ('')
                  setShelfStatus('')
                }}
              >
                <FilterSelect
                  value={shelfStatus}
                  onValueChange={(v) => setShelfStatus(v as StatusFilter)}
                  options={statusFilterOptions}
                  placeholder="Status"
                  aria-label="Shelf status"
                />
              </FilterToolbar>

              <DataTable
                columns={shelfColumns}
                data={pagedShelves}
                emptyTitle="No shelves"
                emptyMessage="Add shelf levels on this rack."
                onRowClick={(row) => setSelectedShelfId(row.id)}
                className="[&_tbody_tr]:cursor-pointer"
              />
              {filteredShelves.length > 0 ? (
                <Pagination
                  page={shelfPage + 1}
                  totalPages={Math.max(1, Math.ceil(filteredShelves.length / shelfPageSize))}
                  totalItems={filteredShelves.length}
                  pageSize={shelfPageSize}
                  onPageChange={(oneBased) => setShelfPage(oneBased - 1)}
                  onPageSizeChange={(size) => {
                    setShelfPageSize(size)
                    setShelfPage(0)
                  }}
                />
              ) : null}
            </>
          )}
        </SectionCard>

        <SectionCard
          title="6. Bins / locations"
          description={
            selectedShelf
              ? `On ${selectedShelf.code} — code/barcode auto (…-B01, LOC-#####)`
              : 'Select a shelf first.'
          }
          headerAction={
            <span className="text-xs text-muted-foreground">
              {filteredLocations.length}/{locations.length}
            </span>
          }
        >
          {!selectedShelfId ? (
            <p className="text-sm text-muted-foreground">
              Choose a shelf to add bins (inventory will live here).
            </p>
          ) : (
            <>
              {canManage ? (
                <form
                  onSubmit={submitLocation}
                  className="flex flex-nowrap items-end gap-2 overflow-x-auto"
                >
                  <Field label="Type" htmlFor="loc-type" className="min-w-[8rem] shrink-0">
                    <Select
                      id="loc-type"
                      value={locType}
                      onChange={(e) => setLocType(e.target.value)}
                      options={[...allowedLocTypeOptions]}
                    />
                  </Field>
                  <Field label="Status" htmlFor="loc-status" className="min-w-[8rem] shrink-0">
                    <Select
                      id="loc-status"
                      value={locStatus}
                      onChange={(e) => setLocStatus(e.target.value)}
                      options={[...LOCATION_STATUS_OPTIONS]}
                    />
                  </Field>
                  <Field label="Max kg" htmlFor="loc-weight" className="min-w-[6.5rem] shrink-0">
                    <Input
                      id="loc-weight"
                      type="number"
                      min={0}
                      step="any"
                      value={locWeight}
                      onChange={(e) => setLocWeight(e.target.value)}
                      placeholder="—"
                    />
                  </Field>
                  <Field label="Max m³" htmlFor="loc-volume" className="min-w-[6.5rem] shrink-0">
                    <Input
                      id="loc-volume"
                      type="number"
                      min={0}
                      step="any"
                      value={locVolume}
                      onChange={(e) => setLocVolume(e.target.value)}
                      placeholder="—"
                    />
                  </Field>
                  <Field label="Max qty" htmlFor="loc-qty" className="min-w-[6.5rem] shrink-0">
                    <Input
                      id="loc-qty"
                      type="number"
                      min={0}
                      step={1}
                      value={locQty}
                      onChange={(e) => setLocQty(e.target.value)}
                      placeholder="—"
                    />
                  </Field>
                  <Button type="submit" loading={saving} className="shrink-0">
                    Add bin
                  </Button>
                </form>
              ) : null}

              <FilterToolbar
                search={locQ}
                onSearchChange={setLocQ}
                searchPlaceholder="Filter by code, barcode…"
                isFiltered={Boolean(locQ.trim() || locFilterStatus)}
                onReset={() => {
                  setLocQ('')
                  setLocFilterStatus('')
                }}
              >
                <FilterSelect
                  value={locFilterStatus}
                  onValueChange={setLocFilterStatus}
                  options={[
                    { value: '', label: 'Any status' },
                    ...LOCATION_STATUS_OPTIONS.map((o) => ({
                      value: o.value,
                      label: o.label,
                    })),
                  ]}
                  placeholder="Status"
                  aria-label="Location status"
                />
              </FilterToolbar>

              <DataTable
                columns={locationColumns}
                data={pagedLocations}
                emptyTitle="No locations"
                emptyMessage="Add a bin — code and barcode are generated automatically."
              />
              {filteredLocations.length > 0 ? (
                <Pagination
                  page={locPage + 1}
                  totalPages={Math.max(1, Math.ceil(filteredLocations.length / locPageSize))}
                  totalItems={filteredLocations.length}
                  pageSize={locPageSize}
                  onPageChange={(oneBased) => setLocPage(oneBased - 1)}
                  onPageSizeChange={(size) => {
                    setLocPageSize(size)
                    setLocPage(0)
                  }}
                />
              ) : null}
            </>
          )}
        </SectionCard>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete ${deleteTarget?.kind ?? ''}?`}
        description={
          deleteTarget
            ? `Soft-delete ${deleteTarget.label}. Children must be removed first.`
            : ''
        }
        confirmLabel="Delete"
        danger
        confirmLoading={busy}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />

      <Dialog
        open={Boolean(capacityEdit)}
        title={`Capacity — ${capacityEdit?.fullCode ?? ''}`}
        confirmLabel="Save"
        confirmLoading={busy}
        onConfirm={() => void saveCapacityEdit()}
        onCancel={() => setCapacityEdit(null)}
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Max weight (kg)" htmlFor="edit-weight">
            <Input
              id="edit-weight"
              type="number"
              min={0}
              step="any"
              value={editWeight}
              onChange={(e) => setEditWeight(e.target.value)}
              placeholder="—"
            />
          </Field>
          <Field label="Max volume (m³)" htmlFor="edit-volume">
            <Input
              id="edit-volume"
              type="number"
              min={0}
              step="any"
              value={editVolume}
              onChange={(e) => setEditVolume(e.target.value)}
              placeholder="—"
            />
          </Field>
          <Field label="Max quantity" htmlFor="edit-qty">
            <Input
              id="edit-qty"
              type="number"
              min={0}
              step={1}
              value={editQty}
              onChange={(e) => setEditQty(e.target.value)}
              placeholder="—"
            />
          </Field>
          <Field label="Used weight (kg)" htmlFor="edit-used-weight">
            <Input
              id="edit-used-weight"
              type="number"
              min={0}
              step="any"
              value={editUsedWeight}
              onChange={(e) => setEditUsedWeight(e.target.value)}
            />
          </Field>
          <Field label="Used volume (m³)" htmlFor="edit-used-volume">
            <Input
              id="edit-used-volume"
              type="number"
              min={0}
              step="any"
              value={editUsedVolume}
              onChange={(e) => setEditUsedVolume(e.target.value)}
            />
          </Field>
          <Field label="Used quantity" htmlFor="edit-used-qty">
            <Input
              id="edit-used-qty"
              type="number"
              min={0}
              step={1}
              value={editUsedQty}
              onChange={(e) => setEditUsedQty(e.target.value)}
            />
          </Field>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Putaway is blocked when location is HOLD/BLOCKED/INACTIVE, or when used exceeds max.
        </p>
      </Dialog>
    </div>
  )
}

function parseOptionalNumber(value: string): number | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  const n = Number(trimmed)
  return Number.isFinite(n) ? n : null
}

function parseOptionalInt(value: string): number | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  const n = Number.parseInt(trimmed, 10)
  return Number.isFinite(n) ? n : null
}
