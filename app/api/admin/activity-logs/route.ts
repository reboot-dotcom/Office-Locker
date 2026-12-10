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

const ACTIVITY_LOG_LIMIT = 100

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
// Performer Type
// ==========================================

type Performer = {
  id: string
  staff_id: string
  full_name: string
  role: string
}

// ==========================================
// GET: Retrieve Activity Logs
// ==========================================

export async function GET() {
  try {
    const access = await verifyAdmin()

    if (!access.authorized) {
      return access.response
    }

    const { admin } = access

    // ==========================================
    // Retrieve Latest Activity Records
    // ==========================================

    const { data: logs, error: logsError } =
      await admin
        .from('activity_logs')
        .select(
          'id, user_id, action, details, created_at'
        )
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .limit(ACTIVITY_LOG_LIMIT)

    if (logsError) {
      console.error(
        'Activity logs lookup failed:',
        logsError.code
      )

      return errorResponse(
        'Failed to retrieve activity logs.',
        500
      )
    }

    // ==========================================
    // Retrieve Unique Performer IDs
    // ==========================================

    const userIds = [
      ...new Set(
        (logs || []).map((log) => log.user_id)
      ),
    ]

    let performers: Performer[] = []

    // ==========================================
    // Retrieve Performer Information
    // ==========================================

    if (userIds.length > 0) {
      const { data: profiles, error: usersError } =
        await admin
          .from('profiles')
          .select('id, staff_id, full_name, role')
          .in('id', userIds)

      if (usersError) {
        console.error(
          'Activity performer lookup failed:',
          usersError.code
        )

        return errorResponse(
          'Failed to retrieve activity user information.',
          500
        )
      }

      performers = profiles || []
    }

    // ==========================================
    // Create Performer Lookup Map
    // ==========================================

    const performerMap = new Map(
      performers.map((person) => [
        person.id,
        person,
      ])
    )

    // ==========================================
    // Combine Logs with Performer Information
    // ==========================================

    const activityLogs = (logs || []).map((log) => ({
      id: log.id,
      user_id: log.user_id,
      action: log.action,
      details: log.details,
      created_at: log.created_at,
      performed_by:
        performerMap.get(log.user_id) || null,
    }))

    // ==========================================
    // Return Standardized API Response
    // ==========================================

    return successResponse({
      logs: activityLogs,
      count: activityLogs.length,
    })

  } catch {
    console.error('Activity Logs API failed.')

    return errorResponse(
      'Internal server error',
      500
    )
  }
}