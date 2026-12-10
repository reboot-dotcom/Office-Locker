import { createClient as createAdminClient } from '@supabase/supabase-js'
import { createClient } from '@/utils/supabase/server'
import { NextResponse } from 'next/server'
import { logActivity } from '@/utils/activity-log'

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
// Create Server-Side Supabase Admin Client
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
// Verify Administrator Access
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
      response: errorResponse('Unauthorized', 401),
    }
  }

  const admin = getAdminClient()

  const { data: profile, error: profileError } = await admin
    .from('profiles')
    .select('role, is_active')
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
      response: errorResponse('Access denied', 403),
    }
  }

  return {
    authorized: true as const,
    admin,
    user,
  }
}

// ==========================================
// GET: Retrieve All Staff Records
// ==========================================

export async function GET() {
  try {
    const access = await verifyAdmin()

    if (!access.authorized) {
      return access.response
    }

    const { admin } = access

    const { data: staff, error } = await admin
      .from('profiles')
      .select(
        'id, staff_id, full_name, phone, role, is_active, created_at'
      )
      .eq('role', 'staff')
      .order('created_at', { ascending: false })

    if (error) {
      console.error('Staff lookup error:', error.message)

      return errorResponse(
        'Failed to retrieve staff records',
        500
      )
    }

    return successResponse({
      staff: staff ?? [],
    })

  } catch (error) {
    console.error('Staff API error:', error)

    return errorResponse(
      'Internal server error',
      500
    )
  }
}

// ==========================================
// POST: Create New Staff Account
// ==========================================

export async function POST(request: Request) {
  try {
    const access = await verifyAdmin()

    if (!access.authorized) {
      return access.response
    }

    const { admin, user } = access

    // Get form data

    const body = await request.json().catch(() => null)

    if (
      !body ||
      typeof body !== 'object' ||
      Array.isArray(body)
    ) {
      return errorResponse(
        'Invalid request data.',
        400
      )
    }

    const { fullName, email, phone, password } = body

    // Validate required fields

    if (
      typeof fullName !== 'string' ||
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      (phone != null && typeof phone !== 'string') ||
      !fullName.trim() ||
      !email.trim()
    ) {
      return errorResponse(
        'Please complete all required fields.',
        400
      )
    }

    // Validate email

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

    if (!emailPattern.test(email.trim())) {
      return errorResponse(
        'Please enter a valid email address.',
        400
      )
    }

    // Validate password

    if (password.length < 12) {
      return errorResponse(
        'Password must contain at least 12 characters.',
        400
      )
    }

    // Reject whitespace-only passwords

    if (!password.trim()) {
      return errorResponse(
        'Please enter a valid password.',
        400
      )
    }

    // Generate unique Staff ID

    const { data: staffId, error: idError } =
      await admin.rpc('generate_staff_id')

    if (idError || !staffId) {
      console.error(
        'Staff ID generation failed:',
        idError?.message
      )

      return errorResponse(
        'Failed to generate Staff ID.',
        500
      )
    }

    // Create Supabase Authentication account

    const { data: authData, error: createError } =
      await admin.auth.admin.createUser({
        email: email.trim().toLowerCase(),
        password,
        email_confirm: true,
      })

    if (createError || !authData.user) {
      console.error(
        'Account creation failed:',
        createError?.code
      )

      return errorResponse(
        'Unable to create account. Check whether the email is already registered.',
        400
      )
    }

    // Insert staff information into profiles table

    const { data: newStaff, error: insertError } =
      await admin
        .from('profiles')
        .insert({
          id: authData.user.id,
          staff_id: staffId,
          full_name: fullName.trim(),
          phone: phone?.trim() || null,
          role: 'staff',
          is_active: true,
        })
        .select(
          'id, staff_id, full_name, phone, role, is_active, created_at'
        )
        .single()

    // Clean up authentication account if profile creation fails

    if (insertError || !newStaff) {
      const { error: cleanupError } =
        await admin.auth.admin.deleteUser(authData.user.id)

      if (cleanupError) {
        console.error(
          'Account cleanup failed:',
          cleanupError.code
        )
      }

      console.error(
        'Profile creation failed:',
        insertError?.code
      )

      return errorResponse(
        'Failed to create staff profile.',
        500
      )
    }

    // ==========================================
    // Record Staff Creation Activity
    // ==========================================

    const activityLogged = await logActivity({
      userId: user.id,
      action: 'STAFF_CREATED',
      details: {
        target_id: newStaff.id,
        staff_id: newStaff.staff_id,
        full_name: newStaff.full_name,
        description: 'A new staff account was created.',
      },
    })

    if (!activityLogged) {
      console.warn(
        'Staff created but activity logging failed:',
        newStaff.staff_id
      )
    }

    console.log('Staff account created:', staffId)

    return successResponse(
      {
        message: 'Staff account created successfully.',
        staff: newStaff,
        activityLogged,
        ...(!activityLogged && {
          warning:
            'Staff account created, but activity logging failed.',
        }),
      },
      201
    )

  } catch {
    console.error('Create staff API failed.')

    return errorResponse(
      'Internal server error',
      500
    )
  }
}

// ==========================================
// PATCH: Update Staff Information and Status
// ==========================================

export async function PATCH(request: Request) {
  try {
    const access = await verifyAdmin()

    if (!access.authorized) {
      return access.response
    }

    const { admin, user } = access

    // Get request data

    const body = await request.json().catch(() => null)

    if (
      !body ||
      typeof body !== 'object' ||
      Array.isArray(body)
    ) {
      return errorResponse(
        'Invalid request data.',
        400
      )
    }

    const { id, fullName, phone, isActive } = body

    // Validate account UUID

    if (
      typeof id !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
    ) {
      return errorResponse(
        'Invalid staff account.',
        400
      )
    }

    // Verify that the target account is a staff account

    const { data: existingStaff, error: lookupError } =
      await admin
        .from('profiles')
        .select(
          'id, staff_id, full_name, phone, role, is_active, created_at'
        )
        .eq('id', id)
        .eq('role', 'staff')
        .maybeSingle()

    if (lookupError) {
      console.error(
        'Staff lookup error:',
        lookupError.message
      )

      return errorResponse(
        'Failed to retrieve staff account.',
        500
      )
    }

    if (!existingStaff) {
      return errorResponse(
        'Staff account not found.',
        404
      )
    }

    // Prepare updated information

    const updates: {
      full_name?: string
      phone?: string | null
      is_active?: boolean
    } = {}

    // Track fields that have actually changed

    const changedFields: string[] = []

    // Validate and update full name

    if (fullName !== undefined) {
      if (
        typeof fullName !== 'string' ||
        !fullName.trim()
      ) {
        return errorResponse(
          'Full name is required.',
          400
        )
      }

      const normalizedName = fullName.trim()

      if (normalizedName !== existingStaff.full_name) {
        updates.full_name = normalizedName
        changedFields.push('full_name')
      }
    }

    // Validate and update phone number

    if (phone !== undefined) {
      if (
        phone !== null &&
        typeof phone !== 'string'
      ) {
        return errorResponse(
          'Invalid phone number.',
          400
        )
      }

      const normalizedPhone = phone?.trim() || null

      if (normalizedPhone !== existingStaff.phone) {
        updates.phone = normalizedPhone
        changedFields.push('phone')
      }
    }

    // Validate and update account status

    if (isActive !== undefined) {
      if (typeof isActive !== 'boolean') {
        return errorResponse(
          'Invalid account status.',
          400
        )
      }

      if (isActive !== existingStaff.is_active) {
        updates.is_active = isActive
        changedFields.push('is_active')
      }
    }

    // Ensure that at least one field was provided

    if (
      fullName === undefined &&
      phone === undefined &&
      isActive === undefined
    ) {
      return errorResponse(
        'No changes provided.',
        400
      )
    }

    // Avoid unnecessary updates and duplicate activity logs

    if (changedFields.length === 0) {
      return successResponse({
        message: 'No changes were made.',
        staff: existingStaff,
        activityLogged: null,
      })
    }

    // Update staff profile

    const { data: updatedStaff, error: updateError } =
      await admin
        .from('profiles')
        .update(updates)
        .eq('id', id)
        .eq('role', 'staff')
        .select(
          'id, staff_id, full_name, phone, role, is_active, created_at'
        )
        .single()

    if (updateError || !updatedStaff) {
      console.error(
        'Staff update failed:',
        updateError?.message
      )

      return errorResponse(
        'Failed to update staff account.',
        500
      )
    }

    // Prepare success message

    let message = 'Staff information updated successfully.'

    // Track whether all activity logs were recorded

    let activityLogged = true

    // ==========================================
    // Record Staff Information Update
    // ==========================================

    const informationFields = changedFields.filter(
      (field) => field !== 'is_active'
    )

    if (informationFields.length > 0) {
      const logged = await logActivity({
        userId: user.id,
        action: 'STAFF_UPDATED',
        details: {
          target_id: updatedStaff.id,
          staff_id: updatedStaff.staff_id,
          full_name: updatedStaff.full_name,
          description: 'Staff account information was updated.',
          changed_fields: informationFields,
        },
      })

      if (!logged) {
        activityLogged = false
      }
    }

    // ==========================================
    // Record Staff Activation or Deactivation
    // ==========================================

    if (changedFields.includes('is_active')) {
      const logged = await logActivity({
        userId: user.id,
        action: updatedStaff.is_active
          ? 'STAFF_ACTIVATED'
          : 'STAFF_DEACTIVATED',
        details: {
          target_id: updatedStaff.id,
          staff_id: updatedStaff.staff_id,
          full_name: updatedStaff.full_name,
          description: updatedStaff.is_active
            ? 'Staff account was activated.'
            : 'Staff account was deactivated.',
          changed_fields: ['is_active'],
        },
      })

      if (!logged) {
        activityLogged = false
      }

      message = updatedStaff.is_active
        ? 'Staff account activated successfully.'
        : 'Staff account deactivated successfully.'
    }

    // Report logging failure without reversing the update

    if (!activityLogged) {
      console.warn(
        'Staff updated but activity logging failed:',
        updatedStaff.staff_id
      )
    }

    console.log(
      'Staff account updated:',
      updatedStaff.staff_id
    )

    // Return successful response

    return successResponse({
      message,
      staff: updatedStaff,
      activityLogged,
      ...(!activityLogged && {
        warning:
          'Staff account updated, but activity logging failed.',
      }),
    })

  } catch {
    console.error('Update staff API failed.')

    return errorResponse(
      'Internal server error',
      500
    )
  }
}