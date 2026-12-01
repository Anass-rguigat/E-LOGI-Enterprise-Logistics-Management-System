export const TaskPermissions = {
  READ: 'TASK_READ',
  CREATE: 'TASK_CREATE',
  ASSIGN: 'TASK_ASSIGN',
  EXECUTE: 'TASK_EXECUTE',
  CANCEL: 'TASK_CANCEL',
  DASHBOARD: 'TASK_DASHBOARD',
} as const

export const TASK_SECTION_ANY = [
  TaskPermissions.READ,
  TaskPermissions.CREATE,
  TaskPermissions.ASSIGN,
  TaskPermissions.EXECUTE,
  TaskPermissions.CANCEL,
  TaskPermissions.DASHBOARD,
] as const
