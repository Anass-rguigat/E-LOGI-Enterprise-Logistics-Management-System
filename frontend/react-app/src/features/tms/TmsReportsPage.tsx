import { Navigate } from 'react-router-dom'

/** Reports live on the Transport dashboard — keep URL for old bookmarks. */
export function TmsReportsPage() {
  return <Navigate to="/tms/dashboard" replace />
}
