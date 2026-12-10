
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { createClient } from '@/utils/supabase/server'
import { NextResponse } from 'next/server'

export async function POST(request: Request) {
  const invalidLogin = () =>
    NextResponse.json(
      { error: 'Invalid Staff ID or password.' },
      { status: 401 }
    )

  try {
    const { staffId, password } = await request.json()

    console.log('========== LOGIN ATTEMPT ==========')

    if (
      typeof staffId !== 'string' ||
      typeof password !== 'string' ||
      !staffId.trim() ||
      !password
    ) {
      console.log('Login failed: Missing credentials')

      return NextResponse.json(
        { error: 'Please enter your Staff ID and password.' },
        { status: 400 }
      )
    }

    // Step 1: Check environment variables
    console.log(
      'Supabase URL configured:',
      !!process.env.NEXT_PUBLIC_SUPABASE_URL
    )

    console.log(
      'Publishable key configured:',
      !!process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    )

    console.log(
      'Secret key configured:',
      !!process.env.SUPABASE_SECRET_KEY
    )

    // Step 2: Create admin client
    const admin = createAdminClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SECRET_KEY!,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    )

    // Step 3: Find staff profile
    const { data: profile, error: profileError } = await admin
      .from('profiles')
      .select('id, role, is_active')
      .eq('staff_id', staffId.trim().toUpperCase())
      .single()

    console.log('Profile error:', profileError?.message ?? 'None')
    console.log('Profile error code:', profileError?.code ?? 'None')
    console.log('Profile found:', !!profile)
    console.log('Profile role:', profile?.role)
    console.log('Profile active:', profile?.is_active)

    if (profileError || !profile || !profile.is_active) {
      console.log('Login failed: Profile lookup or account status')
      return invalidLogin()
    }

    // Step 4: Validate role
    if (!['admin', 'staff'].includes(profile.role)) {
      console.log('Login failed: Invalid role')
      return invalidLogin()
    }

    // Step 5: Find authentication account
    const { data: userData, error: userError } =
      await admin.auth.admin.getUserById(profile.id)

    console.log('User lookup error:', userError?.message ?? 'None')
    console.log('Auth user found:', !!userData?.user)
    console.log('Email found:', !!userData?.user?.email)

    if (userError || !userData?.user?.email) {
      console.log('Login failed: Authentication account lookup')
      return invalidLogin()
    }

    // Step 6: Authenticate password
    const supabase = await createClient()

    const { data, error } = await supabase.auth.signInWithPassword({
      email: userData.user.email,
      password,
    })

    console.log('Authentication error:', error?.message ?? 'None')
    console.log('Authentication error code:', error?.code ?? 'None')
    console.log('Authenticated:', !!data?.user)
    console.log('User ID matched:', data?.user?.id === profile.id)

    if (error || data?.user?.id !== profile.id) {
      console.log('Login failed: Password authentication or ID mismatch')
      return invalidLogin()
    }

    // Step 7: Successful login
    console.log('Login successful')
    console.log('Role:', profile.role)
    console.log('===================================')

    return NextResponse.json({
      success: true,
      role: profile.role,
    })

  } catch (error) {
    console.error(
      'Unexpected login error:',
      error instanceof Error ? error.message : 'Unknown error'
    )

    return NextResponse.json(
      { error: 'Something went wrong. Please try again.' },
      { status: 500 }
    )
  }
}
