
'use client'

import { useState } from 'react'
import type { FormEvent } from 'react'

import {
  X,
  Package,
  Plus,
  LoaderCircle,
  QrCode,
  Archive,
  Info,
} from 'lucide-react'

// ==========================================
// Types
// ==========================================

type Locker = {
  id: string
  locker_code: string
  name: string
  location: string
  status: string
}

type AddEquipmentModalProps = {
  isOpen: boolean
  lockers: Locker[]
  onClose: () => void
  onSuccess: () => void
}

// ==========================================
// Equipment categories
// ==========================================

const categories = [
  'Electronics',
  'IT Equipment',
  'Office Supplies',
  'Tools',
  'Accessories',
  'Safety Equipment',
  'Others',
]

// ==========================================
// Add Equipment Modal
// ==========================================

export default function AddEquipmentModal({
  isOpen,
  lockers,
  onClose,
  onSuccess,
}: AddEquipmentModalProps) {
  const [name, setName] = useState('')
  const [category, setCategory] = useState('')
  const [lockerId, setLockerId] = useState('')
  const [description, setDescription] = useState('')

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // Only display active lockers
  const activeLockers = lockers.filter(
    (locker) => locker.status === 'active'
  )

  // Retrieve selected locker
  const selectedLocker = activeLockers.find(
    (locker) => locker.id === lockerId
  )

  // Reset form
  function resetForm() {
    setName('')
    setCategory('')
    setLockerId('')
    setDescription('')
    setError('')
  }

  // Close modal
  function handleClose() {
    if (loading) return

    resetForm()
    onClose()
  }

  // ==========================================
  // Submit equipment registration
  // ==========================================

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()

    if (loading) return

    setError('')

    // Validate required fields
    if (!name.trim() || !category || !lockerId) {
      setError('Please complete all required fields.')
      return
    }

    // Verify selected locker is active
    if (!selectedLocker) {
      setError('Please select an active locker.')
      return
    }

    setLoading(true)

    try {
      const response = await fetch('/api/admin/equipment', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: name.trim(),
          category,
          lockerId,
          description: description.trim() || null,
        }),
      })

      const data = await response.json()

      if (!response.ok || data.success === false) {
        throw new Error(
          data.error || 'Failed to register equipment.'
        )
      }

      resetForm()
      onSuccess()
      onClose()

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Something went wrong. Please try again.'
      )
    } finally {
      setLoading(false)
    }
  }

  if (!isOpen) return null

  // ==========================================
  // Modal UI
  // ==========================================

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-equipment-title"
        className="flex max-h-[90vh] w-full max-w-xl flex-col rounded-2xl bg-white shadow-xl"
      >

        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-gray-200 p-6">

          <div className="flex items-center gap-4">

            <div className="rounded-xl bg-blue-100 p-3 text-blue-700">
              <Package size={24} />
            </div>

            <div>
              <h2
                id="add-equipment-title"
                className="text-xl font-bold text-blue-950"
              >
                Add Equipment
              </h2>

              <p className="mt-1 text-sm text-gray-500">
                Register new equipment into the system.
              </p>
            </div>

          </div>

          <button
            type="button"
            onClick={handleClose}
            disabled={loading}
            aria-label="Close modal"
            className="rounded-lg p-2 text-gray-400 transition hover:bg-gray-100 disabled:opacity-50"
          >
            <X size={22} />
          </button>

        </div>

        {/* Registration Form */}
        <form
          onSubmit={handleSubmit}
          className="flex min-h-0 flex-1 flex-col"
        >

          <div className="space-y-5 overflow-y-auto p-6">

            {/* Error Message */}
            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600"
              >
                {error}
              </div>
            )}

            {/* Equipment ID */}
            <div>
              <label
                htmlFor="equipment-id"
                className="mb-2 block text-sm font-medium text-gray-700"
              >
                Equipment ID
              </label>

              <input
                id="equipment-id"
                type="text"
                value="Automatically generated"
                disabled
                className="w-full rounded-lg border border-gray-200 bg-slate-50 px-4 py-3 text-sm text-gray-500"
              />

              <p className="mt-1.5 text-xs text-gray-400">
                A unique equipment ID will be assigned automatically.
              </p>
            </div>

            {/* Equipment Name */}
            <div>
              <label
                htmlFor="equipment-name"
                className="mb-2 block text-sm font-medium text-gray-700"
              >
                Equipment Name
                <span className="ml-1 text-red-500">*</span>
              </label>

              <input
                id="equipment-name"
                type="text"
                placeholder="e.g. Dell Laptop"
                value={name}
                onChange={(e) => {
                  setName(e.target.value)
                  setError('')
                }}
                required
                disabled={loading}
                className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm text-gray-900 outline-none transition focus:border-blue-600 disabled:bg-gray-50"
              />
            </div>

            {/* Category */}
            <div>
              <label
                htmlFor="equipment-category"
                className="mb-2 block text-sm font-medium text-gray-700"
              >
                Category
                <span className="ml-1 text-red-500">*</span>
              </label>

              <select
                id="equipment-category"
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value)
                  setError('')
                }}
                required
                disabled={loading}
                className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm text-gray-700 outline-none focus:border-blue-600 disabled:bg-gray-50"
              >
                <option value="">Select category</option>

                {categories.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            {/* Assigned Locker */}
            <div>
              <label
                htmlFor="equipment-locker"
                className="mb-2 block text-sm font-medium text-gray-700"
              >
                Assigned Locker
                <span className="ml-1 text-red-500">*</span>
              </label>

              <select
                id="equipment-locker"
                value={lockerId}
                onChange={(e) => {
                  setLockerId(e.target.value)
                  setError('')
                }}
                required
                disabled={loading || activeLockers.length === 0}
                className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm text-gray-700 outline-none focus:border-blue-600 disabled:bg-gray-50"
              >
                <option value="">Select active locker</option>

                {activeLockers.map((locker) => (
                  <option key={locker.id} value={locker.id}>
                    {locker.locker_code} — {locker.name}
                  </option>
                ))}
              </select>

              {/* Selected Locker Information */}
              {selectedLocker && (
                <div className="mt-3 flex items-center gap-3 rounded-lg border border-blue-100 bg-blue-50 p-3">

                  <Archive
                    size={20}
                    className="shrink-0 text-blue-600"
                  />

                  <div>
                    <p className="text-sm font-medium text-blue-950">
                      {selectedLocker.name}
                    </p>

                    <p className="mt-1 text-xs text-blue-700">
                      Location: {selectedLocker.location}
                    </p>
                  </div>

                </div>
              )}

              {/* No Active Lockers */}
              {activeLockers.length === 0 && (
                <div className="mt-3 flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-700">

                  <Info size={18} className="shrink-0" />

                  <p>
                    No active lockers are available. Please create
                    or activate a locker before registering equipment.
                  </p>

                </div>
              )}
            </div>

            {/* Description */}
            <div>
              <label
                htmlFor="equipment-description"
                className="mb-2 block text-sm font-medium text-gray-700"
              >
                Description
                <span className="ml-2 text-xs font-normal text-gray-400">
                  Optional
                </span>
              </label>

              <textarea
                id="equipment-description"
                rows={3}
                placeholder="Enter additional equipment information..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                disabled={loading}
                className="w-full resize-none rounded-lg border border-gray-300 px-4 py-3 text-sm text-gray-900 outline-none focus:border-blue-600 disabled:bg-gray-50"
              />
            </div>

            {/* Default Status */}
            <div>
              <p className="mb-2 text-sm font-medium text-gray-700">
                Initial Status
              </p>

              <div className="flex items-center justify-between rounded-lg border border-gray-200 bg-slate-50 px-4 py-3">

                <span className="text-sm text-gray-600">
                  Equipment Status
                </span>

                <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-medium text-green-700">
                  Available
                </span>

              </div>
            </div>

            {/* QR Code Information */}
            <div className="flex items-start gap-3 rounded-lg border border-blue-100 bg-blue-50 p-4">

              <QrCode
                size={24}
                className="shrink-0 text-blue-600"
              />

              <div>
                <p className="text-sm font-semibold text-blue-950">
                  Automatic QR Code
                </p>

                <p className="mt-1 text-xs leading-relaxed text-blue-700">
                  A unique QR code identifier will be generated
                  automatically when the equipment is registered.
                  This identifier can be used for equipment
                  borrowing and returning.
                </p>
              </div>

            </div>

          </div>

          {/* Modal Footer */}
          <div className="flex justify-end gap-3 border-t border-gray-200 p-6">

            <button
              type="button"
              onClick={handleClose}
              disabled={loading}
              className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={loading || activeLockers.length === 0}
              className="flex items-center gap-2 rounded-lg bg-blue-950 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-blue-900 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? (
                <>
                  <LoaderCircle size={18} className="animate-spin" />
                  Registering...
                </>
              ) : (
                <>
                  <Plus size={18} />
                  Add Equipment
                </>
              )}
            </button>

          </div>

        </form>

      </div>

    </div>
  )
}
