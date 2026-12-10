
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
// Handle Borrowing Database Errors
// ==========================================

function handleBorrowError(error: {
  code: string
  message: string
}) {
  // Duplicate active borrowing

  if (error.code === '23505') {
    return errorResponse(
      'This equipment may already have been borrowed. Please scan again.',
      409,
      'EQUIPMENT_ALREADY_BORROWED'
    )
  }

  // Concurrent transaction conflict

  if (
    error.code === '40001' ||
    error.code === '40P01'
  ) {
    return errorResponse(
      'Another request is updating the borrowing records. Please scan again and retry.',
      409,
      'TRANSACTION_CONFLICT'
    )
  }

  // Known borrowing policy exceptions

  if (error.code === 'P0001') {
    const message = error.message

    // Maintenance mode

    if (
      message ===
      'Equipment borrowing is temporarily unavailable due to system maintenance.'
    ) {
      return errorResponse(
        'Equipment borrowing is temporarily unavailable due to system maintenance.',
        503,
        'MAINTENANCE_MODE'
      )
    }

    // Maximum active borrowing limit

    const limitMatch = message.match(
      /^Maximum active borrowing limit reached \((\d+) items\)\. Please return equipment before borrowing again\.$/
    )

    if (limitMatch) {
      const limit = Number(limitMatch[1])

      if (
        Number.isInteger(limit) &&
        limit >= 1 &&
        limit <= 100
      ) {
        return errorResponse(
          `You have reached your maximum of ${limit} active ${limit === 1 ? 'borrowing' : 'borrowings'}. Please return equipment before borrowing again.`,
          409,
          'BORROWING_LIMIT_REACHED'
        )
      }
    }

    // Staff account authorization

    if (
      message === 'Staff account not found.' ||
      message === 'Staff account is not authorized.'
    ) {
      return errorResponse(
        'Your staff account is no longer authorized to borrow equipment.',
        403,
        'STAFF_NOT_AUTHORIZED'
      )
    }

    // Equipment not found

    if (
      message === 'Invalid equipment QR code.'
    ) {
      return errorResponse(
        'Equipment not found. Please check the QR code.',
        404,
        'EQUIPMENT_NOT_FOUND'
      )
    }

    // Equipment unavailable

    if (
      message === 'Equipment is not available.'
    ) {
      return errorResponse(
        'This equipment is currently unavailable for borrowing.',
        409,
        'EQUIPMENT_UNAVAILABLE'
      )
    }

    // Equipment already borrowed

    if (
      message === 'Equipment is already borrowed.'
    ) {
      return errorResponse(
        'This equipment has already been borrowed. Please scan again.',
        409,
        'EQUIPMENT_ALREADY_BORROWED'
      )
    }

    // Locker unavailable

    if (
      message === 'Assigned locker is not active.'
    ) {
      return errorResponse(
        'The assigned locker is currently unavailable.',
        409,
        'LOCKER_UNAVAILABLE'
      )
    }

    // Invalid locker configuration

    if (
      message === 'Assigned locker not found.'
    ) {
      return errorResponse(
        'The assigned locker could not be verified. Please contact an administrator.',
        500,
        'LOCKER_CONFIGURATION_ERROR'
      )
    }

    // Invalid system settings

    if (
      message ===
      'System borrowing configuration is invalid.'
    ) {
      return errorResponse(
        'Borrowing is currently unavailable due to a system configuration issue. Please contact an administrator.',
        500,
        'SYSTEM_CONFIGURATION_ERROR'
      )
    }
  }

  // Unexpected database errors

  console.error(
    'Unexpected borrowing database error:',
    error.code
  )

  return errorResponse(
    'Unable to borrow equipment. Please try again.',
    500,
    'BORROWING_FAILED'
  )
}

// ==========================================
// POST — Borrow Equipment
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

    // Reject unsupported request fields

    const allowedFields = ['qrCode', 'notes']

    if (
      Object.keys(input).some(
        (key) => !allowedFields.includes(key)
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
    // Validate Borrowing Notes
    // ==========================================

    if (
      input.notes !== undefined &&
      input.notes !== null &&
      typeof input.notes !== 'string'
    ) {
      return errorResponse(
        'Borrowing notes must be text.',
        400,
        'INVALID_NOTES'
      )
    }

    const notes =
      typeof input.notes === 'string'
        ? input.notes.trim()
        : ''

    if (notes.length > 500) {
      return errorResponse(
        'Borrowing notes cannot exceed 500 characters.',
        400,
        'NOTES_TOO_LONG'
      )
    }

    // ==========================================
    // Execute Atomic Borrowing Function
    // ==========================================

    const { data, error } = await admin.rpc(
      'borrow_equipment',
      {
        p_user_id: user.id,
        p_qr_code: qrCode,
        p_notes: notes || null,
      }
    )

    // ==========================================
    // Handle Database Errors
    // ==========================================

    if (error) {
      return handleBorrowError(error)
    }

    // ==========================================
    // Verify Transaction Result
    // ==========================================

    if (!data || data.success !== true) {
      return errorResponse(
        'Borrowing could not be confirmed. Check your borrowed items before retrying.',
        500,
        'INVALID_TRANSACTION_RESULT'
      )
    }

    // ==========================================
    // Successful Borrowing
    // ==========================================

    return NextResponse.json(
      {
        success: true,
        message: 'Equipment borrowed successfully.',
        transaction: data,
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
      'Borrow equipment API error:',
      error
    )

    return errorResponse(
      'An unexpected error occurred. Check your borrowed items before retrying.',
      500,
      'INTERNAL_SERVER_ERROR'
    )
  }
}
