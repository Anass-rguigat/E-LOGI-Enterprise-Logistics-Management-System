import { useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import { AuthCard, Button, Field, useToast } from '../../shared/ui'
import { PasswordInput } from '@/shared/components/PasswordInput'
import { invitationsApi } from './invitations.api'

export function InviteAcceptPage() {
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [token] = useState(params.get('token') ?? '')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [formError, setFormError] = useState('')
  const [passwordError, setPasswordError] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    setPasswordError(password.length >= 8 ? '' : 'Use at least 8 characters')
    setFormError(token.trim() ? '' : 'This invitation link is missing or invalid.')
    if (password.length < 8 || !token.trim()) return

    setLoading(true)
    try {
      await invitationsApi.accept(token.trim(), password)
      toast.success('Invitation accepted. Sign in with your new password.')
      await navigate('/login')
    } catch (err) {
      setFormError(auth.problemMessage(err, 'Could not accept invitation'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthCard title="Accept invitation" subtitle="Set a password to activate your account.">
      <form className="grid gap-4" onSubmit={submit} noValidate>
        <Field label="Password" htmlFor="inv-password" error={passwordError}>
          <PasswordInput
            id="inv-password"
            name="password"
            autoComplete="new-password"
            placeholder="Choose a password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            invalid={!!passwordError}
          />
        </Field>
        {formError ? (
          <p className="text-sm text-destructive" role="alert">
            {formError}
          </p>
        ) : null}
        <Button type="submit" loading={loading} className="w-full">
          Activate account
        </Button>
      </form>
      <p className="mt-4 text-sm text-muted-foreground">
        <Link to="/login" className="font-medium text-foreground underline-offset-4 hover:underline">
          Back to sign in
        </Link>
      </p>
    </AuthCard>
  )
}
