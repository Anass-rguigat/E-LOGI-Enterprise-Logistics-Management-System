import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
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
import { organisationApi } from '../warehouse/warehouse.api'
import { BackNav } from '@/shared/components/BackNav'
import { FormGridFull } from '@/shared/components/FormGrid'
import { FormActions, FormGrid, FormPage, FormSection } from '@/shared/components/FormSection'
import { tmsGroupsApi } from './tms.api'

export function TmsGroupFormPage() {
  const { groupId } = useParams()
  const isEdit = Boolean(groupId)
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [orgId, setOrgId] = useState('')
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [notes, setNotes] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const org = await organisationApi.get()
      setOrgId(org.id)
      if (groupId) {
        const g = await tmsGroupsApi.get(groupId)
        setCode(g.code)
        setName(g.name)
        setNotes(g.notes || '')
      }
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load group'))
    } finally {
      setLoading(false)
    }
  }, [auth, groupId])

  useEffect(() => {
    void load()
  }, [load])

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    setSaving(true)
    try {
      if (isEdit && groupId) {
        await tmsGroupsApi.update(groupId, {
          name: name.trim(),
          notes: notes.trim(),
        })
        toast.success('Group updated')
      } else {
        const created = await tmsGroupsApi.create({
          organisationId: orgId,
          name: name.trim(),
          notes: notes.trim() || undefined,
        })
        toast.success(`Group ${created.code} created`)
      }
      void navigate('/tms/groups')
    } catch (err) {
      toast.danger(auth.problemMessage(err, isEdit ? 'Update failed' : 'Create failed'))
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <LoadingState label="Loading…" />
  if (error) {
    return (
      <ErrorState message={error}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  return (
    <FormPage onSubmit={onSubmit}>
      <BackNav to="/tms/groups" label="Groups" />
      <PageHeader
        title={isEdit ? 'Edit shipment group' : 'New shipment group'}
        subtitle={
          isEdit && code
            ? `${code} · code is assigned automatically`
            : 'Code auto-generated (GRP-#####)'
        }
      />
      <FormSection title="Group" description="Name and optional notes for planners">
        <FormGrid>
          <Field label="Code">
            <Input
              value={isEdit ? code : 'Auto GRP-#####'}
              disabled
            />
          </Field>
          <Field label="Name" required>
            <Input value={name} onChange={(e) => setName(e.target.value)} required />
          </Field>
          <FormGridFull>
            <Field label="Notes">
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
            </Field>
          </FormGridFull>
        </FormGrid>
      </FormSection>
      <FormActions>
        <Button type="button" variant="secondary" disabled={saving} onClick={() => navigate(-1)}>
          Cancel
        </Button>
        <Button type="submit" disabled={saving || !name.trim()}>
          {isEdit ? 'Save changes' : 'Create group'}
        </Button>
      </FormActions>
    </FormPage>
  )
}
