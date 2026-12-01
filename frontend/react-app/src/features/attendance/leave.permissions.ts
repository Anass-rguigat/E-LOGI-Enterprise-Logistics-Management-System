/**
 * Leave permission codes — must match backend Permissions.java.
 */
export const LeavePermissions = {
  READ: 'LEAVE_READ',
  READ_OWN: 'LEAVE_READ_OWN',
  REQUEST: 'LEAVE_REQUEST',
  APPROVE: 'LEAVE_APPROVE',
} as const

export type LeavePermission = (typeof LeavePermissions)[keyof typeof LeavePermissions]

export const LEAVE_SECTION_ANY = [
  LeavePermissions.READ,
  LeavePermissions.READ_OWN,
  LeavePermissions.REQUEST,
  LeavePermissions.APPROVE,
] as const

export const LEAVE_LIST_ANY = [
  LeavePermissions.READ,
  LeavePermissions.READ_OWN,
  LeavePermissions.APPROVE,
] as const

export const LEAVE_REQUEST_ANY = [
  LeavePermissions.REQUEST,
  LeavePermissions.READ_OWN,
  LeavePermissions.APPROVE,
] as const

export const LEAVE_APPROVE_ANY = [LeavePermissions.APPROVE] as const
