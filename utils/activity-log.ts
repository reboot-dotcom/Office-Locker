
import 'server-only'
import { createClient } from '@supabase/supabase-js'

// Supported activity types
export type ActivityAction =
  | 'STAFF_CREATED'
  | 'STAFF_UPDATED'
  | 'STAFF_ACTIVATED'
  | 'STAFF_DEACTIVATED'
  | 'STAFF_PASSWORD_RESET'

// Activity details
type ActivityDetails = {
  target_id: string
  staff_id: string
  full_name?: string
  description: string
  changed_fields?: string[]
}

// Activity logging parameters
interface ActivityLogParams {
  userId: string
  action: ActivityAction
  details: ActivityDetails
}

// Create server-side Supabase admin client
function getAdminClient() {
  return createClient(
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
// Record system activity
// ==========================================

export async function logActivity({
  userId,
  action,
  details,
}: ActivityLogParams): Promise<boolean> {
  try {
    const admin = getAdminClient()

    // Only store approved activity fields
    const safeDetails = {
      target_id: details.target_id,
      staff_id: details.staff_id,
      full_name: details.full_name,
      description: details.description,
      changed_fields: details.changed_fields,
    }

    const { error } = await admin
      .from('activity_logs')
      .insert({
        user_id: userId,
        action,
        details: safeDetails,
      })

    if (error) {
      console.error(
        'Failed to record activity:',
        action,
        error.code
      )

      return false
    }

    return true

  } catch {
    console.error(
      'Activity logging failed:',
      action
    )

    return false
  }
}
