
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { createClient } from '@/utils/supabase/server'
import { NextResponse } from 'next/server'
import { logActivity } from '@/utils/activity-log'

// Create server-side Supabase admin client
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
// POST: Reset staff password
// ==========================================

export async function POST(request: Request) {
  try {
    const supabase = await createClient()

    // Verify authenticated user
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }

    const admin = getAdminClient()

    // Verify administrator permissions
    const { data: adminProfile, error: profileError } =
      await admin
        .from('profiles')
        .select('role, is_active')
        .eq('id', user.id)
        .single()

    if (
      profileError ||
      !adminProfile ||
      adminProfile.role !== 'admin' ||
      !adminProfile.is_active
    ) {
      return NextResponse.json(
        { error: 'Access denied' },
        { status: 403 }
      )
    }

    // Retrieve request data
    const body = await request.json().catch(() => null)

    if (
      !body ||
      typeof body !== 'object' ||
      Array.isArray(body)
    ) {
      return NextResponse.json(
        { error: 'Invalid request data.' },
        { status: 400 }
      )
    }

    const { id, password, confirmPassword } = body

    // Validate staff account UUID
    if (
      typeof id !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
    ) {
      return NextResponse.json(
        { error: 'Invalid staff account.' },
        { status: 400 }
      )
    }

    // Validate password fields
    if (
      typeof password !== 'string' ||
      typeof confirmPassword !== 'string'
    ) {
      return NextResponse.json(
        { error: 'Please complete all required fields.' },
        { status: 400 }
      )
    }

    // Validate password length
    if (password.length < 12) {
      return NextResponse.json(
        {
          error: 'Password must contain at least 12 characters.',
        },
        { status: 400 }
      )
    }

    // Reject whitespace-only passwords
    if (!password.trim()) {
      return NextResponse.json(
        { error: 'Please enter a valid password.' },
        { status: 400 }
      )
    }

    // Validate password confirmation
    if (password !== confirmPassword) {
      return NextResponse.json(
        { error: 'Passwords do not match.' },
        { status: 400 }
      )
    }

    // Verify target account is a staff account
    const { data: staff, error: staffError } =
      await admin
        .from('profiles')
        .select('id, staff_id, full_name, role, is_active')
        .eq('id', id)
        .eq('role', 'staff')
        .maybeSingle()

    if (staffError) {
      console.error(
        'Staff lookup failed:',
        staffError.code
      )

      return NextResponse.json(
        { error: 'Failed to retrieve staff account.' },
        { status: 500 }
      )
    }

    if (!staff) {
      return NextResponse.json(
        { error: 'Staff account not found.' },
        { status: 404 }
      )
    }

    // Update password in Supabase Authentication
    const { error: resetError } =
      await admin.auth.admin.updateUserById(
        staff.id,
        {
          password,
        }
      )

    if (resetError) {
      console.error(
        'Password reset failed:',
        resetError.status,
        resetError.code
      )

      return NextResponse.json(
        { error: 'Failed to reset staff password.' },
        { status: 500 }
      )
    }

    // ==========================================
    // Record password reset activity
    // ==========================================

    const activityLogged = await logActivity({
      userId: user.id,
      action: 'STAFF_PASSWORD_RESET',
      details: {
        target_id: staff.id,
        staff_id: staff.staff_id,
        full_name: staff.full_name,
        description:
          'Staff password was reset by administrator.',
      },
    })

    // Handle activity logging failure
    if (!activityLogged) {
      console.warn(
        'Password reset succeeded but activity logging failed:',
        staff.staff_id
      )
    }

    // Never log the password
    console.log(
      'Staff password reset:',
      staff.staff_id
    )

    // Return successful response
    return NextResponse.json({
      success: true,
      message: 'Staff password reset successfully.',
      activityLogged,
      ...(!activityLogged && {
        warning:
          'Password reset succeeded, but activity logging failed.',
      }),
    })

  } catch {
    console.error('Reset password API failed.')

    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
