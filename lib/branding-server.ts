import 'server-only'

import { createClient } from '@supabase/supabase-js'

import {
  DEFAULT_BRANDING,
  normalizeBranding,
  type Branding,
} from '@/lib/branding'

type BrandingResult = {
  branding: Branding
  source: 'database' | 'fallback'
}

export async function getBranding(): Promise<BrandingResult> {
  try {
    const supabaseUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL

    const supabaseSecretKey =
      process.env.SUPABASE_SECRET_KEY

    if (!supabaseUrl || !supabaseSecretKey) {
      throw new Error(
        'Supabase server configuration is missing.'
      )
    }

    const supabase = createClient(
      supabaseUrl,
      supabaseSecretKey,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      }
    )

    const { data, error } = await supabase
      .from('system_settings')
      .select('setting_key, setting_value')
      .in('setting_key', [
        'system_name',
        'organization_name',
      ])

    if (error) {
      throw error
    }

    const settings = new Map(
      (data ?? []).map(setting => [
        setting.setting_key,
        setting.setting_value,
      ])
    )

    const systemName = settings.get('system_name')
    const organizationName =
      settings.get('organization_name')

    const branding = normalizeBranding({
      systemName,
      organizationName,
    })

    const hasValidSettings =
      typeof systemName === 'string' &&
      systemName.trim().length >= 2 &&
      systemName.trim().length <= 100 &&
      typeof organizationName === 'string' &&
      organizationName.trim().length >= 2 &&
      organizationName.trim().length <= 150

    return {
      branding,
      source: hasValidSettings
        ? 'database'
        : 'fallback',
    }

  } catch {
    console.error(
      '[Branding] Unable to retrieve system branding.'
    )

    return {
      branding: { ...DEFAULT_BRANDING },
      source: 'fallback',
    }
  }
}