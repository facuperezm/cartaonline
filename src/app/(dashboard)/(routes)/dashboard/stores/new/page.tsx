import { auth } from '@/lib/session'
import type { Metadata } from 'next'
import { AddStoreForm } from '@/app/(dashboard)/(routes)/dashboard/stores/new/_components/add-store'
import {
  PageHeader,
  PageHeaderDescription,
  PageHeaderHeading,
} from '@/components/page-header'
import { Shell } from '@/components/shell'
import { Card, CardContent } from '@/components/ui/card'

export const metadata: Metadata = {
  title: 'Nuevo local',
  description: 'Creá la carta digital de tu local.',
}

export default async function NewStorePage() {
  const { userId, redirectToSignIn } = await auth()

  if (!userId) {
    return redirectToSignIn()
  }

  return (
    <Shell className="mx-auto max-w-xl" variant="sidebar">
      <PageHeader id="new-store-page-header">
        <PageHeaderHeading>¿Cómo se llama tu local?</PageHeaderHeading>
        <PageHeaderDescription>
          Con el nombre alcanza para empezar. Después podés cargar tu menú y
          personalizar tu carta.
        </PageHeaderDescription>
      </PageHeader>
      <Card as="section" id="new-store-page-form-container">
        <CardContent className="mt-6">
          <AddStoreForm />
        </CardContent>
      </Card>
    </Shell>
  )
}
