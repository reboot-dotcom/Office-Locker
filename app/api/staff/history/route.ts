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

const MAX_PAGE_LIMIT = 100

const DUE_SOON_THRESHOLD = 3600

const RETURN_STATISTICS_BATCH_SIZE = 500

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
// Deadline Status Type
// ==========================================

type DeadlineStatus =
  | 'on_time'
  | 'due_soon'
  | 'overdue'
  | 'returned_on_time'
  | 'returned_late'
  | 'tracking_disabled'
  | 'no_deadline'

// ==========================================
// GET: Retrieve Staff Transaction History
// ==========================================

export async function GET(request: NextRequest) {
  try {
    const verification = await verifyStaff()

    if (!verification.authorized) {
      return verification.response
    }

    const { admin, user, profile } = verification

    // ==========================================
    // Pagination Parameters
    // ==========================================

    const searchParams = request.nextUrl.searchParams

    const page = Number(
      searchParams.get('page') ?? '1'
    )

    const limit = Number(
      searchParams.get('limit') ??
        String(MAX_PAGE_LIMIT)
    )

    if (
      !Number.isSafeInteger(page) ||
      page < 1 ||
      !Number.isSafeInteger(limit) ||
      limit < 1 ||
      limit > MAX_PAGE_LIMIT ||
      !Number.isSafeInteger(page * limit)
    ) {
      return errorResponse(
        'Invalid pagination parameters.',
        400
      )
    }

    const from = (page - 1) * limit
    const to = from + limit - 1

    // ==========================================
    // Retrieve Overdue Tracking Setting
    // ==========================================

    const {
      data: trackingSetting,
      error: settingsError,
    } = await admin
      .from('system_settings')
      .select('setting_value')
      .eq('setting_key', 'overdue_tracking_enabled')
      .single()

    if (
      settingsError ||
      !trackingSetting ||
      !['true', 'false'].includes(
        trackingSetting.setting_value
      )
    ) {
      console.error(
        'Unable to retrieve overdue tracking setting:',
        settingsError?.code ?? 'INVALID_SETTING'
      )

      return errorResponse(
        'Unable to retrieve system settings.',
        500
      )
    }

    const overdueTrackingEnabled =
      trackingSetting.setting_value === 'true'

    // ==========================================
    // Current Server Time
    // ==========================================

    const currentTime = Date.now()

    const currentTimeISO =
      new Date(currentTime).toISOString()

    // ==========================================
    // Retrieve Personal Transaction Records
    // ==========================================

    const [
      transactionsResult,
      totalResult,
      borrowedResult,
      returnedResult,
      overdueResult,
    ] = await Promise.all([

      // Transaction History
      admin
        .from('transactions')
        .select(`
          id,
          user_id,
          item_id,
          borrowed_at,
          due_at,
          returned_at,
          borrow_notes,
          return_notes,
          equipment:items!transactions_item_id_fkey (
            id,
            item_code,
            name,
            description,
            category,
            status,
            locker:lockers!items_locker_id_fkey (
              id,
              locker_code,
              name,
              location,
              status
            )
          )
        `)
        .eq('user_id', user.id)
        .order('borrowed_at', { ascending: false })
        .order('id', { ascending: false })
        .range(from, to),

      // Total Transactions
      admin
        .from('transactions')
        .select('id', {
          count: 'exact',
          head: true,
        })
        .eq('user_id', user.id),

      // Active Borrowings
      admin
        .from('transactions')
        .select('id', {
          count: 'exact',
          head: true,
        })
        .eq('user_id', user.id)
        .is('returned_at', null),

      // Returned Equipment
      admin
        .from('transactions')
        .select('id', {
          count: 'exact',
          head: true,
        })
        .eq('user_id', user.id)
        .not('returned_at', 'is', null),

      // Active Overdue Borrowings
      overdueTrackingEnabled
        ? admin
            .from('transactions')
            .select('id', {
              count: 'exact',
              head: true,
            })
            .eq('user_id', user.id)
            .is('returned_at', null)
            .lt('due_at', currentTimeISO)
        : Promise.resolve({
            count: 0,
            error: null,
          }),

    ])

    // ==========================================
    // Handle Database Errors
    // ==========================================

    if (
      transactionsResult.error ||
      totalResult.error ||
      borrowedResult.error ||
      returnedResult.error ||
      overdueResult.error
    ) {
      console.error(
        'Staff transaction history retrieval failed:',
        {
          transactions:
            transactionsResult.error?.code ?? null,

          total:
            totalResult.error?.code ?? null,

          borrowed:
            borrowedResult.error?.code ?? null,

          returned:
            returnedResult.error?.code ?? null,

          overdue:
            overdueResult.error?.code ?? null,
        }
      )

      return errorResponse(
        'Unable to retrieve transaction history.',
        500
      )
    }

    // ==========================================
    // Calculate Historical Return Statistics
    // ==========================================
    // Historical statistics are always calculated,
    // regardless of the overdue tracking setting.

    let lateReturns = 0
    let onTimeReturns = 0
    let returnsWithoutDeadline = 0

    let offset = 0

    while (true) {
      const {
        data: completedTransactions,
        error: completedError,
      } = await admin
        .from('transactions')
        .select('id, due_at, returned_at')
        .eq('user_id', user.id)
        .not('returned_at', 'is', null)
        .order('id', { ascending: true })
        .range(
          offset,
          offset + RETURN_STATISTICS_BATCH_SIZE - 1
        )

      if (completedError) {
        console.error(
          'Return statistics retrieval failed:',
          completedError.code
        )

        return errorResponse(
          'Unable to retrieve return statistics.',
          500
        )
      }

      const records = completedTransactions ?? []

      for (const record of records) {
        if (!record.due_at) {
          returnsWithoutDeadline++
          continue
        }

        const returnedTime =
          new Date(record.returned_at).getTime()

        const dueTime =
          new Date(record.due_at).getTime()

        if (returnedTime > dueTime) {
          lateReturns++
        } else {
          onTimeReturns++
        }
      }

      if (records.length === 0) {
        break
      }

      offset += records.length
    }

    // ==========================================
    // Format Transaction Records
    // ==========================================

    const transactions = (
      transactionsResult.data ?? []
    ).map((transaction) => {

      const borrowedTime = new Date(
        transaction.borrowed_at
      ).getTime()

      const returnedTime = transaction.returned_at
        ? new Date(transaction.returned_at).getTime()
        : null

      const dueTime = transaction.due_at
        ? new Date(transaction.due_at).getTime()
        : null

      const isReturned = returnedTime !== null

      const endTime = returnedTime ?? currentTime

      // ==========================================
      // Borrowing Duration
      // ==========================================

      const durationSeconds = Math.max(
        0,
        Math.floor(
          (endTime - borrowedTime) / 1000
        )
      )

      // ==========================================
      // Allowed Borrowing Duration
      // ==========================================

      const allowedDurationSeconds =
        dueTime !== null
          ? Math.max(
              0,
              Math.floor(
                (dueTime - borrowedTime) / 1000
              )
            )
          : 0

      // ==========================================
      // Remaining Borrowing Time
      // ==========================================

      const remainingSeconds =
        overdueTrackingEnabled &&
        !isReturned &&
        dueTime !== null
          ? Math.max(
              0,
              Math.floor(
                (dueTime - currentTime) / 1000
              )
            )
          : 0

      // ==========================================
      // Overdue Duration
      // ==========================================
      // Preserve late duration for completed
      // transactions even when tracking is disabled.

      const overdueSeconds =
        dueTime !== null &&
        (isReturned || overdueTrackingEnabled)
          ? Math.max(
              0,
              Math.floor(
                (endTime - dueTime) / 1000
              )
            )
          : 0

      // ==========================================
      // Active Overdue Status
      // ==========================================

      const isOverdue =
        overdueTrackingEnabled &&
        !isReturned &&
        dueTime !== null &&
        currentTime > dueTime

      // ==========================================
      // Historical Late Return Status
      // ==========================================
      // Independent of overdue tracking setting.

      const isReturnedLate =
        returnedTime !== null &&
        dueTime !== null &&
        returnedTime > dueTime

      // ==========================================
      // Due Soon Status
      // ==========================================

      const isDueSoon =
        overdueTrackingEnabled &&
        !isReturned &&
        !isOverdue &&
        dueTime !== null &&
        dueTime - currentTime <=
          DUE_SOON_THRESHOLD * 1000

      // ==========================================
      // Borrowing Progress
      // ==========================================

      const progressPercentage =
        allowedDurationSeconds > 0
          ? Math.min(
              100,
              Math.floor(
                (
                  durationSeconds /
                  allowedDurationSeconds
                ) * 100
              )
            )
          : 0

      // ==========================================
      // Determine Deadline Status
      // ==========================================
      // Completed transactions are classified first.
      // Tracking settings only affect active records.

      let deadlineStatus: DeadlineStatus

      if (isReturned) {

        if (dueTime === null) {
          deadlineStatus = 'no_deadline'

        } else if (isReturnedLate) {
          deadlineStatus = 'returned_late'

        } else {
          deadlineStatus = 'returned_on_time'
        }

      } else if (!overdueTrackingEnabled) {

        deadlineStatus = 'tracking_disabled'

      } else if (dueTime === null) {

        deadlineStatus = 'no_deadline'

      } else if (isOverdue) {

        deadlineStatus = 'overdue'

      } else if (isDueSoon) {

        deadlineStatus = 'due_soon'

      } else {

        deadlineStatus = 'on_time'
      }

      // ==========================================
      // Formatted Transaction
      // ==========================================

      return {
        ...transaction,

        status: isReturned
          ? 'returned'
          : 'borrowed',

        deadline_status: deadlineStatus,

        duration_seconds: durationSeconds,

        allowed_duration_seconds:
          allowedDurationSeconds,

        remaining_seconds: remainingSeconds,

        overdue_seconds: overdueSeconds,

        is_overdue: isOverdue,

        is_due_soon: isDueSoon,

        is_returned_late: isReturnedLate,

        progress_percentage: progressPercentage,
      }
    })

    // ==========================================
    // Statistics
    // ==========================================

    const totalTransactions =
      totalResult.count ?? 0

    const activeBorrowings =
      borrowedResult.count ?? 0

    const returnedItems =
      returnedResult.count ?? 0

    const overdueBorrowings =
      overdueResult.count ?? 0

    // ==========================================
    // Successful Response
    // ==========================================

    return successResponse({
      staff: {
        staff_id: profile.staff_id,
        full_name: profile.full_name,
      },

      transactions,

      statistics: {
        totalTransactions,
        activeBorrowings,
        returnedItems,
        overdueBorrowings,
        onTimeReturns,
        lateReturns,
        returnsWithoutDeadline,
      },

      overdue_tracking_enabled:
        overdueTrackingEnabled,

      count: transactions.length,

      totalCount: totalTransactions,

      page,

      limit,

      totalPages: Math.ceil(
        totalTransactions / limit
      ),

      server_time: currentTimeISO,

      timezone: TIMEZONE,
    })

  } catch {
    console.error(
      'Unexpected staff transaction history error.'
    )

    return errorResponse(
      'An unexpected error occurred.',
      500
    )
  }
}