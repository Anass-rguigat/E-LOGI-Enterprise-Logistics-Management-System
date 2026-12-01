import { Link } from 'react-router-dom'
import { ShieldOff } from 'lucide-react'
import { Button, PageHeader } from '../../shared/ui'
import { Card, CardContent } from '@/components/ui/card'

/** Shown when the signed-in user lacks permission for the current route. */
export function NoAccessPage() {
  return (
    <>
      <PageHeader title="No access" subtitle="This page is not available for your role." />
      <Card className="max-w-lg">
        <CardContent className="flex flex-col items-start gap-4 p-8">
          <div className="rounded-full bg-muted p-3 text-muted-foreground">
            <ShieldOff className="h-6 w-6" aria-hidden />
          </div>
          <div>
            <h2 className="font-display text-lg font-semibold">Access needed</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              You do not have access to this page. Contact an administrator if you need it.
            </p>
          </div>
          <Link to="/dashboard">
            <Button variant="secondary">Back to dashboard</Button>
          </Link>
        </CardContent>
      </Card>
    </>
  )
}