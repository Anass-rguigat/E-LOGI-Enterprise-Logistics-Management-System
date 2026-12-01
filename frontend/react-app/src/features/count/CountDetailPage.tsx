import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { useParams } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import {
  Button,
  ErrorState,
  Field,
  Input,
  LoadingState,
  PageHeader,
  Select,
  useToast,
} from '../../shared/ui'
import { Can } from '../../core/permissions/Can'
import type { Employee } from '../../core/api/page.types'
import { employeesApi } from '../hr/employees.api'
import {
  inventoryCountsApi,
  type InventoryCount,
  type LedgerMovement,
} from './count.api'
import { CountPermissions } from './count.permissions'
import { BackNav } from '@/shared/components/BackNav'
import { SectionCard } from '@/shared/components/SectionCard'
import { StatusBadge } from '@/shared/components/StatusBadge'

export function CountDetailPage() {
  const { countId } = useParams()
  const auth = useAuth()
  const toast = useToast()

  const [doc, setDoc] = useState<InventoryCount | null>(null)
  const [ledger, setLedger] = useState<LedgerMovement[]>([])
  const [employees, setEmployees] = useState<Employee[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [employeeId, setEmployeeId] = useState('')
  const [countedDrafts, setCountedDrafts] = useState<Record<string, string>>({})

  const load = useCallback(async () => {
    if (!countId) return
    setLoading(true)
    setError(null)
    try {
      const c = await inventoryCountsApi.get(countId)
      setDoc(c)
      const drafts: Record<string, string> = {}
      for (const line of c.lines) {
        drafts[line.id] = line.countedQty == null ? '' : String(line.countedQty)
      }
      setCountedDrafts(drafts)
      const [emps, led] = await Promise.all([
        employeesApi.list({
          size: 100,
          warehouseId: c.warehouseId,
          status: 'ACTIVE',
        }),
        c.status === 'POSTED' || c.status === 'CANCELLED'
          ? inventoryCountsApi.ledger(countId)
          : Promise.resolve([] as LedgerMovement[]),
      ])
      setEmployees(emps.content)
      setLedger(led)
      if (!employeeId && emps.content[0]) setEmployeeId(emps.content[0].id)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load count'))
    } finally {
      setLoading(false)
    }
  }, [auth, countId, employeeId])

  useEffect(() => {
    void load()
  }, [load])

  const employeeOptions = useMemo(
    () => [
      { value: '', label: 'Select employee' },
      ...employees.map((e) => ({
        value: e.id,
        label: `${e.employeeNumber} — ${e.firstName} ${e.lastName}`,
      })),
    ],
    [employees],
  )

  async function run(action: () => Promise<InventoryCount>, ok: string) {
    setBusy(true)
    try {
      const next = await action()
      setDoc(next)
      toast.success(ok)
      if (next.status === 'POSTED' || next.status === 'CANCELLED') {
        setLedger(await inventoryCountsApi.ledger(next.id))
      }
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Action failed'))
    } finally {
      setBusy(false)
    }
  }

  async function generateLines() {
    if (!countId) return
    setBusy(true)
    try {
      const next = await inventoryCountsApi.generateLines(countId)
      setDoc(next)
      toast.success('Lines generated')
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Generate failed'))
    } finally {
      setBusy(false)
    }
  }

  async function saveCounted(lineId: string) {
    if (!countId) return
    const raw = countedDrafts[lineId]
    if (raw === undefined || raw === '') {
      toast.danger('Enter counted qty')
      return
    }
    setBusy(true)
    try {
      await inventoryCountsApi.updateCountedQty(countId, lineId, {
        countedQty: Number(raw),
        countedByEmployeeId: employeeId || undefined,
      })
      toast.success('Counted qty saved')
      await load()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Save failed'))
    } finally {
      setBusy(false)
    }
  }

  async function assignEmployee(event: FormEvent) {
    event.preventDefault()
    if (!countId || !employeeId) {
      toast.danger('Employee is required')
      return
    }
    setBusy(true)
    try {
      await inventoryCountsApi.assign(countId, { employeeId, role: 'COUNTER' })
      toast.success('Employee assigned')
      await load()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Assign failed'))
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <LoadingState />
  if (error || !doc) {
    return (
      <ErrorState title="Count unavailable" message={error || 'Not found'}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  const isDraft = doc.status === 'DRAFT'
  const discrepancies = doc.lines.filter(
    (l) => l.discrepancyType && l.discrepancyType !== 'MATCH',
  )

  return (
    <div className="grid gap-6">
      <BackNav to="/inventory-counts" label="Counts" />
      <PageHeader
        title={doc.number}
        subtitle={`${doc.countScope} · ${doc.countMode}${doc.blindCount ? ' · Blind' : ''}`}
      >
        <StatusBadge status={doc.status} />
        {isDraft ? (
          <Can permission={CountPermissions.CREATE}>
            <Button type="button" variant="secondary" loading={busy} onClick={() => void generateLines()}>
              Generate lines
            </Button>
          </Can>
        ) : null}
        {doc.status === 'DRAFT' ? (
          <Can permission={CountPermissions.VALIDATE}>
            <Button
              type="button"
              loading={busy}
              onClick={() => void run(() => inventoryCountsApi.validate(doc.id), 'Validated')}
            >
              Validate
            </Button>
          </Can>
        ) : null}
        {doc.status === 'VALIDATED' ? (
          <Can permission={CountPermissions.APPROVE}>
            <Button
              type="button"
              loading={busy}
              onClick={() => void run(() => inventoryCountsApi.approve(doc.id), 'Approved')}
            >
              Approve
            </Button>
          </Can>
        ) : null}
        {doc.status === 'APPROVED' ? (
          <Can permission={CountPermissions.POST}>
            <Button
              type="button"
              loading={busy}
              onClick={() => void run(() => inventoryCountsApi.post(doc.id), 'Posted')}
            >
              Post
            </Button>
          </Can>
        ) : null}
        {doc.status !== 'CANCELLED' ? (
          <Can permission={CountPermissions.CANCEL}>
            <Button
              type="button"
              variant="secondary"
              loading={busy}
              onClick={() =>
                void run(() => inventoryCountsApi.cancel(doc.id, 'Cancelled from UI'), 'Cancelled')
              }
            >
              Cancel
            </Button>
          </Can>
        ) : null}
      </PageHeader>

      <SectionCard title="Header">
        <dl className="grid gap-3 sm:grid-cols-2">
          <div>
            <dt className="text-xs text-muted-foreground">Warehouse</dt>
            <dd>{doc.warehouseId.slice(0, 8)}…</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Frozen at</dt>
            <dd>{doc.frozenAt ? new Date(doc.frozenAt).toLocaleString() : '—'}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs text-muted-foreground">Notes</dt>
            <dd className="whitespace-pre-wrap">{doc.notes || '—'}</dd>
          </div>
        </dl>
      </SectionCard>

      {isDraft ? (
        <SectionCard title="Assignments">
          <form onSubmit={assignEmployee} className="mb-4 flex flex-wrap items-end gap-3">
            <Field label="Employee" htmlFor="cnt-emp">
              <Select
                id="cnt-emp"
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
                options={employeeOptions}
              />
            </Field>
            <Button type="submit" loading={busy}>
              Assign counter
            </Button>
          </form>
          <ul className="grid gap-2">
            {doc.assignments.length === 0 ? (
              <li className="text-sm text-muted-foreground">No assignments yet.</li>
            ) : (
              doc.assignments.map((a) => (
                <li key={a.id} className="rounded-md border border-border px-3 py-2 text-sm">
                  {a.role} · employee {a.employeeId.slice(0, 8)}… · {a.status}
                </li>
              ))
            )}
          </ul>
        </SectionCard>
      ) : doc.assignments.length > 0 ? (
        <SectionCard title="Assignments">
          <ul className="grid gap-2">
            {doc.assignments.map((a) => (
              <li key={a.id} className="text-sm">
                {a.role} · {a.employeeId.slice(0, 8)}… · {a.status}
              </li>
            ))}
          </ul>
        </SectionCard>
      ) : null}

      <SectionCard title="Count lines">
        <ul className="grid gap-3">
          {doc.lines.length === 0 ? (
            <li className="text-sm text-muted-foreground">No lines yet. Generate from balances.</li>
          ) : (
            doc.lines.map((line) => (
              <li key={line.id} className="rounded-md border border-border px-3 py-3 text-sm">
                <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1">
                  <span>#{line.lineNo}</span>
                  <span>product {line.productId.slice(0, 8)}…</span>
                  <span>loc {line.locationId.slice(0, 8)}…</span>
                  {line.lotId ? <span>lot {line.lotId.slice(0, 8)}…</span> : null}
                  <span>
                    system{' '}
                    {line.systemQty == null ? (doc.blindCount && isDraft ? 'hidden' : '—') : line.systemQty}
                  </span>
                  {line.varianceQty != null ? (
                    <span>
                      variance {line.varianceQty} ({line.discrepancyType})
                    </span>
                  ) : null}
                </div>
                {isDraft ? (
                  <div className="flex flex-wrap items-end gap-2">
                    <Field label="Counted qty" htmlFor={`cnt-qty-${line.id}`}>
                      <Input
                        id={`cnt-qty-${line.id}`}
                        type="number"
                        min={0}
                        step="0.001"
                        value={countedDrafts[line.id] ?? ''}
                        onChange={(e) =>
                          setCountedDrafts((prev) => ({ ...prev, [line.id]: e.target.value }))
                        }
                      />
                    </Field>
                    <Button type="button" loading={busy} onClick={() => void saveCounted(line.id)}>
                      Save
                    </Button>
                  </div>
                ) : (
                  <div>counted {line.countedQty ?? '—'}</div>
                )}
              </li>
            ))
          )}
        </ul>
      </SectionCard>

      {discrepancies.length > 0 ? (
        <SectionCard title="Discrepancies">
          <ul className="grid gap-2">
            {discrepancies.map((line) => (
              <li key={line.id} className="text-sm">
                #{line.lineNo} {line.discrepancyType} variance {line.varianceQty}
              </li>
            ))}
          </ul>
        </SectionCard>
      ) : null}

      {ledger.length > 0 ? (
        <SectionCard title="Stock ledger">
          <ul className="grid gap-2">
            {ledger.map((m) => (
              <li key={m.id} className="text-sm">
                {m.movementType} qty {m.qty} · {m.reason || m.reference || '—'}
              </li>
            ))}
          </ul>
        </SectionCard>
      ) : null}
    </div>
  )
}
