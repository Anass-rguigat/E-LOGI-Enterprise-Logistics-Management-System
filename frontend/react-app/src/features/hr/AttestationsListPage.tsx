import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import type { ColumnDef } from '@tanstack/react-table'
import { Download, Trash2 } from 'lucide-react'
import { useAuth } from '../../core/auth/AuthContext'
import { Can } from '../../core/permissions/Can'
import type { Attestation } from './attestations.api'
import { attestationsApi } from './attestations.api'
import { ATTESTATION_TYPE_OPTIONS } from './attestation.options'
import { AttestationPermissions } from './attestation.permissions'
import {
  Button,
  ErrorState,
  LoadingState,
  PageHeader,
  Pagination,
  useToast,
} from '../../shared/ui'
import { SectionCard } from '@/shared/components/SectionCard'
import { FilterSelect, FilterToolbar } from '@/shared/components/FilterToolbar'
import { DataTable } from '@/shared/components/DataTable'
import { TableActions, TableViewAction } from '@/shared/components/TableRowActions'
import { ConfirmDialog } from '@/shared/components/ConfirmDialog'
import { useAutoReload } from '@/shared/hooks/useAutoReload'

function formatDate(value: string | null | undefined) {
  if (!value) return '—'
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' }).format(new Date(value))
}

export function AttestationsListPage() {
  const auth = useAuth()
  const toast = useToast()

  const [q, setQ] = useState('')
  const [debouncedQ, setDebouncedQ] = useState('')
  const [type, setType] = useState('')
  const [rows, setRows] = useState<Attestation[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(20)
  const [totalPages, setTotalPages] = useState(1)
  const [totalElements, setTotalElements] = useState(0)
  const [deleteTarget, setDeleteTarget] = useState<Attestation | null>(null)
  const [busy, setBusy] = useState(false)

  const isFiltered = Boolean(debouncedQ.trim() || type)

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setDebouncedQ(q)
      setPage(0)
    }, 300)
    return () => window.clearTimeout(handle)
  }, [q])

  useEffect(() => {
    setPage(0)
  }, [type, pageSize])

  const reload = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const result = await attestationsApi.list({
        q: debouncedQ.trim() || undefined,
        type: type || undefined,
        page,
        size: pageSize,
      })
      setRows(result.content)
      setTotalPages(Math.max(result.totalPages, 1))
      setTotalElements(result.totalElements)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load attestations'))
    } finally {
      setLoading(false)
    }
  }, [auth, debouncedQ, page, pageSize, type])

  useEffect(() => {
    void reload()
  }, [reload])

  useAutoReload(
    useCallback(() => {
      void reload()
    }, [reload]),
  )

  async function confirmDelete() {
    if (!deleteTarget) return
    setBusy(true)
    try {
      await attestationsApi.remove(deleteTarget.id)
      toast.success('Attestation deleted')
      setDeleteTarget(null)
      await reload()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Delete failed'))
      setDeleteTarget(null)
    } finally {
      setBusy(false)
    }
  }

  const columns = useMemo<ColumnDef<Attestation, unknown>[]>(
    () => [
      {
        accessorKey: 'reference',
        header: 'Réf.',
        cell: ({ row }) => (
          <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{row.original.reference}</code>
        ),
      },
      {
        accessorKey: 'attestationTitle',
        header: 'Type',
        cell: ({ row }) => <span className="font-medium">{row.original.attestationTitle}</span>,
      },
      {
        id: 'employee',
        header: 'Employé',
        cell: ({ row }) => (
          <div className="grid gap-0.5">
            <span>{row.original.employeeName || '—'}</span>
            <span className="text-xs text-muted-foreground">{row.original.employeeNumber}</span>
          </div>
        ),
      },
      {
        id: 'issueDate',
        header: 'Date',
        cell: ({ row }) => (
          <span className="text-muted-foreground">{formatDate(row.original.issueDate)}</span>
        ),
      },
      {
        id: 'actions',
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => (
          <TableActions>
            <TableViewAction
              to={`/attestations/${row.original.id}`}
              label={`View ${row.original.reference}`}
            />
            <button
              type="button"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition-colors hover:bg-muted"
              title="Download PDF"
              aria-label={`Download ${row.original.reference}`}
              onClick={() =>
                void attestationsApi.download(
                  row.original.fileUrl,
                  `${row.original.reference}.pdf`,
                )
              }
            >
              <Download className="h-4 w-4" />
            </button>
            <Can permission={AttestationPermissions.GENERATE}>
              <button
                type="button"
                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-card text-muted-foreground transition-colors hover:border-destructive/40 hover:bg-destructive/10 hover:text-destructive"
                title="Delete"
                aria-label={`Delete ${row.original.reference}`}
                onClick={() => setDeleteTarget(row.original)}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </Can>
          </TableActions>
        ),
      },
    ],
    [],
  )

  if (loading && rows.length === 0) return <LoadingState />
  if (error && rows.length === 0) {
    return (
      <ErrorState title="Attestations unavailable" message={error}>
        <Button variant="secondary" type="button" onClick={() => void reload()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Attestations"
        subtitle="Générez des certificats RH professionnels (travail, salaire, congé, …)."
      >
        <Can permission={AttestationPermissions.GENERATE}>
          <Link to="/attestations/new">
            <Button type="button">Générer une attestation</Button>
          </Link>
        </Can>
      </PageHeader>

      <SectionCard title="Historique">
        <FilterToolbar
          search={q}
          onSearchChange={setQ}
          searchPlaceholder="Référence ou employé…"
          isFiltered={isFiltered}
          onReset={() => {
            setQ('')
            setType('')
          }}
        >
          <FilterSelect
            value={type}
            onValueChange={setType}
            options={[...ATTESTATION_TYPE_OPTIONS]}
            placeholder="Type"
            aria-label="Type"
          />
        </FilterToolbar>

        <DataTable columns={columns} data={rows} />

        <Pagination
          page={page + 1}
          totalPages={totalPages}
          totalItems={totalElements}
          pageSize={pageSize}
          onPageChange={(oneBased) => setPage(oneBased - 1)}
          onPageSizeChange={(size) => {
            setPageSize(size)
            setPage(0)
          }}
        />
      </SectionCard>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Supprimer cette attestation ?"
        description="Le document restera archivé côté fichiers ; l'entrée disparaîtra de la liste."
        confirmLabel="Supprimer"
        danger
        confirmLoading={busy}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
