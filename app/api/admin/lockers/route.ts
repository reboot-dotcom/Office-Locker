import { createClient as createAdminClient } from '@supabase/supabase-js'
import { createClient } from '@/utils/supabase/server'
import { NextResponse } from 'next/server'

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

const LOCKER_FIELDS =
  'id, locker_code, name, location, description, status, created_at'

const VALID_STATUSES = [
  'active',
  'inactive',
  'maintenance',
] as const

type LockerStatus = (typeof VALID_STATUSES)[number]

function isValidStatus(value: unknown): value is LockerStatus {
  return VALID_STATUSES.some((status) => status === value)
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

  const { data: profile, error: profileError } =
    await admin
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
// Record Locker Activity
// ==========================================

async function recordLockerActivity(
  admin: ReturnType<typeof getAdminClient>,
  userId: string,
  action: string,
  details: Record<string, unknown>
) {
  try {
    const { error } = await admin
      .from('activity_logs')
      .insert({
        user_id: userId,
        action,
        details,
      })

    if (error) {
      console.error(
        'Locker activity logging failed:',
        error.code
      )

      return false
    }

    return true

  } catch {
    console.error('Locker activity logging failed.')

    return false
  }
}

// ==========================================
// GET: Retrieve All Lockers
// ==========================================

export async function GET() {
  try {
    const access = await verifyAdmin()

    if (!access.authorized) {
      return access.response
    }

    const { admin } = access

    const { data: lockers, error } = await admin
      .from('lockers')
      .select(LOCKER_FIELDS)
      .order('created_at', { ascending: false })

    if (error) {
      console.error(
        'Locker lookup failed:',
        error.code
      )

      return errorResponse(
        'Failed to retrieve lockers.',
        500
      )
    }

    // Retrieve exact equipment count for each locker

    const lockersWithCounts = await Promise.all(
      (lockers || []).map(async (locker) => {
        const { count, error: countError } = await admin
          .from('items')
          .select('id', {
            count: 'exact',
            head: true,
          })
          .eq('locker_id', locker.id)

        if (countError) {
          throw new Error(
            'Failed to count locker equipment.'
          )
        }

        return {
          ...locker,
          item_count: count ?? 0,
        }
      })
    )

    return successResponse({
      lockers: lockersWithCounts,
      count: lockersWithCounts.length,
    })

  } catch {
    console.error('Retrieve lockers API failed.')

    return errorResponse(
      'Failed to retrieve locker records.',
      500
    )
  }
}

// ==========================================
// POST: Create New Locker
// ==========================================

export async function POST(request: Request) {
  try {
    const access = await verifyAdmin()

    if (!access.authorized) {
      return access.response
    }

    const { admin, user } = access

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

    const {
      name,
      location,
      description,
      status = 'active',
    } = body

    // Validate locker name

    if (
      typeof name !== 'string' ||
      !name.trim() ||
      name.trim().length > 100
    ) {
      return errorResponse(
        'Locker name is required and must not exceed 100 characters.',
        400
      )
    }

    // Validate location

    if (
      typeof location !== 'string' ||
      !location.trim() ||
      location.trim().length > 200
    ) {
      return errorResponse(
        'Location is required and must not exceed 200 characters.',
        400
      )
    }

    // Validate optional description

    if (
      description != null &&
      (
        typeof description !== 'string' ||
        description.length > 1000
      )
    ) {
      return errorResponse(
        'Invalid locker description.',
        400
      )
    }

    // Validate locker status

    if (!isValidStatus(status)) {
      return errorResponse(
        'Invalid locker status.',
        400
      )
    }

    // Generate unique locker code

    const { data: lockerCode, error: codeError } =
      await admin.rpc('generate_locker_code')

    if (codeError || !lockerCode) {
      console.error(
        'Locker code generation failed:',
        codeError?.code
      )

      return errorResponse(
        'Failed to generate locker code.',
        500
      )
    }

    // Insert locker record

    const { data: newLocker, error: insertError } =
      await admin
        .from('lockers')
        .insert({
          locker_code: lockerCode,
          name: name.trim(),
          location: location.trim(),
          description: description?.trim() || null,
          status,
        })
        .select(LOCKER_FIELDS)
        .single()

    if (insertError || !newLocker) {
      console.error(
        'Locker creation failed:',
        insertError?.code
      )

      return errorResponse(
        'Failed to create locker.',
        500
      )
    }

    // Record activity

    const activityLogged = await recordLockerActivity(
      admin,
      user.id,
      'LOCKER_CREATED',
      {
        target_id: newLocker.id,
        locker_code: newLocker.locker_code,
        locker_name: newLocker.name,
        location: newLocker.location,
        status: newLocker.status,
        description: 'New locker was registered by administrator.',
      }
    )

    return successResponse(
      {
        message: 'Locker created successfully.',
        activity_logged: activityLogged,
        locker: {
          ...newLocker,
          item_count: 0,
        },
      },
      201
    )

  } catch {
    console.error('Create locker API failed.')

    return errorResponse(
      'Internal server error.',
      500
    )
  }
}

// ==========================================
// PATCH: Update Locker Information or Status
// ==========================================

export async function PATCH(request: Request) {
  try {
    const access = await verifyAdmin()

    if (!access.authorized) {
      return access.response
    }

    const { admin, user } = access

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

    const {
      id,
      name,
      location,
      description,
      status,
    } = body

    // Validate locker UUID

    if (
      typeof id !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
    ) {
      return errorResponse(
        'Invalid locker ID.',
        400
      )
    }

    // Retrieve existing locker

    const { data: existingLocker, error: lookupError } =
      await admin
        .from('lockers')
        .select(LOCKER_FIELDS)
        .eq('id', id)
        .maybeSingle()

    if (lookupError) {
      console.error(
        'Locker lookup failed:',
        lookupError.code
      )

      return errorResponse(
        'Failed to retrieve locker.',
        500
      )
    }

    if (!existingLocker) {
      return errorResponse(
        'Locker not found.',
        404
      )
    }

    // Prepare updates

    const updates: {
      name?: string
      location?: string
      description?: string | null
      status?: LockerStatus
    } = {}

    // Update locker name

    if (name !== undefined) {
      if (
        typeof name !== 'string' ||
        !name.trim() ||
        name.trim().length > 100
      ) {
        return errorResponse(
          'Invalid locker name.',
          400
        )
      }

      if (name.trim() !== existingLocker.name) {
        updates.name = name.trim()
      }
    }

    // Update locker location

    if (location !== undefined) {
      if (
        typeof location !== 'string' ||
        !location.trim() ||
        location.trim().length > 200
      ) {
        return errorResponse(
          'Invalid locker location.',
          400
        )
      }

      if (location.trim() !== existingLocker.location) {
        updates.location = location.trim()
      }
    }

    // Update description

    if (description !== undefined) {
      if (
        description !== null &&
        (
          typeof description !== 'string' ||
          description.length > 1000
        )
      ) {
        return errorResponse(
          'Invalid locker description.',
          400
        )
      }

      const newDescription =
        description?.trim() || null

      if (newDescription !== existingLocker.description) {
        updates.description = newDescription
      }
    }

    // Update locker status

    if (status !== undefined) {
      if (!isValidStatus(status)) {
        return errorResponse(
          'Invalid locker status.',
          400
        )
      }

      if (status !== existingLocker.status) {
        updates.status = status
      }
    }

    // Check whether anything changed

    if (Object.keys(updates).length === 0) {
      return successResponse({
        message: 'No changes were made.',
        locker: existingLocker,
      })
    }

    // Update locker record

    const { data: updatedLocker, error: updateError } =
      await admin
        .from('lockers')
        .update(updates)
        .eq('id', id)
        .select(LOCKER_FIELDS)
        .single()

    if (updateError || !updatedLocker) {
      console.error(
        'Locker update failed:',
        updateError?.code
      )

      return errorResponse(
        'Failed to update locker.',
        500
      )
    }

    // Determine activity type

    const statusChanged = updates.status !== undefined

    const action = statusChanged
      ? 'LOCKER_STATUS_CHANGED'
      : 'LOCKER_UPDATED'

    const message = statusChanged
      ? 'Locker status updated successfully.'
      : 'Locker information updated successfully.'

    // Record activity

    const activityLogged = await recordLockerActivity(
      admin,
      user.id,
      action,
      {
        target_id: updatedLocker.id,
        locker_code: updatedLocker.locker_code,
        locker_name: updatedLocker.name,
        changed_fields: Object.keys(updates),
        ...(statusChanged
          ? {
              previous_status: existingLocker.status,
              new_status: updatedLocker.status,
            }
          : {}),
        description: statusChanged
          ? `Locker status changed from ${existingLocker.status} to ${updatedLocker.status}.`
          : 'Locker information was updated.',
      }
    )

    return successResponse({
      message,
      activity_logged: activityLogged,
      locker: updatedLocker,
    })

  } catch {
    console.error('Update locker API failed.')

    return errorResponse(
      'Internal server error.',
      500
    )
  }
}