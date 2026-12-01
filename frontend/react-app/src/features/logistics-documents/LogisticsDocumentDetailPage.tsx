import { useCallback, useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Download } from 'lucide-react'
import { useAuth } from '../../core/auth/AuthContext'
import { Can } from '../../core/permissions/Can'
import { organisationApi } from '../warehouse/warehouse.api'
import {
  Button,
  ErrorState,
  Field,
  Input,
  LoadingState,
  Textarea,
  useToast,
} from '../../shared/ui'
import type { LogisticsDocAttachment, LogisticsDocument } from './logisticsDocuments.api'
import { logisticsDocumentsApi } from './logisticsDocuments.api'
import { LogisticsDocumentPermissions } from './logisticsDocuments.permissions'
import {
  documentStatusBadgeVariant,
  documentStatusLabel,
  metadataRows,
  sourceTypeLabel,
} from './logisticsDocuments.labels'
import { BackNav } from '@/shared/components/BackNav'
import { SectionCard } from '@/shared/components/SectionCard'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'

function formatDateTime(value: string | null | undefined) {
  if (!value) return '—'
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(value),
  )
}

export function LogisticsDocumentDetailPage() {
  const { documentId } = useParams()
  const auth = useAuth()
  const toast = useToast()

  const [item, setItem] = useState<LogisticsDocument | null>(null)
  const [attachments, setAttachments] = useState<LogisticsDocAttachment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [signedByName, setSignedByName] = useState('')
  const [signatureNote, setSignatureNote] = useState('')

  const load = useCallback(async () => {
    if (!documentId) return
    setLoading(true)
    setError(null)
    try {
      const doc = await logisticsDocumentsApi.get(documentId)
      setItem(doc)
      setSignedByName(doc.signedByName || '')
      setSignatureNote(doc.signatureNote || '')
      setAttachments(await logisticsDocumentsApi.attachments(documentId))
    } catch (err) {
      setError(auth.problemMessage(err, 'Impossible de charger le document'))
    } finally {
      setLoading(false)
    }
  }, [documentId, auth])

  useEffect(() => {
    void load()
  }, [load])

  const summaryRows = useMemo(() => (item ? metadataRows(item.metadataJson) : []), [item])

  const displayTitle = item?.title || item?.documentKindTitle || 'Logistics document'

  async function downloadPdf() {
    if (!item?.fileUrl) {
      toast.danger('Aucun fichier PDF disponible pour ce document')
      return
    }
    setDownloading(true)
    try {
      await logisticsDocumentsApi.download(item.fileUrl, `${item.number}.pdf`)
      toast.success('Téléchargement démarré')
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Échec du téléchargement'))
    } finally {
      setDownloading(false)
    }
  }

  async function runAction(label: string, fn: () => Promise<LogisticsDocument>) {
    setBusy(true)
    try {
      const updated = await fn()
      setItem(updated)
      toast.success(label)
    } catch (err) {
      toast.danger(auth.problemMessage(err, `${label} failed`))
    } finally {
      setBusy(false)
    }
  }

  async function regenerate() {
    if (!item) return
    setBusy(true)
    try {
      const org = await organisationApi.get()
      const updated = await logisticsDocumentsApi.generate({
        organisationId: org.id,
        documentKind: item.documentKind,
        sourceEntityType: item.sourceEntityType,
        sourceEntityId: item.sourceEntityId,
        forceNewVersion: true,
      })
      toast.success(`Version ${updated.versionNo} générée`)
      window.location.href = `/logistics-documents/${updated.id}`
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Échec de la régénération'))
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <LoadingState />
  if (error || !item) {
    return (
      <ErrorState title="Document indisponible" message={error || 'Introuvable'}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Réessayer
        </Button>
      </ErrorState>
    )
  }

  return (
    <div className="grid gap-6">
      <BackNav to="/logistics-documents" label="Documents logistiques" />

      <Card className="border-primary/15 bg-gradient-to-br from-card to-muted/30">
        <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-semibold tracking-tight">{displayTitle}</h1>
              <Badge variant={documentStatusBadgeVariant(item.status)}>
                {documentStatusLabel(item.status)}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">
              {item.number}
              {item.documentKindTitle ? ` · ${item.documentKindTitle}` : ''}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {item.fileUrl ? (
              <Button
                type="button"
                className="gap-1.5"
                disabled={downloading}
                onClick={() => void downloadPdf()}
              >
                <Download className="size-4" />
                {downloading ? 'Téléchargement…' : 'Télécharger le PDF'}
              </Button>
            ) : null}
            <Can permission={LogisticsDocumentPermissions.GENERATE}>
              <Button type="button" variant="secondary" disabled={busy} onClick={() => void regenerate()}>
                Régénérer
              </Button>
            </Can>
          </div>
        </CardContent>
      </Card>

      <SectionCard title="Résumé">
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <dt className="text-xs text-muted-foreground">N° document</dt>
            <dd className="font-medium">{item.number}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Type de document</dt>
            <dd>{item.documentKindTitle || item.documentKind.replaceAll('_', ' ')}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Opération liée</dt>
            <dd>
              {sourceTypeLabel(item.sourceEntityType)}
              {item.sourceNumber ? ` · ${item.sourceNumber}` : ''}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Version</dt>
            <dd>{item.versionNo}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Émis le</dt>
            <dd>{formatDateTime(item.issuedAt)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Validé le</dt>
            <dd>{formatDateTime(item.validatedAt)}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Signé par</dt>
            <dd>
              {item.signedByName ? `${item.signedByName} (${formatDateTime(item.signedAt)})` : '—'}
            </dd>
          </div>
        </dl>
      </SectionCard>

      <SectionCard title="Détails de l’opération">
        {summaryRows.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucun détail complémentaire pour ce document.</p>
        ) : (
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {summaryRows.map((row) => (
              <div key={row.label}>
                <dt className="text-xs text-muted-foreground">{row.label}</dt>
                <dd className="font-medium">{row.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </SectionCard>

      <SectionCard title="Actions de workflow">
        <p className="mb-4 text-sm text-muted-foreground">
          Validez avant de signer. Archivez une fois la copie papier classée. Annulez uniquement si le
          document ne doit plus être utilisé.
        </p>
        <div className="flex flex-wrap gap-2">
          <Can permission={LogisticsDocumentPermissions.VALIDATE}>
            <Button
              type="button"
              disabled={busy || item.status === 'VALIDATED' || item.status === 'SIGNED'}
              onClick={() => void runAction('Document validé', () => logisticsDocumentsApi.validate(item.id))}
            >
              Valider
            </Button>
          </Can>
          <Can permission={LogisticsDocumentPermissions.VALIDATE}>
            <Button
              type="button"
              variant="secondary"
              disabled={busy || !signedByName.trim() || item.status === 'SIGNED'}
              title="Enregistrer une signature sur ce document"
              onClick={() =>
                void runAction('Document signé', () =>
                  logisticsDocumentsApi.sign(item.id, {
                    signedByName: signedByName.trim(),
                    signatureNote: signatureNote.trim() || undefined,
                  }),
                )
              }
            >
              Signer
            </Button>
          </Can>
          <Can permission={LogisticsDocumentPermissions.ARCHIVE}>
            <Button
              type="button"
              variant="secondary"
              disabled={busy || item.status === 'ARCHIVED'}
              onClick={() => void runAction('Document archivé', () => logisticsDocumentsApi.archive(item.id))}
            >
              Archiver
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy || item.status === 'VOID'}
              onClick={() => void runAction('Document annulé', () => logisticsDocumentsApi.void(item.id))}
            >
              Annuler
            </Button>
          </Can>
        </div>

        <Can permission={LogisticsDocumentPermissions.VALIDATE}>
          <div className="mt-6 grid gap-3 border-t pt-4 sm:grid-cols-2">
            <Field label="Nom du signataire" htmlFor="signed-by">
              <Input
                id="signed-by"
                value={signedByName}
                onChange={(e) => setSignedByName(e.target.value)}
                placeholder="Nom complet"
              />
            </Field>
            <Field label="Note de signature (optionnel)" htmlFor="sig-note">
              <Textarea
                id="sig-note"
                value={signatureNote}
                onChange={(e) => setSignatureNote(e.target.value)}
                rows={2}
                placeholder="ex. reçu en bon état"
              />
            </Field>
          </div>
        </Can>
      </SectionCard>

      <SectionCard title="Pièces jointes">
        {attachments.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucune pièce jointe liée à ce document.</p>
        ) : (
          <ul className="space-y-2">
            {attachments.map((a) => (
              <li key={a.id}>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-2"
                  onClick={() =>
                    void logisticsDocumentsApi
                      .download(a.fileUrl, a.label || `${item.number}-attachment`)
                      .then(() => toast.success('Téléchargement démarré'))
                      .catch((err) => toast.danger(auth.problemMessage(err, 'Échec du téléchargement')))
                  }
                >
                  <Download className="size-4" />
                  {a.label || 'Pièce jointe'}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </div>
  )
}