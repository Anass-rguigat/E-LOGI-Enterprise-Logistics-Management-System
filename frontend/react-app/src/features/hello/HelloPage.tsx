import { useCallback, useEffect, useState } from 'react'
import { apiBaseUrl } from '../../core/config'
import { Button, ErrorState, LoadingState, PageHeader } from '../../shared/ui'
import { SectionCard } from '@/shared/components/SectionCard'
import { DetailGrid } from '@/shared/components/DetailGrid'
import { useAutoReload } from '@/shared/hooks/useAutoReload'

type MetaInfo = {
  application?: string
  status?: string
  phase?: string
}

export function HelloPage() {
  const [meta, setMeta] = useState<MetaInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback((silent = false) => {
    if (!silent) {
      setLoading(true)
      setError(null)
    }
    fetch(`${apiBaseUrl}/api/v1/meta/info`, { credentials: 'include' })
      .then(async (res) => {
        if (!res.ok) throw new Error('unavailable')
        return (await res.json()) as MetaInfo
      })
      .then((body) => {
        setMeta(body)
        setError(null)
        if (!silent) setLoading(false)
      })
      .catch(() => {
        if (!silent) {
          setError('The service could not be reached. Please try again in a moment.')
          setLoading(false)
        }
      })
  }, [])

  useEffect(() => {
    reload(false)
  }, [reload])

  useAutoReload(
    useCallback(() => {
      reload(true)
    }, [reload]),
  )

  return (
    <>
      <PageHeader
        title="System status"
        subtitle="Check whether the application services are reachable."
      />

      {loading ? <LoadingState label="Checking…" /> : null}
      {error ? (
        <ErrorState title="Service unavailable" message={error}>
          <Button variant="secondary" type="button" onClick={() => reload(false)}>
            Retry
          </Button>
        </ErrorState>
      ) : null}
      {meta && !loading && !error ? (
        <SectionCard title="Service details" className="max-w-md">
          <DetailGrid
            columns={false}
            items={[
              { label: 'Application', value: meta.application || 'E-LOGI' },
              { label: 'Status', value: meta.status || '—' },
            ]}
          />
        </SectionCard>
      ) : null}
    </>
  )
}
