import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import { AuthCard, Button } from '../../shared/ui'

export function VerifyEmailPage() {
  const auth = useAuth()
  const [params] = useSearchParams()
  const [token] = useState(params.get('token') ?? '')
  const [loading, setLoading] = useState(false)
  const [formError, setFormError] = useState('')
  const [success, setSuccess] = useState(false)
  const autoTried = useRef(false)

  async function verify(value: string) {
    setFormError(value.trim() ? '' : 'This verification link is missing or invalid.')
    setSuccess(false)
    if (!value.trim()) return

    setLoading(true)
    try {
      await auth.verifyEmail(value.trim())
      setSuccess(true)
    } catch (err) {
      setFormError(auth.problemMessage(err, 'Could not verify email'))
    } finally {
      setLoading(false)
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    await verify(token)
  }

  useEffect(() => {
    if (autoTried.current) return
    const q = params.get('token')
    if (!q) return
    autoTried.current = true
    void verify(q)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params])

  return (
    <AuthCard title="Verify email" subtitle="Confirm your email address to finish setting up your account.">
      <form className="grid gap-4" onSubmit={submit} noValidate>
        {formError ? (
          <p className="text-sm text-destructive" role="alert">
            {formError}
          </p>
        ) : null}
        {success ? (
          <p className="text-sm text-foreground" role="status">
            Email verified. You can sign in.
          </p>
        ) : null}
        {!success ? (
          <Button type="submit" loading={loading} className="w-full" disabled={!token.trim()}>
            Verify email
          </Button>
        ) : null}
      </form>
      <p className="mt-4 text-sm text-muted-foreground">
        <Link to="/login" className="font-medium text-foreground underline-offset-4 hover:underline">
          Back to sign in
        </Link>
      </p>
    </AuthCard>
  )
}
