
import { NextResponse } from 'next/server'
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
  status: number,
  code: string
) {
  return NextResponse.json(
    {
      success: false,
      error,
      code,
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
        401,
        'UNAUTHORIZED'
      ),
    }
  }

  const admin = getAdminClient()

  const { data: profile, error: profileError } =
    await admin
      .from('profiles')
      .select('id, staff_id, full_name, role, is_active')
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
        'Access denied. Active staff account required.',
        403,
        'FORBIDDEN'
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
// Retrieve Borrowing Policies
// ==========================================

async function loadBorrowingPolicies(
  admin: ReturnType<typeof getAdminClient>,
  userId: string
) {
  const [settingsResult, countResult] =
    await Promise.all([
      admin
        .from('system_settings')
        .select('setting_key, setting_value')
        .in('setting_key', [
          'maintenance_mode',
          'max_active_borrowings',
          'default_borrowing_hours',
        ]),

      admin
        .from('transactions')
        .select('id', {
          count: 'exact',
          head: true,
        })
        .eq('user_id', userId)
        .is('returned_at', null),
    ])

  if (
    settingsResult.error ||
    !settingsResult.data
  ) {
    throw new Error(
      'Unable to retrieve borrowing policies.'
    )
  }

  if (
    countResult.error ||
    countResult.count === null
  ) {
    throw new Error(
      'Unable to retrieve active borrowing count.'
    )
  }

  const settings = new Map<string, string>(
    settingsResult.data.map((row) => [
      row.setting_key,
      row.setting_value,
    ])
  )

  const maintenanceValue =
    settings.get('maintenance_mode')

  const maxValue =
    settings.get('max_active_borrowings')

  const hoursValue =
    settings.get('default_borrowing_hours')

  const maxActiveBorrowings = Number(maxValue)

  const defaultBorrowingHours = Number(hoursValue)

  // Validate system configuration

  if (
    (maintenanceValue !== 'true' &&
      maintenanceValue !== 'false') ||
    !Number.isInteger(maxActiveBorrowings) ||
    maxActiveBorrowings < 1 ||
    maxActiveBorrowings > 100 ||
    !Number.isInteger(defaultBorrowingHours) ||
    defaultBorrowingHours < 1 ||
    defaultBorrowingHours > 720
  ) {
    throw new Error(
      'System borrowing configuration is invalid.'
    )
  }

  const activeBorrowings = countResult.count

  const remainingSlots = Math.max(
    0,
    maxActiveBorrowings - activeBorrowings
  )

  return {
    maintenance_mode: maintenanceValue === 'true',

    max_active_borrowings: maxActiveBorrowings,

    default_borrowing_hours: defaultBorrowingHours,

    active_borrowings: activeBorrowings,

    remaining_slots: remainingSlots,

    limit_reached:
      activeBorrowings >= maxActiveBorrowings,
  }
}

// ==========================================
// POST — Scan Equipment QR Code
// ==========================================

export async function POST(request: Request) {
  try {
    const auth = await verifyStaff()

    if (!auth.authorized) {
      return auth.response
    }

    const { admin, user } = auth

    // ==========================================
    // Validate Request Body
    // ==========================================

    const body: unknown = await request
      .json()
      .catch(() => null)

    if (
      !body ||
      typeof body !== 'object' ||
      Array.isArray(body)
    ) {
      return errorResponse(
        'Invalid request body.',
        400,
        'INVALID_REQUEST'
      )
    }

    const input = body as Record<string, unknown>

    if (
      Object.keys(input).some(
        (key) => key !== 'qrCode'
      )
    ) {
      return errorResponse(
        'One or more request fields are not allowed.',
        400,
        'INVALID_REQUEST_FIELDS'
      )
    }

    // ==========================================
    // Validate QR Code
    // ==========================================

    if (
      typeof input.qrCode !== 'string' ||
      !input.qrCode.trim()
    ) {
      return errorResponse(
        'QR code is required.',
        400,
        'QR_CODE_REQUIRED'
      )
    }

    const qrCode = input.qrCode
      .trim()
      .toLowerCase()

    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

    if (!uuidPattern.test(qrCode)) {
      return errorResponse(
        'Invalid OfficeLocker QR code.',
        400,
        'INVALID_QR_CODE'
      )
    }

    // ==========================================
    // Find Equipment
    // ==========================================

    const { data: equipment, error: equipmentError } =
      await admin
        .from('items')
        .select(`
          id,
          item_code,
          name,
          description,
          category,
          status,
          locker_id
        `)
        .eq('qr_code', qrCode)
        .maybeSingle()

    if (equipmentError) {
      console.error(
        'Equipment lookup error:',
        equipmentError.code
      )

      return errorResponse(
        'Unable to retrieve equipment information.',
        500,
        'EQUIPMENT_LOOKUP_FAILED'
      )
    }

    if (!equipment) {
      return errorResponse(
        'Equipment not found. Please check the QR code.',
        404,
        'EQUIPMENT_NOT_FOUND'
      )
    }

    // ==========================================
    // Retrieve Locker and Active Transaction
    // ==========================================

    const [lockerResult, transactionResult] =
      await Promise.all([
        admin
          .from('lockers')
          .select(`
            id,
            locker_code,
            name,
            location,
            status
          `)
          .eq('id', equipment.locker_id)
          .maybeSingle(),

        admin
          .from('transactions')
          .select(`
            id,
            user_id,
            borrowed_at,
            due_at
          `)
          .eq('item_id', equipment.id)
          .is('returned_at', null)
          .maybeSingle(),
      ])

    const locker = lockerResult.data

    if (lockerResult.error || !locker) {
      return errorResponse(
        'Unable to retrieve assigned locker.',
        500,
        'LOCKER_LOOKUP_FAILED'
      )
    }

    if (transactionResult.error) {
      return errorResponse(
        'Unable to verify equipment availability.',
        500,
        'TRANSACTION_LOOKUP_FAILED'
      )
    }

    const activeTransaction =
      transactionResult.data

    // ==========================================
    // Determine Available Action
    // ==========================================

    let action:
      | 'borrow'
      | 'return'
      | 'blocked' = 'blocked'

    let message = ''

    let blockedReason: string | null = null

    let borrowingPolicy:
      | Awaited<
          ReturnType<typeof loadBorrowingPolicies>
        >
      | null = null

    const isBorrowedByCurrentUser =
      activeTransaction?.user_id === user.id

    // Detect inconsistent equipment records

    if (
      (equipment.status === 'borrowed' &&
        !activeTransaction) ||
      (equipment.status !== 'borrowed' &&
        activeTransaction)
    ) {
      message =
        'Equipment records are inconsistent. Please contact an administrator.'

      blockedReason = 'INCONSISTENT_RECORDS'
    }

    // ==========================================
    // Equipment Is Currently Borrowed
    // ==========================================

    else if (equipment.status === 'borrowed') {
      if (isBorrowedByCurrentUser) {
        action = 'return'

        message =
          'You have borrowed this equipment and can return it.'
      } else {
        message =
          'This equipment is currently borrowed by another staff member.'

        blockedReason =
          'BORROWED_BY_ANOTHER_STAFF'
      }
    }

    // ==========================================
    // Equipment Maintenance
    // ==========================================

    else if (equipment.status === 'maintenance') {
      message =
        'This equipment is currently under maintenance.'

      blockedReason = 'EQUIPMENT_MAINTENANCE'
    }

    // ==========================================
    // Locker Availability
    // ==========================================

    else if (locker.status !== 'active') {
      message =
        'The assigned locker is currently unavailable.'

      blockedReason = 'LOCKER_UNAVAILABLE'
    }

    // ==========================================
    // Available Equipment — Check Policies
    // ==========================================

    else if (equipment.status === 'available') {
      try {
        borrowingPolicy =
          await loadBorrowingPolicies(
            admin,
            user.id
          )
      } catch (error) {
        console.error(
          'Borrowing policy lookup failed:',
          error
        )

        return errorResponse(
          'Unable to verify borrowing policies. Please try again or contact an administrator.',
          500,
          'BORROWING_POLICY_UNAVAILABLE'
        )
      }

      // Check system maintenance mode

      if (borrowingPolicy.maintenance_mode) {
        message =
          'Equipment borrowing is temporarily unavailable due to system maintenance. Existing equipment can still be returned.'

        blockedReason = 'MAINTENANCE_MODE'
      }

      // Check maximum active borrowing limit

      else if (borrowingPolicy.limit_reached) {
        const limit =
          borrowingPolicy.max_active_borrowings

        message =
          `You have reached your maximum of ${limit} active ${limit === 1 ? 'borrowing' : 'borrowings'}. Please return equipment before borrowing again.`

        blockedReason = 'BORROWING_LIMIT_REACHED'
      }

      // All borrowing checks passed

      else {
        action = 'borrow'

        message =
          'This equipment is available for borrowing.'
      }
    }

    // Unknown equipment status

    else {
      message =
        'This equipment is currently unavailable.'

      blockedReason = 'EQUIPMENT_UNAVAILABLE'
    }

    // ==========================================
    // Calculate Estimated Return Deadline
    // ==========================================

    const serverTime = new Date()

    const estimatedDueAt =
      action === 'borrow' && borrowingPolicy
        ? new Date(
            serverTime.getTime() +
              borrowingPolicy.default_borrowing_hours *
                60 *
                60 *
                1000
          ).toISOString()
        : null

    // ==========================================
    // Return Scan Result
    // ==========================================

    return NextResponse.json(
      {
        success: true,

        equipment: {
          id: equipment.id,
          item_code: equipment.item_code,
          name: equipment.name,
          description: equipment.description,
          category: equipment.category,
          status: equipment.status,
          locker,
        },

        action,

        message,

        blockedReason,

        canBorrow: action === 'borrow',

        canReturn: action === 'return',

        isBorrowedByCurrentUser,

        activeTransaction:
          isBorrowedByCurrentUser &&
          activeTransaction
            ? {
                id: activeTransaction.id,
                borrowed_at:
                  activeTransaction.borrowed_at,
                due_at: activeTransaction.due_at,
              }
            : null,

        borrowingPolicy,

        estimated_due_at: estimatedDueAt,

        server_time: serverTime.toISOString(),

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
    console.error(
      'QR scan API error:',
      error
    )

    return errorResponse(
      'An unexpected error occurred.',
      500,
      'INTERNAL_SERVER_ERROR'
    )
  }
}
