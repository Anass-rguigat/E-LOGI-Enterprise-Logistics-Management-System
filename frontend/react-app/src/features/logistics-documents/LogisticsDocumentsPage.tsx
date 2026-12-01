import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { ColumnDef } from '@tanstack/react-table'
import { Archive, CheckCircle2, Download, FileStack } from 'lucide-react'
import { useAuth } from '../../core/auth/AuthContext'
import { organisationApi } from '../warehouse/warehouse.api'
import type { LogisticsDocument } from './logisticsDocuments.api'
import { logisticsDocumentsApi } from './logisticsDocuments.api'
import { GenerateDocumentButton } from './GenerateDocumentButton'
import {
  documentStatusBadgeVariant,
  documentStatusLabel,
  sourceTypeLabel,
} from './logisticsDocuments.labels'
import {
  ErrorState,
  LoadingState,
  PageHeader,
  Pagination,
  useToast,
} from '../../shared/ui'
import { SectionCard } from '@/shared/components/SectionCard'
import { FilterSelect, FilterToolbar } from '@/shared/components/FilterToolbar'
import { DataTable } from '@/shared/components/DataTable'
import { TableViewAction } from '@/shared/components/TableRowActions'
import { useAutoReload } from '@/shared/hooks/useAutoReload'
import { KpiCard } from '@/shared/components/KpiCard'
import { Badge } from '@/components/ui/badge'

function formatDateTime(value: string | null | undefined) {
  if (!value) return '—'
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(value),
  )
}

function countByStatus(rows: LogisticsDocument[], statuses: string[]) {
  return rows.filter((r) => statuses.includes(r.status)).length
}

export function LogisticsDocumentsPage() {
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  const [orgId, setOrgId] = useState<string | null>(null)
  const [q, setQ] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')
  const [kind, setKind] = useState('')
  const [status, setStatus] = useState('')
  const [kindOptions, setKindOptions] = useState<Array<{ code: string; title: string }>>([])
  const [rows, setRows] = useState<LogisticsDocument[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(20)
  const [totalPages, setTotalPages] = useState(1)
  const [totalElements, setTotalElements] = useState(0)

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setDebouncedQ(q)
      setPage(0)
    }, 300)
    return () => window.clearTimeout(handle)
  }, [q])

  useEffect(() => {
    void organisationApi.get().then((o) => setOrgId(o.id))
    void logisticsDocumentsApi.kinds().then(setKindOptions).catch(() => setKindOptions([]))
  }, [])

  const reload = useCallback(async () => {
    if (!orgId) return
    setLoading(true)
    setError(null)
    try {
      const result = await logisticsDocumentsApi.list({
        organisationId: orgId,
        q: debouncedQ.trim() || undefined,
        kind: kind || undefined,
        status: status || undefined,
        page,
        size: pageSize,
      })
      setRows(result.content)
      setTotalPages(Math.max(result.totalPages, 1))
      setTotalElements(result.totalElements)
    } catch (err) {
      setError(auth.problemMessage(err, 'Impossible de charger les documents'))
    } finally {
      setLoading(false)
    }
  }, [auth, debouncedQ, kind, orgId, page, pageSize, status])

  useEffect(() => {
    void reload()
  }, [reload])

  useAutoReload(
    useCallback(() => {
      void reload()
    }, [reload]),
  )

  const kpi = useMemo(
    () => ({
      total: totalElements,
      issued: countByStatus(rows, ['ISSUED']),
      validatedOrSigned: countByStatus(rows, ['VALIDATED', 'SIGNED']),
      archived: countByStatus(rows, ['ARCHIVED']),
    }),
    [rows, totalElements],
  )

  const columns = useMemo<ColumnDef<LogisticsDocument>[]>(
    () => [
      {
        accessorKey: 'number',
        header: 'Document',
        cell: ({ row }) => (
          <div>
            <Link
              className="font-medium text-primary hover:underline"
              to={`/logistics-documents/${row.original.id}`}
            >
              {row.original.number}
            </Link>
            {row.original.title ? (
              <p className="mt-0.5 text-xs text-muted-foreground line-clamp-1">{row.original.title}</p>
            ) : null}
          </div>
        ),
      },
      {
        id: 'kind',
        header: 'Type',
        cell: ({ row }) => row.original.documentKindTitle || row.original.documentKind,
      },
      {
        id: 'source',
        header: 'Opération liée',
        cell: ({ row }) =>
          `${sourceTypeLabel(row.original.sourceEntityType)}${
            row.original.sourceNumber ? ` · ${row.original.sourceNumber}` : ''
          }`,
      },
      {
        id: 'status',
        header: 'Statut',
        cell: ({ row }) => (
          <Badge variant={documentStatusBadgeVariant(row.original.status)}>
            {documentStatusLabel(row.original.status)}
          </Badge>
        ),
      },
      {
        id: 'issued',
        header: 'Émis le',
        cell: ({ row }) => formatDateTime(row.original.issuedAt),
      },
      {
        id: 'actions',
        header: 'Actions',
        cell: ({ row }) => (
          <div className="flex justify-end gap-2">
            <TableViewAction to={`/logistics-documents/${row.original.id}`} label="Ouvrir" />
            {row.original.fileUrl ? (
              <button
                type="button"
                className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary"
                title="Télécharger le PDF"
                onClick={() =>
                  void logisticsDocumentsApi
                    .download(row.original.fileUrl!, `${row.original.number}.pdf`)
                    .then(() => toast.success('Téléchargement démarré'))
                    .catch((err) => toast.danger(auth.problemMessage(err, 'Échec du téléchargement')))
                }
              >
                <Download className="h-4 w-4" />
                <span className="sr-only sm:not-sr-only sm:inline">PDF</span>
              </button>
            ) : null}
          </div>
        ),
      },
    ],
    [auth, toast],
  )

  if (!orgId && loading) {
    return <LoadingState />
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Documents logistiques"
        subtitle="Imprimables pour l'entrepôt et le transport : réceptions, mouvements, inventaires et tournées."
      >
        <GenerateDocumentButton onCreated={(id) => void navigate(`/logistics-documents/${id}`)} />
      </PageHeader>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard label="Total" value={kpi.total} icon={FileStack} hint="Documents correspondants" />
        <KpiCard
          label="Émis"
          value={kpi.issued}
          icon={CheckCircle2}
          hint="En attente de validation (page courante)"
        />
        <KpiCard
          label="Validés / signés"
          value={kpi.validatedOrSigned}
          icon={CheckCircle2}
          hint="Page courante"
        />
        <KpiCard label="Archivés" value={kpi.archived} icon={Archive} hint="Page courante" />
      </div>

      <SectionCard>
        <FilterToolbar
          search={q}
          onSearchChange={setQ}
          searchPlaceholder="Rechercher n°, titre, source…"
          isFiltered={Boolean(debouncedQ.trim() || kind || status)}
          onReset={() => {
            setQ('')
            setKind('')
            setStatus('')
          }}
        >
          <FilterSelect
            value={kind}
            onValueChange={(v) => {
              setKind(v)
              setPage(0)
            }}
            options={[
              { value: '', label: 'Tous les types' },
              ...kindOptions.map((k) => ({ value: k.code, label: k.title })),
            ]}
            placeholder="Type de document"
            aria-label="Type de document"
          />
          <FilterSelect
            value={status}
            onValueChange={(v) => {
              setStatus(v)
              setPage(0)
            }}
            options={[
              { value: '', label: 'Tous les statuts' },
              { value: 'ISSUED', label: 'Émis' },
              { value: 'VALIDATED', label: 'Validé' },
              { value: 'SIGNED', label: 'Signé' },
              { value: 'ARCHIVED', label: 'Archivé' },
              { value: 'VOID', label: 'Annulé' },
              { value: 'DRAFT', label: 'Brouillon' },
            ]}
            placeholder="Statut"
            aria-label="Statut"
          />
        </FilterToolbar>

        {error ? <ErrorState message={error} onRetry={() => void reload()} /> : null}
        {loading ? <LoadingState /> : null}
        {!loading && !error ? (
          <>
            <DataTable
              columns={columns}
              data={rows}
              emptyMessage="Aucun document. Utilisez « Générer un document » pour créer un PDF à partir d’une réception, d’un mouvement ou d’un trajet."
            />
            <Pagination
              page={page + 1}
              totalPages={totalPages}
              totalItems={totalElements}
              pageSize={pageSize}
              onPageChange={(p) => setPage(p - 1)}
              onPageSizeChange={(s) => {
                setPageSize(s)
                setPage(0)
              }}
            />
          </>
        ) : null}
      </SectionCard>
    </div>
  )
}