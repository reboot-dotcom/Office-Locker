
'use client'

import { useState } from 'react'
import { X, Pencil, Save } from 'lucide-react'

type Staff = {
  id: string
  staff_id: string
  full_name: string
  phone: string | null
  is_active: boolean
}

interface EditStaffModalProps {
  staff: Staff
  onClose: () => void
  onSuccess: () => void
}

export default function EditStaffModal({
  staff,
  onClose,
  onSuccess,
}: EditStaffModalProps) {
  const [fullName, setFullName] = useState(staff.full_name)
  const [phone, setPhone] = useState(staff.phone || '')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  function handleClose() {
    if (!loading) {
      onClose()
    }
  }

  async function handleSubmit(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault()
    setError('')

    if (!fullName.trim()) {
      setError('Full name is required.')
      return
    }

    setLoading(true)

    try {
      const response = await fetch('/api/admin/staff', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          id: staff.id,
          fullName: fullName.trim(),
          phone: phone.trim() || null,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        setError(
          data.error || 'Failed to update staff.'
        )
        return
      }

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
        aria-labelledby="edit-staff-title"
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-xl"
      >

        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-gray-200 p-6">

          <div className="flex items-center gap-3">

            <div className="rounded-xl bg-blue-100 p-3 text-blue-950">
              <Pencil size={22} />
            </div>

            <div>
              <h2
                id="edit-staff-title"
                className="text-lg font-bold text-blue-950"
              >
                Edit Staff
              </h2>

              <p className="text-sm text-gray-500">
                Update staff account information.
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
              <label
                htmlFor="edit-staff-id"
                className="mb-2 block text-sm font-medium text-gray-700"
              >
                Staff ID
              </label>

              <input
                id="edit-staff-id"
                type="text"
                value={staff.staff_id}
                disabled
                className="w-full rounded-lg border border-gray-200 bg-gray-100 px-4 py-2.5 text-sm text-gray-500"
              />

              <p className="mt-1 text-xs text-gray-500">
                Staff ID cannot be changed.
              </p>
            </div>

            {/* Full Name */}
            <div>
              <label
                htmlFor="edit-staff-name"
                className="mb-2 block text-sm font-medium text-gray-700"
              >
                Full Name *
              </label>

              <input
                id="edit-staff-name"
                type="text"
                value={fullName}
                onChange={(e) =>
                  setFullName(e.target.value)
                }
                placeholder="Enter full name"
                required
                className={inputClass}
              />
            </div>

            {/* Phone Number */}
            <div>
              <label
                htmlFor="edit-staff-phone"
                className="mb-2 block text-sm font-medium text-gray-700"
              >
                Phone Number
              </label>

              <input
                id="edit-staff-phone"
                type="tel"
                value={phone}
                onChange={(e) =>
                  setPhone(e.target.value)
                }
                placeholder="Enter phone number"
                className={inputClass}
              />
            </div>

            {/* Role */}
            <div>
              <label
                htmlFor="edit-staff-role"
                className="mb-2 block text-sm font-medium text-gray-700"
              >
                Role
              </label>

              <input
                id="edit-staff-role"
                type="text"
                value="Staff"
                disabled
                className="w-full rounded-lg border border-gray-200 bg-gray-100 px-4 py-2.5 text-sm text-gray-500"
              />
            </div>

            {/* Account Status */}
            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Account Status
              </label>

              <div
                className={`rounded-lg p-3 text-sm ${
                  staff.is_active
                    ? 'bg-green-50 text-green-700'
                    : 'bg-red-50 text-red-700'
                }`}
              >
                {staff.is_active
                  ? 'Active account'
                  : 'Inactive account'}
              </div>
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
              <Save size={16} />

              {loading
                ? 'Saving...'
                : 'Save Changes'}
            </button>

          </div>

        </form>

      </div>

    </div>
  )
}
