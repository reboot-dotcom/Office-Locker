
'use client'

import { useState } from 'react'
import { X, UserPlus, Eye, EyeOff } from 'lucide-react'

interface AddStaffModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess: () => void
}

export default function AddStaffModal({
  isOpen,
  onClose,
  onSuccess,
}: AddStaffModalProps) {
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  if (!isOpen) return null

  function resetForm() {
    setFullName('')
    setEmail('')
    setPhone('')
    setPassword('')
    setShowPassword(false)
    setError('')
  }

  function handleClose() {
    if (loading) return

    resetForm()
    onClose()
  }

  async function handleSubmit(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const response = await fetch('/api/admin/staff', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          fullName,
          email,
          phone,
          password,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        setError(data.error || 'Failed to create staff.')
        return
      }

      resetForm()
      onClose()
      onSuccess()

    } catch {
      setError('Something went wrong. Please try again.')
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
        aria-labelledby="add-staff-title"
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-xl"
      >

        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-gray-200 p-6">

          <div className="flex items-center gap-3">

            <div className="rounded-xl bg-blue-100 p-3 text-blue-950">
              <UserPlus size={22} />
            </div>

            <div>
              <h2
                id="add-staff-title"
                className="text-lg font-bold text-blue-950"
              >
                Add New Staff
              </h2>

              <p className="text-sm text-gray-500">
                Create a new staff account.
              </p>
            </div>

          </div>

          <button
            type="button"
            onClick={handleClose}
            disabled={loading}
            aria-label="Close modal"
            className="rounded-lg p-2 text-gray-400 hover:bg-gray-100"
          >
            <X size={20} />
          </button>

        </div>

        {/* Form */}
        <form onSubmit={handleSubmit}>

          <fieldset
            disabled={loading}
            className="space-y-4 p-6"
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

            {/* Staff ID */}
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Staff ID
              </label>

              <input
                type="text"
                aria-label="Staff ID"
                value="Automatically generated"
                disabled
                className="w-full rounded-lg border border-gray-200 bg-gray-100 px-4 py-2.5 text-sm text-gray-500"
              />
            </div>

            {/* Full Name */}
            <div>
              <label htmlFor="staff-name" className="mb-2 block text-sm font-medium text-gray-700">
                Full Name *
              </label>

              <input
                id="staff-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Enter full name"
                required
                className={inputClass}
              />
            </div>

            {/* Email */}
            <div>
              <label htmlFor="staff-email" className="mb-2 block text-sm font-medium text-gray-700">
                Email Address *
              </label>

              <input
                id="staff-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter email address"
                required
                className={inputClass}
              />
            </div>

            {/* Phone Number */}
            <div>
              <label htmlFor="staff-phone" className="mb-2 block text-sm font-medium text-gray-700">
                Phone Number
              </label>

              <input
                id="staff-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Enter phone number"
                className={inputClass}
              />
            </div>

            {/* Password */}
            <div>
              <label htmlFor="staff-password" className="mb-2 block text-sm font-medium text-gray-700">
                Password *
              </label>

              <div className="relative">
                <input
                  id="staff-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter temporary password"
                  autoComplete="new-password"
                  minLength={12}
                  required
                  className={`${inputClass} pr-12`}
                />

                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
                >
                  {showPassword ? (
                    <EyeOff size={18} />
                  ) : (
                    <Eye size={18} />
                  )}
                </button>
              </div>

              <p className="mt-1 text-xs text-gray-500">
                Minimum 12 characters.
              </p>
            </div>

            {/* Role */}
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Role
              </label>

              <input
                type="text"
                aria-label="Role"
                value="Staff"
                disabled
                className="w-full rounded-lg border border-gray-200 bg-gray-100 px-4 py-2.5 text-sm text-gray-500"
              />
            </div>

            {/* Account Status */}
            <div className="rounded-lg bg-green-50 p-3">
              <p className="text-sm text-green-700">
                Account will be active upon creation.
              </p>
            </div>

          </fieldset>

          {/* Modal Footer */}
          <div className="flex justify-end gap-3 border-t border-gray-200 p-6">

            <button
              type="button"
              onClick={handleClose}
              disabled={loading}
              className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-2 rounded-lg bg-blue-950 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-900 disabled:opacity-50"
            >
              <UserPlus size={16} />

              {loading ? 'Creating...' : 'Create Staff'}
            </button>

          </div>

        </form>

      </div>

    </div>
  )
}
