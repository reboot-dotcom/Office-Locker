
import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )

          supabaseResponse = NextResponse.next({
            request,
          })

          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // Verify authenticated user
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  const pathname = request.nextUrl.pathname

  // Identify protected routes
  const isAdminRoute =
    pathname === '/admin' ||
    pathname.startsWith('/admin/')

  const isStaffRoute =
    pathname === '/staff' ||
    pathname.startsWith('/staff/')

  const isProtectedRoute =
    isAdminRoute || isStaffRoute

  // Redirect while preserving Supabase cookies
  function redirectTo(path: string, reason?: string) {
    const url = request.nextUrl.clone()

    url.pathname = path
    url.search = ''

    if (reason) {
      url.searchParams.set('error', reason)
    }

    const response = NextResponse.redirect(url)

    supabaseResponse.cookies.getAll().forEach((cookie) => {
      response.cookies.set(cookie)
    })

    return response
  }

  // Block unauthenticated access
  if (isProtectedRoute && (authError || !user)) {
    return redirectTo('/login')
  }

  // Verify role and account status
  if (isProtectedRoute && user) {
    const { data: profile, error: profileError } =
      await supabase
        .from('profiles')
        .select('role, is_active')
        .eq('id', user.id)
        .maybeSingle()

    // Block access if profile cannot be verified
    if (profileError || !profile) {
      return redirectTo('/login', 'profile_unavailable')
    }

    // Block inactive accounts
    if (!profile.is_active) {
      await supabase.auth.signOut({
        scope: 'local',
      })

      return redirectTo('/login', 'account_inactive')
    }

    // Block unsupported roles
    if (
      profile.role !== 'admin' &&
      profile.role !== 'staff'
    ) {
      return redirectTo('/login', 'access_denied')
    }

    // Prevent staff from accessing admin pages
    if (isAdminRoute && profile.role !== 'admin') {
      return redirectTo('/staff/dashboard')
    }

    // Prevent admin from accessing staff pages
    if (isStaffRoute && profile.role !== 'staff') {
      return redirectTo('/admin/dashboard')
    }
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
