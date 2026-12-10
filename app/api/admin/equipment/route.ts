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
// Constants and Validation
// ==========================================

const equipmentFields =
  'id, locker_id, item_code, name, description, category, qr_code, status, created_at'

function isValidUUID(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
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
// Record Equipment Activity
// ==========================================

async function logEquipmentActivity(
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
        'Equipment activity logging failed:',
        error.code
      )

      return false
    }

    return true

  } catch {
    console.error('Equipment activity logging failed.')

    return false
  }
}

// ==========================================
// GET: Retrieve Equipment Records
// ==========================================

export async function GET() {
  try {
    const access = await verifyAdmin()

    if (!access.authorized) {
      return access.response
    }

    const { admin } = access

    const [equipmentResult, lockerResult] =
      await Promise.all([
        admin
          .from('items')
          .select(equipmentFields)
          .order('created_at', { ascending: false }),

        admin
          .from('lockers')
          .select('id, locker_code, name, location, status')
          .order('locker_code', { ascending: true }),
      ])

    if (equipmentResult.error || lockerResult.error) {
      console.error(
        'Equipment retrieval failed:',
        equipmentResult.error?.code ||
          lockerResult.error?.code
      )

      return errorResponse(
        'Failed to retrieve equipment records.',
        500
      )
    }

    const lockers = lockerResult.data || []

    const lockerMap = new Map(
      lockers.map((locker) => [locker.id, locker])
    )

    const equipment = (equipmentResult.data || []).map(
      (item) => ({
        ...item,
        locker: lockerMap.get(item.locker_id) || null,
      })
    )

    return successResponse({
      equipment,
      lockers,
      count: equipment.length,
    })

  } catch {
    console.error('Equipment API failed.')

    return errorResponse(
      'Internal server error',
      500
    )
  }
}

// ==========================================
// POST: Register New Equipment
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
      lockerId,
      description,
      category,
    } = body

    // Validate equipment name

    if (
      typeof name !== 'string' ||
      !name.trim()
    ) {
      return errorResponse(
        'Equipment name is required.',
        400
      )
    }

    // Validate assigned locker

    if (!isValidUUID(lockerId)) {
      return errorResponse(
        'Please select a valid locker.',
        400
      )
    }

    // Validate optional fields

    if (
      description != null &&
      typeof description !== 'string'
    ) {
      return errorResponse(
        'Invalid equipment description.',
        400
      )
    }

    if (
      category != null &&
      typeof category !== 'string'
    ) {
      return errorResponse(
        'Invalid equipment category.',
        400
      )
    }

    // Verify locker exists

    const { data: locker, error: lockerError } =
      await admin
        .from('lockers')
        .select('id, locker_code, name, status')
        .eq('id', lockerId)
        .maybeSingle()

    if (lockerError) {
      console.error(
        'Locker lookup failed:',
        lockerError.code
      )

      return errorResponse(
        'Failed to retrieve locker.',
        500
      )
    }

    if (!locker) {
      return errorResponse(
        'Selected locker does not exist.',
        404
      )
    }

    if (locker.status !== 'active') {
      return errorResponse(
        'Equipment can only be assigned to an active locker.',
        400
      )
    }

    // Generate unique equipment code

    const { data: itemCode, error: codeError } =
      await admin.rpc('generate_equipment_code')

    if (codeError || !itemCode) {
      console.error(
        'Equipment code generation failed:',
        codeError?.code
      )

      return errorResponse(
        'Failed to generate equipment code.',
        500
      )
    }

    // Register equipment
    // QR code and status use database defaults

    const { data: newEquipment, error: insertError } =
      await admin
        .from('items')
        .insert({
          item_code: itemCode,
          locker_id: lockerId,
          name: name.trim(),
          description: description?.trim() || null,
          category: category?.trim() || null,
        })
        .select(equipmentFields)
        .single()

    if (insertError || !newEquipment) {
      console.error(
        'Equipment registration failed:',
        insertError?.code
      )

      return errorResponse(
        'Failed to register equipment.',
        500
      )
    }

    // Record activity

    const activityLogged = await logEquipmentActivity(
      admin,
      user.id,
      'EQUIPMENT_CREATED',
      {
        target_id: newEquipment.id,
        item_code: newEquipment.item_code,
        name: newEquipment.name,
        locker_code: locker.locker_code,
        category: newEquipment.category,
        status: newEquipment.status,
        description:
          'New equipment was registered by administrator.',
      }
    )

    return successResponse(
      {
        message: 'Equipment registered successfully.',
        equipment: newEquipment,
        activityLogged,
      },
      201
    )

  } catch {
    console.error('Create equipment API failed.')

    return errorResponse(
      'Internal server error',
      500
    )
  }
}

// ==========================================
// PATCH: Update Equipment Information
// and Equipment Status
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
      lockerId,
      description,
      category,
      status,
    } = body

    // Validate equipment UUID

    if (!isValidUUID(id)) {
      return errorResponse(
        'Invalid equipment record.',
        400
      )
    }

    // Retrieve existing equipment

    const { data: existing, error: lookupError } =
      await admin
        .from('items')
        .select(equipmentFields)
        .eq('id', id)
        .maybeSingle()

    if (lookupError) {
      console.error(
        'Equipment lookup failed:',
        lookupError.code
      )

      return errorResponse(
        'Failed to retrieve equipment.',
        500
      )
    }

    if (!existing) {
      return errorResponse(
        'Equipment not found.',
        404
      )
    }

    // Prepare update data

    const updates: {
      name?: string
      locker_id?: string
      description?: string | null
      category?: string | null
      status?: string
    } = {}

    // Update equipment name

    if (name !== undefined) {
      if (
        typeof name !== 'string' ||
        !name.trim()
      ) {
        return errorResponse(
          'Equipment name is required.',
          400
        )
      }

      if (name.trim() !== existing.name) {
        updates.name = name.trim()
      }
    }

    // Update description

    if (description !== undefined) {
      if (
        description !== null &&
        typeof description !== 'string'
      ) {
        return errorResponse(
          'Invalid description.',
          400
        )
      }

      const value = description?.trim() || null

      if (value !== existing.description) {
        updates.description = value
      }
    }

    // Update category

    if (category !== undefined) {
      if (
        category !== null &&
        typeof category !== 'string'
      ) {
        return errorResponse(
          'Invalid equipment category.',
          400
        )
      }

      const value = category?.trim() || null

      if (value !== existing.category) {
        updates.category = value
      }
    }

    // Update assigned locker

    if (lockerId !== undefined) {
      if (!isValidUUID(lockerId)) {
        return errorResponse(
          'Invalid locker selection.',
          400
        )
      }

      if (lockerId !== existing.locker_id) {

        // Prevent moving borrowed equipment

        if (existing.status === 'borrowed') {
          return errorResponse(
            'Borrowed equipment cannot be moved to another locker.',
            409
          )
        }

        const { data: locker, error: lockerError } =
          await admin
            .from('lockers')
            .select('id, status')
            .eq('id', lockerId)
            .maybeSingle()

        if (lockerError) {
          return errorResponse(
            'Failed to retrieve locker.',
            500
          )
        }

        if (!locker || locker.status !== 'active') {
          return errorResponse(
            'Please select an active locker.',
            400
          )
        }

        updates.locker_id = lockerId
      }
    }

    // Update equipment status

    if (status !== undefined) {

      // Borrowed status is controlled by transactions

      if (
        status !== 'available' &&
        status !== 'maintenance'
      ) {
        return errorResponse(
          'Equipment status must be available or maintenance.',
          400
        )
      }

      // Prevent changing borrowed equipment status

      if (existing.status === 'borrowed') {
        return errorResponse(
          'Equipment must be returned before its status can be changed.',
          409
        )
      }

      if (status !== existing.status) {
        updates.status = status
      }
    }

    // Check whether any changes were made

    const changedFields = Object.keys(updates)

    if (changedFields.length === 0) {
      return errorResponse(
        'No changes provided.',
        400
      )
    }

    // Update equipment
    // Check previous status and locker to reduce
    // conflicts with concurrent operations

    const { data: updatedEquipment, error: updateError } =
      await admin
        .from('items')
        .update(updates)
        .eq('id', id)
        .eq('status', existing.status)
        .eq('locker_id', existing.locker_id)
        .select(equipmentFields)
        .maybeSingle()

    if (updateError) {
      console.error(
        'Equipment update failed:',
        updateError.code
      )

      return errorResponse(
        'Failed to update equipment.',
        500
      )
    }

    if (!updatedEquipment) {
      return errorResponse(
        'Equipment has changed. Refresh and try again.',
        409
      )
    }

    // Prepare activity information

    const statusChanged =
      updates.status !== undefined

    const action = statusChanged
      ? 'EQUIPMENT_STATUS_CHANGED'
      : 'EQUIPMENT_UPDATED'

    const activityDescription = statusChanged
      ? `Equipment status changed from ${existing.status} to ${updatedEquipment.status}.`
      : 'Equipment information was updated.'

    // Record activity

    const activityLogged = await logEquipmentActivity(
      admin,
      user.id,
      action,
      {
        target_id: updatedEquipment.id,
        item_code: updatedEquipment.item_code,
        name: updatedEquipment.name,
        changed_fields: changedFields,
        previous_status: existing.status,
        new_status: updatedEquipment.status,
        previous_locker_id: existing.locker_id,
        new_locker_id: updatedEquipment.locker_id,
        description: activityDescription,
      }
    )

    return successResponse({
      message: statusChanged
        ? 'Equipment status updated successfully.'
        : 'Equipment information updated successfully.',
      equipment: updatedEquipment,
      activityLogged,
    })

  } catch {
    console.error('Update equipment API failed.')

    return errorResponse(
      'Internal server error',
      500
    )
  }
}