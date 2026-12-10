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

const TRANSACTION_LIMIT = 100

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
      .maybeSingle()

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
// Malaysia Date Formatting
// ==========================================

function getDateKey(date: Date) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

// ==========================================
// GET: Retrieve Transaction Records
// ==========================================

export async function GET() {
  try {
    const access = await verifyAdmin()

    if (!access.authorized) {
      return access.response
    }

    const { admin } = access

    // ==========================================
    // Retrieve Transactions and Related Records
    // ==========================================

    const { data, error, count } = await admin
      .from('transactions')
      .select(
        `
          id,
          user_id,
          item_id,
          borrowed_at,
          returned_at,
          borrow_notes,
          return_notes,

          borrower:profiles!transactions_user_id_fkey (
            id,
            staff_id,
            full_name
          ),

          equipment:items!transactions_item_id_fkey (
            id,
            item_code,
            name,
            category,
            status,

            locker:lockers!items_locker_id_fkey (
              id,
              locker_code,
              name,
              location
            )
          )
        `,
        { count: 'exact' }
      )
      .order('borrowed_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(TRANSACTION_LIMIT)

    if (error) {
      console.error(
        'Transaction retrieval failed:',
        error.code
      )

      return errorResponse(
        'Failed to retrieve transaction records.',
        500
      )
    }

    // ==========================================
    // Prepare Transaction Records
    // ==========================================

    const now = new Date()

    const transactions = (data || []).map(
      (transaction) => {
        const borrowedAt = new Date(
          transaction.borrowed_at
        )

        const returnedAt = transaction.returned_at
          ? new Date(transaction.returned_at)
          : null

        const endTime = returnedAt || now

        const durationSeconds = Math.max(
          0,
          Math.floor(
            (endTime.getTime() -
              borrowedAt.getTime()) /
              1000
          )
        )

        return {
          ...transaction,

          status: transaction.returned_at
            ? 'returned'
            : 'borrowed',

          duration_seconds: durationSeconds,
        }
      }
    )

    // ==========================================
    // Transaction Statistics
    // ==========================================

    const todayKey = getDateKey(now)

    const borrowedTransactions = transactions.filter(
      (transaction) =>
        transaction.status === 'borrowed'
    ).length

    const returnedTransactions = transactions.filter(
      (transaction) =>
        transaction.status === 'returned'
    ).length

    const todayTransactions = transactions.filter(
      (transaction) =>
        getDateKey(
          new Date(transaction.borrowed_at)
        ) === todayKey
    ).length

    // ==========================================
    // Return Standardized API Response
    // ==========================================

    return successResponse({
      transactions,

      statistics: {
        total: transactions.length,
        borrowed: borrowedTransactions,
        returned: returnedTransactions,
        today: todayTransactions,
      },

      count: transactions.length,
      totalCount: count ?? transactions.length,
      limit: TRANSACTION_LIMIT,
      timezone: TIMEZONE,
    })

  } catch {
    console.error('Transaction API failed.')

    return errorResponse(
      'Internal server error',
      500
    )
  }
}