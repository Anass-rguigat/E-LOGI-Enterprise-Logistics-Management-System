import type { ReactNode } from 'react'
import { usePermissions } from './PermissionContext'

type Props = {
  /** Show children when the user has this single permission. */
  permission?: string
  /** Show children when the user has at least one of these. */
  any?: readonly string[]
  /** Show children when the user has every listed permission. */
  all?: readonly string[]
  children: ReactNode
  /** Optional fallback when denied (default: render nothing). */
  fallback?: ReactNode
}

/**
 * Component/action gate. Prefer this over inline perms.has() for UI visibility.
 * Does not replace route RequirePermission or backend authorization.
 */
export function Can({ permission, any: anyOf, all, children, fallback = null }: Props) {
  const perms = usePermissions()

  let allowed = true
  if (all?.length) {
    allowed = perms.hasAll(all)
  } else if (anyOf?.length) {
    allowed = perms.hasAny(anyOf)
  } else if (permission) {
    allowed = perms.has(permission)
  }

  return allowed ? <>{children}</> : <>{fallback}</>
}
