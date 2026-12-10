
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
// Handle Return Database Errors
// ==========================================

function handleReturnError(error: {
  code: string
  message: string
}) {
  // Concurrent transaction conflict

  if (
    error.code === '40001' ||
    error.code === '40P01'
  ) {
    return errorResponse(
      'Another request is updating the transaction. Please scan again and retry.',
      409,
      'TRANSACTION_CONFLICT'
    )
  }

  // Known database exceptions

  if (error.code === 'P0001') {
    const message = error.message

    // Staff authorization

    if (
      message === 'Staff account not found.' ||
      message === 'Staff account is not authorized.'
    ) {
      return errorResponse(
        'Your staff account is no longer authorized to return equipment.',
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

    // Equipment is not borrowed

    if (
      message === 'Equipment is not currently borrowed.'
    ) {
      return errorResponse(
        'This equipment is not currently borrowed or has already been returned.',
        409,
        'EQUIPMENT_NOT_BORROWED'
      )
    }

    // Missing active transaction

    if (
      message === 'No active borrowing transaction found.'
    ) {
      return errorResponse(
        'No active borrowing transaction was found. Please contact an administrator.',
        409,
        'ACTIVE_TRANSACTION_NOT_FOUND'
      )
    }

    // Original borrower verification

    if (
      message ===
      'Only the original borrower can return this equipment.'
    ) {
      return errorResponse(
        'Only the staff member who borrowed this equipment can return it.',
        403,
        'NOT_ORIGINAL_BORROWER'
      )
    }
  }

  // Unexpected database errors

  console.error(
    'Unexpected return database error:',
    error.code
  )

  return errorResponse(
    'Unable to return equipment. Please check your borrowed items before retrying.',
    500,
    'RETURN_FAILED'
  )
}

// ==========================================
// POST — Return Equipment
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
    // Validate Return Notes
    // ==========================================

    if (
      input.notes !== undefined &&
      input.notes !== null &&
      typeof input.notes !== 'string'
    ) {
      return errorResponse(
        'Return notes must be text.',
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
        'Return notes cannot exceed 500 characters.',
        400,
        'NOTES_TOO_LONG'
      )
    }

    // ==========================================
    // Execute Atomic Return Function
    // ==========================================

    // Maintenance mode and borrowing limits
    // must not prevent existing equipment returns.

    const { data, error } = await admin.rpc(
      'return_equipment',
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
      return handleReturnError(error)
    }

    // ==========================================
    // Verify Transaction Result
    // ==========================================

    if (!data || data.success !== true) {
      return errorResponse(
        'Returning could not be confirmed. Check your borrowed items before retrying.',
        500,
        'INVALID_TRANSACTION_RESULT'
      )
    }

    // ==========================================
    // Successful Return
    // ==========================================

    return NextResponse.json(
      {
        success: true,
        message: 'Equipment returned successfully.',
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
      'Return equipment API error:',
      error
    )

    return errorResponse(
      'An unexpected error occurred. Check your borrowed items before retrying.',
      500,
      'INTERNAL_SERVER_ERROR'
    )
  }
}
