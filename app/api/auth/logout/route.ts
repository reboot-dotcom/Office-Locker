
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/utils/supabase/server'

// ==========================================
// Response Helper
// ==========================================

function jsonResponse(
  body: Record<string, unknown>,
  status: number
) {
  return NextResponse.json(body, {
    status,
    headers: {
      'Cache-Control': 'private, no-store',
    },
  })
}

// ==========================================
// POST — Logout Current Session
// ==========================================

export async function POST(request: NextRequest) {
  try {
    // Prevent cross-origin logout requests
    const origin = request.headers.get('origin')

    if (
      origin &&
      origin !== request.nextUrl.origin
    ) {
      return jsonResponse(
        {
          success: false,
          error: 'Invalid request origin.',
        },
        403
      )
    }

    const supabase = await createClient()

    // Sign out the current session only
    const { error } = await supabase.auth.signOut({
      scope: 'local',
    })

    if (error) {
      console.error(
        'Logout error:',
        error.code
      )

      return jsonResponse(
        {
          success: false,
          error: 'Unable to sign out. Please try again.',
        },
        500
      )
    }

    return jsonResponse(
      {
        success: true,
        message: 'Logged out successfully.',
      },
      200
    )

  } catch (error) {
    console.error('Logout request failed:', error)

    return jsonResponse(
      {
        success: false,
        error: 'An unexpected logout error occurred.',
      },
      500
    )
  }
}
