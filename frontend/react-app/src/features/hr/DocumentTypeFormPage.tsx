import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import type { DocumentType } from '../../core/api/page.types'
import {
  Button,
  ErrorState,
  Field,
  Input,
  LoadingState,
  PageHeader,
  Textarea,
  useToast,
} from '../../shared/ui'
import { documentTypesApi } from './documentTypes.api'
import { BackNav } from '@/shared/components/BackNav'
import {
  FormActions,
  FormGrid,
  FormGridFull,
  FormPage,
  FormSection,
} from '@/shared/components/FormSection'

export function DocumentTypeFormPage() {
  const { documentTypeId } = useParams()
  const isEdit = Boolean(documentTypeId)
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const [form, setForm] = useState({
    code: '',
    name: '',
    description: '',
  })
  const [loading, setLoading] = useState(isEdit)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const load = useCallback(async () => {
    if (!documentTypeId) return
    setLoading(true)
    setError(null)
    try {
      const t: DocumentType = await documentTypesApi.get(documentTypeId)
      setForm({
        code: t.code,
        name: t.name,
        description: t.description ?? '',
      })
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load document type'))
    } finally {
      setLoading(false)
    }
  }, [auth, documentTypeId])

  useEffect(() => {
    void load()
  }, [load])

  async function submit(event: FormEvent) {
    event.preventDefault()
    setFormError('')
    if (!form.code.trim() || !form.name.trim()) {
      setFormError('Code and name are required')
      return
    }
    setSaving(true)
    try {
      const payload = {
        code: form.code.trim(),
        name: form.name.trim(),
        description: form.description,
      }
      if (isEdit) {
        await documentTypesApi.update(documentTypeId!, payload)
        toast.success('Document type updated')
      } else {
        await documentTypesApi.create(payload)
        toast.success('Document type created')
      }
      void navigate('/document-types')
    } catch (err) {
      setFormError(auth.problemMessage(err, 'Save failed'))
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <LoadingState />
  if (error) {
    return (
      <ErrorState title="Document type unavailable" message={error}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  return (
    <div className="grid gap-6">
      <BackNav to="/document-types" label="Document types" />
      <PageHeader
        title={isEdit ? 'Edit document type' : 'New document type'}
        subtitle="Kinds of HR files (CIN, contract, passport…)."
      />

      <FormPage onSubmit={submit}>
        <FormSection title="Document type">
          <FormGrid>
            <Field label="Code" htmlFor="dt-code">
              <Input
                id="dt-code"
                value={form.code}
                onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))}
                placeholder="CIN"
                disabled={isEdit}
              />
            </Field>
            <Field label="Name" htmlFor="dt-name">
              <Input
                id="dt-name"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="National ID (CIN)"
              />
            </Field>
            <FormGridFull>
              <Field label="Description" htmlFor="dt-desc">
                <Textarea
                  id="dt-desc"
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  rows={3}
                />
              </Field>
            </FormGridFull>
          </FormGrid>
        </FormSection>

        <FormActions error={formError || undefined}>
          <Button type="button" variant="secondary" onClick={() => void navigate('/document-types')}>
            Cancel
          </Button>
          <Button type="submit" loading={saving}>
            {isEdit ? 'Save' : 'Create'}
          </Button>
        </FormActions>
      </FormPage>
    </div>
  )
}
