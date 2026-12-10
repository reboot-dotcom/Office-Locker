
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
// Error Response Helper
// ==========================================

function errorResponse(
  error: string,
  status: number
) {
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
// POST Change Staff Password
// ==========================================

export async function POST(request: NextRequest) {
  try {
    // ==========================================
    // Verify Staff Authentication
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

    const admin = getAdminClient()

    const {
      data: profile,
      error: profileError,
    } = await admin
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
      return errorResponse(
        'Access denied. Active staff accounts only.',
        403
      )
    }

    // ==========================================
    // Validate Request Body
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
        'Invalid password change request.',
        400
      )
    }

    const allowedFields = [
      'current_password',
      'new_password',
      'confirm_password',
    ]

    const requestBody =
      body as Record<string, unknown>

    const hasInvalidFields = Object.keys(
      requestBody
    ).some(
      (field) => !allowedFields.includes(field)
    )

    if (hasInvalidFields) {
      return errorResponse(
        'Invalid fields in password change request.',
        400
      )
    }

    const {
      current_password,
      new_password,
      confirm_password,
    } = requestBody

    // ==========================================
    // Validate Password Types
    // ==========================================

    if (
      typeof current_password !== 'string' ||
      typeof new_password !== 'string' ||
      typeof confirm_password !== 'string'
    ) {
      return errorResponse(
        'All password fields are required.',
        400
      )
    }

    if (
      !current_password ||
      !new_password ||
      !confirm_password
    ) {
      return errorResponse(
        'All password fields are required.',
        400
      )
    }

    // ==========================================
    // Validate Password Length
    // ==========================================

    const encoder = new TextEncoder()

    if (
      encoder.encode(current_password).length > 72 ||
      encoder.encode(new_password).length > 72 ||
      encoder.encode(confirm_password).length > 72
    ) {
      return errorResponse(
        'Password must not exceed 72 bytes.',
        400
      )
    }

    if (new_password.length < 8) {
      return errorResponse(
        'New password must contain at least 8 characters.',
        400
      )
    }

    // ==========================================
    // Validate Password Strength
    // ==========================================

    if (!/[A-Z]/.test(new_password)) {
      return errorResponse(
        'New password must contain at least one uppercase letter.',
        400
      )
    }

    if (!/[a-z]/.test(new_password)) {
      return errorResponse(
        'New password must contain at least one lowercase letter.',
        400
      )
    }

    if (!/[0-9]/.test(new_password)) {
      return errorResponse(
        'New password must contain at least one number.',
        400
      )
    }

    if (!/[^A-Za-z0-9\s]/.test(new_password)) {
      return errorResponse(
        'New password must contain at least one special character.',
        400
      )
    }

    // ==========================================
    // Validate Password Confirmation
    // ==========================================

    if (new_password !== confirm_password) {
      return errorResponse(
        'New password and confirm password do not match.',
        400
      )
    }

    // ==========================================
    // Prevent Current Password Reuse
    // ==========================================

    if (current_password === new_password) {
      return errorResponse(
        'New password must be different from your current password.',
        400
      )
    }

    // ==========================================
    // Verify Authentication Email
    // ==========================================

    if (!user.email) {
      return errorResponse(
        'Unable to verify account credentials.',
        500
      )
    }

    // ==========================================
    // Create Isolated Verification Client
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
      data: verificationData,
      error: verificationError,
    } = await verificationClient.auth.signInWithPassword({
      email: user.email,
      password: current_password,
    })

    if (verificationError) {
      if (verificationError.status === 429) {
        return errorResponse(
          'Too many attempts. Please try again later.',
          429
        )
      }

      if (
        verificationError.code ===
        'invalid_credentials'
      ) {
        return errorResponse(
          'Current password is incorrect.',
          400
        )
      }

      return errorResponse(
        'Unable to verify current password.',
        503
      )
    }

    if (
      !verificationData.user ||
      !verificationData.session ||
      verificationData.user.id !== user.id
    ) {
      await verificationClient.auth.signOut({
        scope: 'local',
      })

      return errorResponse(
        'Unable to verify account credentials.',
        403
      )
    }

    // ==========================================
    // Update Password
    // ==========================================

    try {
      const { error: passwordError } =
        await verificationClient.auth.updateUser({
          password: new_password,
        })

      if (passwordError) {
        if (passwordError.status === 429) {
          return errorResponse(
            'Too many attempts. Please try again later.',
            429
          )
        }

        if (
          passwordError.code === 'weak_password' ||
          passwordError.code === 'same_password'
        ) {
          return errorResponse(
            'New password does not meet the authentication security requirements.',
            400
          )
        }

        return errorResponse(
          'Unable to update password. Please try again.',
          500
        )
      }

      // ==========================================
      // Record Password Change Activity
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
            description:
              'Staff changed their account password.',
          },
        })

      if (logError) {
        console.error(
          'Staff password change activity logging failed:',
          logError.code
        )
      }

      // ==========================================
      // Successful Response
      // ==========================================

      return NextResponse.json(
        {
          success: true,
          message: 'Password changed successfully.',
        },
        {
          status: 200,
          headers: {
            'Cache-Control': 'private, no-store',
          },
        }
      )

    } finally {
      // Remove the temporary verification session
      // without deliberately signing out other sessions.

      try {
        const { error: cleanupError } =
          await verificationClient.auth.signOut({
            scope: 'local',
          })

        if (cleanupError) {
          console.error(
            'Verification session cleanup failed:',
            cleanupError.code
          )
        }
      } catch {
        console.error(
          'Unable to clean up verification session.'
        )
      }
    }

  } catch {
    console.error(
      'Unexpected staff password change error.'
    )

    return errorResponse(
      'An unexpected error occurred.',
      500
    )
  }
}
