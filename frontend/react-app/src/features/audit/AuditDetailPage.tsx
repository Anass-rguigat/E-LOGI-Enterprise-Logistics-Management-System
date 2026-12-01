import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useAuth } from '../../core/auth/AuthContext'
import type { AuditLog } from '../../core/api/page.types'
import { Button, ErrorState, LoadingState } from '../../shared/ui'
import { auditApi } from './audit.api'
import { BackNav } from '@/shared/components/BackNav'
import { DetailList } from '@/shared/components/DetailList'
import { EntityHeader } from '@/shared/components/EntityHeader'
import { SectionCard } from '@/shared/components/SectionCard'
import { Badge } from '@/components/ui/badge'

function formatDate(value: string): string {
  try {
    return new Date(value).toLocaleString(undefined, {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
  } catch {
    return value
  }
}

function outcomeVariant(outcome: string): 'success' | 'destructive' | 'warning' {
  const upper = (outcome || '').toUpperCase()
  if (upper === 'SUCCESS' || upper === 'OK') return 'success'
  if (upper === 'FAILURE' || upper === 'DENIED' || upper === 'ERROR') return 'destructive'
  return 'warning'
}

export function AuditDetailPage() {
  const { id = '' } = useParams()
  const auth = useAuth()
  const [row, setRow] = useState<AuditLog | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setRow(await auditApi.getById(id))
    } catch (err) {
      setError(auth.problemMessage(err, 'Failed to load activity'))
    } finally {
      setLoading(false)
    }
  }, [auth, id])

  useEffect(() => {
    void reload()
  }, [reload])

  return (
    <div className="grid w-full gap-6">
      <BackNav to="/audit" label="Activity log" />

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState title="Activity not available" message={error}>
          <Button variant="secondary" type="button" onClick={() => void reload()}>
            Retry
          </Button>
        </ErrorState>
      ) : row ? (
        <>
          <EntityHeader
            title={row.actionTitle || row.eventType}
            description={row.actionSummary}
            badges={
              <>
                <Badge variant="outline">{row.category || 'Activity'}</Badge>
                <Badge variant={outcomeVariant(row.outcome)}>
                  {row.outcomeLabel || row.outcome}
                </Badge>
              </>
            }
          />

          <SectionCard title="What happened">
            <DetailList
              items={[
                { label: 'When', value: formatDate(row.createdAt) },
                { label: 'Activity', value: row.actionTitle },
                { label: 'Category', value: row.category || '—' },
                {
                  label: 'Result',
                  value: (
                    <Badge variant={outcomeVariant(row.outcome)}>
                      {row.outcomeLabel || row.outcome}
                    </Badge>
                  ),
                },
                { label: 'In plain words', value: row.actionSummary, fullWidth: true },
              ]}
            />
          </SectionCard>

          <SectionCard title="Who was involved">
            <DetailList
              items={[
                { label: 'Performed by', value: row.actorDisplayName || 'Unknown / system' },
                { label: 'Their email', value: row.actorEmail || '—' },
                { label: 'Affected user', value: row.targetDisplayName || '—' },
                { label: 'Affected email', value: row.targetEmail || '—' },
              ]}
            />
          </SectionCard>

          <SectionCard
            title="Where it came from"
            description="Network and device details from the request. MAC address is not available for browser sessions."
          >
            <DetailList
              items={[
                { label: 'Country', value: row.country || 'Not recorded' },
                { label: 'City', value: row.city || 'Not recorded' },
                { label: 'Location', value: row.locationSummary || 'Not recorded' },
                { label: 'IP address', value: row.clientIp || 'Not recorded' },
                {
                  label: 'MAC address',
                  value: row.macAddress || 'Not available for web sessions',
                },
                { label: 'Device', value: row.deviceSummary || 'Unknown device' },
                {
                  label: 'Browser details',
                  value: row.userAgent || 'Not recorded',
                  fullWidth: true,
                },
              ]}
            />
          </SectionCard>
        </>
      ) : null}
    </div>
  )
}
