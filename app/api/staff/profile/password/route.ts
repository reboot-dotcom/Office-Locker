import { NextRequest, NextResponse } from 'next/server'
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { createClient } from '@/utils/supabase/server'

// ==========================================
// Supabase Admin Client
// ==========================================

function getAdminClient() {
  return createAdminClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  )
}

// ==========================================
// POST — Change Staff Password
// ==========================================

export async function POST(request: NextRequest) {
  try {

    // ==========================================
    // Verify Authenticated User
    // ==========================================

    const supabase = await createClient()

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user || !user.email) {
      return NextResponse.json(
        {
          success: false,
          error: 'Unauthorized. Please sign in.',
        },
        { status: 401 }
      )
    }

    // ==========================================
    // Verify Staff Account
    // ==========================================

    const admin = getAdminClient()

    const { data: profile, error: profileError } =
      await admin
        .from('profiles')
        .select(`
          id,
          staff_id,
          full_name,
          role,
          is_active
        `)
        .eq('id', user.id)
        .single()

    if (
      profileError ||
      !profile ||
      profile.role !== 'staff' ||
      !profile.is_active
    ) {
      return NextResponse.json(
        {
          success: false,
          error: 'Access denied. Active staff accounts only.',
        },
        { status: 403 }
      )
    }

    // ==========================================
    // Read Request Body
    // ==========================================

    let body: unknown

    try {
      body = await request.json()
    } catch {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid request body.',
        },
        { status: 400 }
      )
    }

    if (
      !body ||
      typeof body !== 'object' ||
      Array.isArray(body)
    ) {
      return NextResponse.json(
        {
          success: false,
          error: 'Invalid password information.',
        },
        { status: 400 }
      )
    }

    const input = body as Record<string, unknown>

    const {
      currentPassword,
      newPassword,
      confirmPassword,
    } = input

    // ==========================================
    // Validate Required Fields
    // ==========================================

    if (
      typeof currentPassword !== 'string' ||
      typeof newPassword !== 'string' ||
      typeof confirmPassword !== 'string' ||
      !currentPassword ||
      !newPassword ||
      !confirmPassword
    ) {
      return NextResponse.json(
        {
          success: false,
          error: 'Please complete all password fields.',
        },
        { status: 400 }
      )
    }

    // ==========================================
    // Validate Password Confirmation
    // ==========================================

    if (newPassword !== confirmPassword) {
      return NextResponse.json(
        {
          success: false,
          error: 'New passwords do not match.',
        },
        { status: 400 }
      )
    }

    // ==========================================
    // Prevent Reusing Current Password
    // ==========================================

    if (currentPassword === newPassword) {
      return NextResponse.json(
        {
          success: false,
          error: 'New password must differ from your current password.',
        },
        { status: 400 }
      )
    }

    // ==========================================
    // Validate Password Length
    // ==========================================

    if (
      newPassword.length < 8 ||
      new TextEncoder().encode(newPassword).length > 72
    ) {
      return NextResponse.json(
        {
          success: false,
          error: 'Password must contain at least 8 characters and no more than 72 bytes.',
        },
        { status: 400 }
      )
    }

    // ==========================================
    // Validate Password Strength
    // ==========================================

    const hasUppercase = /[A-Z]/.test(newPassword)
    const hasLowercase = /[a-z]/.test(newPassword)
    const hasNumber = /[0-9]/.test(newPassword)
    const hasSpecial = /[^A-Za-z0-9\s]/.test(newPassword)

    if (
      !hasUppercase ||
      !hasLowercase ||
      !hasNumber ||
      !hasSpecial
    ) {
      return NextResponse.json(
        {
          success: false,
          error:
            'Password must include uppercase and lowercase letters, a number, and a special character.',
        },
        { status: 400 }
      )
    }

    // ==========================================
    // Create Isolated Authentication Client
    // ==========================================

    const verificationClient = createAdminClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
          detectSessionInUrl: false,
        },
      }
    )

    // ==========================================
    // Verify Current Password
    // ==========================================

    const {
      data: verifiedAuth,
      error: verificationError,
    } = await verificationClient.auth.signInWithPassword({
      email: user.email,
      password: currentPassword,
    })

    if (verificationError) {
      if (verificationError.status === 429) {
        return NextResponse.json(
          {
            success: false,
            error: 'Too many attempts. Please try again later.',
          },
          { status: 429 }
        )
      }

      if (verificationError.code === 'invalid_credentials') {
        return NextResponse.json(
          {
            success: false,
            error: 'Current password is incorrect.',
          },
          { status: 400 }
        )
      }

      return NextResponse.json(
        {
          success: false,
          error: 'Unable to verify your current password.',
        },
        { status: 503 }
      )
    }

    if (
      !verifiedAuth.user ||
      verifiedAuth.user.id !== user.id
    ) {
      await verificationClient.auth.signOut({
        scope: 'local',
      })

      return NextResponse.json(
        {
          success: false,
          error: 'Unable to verify account identity.',
        },
        { status: 403 }
      )
    }

    try {

      // ==========================================
      // Recheck Staff Account Status
      // ==========================================

      const { data: activeProfile, error: activeError } =
        await admin
          .from('profiles')
          .select('id')
          .eq('id', user.id)
          .eq('role', 'staff')
          .eq('is_active', true)
          .maybeSingle()

      if (activeError || !activeProfile) {
        return NextResponse.json(
          {
            success: false,
            error: 'Your account is no longer authorized.',
          },
          { status: 403 }
        )
      }

      // ==========================================
      // Update Password in Supabase Auth
      // ==========================================

      const { error: updateError } =
        await verificationClient.auth.updateUser({
          password: newPassword,
        })

      if (updateError) {
        return NextResponse.json(
          {
            success: false,
            error: 'Unable to update password. Please check the password requirements and try again.',
          },
          {
            status: updateError.status === 429 ? 429 : 400,
          }
        )
      }

      // ==========================================
      // Revoke Existing Refresh Sessions
      // ==========================================

      const { error: revokeError } =
        await verificationClient.auth.signOut({
          scope: 'global',
        })

      // ==========================================
      // Record Activity Log
      // ==========================================

      const { error: logError } = await admin
        .from('activity_logs')
        .insert({
          user_id: user.id,

          action: 'STAFF_PASSWORD_CHANGED',

          details: {
            target_id: user.id,
            staff_id: profile.staff_id,
            full_name: profile.full_name,
            description: 'Staff changed their account password.',
          },
        })

      if (logError) {
        console.error(
          'Staff password change activity log failed.'
        )
      }

      // ==========================================
      // Clear Current Browser Session
      // ==========================================

      const { error: logoutError } =
        await supabase.auth.signOut({
          scope: 'local',
        })

      // ==========================================
      // Successful Response
      // ==========================================

      return NextResponse.json(
        {
          success: true,
          message: 'Password changed successfully. Please sign in using your new password.',
          auditLogged: !logError,
          sessionsRevoked: !revokeError,
          browserSessionCleared: !logoutError,
          requiresLogin: true,
        },
        {
          status: 200,
          headers: {
            'Cache-Control': 'private, no-store',
          },
        }
      )

    } finally {

      // Clean up temporary authentication session

      if (verificationClient) {
        await verificationClient.auth.signOut({
          scope: 'local',
        }).catch(() => undefined)
      }

    }

  } catch {
    console.error('Unexpected staff password change error.')

    return NextResponse.json(
      {
        success: false,
        error: 'An unexpected error occurred.',
      },
      { status: 500 }
    )
  }
}