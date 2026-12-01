/**
 * Attendance permission codes — must match backend Permissions.java.
 * UI gates are for visibility only; API @PreAuthorize is authoritative.
 */
import { LEAVE_SECTION_ANY } from './leave.permissions'

export const AttendancePermissions = {
  READ: 'ATTENDANCE_READ',
  READ_OWN: 'ATTENDANCE_READ_OWN',
  CHECK_IN: 'ATTENDANCE_CHECK_IN',
  CHECK_OUT: 'ATTENDANCE_CHECK_OUT',
  CREATE: 'ATTENDANCE_CREATE',
  UPDATE: 'ATTENDANCE_UPDATE',
  DELETE: 'ATTENDANCE_DELETE',
  MANAGE_SHIFTS: 'ATTENDANCE_MANAGE_SHIFTS',
  EXPORT: 'ATTENDANCE_EXPORT',
} as const

export type AttendancePermission =
  (typeof AttendancePermissions)[keyof typeof AttendancePermissions]

/** Any permission that should reveal the Attendance sidebar section. */
export const ATTENDANCE_SECTION_ANY = [
  AttendancePermissions.READ,
  AttendancePermissions.READ_OWN,
  AttendancePermissions.CHECK_IN,
  AttendancePermissions.CHECK_OUT,
  AttendancePermissions.CREATE,
  AttendancePermissions.UPDATE,
  AttendancePermissions.DELETE,
  AttendancePermissions.MANAGE_SHIFTS,
  AttendancePermissions.EXPORT,
  ...LEAVE_SECTION_ANY,
] as const

export const ATTENDANCE_MY_ANY = [
  AttendancePermissions.READ_OWN,
  AttendancePermissions.CHECK_IN,
  AttendancePermissions.CHECK_OUT,
] as const

export const ATTENDANCE_RECORDS_ANY = [AttendancePermissions.READ] as const

export const ATTENDANCE_MANUAL_ANY = [AttendancePermissions.CREATE] as const

export const ATTENDANCE_DETAIL_ANY = [
  AttendancePermissions.READ,
  AttendancePermissions.READ_OWN,
] as const

export const ATTENDANCE_EDIT_ANY = [AttendancePermissions.UPDATE] as const

export const ATTENDANCE_SHIFTS_ANY = [AttendancePermissions.MANAGE_SHIFTS] as const
