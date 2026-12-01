import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import {
  Button,
  ErrorState,
  LoadingState,
  PageHeader,
  useToast,
} from '../../shared/ui'
import type { Attestation } from './attestations.api'
import { attestationsApi } from './attestations.api'
import { BackNav } from '@/shared/components/BackNav'
import { SectionCard } from '@/shared/components/SectionCard'

function formatDate(value: string | null | undefined) {
  if (!value) return '—'
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long' }).format(new Date(value))
}

export function AttestationDetailPage() {
  const { attestationId } = useParams()
  const auth = useAuth()
  const toast = useToast()

  const [item, setItem] = useState<Attestation | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!attestationId) return
    setLoading(true)
    setError(null)
    try {
      setItem(await attestationsApi.get(attestationId))
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load attestation'))
    } finally {
      setLoading(false)
    }
  }, [attestationId, auth])

  useEffect(() => {
    void load()
  }, [load])

  if (loading) return <LoadingState />
  if (error || !item) {
    return (
      <ErrorState title="Attestation unavailable" message={error || 'Not found'}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  return (
    <div className="grid gap-6">
      <BackNav to="/attestations" label="Attestations" />
      <PageHeader
        title={item.attestationTitle}
        subtitle={`${item.reference} · ${item.employeeName || '—'}`}
      >
        <Button
          type="button"
          onClick={() => {
            void attestationsApi
              .download(item.fileUrl, `${item.reference}.pdf`)
              .then(() => toast.success('Download started'))
              .catch((err) => toast.danger(auth.problemMessage(err, 'Download failed')))
          }}
        >
          Télécharger le PDF
        </Button>
      </PageHeader>

      <SectionCard title="Détails">
        <dl className="grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-xs text-muted-foreground">Référence</dt>
            <dd className="font-medium">{item.reference}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Type</dt>
            <dd>{item.attestationTitle}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Employé</dt>
            <dd>
              {item.employeeName}{' '}
              <span className="text-muted-foreground">({item.employeeNumber})</span>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Date d'émission</dt>
            <dd>{formatDate(item.issueDate)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Lieu</dt>
            <dd>{item.issuePlace || '—'}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Objet</dt>
            <dd>{item.purpose || '—'}</dd>
          </div>
        </dl>
      </SectionCard>
    </div>
  )
}
