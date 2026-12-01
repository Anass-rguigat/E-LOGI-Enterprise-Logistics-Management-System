import { useCallback, useRef, type CSSProperties, type MouseEvent } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { ElogiMark } from '@/shared/components/ElogiMark'
import { cn } from '@/lib/utils'
import loginBackdrop from '@/assets/background-login.png'

/**
 * login-page-08 cursor reveal:
 * blurred product backdrop + sharp layer masked to a circle that follows the pointer.
 */
function AuthBackdrop() {
  return (
    <>
      {/* Soft / blurred base (always visible) */}
      <img
        src={loginBackdrop}
        alt=""
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-30 size-full scale-[1.02] object-cover opacity-90 blur-[7px] saturate-[0.35]"
      />

      {/* Sharp layer — revealed only under the cursor via CSS mask */}
      <div
        className={cn(
          'pointer-events-none absolute inset-0 -z-20 scale-[1.02] opacity-0 transition-opacity duration-500',
          'group-hover/backdrop:opacity-100',
        )}
        style={
          {
            backgroundImage: `url(${loginBackdrop})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            WebkitMaskImage:
              'radial-gradient(circle 300px at var(--spot-x) var(--spot-y), black 0%, transparent 70%)',
            maskImage:
              'radial-gradient(circle 300px at var(--spot-x) var(--spot-y), black 0%, transparent 70%)',
          } as CSSProperties
        }
        aria-hidden
      />

      {/* Keep the login card readable */}
      <div
        className="pointer-events-none absolute inset-0 -z-10 bg-background/40"
        aria-hidden
      />
    </>
  )
}

export function AuthShellLayout() {
  const location = useLocation()
  const isLogin = location.pathname === '/login'
  const rootRef = useRef<HTMLDivElement>(null)

  const onMouseMove = useCallback((event: MouseEvent<HTMLDivElement>) => {
    const root = rootRef.current
    if (!root) return
    const rect = root.getBoundingClientRect()
    root.style.setProperty('--spot-x', `${event.clientX - rect.left}px`)
    root.style.setProperty('--spot-y', `${event.clientY - rect.top}px`)
  }, [])

  const onMouseLeave = useCallback(() => {
    const root = rootRef.current
    if (!root) return
    root.style.setProperty('--spot-x', '-100vw')
    root.style.setProperty('--spot-y', '-100vh')
  }, [])

  return (
    <div
      ref={rootRef}
      className="group/backdrop relative isolate flex min-h-screen flex-col overflow-hidden bg-background"
      style={{ '--spot-x': '-100vw', '--spot-y': '-100vh' } as CSSProperties}
      onMouseMove={onMouseMove}
      onMouseLeave={onMouseLeave}
    >
      <AuthBackdrop />

      <header className="absolute left-0 right-0 top-0 z-20 flex items-center gap-2.5 px-6 py-4 sm:px-8">
        <Link to="/login" className="flex items-center gap-2.5 text-foreground no-underline">
          <ElogiMark className="h-7 w-7" />
          <span className="text-sm font-semibold tracking-tight">E-LOGI</span>
        </Link>
      </header>

      <main
        className={cn(
          'relative z-10 flex min-h-screen flex-1 items-center justify-center px-4 py-20 sm:px-6',
          !isLogin && 'py-24',
        )}
      >
        <Outlet />
      </main>
    </div>
  )
}
