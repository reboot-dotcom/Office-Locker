import { NextRequest, NextResponse } from 'next/server'
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { createClient } from '@/utils/supabase/server'

// ==========================================
// Standardized API Responses
// ==========================================

const responseHeaders = {
  'Cache-Control': 'private, no-store, max-age=0, must-revalidate',
}

function errorResponse(message: string, status: number) {
  return NextResponse.json(
    {
      success: false,
      error: message,
    },
    {
      status,
      headers: responseHeaders,
    }
  )
}

function successResponse(
  data: Record<string, unknown>,
  status = 200
) {
  return NextResponse.json(
    {
      ...data,
      success: true,
    },
    {
      status,
      headers: responseHeaders,
    }
  )
}

// ==========================================
// Configuration
// ==========================================

const TIMEZONE = 'Asia/Kuala_Lumpur'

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
// Profile Columns
// ==========================================

const profileColumns = `
  id,
  staff_id,
  full_name,
  phone,
  role,
  is_active,
  created_at
`

// ==========================================
// Verify Staff Authentication
// ==========================================

async function verifyStaff() {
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
      .select(profileColumns)
      .eq('id', user.id)
      .single()

  if (
    profileError ||
    !profile ||
    profile.role !== 'staff' ||
    !profile.is_active
  ) {
    return {
      authorized: false as const,
      response: errorResponse(
        'Access denied. Active staff accounts only.',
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
// GET: Retrieve Staff Profile
// ==========================================

export async function GET() {
  try {
    const verification = await verifyStaff()

    if (!verification.authorized) {
      return verification.response
    }

    const { profile } = verification

    return successResponse({
      profile,
      timezone: TIMEZONE,
    })

  } catch {
    console.error(
      'Staff profile retrieval failed.'
    )

    return errorResponse(
      'Unable to retrieve your profile.',
      500
    )
  }
}

// ==========================================
// PATCH: Update Staff Profile
// ==========================================

export async function PATCH(request: NextRequest) {
  try {
    const verification = await verifyStaff()

    if (!verification.authorized) {
      return verification.response
    }

    const { admin, user, profile } = verification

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
        'Invalid profile information.',
        400
      )
    }

    const input = body as Record<string, unknown>

    // ==========================================
    // Restrict Editable Fields
    // ==========================================

    const allowedFields = [
      'full_name',
      'phone',
    ]

    const invalidFields = Object.keys(input).filter(
      (field) => !allowedFields.includes(field)
    )

    if (invalidFields.length > 0) {
      return errorResponse(
        'Only full name and phone number can be updated.',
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

      if (fullName !== profile.full_name) {
        updates.full_name = fullName
      }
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

      if (phone !== '') {
        const normalizedPhone = phone.replace(
          /[\s()-]/g,
          ''
        )

        if (
          !/^\+?[0-9]{7,15}$/.test(normalizedPhone)
        ) {
          return errorResponse(
            'Please enter a valid phone number.',
            400
          )
        }
      }

      const newPhone = phone || null

      if (newPhone !== profile.phone) {
        updates.phone = newPhone
      }
    }

    // ==========================================
    // Check for Changes
    // ==========================================

    if (Object.keys(updates).length === 0) {
      return successResponse({
        message: 'No profile changes were detected.',
        profile,
      })
    }

    // ==========================================
    // Update Own Profile Only
    // ==========================================

    const {
      data: updatedProfile,
      error: updateError,
    } = await admin
      .from('profiles')
      .update(updates)
      .eq('id', user.id)
      .eq('role', 'staff')
      .eq('is_active', true)
      .select(profileColumns)
      .maybeSingle()

    if (updateError) {
      console.error(
        'Staff profile update failed:',
        updateError.code
      )

      return errorResponse(
        'Unable to update your profile.',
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

    try {
      const { error: logError } = await admin
        .from('activity_logs')
        .insert({
          user_id: user.id,
          action: 'STAFF_PROFILE_UPDATED',
          details: {
            target_id: user.id,
            staff_id: profile.staff_id,
            full_name: updatedProfile.full_name,
            updated_fields: Object.keys(updates),
            description:
              'Staff updated their personal profile.',
          },
        })

      if (logError) {
        console.error(
          'Profile activity log failed:',
          logError.code
        )
      }

    } catch {
      console.error(
        'Unexpected profile activity logging failure.'
      )
    }

    // ==========================================
    // Successful Response
    // ==========================================

    return successResponse({
      message: 'Profile updated successfully.',
      profile: updatedProfile,
    })

  } catch {
    console.error(
      'Unexpected staff profile error.'
    )

    return errorResponse(
      'An unexpected error occurred.',
      500
    )
  }
}