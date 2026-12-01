import { useEffect, useMemo, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { ChevronDown } from 'lucide-react'
import { NAV_GROUPS, SHELL_NAV, type NavItem } from '@/core/nav/nav.config'
import { usePermissions } from '@/core/permissions/PermissionContext'
import { ElogiMark } from '@/shared/components/ElogiMark'
import { cn } from '@/lib/utils'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'

type Props = {
  onNavigate?: () => void
  collapsed?: boolean
}

function pathMatches(itemPath: string, pathname: string, exact = false) {
  if (exact) return pathname === itemPath
  return pathname === itemPath || pathname.startsWith(`${itemPath}/`)
}

function isChildActive(item: NavItem, pathname: string) {
  if (!item.children?.length) return false
  return item.children.some((child) =>
    pathMatches(child.path, pathname, child.path === item.path),
  )
}

export function Sidebar({ onNavigate, collapsed = false }: Props) {
  const permissions = usePermissions()
  const location = useLocation()
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({})

  const visibleNav = useMemo(() => {
    return SHELL_NAV.map((item) => {
      if (!item.children?.length) return item
      const children = item.children.filter((child) => permissions.hasAny(child.permissions))
      return { ...item, children }
    }).filter((item) => {
      if (item.children) return item.children.length > 0
      return permissions.hasAny(item.permissions)
    })
  }, [permissions])

  useEffect(() => {
    setOpenGroups((prev) => {
      let changed = false
      const next = { ...prev }
      for (const item of visibleNav) {
        if (!item.children?.length) continue
        if (isChildActive(item, location.pathname) && next[item.path] !== true) {
          next[item.path] = true
          changed = true
        }
      }
      return changed ? next : prev
    })
  }, [location.pathname, visibleNav])

  function toggleGroup(path: string) {
    setOpenGroups((prev) => ({ ...prev, [path]: !prev[path] }))
  }

  function renderLink(item: NavItem, opts?: { exact?: boolean; nested?: boolean }) {
    const Icon = item.icon
    const exact = opts?.exact ?? false
    const nested = opts?.nested ?? false
    const link = (
      <NavLink
        to={item.path}
        end={exact}
        onClick={onNavigate}
        className={({ isActive }) =>
          cn(
            'flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors',
            collapsed && !nested && 'justify-center px-2',
            nested && 'py-1.5 pl-9 text-[13px]',
            isActive
              ? 'bg-sidebar-primary text-sidebar-primary-foreground'
              : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
          )
        }
      >
        <Icon className={cn('h-4 w-4 shrink-0', nested && 'h-3.5 w-3.5')} aria-hidden />
        {!collapsed || nested ? <span className="truncate">{item.label}</span> : null}
      </NavLink>
    )

    if (collapsed && !nested) {
      return (
        <Tooltip>
          <TooltipTrigger asChild>{link}</TooltipTrigger>
          <TooltipContent side="right">{item.label}</TooltipContent>
        </Tooltip>
      )
    }
    return link
  }

  function renderItem(item: NavItem) {
    if (!item.children?.length) {
      return <li key={item.path}>{renderLink(item)}</li>
    }

    const open = Boolean(openGroups[item.path])
    const ParentIcon = item.icon

    if (collapsed) {
      const first = item.children[0]
      return (
        <li key={item.path}>
          <Tooltip>
            <TooltipTrigger asChild>
              <NavLink
                to={first.path}
                onClick={onNavigate}
                className={({ isActive }) =>
                  cn(
                    'flex items-center justify-center rounded-md px-2 py-2 text-sm font-medium transition-colors',
                    isActive || isChildActive(item, location.pathname)
                      ? 'bg-sidebar-primary text-sidebar-primary-foreground'
                      : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
                  )
                }
              >
                <ParentIcon className="h-4 w-4 shrink-0" aria-hidden />
              </NavLink>
            </TooltipTrigger>
            <TooltipContent side="right">{item.label}</TooltipContent>
          </Tooltip>
        </li>
      )
    }

    return (
      <li key={item.path}>
        <button
          type="button"
          onClick={() => toggleGroup(item.path)}
          className={cn(
            'flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors',
            isChildActive(item, location.pathname)
              ? 'bg-sidebar-accent text-sidebar-accent-foreground'
              : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground',
          )}
          aria-expanded={open}
        >
          <ParentIcon className="h-4 w-4 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1 truncate text-left">{item.label}</span>
          <ChevronDown
            className={cn('h-4 w-4 shrink-0 transition-transform', open && 'rotate-180')}
            aria-hidden
          />
        </button>
        {open ? (
          <ul className="mt-0.5 space-y-0.5">
            {item.children.map((child) => (
              <li key={child.path}>
                {renderLink(child, {
                  exact: child.path === item.path,
                  nested: true,
                })}
              </li>
            ))}
          </ul>
        ) : null}
      </li>
    )
  }

  return (
    <aside
      className={cn(
        'flex h-svh flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground',
        collapsed ? 'w-[var(--sidebar-width-collapsed)]' : 'w-[var(--sidebar-width)]',
      )}
      aria-label="Main navigation"
    >
      <div
        className={cn(
          'flex shrink-0 items-center gap-2.5 border-b border-sidebar-border px-4 py-4',
          collapsed && 'justify-center px-2',
        )}
      >
        <ElogiMark className="h-8 w-8" />
        {!collapsed ? (
          <div className="min-w-0">
            <p className="font-display text-sm font-semibold tracking-wide">E-LOGI</p>
            <p className="truncate text-xs text-muted-foreground">Enterprise Logistics</p>
          </div>
        ) : null}
      </div>

      <TooltipProvider delayDuration={200}>
        <ScrollArea className="min-h-0 flex-1">
          <nav className="px-2 py-3">
            {NAV_GROUPS.map((group) => {
              const items = visibleNav.filter((item) => item.group === group.id)
              if (!items.length) return null
              return (
                <div key={group.id} className="mb-4">
                  {!collapsed ? (
                    <p className="mb-1 px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      {group.label}
                    </p>
                  ) : null}
                  <ul className="space-y-0.5">{items.map((item) => renderItem(item))}</ul>
                </div>
              )
            })}
          </nav>
        </ScrollArea>
      </TooltipProvider>
    </aside>
  )
}
