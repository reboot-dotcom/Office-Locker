'use client'

import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'

import { useBranding } from '@/components/shared/BrandingProvider'

import {
  Settings,
  Building2,
  Clock,
  CalendarClock,
  Wrench,
  Save,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  ShieldCheck,
  Globe,
  Loader2,
  Info,
} from 'lucide-react'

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

type SettingsForm = {
  system_name: string
  organization_name: string
  timezone: string
  max_active_borrowings: string
  default_borrowing_hours: string
  overdue_tracking_enabled: boolean
  maintenance_mode: boolean
}

type SettingKey = keyof SystemSettings

type Feedback = {
  type: 'success' | 'error' | 'warning'
  message: string
}

type SettingsResponse = {
  success: boolean
  settings?: SystemSettings
  updatedAt?: string | null
  message?: string
  error?: string
  code?: string
  auditLogged?: boolean
}

const editableKeys = [
  'system_name',
  'organization_name',
  'max_active_borrowings',
  'default_borrowing_hours',
  'overdue_tracking_enabled',
  'maintenance_mode',
] as const

const settingLabels: Record<SettingKey, string> = {
  system_name: 'System name',
  organization_name: 'Organization name',
  timezone: 'Timezone',
  max_active_borrowings: 'Maximum active borrowings',
  default_borrowing_hours: 'Default borrowing hours',
  overdue_tracking_enabled: 'Overdue tracking',
  maintenance_mode: 'Maintenance mode',
}

// ==========================================
// Helpers
// ==========================================

function toForm(settings: SystemSettings): SettingsForm {
  return {
    ...settings,
    max_active_borrowings: String(
      settings.max_active_borrowings
    ),
    default_borrowing_hours: String(
      settings.default_borrowing_hours
    ),
  }
}

function formatDate(value: string | null) {
  if (!value) return 'Not available'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return 'Not available'
  }

  return new Intl.DateTimeFormat('en-MY', {
    timeZone: 'Asia/Kuala_Lumpur',
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

function validateForm(
  form: SettingsForm
): Partial<Record<SettingKey, string>> {
  const errors: Partial<Record<SettingKey, string>> = {}

  const systemName = form.system_name.trim()
  const organizationName = form.organization_name.trim()

  if (
    systemName.length < 2 ||
    systemName.length > 100
  ) {
    errors.system_name =
      'Enter a system name between 2 and 100 characters.'
  }

  if (
    organizationName.length < 2 ||
    organizationName.length > 150
  ) {
    errors.organization_name =
      'Enter an organization name between 2 and 150 characters.'
  }

  const hours = Number(form.default_borrowing_hours)

  if (
    !/^\d+$/.test(form.default_borrowing_hours) ||
    !Number.isInteger(hours) ||
    hours < 1 ||
    hours > 720
  ) {
    errors.default_borrowing_hours =
      'Enter a whole number between 1 and 720.'
  }

  const limit = Number(form.max_active_borrowings)

  if (
    !/^\d+$/.test(form.max_active_borrowings) ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 100
  ) {
    errors.max_active_borrowings =
      'Enter a whole number between 1 and 100.'
  }

  return errors
}

function normalizeForm(
  form: SettingsForm
): SystemSettings {
  return {
    system_name: form.system_name.trim(),
    organization_name: form.organization_name.trim(),
    timezone: form.timezone,
    default_borrowing_hours: Number(
      form.default_borrowing_hours
    ),
    max_active_borrowings: Number(
      form.max_active_borrowings
    ),
    overdue_tracking_enabled:
      form.overdue_tracking_enabled,
    maintenance_mode: form.maintenance_mode,
  }
}

// ==========================================
// Independent Settings API Request
// ==========================================

async function fetchSettings(
  signal?: AbortSignal
): Promise<{
  settings: SystemSettings
  updatedAt: string | null
}> {
  const response = await fetch(
    '/api/admin/settings',
    {
      cache: 'no-store',
      signal,
    }
  )

  const data: SettingsResponse =
    await response.json()

  if (
    !response.ok ||
    !data.success ||
    !data.settings
  ) {
    throw new Error(
      data.error ||
      'Unable to retrieve system settings.'
    )
  }

  return {
    settings: data.settings,
    updatedAt: data.updatedAt ?? null,
  }
}

// ==========================================
// Reusable Settings Card
// ==========================================

function SettingsCard({
  icon,
  title,
  description,
  children,
}: {
  icon: ReactNode
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">

      <div className="flex items-start gap-4 border-b border-slate-100 p-5 sm:p-6">

        <div className="shrink-0 rounded-xl bg-blue-50 p-3 text-blue-900">
          {icon}
        </div>

        <div>
          <h2 className="text-lg font-semibold text-slate-900">
            {title}
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            {description}
          </p>
        </div>

      </div>

      <div className="p-5 sm:p-6">
        {children}
      </div>

    </section>
  )
}

// ==========================================
// Reusable Input Field
// ==========================================

function SettingsInput({
  id,
  label,
  value,
  onChange,
  type = 'text',
  hint,
  error,
  disabled,
  min,
  max,
  maxLength,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  type?: 'text' | 'number'
  hint?: string
  error?: string
  disabled?: boolean
  min?: number
  max?: number
  maxLength?: number
}) {
  return (
    <div>

      <label
        htmlFor={id}
        className="mb-2 block text-sm font-medium text-slate-700"
      >
        {label}
      </label>

      <input
        id={id}
        type={type}
        value={value}
        min={min}
        max={max}
        maxLength={maxLength}
        step={type === 'number' ? 1 : undefined}
        disabled={disabled}
        aria-invalid={Boolean(error)}
        aria-describedby={
          error
            ? `${id}-error`
            : hint
              ? `${id}-hint`
              : undefined
        }
        onChange={(event) =>
          onChange(event.target.value)
        }
        className={`w-full rounded-lg border bg-white px-4 py-3 text-sm text-slate-900 outline-none transition disabled:cursor-not-allowed disabled:bg-slate-100 ${
          error
            ? 'border-red-400 focus:ring-2 focus:ring-red-100'
            : 'border-slate-300 focus:border-blue-700 focus:ring-2 focus:ring-blue-100'
        }`}
      />

      {error ? (
        <p
          id={`${id}-error`}
          className="mt-2 text-xs text-red-600"
        >
          {error}
        </p>
      ) : hint ? (
        <p
          id={`${id}-hint`}
          className="mt-2 text-xs text-slate-500"
        >
          {hint}
        </p>
      ) : null}

    </div>
  )
}

// ==========================================
// Reusable Toggle Switch
// ==========================================

function ToggleSwitch({
  enabled,
  onChange,
  label,
  disabled,
  warning = false,
}: {
  enabled: boolean
  onChange: (enabled: boolean) => void
  label: string
  disabled?: boolean
  warning?: boolean
}) {
  return (
    <div className="flex shrink-0 items-center gap-3">

      <span
        className={`text-sm font-medium ${
          enabled
            ? warning
              ? 'text-amber-700'
              : 'text-emerald-700'
            : 'text-slate-500'
        }`}
      >
        {enabled ? 'Enabled' : 'Disabled'}
      </span>

      <button
        type="button"
        role="switch"
        aria-label={label}
        aria-checked={enabled}
        disabled={disabled}
        onClick={() => onChange(!enabled)}
        className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-not-allowed disabled:opacity-50 ${
          enabled
            ? warning
              ? 'bg-amber-500'
              : 'bg-emerald-600'
            : 'bg-slate-300'
        }`}
      >
        <span
          className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${
            enabled
              ? 'translate-x-6'
              : 'translate-x-1'
          }`}
        />
      </button>

    </div>
  )
}

// ==========================================
// Main Settings Page
// ==========================================

export default function SystemSettingsPage() {

  // Shared dynamic branding
  const { refreshBranding } = useBranding()

  const [original, setOriginal] =
    useState<SystemSettings | null>(null)

  const [form, setForm] =
    useState<SettingsForm | null>(null)

  const [updatedAt, setUpdatedAt] =
    useState<string | null>(null)

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [loadError, setLoadError] =
    useState<string | null>(null)

  const [feedback, setFeedback] =
    useState<Feedback | null>(null)

  const [conflict, setConflict] = useState(false)

  const [showValidation, setShowValidation] =
    useState(false)

  // ==========================================
  // Manual Settings Retrieval
  // ==========================================

  async function loadSettings() {
    setLoading(true)
    setLoadError(null)

    try {
      const result = await fetchSettings()

      setOriginal(result.settings)
      setForm(toForm(result.settings))
      setUpdatedAt(result.updatedAt)
      setConflict(false)
      setShowValidation(false)
      setFeedback(null)

    } catch (error) {
      setLoadError(
        error instanceof Error
          ? error.message
          : 'Unable to retrieve system settings.'
      )

    } finally {
      setLoading(false)
    }
  }

  // ==========================================
  // Initial Settings Retrieval
  // ==========================================

  useEffect(() => {
    const controller = new AbortController()

    fetchSettings(controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return

        setOriginal(result.settings)
        setForm(toForm(result.settings))
        setUpdatedAt(result.updatedAt)
        setConflict(false)
        setShowValidation(false)
        setFeedback(null)
        setLoadError(null)
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return

        setLoadError(
          error instanceof Error
            ? error.message
            : 'Unable to retrieve system settings.'
        )
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      })

    return () => controller.abort()
  }, [])

  // ==========================================
  // Form State
  // ==========================================

  const errors = form
    ? validateForm(form)
    : {}

  const changedKeys =
    original && form
      ? editableKeys.filter(
          (key) =>
            toForm(original)[key] !== form[key]
        )
      : []

  const hasChanges = changedKeys.length > 0

  const busy = loading || saving

  // ==========================================
  // Warn About Unsaved Changes
  // ==========================================

  useEffect(() => {
    if (!hasChanges) return

    function handleBeforeUnload(
      event: BeforeUnloadEvent
    ) {
      event.preventDefault()
      event.returnValue = ''
    }

    window.addEventListener(
      'beforeunload',
      handleBeforeUnload
    )

    return () => {
      window.removeEventListener(
        'beforeunload',
        handleBeforeUnload
      )
    }
  }, [hasChanges])

  // ==========================================
  // Update Form Fields
  // ==========================================

  function updateField<K extends keyof SettingsForm>(
    key: K,
    value: SettingsForm[K]
  ) {
    setForm((previous) =>
      previous
        ? {
            ...previous,
            [key]: value,
          }
        : previous
    )

    if (!conflict) {
      setFeedback(null)
    }
  }

  // ==========================================
  // Cancel Changes
  // ==========================================

  function handleCancel() {
    if (!original || busy || conflict) return

    setForm(toForm(original))
    setShowValidation(false)
    setFeedback(null)
  }

  // ==========================================
  // Refresh Settings
  // ==========================================

  async function handleRefresh() {
    if (busy) return

    if (
      hasChanges &&
      !window.confirm(
        'Reloading will discard your unsaved changes. Continue?'
      )
    ) {
      return
    }

    await loadSettings()

    // Synchronize application branding
    // with the latest saved configuration
    void refreshBranding()
  }

  // ==========================================
  // Save Settings
  // ==========================================

  async function handleSave() {
    if (
      !form ||
      !original ||
      !hasChanges ||
      busy ||
      conflict
    ) {
      return
    }

    setShowValidation(true)
    setFeedback(null)

    if (Object.keys(errors).length > 0) {
      setFeedback({
        type: 'error',
        message:
          'Please correct the highlighted fields before saving.',
      })

      return
    }

    const normalized = normalizeForm(form)

    const actualChangedKeys = editableKeys.filter(
      (key) => normalized[key] !== original[key]
    )

    if (actualChangedKeys.length === 0) {
      setForm(toForm(original))
      setShowValidation(false)

      setFeedback({
        type: 'success',
        message: 'No changes were made.',
      })

      return
    }

    // Confirm before enabling maintenance mode

    if (
      normalized.maintenance_mode &&
      !original.maintenance_mode
    ) {
      const confirmed = window.confirm(
        'Enable maintenance mode? This setting is intended to prevent new equipment borrowing while allowing returns.'
      )

      if (!confirmed) return
    }

    // Send only modified fields with original values

    const settings = Object.fromEntries(
      actualChangedKeys.map((key) => [
        key,
        normalized[key],
      ])
    )

    const expectedSettings = Object.fromEntries(
      actualChangedKeys.map((key) => [
        key,
        original[key],
      ])
    )

    setSaving(true)

    try {
      const response = await fetch(
        '/api/admin/settings',
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
          },
          cache: 'no-store',
          body: JSON.stringify({
            settings,
            expectedSettings,
          }),
        }
      )

      const data: SettingsResponse =
        await response.json()

      // Handle outdated settings snapshot

      if (
        response.status === 409 &&
        data.code === 'SETTINGS_CONFLICT'
      ) {
        setConflict(true)

        setFeedback({
          type: 'warning',
          message:
            'Another request has updated these settings. Your edits have not been saved. Reload the latest settings before trying again.',
        })

        return
      }

      if (
        !response.ok ||
        !data.success ||
        !data.settings
      ) {
        throw new Error(
          data.error ||
          'Unable to save system settings.'
        )
      }

      // Check whether saved branding has changed

      const brandingChanged =
        data.settings.system_name !==
          original.system_name ||
        data.settings.organization_name !==
          original.organization_name

      // Replace original snapshot after successful save

      setOriginal(data.settings)
      setForm(toForm(data.settings))
      setUpdatedAt(data.updatedAt ?? null)
      setShowValidation(false)
      setConflict(false)

      setFeedback({
        type: 'success',
        message:
          data.message ||
          'System settings updated successfully.',
      })

      // ==========================================
      // Automatic Dynamic Branding Refresh
      // ==========================================

      if (brandingChanged) {
        void refreshBranding()
      }

    } catch (error) {
      setFeedback({
        type: 'error',
        message:
          error instanceof Error
            ? error.message
            : 'Unable to save system settings.',
      })

    } finally {
      setSaving(false)
    }
  }

  // ==========================================
  // Loading State
  // ==========================================

  if (loading) {
    return (
      <div className="p-6 lg:p-8">

        <h1 className="text-2xl font-bold text-slate-900">
          System Settings
        </h1>

        <div className="mt-6 flex min-h-80 flex-col items-center justify-center rounded-xl border border-slate-200 bg-white">

          <Loader2
            size={32}
            className="animate-spin text-blue-900"
          />

          <p className="mt-4 text-sm text-slate-500">
            Loading system settings...
          </p>

        </div>

      </div>
    )
  }

  // ==========================================
  // Initial Error State
  // ==========================================

  if (!form || !original) {
    return (
      <div className="p-6 lg:p-8">

        <h1 className="text-2xl font-bold text-slate-900">
          System Settings
        </h1>

        <div className="mt-6 rounded-xl border border-red-200 bg-white p-8 text-center">

          <AlertCircle
            size={40}
            className="mx-auto text-red-500"
          />

          <h2 className="mt-4 font-semibold text-slate-900">
            Unable to load settings
          </h2>

          <p className="mt-2 text-sm text-slate-500">
            {loadError ||
              'System settings are unavailable.'}
          </p>

          <button
            type="button"
            onClick={() => void loadSettings()}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-blue-950 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-900"
          >
            <RefreshCw size={16} />
            Try Again
          </button>

        </div>

      </div>
    )
  }

  // ==========================================
  // Main Interface
  // ==========================================

  return (
    <main className="min-h-screen p-4 sm:p-6 lg:p-8">

      {/* Page Header */}

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">

        <div>
          <div className="flex items-center gap-3">

            <div className="rounded-xl bg-blue-950 p-3 text-white">
              <Settings size={24} />
            </div>

            <div>

              <h1 className="text-2xl font-bold text-slate-900">
                System Settings
              </h1>

              <p className="mt-1 text-sm text-slate-500">
                Manage system preferences and borrowing policies.
              </p>

            </div>

          </div>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() => void handleRefresh()}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
        >
          <RefreshCw size={16} />
          Refresh
        </button>

      </div>

      {/* Saved System Status */}

      <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-3">

        {/* Borrowing Duration */}

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">

          <div className="flex items-center justify-between">

            <p className="text-sm text-slate-500">
              Borrowing Duration
            </p>

            <Clock
              size={19}
              className="text-blue-800"
            />

          </div>

          <p className="mt-3 text-2xl font-bold text-slate-900">
            {original.default_borrowing_hours}

            <span className="ml-1 text-sm font-normal text-slate-500">
              hours
            </span>
          </p>

          <p className="mt-1 text-xs text-slate-500">
            Current saved duration
          </p>

        </div>

        {/* Borrowing Limit */}

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">

          <div className="flex items-center justify-between">

            <p className="text-sm text-slate-500">
              Borrowing Limit
            </p>

            <ShieldCheck
              size={19}
              className="text-blue-800"
            />

          </div>

          <p className="mt-3 text-2xl font-bold text-slate-900">
            {original.max_active_borrowings}

            <span className="ml-1 text-sm font-normal text-slate-500">
              items
            </span>
          </p>

          <p className="mt-1 text-xs text-slate-500">
            Maximum per staff member
          </p>

        </div>

        {/* Maintenance Setting */}

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">

          <div className="flex items-center justify-between">

            <p className="text-sm text-slate-500">
              Maintenance Setting
            </p>

            <Wrench
              size={19}
              className={
                original.maintenance_mode
                  ? 'text-amber-600'
                  : 'text-emerald-600'
              }
            />

          </div>

          <p
            className={`mt-3 text-xl font-bold ${
              original.maintenance_mode
                ? 'text-amber-700'
                : 'text-emerald-700'
            }`}
          >
            {original.maintenance_mode
              ? 'Enabled'
              : 'Disabled'}
          </p>

          <p className="mt-1 text-xs text-slate-500">
            Current saved configuration
          </p>

        </div>

      </div>

      {/* Refresh Error */}

      {loadError && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >

          <AlertCircle
            size={20}
            className="shrink-0"
          />

          <p>{loadError}</p>

        </div>
      )}

      {/* Feedback */}

      {feedback && (
        <div
          role={
            feedback.type === 'success'
              ? 'status'
              : 'alert'
          }
          className={`mb-5 flex flex-wrap items-center gap-3 rounded-lg border p-4 text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : feedback.type === 'warning'
                ? 'border-amber-200 bg-amber-50 text-amber-800'
                : 'border-red-200 bg-red-50 text-red-700'
          }`}
        >

          {feedback.type === 'success' ? (
            <CheckCircle2
              size={20}
              className="shrink-0"
            />
          ) : feedback.type === 'warning' ? (
            <AlertTriangle
              size={20}
              className="shrink-0"
            />
          ) : (
            <AlertCircle
              size={20}
              className="shrink-0"
            />
          )}

          <p className="flex-1">
            {feedback.message}
          </p>

          {conflict && (
            <button
              type="button"
              onClick={() => void handleRefresh()}
              disabled={busy}
              className="rounded-lg bg-amber-700 px-3 py-2 text-xs font-medium text-white hover:bg-amber-800"
            >
              Reload Latest Settings
            </button>
          )}

        </div>
      )}

      <div className="space-y-6">

        {/* General Settings */}

        <SettingsCard
          icon={<Building2 size={22} />}
          title="General Settings"
          description="Configure the system identity and regional preferences."
        >

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">

            <SettingsInput
              id="system-name"
              label="System Name"
              value={form.system_name}
              maxLength={100}
              disabled={busy || conflict}
              onChange={(value) =>
                updateField('system_name', value)
              }
              hint="The configured name of your management system."
              error={
                showValidation
                  ? errors.system_name
                  : undefined
              }
            />

            <SettingsInput
              id="organization-name"
              label="Organization Name"
              value={form.organization_name}
              maxLength={150}
              disabled={busy || conflict}
              onChange={(value) =>
                updateField(
                  'organization_name',
                  value
                )
              }
              hint="The organization associated with this system."
              error={
                showValidation
                  ? errors.organization_name
                  : undefined
              }
            />

            <div className="lg:col-span-2">

              <label
                htmlFor="timezone"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                System Timezone
              </label>

              <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">

                <Globe
                  size={18}
                  className="shrink-0 text-slate-500"
                />

                <input
                  id="timezone"
                  readOnly
                  value={`${form.timezone} (UTC+8)`}
                  className="min-w-0 flex-1 bg-transparent text-sm text-slate-700 outline-none"
                />

                <span className="shrink-0 rounded-md bg-slate-200 px-2 py-1 text-xs text-slate-600">
                  Read only
                </span>

              </div>

              <p className="mt-2 text-xs text-slate-500">
                All system dates and times use Malaysia Time (MYT).
              </p>

            </div>

          </div>

          {/* Dynamic Branding Information */}

          <div className="mt-5 flex items-start gap-3 rounded-lg bg-blue-50 p-4 text-sm text-blue-900">

            <Info
              size={19}
              className="mt-0.5 shrink-0"
            />

            <div>

              <p className="font-medium">
                Dynamic System Branding
              </p>

              <p className="mt-1">
                Saving changes to the system name or
                organization name automatically updates
                the branding across the administrator
                portal, staff portal and login page.
                Other open tabs will update when
                refreshed or focused.
              </p>

            </div>

          </div>

        </SettingsCard>

        {/* Borrowing Policies */}

        <SettingsCard
          icon={<Clock size={22} />}
          title="Borrowing Policies"
          description="Configure equipment borrowing durations and limits for staff members."
        >

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">

            <SettingsInput
              id="borrowing-hours"
              label="Default Borrowing Hours"
              type="number"
              min={1}
              max={720}
              value={form.default_borrowing_hours}
              disabled={busy || conflict}
              onChange={(value) =>
                updateField(
                  'default_borrowing_hours',
                  value
                )
              }
              hint="Allowed range: 1–720 hours (up to 30 days)."
              error={
                showValidation
                  ? errors.default_borrowing_hours
                  : undefined
              }
            />

            <SettingsInput
              id="borrowing-limit"
              label="Maximum Active Borrowings"
              type="number"
              min={1}
              max={100}
              value={form.max_active_borrowings}
              disabled={busy || conflict}
              onChange={(value) =>
                updateField(
                  'max_active_borrowings',
                  value
                )
              }
              hint="Allowed range: 1–100 items per staff member."
              error={
                showValidation
                  ? errors.max_active_borrowings
                  : undefined
              }
            />

          </div>

          <div className="mt-5 flex items-start gap-3 rounded-lg bg-blue-50 p-4 text-sm text-blue-900">

            <Info
              size={19}
              className="mt-0.5 shrink-0"
            />

            <p>
              Borrowing duration is intended for new
              transactions. Existing transaction deadlines
              should remain unchanged when this setting
              is updated.
            </p>

          </div>

        </SettingsCard>

        {/* Overdue Tracking */}

        <SettingsCard
          icon={<CalendarClock size={22} />}
          title="Overdue Tracking"
          description="Configure monitoring of equipment borrowing deadlines."
        >

          <div className="flex flex-wrap items-center justify-between gap-4">

            <div className="flex-1">

              <h3 className="text-sm font-semibold text-slate-900">
                Enable Overdue Tracking
              </h3>

              <p className="mt-1 text-sm leading-relaxed text-slate-500">
                Identify equipment that has exceeded
                its borrowing deadline and display
                overdue information to users.
              </p>

            </div>

            <ToggleSwitch
              label="Enable overdue tracking"
              enabled={form.overdue_tracking_enabled}
              disabled={busy || conflict}
              onChange={(value) =>
                updateField(
                  'overdue_tracking_enabled',
                  value
                )
              }
            />

          </div>

          {!form.overdue_tracking_enabled && (
            <div className="mt-4 flex items-start gap-3 rounded-lg bg-amber-50 p-4 text-sm text-amber-800">

              <AlertTriangle
                size={19}
                className="shrink-0"
              />

              <p>
                Disabling overdue tracking does not
                delete recorded transaction deadlines
                or borrowing history.
              </p>

            </div>
          )}

        </SettingsCard>

        {/* Maintenance Mode */}

        <SettingsCard
          icon={<Wrench size={22} />}
          title="Maintenance Mode"
          description="Configure temporary borrowing restrictions during system maintenance."
        >

          <div className="flex flex-wrap items-center justify-between gap-4">

            <div className="flex-1">

              <h3 className="text-sm font-semibold text-slate-900">
                Enable Maintenance Mode
              </h3>

              <p className="mt-1 text-sm leading-relaxed text-slate-500">
                Intended to temporarily prevent new
                equipment borrowing while allowing
                existing borrowed equipment to be returned.
              </p>

            </div>

            <ToggleSwitch
              label="Enable maintenance mode"
              enabled={form.maintenance_mode}
              disabled={busy || conflict}
              warning
              onChange={(value) =>
                updateField(
                  'maintenance_mode',
                  value
                )
              }
            />

          </div>

          {form.maintenance_mode && (
            <div className="mt-4 flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">

              <AlertTriangle
                size={19}
                className="shrink-0"
              />

              <div>

                <p className="font-semibold">
                  Maintenance mode selected
                </p>

                <p className="mt-1">
                  Save changes to apply this configuration.
                </p>

              </div>

            </div>
          )}

        </SettingsCard>

        {/* Save Changes Panel */}

        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">

          {hasChanges && (
            <div className="mb-5 rounded-lg border border-amber-200 bg-amber-50 p-4">

              <div className="flex items-center gap-2 text-sm font-semibold text-amber-800">

                <AlertTriangle size={17} />

                {changedKeys.length} unsaved{' '}
                {changedKeys.length === 1
                  ? 'change'
                  : 'changes'}

              </div>

              <div className="mt-3 flex flex-wrap gap-2">

                {changedKeys.map((key) => (
                  <span
                    key={key}
                    className="rounded-md bg-white px-3 py-1 text-xs text-amber-800"
                  >
                    {settingLabels[key]}
                  </span>
                ))}

              </div>

            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-5">

            <div>

              <div className="flex items-center gap-2 text-sm font-medium text-slate-700">

                <ShieldCheck
                  size={18}
                  className="text-emerald-600"
                />

                Settings changes are recorded in Activity Logs.

              </div>

              <p className="mt-2 text-xs text-slate-500">
                Last updated: {formatDate(updatedAt)} MYT
              </p>

            </div>

            <div className="flex flex-wrap items-center gap-3">

              <button
                type="button"
                disabled={
                  !hasChanges ||
                  busy ||
                  conflict
                }
                onClick={handleCancel}
                className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={
                  !hasChanges ||
                  busy ||
                  conflict
                }
                onClick={() => void handleSave()}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-950 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-blue-900 disabled:cursor-not-allowed disabled:opacity-50"
              >

                {saving ? (
                  <Loader2
                    size={17}
                    className="animate-spin"
                  />
                ) : (
                  <Save size={17} />
                )}

                {saving
                  ? 'Saving Changes...'
                  : 'Save Changes'}

              </button>

            </div>

          </div>

        </section>

      </div>

    </main>
  )
}