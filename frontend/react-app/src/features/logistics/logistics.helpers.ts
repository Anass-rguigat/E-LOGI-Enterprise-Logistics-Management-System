import type { Employee, StorageLocation } from '../../core/api/page.types'
import type { LogisticsRequestLine, LogisticsTeam } from './logistics.api'

/** Teams for a warehouse (includes teams with no warehouse = org-wide). */
export function teamsForWarehouse(teams: LogisticsTeam[], warehouseId: string): LogisticsTeam[] {
  return teams.filter((t) => t.active && (!t.warehouseId || t.warehouseId === warehouseId))
}

export type LogisticsReadyIssue = { field: string; message: string }

export function locationOptionLabel(loc: StorageLocation): string {
  if (loc.code) return `${loc.code} — ${loc.name || loc.code}`
  return loc.id.slice(0, 8)
}

/** ACTIVE locations for selects; optionally hide one id (e.g. same as From). */
export function activeLocationOptions(
  locations: StorageLocation[],
  opts?: { excludeId?: string | null; placeholder?: string },
): { value: string; label: string }[] {
  const placeholder = opts?.placeholder ?? 'Select location'
  const rows = locations
    .filter((l) => l.status === 'ACTIVE')
    .filter((l) => !opts?.excludeId || l.id !== opts.excludeId)
    .map((l) => ({ value: l.id, label: locationOptionLabel(l) }))
  return [{ value: '', label: placeholder }, ...rows]
}

/**
 * Client-side readiness checks aligned with backend validate/approve rules.
 * Surfaces issues before the API call so operators can fix the draft.
 */
export function collectLogisticsReadyIssues(input: {
  fromLocationId?: string | null
  toLocationId?: string | null
  lines?: Array<{
    lineNo?: number
    fromLocationId?: string | null
    toLocationId?: string | null
  }>
  teamId?: string | null
  assigneeEmployeeId?: string | null
  scheduledAt?: string | null
  dueAt?: string | null
  requireSchedule?: boolean
  requireCrew?: boolean
  requireLines?: boolean
}): LogisticsReadyIssue[] {
  const issues: LogisticsReadyIssue[] = []
  const fromId = input.fromLocationId || ''
  const toId = input.toLocationId || ''

  if (!fromId) {
    issues.push({ field: 'fromLocationId', message: 'From location is required' })
  }
  if (!toId) {
    issues.push({ field: 'toLocationId', message: 'To location is required' })
  }
  if (fromId && toId && fromId === toId) {
    issues.push({
      field: 'toLocationId',
      message: 'From and to locations must differ — pick a different destination bin',
    })
  }

  const lines = input.lines || []
  if (input.requireLines !== false && lines.length === 0) {
    issues.push({
      field: 'lines',
      message: 'Add at least one product line before continuing',
    })
  }

  lines.forEach((line, index) => {
    const lineFrom = line.fromLocationId || fromId
    const lineTo = line.toLocationId || toId
    if (lineFrom && lineTo && lineFrom === lineTo) {
      const label = line.lineNo != null ? `Line ${line.lineNo}` : `Line ${index + 1}`
      issues.push({
        field: 'lines',
        message: `${label}: from and to locations must differ`,
      })
    }
  })

  if (input.requireCrew !== false && !input.teamId && !input.assigneeEmployeeId) {
    issues.push({
      field: 'assignment',
      message: 'Assign a logistics team and/or employee before continuing',
    })
  }

  if (input.requireSchedule !== false) {
    if (!input.scheduledAt || !input.dueAt) {
      issues.push({
        field: 'schedule',
        message: 'Scheduled start and due date are required',
      })
    } else {
      const start = new Date(input.scheduledAt)
      const due = new Date(input.dueAt)
      if (Number.isNaN(start.getTime()) || Number.isNaN(due.getTime())) {
        issues.push({ field: 'schedule', message: 'Scheduled and due must be valid dates' })
      } else if (due.getTime() < start.getTime()) {
        issues.push({
          field: 'schedule',
          message: 'Due must be on or after the scheduled start',
        })
      }
    }
  }

  return issues
}

export function effectiveLineLocations(
  line: Pick<LogisticsRequestLine, 'fromLocationId' | 'toLocationId'>,
  headerFrom: string | null | undefined,
  headerTo: string | null | undefined,
): { fromLocationId: string; toLocationId: string } {
  return {
    fromLocationId: line.fromLocationId || headerFrom || '',
    toLocationId: line.toLocationId || headerTo || '',
  }
}

/** Employees belonging to a logistics team (via members). */
export function employeesForTeam(
  employees: Employee[],
  team: LogisticsTeam | undefined,
): Employee[] {
  if (!team) return employees
  const memberIds = new Set(team.members.map((m) => m.employeeId))
  const inTeam = employees.filter((e) => memberIds.has(e.id))
  return inTeam.length > 0 ? inTeam : employees
}

export function employeeLabel(e: Employee, warehouseId?: string): string {
  const base = `${e.employeeNumber} — ${e.firstName} ${e.lastName}`
  if (!warehouseId || e.warehouseId === warehouseId) return base
  return `${base} (${e.warehouseCode || 'other WH'})`
}

export function toDatetimeLocalValue(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function validateLogisticsSchedule(scheduledAt: string, dueAt: string): string | null {
  if (!scheduledAt.trim()) return 'Scheduled start is required'
  if (!dueAt.trim()) return 'Due date/time is required'
  const start = new Date(scheduledAt)
  const due = new Date(dueAt)
  if (Number.isNaN(start.getTime()) || Number.isNaN(due.getTime())) {
    return 'Scheduled and due must be valid dates'
  }
  if (due.getTime() < start.getTime()) {
    return 'Due must be on or after the scheduled start'
  }
  return null
}
