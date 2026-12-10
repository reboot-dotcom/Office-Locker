import { Suspense } from 'react'
import { connection } from 'next/server'
import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'
import StaffNavigation from '@/components/staff/StaffNavigation'

export default function StaffLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-100">
          <p className="text-sm text-gray-500">
            Loading Staff Portal...
          </p>
        </div>
      }
    >
      <ProtectedStaffLayout>
        {children}
      </ProtectedStaffLayout>
    </Suspense>
  )
}

async function ProtectedStaffLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // Wait for an incoming request before authentication
  await connection()

  const supabase = await createClient()

  // Verify authenticated user
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    redirect('/login')
  }

  // Verify staff account
  const { data: profile, error: profileError } =
    await supabase
      .from('profiles')
      .select('role, is_active')
      .eq('id', user.id)
      .single()

  if (
    profileError ||
    !profile ||
    !profile.is_active
  ) {
    redirect('/login')
  }

  // Redirect administrators to Admin Panel
  if (profile.role === 'admin') {
    redirect('/admin/dashboard')
  }

  // Only staff can access this layout
  if (profile.role !== 'staff') {
    redirect('/login')
  }

  return (
    <div className="min-h-screen bg-slate-100">

      <StaffNavigation />

      <main className="min-w-0 pb-[calc(6rem+env(safe-area-inset-bottom))] md:ml-64 md:min-h-screen md:pb-0">
        {children}
      </main>

    </div>
  )
}