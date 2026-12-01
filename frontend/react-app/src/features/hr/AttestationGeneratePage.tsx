import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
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
import { employeesApi } from './employees.api'
import { attestationsApi } from './attestations.api'
import {
  ATTESTATION_TYPE_FORM_OPTIONS,
  attestationRequiresEndReason,
  attestationRequiresPeriod,
  attestationRequiresReturnDate,
  attestationRequiresSalary,
} from './attestation.options'
import { BackNav } from '@/shared/components/BackNav'
import {
  FormActions,
  FormGrid,
  FormGridFull,
  FormPage,
  FormSection,
} from '@/shared/components/FormSection'

export function AttestationGeneratePage() {
  const auth = useAuth()
  const toast = useToast()
  const navigate = useNavigate()

  const [employees, setEmployees] = useState<Employee[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')

  const [employeeId, setEmployeeId] = useState('')
  const [attestationType, setAttestationType] = useState('TRAVAIL')
  const [issueDate, setIssueDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [purpose, setPurpose] = useState('')
  const [destinataire, setDestinataire] = useState('à qui de droit')
  const [salaryAmount, setSalaryAmount] = useState('')
  const [salaryCurrency, setSalaryCurrency] = useState('MAD')
  const [salaryPeriod, setSalaryPeriod] = useState('mensuel brut')
  const [benefitsDescription, setBenefitsDescription] = useState('')
  const [periodFrom, setPeriodFrom] = useState('')
  const [periodTo, setPeriodTo] = useState('')
  const [leaveTypeLabel, setLeaveTypeLabel] = useState('Congé annuel')
  const [functionTitle, setFunctionTitle] = useState('')
  const [functionDescription, setFunctionDescription] = useState('')
  const [stageSchool, setStageSchool] = useState('')
  const [stageSupervisor, setStageSupervisor] = useState('')
  const [endReason, setEndReason] = useState('')
  const [seniorityYears, setSeniorityYears] = useState('')
  const [seniorityMonths, setSeniorityMonths] = useState('')
  const [returnDate, setReturnDate] = useState('')
  const [signatoryName, setSignatoryName] = useState('')
  const [signatoryTitle, setSignatoryTitle] = useState('Responsable RH')
  const [customNotes, setCustomNotes] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const page = await employeesApi.list({ size: 100 })
      setEmployees(page.content)
      if (page.content[0]) setEmployeeId(page.content[0].id)
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load employees'))
    } finally {
      setLoading(false)
    }
  }, [auth])

  useEffect(() => {
    void load()
  }, [load])

  const employeeOptions = useMemo(
    () => [
      { value: '', label: 'Sélectionner un employé' },
      ...employees.map((e) => ({
        value: e.id,
        label: `${e.employeeNumber} — ${e.firstName} ${e.lastName}`,
      })),
    ],
    [employees],
  )

  const needsSalary = attestationRequiresSalary(attestationType)
  const needsPeriod = attestationRequiresPeriod(attestationType)
  const needsReturn = attestationRequiresReturnDate(attestationType)
  const needsEndReason = attestationRequiresEndReason(attestationType)
  const needsStage = attestationType === 'STAGE'
  const needsFonction = attestationType === 'FONCTION'
  const needsConge = attestationType === 'CONGE'
  const needsAnciennete = attestationType === 'ANCIENNETE'
  const needsRemunerationExtras = attestationType === 'REMUNERATION'

  async function submit(event: FormEvent) {
    event.preventDefault()
    setFormError('')
    if (!employeeId) {
      setFormError('Employé requis')
      return
    }
    if (needsSalary && !salaryAmount.trim()) {
      setFormError('Montant du salaire requis')
      return
    }
    if (needsPeriod && (!periodFrom || !periodTo)) {
      setFormError('Période (du / au) requise')
      return
    }
    if (needsReturn && !returnDate) {
      setFormError('Date de reprise requise')
      return
    }
    setSaving(true)
    try {
      const created = await attestationsApi.generate({
        employeeId,
        attestationType,
        issueDate: issueDate || undefined,
        purpose: purpose || undefined,
        destinataire: destinataire || undefined,
        salaryAmount: salaryAmount ? Number(salaryAmount) : null,
        salaryCurrency: salaryCurrency || undefined,
        salaryPeriod: salaryPeriod || undefined,
        benefitsDescription: benefitsDescription || undefined,
        periodFrom: periodFrom || undefined,
        periodTo: periodTo || undefined,
        leaveTypeLabel: leaveTypeLabel || undefined,
        functionTitle: functionTitle || undefined,
        functionDescription: functionDescription || undefined,
        stageSchool: stageSchool || undefined,
        stageSupervisor: stageSupervisor || undefined,
        endReason: endReason || undefined,
        seniorityYears: seniorityYears ? Number(seniorityYears) : null,
        seniorityMonths: seniorityMonths ? Number(seniorityMonths) : null,
        returnDate: returnDate || undefined,
        signatoryName: signatoryName || undefined,
        signatoryTitle: signatoryTitle || undefined,
        customNotes: customNotes || undefined,
      })
      toast.success('Attestation générée')
      void navigate(`/attestations/${created.id}`)
    } catch (err) {
      setFormError(auth.problemMessage(err, 'Génération échouée'))
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <LoadingState />
  if (error) {
    return (
      <ErrorState title="Formulaire indisponible" message={error}>
        <Button variant="secondary" type="button" onClick={() => void load()}>
          Retry
        </Button>
      </ErrorState>
    )
  }

  return (
    <div className="grid gap-6">
      <BackNav to="/attestations" label="Attestations" />
      <PageHeader
        title="Générer une attestation"
        subtitle="Renseignez les informations spécifiques ; le PDF professionnel est produit automatiquement."
      />

      <FormPage onSubmit={submit}>
        <FormSection title="Type et employé">
          <FormGrid>
            <FormGridFull>
              <Field label="Type d'attestation" htmlFor="att-type" required>
                <Select
                  id="att-type"
                  value={attestationType}
                  onChange={(e) => setAttestationType(e.target.value)}
                  options={[...ATTESTATION_TYPE_FORM_OPTIONS]}
                  required
                />
              </Field>
            </FormGridFull>
            <FormGridFull>
              <Field label="Employé" htmlFor="att-emp" required>
                <Select
                  id="att-emp"
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  options={employeeOptions}
                  required
                />
              </Field>
            </FormGridFull>
            <Field
              label="Date d'émission"
              htmlFor="att-date"
              hint="Le lieu d'émission est pris automatiquement sur le warehouse de l'employé"
            >
              <Input
                id="att-date"
                type="date"
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
              />
            </Field>
            <Field label="Destinataire" htmlFor="att-dest">
              <Input
                id="att-dest"
                value={destinataire}
                onChange={(e) => setDestinataire(e.target.value)}
              />
            </Field>
            <Field label="Objet / usage" htmlFor="att-purpose">
              <Input
                id="att-purpose"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                placeholder="Ex. dossier bancaire"
              />
            </Field>
          </FormGrid>
        </FormSection>

        {needsSalary ? (
          <FormSection title="Rémunération">
            <FormGrid>
              <Field label="Salaire brut" htmlFor="att-salary" required>
                <Input
                  id="att-salary"
                  type="number"
                  min={0}
                  step="0.01"
                  value={salaryAmount}
                  onChange={(e) => setSalaryAmount(e.target.value)}
                  required
                />
              </Field>
              <Field label="Devise" htmlFor="att-currency">
                <Input
                  id="att-currency"
                  value={salaryCurrency}
                  onChange={(e) => setSalaryCurrency(e.target.value.toUpperCase())}
                />
              </Field>
              <Field label="Périodicité" htmlFor="att-sal-period">
                <Input
                  id="att-sal-period"
                  value={salaryPeriod}
                  onChange={(e) => setSalaryPeriod(e.target.value)}
                />
              </Field>
              {needsRemunerationExtras ? (
                <FormGridFull>
                  <Field label="Avantages / éléments de rémunération" htmlFor="att-benefits">
                    <Textarea
                      id="att-benefits"
                      value={benefitsDescription}
                      onChange={(e) => setBenefitsDescription(e.target.value)}
                      rows={3}
                      placeholder="Prime transport, indemnité de panier, …"
                    />
                  </Field>
                </FormGridFull>
              ) : null}
            </FormGrid>
          </FormSection>
        ) : null}

        {needsPeriod ? (
          <FormSection title="Période">
            <FormGrid>
              <Field label="Du" htmlFor="att-from" required>
                <Input
                  id="att-from"
                  type="date"
                  value={periodFrom}
                  onChange={(e) => setPeriodFrom(e.target.value)}
                  required
                />
              </Field>
              <Field label="Au" htmlFor="att-to" required>
                <Input
                  id="att-to"
                  type="date"
                  value={periodTo}
                  onChange={(e) => setPeriodTo(e.target.value)}
                  required
                />
              </Field>
              {needsConge ? (
                <Field label="Type de congé" htmlFor="att-leave-type">
                  <Input
                    id="att-leave-type"
                    value={leaveTypeLabel}
                    onChange={(e) => setLeaveTypeLabel(e.target.value)}
                  />
                </Field>
              ) : null}
            </FormGrid>
          </FormSection>
        ) : null}

        {needsStage ? (
          <FormSection title="Stage">
            <FormGrid>
              <Field label="Établissement / école" htmlFor="att-school">
                <Input
                  id="att-school"
                  value={stageSchool}
                  onChange={(e) => setStageSchool(e.target.value)}
                />
              </Field>
              <Field label="Maître de stage" htmlFor="att-supervisor">
                <Input
                  id="att-supervisor"
                  value={stageSupervisor}
                  onChange={(e) => setStageSupervisor(e.target.value)}
                />
              </Field>
            </FormGrid>
          </FormSection>
        ) : null}

        {needsFonction ? (
          <FormSection title="Fonction">
            <FormGrid>
              <Field label="Intitulé de fonction" htmlFor="att-fn-title">
                <Input
                  id="att-fn-title"
                  value={functionTitle}
                  onChange={(e) => setFunctionTitle(e.target.value)}
                  placeholder="Défaut : poste RH"
                />
              </Field>
              <FormGridFull>
                <Field label="Missions principales" htmlFor="att-fn-desc">
                  <Textarea
                    id="att-fn-desc"
                    value={functionDescription}
                    onChange={(e) => setFunctionDescription(e.target.value)}
                    rows={3}
                  />
                </Field>
              </FormGridFull>
            </FormGrid>
          </FormSection>
        ) : null}

        {needsAnciennete ? (
          <FormSection title="Ancienneté (optionnel — calcul auto sinon)">
            <FormGrid>
              <Field label="Années" htmlFor="att-years">
                <Input
                  id="att-years"
                  type="number"
                  min={0}
                  value={seniorityYears}
                  onChange={(e) => setSeniorityYears(e.target.value)}
                />
              </Field>
              <Field label="Mois" htmlFor="att-months">
                <Input
                  id="att-months"
                  type="number"
                  min={0}
                  max={11}
                  value={seniorityMonths}
                  onChange={(e) => setSeniorityMonths(e.target.value)}
                />
              </Field>
            </FormGrid>
          </FormSection>
        ) : null}

        {needsEndReason ? (
          <FormSection title="Fin de relation">
            <FormGrid>
              <FormGridFull>
                <Field label="Motif" htmlFor="att-end-reason">
                  <Textarea
                    id="att-end-reason"
                    value={endReason}
                    onChange={(e) => setEndReason(e.target.value)}
                    rows={2}
                    placeholder="Fin de contrat, démission, …"
                  />
                </Field>
              </FormGridFull>
              <Field label="Date de fin (si différente)" htmlFor="att-end-to">
                <Input
                  id="att-end-to"
                  type="date"
                  value={periodTo}
                  onChange={(e) => setPeriodTo(e.target.value)}
                />
              </Field>
            </FormGrid>
          </FormSection>
        ) : null}

        {needsReturn ? (
          <FormSection title="Reprise">
            <FormGrid>
              <Field label="Date de reprise" htmlFor="att-return" required>
                <Input
                  id="att-return"
                  type="date"
                  value={returnDate}
                  onChange={(e) => setReturnDate(e.target.value)}
                  required
                />
              </Field>
            </FormGrid>
          </FormSection>
        ) : null}

        <FormSection title="Signature">
          <FormGrid>
            <Field label="Signataire" htmlFor="att-sign-name">
              <Input
                id="att-sign-name"
                value={signatoryName}
                onChange={(e) => setSignatoryName(e.target.value)}
                placeholder="Nom du signataire"
              />
            </Field>
            <Field label="Qualité" htmlFor="att-sign-title">
              <Input
                id="att-sign-title"
                value={signatoryTitle}
                onChange={(e) => setSignatoryTitle(e.target.value)}
              />
            </Field>
            <FormGridFull>
              <Field label="Observations" htmlFor="att-notes">
                <Textarea
                  id="att-notes"
                  value={customNotes}
                  onChange={(e) => setCustomNotes(e.target.value)}
                  rows={3}
                />
              </Field>
            </FormGridFull>
          </FormGrid>
        </FormSection>

        {formError ? <p className="text-sm text-destructive">{formError}</p> : null}

        <FormActions>
          <Button type="submit" loading={saving}>
            Générer le PDF
          </Button>
        </FormActions>
      </FormPage>
    </div>
  )
}
