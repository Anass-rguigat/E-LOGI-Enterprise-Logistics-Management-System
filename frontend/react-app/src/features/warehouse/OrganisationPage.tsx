import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useAuth } from '../../core/auth/AuthContext'
import { usePermissions } from '../../core/permissions/PermissionContext'
import type { Organisation } from '../../core/api/page.types'
import {
  Button,
  ErrorState,
  Field,
  Input,
  LoadingState,
  PageHeader,
  Select,
  Textarea,
  useToast,
} from '../../shared/ui'
import { organisationApi } from './warehouse.api'
import { ORG_STATUS_OPTIONS } from './warehouse.options'
import {
  FormActions,
  FormGrid,
  FormGridFull,
  FormPage,
  FormSection,
} from '@/shared/components/FormSection'
import { DetailList } from '@/shared/components/DetailList'
import { SectionCard } from '@/shared/components/SectionCard'
import { StatusBadge } from '@/shared/components/StatusBadge'
import { AuthenticatedImage } from '@/shared/components/AuthenticatedImage'
import { FileUploadField } from '@/shared/components/FileUploadField'
import { useAutoReload } from '@/shared/hooks/useAutoReload'

export function OrganisationPage() {
  const auth = useAuth()
  const perms = usePermissions()
  const toast = useToast()
  const canEdit = perms.has('ORG_UPDATE')

  const [org, setOrg] = useState<Organisation | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [uploadingLogo, setUploadingLogo] = useState(false)
  const [formError, setFormError] = useState('')
  const [form, setForm] = useState<Partial<Organisation>>({})

  const reload = useCallback(
    async (silent = false) => {
      if (!silent) {
        setLoading(true)
        setError(null)
      }
      try {
        const data = await organisationApi.get()
        setOrg(data)
        setForm(data)
        setError(null)
      } catch (err) {
        if (!silent) setError(auth.problemMessage(err, 'Failed to load organisation'))
      } finally {
        if (!silent) setLoading(false)
      }
    },
    [auth],
  )

  useEffect(() => {
    void reload(false)
  }, [reload])

  useAutoReload(
    useCallback(() => {
      void reload(true)
    }, [reload]),
  )

  function setField<K extends keyof Organisation>(key: K, value: Organisation[K]) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!canEdit) return
    setSaving(true)
    setFormError('')
    try {
      const updated = await organisationApi.update({
        code: form.code,
        legalName: form.legalName,
        tradeName: form.tradeName,
        registrationNumber: form.registrationNumber,
        taxId: form.taxId,
        email: form.email,
        phone: form.phone,
        website: form.website,
        addressLine1: form.addressLine1,
        addressLine2: form.addressLine2,
        city: form.city,
        region: form.region,
        postalCode: form.postalCode,
        countryCode: form.countryCode,
        timezone: form.timezone,
        defaultCurrency: form.defaultCurrency,
        status: form.status,
        notes: form.notes,
      })
      setOrg(updated)
      setForm(updated)
      toast.success('Organisation updated')
    } catch (err) {
      setFormError(auth.problemMessage(err, 'Could not save organisation'))
    } finally {
      setSaving(false)
    }
  }

  async function uploadLogo(file: File) {
    setUploadingLogo(true)
    try {
      const updated = await organisationApi.uploadLogo(file)
      setOrg(updated)
      setForm(updated)
      toast.success('Logo uploaded')
    } catch (err) {
      throw new Error(auth.problemMessage(err, 'Logo upload failed'))
    } finally {
      setUploadingLogo(false)
    }
  }

  async function clearLogo() {
    setUploadingLogo(true)
    try {
      await organisationApi.clearLogo()
      const updated = await organisationApi.get()
      setOrg(updated)
      setForm(updated)
      toast.success('Logo removed')
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Could not remove logo'))
    } finally {
      setUploadingLogo(false)
    }
  }

  if (loading) return <LoadingState />
  if (error) {
    return (
      <ErrorState title="Organisation unavailable" message={error}>
        <Button variant="secondary" type="button" onClick={() => void reload(false)}>
          Retry
        </Button>
      </ErrorState>
    )
  }
  if (!org) return null

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Organisation"
        subtitle="Company profile for this logistics deployment."
      />

      <SectionCard title="Overview">
        <div className="flex flex-wrap items-start gap-6">
          <AuthenticatedImage
            src={org.logoUrl}
            alt={`${org.tradeName || org.legalName} logo`}
            className="h-16 w-16 rounded-md border border-border object-contain"
            fallback={
              <div className="flex h-16 w-16 items-center justify-center rounded-md border border-dashed border-border text-xs text-muted-foreground">
                Logo
              </div>
            }
          />
          <DetailList
            className="min-w-0 flex-1"
            items={[
              { label: 'Trade name', value: org.tradeName || '—' },
              { label: 'Legal name', value: org.legalName || '—' },
              { label: 'Code', value: <code className="text-xs">{org.code}</code> },
              { label: 'Status', value: <StatusBadge status={org.status} /> },
            ]}
          />
        </div>
      </SectionCard>

      {canEdit ? (
        <FormPage onSubmit={submit}>
          <FormSection title="Identity" description="Legal identity and branding.">
            <FormGrid>
              <Field label="Code" htmlFor="org-code" required>
                <Input
                  id="org-code"
                  value={form.code ?? ''}
                  onChange={(e) => setField('code', e.target.value.toUpperCase())}
                  required
                />
              </Field>
              <Field label="Status" htmlFor="org-status">
                <Select
                  id="org-status"
                  value={form.status ?? 'ACTIVE'}
                  onChange={(e) => setField('status', e.target.value)}
                  options={[...ORG_STATUS_OPTIONS]}
                />
              </Field>
              <Field label="Legal name" htmlFor="org-legal">
                <Input
                  id="org-legal"
                  value={form.legalName ?? ''}
                  onChange={(e) => setField('legalName', e.target.value)}
                />
              </Field>
              <Field label="Trade name" htmlFor="org-trade">
                <Input
                  id="org-trade"
                  value={form.tradeName ?? ''}
                  onChange={(e) => setField('tradeName', e.target.value)}
                />
              </Field>
              <FormGridFull>
                <Field label="Logo" hint="Upload a PNG, JPEG, WebP, or GIF — no URL.">
                  <FileUploadField
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    label="Upload logo"
                    uploading={uploadingLogo}
                    disabled={!canEdit}
                    hint="Max 10 MB. Replacing uploads a new file."
                    preview={
                      <AuthenticatedImage
                        src={org.logoUrl}
                        alt="Organisation logo preview"
                        className="h-20 w-20 rounded-md border border-border object-contain"
                        fallback={
                          <div className="flex h-20 w-20 items-center justify-center rounded-md border border-dashed border-border text-xs text-muted-foreground">
                            No logo
                          </div>
                        }
                      />
                    }
                    onSelect={uploadLogo}
                    onClear={org.logoUrl ? clearLogo : undefined}
                  />
                </Field>
              </FormGridFull>
              <Field label="Registration number" htmlFor="org-reg">
                <Input
                  id="org-reg"
                  value={form.registrationNumber ?? ''}
                  onChange={(e) => setField('registrationNumber', e.target.value)}
                />
              </Field>
              <Field label="Tax ID" htmlFor="org-tax">
                <Input
                  id="org-tax"
                  value={form.taxId ?? ''}
                  onChange={(e) => setField('taxId', e.target.value)}
                />
              </Field>
            </FormGrid>
          </FormSection>

          <FormSection title="Contact">
            <FormGrid>
              <Field label="Email" htmlFor="org-email">
                <Input
                  id="org-email"
                  type="email"
                  value={form.email ?? ''}
                  onChange={(e) => setField('email', e.target.value)}
                />
              </Field>
              <Field label="Phone" htmlFor="org-phone">
                <Input
                  id="org-phone"
                  value={form.phone ?? ''}
                  onChange={(e) => setField('phone', e.target.value)}
                />
              </Field>
              <FormGridFull>
                <Field label="Website" htmlFor="org-web">
                  <Input
                    id="org-web"
                    value={form.website ?? ''}
                    onChange={(e) => setField('website', e.target.value)}
                  />
                </Field>
              </FormGridFull>
            </FormGrid>
          </FormSection>

          <FormSection title="Headquarters address">
            <FormGrid>
              <FormGridFull>
                <Field label="Address line 1" htmlFor="org-a1">
                  <Input
                    id="org-a1"
                    value={form.addressLine1 ?? ''}
                    onChange={(e) => setField('addressLine1', e.target.value)}
                  />
                </Field>
              </FormGridFull>
              <FormGridFull>
                <Field label="Address line 2" htmlFor="org-a2">
                  <Input
                    id="org-a2"
                    value={form.addressLine2 ?? ''}
                    onChange={(e) => setField('addressLine2', e.target.value)}
                  />
                </Field>
              </FormGridFull>
              <Field label="City" htmlFor="org-city">
                <Input
                  id="org-city"
                  value={form.city ?? ''}
                  onChange={(e) => setField('city', e.target.value)}
                />
              </Field>
              <Field label="Region" htmlFor="org-region">
                <Input
                  id="org-region"
                  value={form.region ?? ''}
                  onChange={(e) => setField('region', e.target.value)}
                />
              </Field>
              <Field label="Postal code" htmlFor="org-postal">
                <Input
                  id="org-postal"
                  value={form.postalCode ?? ''}
                  onChange={(e) => setField('postalCode', e.target.value)}
                />
              </Field>
              <Field label="Country code" htmlFor="org-cc" hint="ISO-2, e.g. MA">
                <Input
                  id="org-cc"
                  value={form.countryCode ?? ''}
                  onChange={(e) => setField('countryCode', e.target.value.toUpperCase())}
                  maxLength={2}
                />
              </Field>
              <Field label="Timezone" htmlFor="org-tz">
                <Input
                  id="org-tz"
                  value={form.timezone ?? ''}
                  onChange={(e) => setField('timezone', e.target.value)}
                />
              </Field>
              <Field label="Currency" htmlFor="org-cur">
                <Input
                  id="org-cur"
                  value={form.defaultCurrency ?? ''}
                  onChange={(e) => setField('defaultCurrency', e.target.value.toUpperCase())}
                  maxLength={3}
                />
              </Field>
              <FormGridFull>
                <Field label="Notes" htmlFor="org-notes">
                  <Textarea
                    id="org-notes"
                    rows={3}
                    value={form.notes ?? ''}
                    onChange={(e) => setField('notes', e.target.value)}
                  />
                </Field>
              </FormGridFull>
            </FormGrid>
          </FormSection>

          <FormSection
            title="Save"
            footer={
              <FormActions error={formError}>
                <Button type="submit" loading={saving}>
                  Save organisation
                </Button>
              </FormActions>
            }
          >
            <p className="text-sm text-muted-foreground">
              Changes apply immediately for warehouse operations.
            </p>
          </FormSection>
        </FormPage>
      ) : (
        <SectionCard title="Details" description="Read-only for your role.">
          <DetailList
            items={[
              { label: 'Email', value: org.email || '—' },
              { label: 'Phone', value: org.phone || '—' },
              { label: 'Website', value: org.website || '—' },
              {
                label: 'HQ',
                value: [org.addressLine1, org.city, org.countryCode].filter(Boolean).join(', ') || '—',
                fullWidth: true,
              },
            ]}
          />
        </SectionCard>
      )}
    </div>
  )
}
