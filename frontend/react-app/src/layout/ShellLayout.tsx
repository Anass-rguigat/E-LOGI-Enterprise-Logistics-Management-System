import { useEffect, useState } from 'react'
import { Outlet } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'
import { PageContainer } from '@/shared/components/PageContainer'
import { cn } from '@/lib/utils'

export function ShellLayout() {
  const [navOpen, setNavOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth > 1024) setNavOpen(false)
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  return (
    <div className="flex h-svh overflow-hidden bg-background">
      <div
        className={cn(
          'fixed inset-y-0 left-0 z-40 h-svh transition-transform duration-200 lg:static lg:z-auto lg:translate-x-0',
          navOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
        )}
      >
        <Sidebar onNavigate={() => setNavOpen(false)} collapsed={collapsed} />
      </div>

      {navOpen ? (
        <button
          type="button"
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          aria-label="Close navigation"
          onClick={() => setNavOpen(false)}
        />
      ) : null}

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <Topbar
          onMenuToggle={() => setNavOpen((v) => !v)}
          onCollapseToggle={() => setCollapsed((v) => !v)}
          collapsed={collapsed}
        />
        <main className="min-h-0 flex-1 overflow-y-auto">
          <PageContainer>
            <Outlet />
          </PageContainer>
        </main>
      </div>
    </div>
  )
}
