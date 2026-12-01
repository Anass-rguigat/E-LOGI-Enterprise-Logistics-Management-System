import { Navigate } from 'react-router-dom'
import { LoadingState } from '../../shared/ui'
import { NoAccessPage } from '../access/NoAccessPage'
import { usePermissions } from '../../core/permissions/PermissionContext'
import {
  AttendancePermissions,
  ATTENDANCE_MY_ANY,
  ATTENDANCE_SECTION_ANY,
} from './attendance.permissions'
import { LeavePermissions, LEAVE_LIST_ANY } from './leave.permissions'

/** Prefer records for managers; otherwise employee self-service. */
export function AttendanceHomeRedirect() {
  const perms = usePermissions()

  if (!perms.loaded) {
    return (
      <div className="grid min-h-[40vh] place-items-center">
        <LoadingState label="Checking access…" />
      </div>
    )
  }

  if (!perms.hasAny(ATTENDANCE_SECTION_ANY)) {
    return <NoAccessPage />
  }
  if (perms.has(AttendancePermissions.READ)) {
    return <Navigate to="/attendance/records" replace />
  }
  if (perms.hasAny(ATTENDANCE_MY_ANY)) {
    return <Navigate to="/attendance/me" replace />
  }
  if (perms.has(AttendancePermissions.CREATE)) {
    return <Navigate to="/attendance/new" replace />
  }
  if (perms.has(AttendancePermissions.MANAGE_SHIFTS)) {
    return <Navigate to="/work-shifts" replace />
  }
  if (perms.hasAny(LEAVE_LIST_ANY) || perms.has(LeavePermissions.REQUEST)) {
    return <Navigate to="/leaves" replace />
  }
  return <NoAccessPage />
}
