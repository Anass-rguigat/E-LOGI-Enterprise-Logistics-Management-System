import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import type { Employee, WorkShift } from '../../core/api/page.types'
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
import { attendanceApi, workShiftsApi } from './attendance.api'
import { fromDateTimeLocal, toDateTimeLocal } from './attendance.format'
import { employeesApi } from '../hr/employees.api'
import { BackNav } from '@/shared/components/BackNav'
import {
  FormActions,
  FormGrid,
  FormGridFull,
  FormPage,
  FormSection,
} from '@/shared/components/FormSection'

type FormState = {
  employeeId: string
  shiftId: string
  attendanceDate: string
  checkInAt: string
  checkOutAt: string
  notes: string
  reason: string
}

const empty: FormState = {
  employeeId: '',
  shiftId: '',
  attendanceDate: new Date().toISOString().slice(0, 10),
  checkInAt: '',
  checkOutAt: '',
  notes: '',
  reason: '',
}

export function AttendanceFormPage() {
  const { attendanceId } = useParams()
  const isEdit = Boolean(attendanceId)
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const [form, setForm] = useState<FormState>(empty)
  const [employees, setEmployees] = useState<Employee[]>([])
  const [shifts, setShifts] = useState<WorkShift[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const loadShiftsForEmployee = useCallback(async (employee: Employee | undefined) => {
    if (!employee?.warehouseId) {
      setShifts([])
      return
    }
    try {
      const activeShifts = await workShiftsApi.listActive({
        warehouseId: employee.warehouseId,
        departmentId: employee.departmentId || undefined,
        positionId: employee.positionId || undefined,
      })
      setShifts(activeShifts)
    } catch {
      setShifts([])
    }
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const empPage = await employeesApi.list({ size: 200, status: 'ACTIVE' })
      setEmployees(empPage.content)

      if (attendanceId) {
        const record = await attendanceApi.get(attendanceId)
        setForm({
          employeeId: record.employeeId,
          shiftId: record.shiftId || '',
          attendanceDate: record.attendanceDate,
          checkInAt: toDateTimeLocal(record.checkInAt),
          checkOutAt: toDateTimeLocal(record.checkOutAt),
          notes: record.notes || '',
          reason: '',
        })
        const employee = empPage.content.find((e) => e.id === record.employeeId)
        await loadShiftsForEmployee(employee)
      } else {
        setShifts([])
      }
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load form data'))
    } finally {
      setLoading(false)
    }
  }, [attendanceId, auth, loadShiftsForEmployee])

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

  const shiftOptions = useMemo(
    () => [
      { value: '', label: 'No shift' },
      ...shifts.map((s) => ({
        value: s.id,
        label: `${s.code} — ${s.name}${s.departmentCode ? ` / ${s.departmentCode}` : ''}${s.positionCode ? ` / ${s.positionCode}` : ''}`,
      })),
    ],
    [shifts],
  )

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  async function onEmployeeChange(employeeId: string) {
    setForm((prev) => ({ ...prev, employeeId, shiftId: '' }))
    const employee = employees.find((e) => e.id === employeeId)
    await loadShiftsForEmployee(employee)
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setFormError('')
    if (!isEdit && !form.employeeId) {
      setFormError('Employee is required')
      return
    }
    if (!form.attendanceDate) {
      setFormError('Attendance date is required')
      return
    }
    if (!form.reason.trim()) {
      setFormError('Reason is required')
      return
    }
    setSaving(true)
    try {
      if (isEdit && attendanceId) {
        const saved = await attendanceApi.update(attendanceId, {
          shiftId: form.shiftId || null,
          checkInAt: fromDateTimeLocal(form.checkInAt),
          checkOutAt: fromDateTimeLocal(form.checkOutAt),
          notes: form.notes,
          reason: form.reason.trim(),
        })
        toast.success('Attendance updated')
        void navigate(`/attendance/${saved.id}`)
      } else {
        const saved = await attendanceApi.create({
          employeeId: form.employeeId,
          shiftId: form.shiftId || null,
          attendanceDate: form.attendanceDate,
          checkInAt: fromDateTimeLocal(form.checkInAt),
          checkOutAt: fromDateTimeLocal(form.checkOutAt),
          notes: form.notes,
          reason: form.reason.trim(),
        })
        toast.success('Attendance created')
        void navigate(`/attendance/${saved.id}`)
      }
    } catch (err) {
      setFormError(auth.problemMessage(err, 'Save failed'))
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <LoadingState />
  if (error) {
    return (
      <ErrorState title="Form unavailable" message={error}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  return (
    <div className="grid gap-6">
      <BackNav
        to={isEdit ? `/attendance/${attendanceId}` : '/attendance/records'}
        label="Back"
      />
      <PageHeader
        title={isEdit ? 'Edit attendance' : 'Manual attendance entry'}
        subtitle="Create attendance for any employee in scope. Employee self check-in/out is on My attendance."
      />

      <FormPage onSubmit={submit}>
        <FormSection title="Record">
          <FormGrid>
            {!isEdit ? (
              <FormGridFull>
                <Field label="Employee" htmlFor="att-employee" required>
                  <Select
                    id="att-employee"
                    value={form.employeeId}
                    onChange={(e) => void onEmployeeChange(e.target.value)}
                    options={employeeOptions}
                    required
                  />
                </Field>
              </FormGridFull>
            ) : null}
            <Field label="Date" htmlFor="att-date" required>
              <Input
                id="att-date"
                type="date"
                value={form.attendanceDate}
                onChange={(e) => setField('attendanceDate', e.target.value)}
                required
                disabled={isEdit}
              />
            </Field>
            <Field label="Shift" htmlFor="att-shift">
              <Select
                id="att-shift"
                value={form.shiftId}
                onChange={(e) => setField('shiftId', e.target.value)}
                options={shiftOptions}
              />
            </Field>
            <Field label="Check-in" htmlFor="att-in">
              <Input
                id="att-in"
                type="datetime-local"
                value={form.checkInAt}
                onChange={(e) => setField('checkInAt', e.target.value)}
              />
            </Field>
            <Field label="Check-out" htmlFor="att-out">
              <Input
                id="att-out"
                type="datetime-local"
                value={form.checkOutAt}
                onChange={(e) => setField('checkOutAt', e.target.value)}
              />
            </Field>
            <FormGridFull>
              <Field label="Notes" htmlFor="att-notes">
                <Textarea
                  id="att-notes"
                  value={form.notes}
                  onChange={(e) => setField('notes', e.target.value)}
                  rows={3}
                />
              </Field>
            </FormGridFull>
            <FormGridFull>
              <Field label="Reason" htmlFor="att-reason" required>
                <Textarea
                  id="att-reason"
                  value={form.reason}
                  onChange={(e) => setField('reason', e.target.value)}
                  rows={2}
                  required
                />
              </Field>
            </FormGridFull>
          </FormGrid>
        </FormSection>

        {formError ? <p className="text-sm text-destructive">{formError}</p> : null}

        <FormActions>
          <Button type="submit" loading={saving}>
            {isEdit ? 'Save changes' : 'Create record'}
          </Button>
        </FormActions>
      </FormPage>
    </div>
  )
}
