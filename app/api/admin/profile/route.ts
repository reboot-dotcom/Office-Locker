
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

const profileFields = `
  id,
  staff_id,
  full_name,
  phone,
  role,
  is_active,
  created_at
`

// ==========================================
// Error Response Helper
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
// Verify Administrator Authentication
// ==========================================

async function verifyAdmin() {
  const supabase = await createClient()

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return {
      authorized: false as const,
      response: errorResponse(
        'Unauthorized. Please sign in.',
        401
      ),
    }
  }

  const admin = getAdminClient()

  const { data: profile, error: profileError } =
    await admin
      .from('profiles')
      .select(profileFields)
      .eq('id', user.id)
      .single()

  if (
    profileError ||
    !profile ||
    profile.role !== 'admin' ||
    !profile.is_active
  ) {
    return {
      authorized: false as const,
      response: errorResponse(
        'Access denied. Active administrator accounts only.',
        403
      ),
    }
  }

  return {
    authorized: true as const,
    admin,
    user,
    profile,
  }
}

// ==========================================
// GET — Retrieve Administrator Profile
// ==========================================

export async function GET() {
  try {
    const verification = await verifyAdmin()

    if (!verification.authorized) {
      return verification.response
    }

    const { user, profile } = verification

    return NextResponse.json(
      {
        success: true,

        profile: {
          id: profile.id,
          staff_id: profile.staff_id,
          full_name: profile.full_name,
          email: user.email ?? null,
          phone: profile.phone,
          role: profile.role,
          is_active: profile.is_active,
          created_at: profile.created_at,
        },

        timezone: 'Asia/Kuala_Lumpur',
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'private, no-store',
        },
      }
    )

  } catch (error) {
    console.error('Admin profile retrieval error:', error)

    return errorResponse(
      'Unable to retrieve administrator profile.',
      500
    )
  }
}

// ==========================================
// PATCH — Update Administrator Profile
// ==========================================

export async function PATCH(request: NextRequest) {
  try {
    const verification = await verifyAdmin()

    if (!verification.authorized) {
      return verification.response
    }

    const { admin, user, profile } = verification

    // ==========================================
    // Read Request Body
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
        'Invalid profile information.',
        400
      )
    }

    const input = body as Record<string, unknown>

    // ==========================================
    // Restrict Editable Fields
    // ==========================================

    const allowedFields = ['full_name', 'phone']

    const invalidFields = Object.keys(input).filter(
      (field) => !allowedFields.includes(field)
    )

    if (invalidFields.length > 0) {
      return errorResponse(
        'You are not allowed to modify these fields.',
        400
      )
    }

    const updates: {
      full_name?: string
      phone?: string | null
    } = {}

    // ==========================================
    // Validate Full Name
    // ==========================================

    if ('full_name' in input) {
      if (typeof input.full_name !== 'string') {
        return errorResponse(
          'Full name must be a valid string.',
          400
        )
      }

      const fullName = input.full_name.trim()

      if (
        fullName.length < 2 ||
        fullName.length > 100
      ) {
        return errorResponse(
          'Full name must contain between 2 and 100 characters.',
          400
        )
      }

      updates.full_name = fullName
    }

    // ==========================================
    // Validate Phone Number
    // ==========================================

    if ('phone' in input) {
      if (
        input.phone !== null &&
        typeof input.phone !== 'string'
      ) {
        return errorResponse(
          'Invalid phone number.',
          400
        )
      }

      const phone =
        typeof input.phone === 'string'
          ? input.phone.trim()
          : ''

      if (phone) {
        const validFormat = /^\+?[\d\s()-]+$/.test(phone)

        const digits = phone.replace(/\D/g, '')

        if (
          !validFormat ||
          digits.length < 7 ||
          digits.length > 15 ||
          phone.length > 30
        ) {
          return errorResponse(
            'Please enter a valid phone number.',
            400
          )
        }
      }

      updates.phone = phone || null
    }

    // ==========================================
    // Check Empty Updates
    // ==========================================

    if (Object.keys(updates).length === 0) {
      return errorResponse(
        'No profile information provided.',
        400
      )
    }

    // ==========================================
    // Detect Actual Changes
    // ==========================================

    const changedFields: string[] = []

    if (
      updates.full_name !== undefined &&
      updates.full_name !== profile.full_name
    ) {
      changedFields.push('full_name')
    }

    if (
      updates.phone !== undefined &&
      updates.phone !== profile.phone
    ) {
      changedFields.push('phone')
    }

    if (changedFields.length === 0) {
      return NextResponse.json(
        {
          success: true,
          message: 'No changes were made.',

          profile: {
            ...profile,
            email: user.email ?? null,
          },
        },
        {
          headers: {
            'Cache-Control': 'private, no-store',
          },
        }
      )
    }

    // ==========================================
    // Update Own Administrator Profile
    // ==========================================

    const {
      data: updatedProfile,
      error: updateError,
    } = await admin
      .from('profiles')
      .update(updates)
      .eq('id', user.id)
      .eq('role', 'admin')
      .eq('is_active', true)
      .select(profileFields)
      .maybeSingle()

    if (updateError) {
      console.error(
        'Admin profile update error:',
        updateError
      )

      return errorResponse(
        'Unable to update administrator profile.',
        500
      )
    }

    if (!updatedProfile) {
      return errorResponse(
        'Your account is no longer authorized.',
        403
      )
    }

    // ==========================================
    // Record Activity Log
    // ==========================================

    const { error: logError } = await admin
      .from('activity_logs')
      .insert({
        user_id: user.id,

        action: 'ADMIN_PROFILE_UPDATED',

        details: {
          target_id: user.id,
          staff_id: profile.staff_id,
          full_name: updatedProfile.full_name,
          changed_fields: changedFields,
          description:
            'Administrator updated their personal profile.',
        },
      })

    if (logError) {
      console.error(
        'Admin profile activity log error:',
        logError
      )
    }

    // ==========================================
    // Successful Response
    // ==========================================

    return NextResponse.json(
      {
        success: true,

        message: 'Profile updated successfully.',

        profile: {
          ...updatedProfile,
          email: user.email ?? null,
        },

        auditLogged: !logError,
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'private, no-store',
        },
      }
    )

  } catch (error) {
    console.error(
      'Unexpected admin profile error:',
      error
    )

    return errorResponse(
      'An unexpected error occurred.',
      500
    )
  }
}
