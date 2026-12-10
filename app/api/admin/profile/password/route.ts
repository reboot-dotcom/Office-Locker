
import { NextRequest, NextResponse } from 'next/server'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/utils/supabase/server'

// ==========================================
// Supabase Admin Client
// ==========================================

function getAdminClient() {
  return createSupabaseClient(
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
// Password Verification Client
// ==========================================

function getVerificationClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
      },
    }
  )
}

// ==========================================
// Error Response
// ==========================================

function errorResponse(error: string, status: number) {
  return NextResponse.json(
    {
      success: false,
      error,
    },
    {
      status,
      headers: {
        'Cache-Control': 'private, no-store',
      },
    }
  )
}

// ==========================================
// POST — Change Administrator Password
// ==========================================

export async function POST(request: NextRequest) {
  try {
    // ==========================================
    // Verify Authentication
    // ==========================================

    const supabase = await createClient()

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return errorResponse(
        'Unauthorized. Please sign in.',
        401
      )
    }

    // ==========================================
    // Verify Administrator Authorization
    // ==========================================

    const admin = getAdminClient()

    const {
      data: profile,
      error: profileError,
    } = await admin
      .from('profiles')
      .select('id, staff_id, full_name, role, is_active')
      .eq('id', user.id)
      .single()

    if (
      profileError ||
      !profile ||
      profile.role !== 'admin' ||
      !profile.is_active
    ) {
      return errorResponse(
        'Access denied. Active administrator accounts only.',
        403
      )
    }

    if (!user.email) {
      return errorResponse(
        'Account email is unavailable.',
        400
      )
    }

    // ==========================================
    // Parse Request Body
    // ==========================================

    let body: unknown

    try {
      body = await request.json()
    } catch {
      return errorResponse(
        'Invalid request body.',
        400
      )
    }

    if (
      !body ||
      typeof body !== 'object' ||
      Array.isArray(body)
    ) {
      return errorResponse(
        'Invalid password information.',
        400
      )
    }

    const input = body as Record<string, unknown>

    const allowedFields = [
      'currentPassword',
      'newPassword',
      'confirmPassword',
    ]

    if (
      Object.keys(input).some(
        (field) => !allowedFields.includes(field)
      )
    ) {
      return errorResponse(
        'Invalid request fields.',
        400
      )
    }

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
      return errorResponse(
        'All password fields are required.',
        400
      )
    }

    // ==========================================
    // Validate Password Confirmation
    // ==========================================

    if (newPassword !== confirmPassword) {
      return errorResponse(
        'New passwords do not match.',
        400
      )
    }

    // ==========================================
    // Validate Password Length
    // ==========================================

    const passwordBytes =
      new TextEncoder().encode(newPassword).length

    if (
      newPassword.length < 8 ||
      passwordBytes > 72
    ) {
      return errorResponse(
        'Password must contain at least 8 characters and no more than 72 bytes.',
        400
      )
    }

    // ==========================================
    // Validate Password Requirements
    // ==========================================

    if (
      !/[A-Z]/.test(newPassword) ||
      !/[a-z]/.test(newPassword) ||
      !/[0-9]/.test(newPassword) ||
      !/[^A-Za-z0-9\s]/.test(newPassword)
    ) {
      return errorResponse(
        'Password must include uppercase and lowercase letters, a number and a special character.',
        400
      )
    }

    // ==========================================
    // Prevent Current Password Reuse
    // ==========================================

    if (currentPassword === newPassword) {
      return errorResponse(
        'New password must differ from your current password.',
        400
      )
    }

    // ==========================================
    // Verify Current Password
    // ==========================================

    const verificationClient = getVerificationClient()

    const {
      data: verification,
      error: verificationError,
    } = await verificationClient.auth.signInWithPassword({
      email: user.email,
      password: currentPassword,
    })

    if (verificationError) {
      if (verificationError.status === 429) {
        return errorResponse(
          'Too many attempts. Please try again later.',
          429
        )
      }

      if (verificationError.code === 'invalid_credentials') {
        return errorResponse(
          'Current password is incorrect.',
          400
        )
      }

      return errorResponse(
        'Unable to verify your current password.',
        503
      )
    }

    if (
      !verification.user ||
      !verification.session ||
      verification.user.id !== user.id
    ) {
      await verificationClient.auth.signOut({
        scope: 'local',
      })

      return errorResponse(
        'Unable to verify account identity.',
        403
      )
    }

    // ==========================================
    // Recheck Administrator Authorization
    // ==========================================

    const { data: activeAdmin, error: activeAdminError } =
      await admin
        .from('profiles')
        .select('id')
        .eq('id', user.id)
        .eq('role', 'admin')
        .eq('is_active', true)
        .maybeSingle()

    if (activeAdminError || !activeAdmin) {
      await verificationClient.auth.signOut({
        scope: 'local',
      })

      return errorResponse(
        'Your account is no longer authorized.',
        403
      )
    }

    // ==========================================
    // Update Password
    // ==========================================

    const { error: updateError } =
      await admin.auth.admin.updateUserById(
        user.id,
        {
          password: newPassword,
        }
      )

    if (updateError) {
      await verificationClient.auth.signOut({
        scope: 'local',
      })

      console.error(
        'Admin password update failed:',
        updateError.code
      )

      return errorResponse(
        'Unable to update password.',
        500
      )
    }

    // ==========================================
    // Record Activity Log
    // ==========================================

    let auditLogged = false

    try {
      const { error: logError } = await admin
        .from('activity_logs')
        .insert({
          user_id: user.id,
          action: 'ADMIN_PASSWORD_CHANGED',

          details: {
            target_id: user.id,
            staff_id: profile.staff_id,
            full_name: profile.full_name,
            description:
              'Administrator changed their account password.',
          },
        })

      auditLogged = !logError

      if (logError) {
        console.error(
          'Admin password activity log failed:',
          logError.code
        )
      }
    } catch {
      console.error(
        'Admin password activity logging failed.'
      )
    }

    // ==========================================
    // Revoke Existing Sessions
    // ==========================================

    let sessionsRevoked = false

    try {
      const { error: revokeError } =
        await admin.auth.admin.signOut(
          verification.session.access_token,
          'global'
        )

      sessionsRevoked = !revokeError

      if (revokeError) {
        console.error(
          'Admin session revocation failed:',
          revokeError.code
        )

        // Fallback using verification session
        const { error: fallbackError } =
          await verificationClient.auth.signOut({
            scope: 'global',
          })

        sessionsRevoked = !fallbackError
      }
    } catch {
      console.error(
        'Unable to confirm admin session revocation.'
      )
    }

    // ==========================================
    // Clear Browser Session
    // ==========================================

    let browserSessionCleared = false

    try {
      const { error: browserSignOutError } =
        await supabase.auth.signOut({
          scope: 'local',
        })

      browserSessionCleared = !browserSignOutError

      if (browserSignOutError) {
        console.error(
          'Admin browser session cleanup failed:',
          browserSignOutError.code
        )
      }
    } catch {
      console.error(
        'Unable to confirm browser session cleanup.'
      )
    }

    // ==========================================
    // Successful Response
    // ==========================================

    return NextResponse.json(
      {
        success: true,
        message:
          'Password changed successfully. Please sign in again.',
        auditLogged,
        sessionsRevoked,
        browserSessionCleared,
        requiresLogin: true,
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'private, no-store',
        },
      }
    )

  } catch {
    console.error(
      'Unexpected administrator password change error.'
    )

    return errorResponse(
      'An unexpected error occurred.',
      500
    )
  }
}
