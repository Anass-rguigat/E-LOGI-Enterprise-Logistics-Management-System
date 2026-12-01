import { Fragment } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { ROUTE_TITLES } from '@/core/nav/nav.config'

function titleForSegment(fullPath: string, segment: string): string {
  if (ROUTE_TITLES[fullPath]) return ROUTE_TITLES[fullPath]
  if (/^[0-9a-f-]{8,}$/i.test(segment)) return 'Details'
  return segment.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

export function Breadcrumbs() {
  const location = useLocation()
  const parts = location.pathname.split('/').filter(Boolean)
  if (parts.length === 0) return null

  const crumbs = parts.map((part, index) => {
    const href = '/' + parts.slice(0, index + 1).join('/')
    return { href, label: titleForSegment(href, part) }
  })

  return (
    <nav aria-label="Breadcrumb" className="mb-3">
      <ol className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
        <li>
          <Link to="/dashboard" className="hover:text-foreground">
            Home
          </Link>
        </li>
        {crumbs.map((crumb) => (
          <Fragment key={crumb.href}>
            <li aria-hidden>
              <ChevronRight className="h-3 w-3" />
            </li>
            <li>
              {crumb.href === location.pathname ? (
                <span className="font-medium text-foreground" aria-current="page">
                  {crumb.label}
                </span>
              ) : (
                <Link to={crumb.href} className="hover:text-foreground">
                  {crumb.label}
                </Link>
              )}
            </li>
          </Fragment>
        ))}
      </ol>
    </nav>
  )
}
