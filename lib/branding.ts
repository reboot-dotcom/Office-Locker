export type Branding = {
  systemName: string
  organizationName: string
}

export const DEFAULT_BRANDING: Branding = {
  systemName: 'OfficeLocker',
  organizationName: 'OfficeLocker',
}

export function normalizeBranding(
  branding?: Partial<Branding> | null
): Branding {
  const systemName =
    typeof branding?.systemName === 'string'
      ? branding.systemName.trim()
      : ''

  const organizationName =
    typeof branding?.organizationName === 'string'
      ? branding.organizationName.trim()
      : ''

  return {
    systemName:
      systemName.length >= 2 && systemName.length <= 100
        ? systemName
        : DEFAULT_BRANDING.systemName,

    organizationName:
      organizationName.length >= 2 &&
      organizationName.length <= 150
        ? organizationName
        : DEFAULT_BRANDING.organizationName,
  }
}