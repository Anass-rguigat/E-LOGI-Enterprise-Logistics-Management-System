import { cn } from '@/lib/utils'

type Props = {
  className?: string
  title?: string
  /** Invert for dark backgrounds */
  inverse?: boolean
}

/** Simple logistics-inspired E-LOGI mark — black/white only. */
export function ElogiMark({ className, title = 'E-LOGI', inverse = false }: Props) {
  const fill = inverse ? '#fafafa' : '#18181b'
  const stroke = inverse ? '#18181b' : '#fafafa'
  const accent = inverse ? '#a1a1aa' : '#a1a1aa'
  return (
    <svg
      className={cn('shrink-0', className)}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={title}
    >
      <rect width="32" height="32" rx="6" fill={fill} />
      <path
        d="M7 16h12M14 10l8 6-8 6"
        stroke={stroke}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M7 22h6M7 10h4" stroke={accent} strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}
