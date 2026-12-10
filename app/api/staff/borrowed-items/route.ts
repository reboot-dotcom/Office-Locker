
import { NextResponse } from 'next/server'
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { createClient } from '@/utils/supabase/server'

// ==========================================
// Standardized Error Response
// ==========================================

function errorResponse(message: string, status: number) {
  return NextResponse.json(
    {
      success: false,
      error: message,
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
// Verify Staff Account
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
// GET - Retrieve Current Borrowed Items
// ==========================================

export async function GET() {
  try {
    const verification = await verifyStaff()

    if (!verification.authorized) {
      return verification.response
    }

    const { admin, user, profile } = verification

    // ==========================================
    // Retrieve Overdue Tracking Setting
    // ==========================================

    const {
      data: setting,
      error: settingError,
    } = await admin
      .from('system_settings')
      .select('setting_value')
      .eq('setting_key', 'overdue_tracking_enabled')
      .single()

    if (
      settingError ||
      !setting ||
      !['true', 'false'].includes(setting.setting_value)
    ) {
      console.error(
        'Failed to retrieve overdue tracking setting:',
        settingError?.message
      )

      return errorResponse(
        'Unable to retrieve system configuration.',
        500
      )
    }

    const overdueTrackingEnabled =
      setting.setting_value === 'true'

    // ==========================================
    // Current Time
    // ==========================================

    const currentTime = Date.now()
    const currentTimeISO =
      new Date(currentTime).toISOString()

    // ==========================================
    // Retrieve Active Borrowing Records
    // ==========================================

    const { data: transactions, error } = await admin
      .from('transactions')
      .select(`
        id,
        item_id,
        borrowed_at,
        due_at,
        borrow_notes,
        returned_at,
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
      .is('returned_at', null)
      .order('borrowed_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(100)

    if (error) {
      console.error(
        'Failed to retrieve borrowed items:',
        error.message
      )

      return errorResponse(
        'Unable to retrieve borrowed equipment.',
        500
      )
    }

    // ==========================================
    // Retrieve Exact Active Borrowing Count
    // ==========================================

    const {
      count: totalCount,
      error: countError,
    } = await admin
      .from('transactions')
      .select('id', {
        count: 'exact',
        head: true,
      })
      .eq('user_id', user.id)
      .is('returned_at', null)

    if (countError) {
      console.error(
        'Failed to retrieve borrowing count:',
        countError.message
      )

      return errorResponse(
        'Unable to retrieve borrowing statistics.',
        500
      )
    }

    // ==========================================
    // Retrieve Exact Overdue Borrowing Count
    // ==========================================

    let overdueCount = 0

    if (overdueTrackingEnabled) {
      const {
        count,
        error: overdueError,
      } = await admin
        .from('transactions')
        .select('id', {
          count: 'exact',
          head: true,
        })
        .eq('user_id', user.id)
        .is('returned_at', null)
        .lt('due_at', currentTimeISO)

      if (overdueError) {
        console.error(
          'Failed to retrieve overdue count:',
          overdueError.message
        )

        return errorResponse(
          'Unable to retrieve overdue statistics.',
          500
        )
      }

      overdueCount = count ?? 0
    }

    // ==========================================
    // Calculate Borrowing and Deadline Information
    // ==========================================

    const borrowedItems = (transactions || []).map(
      (transaction) => {
        const borrowedTime = new Date(
          transaction.borrowed_at
        ).getTime()

        const dueTime = new Date(
          transaction.due_at
        ).getTime()

        const durationSeconds = Math.max(
          0,
          Math.floor(
            (currentTime - borrowedTime) / 1000
          )
        )

        const allowedDurationSeconds = Math.max(
          0,
          Math.floor(
            (dueTime - borrowedTime) / 1000
          )
        )

        const remainingSeconds = Math.max(
          0,
          Math.ceil(
            (dueTime - currentTime) / 1000
          )
        )

        const isOverdue =
          overdueTrackingEnabled &&
          currentTime > dueTime

        const overdueSeconds = isOverdue
          ? Math.max(
              0,
              Math.floor(
                (currentTime - dueTime) / 1000
              )
            )
          : 0

        const progressPercentage =
          allowedDurationSeconds > 0
            ? Math.min(
                100,
                Math.max(
                  0,
                  Math.round(
                    (
                      durationSeconds /
                      allowedDurationSeconds
                    ) * 100
                  )
                )
              )
            : 0

        return {
          ...transaction,

          // Preserve existing transaction status
          status: 'borrowed',

          // Additional calculated deadline status
          deadline_status: !overdueTrackingEnabled
            ? 'tracking_disabled'
            : isOverdue
              ? 'overdue'
              : 'on_time',

          duration_seconds: durationSeconds,

          allowed_duration_seconds:
            allowedDurationSeconds,

          remaining_seconds: remainingSeconds,

          overdue_seconds: overdueSeconds,

          is_overdue: isOverdue,

          progress_percentage: progressPercentage,
        }
      }
    )

    // ==========================================
    // Return Borrowed Equipment Information
    // ==========================================

    return NextResponse.json(
      {
        success: true,

        staff: {
          staff_id: profile.staff_id,
          full_name: profile.full_name,
        },

        borrowedItems,

        statistics: {
          activeBorrowings: totalCount ?? 0,
          overdueBorrowings: overdueCount,
        },

        overdue_tracking_enabled:
          overdueTrackingEnabled,

        count: borrowedItems.length,

        totalCount: totalCount ?? 0,

        limit: 100,

        server_time: currentTimeISO,

        timezone: 'Asia/Kuala_Lumpur',
      },
      {
        status: 200,
        headers: {
          'Cache-Control': 'private, no-store',
        },
      }
    )

  } catch (err) {
    console.error(
      'Borrowed items API error:',
      err
    )

    return errorResponse(
      'An unexpected server error occurred.',
      500
    )
  }
}
