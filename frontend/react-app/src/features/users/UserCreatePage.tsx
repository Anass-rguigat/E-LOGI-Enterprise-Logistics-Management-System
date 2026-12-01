import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import type { Employee, Role } from '../../core/api/page.types'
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
import { rolesApi } from '../roles/roles.api'
import { employeesApi } from '../hr/employees.api'
import { geoApi, type GeoOption } from '../hr/geo.api'
import { usersApi } from './users.api'
import { BackNav } from '@/shared/components/BackNav'
import { ChoiceCard, ChoiceGrid } from '@/shared/components/ChoiceCard'
import {
  FormActions,
  FormGrid,
  FormGridFull,
  FormPage,
  FormSection,
} from '@/shared/components/FormSection'

function toSelectOptions(options: GeoOption[], placeholder: string) {
  return [{ value: '', label: placeholder }, ...options.map((o) => ({ value: o.value, label: o.label }))]
}

export function UserCreatePage() {
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const [roles, setRoles] = useState<Role[]>([])
  const [unlinked, setUnlinked] = useState<Employee[]>([])
  const [rolesLoading, setRolesLoading] = useState(true)
  const [rolesError, setRolesError] = useState<string | null>(null)
  const [selectedRoles, setSelectedRoles] = useState<Set<string>>(new Set())
  const [employeeId, setEmployeeId] = useState('')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [geoLoading, setGeoLoading] = useState(false)

  const [email, setEmail] = useState('')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [phone, setPhone] = useState('')
  const [country, setCountry] = useState('')
  const [region, setRegion] = useState('')
  const [city, setCity] = useState('')
  const [postalCode, setPostalCode] = useState('')
  const [timezone, setTimezone] = useState('')
  const [bio, setBio] = useState('')

  const [countries, setCountries] = useState<GeoOption[]>([])
  const [regions, setRegions] = useState<GeoOption[]>([])
  const [cities, setCities] = useState<GeoOption[]>([])
  const [postalCodes, setPostalCodes] = useState<GeoOption[]>([])
  const [timezones, setTimezones] = useState<GeoOption[]>([])

  useEffect(() => {
    setRolesLoading(true)
    setRolesError(null)
    void Promise.all([
      rolesApi.list(),
      employeesApi.unlinked({ size: 100 }),
      geoApi.countries(),
      geoApi.timezones(),
    ])
      .then(([roleList, empPage, countryList, tzList]) => {
        setRoles(roleList.filter((r) => r.code !== 'SUPER_ADMIN'))
        setUnlinked(empPage.content)
        setCountries(countryList)
        setTimezones(tzList)
      })
      .catch((err) => setRolesError(auth.problemMessage(err, 'Failed to load form data')))
      .finally(() => setRolesLoading(false))
  }, [auth])

  function toggleRole(code: string) {
    setSelectedRoles((prev) => {
      const next = new Set(prev)
      if (next.has(code)) next.delete(code)
      else next.add(code)
      return next
    })
  }

  async function loadLocationCascade(opts: {
    countryCode: string
    regionValue?: string | null
    cityValue?: string | null
    postalValue?: string | null
    timezoneValue?: string | null
  }) {
    const { countryCode, regionValue, cityValue, postalValue, timezoneValue } = opts
    setGeoLoading(true)
    try {
      const regionList = await geoApi.regions(countryCode)
      setRegions(regionList)

      if (regionValue) {
        const cityList = await geoApi.cities(countryCode, regionValue)
        setCities(cityList)
        const cityOpt = cityList.find((c) => c.value === cityValue)
        if (timezoneValue) {
          setTimezone(timezoneValue)
        } else if (cityOpt?.timezone) {
          setTimezone(cityOpt.timezone)
        }
        if (cityValue) {
          const postalList = await geoApi.postalCodes(countryCode, regionValue, cityValue)
          setPostalCodes(postalList)
          setPostalCode(postalValue || '')
        } else {
          setPostalCodes([])
          setPostalCode('')
        }
      } else {
        setCities([])
        setPostalCodes([])
        setPostalCode('')
      }
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Failed to load location options'))
    } finally {
      setGeoLoading(false)
    }
  }

  async function applyEmployee(id: string) {
    setEmployeeId(id)
    if (!id) return
    const emp = unlinked.find((e) => e.id === id)
    if (!emp) return
    setEmail(emp.email)
    setFirstName(emp.firstName)
    setLastName(emp.lastName)
    setPhone(emp.mobile || emp.phone || '')
    setCountry(emp.countryCode || '')
    setRegion(emp.region || '')
    setCity(emp.city || '')
    setPostalCode(emp.postalCode || '')
    setBio('')
    if (emp.countryCode) {
      await loadLocationCascade({
        countryCode: emp.countryCode,
        regionValue: emp.region,
        cityValue: emp.city,
        postalValue: emp.postalCode,
      })
    } else {
      setRegions([])
      setCities([])
      setPostalCodes([])
      setTimezones([])
      setTimezone('')
    }
  }

  async function onCountryChange(code: string) {
    setCountry(code)
    setRegion('')
    setCity('')
    setPostalCode('')
    setRegions([])
    setCities([])
    setPostalCodes([])
    if (!code) return
    await loadLocationCascade({ countryCode: code })
  }

  async function onRegionChange(value: string) {
    setRegion(value)
    setCity('')
    setPostalCode('')
    setCities([])
    setPostalCodes([])
    if (!value || !country) return
    setGeoLoading(true)
    try {
      setCities(await geoApi.cities(country, value))
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Failed to load cities'))
    } finally {
      setGeoLoading(false)
    }
  }

  async function onCityChange(value: string) {
    setCity(value)
    setPostalCode('')
    setPostalCodes([])
    const cityOpt = cities.find((c) => c.value === value)
    if (cityOpt?.timezone) {
      setTimezone(cityOpt.timezone)
    }
    if (!value || !country || !region) return
    setGeoLoading(true)
    try {
      setPostalCodes(await geoApi.postalCodes(country, region, value))
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Failed to load postal codes'))
    } finally {
      setGeoLoading(false)
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    setFormError('')
    if (!email.trim() || !firstName.trim() || !lastName.trim()) {
      setFormError('Email, first name, and last name are required')
      return
    }
    setSaving(true)
    try {
      const created = await usersApi.create({
        email: email.trim(),
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        phone: phone.trim() || undefined,
        timezone: timezone.trim() || undefined,
        city: city.trim() || undefined,
        region: region.trim() || undefined,
        postalCode: postalCode.trim() || undefined,
        country: country.trim() || undefined,
        bio: bio.trim() || undefined,
        roleCodes: [...selectedRoles],
        employeeId: employeeId || undefined,
      })
      toast.success('User created — invitation email sent')
      void navigate(`/users/${created.id}`)
    } catch (err) {
      setFormError(auth.problemMessage(err, 'Create failed'))
    } finally {
      setSaving(false)
    }
  }

  const employeeOptions = [
    { value: '', label: 'No employee link' },
    ...unlinked.map((e) => ({
      value: e.id,
      label: `${e.employeeNumber} — ${e.firstName} ${e.lastName}`,
    })),
  ]

  return (
    <div className="grid w-full gap-6">
      <BackNav to="/users" label="Users" />
      <PageHeader
        title="Create user"
        subtitle="Send an invitation so the person can set up their account."
      />

      {rolesLoading ? <LoadingState /> : null}
      {rolesError ? <ErrorState title="Could not load form" message={rolesError} /> : null}

      {!rolesLoading && !rolesError ? (
        <FormPage onSubmit={submit}>
          <FormSection
            title="Link employee"
            description="Selecting an unlinked employee autofills profile fields and creates a 1:1 link."
          >
            <FormGrid>
              <FormGridFull>
                <Field label="Employee" htmlFor="uc-emp">
                  <Select
                    id="uc-emp"
                    value={employeeId}
                    onChange={(e) => void applyEmployee(e.target.value)}
                    options={employeeOptions}
                  />
                </Field>
              </FormGridFull>
            </FormGrid>
          </FormSection>

          <FormSection
            title="Account & location"
            description={
              geoLoading
                ? 'Loading location options…'
                : 'No admin password is set. The invite link activates the account.'
            }
          >
            <FormGrid>
              <Field label="Email" htmlFor="uc-email" required>
                <Input
                  id="uc-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </Field>
              <Field label="Phone" htmlFor="uc-phone">
                <Input id="uc-phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
              </Field>
              <Field label="First name" htmlFor="uc-first" required>
                <Input
                  id="uc-first"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  required
                />
              </Field>
              <Field label="Last name" htmlFor="uc-last" required>
                <Input
                  id="uc-last"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  required
                />
              </Field>
              <Field label="Country" htmlFor="uc-country">
                <Select
                  id="uc-country"
                  value={country}
                  onChange={(e) => void onCountryChange(e.target.value)}
                  options={toSelectOptions(countries, 'Select country')}
                />
              </Field>
              <Field label="Region" htmlFor="uc-region">
                <Select
                  id="uc-region"
                  value={region}
                  onChange={(e) => void onRegionChange(e.target.value)}
                  options={toSelectOptions(regions, 'Select region')}
                />
              </Field>
              <Field label="City" htmlFor="uc-city">
                <Select
                  id="uc-city"
                  value={city}
                  onChange={(e) => void onCityChange(e.target.value)}
                  options={toSelectOptions(cities, 'Select city')}
                />
              </Field>
              <Field
                label="Postal code"
                htmlFor="uc-postal"
                hint={postalCodes.length ? undefined : 'Enter manually when no options are listed'}
              >
                {postalCodes.length > 0 ? (
                  <Select
                    id="uc-postal"
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    options={toSelectOptions(postalCodes, 'Select postal code')}
                  />
                ) : (
                  <Input
                    id="uc-postal"
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    placeholder="Postal code"
                    disabled={!city}
                  />
                )}
              </Field>
              <Field label="Timezone" htmlFor="uc-tz">
                <Select
                  id="uc-tz"
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  options={toSelectOptions(timezones, 'Select timezone')}
                />
              </Field>
              <FormGridFull>
                <Field label="About" htmlFor="uc-bio">
                  <Textarea
                    id="uc-bio"
                    rows={3}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                  />
                </Field>
              </FormGridFull>
            </FormGrid>
          </FormSection>

          <FormSection
            title="Assign roles"
            description="Optional. You can also assign roles later from the edit screen."
            footer={
              <FormActions error={formError}>
                <Link to="/users">
                  <Button variant="secondary" type="button">
                    Cancel
                  </Button>
                </Link>
                <Button type="submit" loading={saving}>
                  Create &amp; send invite
                </Button>
              </FormActions>
            }
          >
            <ChoiceGrid>
              {roles.map((role) => (
                <ChoiceCard
                  key={role.code}
                  id={`uc-role-${role.code}`}
                  title={role.name}
                  description={role.code}
                  checked={selectedRoles.has(role.code)}
                  onChange={() => toggleRole(role.code)}
                />
              ))}
            </ChoiceGrid>
          </FormSection>
        </FormPage>
      ) : null}
    </div>
  )
}
