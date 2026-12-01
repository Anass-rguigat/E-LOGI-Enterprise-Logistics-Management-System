import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Boxes,
  ClipboardList,
  PackageCheck,
  Truck,
  Warehouse,
  UsersRound,
} from 'lucide-react'
import { useAuth } from '../../core/auth/AuthContext'
import { Button, Field, Input } from '../../shared/ui'
import { PasswordInput } from '@/shared/components/PasswordInput'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { cn } from '@/lib/utils'

const HIGHLIGHTS = [
  {
    icon: Warehouse,
    text: 'Warehouse management — sites, zones, and capacity',
  },
  {
    icon: Boxes,
    text: 'Inventory control — stock levels, locations, and valuation',
  },
  {
    icon: PackageCheck,
    text: 'Reception & stock movements — inbound goods and transfers',
  },
  {
    icon: ClipboardList,
    text: 'Orders & deliveries — pick, pack, ship, and track',
  },
  {
    icon: Truck,
    text: 'Fleet & logistics operations — routes and dispatch',
  },
  {
    icon: UsersRound,
    text: 'HR & teams — employees, attendance, and access rights',
  },
] as const

/** Centered split card over product backdrop — matches login-page-08 layout. */
export function LoginPage() {
  const auth = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [formError, setFormError] = useState('')
  const [emailError, setEmailError] = useState('')
  const [passwordError, setPasswordError] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    setEmailError(email.trim() ? '' : 'Email is required')
    setPasswordError(password ? '' : 'Password is required')
    setFormError('')
    if (!email.trim() || !password) return

    setLoading(true)
    try {
      const outcome = await auth.login(email.trim(), password)
      if (outcome === 'mfaRequired') {
        await navigate('/mfa')
        return
      }
      if (outcome === 'mustChangePassword') {
        await navigate('/change-password')
        return
      }
      await navigate('/dashboard')
    } catch (err) {
      setFormError(auth.problemMessage(err, 'Invalid email or password'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div
      className={cn(
        'flex w-full max-w-md flex-col overflow-hidden rounded-2xl border border-border bg-card p-0 shadow-xl',
        'lg:grid lg:max-w-4xl lg:grid-cols-2',
      )}
    >
      <div className="flex flex-col justify-center gap-6 p-6 sm:p-8">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
          <p className="text-pretty text-sm text-muted-foreground">
            Welcome back. Enter your details to continue.
          </p>
        </div>

        <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
          <Field label="Email" htmlFor="login-email" error={emailError}>
            <Input
              id="login-email"
              type="email"
              name="email"
              autoComplete="username"
              placeholder="you@company.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              invalid={!!emailError}
            />
          </Field>

          <div className="grid gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor="login-password">Password</Label>
              <Link
                to="/forgot-password"
                className="text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <PasswordInput
              id="login-password"
              name="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              invalid={!!passwordError}
            />
            {passwordError ? (
              <p className="text-xs text-destructive" role="alert">
                {passwordError}
              </p>
            ) : null}
          </div>

          {formError ? (
            <p className="text-sm text-destructive" role="alert">
              {formError}
            </p>
          ) : null}

          <Button type="submit" variant="primary" loading={loading} className="w-full">
            Sign in
          </Button>
        </form>

        <p className="text-center text-sm text-muted-foreground">
          Need an account? Contact your administrator.
        </p>
      </div>

      <div className="hidden flex-col justify-center gap-8 border-s border-border bg-muted/40 p-8 lg:flex">
        <div>
          <p className="text-2xl font-semibold tracking-tight">E-LOGI</p>
          <p className="mt-3 text-balance text-sm leading-relaxed text-muted-foreground">
            Complete logistics platform for enterprises — warehouses, inventory, orders,
            deliveries, and people in one system.
          </p>
        </div>

        <ul className="flex flex-col gap-4">
          {HIGHLIGHTS.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-3.5">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Icon className="size-4" aria-hidden />
              </span>
              <span className="text-sm text-foreground">{text}</span>
            </li>
          ))}
        </ul>

        <Separator className="bg-border/80" />
        <p className="text-xs text-muted-foreground">
          Warehousing · Inventory · Reception · Orders · Deliveries · HR · Reporting
        </p>
      </div>
    </div>
  )
}
