import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import { AuthCard, Button, Field, useToast } from '../../shared/ui'
import { PasswordInput } from '@/shared/components/PasswordInput'

export function ChangePasswordPage() {
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const forced = auth.status === 'mustChangePassword'
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [formError, setFormError] = useState('')
  const [currentError, setCurrentError] = useState('')
  const [newError, setNewError] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    setCurrentError(currentPassword ? '' : 'Current password is required')
    setNewError(newPassword.length >= 8 ? '' : 'Use at least 8 characters')
    setFormError('')
    if (!currentPassword || newPassword.length < 8) return

    setLoading(true)
    try {
      await auth.changePassword(currentPassword, newPassword)
      toast.success('Password updated. Sign in again.')
      await navigate('/login')
    } catch (err) {
      setFormError(auth.problemMessage(err, 'Could not change password'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthCard
      title={forced ? 'Password change required' : 'Change password'}
      subtitle={
        forced
          ? 'Please choose a new password to continue.'
          : 'Choose a new password for your account.'
      }
    >
      <form className="grid gap-4" onSubmit={submit} noValidate>
        <Field label="Current password" htmlFor="chg-current" error={currentError}>
          <PasswordInput
            id="chg-current"
            name="currentPassword"
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            invalid={!!currentError}
          />
        </Field>
        <Field label="New password" htmlFor="chg-new" error={newError}>
          <PasswordInput
            id="chg-new"
            name="newPassword"
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            invalid={!!newError}
          />
        </Field>
        {formError ? (
          <p className="text-sm text-destructive" role="alert">
            {formError}
          </p>
        ) : null}
        <Button type="submit" loading={loading} className="w-full">
          Update password
        </Button>
      </form>
      {!forced ? (
        <p className="mt-4 text-sm text-muted-foreground">
          <Link to="/dashboard" className="font-medium text-foreground underline-offset-4 hover:underline">
            Cancel
          </Link>
        </p>
      ) : null}
    </AuthCard>
  )
}