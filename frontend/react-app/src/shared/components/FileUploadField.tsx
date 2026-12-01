import { useRef, useState } from 'react'
import { Button } from '../ui'
import { cn } from '@/lib/utils'

type Props = {
  accept?: string
  disabled?: boolean
  uploading?: boolean
  hint?: string
  onSelect: (file: File) => void | Promise<void>
  onClear?: () => void | Promise<void>
  preview?: React.ReactNode
  label?: string
}

export function FileUploadField({
  accept = 'image/png,image/jpeg,image/webp,image/gif,application/pdf',
  disabled,
  uploading,
  hint,
  onSelect,
  onClear,
  preview,
  label = 'Upload file',
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [localError, setLocalError] = useState('')

  async function handleChange(file: File | undefined) {
    setLocalError('')
    if (!file) return
    try {
      await onSelect(file)
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Upload failed')
    } finally {
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  return (
    <div className="grid gap-3">
      {preview}
      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          className="sr-only"
          disabled={disabled || uploading}
          onChange={(e) => void handleChange(e.target.files?.[0])}
        />
        <Button
          type="button"
          variant="secondary"
          loading={uploading}
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
        >
          {label}
        </Button>
        {onClear ? (
          <Button type="button" variant="ghost" disabled={disabled || uploading} onClick={() => void onClear()}>
            Remove
          </Button>
        ) : null}
      </div>
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      {localError ? (
        <p className={cn('text-xs text-destructive')} role="alert">
          {localError}
        </p>
      ) : null}
    </div>
  )
}
