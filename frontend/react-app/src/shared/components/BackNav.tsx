import { Link } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'

type Props = {
  to: string
  label: string
}

export function BackNav({ to, label }: Props) {
  return (
    <p className="mb-3 text-sm">
      <Link
        to={to}
        className="inline-flex items-center gap-1 text-primary hover:underline"
      >
        <ChevronLeft className="h-4 w-4" aria-hidden />
        {label}
      </Link>
    </p>
  )
}