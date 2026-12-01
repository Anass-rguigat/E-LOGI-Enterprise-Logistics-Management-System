import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import type { CatalogPermission } from '../../core/api/page.types'
import {
  Button,
  ErrorState,
  Field,
  Input,
  LoadingState,
  PageHeader,
  useToast,
} from '../../shared/ui'
import { permissionsApi } from '../permissions/permissions.api'
import { rolesApi } from './roles.api'
import { BackNav } from '@/shared/components/BackNav'
import {
  FormActions,
  FormGrid,
  FormGridFull,
  FormPage,
  FormSection,
} from '@/shared/components/FormSection'
import { PermissionPicker } from '@/shared/components/PermissionPicker'

function slugRoleCode(name: string): string {
  const slug = name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
  if (!slug) return ''
  return /^[A-Z]/.test(slug) ? slug.slice(0, 64) : `R_${slug}`.slice(0, 64)
}

export function RoleCreatePage() {
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const [catalog, setCatalog] = useState<CatalogPermission[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [codeTouched, setCodeTouched] = useState(false)
  const [permFilter, setPermFilter] = useState('')

  useEffect(() => {
    setLoading(true)
    void permissionsApi
      .list()
      .then(setCatalog)
      .catch((err) => setLoadError(auth.problemMessage(err, 'Failed to load permissions')))
      .finally(() => setLoading(false))
  }, [auth])

  const modules = useMemo(() => {
    const needle = permFilter.trim().toLowerCase()
    const groups = new Map<string, CatalogPermission[]>()
    for (const p of catalog) {
      if (
        needle &&
        !p.code.toLowerCase().includes(needle) &&
        !(p.description || '').toLowerCase().includes(needle) &&
        !p.module.toLowerCase().includes(needle)
      ) {
        continue
      }
      const list = groups.get(p.module) ?? []
      list.push(p)
      groups.set(p.module, list)
    }
    return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b))
  }, [catalog, permFilter])

  function onNameChange(value: string) {
    setName(value)
    if (!codeTouched) setCode(slugRoleCode(value))
  }

  function toggle(codeValue: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(codeValue)) next.delete(codeValue)
      else next.add(codeValue)
      return next
    })
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setFormError('')
    if (!code.trim() || !name.trim()) {
      setFormError('Code and name are required')
      return
    }
    setSaving(true)
    try {
      const created = await rolesApi.create({
        code: code.trim(),
        name: name.trim(),
        description: description.trim() || undefined,
        permissionCodes: [...selected],
      })
      toast.success('Role created')
      void navigate(`/roles/${encodeURIComponent(created.code)}`)
    } catch (err) {
      setFormError(auth.problemMessage(err, 'Create failed'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="grid w-full gap-6">
      <BackNav to="/roles" label="Roles" />
      <PageHeader
        title="Create role"
        subtitle="Name the role and choose which permissions it includes."
      />

      {loading ? <LoadingState /> : null}
      {loadError ? <ErrorState title="Could not load permissions" message={loadError} /> : null}

      {!loading && !loadError ? (
        <FormPage onSubmit={submit}>
          <FormSection
            title="Basics"
            description="Code is derived from the name; you can override it."
          >
            <FormGrid>
              <Field label="Name" htmlFor="rc-name" required>
                <Input
                  id="rc-name"
                  value={name}
                  onChange={(e) => onNameChange(e.target.value)}
                  required
                />
              </Field>
              <Field label="Code" htmlFor="rc-code" hint="[A-Z][A-Z0-9_]{1,63}" required>
                <Input
                  id="rc-code"
                  value={code}
                  onChange={(e) => {
                    setCodeTouched(true)
                    setCode(e.target.value.toUpperCase())
                  }}
                  required
                />
              </Field>
              <FormGridFull>
                <Field label="Description" htmlFor="rc-desc">
                  <Input
                    id="rc-desc"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </Field>
              </FormGridFull>
            </FormGrid>
          </FormSection>

          <FormSection
            title="Permissions"
            description={`${selected.size} selected. Grouped by module for easier scanning.`}
            footer={
              <FormActions error={formError}>
                <Link to="/roles">
                  <Button variant="secondary" type="button">
                    Cancel
                  </Button>
                </Link>
                <Button type="submit" loading={saving}>
                  Create role
                </Button>
              </FormActions>
            }
          >
            <Field label="Filter permissions" htmlFor="rc-perm-q">
              <Input
                id="rc-perm-q"
                value={permFilter}
                onChange={(e) => setPermFilter(e.target.value)}
                placeholder="Search code, module, or description"
              />
            </Field>
            <PermissionPicker
              modules={modules}
              selected={selected}
              onToggle={toggle}
              idPrefix="rc"
            />
          </FormSection>
        </FormPage>
      ) : null}
    </div>
  )
}
