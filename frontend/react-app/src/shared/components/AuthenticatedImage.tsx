import { useEffect, useState } from 'react'
import { apiBaseUrl } from '../../core/config'
import { apiClient } from '../../core/auth/apiClient'
import { cn } from '@/lib/utils'

type Props = {
  src: string | null | undefined
  alt: string
  className?: string
  fallback?: React.ReactNode
}

/** Loads authenticated API images (cookie JWT) via blob URL. */
export function AuthenticatedImage({ src, alt, className, fallback }: Props) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    let created: string | null = null

    async function load() {
      if (!src) {
        setObjectUrl(null)
        return
      }
      try {
        const absolute = src.startsWith('http')
          ? src
          : `${apiBaseUrl}${src.startsWith('/') ? '' : '/'}${src}`
        const path = absolute.startsWith(apiBaseUrl)
          ? absolute.slice(apiBaseUrl.length)
          : absolute
        const apiPath = path.startsWith('/api/v1') ? path.slice('/api/v1'.length) : path
        const response = await apiClient.get(apiPath, { responseType: 'blob' })
        if (cancelled) return
        created = URL.createObjectURL(response.data)
        setObjectUrl(created)
      } catch {
        if (!cancelled) setObjectUrl(null)
      }
    }

    void load()
    return () => {
      cancelled = true
      if (created) URL.revokeObjectURL(created)
    }
  }, [src])

  if (!src || !objectUrl) {
    return (
      fallback ?? (
        <div
          className={cn(
            'flex items-center justify-center rounded-md border border-dashed border-border text-xs text-muted-foreground',
            className,
          )}
        >
          No image
        </div>
      )
    )
  }

  return <img src={objectUrl} alt={alt} className={className} />
}
