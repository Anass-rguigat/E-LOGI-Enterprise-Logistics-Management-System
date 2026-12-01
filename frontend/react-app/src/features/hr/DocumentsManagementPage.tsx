import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import type { ColumnDef } from '@tanstack/react-table'
import { Download, Trash2 } from 'lucide-react'
import { useAuth } from '../../core/auth/AuthContext'
import { usePermissions } from '../../core/permissions/PermissionContext'
import type { DocumentType, Employee, EmployeeDocument } from '../../core/api/page.types'
import {
  Button,
  ErrorState,
  Field,
  LoadingState,
  PageHeader,
  Select,
  useToast,
} from '../../shared/ui'
import { employeesApi } from './employees.api'
import { documentTypesApi } from './documentTypes.api'
import { employeeDocumentsApi } from './employeeDocuments.api'
import { SectionCard } from '@/shared/components/SectionCard'
import { DataTable } from '@/shared/components/DataTable'
import { ConfirmDialog } from '@/shared/components/ConfirmDialog'
import { FileUploadField } from '@/shared/components/FileUploadField'
import { FilterSelect, FilterToolbar } from '@/shared/components/FilterToolbar'
import { FormGrid, FormGridFull } from '@/shared/components/FormSection'
import { Badge } from '@/components/ui/badge'

function formatBytes(n: number) {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`
  return `${(n / (1024 * 1024)).toFixed(1)} MB`
}

export function DocumentsManagementPage() {
  const auth = useAuth()
  const perms = usePermissions()
  const toast = useToast()

  const canRead = perms.has('EMPLOYEE_DOCUMENT_READ')
  const canCreate = perms.has('EMPLOYEE_DOCUMENT_CREATE')
  const canDelete = perms.has('EMPLOYEE_DOCUMENT_DELETE')

  const [employees, setEmployees] = useState<Employee[]>([])
  const [types, setTypes] = useState<DocumentType[]>([])

  // Upload form
  const [uploadEmployeeId, setUploadEmployeeId] = useState('')
  const [uploadTypeId, setUploadTypeId] = useState('')
  const [pendingFile, setPendingFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [formError, setFormError] = useState('')

  // List filters
  const [filterEmployeeId, setFilterEmployeeId] = useState('')
  const [filterTypeId, setFilterTypeId] = useState('')
  const [docs, setDocs] = useState<EmployeeDocument[]>([])
  const [bootLoading, setBootLoading] = useState(true)
  const [docsLoading, setDocsLoading] = useState(false)
  const [bootError, setBootError] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<EmployeeDocument | null>(null)
  const [deleting, setDeleting] = useState(false)

  const boot = useCallback(async () => {
    setBootLoading(true)
    setBootError(null)
    try {
      const [empPage, activeTypes] = await Promise.all([
        employeesApi.list({ size: 200, status: 'ACTIVE' }),
        documentTypesApi.listActive(),
      ])
      setEmployees(empPage.content)
      setTypes(activeTypes)
      if (!uploadTypeId && activeTypes[0]) {
        setUploadTypeId(activeTypes[0].id)
      }
    } catch (err) {
      setBootError(auth.problemMessage(err, 'Failed to load employees or document types'))
    } finally {
      setBootLoading(false)
    }
  }, [auth, uploadTypeId])

  useEffect(() => {
    void boot()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once on mount
  }, [])

  const loadDocs = useCallback(async () => {
    if (!canRead) {
      setDocs([])
      return
    }
    setDocsLoading(true)
    try {
      const list = await employeeDocumentsApi.search({
        employeeId: filterEmployeeId || undefined,
        documentTypeId: filterTypeId || undefined,
      })
      setDocs(list)
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Failed to load documents'))
      setDocs([])
    } finally {
      setDocsLoading(false)
    }
  }, [auth, canRead, filterEmployeeId, filterTypeId, toast])

  useEffect(() => {
    void loadDocs()
  }, [loadDocs])

  async function submitUpload(event: FormEvent) {
    event.preventDefault()
    setFormError('')
    if (!uploadEmployeeId) {
      setFormError('Select an employee')
      return
    }
    if (!uploadTypeId) {
      setFormError('Select a document type')
      return
    }
    if (!pendingFile) {
      setFormError('Choose a file to upload')
      return
    }
    setUploading(true)
    try {
      await employeeDocumentsApi.upload(uploadEmployeeId, {
        documentTypeId: uploadTypeId,
        file: pendingFile,
      })
      toast.success('Document uploaded')
      setPendingFile(null)
      await loadDocs()
    } catch (err) {
      setFormError(auth.problemMessage(err, 'Upload failed'))
    } finally {
      setUploading(false)
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await employeeDocumentsApi.remove(deleteTarget.employeeId, deleteTarget.id)
      toast.success('Document removed')
      setDeleteTarget(null)
      await loadDocs()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Delete failed'))
      setDeleteTarget(null)
    } finally {
      setDeleting(false)
    }
  }

  const employeeOptions = useMemo(
    () =>
      employees.map((e) => ({
        value: e.id,
        label: `${e.employeeNumber} — ${e.firstName} ${e.lastName}`,
      })),
    [employees],
  )

  const typeOptions = useMemo(
    () =>
      types.map((t) => ({
        value: t.id,
        label: `${t.code} — ${t.name}`,
      })),
    [types],
  )

  const filterEmployeeOptions = useMemo(
    () => [{ value: '', label: 'All employees' }, ...employeeOptions],
    [employeeOptions],
  )

  const filterTypeOptions = useMemo(
    () => [{ value: '', label: 'All types' }, ...typeOptions],
    [typeOptions],
  )

  const isFiltered = Boolean(filterEmployeeId || filterTypeId)

  const columns = useMemo<ColumnDef<EmployeeDocument, unknown>[]>(
    () => [
      {
        id: 'employee',
        header: 'Employee',
        cell: ({ row }) => (
          <div className="grid gap-0.5">
            <span className="font-medium">{row.original.employeeName || '—'}</span>
            <code className="text-xs text-muted-foreground">
              {row.original.employeeNumber || row.original.employeeId}
            </code>
          </div>
        ),
      },
      {
        id: 'type',
        header: 'Type',
        cell: ({ row }) => (
          <div className="grid gap-0.5">
            <span className="font-medium">{row.original.documentTypeName || '—'}</span>
            <code className="text-xs text-muted-foreground">{row.original.documentTypeCode}</code>
          </div>
        ),
      },
      {
        accessorKey: 'documentNumber',
        header: 'Number',
        cell: ({ row }) => (
          <code className="rounded bg-muted px-1.5 py-0.5 text-xs">
            {row.original.documentNumber || '—'}
          </code>
        ),
      },
      {
        id: 'file',
        header: 'File',
        cell: ({ row }) => (
          <div className="grid gap-0.5">
            <span>{row.original.title || row.original.originalFilename || '—'}</span>
            <span className="text-xs text-muted-foreground">
              {row.original.contentType || '—'} · {formatBytes(row.original.sizeBytes)}
            </span>
          </div>
        ),
      },
      {
        id: 'dates',
        header: 'Uploaded',
        cell: ({ row }) => (
          <span className="text-sm text-muted-foreground">
            {row.original.createdAt ? new Date(row.original.createdAt).toLocaleString() : '—'}
          </span>
        ),
      },
      {
        id: 'actions',
        header: () => <span className="sr-only">Actions</span>,
        cell: ({ row }) => (
          <div className="flex justify-end gap-1">
            <Button
              type="button"
              variant="ghost"
              aria-label="Download"
              onClick={() =>
                void employeeDocumentsApi
                  .download(
                    row.original.fileUrl,
                    row.original.originalFilename || row.original.documentTypeCode || 'document',
                  )
                  .catch((err) => toast.danger(auth.problemMessage(err, 'Download failed')))
              }
            >
              <Download className="h-4 w-4" />
            </Button>
            {canDelete ? (
              <Button
                type="button"
                variant="ghost"
                aria-label="Delete"
                onClick={() => setDeleteTarget(row.original)}
              >
                <Trash2 className="h-4 w-4 text-destructive" />
              </Button>
            ) : null}
          </div>
        ),
      },
    ],
    [auth, canDelete, toast],
  )

  if (!canRead && !canCreate) {
    return (
      <ErrorState
        title="No access"
        message="You need document permissions to manage employee documents."
      />
    )
  }

  if (bootLoading) return <LoadingState />
  if (bootError) {
    return (
      <ErrorState title="Documents unavailable" message={bootError}>
        <Button variant="secondary" type="button" onClick={() => void boot()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Documents"
        subtitle="Select an employee, choose a document type, then upload the file."
      />

      {canCreate ? (
        <SectionCard title="Upload document">
          <form className="grid gap-4" onSubmit={submitUpload} noValidate>
            <FormGrid>
              <Field label="Employee" htmlFor="doc-employee">
                <Select
                  id="doc-employee"
                  value={uploadEmployeeId}
                  onChange={(e) => setUploadEmployeeId(e.target.value)}
                  options={employeeOptions}
                  placeholder="Select employee"
                />
              </Field>
              <Field label="Document type" htmlFor="doc-type">
                <Select
                  id="doc-type"
                  value={uploadTypeId}
                  onChange={(e) => setUploadTypeId(e.target.value)}
                  options={typeOptions}
                  placeholder="Select type"
                />
              </Field>
              <FormGridFull>
                <FileUploadField
                  accept="application/pdf,image/jpeg,image/png,image/webp,image/gif"
                  label={pendingFile ? pendingFile.name : 'Choose file'}
                  uploading={uploading}
                  onSelect={async (file) => {
                    setPendingFile(file)
                    setFormError('')
                  }}
                  onClear={
                    pendingFile
                      ? async () => {
                          setPendingFile(null)
                        }
                      : undefined
                  }
                />
              </FormGridFull>
            </FormGrid>
            {formError ? (
              <p className="text-sm text-destructive" role="alert">
                {formError}
              </p>
            ) : null}
            <div>
              <Button type="submit" loading={uploading}>
                Upload
              </Button>
            </div>
          </form>
        </SectionCard>
      ) : null}

      {canRead ? (
        <SectionCard
          title="All documents"
          description="Filter by employee and/or document type."
          headerAction={<Badge variant="secondary">{docs.length} file(s)</Badge>}
        >
          <FilterToolbar
            isFiltered={isFiltered}
            onReset={() => {
              setFilterEmployeeId('')
              setFilterTypeId('')
            }}
          >
            <FilterSelect
              value={filterEmployeeId}
              onValueChange={setFilterEmployeeId}
              options={filterEmployeeOptions}
              placeholder="Employee"
              aria-label="Filter by employee"
            />
            <FilterSelect
              value={filterTypeId}
              onValueChange={setFilterTypeId}
              options={filterTypeOptions}
              placeholder="Document type"
              aria-label="Filter by document type"
            />
          </FilterToolbar>

          {docsLoading ? (
            <LoadingState />
          ) : (
            <DataTable
              columns={columns}
              data={docs}
              emptyTitle="No documents"
              emptyMessage="No documents match the selected filters."
            />
          )}
        </SectionCard>
      ) : null}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove document?"
        description="The document will be removed from this employee."
        confirmLabel="Remove"
        danger
        confirmLoading={deleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
