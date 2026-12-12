import { Toaster } from 'sonner'
import Link from 'next/link'
import { auth } from '@/lib/session'
import { Separator } from '@/components/ui/separator'
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from '@/components/ui/sidebar'
import { AppSidebar } from '../../_components/app-sidebar'

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { userId, redirectToSignIn } = await auth()
  if (!userId) return redirectToSignIn()
  return (
    <SidebarProvider>
      <AppSidebar />
      <Toaster closeButton richColors />
      <SidebarInset>
        <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
          <SidebarTrigger className="-ml-1" />
          <Separator className="mr-2 h-4" orientation="vertical" />
          <span className="font-medium font-sans text-sm">Mi panel</span>
          {userId === process.env.USAGE_ADMIN_ID && (
            <Link
              className="ml-auto text-sm font-semibold underline underline-offset-4"
              href="/dashboard/uso"
            >
              Uso de IA
            </Link>
          )}
        </header>
        <main className="min-w-0 flex-1 overflow-auto p-4 md:p-6">
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
