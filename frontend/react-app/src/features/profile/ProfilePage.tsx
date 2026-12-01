import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import type {
  MfaEnrollmentStart,
  MfaStatus,
  SecurityOverview,
  SessionSummary,
} from '../../core/api/page.types'
import {
  Button,
  EmptyState,
  ErrorState,
  Field,
  Input,
  LoadingState,
  PageHeader,
  Select,
  Textarea,
  useToast,
} from '../../shared/ui'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { geoApi, type GeoOption } from '../hr/geo.api'
import { mfaApi } from '../mfa-settings/mfa.api'
import { securityApi } from '../security/security.api'
import { profileApi } from './profile.api'

function formatDate(value: string | null | undefined): string {
  if (!value) return '—'
  try {
    return new Date(value).toLocaleString()
  } catch {
    return value
  }
}

function initials(name: string, email: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
  if (parts.length === 1 && parts[0].length) return parts[0].slice(0, 2).toUpperCase()
  return (email || '?').slice(0, 2).toUpperCase()
}

function toSelectOptions(options: GeoOption[], placeholder: string) {
  return [{ value: '', label: placeholder }, ...options.map((o) => ({ value: o.value, label: o.label }))]
}

export function ProfilePage() {
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [geoLoading, setGeoLoading] = useState(false)

  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [phone, setPhone] = useState('')
  const [timezone, setTimezone] = useState('')
  const [city, setCity] = useState('')
  const [region, setRegion] = useState('')
  const [postalCode, setPostalCode] = useState('')
  const [country, setCountry] = useState('')
  const [bio, setBio] = useState('')
  const [savingProfile, setSavingProfile] = useState(false)
  const [profileError, setProfileError] = useState('')

  const [countries, setCountries] = useState<GeoOption[]>([])
  const [regions, setRegions] = useState<GeoOption[]>([])
  const [cities, setCities] = useState<GeoOption[]>([])
  const [postalCodes, setPostalCodes] = useState<GeoOption[]>([])
  const [timezones, setTimezones] = useState<GeoOption[]>([])

  const [newEmail, setNewEmail] = useState('')
  const [emailBusy, setEmailBusy] = useState(false)
  const [emailError, setEmailError] = useState('')
  const [overview, setOverview] = useState<SecurityOverview | null>(null)

  const [mfaStatus, setMfaStatus] = useState<MfaStatus | null>(null)
  const [enrollment, setEnrollment] = useState<MfaEnrollmentStart | null>(null)
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([])
  const [mfaBusy, setMfaBusy] = useState(false)
  const [confirmCode, setConfirmCode] = useState('')
  const [showDisableForm, setShowDisableForm] = useState(false)
  const [disablePassword, setDisablePassword] = useState('')
  const [disableCode, setDisableCode] = useState('')

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [passwordBusy, setPasswordBusy] = useState(false)
  const [passwordError, setPasswordError] = useState('')

  const [sessions, setSessions] = useState<SessionSummary[]>([])
  const [sessionBusyId, setSessionBusyId] = useState<string | null>(null)
  const [signingOutAll, setSigningOutAll] = useState(false)

  const reload = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const [profile, mfa, sessionList, security, countryList, tzList] = await Promise.all([
        profileApi.getMine(),
        mfaApi.status(),
        securityApi.sessions(),
        securityApi.overview(),
        geoApi.countries(),
        geoApi.timezones(),
      ])
      setFirstName(profile.firstName ?? '')
      setLastName(profile.lastName ?? '')
      setPhone(profile.phone ?? '')
      setTimezone(profile.timezone ?? '')
      setCity(profile.city ?? '')
      setRegion(profile.region ?? '')
      setPostalCode(profile.postalCode ?? '')
      setCountry(profile.country ?? '')
      setBio(profile.bio ?? '')
      setCountries(countryList)
      setTimezones(tzList)
      setMfaStatus(mfa)
      setOverview(security)
      if (!mfa.enrollmentPending) setEnrollment(null)
      if (!mfa.enabled) setShowDisableForm(false)
      setSessions(sessionList)

      if (profile.country) {
        setGeoLoading(true)
        try {
          setRegions(await geoApi.regions(profile.country))
          if (profile.region) {
            const cityList = await geoApi.cities(profile.country, profile.region)
            setCities(cityList)
            if (profile.city) {
              setPostalCodes(
                await geoApi.postalCodes(profile.country, profile.region, profile.city),
              )
            }
          }
        } finally {
          setGeoLoading(false)
        }
      }
    } catch (err) {
      setLoadError(auth.problemMessage(err, 'Failed to load profile'))
    } finally {
      setLoading(false)
    }
  }, [auth])

  useEffect(() => {
    void reload()
  }, [reload])

  const mfaOn = Boolean(mfaStatus?.enabled || enrollment || mfaStatus?.enrollmentPending)
  const displayName = useMemo(() => auth.displayName || auth.user?.email || 'Account', [auth])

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
    if (cityOpt?.timezone) setTimezone(cityOpt.timezone)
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

  async function saveProfile(event: FormEvent) {
    event.preventDefault()
    setSavingProfile(true)
    setProfileError('')
    try {
      await profileApi.updateMine({
        firstName,
        lastName,
        phone,
        timezone,
        city,
        region,
        postalCode,
        country,
        bio,
      })
      toast.success('Profile updated')
      await reload()
    } catch (err) {
      setProfileError(auth.problemMessage(err, 'Could not save profile'))
    } finally {
      setSavingProfile(false)
    }
  }

  async function changeEmail(event: FormEvent) {
    event.preventDefault()
    const value = newEmail.trim()
    setEmailError(value.includes('@') ? '' : 'Enter a valid email')
    if (!value.includes('@')) return
    setEmailBusy(true)
    try {
      await auth.beginEmailChange(value)
      toast.success(
        'Verification email sent. Open Mailpit (localhost:8026) in local dev, then confirm the link.',
      )
      setNewEmail('')
      await reload()
    } catch (err) {
      setEmailError(auth.problemMessage(err, 'Could not start email change'))
    } finally {
      setEmailBusy(false)
    }
  }

  async function onMfaToggle(wantEnabled: boolean) {
    if (!mfaStatus || mfaBusy) return
    if (wantEnabled && !mfaStatus.enabled) {
      setMfaBusy(true)
      try {
        setEnrollment(await mfaApi.enroll())
        setShowDisableForm(false)
        await reload()
      } catch (err) {
        toast.danger(auth.problemMessage(err, 'Could not start MFA enrollment'))
      } finally {
        setMfaBusy(false)
      }
      return
    }
    if (!wantEnabled && mfaStatus.enabled) {
      setShowDisableForm(true)
      return
    }
    if (!wantEnabled && (enrollment || mfaStatus.enrollmentPending)) {
      setMfaBusy(true)
      try {
        await mfaApi.cancelEnroll()
        setEnrollment(null)
        toast.success('Enrollment cancelled')
        await reload()
      } catch (err) {
        toast.danger(auth.problemMessage(err, 'Cancel failed'))
      } finally {
        setMfaBusy(false)
      }
    }
  }

  async function confirmEnroll() {
    setMfaBusy(true)
    try {
      const result = await mfaApi.confirm(confirmCode.trim())
      setRecoveryCodes(result.recoveryCodes)
      setEnrollment(null)
      setConfirmCode('')
      toast.success('MFA enabled — store your recovery codes')
      await reload()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Confirmation failed'))
    } finally {
      setMfaBusy(false)
    }
  }

  async function disableMfa(event: FormEvent) {
    event.preventDefault()
    setMfaBusy(true)
    try {
      await mfaApi.disable(disablePassword, disableCode.trim())
      setDisablePassword('')
      setDisableCode('')
      setShowDisableForm(false)
      setRecoveryCodes([])
      toast.success('MFA disabled')
      await reload()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Disable failed'))
    } finally {
      setMfaBusy(false)
    }
  }

  async function changePassword(event: FormEvent) {
    event.preventDefault()
    setPasswordError('')
    if (!currentPassword || newPassword.length < 8) {
      setPasswordError('Current password required; new password must be at least 8 characters')
      return
    }
    setPasswordBusy(true)
    try {
      await auth.changePassword(currentPassword, newPassword)
      toast.success('Password updated. Sign in again.')
      await navigate('/login')
    } catch (err) {
      setPasswordError(auth.problemMessage(err, 'Could not change password'))
    } finally {
      setPasswordBusy(false)
    }
  }

  async function revoke(familyId: string) {
    setSessionBusyId(familyId)
    try {
      await securityApi.revokeSession(familyId)
      toast.success('Session revoked')
      await reload()
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Could not revoke session'))
    } finally {
      setSessionBusyId(null)
    }
  }

  async function signOutAll() {
    setSigningOutAll(true)
    try {
      await auth.logoutAll()
      toast.success('Signed out of all sessions')
    } catch (err) {
      toast.danger(auth.problemMessage(err, 'Could not sign out all sessions'))
    } finally {
      setSigningOutAll(false)
    }
  }

  return (
    <div className="grid w-full gap-6">
      <PageHeader title="Profile" subtitle="Manage your account details and security settings." />

      {loading ? (
        <LoadingState />
      ) : loadError ? (
        <ErrorState title="Could not load profile" message={loadError}>
          <Button variant="secondary" type="button" onClick={() => void reload()}>
            Retry
          </Button>
        </ErrorState>
      ) : auth.user?.systemAccount ? (
        <Card>
          <CardHeader>
            <CardTitle>System administrator</CardTitle>
            <CardDescription>
              This administrator account is locked. Name, email, password, and role cannot be changed
              in the application.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex items-center gap-4">
            <Avatar className="size-16">
              <AvatarFallback className="text-lg">
                {initials(displayName, auth.user.email)}
              </AvatarFallback>
            </Avatar>
            <div>
              <p className="font-display text-lg font-semibold">{auth.displayName}</p>
              <p className="text-sm text-muted-foreground">{auth.user.email}</p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card>
            <CardHeader>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <Avatar className="size-20">
                  <AvatarFallback className="bg-primary text-lg text-primary-foreground">
                    {initials(displayName, auth.user?.email ?? '')}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0 space-y-2">
                  <CardTitle className="text-xl">{displayName}</CardTitle>
                  <CardDescription className="text-sm">{auth.user?.email}</CardDescription>
                  <div className="flex flex-wrap gap-2">
                    <Badge variant={auth.user?.emailVerified ? 'success' : 'warning'}>
                      {auth.user?.emailVerified ? 'Email verified' : 'Email unverified'}
                    </Badge>
                    <Badge variant={mfaStatus?.enabled ? 'success' : 'secondary'}>
                      MFA {mfaStatus?.enabled ? 'enabled' : 'disabled'}
                    </Badge>
                    {overview?.pendingEmail ? (
                      <Badge variant="warning">Pending: {overview.pendingEmail}</Badge>
                    ) : null}
                  </div>
                </div>
              </div>
            </CardHeader>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Personal information</CardTitle>
              <CardDescription>
                {geoLoading
                  ? 'Loading location options…'
                  : 'Update how you appear in the product. Job title and department live on your employee record.'}
              </CardDescription>
            </CardHeader>
            <form onSubmit={saveProfile} noValidate>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                <Field label="First name" htmlFor="pf-first" required>
                  <Input
                    id="pf-first"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    required
                  />
                </Field>
                <Field label="Last name" htmlFor="pf-last" required>
                  <Input
                    id="pf-last"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    required
                  />
                </Field>
                <Field label="Phone" htmlFor="pf-phone">
                  <Input id="pf-phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
                </Field>
                <Field label="Country" htmlFor="pf-country">
                  <Select
                    id="pf-country"
                    value={country}
                    onChange={(e) => void onCountryChange(e.target.value)}
                    options={toSelectOptions(countries, 'Select country')}
                  />
                </Field>
                <Field label="Region" htmlFor="pf-region">
                  <Select
                    id="pf-region"
                    value={region}
                    onChange={(e) => void onRegionChange(e.target.value)}
                    options={toSelectOptions(regions, 'Select region')}
                  />
                </Field>
                <Field label="City" htmlFor="pf-city">
                  <Select
                    id="pf-city"
                    value={city}
                    onChange={(e) => void onCityChange(e.target.value)}
                    options={toSelectOptions(cities, 'Select city')}
                  />
                </Field>
                <Field
                  label="Postal code"
                  htmlFor="pf-postal"
                  hint={postalCodes.length ? undefined : 'Enter manually when no options are listed'}
                >
                  {postalCodes.length > 0 ? (
                    <Select
                      id="pf-postal"
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      options={toSelectOptions(postalCodes, 'Select postal code')}
                    />
                  ) : (
                    <Input
                      id="pf-postal"
                      value={postalCode}
                      onChange={(e) => setPostalCode(e.target.value)}
                      placeholder="Postal code"
                      disabled={!city}
                    />
                  )}
                </Field>
                <Field label="Timezone" htmlFor="pf-tz">
                  <Select
                    id="pf-tz"
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    options={toSelectOptions(timezones, 'Select timezone')}
                  />
                </Field>
                <div className="sm:col-span-2">
                  <Field label="About" htmlFor="pf-bio">
                    <Textarea
                      id="pf-bio"
                      rows={4}
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                    />
                  </Field>
                </div>
                {profileError ? (
                  <p className="sm:col-span-2 text-sm text-destructive" role="alert">
                    {profileError}
                  </p>
                ) : null}
              </CardContent>
              <CardFooter className="justify-end border-t border-border pt-5">
                <Button type="submit" loading={savingProfile}>
                  Save changes
                </Button>
              </CardFooter>
            </form>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Email address</CardTitle>
              <CardDescription>
                Email changes require verification on the new address before they become your login.
              </CardDescription>
            </CardHeader>
            <form onSubmit={changeEmail} noValidate>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                <Field label="Current email" htmlFor="pf-email-current">
                  <Input id="pf-email-current" value={auth.user?.email ?? ''} readOnly disabled />
                </Field>
                <Field label="New email" htmlFor="pf-email-new" error={emailError || undefined}>
                  <Input
                    id="pf-email-new"
                    type="email"
                    autoComplete="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    invalid={!!emailError}
                    placeholder="you@company.com"
                  />
                </Field>
                <p className="sm:col-span-2 text-sm text-muted-foreground">
                  {overview?.pendingEmail ? (
                    <>
                      Pending verification for <strong>{overview.pendingEmail}</strong>. Locally open{' '}
                      <a
                        className="text-primary hover:underline"
                        href="http://localhost:8026"
                        target="_blank"
                        rel="noreferrer"
                      >
                        Mailpit
                      </a>
                      .
                    </>
                  ) : (
                    <>
                      We send a confirmation link first. Locally messages appear in{' '}
                      <a
                        className="text-primary hover:underline"
                        href="http://localhost:8026"
                        target="_blank"
                        rel="noreferrer"
                      >
                        Mailpit
                      </a>
                      .
                    </>
                  )}
                </p>
              </CardContent>
              <CardFooter className="justify-end border-t border-border pt-5">
                <Button type="submit" variant="secondary" loading={emailBusy}>
                  Send verification email
                </Button>
              </CardFooter>
            </form>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Multi-factor authentication</CardTitle>
              <CardDescription>
                Use an authenticator app for a second factor when signing in.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between gap-4 rounded-lg border border-border p-4">
                <div className="min-w-0 space-y-1">
                  <p className="text-sm font-medium">
                    {mfaStatus?.enabled ? 'MFA is enabled' : 'MFA is disabled'}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {mfaStatus?.enrollmentPending
                      ? 'Enrollment pending — confirm with a code from your app.'
                      : mfaStatus?.enabled
                        ? `${mfaStatus.unusedRecoveryCodes} recovery codes remaining.`
                        : 'Turn the switch on to start enrollment.'}
                  </p>
                </div>
                <label className="relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center">
                  <input
                    type="checkbox"
                    role="switch"
                    aria-label="Enable MFA"
                    checked={mfaOn}
                    disabled={mfaBusy}
                    className="peer sr-only"
                    onChange={(e) => void onMfaToggle(e.target.checked)}
                  />
                  <span
                    className="h-6 w-11 rounded-full bg-muted transition-colors peer-checked:bg-primary peer-disabled:opacity-50 after:absolute after:left-[2px] after:top-[2px] after:block after:h-5 after:w-5 after:rounded-full after:bg-card after:shadow after:transition-transform peer-checked:after:translate-x-5"
                    aria-hidden
                  />
                </label>
              </div>

              {enrollment ? (
                <div className="space-y-3 rounded-lg border border-dashed border-border bg-muted/20 p-4">
                  <p className="text-sm text-muted-foreground">
                    Add this secret to your authenticator app, then confirm with a TOTP code.
                  </p>
                  <p className="text-sm">
                    <strong>Secret:</strong> <code>{enrollment.secretBase32}</code>
                  </p>
                  <Field label="Confirmation code" htmlFor="mfa-confirm">
                    <Input
                      id="mfa-confirm"
                      value={confirmCode}
                      onChange={(e) => setConfirmCode(e.target.value)}
                    />
                  </Field>
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" loading={mfaBusy} onClick={() => void confirmEnroll()}>
                      Confirm MFA
                    </Button>
                    <Button
                      variant="secondary"
                      type="button"
                      loading={mfaBusy}
                      onClick={() => void onMfaToggle(false)}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : null}

              {recoveryCodes.length ? (
                <div className="space-y-2 rounded-lg border border-dashed border-border bg-muted/20 p-4">
                  <p className="text-sm font-medium">Recovery codes (shown once)</p>
                  <ul className="m-0 grid list-none gap-1 p-0">
                    {recoveryCodes.map((c) => (
                      <li key={c}>
                        <code>{c}</code>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {showDisableForm && mfaStatus?.enabled ? (
                <form onSubmit={disableMfa} noValidate className="space-y-4">
                  <Separator />
                  <p className="text-sm text-muted-foreground">
                    Confirm with your password and a TOTP or recovery code to disable MFA.
                  </p>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Password" htmlFor="dis-pw">
                      <Input
                        id="dis-pw"
                        type="password"
                        value={disablePassword}
                        onChange={(e) => setDisablePassword(e.target.value)}
                        required
                      />
                    </Field>
                    <Field label="TOTP / recovery code" htmlFor="dis-code">
                      <Input
                        id="dis-code"
                        value={disableCode}
                        onChange={(e) => setDisableCode(e.target.value)}
                        required
                      />
                    </Field>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="danger" type="submit" loading={mfaBusy}>
                      Disable MFA
                    </Button>
                    <Button
                      variant="secondary"
                      type="button"
                      onClick={() => {
                        setShowDisableForm(false)
                        setDisablePassword('')
                        setDisableCode('')
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                </form>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Change password</CardTitle>
              <CardDescription>
                Updates your password and signs you out of every session.
              </CardDescription>
            </CardHeader>
            <form onSubmit={changePassword} noValidate>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                <Field label="Current password" htmlFor="chg-current">
                  <Input
                    id="chg-current"
                    type="password"
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    required
                  />
                </Field>
                <Field label="New password" htmlFor="chg-new">
                  <Input
                    id="chg-new"
                    type="password"
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                  />
                </Field>
                {passwordError ? (
                  <p className="sm:col-span-2 text-sm text-destructive" role="alert">
                    {passwordError}
                  </p>
                ) : null}
              </CardContent>
              <CardFooter className="justify-end border-t border-border pt-5">
                <Button type="submit" loading={passwordBusy}>
                  Update password
                </Button>
              </CardFooter>
            </form>
          </Card>

          <Card>
            <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="space-y-1.5">
                <CardTitle>Sessions</CardTitle>
                <CardDescription>Devices and browsers currently signed in to your account.</CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {overview ? (
                  <Badge variant="secondary">{overview.activeSessionCount} active</Badge>
                ) : null}
                <Button
                  variant="danger"
                  type="button"
                  loading={signingOutAll}
                  onClick={() => void signOutAll()}
                >
                  Sign out all
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {!sessions.length ? (
                <div className="px-5 pb-5">
                  <EmptyState title="No active sessions" />
                </div>
              ) : (
                <ul className="divide-y divide-border border-t border-border">
                  {sessions.map((s) => (
                    <li
                      key={s.familyId}
                      className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-sm font-medium">
                            {s.label || 'Unknown device'}
                          </p>
                          {s.current ? <Badge variant="success">This device</Badge> : null}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          Created {formatDate(s.createdAt)}
                          {' · '}
                          Last used {formatDate(s.lastUsedAt)}
                        </p>
                      </div>
                      {!s.current ? (
                        <Button
                          variant="secondary"
                          type="button"
                          loading={sessionBusyId === s.familyId}
                          onClick={() => void revoke(s.familyId)}
                        >
                          Revoke
                        </Button>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  )
}
