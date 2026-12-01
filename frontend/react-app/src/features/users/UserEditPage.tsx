import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import { usePermissions } from '../../core/permissions/PermissionContext'
import type { AdminUser, Role } from '../../core/api/page.types'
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
import { geoApi, type GeoOption } from '../hr/geo.api'
import { usersApi } from './users.api'
import { BackNav } from '@/shared/components/BackNav'
import { ActionGrid, ActionItem } from '@/shared/components/ActionPanel'
import { ChoiceCard, ChoiceGrid } from '@/shared/components/ChoiceCard'
import {
  FormActions,
  FormGrid,
  FormGridFull,
  FormPage,
  FormSection,
} from '@/shared/components/FormSection'
import { SectionCard } from '@/shared/components/SectionCard'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'

function toSelectOptions(options: GeoOption[], placeholder: string) {
  return [{ value: '', label: placeholder }, ...options.map((o) => ({ value: o.value, label: o.label }))]
}

export function UserEditPage() {
  const { userId = '' } = useParams()
  const auth = useAuth()
  const perms = usePermissions()
  const toast = useToast()

  const [user, setUser] = useState<AdminUser | null>(null)
  const [catalog, setCatalog] = useState<Role[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [phone, setPhone] = useState('')
  const [city, setCity] = useState('')
  const [region, setRegion] = useState('')
  const [postalCode, setPostalCode] = useState('')
  const [country, setCountry] = useState('')
  const [timezone, setTimezone] = useState('')
  const [bio, setBio] = useState('')
  const [selectedRoles, setSelectedRoles] = useState<Set<string>>(new Set())
  const [countries, setCountries] = useState<GeoOption[]>([])
  const [regions, setRegions] = useState<GeoOption[]>([])
  const [cities, setCities] = useState<GeoOption[]>([])
  const [postalCodes, setPostalCodes] = useState<GeoOption[]>([])
  const [timezones, setTimezones] = useState<GeoOption[]>([])
  const [geoLoading, setGeoLoading] = useState(false)

  const loginEnabled = !!user && user.status === 'ACTIVE' && user.emailVerified

  const assignableRoles = useMemo(
    () => catalog.filter((r) => r.code !== 'SUPER_ADMIN'),
    [catalog],
  )

  const reload = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [u, countryList, tzList] = await Promise.all([
        usersApi.get(userId),
        geoApi.countries(),
        geoApi.timezones(),
      ])
      setUser(u)
      setCountries(countryList)
      setTimezones(tzList)
      setFirstName(u.firstName ?? '')
      setLastName(u.lastName ?? '')
      setPhone(u.phone ?? '')
      setCity(u.city ?? '')
      setRegion(u.region ?? '')
      setPostalCode(u.postalCode ?? '')
      setCountry(u.country ?? '')
      setTimezone(u.timezone ?? '')
      setBio(u.bio ?? '')
      setSelectedRoles(new Set(u.roles.filter((r) => r !== 'SUPER_ADMIN')))

      if (u.country) {
        setGeoLoading(true)
        try {
          setRegions(await geoApi.regions(u.country))
          if (u.region) {
            const cityList = await geoApi.cities(u.country, u.region)
            setCities(cityList)
            if (u.city) {
              setPostalCodes(await geoApi.postalCodes(u.country, u.region, u.city))
            }
          }
        } finally {
          setGeoLoading(false)
        }
      }
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load user'))
    } finally {
      setLoading(false)
    }
  }, [auth, userId])

  useEffect(() => {
    void reload()
  }, [reload])

  useEffect(() => {
    if (!perms.has('ROLE_READ') && !perms.has('USER_ASSIGN_ROLE')) return
    void rolesApi
      .list()
      .then(setCatalog)
      .catch(() => setCatalog([]))
  }, [perms])

  async function onCountryChange(code: string) {
    setCountry(code)
    setRegion('')
    setCity('')
    setPostalCode('')
    setRegions([])
    setCities([])
    setPostalCodes([])
    if (!code) return
    setGeoLoading(true)
    try {
      setRegions(await geoApi.regions(code))
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Failed to load regions'))
    } finally {
      setGeoLoading(false)
    }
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

  async function run(action: () => Promise<unknown>, success: string) {
    setBusy(true)
    try {
      await action()
      toast.success(success)
      await reload()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Action failed'))
    } finally {
      setBusy(false)
    }
  }

  function toggleRole(code: string) {
    setSelectedRoles((prev) => {
      const next = new Set(prev)
      if (next.has(code)) next.delete(code)
      else next.add(code)
      return next
    })
  }

  async function saveProfile(event: FormEvent) {
    event.preventDefault()
    if (!perms.has('USER_UPDATE')) return
    setSaving(true)
    setFormError('')
    try {
      await usersApi.update(userId, {
        firstName,
        lastName,
        phone,
        city: city || undefined,
        region: region || undefined,
        postalCode: postalCode || undefined,
        country: country || undefined,
        timezone: timezone || undefined,
        bio: bio || undefined,
      })

      if (perms.has('USER_ASSIGN_ROLE') && user) {
        const current = new Set(user.roles.filter((r) => r !== 'SUPER_ADMIN'))
        for (const code of selectedRoles) {
          if (!current.has(code)) await usersApi.assignRole(userId, code)
        }
        for (const code of current) {
          if (!selectedRoles.has(code)) await usersApi.removeRole(userId, code)
        }
      }

      toast.success('User updated')
      await reload()
    } catch (err) {
      setFormError(auth.problemMessage(err, 'Could not save user'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="grid w-full gap-6">
      <BackNav to={`/users/${userId}`} label="Back to details" />

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState title="User not available" message={error}>
          <Button variant="secondary" type="button" onClick={() => void reload()}>
            Retry
          </Button>
        </ErrorState>
      ) : user ? (
        <>
          <PageHeader title={`Edit ${user.firstName || user.email}`} subtitle={user.email}>
            <Badge variant={loginEnabled ? 'success' : 'destructive'}>
              {loginEnabled ? 'Can sign in' : 'Cannot sign in'}
            </Badge>
          </PageHeader>

          {user.systemAccount ? (
            <SectionCard title="Account locked" description="System administrator">
              <p className="text-sm text-muted-foreground">
                This administrator account is locked. Profile, email, password, and roles cannot be
                changed here.
              </p>
            </SectionCard>
          ) : null}

          {!user.systemAccount ? (
            <>
              <FormPage onSubmit={saveProfile}>
                <FormSection
                  title="Personal information"
                  description={
                    geoLoading ? 'Loading location options…' : 'Update names, contact, and location.'
                  }
                  footer={
                    <FormActions error={formError}>
                      <Link to={`/users/${userId}`}>
                        <Button variant="secondary" type="button">
                          Cancel
                        </Button>
                      </Link>
                      <Button type="submit" loading={saving}>
                        Save changes
                      </Button>
                    </FormActions>
                  }
                >
                  <FormGrid>
                    <Field label="Email" htmlFor="ue-email">
                      <Input id="ue-email" value={user.email} disabled readOnly />
                    </Field>
                    <Field label="Phone" htmlFor="ue-phone">
                      <Input
                        id="ue-phone"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                      />
                    </Field>
                    <Field label="First name" htmlFor="ue-first" required>
                      <Input
                        id="ue-first"
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        required
                      />
                    </Field>
                    <Field label="Last name" htmlFor="ue-last" required>
                      <Input
                        id="ue-last"
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        required
                      />
                    </Field>
                    <Field label="Country" htmlFor="ue-country">
                      <Select
                        id="ue-country"
                        value={country}
                        onChange={(e) => void onCountryChange(e.target.value)}
                        options={toSelectOptions(countries, 'Select country')}
                      />
                    </Field>
                    <Field label="Region" htmlFor="ue-region">
                      <Select
                        id="ue-region"
                        value={region}
                        onChange={(e) => void onRegionChange(e.target.value)}
                        options={toSelectOptions(regions, 'Select region')}
                      />
                    </Field>
                    <Field label="City" htmlFor="ue-city">
                      <Select
                        id="ue-city"
                        value={city}
                        onChange={(e) => void onCityChange(e.target.value)}
                        options={toSelectOptions(cities, 'Select city')}
                      />
                    </Field>
                    <Field
                      label="Postal code"
                      htmlFor="ue-postal"
                      hint={postalCodes.length ? undefined : 'Enter manually when no options are listed'}
                    >
                      {postalCodes.length > 0 ? (
                        <Select
                          id="ue-postal"
                          value={postalCode}
                          onChange={(e) => setPostalCode(e.target.value)}
                          options={toSelectOptions(postalCodes, 'Select postal code')}
                        />
                      ) : (
                        <Input
                          id="ue-postal"
                          value={postalCode}
                          onChange={(e) => setPostalCode(e.target.value)}
                          placeholder="Postal code"
                          disabled={!city}
                        />
                      )}
                    </Field>
                    <Field label="Timezone" htmlFor="ue-tz">
                      <Select
                        id="ue-tz"
                        value={timezone}
                        onChange={(e) => setTimezone(e.target.value)}
                        options={toSelectOptions(timezones, 'Select timezone')}
                      />
                    </Field>
                    <FormGridFull>
                      <Field label="About" htmlFor="ue-bio">
                        <Textarea
                          id="ue-bio"
                          rows={3}
                          value={bio}
                          onChange={(e) => setBio(e.target.value)}
                        />
                      </Field>
                    </FormGridFull>
                  </FormGrid>

                  {perms.has('USER_ASSIGN_ROLE') ? (
                    <>
                      <Separator className="my-2" />
                      <div className="space-y-1">
                        <h3 className="text-sm font-medium">Assign roles</h3>
                        <p className="text-sm text-muted-foreground">
                          Tick the roles this user should have. Changes are saved with the form.
                        </p>
                      </div>
                      <ChoiceGrid>
                        {assignableRoles.map((role) => (
                          <ChoiceCard
                            key={role.code}
                            id={`ue-role-${role.code}`}
                            title={role.name}
                            description={role.code}
                            checked={selectedRoles.has(role.code)}
                            onChange={() => toggleRole(role.code)}
                          />
                        ))}
                      </ChoiceGrid>
                      {user.roles.includes('SUPER_ADMIN') ? (
                        <p className="text-sm text-muted-foreground">
                          This user has SUPER_ADMIN (bootstrap / system-managed).
                        </p>
                      ) : null}
                    </>
                  ) : null}
                </FormSection>
              </FormPage>

              <SectionCard
                title="Access controls"
                description="Each action is explained so you know what happens before you click."
              >
                <ActionGrid>
                  {perms.has('USER_ACTIVATE') && user.status !== 'ACTIVE' ? (
                    <ActionItem
                      title="Enable login"
                      description="Sets the account to Active so the user can sign in again (if their email is verified)."
                    >
                      <Button
                        type="button"
                        loading={busy}
                        onClick={() => void run(() => usersApi.activate(userId), 'Login enabled')}
                      >
                        Enable login
                      </Button>
                    </ActionItem>
                  ) : null}

                  {perms.has('USER_SUSPEND') && user.status === 'ACTIVE' ? (
                    <ActionItem
                      title="Disable login"
                      description="Blocks sign-in immediately and ends their current sessions."
                    >
                      <Button
                        variant="danger"
                        type="button"
                        loading={busy}
                        onClick={() => void run(() => usersApi.disable(userId), 'Login disabled')}
                      >
                        Disable login
                      </Button>
                    </ActionItem>
                  ) : null}

                  {perms.has('USER_REVOKE_TOKENS') ? (
                    <ActionItem
                      title="Revoke sessions"
                      description="Signs the user out everywhere now, without disabling the account."
                    >
                      <Button
                        variant="secondary"
                        type="button"
                        loading={busy}
                        onClick={() =>
                          void run(() => usersApi.revokeSessions(userId), 'All sessions revoked')
                        }
                      >
                        Revoke all sessions
                      </Button>
                    </ActionItem>
                  ) : null}

                  {perms.has('USER_RESET_PASSWORD')
                  && user.status !== 'DISABLED'
                  && user.status !== 'DELETED' ? (
                    <ActionItem
                      title="Reset password"
                      description="Emails the user a secure link to set a new password. No current password is required — sessions are ended until they reset."
                    >
                      <Button
                        variant="secondary"
                        type="button"
                        loading={busy}
                        onClick={() =>
                          void run(
                            () => usersApi.forcePasswordReset(userId),
                            'Password reset email sent',
                          )
                        }
                      >
                        Send reset email
                      </Button>
                    </ActionItem>
                  ) : null}

                  {perms.has('MFA_ADMIN_RESET') ? (
                    <ActionItem
                      title="Reset MFA"
                      description="Removes their authenticator setup so they can enroll MFA again."
                    >
                      <Button
                        variant="secondary"
                        type="button"
                        loading={busy}
                        onClick={() => void run(() => usersApi.resetMfa(userId), 'MFA reset')}
                      >
                        Reset MFA
                      </Button>
                    </ActionItem>
                  ) : null}

                  {perms.has('USER_INVITE') && user.status === 'PENDING_ACTIVATION' ? (
                    <ActionItem
                      title="Resend invitation"
                      description="Sends a fresh invite email so they can verify their address and set a password."
                    >
                      <Button
                        variant="secondary"
                        type="button"
                        loading={busy}
                        onClick={() =>
                          void run(() => usersApi.sendInvitation(userId), 'Invitation sent')
                        }
                      >
                        Resend invite
                      </Button>
                    </ActionItem>
                  ) : null}

                </ActionGrid>
              </SectionCard>
            </>
          ) : null}
        </>
      ) : null}
    </div>
  )
}
