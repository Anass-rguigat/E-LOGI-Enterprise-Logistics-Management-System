import { useState, type FormEvent } from 'react'
import { useAuth } from '../../core/auth/AuthContext'
import { Button, Field, Input, PageHeader, useToast } from '../../shared/ui'
import { Card, CardContent } from '@/components/ui/card'

export function EmailChangePage() {
  const auth = useAuth()
  const toast = useToast()
  const [newEmail, setNewEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [formError, setFormError] = useState('')
  const [emailError, setEmailError] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    setEmailError(newEmail.trim().includes('@') ? '' : 'Enter a valid email')
    setFormError('')
    if (!newEmail.trim().includes('@')) return

    setLoading(true)
    try {
      await auth.beginEmailChange(newEmail.trim())
      toast.success('Check the new inbox to verify the address.')
      setNewEmail('')
    } catch (err) {
      setFormError(auth.problemMessage(err, 'Could not start email change'))
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <PageHeader
        title="Change email"
        subtitle="We will send a confirmation message to the new address."
      />
      <Card className="max-w-md">
        <CardContent className="grid gap-4 p-6">
          <form className="grid gap-4" onSubmit={submit} noValidate>
            <Field label="New email" htmlFor="email-new" error={emailError}>
              <Input
                id="email-new"
                type="email"
                name="newEmail"
                autoComplete="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                invalid={!!emailError}
              />
            </Field>
            {formError ? (
              <p className="text-sm text-destructive" role="alert">
                {formError}
              </p>
            ) : null}
            <Button type="submit" loading={loading}>
              Request change
            </Button>
          </form>
        </CardContent>
      </Card>
    </>
  )
}