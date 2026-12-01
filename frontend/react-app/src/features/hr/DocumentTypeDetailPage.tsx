import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import { usePermissions } from '../../core/permissions/PermissionContext'
import type { DocumentType } from '../../core/api/page.types'
import { Button, ErrorState, LoadingState, useToast } from '../../shared/ui'
import { documentTypesApi } from './documentTypes.api'
import { BackNav } from '@/shared/components/BackNav'
import { DetailList } from '@/shared/components/DetailList'
import { EntityHeader } from '@/shared/components/EntityHeader'
import { SectionCard } from '@/shared/components/SectionCard'
import { ConfirmDialog } from '@/shared/components/ConfirmDialog'
import { useAutoReload } from '@/shared/hooks/useAutoReload'

export function DocumentTypeDetailPage() {
  const { documentTypeId = '' } = useParams()
  const auth = useAuth()
  const perms = usePermissions()
  const toast = useToast()
  const navigate = useNavigate()

  const [type, setType] = useState<DocumentType | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  const reload = useCallback(
    async (silent = false) => {
      if (!silent) {
        setLoading(true)
        setError(null)
      }
      try {
        const t = await documentTypesApi.get(documentTypeId)
        setType(t)
        setError(null)
      } catch (err) {
        if (!silent) setError(auth.problemMessage(err, 'Failed to load document type'))
      } finally {
        if (!silent) setLoading(false)
      }
    },
    [auth, documentTypeId],
  )

  useEffect(() => {
    void reload(false)
  }, [reload])

  useAutoReload(
    useCallback(() => {
      void reload(true)
    }, [reload]),
  )

  async function confirmDelete() {
    setBusy(true)
    try {
      await documentTypesApi.remove(documentTypeId)
      toast.success('Document type deleted')
      void navigate('/document-types')
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Delete failed'))
      setDeleteOpen(false)
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <LoadingState />
  if (error) {
    return (
      <ErrorState title="Document type unavailable" message={error}>
        <Button variant="secondary" type="button" onClick={() => void reload(false)}>
          Retry
        </Button>
      </ErrorState>
    )
  }
  if (!type) return null

  return (
    <div className="grid gap-6">
      <BackNav to="/document-types" label="Document types" />
      <EntityHeader
        title={type.name}
        description={<code className="text-xs">{type.code}</code>}
        actions={
          <>
            {perms.has('DOCUMENT_TYPE_UPDATE') ? (
              <Link to={`/document-types/${type.id}/edit`}>
                <Button type="button">Edit</Button>
              </Link>
            ) : null}
            {perms.has('DOCUMENT_TYPE_DELETE') ? (
              <Button variant="danger" type="button" onClick={() => setDeleteOpen(true)}>
                Delete
              </Button>
            ) : null}
          </>
        }
      />

      <SectionCard title="Details">
        <DetailList
          items={[{ label: 'Description', value: type.description || '—', fullWidth: true }]}
        />
      </SectionCard>

      <ConfirmDialog
        open={deleteOpen}
        title="Delete document type?"
        description="Soft-deletes the type. Types still used by documents cannot be deleted."
        confirmLabel="Delete"
        danger
        confirmLoading={busy}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  )
}
