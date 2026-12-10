
import { NextRequest, NextResponse } from 'next/server'
import { createClient as createAdminClient } from '@supabase/supabase-js'
import { createClient } from '@/utils/supabase/server'

// ==========================================
// Types
// ==========================================

type SystemSettings = {
  system_name: string
  organization_name: string
  timezone: string
  max_active_borrowings: number
  default_borrowing_hours: number
  overdue_tracking_enabled: boolean
  maintenance_mode: boolean
}

type SettingKey = keyof SystemSettings

type SettingValue = string | number | boolean

type SettingRow = {
  setting_key: string
  setting_value: string
  updated_at: string
}

type SettingsPayload = Partial<
  Record<SettingKey, SettingValue>
>

const settingKeys: SettingKey[] = [
  'system_name',
  'organization_name',
  'timezone',
  'max_active_borrowings',
  'default_borrowing_hours',
  'overdue_tracking_enabled',
  'maintenance_mode',
]

const SYSTEM_TIMEZONE = 'Asia/Kuala_Lumpur'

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
// Response Helpers
// ==========================================

function jsonResponse(
  body: Record<string, unknown>,
  status: number = 200
) {
  return NextResponse.json(body, {
    status,
    headers: {
      'Cache-Control': 'private, no-store',
    },
  })
}

function errorResponse(
  error: string,
  status: number
) {
  return jsonResponse(
    {
      success: false,
      error,
    },
    status
  )
}

// ==========================================
// Object Validation Helper
// ==========================================

function isRecord(
  value: unknown
): value is Record<string, unknown> {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value)
  )
}

// ==========================================
// Verify Administrator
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
    profile.role !== 'admin' ||
    !profile.is_active
  ) {
    return {
      authorized: false as const,
      response: errorResponse(
        'Access denied. Active administrator accounts only.',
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
// Validate Individual Settings
// ==========================================

function validateSetting(
  key: SettingKey,
  value: unknown
): SettingValue {
  switch (key) {
    case 'system_name': {
      if (
        typeof value !== 'string' ||
        value.trim().length < 2 ||
        value.trim().length > 100
      ) {
        throw new Error(
          'System name must contain between 2 and 100 characters.'
        )
      }

      return value.trim()
    }

    case 'organization_name': {
      if (
        typeof value !== 'string' ||
        value.trim().length < 2 ||
        value.trim().length > 150
      ) {
        throw new Error(
          'Organization name must contain between 2 and 150 characters.'
        )
      }

      return value.trim()
    }

    case 'timezone': {
      if (value !== SYSTEM_TIMEZONE) {
        throw new Error(
          'Timezone cannot be changed. The system uses Asia/Kuala_Lumpur.'
        )
      }

      return SYSTEM_TIMEZONE
    }

    case 'max_active_borrowings': {
      if (
        typeof value !== 'number' ||
        !Number.isInteger(value) ||
        value < 1 ||
        value > 100
      ) {
        throw new Error(
          'Maximum active borrowings must be between 1 and 100.'
        )
      }

      return value
    }

    case 'default_borrowing_hours': {
      if (
        typeof value !== 'number' ||
        !Number.isInteger(value) ||
        value < 1 ||
        value > 720
      ) {
        throw new Error(
          'Default borrowing hours must be between 1 and 720.'
        )
      }

      return value
    }

    case 'overdue_tracking_enabled':
    case 'maintenance_mode': {
      if (typeof value !== 'boolean') {
        throw new Error(
          `${key} must be true or false.`
        )
      }

      return value
    }

    default:
      throw new Error('Unknown setting.')
  }
}

// ==========================================
// Validate Settings Payload
// ==========================================

function validateSettingsPayload(
  input: Record<string, unknown>
): SettingsPayload {
  const requestedKeys = Object.keys(input)

  if (requestedKeys.length === 0) {
    throw new Error('No settings provided.')
  }

  const invalidKeys = requestedKeys.filter(
    (key) => !settingKeys.includes(key as SettingKey)
  )

  if (invalidKeys.length > 0) {
    throw new Error(
      'One or more settings are not allowed.'
    )
  }

  const validated: SettingsPayload = {}

  for (const key of requestedKeys) {
    const settingKey = key as SettingKey

    validated[settingKey] = validateSetting(
      settingKey,
      input[key]
    )
  }

  return validated
}

// ==========================================
// Convert Database Values
// ==========================================

function parseSettings(
  rows: SettingRow[]
): SystemSettings {
  const values = new Map(
    rows.map((row) => [
      row.setting_key,
      row.setting_value,
    ])
  )

  function getValue(key: SettingKey): string {
    const value = values.get(key)

    if (value === undefined) {
      throw new Error(
        `Missing system setting: ${key}`
      )
    }

    return value
  }

  function getBoolean(key: SettingKey): boolean {
    const value = getValue(key)

    if (value !== 'true' && value !== 'false') {
      throw new Error(
        `Invalid boolean setting: ${key}`
      )
    }

    return value === 'true'
  }

  const settings: SystemSettings = {
    system_name: getValue('system_name'),

    organization_name: getValue(
      'organization_name'
    ),

    timezone: getValue('timezone'),

    max_active_borrowings: Number(
      getValue('max_active_borrowings')
    ),

    default_borrowing_hours: Number(
      getValue('default_borrowing_hours')
    ),

    overdue_tracking_enabled: getBoolean(
      'overdue_tracking_enabled'
    ),

    maintenance_mode: getBoolean(
      'maintenance_mode'
    ),
  }

  for (const key of settingKeys) {
    validateSetting(key, settings[key])
  }

  return settings
}

// ==========================================
// Retrieve Settings
// ==========================================

async function loadSettings(
  admin: ReturnType<typeof getAdminClient>
) {
  const { data, error } = await admin
    .from('system_settings')
    .select(
      'setting_key, setting_value, updated_at'
    )
    .in('setting_key', settingKeys)

  if (error || !data) {
    throw new Error(
      'Unable to retrieve system settings.'
    )
  }

  const rows = data as SettingRow[]

  const settings = parseSettings(rows)

  const updatedAt = rows.reduce<string | null>(
    (latest, row) => {
      if (
        !latest ||
        new Date(row.updated_at).getTime() >
          new Date(latest).getTime()
      ) {
        return row.updated_at
      }

      return latest
    },
    null
  )

  return {
    settings,
    updatedAt,
  }
}

// ==========================================
// GET — Retrieve System Settings
// ==========================================

export async function GET() {
  try {
    const verification = await verifyAdmin()

    if (!verification.authorized) {
      return verification.response
    }

    const { admin } = verification

    const { settings, updatedAt } =
      await loadSettings(admin)

    return jsonResponse({
      success: true,
      settings,
      updatedAt,
      timezone: settings.timezone,
    })

  } catch (error) {
    console.error(
      'System settings retrieval error:',
      error
    )

    return errorResponse(
      'Unable to retrieve system settings.',
      500
    )
  }
}

// ==========================================
// PATCH — Atomic System Settings Update
// ==========================================

export async function PATCH(
  request: NextRequest
) {
  try {
    const verification = await verifyAdmin()

    if (!verification.authorized) {
      return verification.response
    }

    const { admin, user } = verification

    // ==========================================
    // Parse Request Body
    // ==========================================

    let body: unknown

    try {
      body = await request.json()
    } catch {
      return errorResponse(
        'Invalid request body.',
        400
      )
    }

    if (!isRecord(body)) {
      return errorResponse(
        'Invalid system settings.',
        400
      )
    }

    // ==========================================
    // Support Both Request Formats
    // ==========================================

    let input: Record<string, unknown>
    let expectedInput:
      | Record<string, unknown>
      | undefined

    const usesSnapshotFormat =
      Object.prototype.hasOwnProperty.call(
        body,
        'settings'
      ) ||
      Object.prototype.hasOwnProperty.call(
        body,
        'expectedSettings'
      )

    if (usesSnapshotFormat) {
      const allowedFields = [
        'settings',
        'expectedSettings',
      ]

      const invalidFields = Object.keys(body).filter(
        (key) => !allowedFields.includes(key)
      )

      if (invalidFields.length > 0) {
        return errorResponse(
          'One or more request fields are not allowed.',
          400
        )
      }

      if (!isRecord(body.settings)) {
        return errorResponse(
          'Invalid settings payload.',
          400
        )
      }

      if (!isRecord(body.expectedSettings)) {
        return errorResponse(
          'Original settings snapshot is required.',
          400
        )
      }

      input = body.settings
      expectedInput = body.expectedSettings

    } else {
      // Backward-compatible flat request body
      input = body
    }

    // ==========================================
    // Validate Settings and Expected Snapshot
    // ==========================================

    let validatedUpdates: SettingsPayload
    let expectedSettings: SettingsPayload = {}

    try {
      validatedUpdates =
        validateSettingsPayload(input)

      if (expectedInput !== undefined) {
        const validatedExpected =
          validateSettingsPayload(expectedInput)

        for (const key of Object.keys(
          validatedUpdates
        ) as SettingKey[]) {

          if (
            !Object.prototype.hasOwnProperty.call(
              validatedExpected,
              key
            )
          ) {
            throw new Error(
              `Missing original value for ${key}.`
            )
          }

          expectedSettings[key] =
            validatedExpected[key]
        }
      }

    } catch (error) {
      return errorResponse(
        error instanceof Error
          ? error.message
          : 'Invalid setting value.',
        400
      )
    }

    // ==========================================
    // Retrieve Expected Values for Legacy Requests
    // ==========================================

    if (expectedInput === undefined) {
      const current = await loadSettings(admin)

      for (const key of Object.keys(
        validatedUpdates
      ) as SettingKey[]) {

        expectedSettings[key] =
          current.settings[key]
      }
    }

    // ==========================================
    // Execute Atomic PostgreSQL RPC
    // ==========================================

    const { data, error } = await admin.rpc(
      'update_system_settings',
      {
        p_user_id: user.id,
        p_settings: validatedUpdates,
        p_expected_settings: expectedSettings,
      }
    )

    // ==========================================
    // Handle RPC Errors
    // ==========================================

    if (error) {
      console.error(
        'System settings RPC error:',
        error.code,
        error.message
      )

      switch (error.code) {

        case '22023':
          return errorResponse(
            error.message ||
              'Invalid system settings.',
            400
          )

        case '42501':
          return errorResponse(
            'Your account is no longer authorized.',
            403
          )

        case '40001': {
          const latest = await loadSettings(admin)

          return jsonResponse(
            {
              success: false,

              error:
                'System settings have changed since they were loaded. Please review the latest values and try again.',

              code: 'SETTINGS_CONFLICT',

              partialUpdate: false,

              changedSettings: [],

              auditLogged: false,

              settings: latest.settings,

              updatedAt: latest.updatedAt,

              timezone: latest.settings.timezone,
            },
            409
          )
        }

        default:
          return errorResponse(
            'Unable to update system settings. Please refresh and try again.',
            500
          )
      }
    }

    // ==========================================
    // Validate RPC Response
    // ==========================================

    if (
      !isRecord(data) ||
      data.success !== true
    ) {
      console.error(
        'Unexpected system settings RPC response.'
      )

      return errorResponse(
        'Unable to confirm the settings update. Please refresh to check the latest values.',
        500
      )
    }

    // ==========================================
    // Successful Atomic Response
    // ==========================================

    return jsonResponse(data)

  } catch (error) {
    console.error(
      'System settings update error:',
      error
    )

    return errorResponse(
      'Unable to update system settings. Refresh to check the latest saved values.',
      500
    )
  }
}
