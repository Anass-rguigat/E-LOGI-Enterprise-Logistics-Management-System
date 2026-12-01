import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import { AuthCard, Button, Field, Input } from '../../shared/ui'

export function MfaChallengePage() {
  const auth = useAuth()
  const navigate = useNavigate()
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [formError, setFormError] = useState('')
  const [codeError, setCodeError] = useState('')

  async function run(action: () => Promise<'session' | 'mustChangePassword'>) {
    setCodeError(code.trim() ? '' : 'Code is required')
    setFormError('')
    if (!code.trim()) return

    setLoading(true)
    try {
      const gate = await action()
      if (gate === 'mustChangePassword') {
        await navigate('/change-password')
        return
      }
      await navigate('/dashboard')
    } catch (err) {
      setFormError(auth.problemMessage(err, 'Invalid verification code'))
    } finally {
      setLoading(false)
    }
  }

  function submitTotp(event: FormEvent) {
    event.preventDefault()
    void run(() => auth.verifyMfa(code.trim()))
  }

  return (
    <AuthCard
      title="Verify it’s you"
      subtitle="Enter the code from your authenticator app, or use a recovery code."
    >
      <form className="grid gap-4" onSubmit={submitTotp} noValidate>
        <Field label="Authenticator code" htmlFor="mfa-code" error={codeError}>
          <Input
            id="mfa-code"
            name="code"
            autoComplete="one-time-code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            invalid={!!codeError}
          />
        </Field>
        {formError ? (
          <p className="text-sm text-destructive" role="alert">
            {formError}
          </p>
        ) : null}
        <div className="flex flex-col gap-2 sm:flex-row">
          <Button type="submit" loading={loading} className="w-full sm:flex-1">
            Verify
          </Button>
          <Button
            type="button"
            variant="secondary"
            loading={loading}
            className="w-full sm:flex-1"
            onClick={() => void run(() => auth.recoverMfa(code.trim()))}
          >
            Use recovery code
          </Button>
        </div>
      </form>
      <p className="mt-4 text-sm text-muted-foreground">
        <Link to="/login" className="font-medium text-foreground underline-offset-4 hover:underline">
          Back to sign in
        </Link>
      </p>
    </AuthCard>
  )
}