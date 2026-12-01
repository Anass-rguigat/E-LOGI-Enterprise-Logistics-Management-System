import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import { usePermissions } from '../../core/permissions/PermissionContext'
import type { Employee } from '../../core/api/page.types'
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
import { leavesApi } from './leave.api'
import { LEAVE_TYPE_FORM_OPTIONS } from './leave.options'
import { LeavePermissions } from './leave.permissions'
import { employeesApi } from '../hr/employees.api'
import { BackNav } from '@/shared/components/BackNav'
import { FileUploadField } from '@/shared/components/FileUploadField'
import {
  FormActions,
  FormGrid,
  FormGridFull,
  FormPage,
  FormSection,
} from '@/shared/components/FormSection'

export function LeaveRequestFormPage() {
  const auth = useAuth()
  const perms = usePermissions()
  const toast = useToast()
  const navigate = useNavigate()
  const canPickEmployee =
    perms.has(LeavePermissions.APPROVE) || perms.has(LeavePermissions.READ)

  const [employees, setEmployees] = useState<Employee[]>([])
  const [employeeId, setEmployeeId] = useState('')
  const [leaveType, setLeaveType] = useState('ANNUAL')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [reason, setReason] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [loading, setLoading] = useState(canPickEmployee)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [formError, setFormError] = useState('')

  const loadEmployees = useCallback(async () => {
    if (!canPickEmployee) {
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const page = await employeesApi.list({ size: 100, status: 'ACTIVE' })
      setEmployees(page.content)
      if (page.content[0]) setEmployeeId(page.content[0].id)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load employees'))
    } finally {
      setLoading(false)
    }
  }, [auth, canPickEmployee])

  useEffect(() => {
    void loadEmployees()
  }, [loadEmployees])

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

  async function submit(event: FormEvent) {
    event.preventDefault()
    setFormError('')
    if (canPickEmployee && !employeeId) {
      setFormError('Employee is required')
      return
    }
    if (!leaveType || !startDate || !endDate) {
      setFormError('Type and dates are required')
      return
    }
    if (endDate < startDate) {
      setFormError('End date must be on or after start date')
      return
    }
    if (!reason.trim()) {
      setFormError('Reason is required')
      return
    }
    setSaving(true)
    try {
      const created = await leavesApi.create({
        employeeId: canPickEmployee ? employeeId : undefined,
        leaveType,
        startDate,
        endDate,
        reason: reason.trim(),
        file,
      })
      toast.success('Leave request submitted')
      void navigate(`/leaves/${created.id}`)
    } catch (err) {
      setFormError(auth.problemMessage(err, 'Submit failed'))
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <LoadingState />
  if (error) {
    return (
      <ErrorState title="Leave form unavailable" message={error}>
        <Button variant="secondary" type="button" onClick={() => void loadEmployees()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  return (
    <div className="grid gap-6">
      <BackNav to="/leaves" label="Leave requests" />
      <PageHeader
        title="Request leave"
        subtitle="Provide a reason. Attach a supporting document when needed."
      />

      <FormPage onSubmit={submit}>
        <FormSection title="Leave details">
          <FormGrid>
            {canPickEmployee ? (
              <FormGridFull>
                <Field label="Employee" htmlFor="leave-emp" required>
                  <Select
                    id="leave-emp"
                    value={employeeId}
                    onChange={(e) => setEmployeeId(e.target.value)}
                    options={employeeOptions}
                    required
                  />
                </Field>
              </FormGridFull>
            ) : null}
            <Field label="Type" htmlFor="leave-type" required>
              <Select
                id="leave-type"
                value={leaveType}
                onChange={(e) => setLeaveType(e.target.value)}
                options={[...LEAVE_TYPE_FORM_OPTIONS]}
                required
              />
            </Field>
            <Field label="Start date" htmlFor="leave-start" required>
              <Input
                id="leave-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
              />
            </Field>
            <Field label="End date" htmlFor="leave-end" required>
              <Input
                id="leave-end"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                required
              />
            </Field>
            <FormGridFull>
              <Field label="Reason" htmlFor="leave-reason" required>
                <Textarea
                  id="leave-reason"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={4}
                  required
                  placeholder="Why is leave needed?"
                />
              </Field>
            </FormGridFull>
            <FormGridFull>
              <Field label="Supporting document" htmlFor="leave-file" hint="Optional PDF or image">
                <FileUploadField
                  label={file ? 'Change file' : 'Upload file'}
                  hint={file ? file.name : 'PDF, JPEG, or PNG if a document is required'}
                  onSelect={(selected) => setFile(selected)}
                  onClear={file ? () => setFile(null) : undefined}
                />
              </Field>
            </FormGridFull>
          </FormGrid>
        </FormSection>

        {formError ? <p className="text-sm text-destructive">{formError}</p> : null}

        <FormActions>
          <Button type="submit" loading={saving}>
            Submit request
          </Button>
        </FormActions>
      </FormPage>
    </div>
  )
}
