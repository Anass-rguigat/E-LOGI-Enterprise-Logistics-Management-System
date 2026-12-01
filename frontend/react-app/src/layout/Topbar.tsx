import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { LogOut, Menu, PanelLeftClose, PanelLeftOpen, UserRound } from 'lucide-react'
import { useAuth } from '@/core/auth/AuthContext'
import { ROUTE_TITLES } from '@/core/nav/nav.config'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Badge } from '@/components/ui/badge'

type Props = {
  onMenuToggle: () => void
  onCollapseToggle?: () => void
  collapsed?: boolean
}

function pageTitle(pathname: string): string {
  if (ROUTE_TITLES[pathname]) return ROUTE_TITLES[pathname]
  const match = Object.keys(ROUTE_TITLES)
    .filter((k) => pathname.startsWith(k) && k !== '/')
    .sort((a, b) => b.length - a.length)[0]
  return match ? ROUTE_TITLES[match] : 'Workspace'
}

export function Topbar({ onMenuToggle, onCollapseToggle, collapsed }: Props) {
  const auth = useAuth()
  const location = useLocation()
  const [busy, setBusy] = useState(false)

  async function onLogout() {
    setBusy(true)
    try {
      await auth.logout()
    } finally {
      setBusy(false)
    }
  }

  const initials = (() => {
    const name = auth.displayName || auth.user?.email || '?'
    const parts = name.trim().split(/\s+/).filter(Boolean)
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
    return name.slice(0, 2).toUpperCase()
  })()

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-card/95 px-3 backdrop-blur sm:px-4">
      <div className="flex items-center gap-1">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="lg:hidden"
          aria-label="Open navigation"
          onClick={onMenuToggle}
        >
          <Menu className="h-4 w-4" />
        </Button>
        {onCollapseToggle ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="hidden lg:inline-flex"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={onCollapseToggle}
          >
            {collapsed ? <PanelLeftOpen className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </Button>
        ) : null}
      </div>

      <div className="min-w-0 flex-1">
        <p className="truncate font-display text-sm font-semibold text-foreground">
          {pageTitle(location.pathname)}
        </p>
        {auth.user ? (
          <p className="truncate text-xs text-muted-foreground">
            {auth.displayName}
            {!auth.user.emailVerified ? (
              <Badge variant="warning" className="ml-2 align-middle">
                Email unverified
              </Badge>
            ) : null}
          </p>
        ) : null}
      </div>

      {auth.isAuthenticated ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="h-9 gap-2 px-2">
              <Avatar className="h-7 w-7">
                <AvatarFallback>{initials}</AvatarFallback>
              </Avatar>
              <span className="hidden max-w-40 truncate text-sm sm:inline">{auth.displayName}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>
              <div className="flex flex-col gap-0.5">
                <span>{auth.displayName}</span>
                <span className="text-xs font-normal text-muted-foreground">{auth.user?.email}</span>
                {auth.user?.roles?.[0] ? (
                  <span className="text-xs font-normal text-muted-foreground">{auth.user.roles[0]}</span>
                ) : null}
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link to="/profile">
                <UserRound className="h-4 w-4" />
                Profile
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              disabled={busy}
              onSelect={(e) => {
                e.preventDefault()
                void onLogout()
              }}
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <Link to="/login" className="text-sm font-medium text-primary hover:underline">
          Sign in
        </Link>
      )}
    </header>
  )
}
