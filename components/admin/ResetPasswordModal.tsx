
'use client'

import { useState } from 'react'
import {
  X,
  KeyRound,
  Eye,
  EyeOff,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react'

type Staff = {
  id: string
  staff_id: string
  full_name: string
}

interface ResetPasswordModalProps {
  staff: Staff
  onClose: () => void
  onSuccess: () => void
}

export default function ResetPasswordModal({
  staff,
  onClose,
  onSuccess,
}: ResetPasswordModalProps) {
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] =
    useState(false)

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const hasValidLength = password.length >= 12

  const passwordsMatch =
    confirmPassword.length > 0 &&
    password === confirmPassword

  const isValid =
    hasValidLength &&
    passwordsMatch &&
    password.trim().length > 0

  function handleClose() {
    if (loading) return

    setPassword('')
    setConfirmPassword('')
    setShowPassword(false)
    setShowConfirmPassword(false)
    setError('')

    onClose()
  }

  async function handleSubmit(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault()
    setError('')

    if (loading) return

    // Validate password length
    if (!hasValidLength) {
      setError(
        'Password must contain at least 12 characters.'
      )
      return
    }

    // Reject whitespace-only passwords
    if (!password.trim()) {
      setError('Please enter a valid password.')
      return
    }

    // Validate password confirmation
    if (!passwordsMatch) {
      setError('Passwords do not match.')
      return
    }

    setLoading(true)

    try {
      const response = await fetch(
        '/api/admin/staff/reset-password',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            id: staff.id,
            password,
            confirmPassword,
          }),
        }
      )

      const data = await response.json()

      if (!response.ok) {
        setError(
          data.error || 'Failed to reset password.'
        )
        return
      }

      // Clear password fields
      setPassword('')
      setConfirmPassword('')
      setShowPassword(false)
      setShowConfirmPassword(false)

      onSuccess()

    } catch {
      setError(
        'Something went wrong. Please try again.'
      )
    } finally {
      setLoading(false)
    }
  }

  const inputClass =
    'w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="reset-password-title"
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-xl"
      >

        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-gray-200 p-6">

          <div className="flex items-center gap-3">

            <div className="rounded-xl bg-amber-100 p-3 text-amber-600">
              <KeyRound size={22} />
            </div>

            <div>
              <h2
                id="reset-password-title"
                className="text-lg font-bold text-blue-950"
              >
                Reset Password
              </h2>

              <p className="text-sm text-gray-500">
                Set a new password for this staff account.
              </p>
            </div>

          </div>

          <button
            type="button"
            onClick={handleClose}
            disabled={loading}
            aria-label="Close modal"
            className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 disabled:opacity-50"
          >
            <X size={20} />
          </button>

        </div>

        {/* Form */}
        <form onSubmit={handleSubmit}>

          <fieldset
            disabled={loading}
            className="space-y-5 p-6"
          >

            {/* Error Message */}
            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600"
              >
                {error}
              </div>
            )}

            {/* Staff Information */}
            <div className="grid grid-cols-2 gap-4 rounded-xl bg-slate-50 p-4">

              <div>
                <p className="text-xs text-gray-500">
                  Staff ID
                </p>

                <p className="mt-1 text-sm font-semibold text-blue-950">
                  {staff.staff_id}
                </p>
              </div>

              <div>
                <p className="text-xs text-gray-500">
                  Full Name
                </p>

               <p className="mt-1 wrap-break-word text-sm font-semibold text-blue-950">
                {staff.full_name}
                </p>
              </div>

            </div>

            {/* New Password */}
            <div>
              <label
                htmlFor="new-staff-password"
                className="mb-2 block text-sm font-medium text-gray-700"
              >
                New Password *
              </label>

              <div className="relative">

                <input
                  id="new-staff-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    setError('')
                  }}
                  placeholder="Enter new password"
                  autoComplete="new-password"
                  minLength={12}
                  required
                  className={`${inputClass} pr-12`}
                />

                <button
                  type="button"
                  onClick={() =>
                    setShowPassword(!showPassword)
                  }
                  aria-label={
                    showPassword
                      ? 'Hide password'
                      : 'Show password'
                  }
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
                >
                  {showPassword ? (
                    <EyeOff size={18} />
                  ) : (
                    <Eye size={18} />
                  )}
                </button>

              </div>

              <div
                className={`mt-2 flex items-center gap-2 text-xs ${
                  hasValidLength
                    ? 'text-green-600'
                    : 'text-gray-500'
                }`}
              >
                {hasValidLength ? (
                  <CheckCircle2 size={14} />
                ) : (
                  <span className="h-3 w-3 rounded-full border border-gray-400" />
                )}

                Minimum 12 characters
              </div>
            </div>

            {/* Confirm Password */}
            <div>
              <label
                htmlFor="confirm-staff-password"
                className="mb-2 block text-sm font-medium text-gray-700"
              >
                Confirm Password *
              </label>

              <div className="relative">

                <input
                  id="confirm-staff-password"
                  type={
                    showConfirmPassword
                      ? 'text'
                      : 'password'
                  }
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value)
                    setError('')
                  }}
                  placeholder="Confirm new password"
                  autoComplete="new-password"
                  required
                  className={`${inputClass} pr-12`}
                />

                <button
                  type="button"
                  onClick={() =>
                    setShowConfirmPassword(
                      !showConfirmPassword
                    )
                  }
                  aria-label={
                    showConfirmPassword
                      ? 'Hide confirmation password'
                      : 'Show confirmation password'
                  }
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
                >
                  {showConfirmPassword ? (
                    <EyeOff size={18} />
                  ) : (
                    <Eye size={18} />
                  )}
                </button>

              </div>

              {confirmPassword.length > 0 && (
                <div
                  className={`mt-2 flex items-center gap-2 text-xs ${
                    passwordsMatch
                      ? 'text-green-600'
                      : 'text-red-600'
                  }`}
                >
                  {passwordsMatch ? (
                    <CheckCircle2 size={14} />
                  ) : (
                    <AlertTriangle size={14} />
                  )}

                  {passwordsMatch
                    ? 'Passwords match'
                    : 'Passwords do not match'}
                </div>
              )}
            </div>

            {/* Warning Message */}
            <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4">

              <AlertTriangle
                size={20}
                className="mt-0.5 shrink-0 text-amber-600"
              />

              <div>
                <p className="text-sm font-medium text-amber-800">
                  Important
                </p>

                <p className="mt-1 text-xs leading-relaxed text-amber-700">
                  The staff member must use the new
                  password for their next login.
                  Share the new password securely.
                  Their Staff ID and existing records
                  will remain unchanged.
                </p>
              </div>

            </div>

          </fieldset>

          {/* Modal Footer */}
          <div className="flex justify-end gap-3 border-t border-gray-200 p-6">

            <button
              type="button"
              onClick={handleClose}
              disabled={loading}
              className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={loading || !isValid}
              className="flex items-center gap-2 rounded-lg bg-blue-950 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-900 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <KeyRound size={16} />

              {loading
                ? 'Resetting...'
                : 'Reset Password'}
            </button>

          </div>

        </form>

      </div>

    </div>
  )
}
