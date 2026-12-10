
'use client'

import { useState } from 'react'
import type { FormEvent } from 'react'

import {
  X,
  Pencil,
  Save,
  LoaderCircle,
  Archive,
  Info,
  LockKeyhole,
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

type Equipment = {
  id: string
  item_code: string
  name: string
  category: string | null
  description: string | null
  locker_id: string
  status: string
}

type EditEquipmentModalProps = {
  equipment: Equipment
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
// Edit Equipment Modal
// ==========================================

export default function EditEquipmentModal({
  equipment,
  lockers,
  onClose,
  onSuccess,
}: EditEquipmentModalProps) {
  const [name, setName] = useState(equipment.name)
  const [category, setCategory] = useState(
    equipment.category || ''
  )
  const [lockerId, setLockerId] = useState(
    equipment.locker_id
  )
  const [description, setDescription] = useState(
    equipment.description || ''
  )

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // Prevent borrowed equipment from being relocated
  const isBorrowed = equipment.status === 'borrowed'

  // Include active lockers and the current locker
  const availableLockers = lockers.filter(
    (locker) =>
      locker.status === 'active' ||
      locker.id === equipment.locker_id
  )

  const selectedLocker = availableLockers.find(
    (locker) => locker.id === lockerId
  )

  // Preserve existing custom categories
  const categoryOptions = [
    ...new Set([
      ...categories,
      ...(equipment.category ? [equipment.category] : []),
    ]),
  ]

  // Check whether information has changed
  const hasChanges =
    name.trim() !== equipment.name ||
    category !== (equipment.category || '') ||
    lockerId !== equipment.locker_id ||
    description.trim() !== (equipment.description || '')

  // Close modal
  function handleClose() {
    if (loading) return

    onClose()
  }

  // ==========================================
  // Submit equipment update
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

    // Prevent unnecessary updates
    if (!hasChanges) {
      setError('No changes have been made.')
      return
    }

    // Prevent relocation of borrowed equipment
    if (
      isBorrowed &&
      lockerId !== equipment.locker_id
    ) {
      setError(
        'Borrowed equipment cannot be moved to another locker.'
      )
      return
    }

    // Validate newly assigned locker
    if (
      lockerId !== equipment.locker_id &&
      selectedLocker?.status !== 'active'
    ) {
      setError('Please select an active locker.')
      return
    }

    setLoading(true)

    try {
      const updates: {
        id: string
        name?: string
        category?: string
        lockerId?: string
        description?: string | null
      } = {
        id: equipment.id,
      }

      // Only submit changed fields
      if (name.trim() !== equipment.name) {
        updates.name = name.trim()
      }

      if (category !== (equipment.category || '')) {
        updates.category = category
      }

      if (lockerId !== equipment.locker_id) {
        updates.lockerId = lockerId
      }

      if (
        description.trim() !==
        (equipment.description || '')
      ) {
        updates.description =
          description.trim() || null
      }

      const response = await fetch(
        '/api/admin/equipment',
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(updates),
        }
      )

      const data = await response.json()

      if (!response.ok || data.success === false) {
        throw new Error(
          data.error || 'Failed to update equipment.'
        )
      }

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

  // ==========================================
  // Status configuration
  // ==========================================

  const statusColor =
    equipment.status === 'available'
      ? 'bg-green-100 text-green-700'
      : equipment.status === 'borrowed'
        ? 'bg-blue-100 text-blue-700'
        : equipment.status === 'maintenance'
          ? 'bg-amber-100 text-amber-700'
          : 'bg-gray-100 text-gray-700'

  // ==========================================
  // Modal UI
  // ==========================================

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-equipment-title"
        className="flex max-h-[90vh] w-full max-w-xl flex-col rounded-2xl bg-white shadow-xl"
      >

        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-gray-200 p-6">

          <div className="flex items-center gap-4">

            <div className="rounded-xl bg-blue-100 p-3 text-blue-700">
              <Pencil size={24} />
            </div>

            <div>
              <h2
                id="edit-equipment-title"
                className="text-xl font-bold text-blue-950"
              >
                Edit Equipment
              </h2>

              <p className="mt-1 text-sm text-gray-500">
                Update registered equipment information.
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

        {/* Edit Form */}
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
                htmlFor="edit-equipment-id"
                className="mb-2 block text-sm font-medium text-gray-700"
              >
                Equipment ID
              </label>

              <div className="relative">

                <input
                  id="edit-equipment-id"
                  type="text"
                  value={equipment.item_code}
                  disabled
                  className="w-full rounded-lg border border-gray-200 bg-slate-50 px-4 py-3 pr-10 text-sm font-medium text-gray-500"
                />

                <LockKeyhole
                  size={17}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400"
                />

              </div>

              <p className="mt-1.5 text-xs text-gray-400">
                Equipment ID cannot be changed.
              </p>

            </div>

            {/* Equipment Name */}
            <div>

              <label
                htmlFor="edit-equipment-name"
                className="mb-2 block text-sm font-medium text-gray-700"
              >
                Equipment Name
                <span className="ml-1 text-red-500">*</span>
              </label>

              <input
                id="edit-equipment-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value)
                  setError('')
                }}
                required
                disabled={loading}
                placeholder="Enter equipment name"
                className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm text-gray-900 outline-none focus:border-blue-600 disabled:bg-gray-50"
              />

            </div>

            {/* Category */}
            <div>

              <label
                htmlFor="edit-equipment-category"
                className="mb-2 block text-sm font-medium text-gray-700"
              >
                Category
                <span className="ml-1 text-red-500">*</span>
              </label>

              <select
                id="edit-equipment-category"
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value)
                  setError('')
                }}
                required
                disabled={loading}
                className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm text-gray-700 outline-none focus:border-blue-600 disabled:bg-gray-50"
              >

                <option value="">
                  Select category
                </option>

                {categoryOptions.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}

              </select>

            </div>

            {/* Assigned Locker */}
            <div>

              <label
                htmlFor="edit-equipment-locker"
                className="mb-2 block text-sm font-medium text-gray-700"
              >
                Assigned Locker
                <span className="ml-1 text-red-500">*</span>
              </label>

              <select
                id="edit-equipment-locker"
                value={lockerId}
                onChange={(e) => {
                  setLockerId(e.target.value)
                  setError('')
                }}
                required
                disabled={loading || isBorrowed}
                className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 text-sm text-gray-700 outline-none focus:border-blue-600 disabled:cursor-not-allowed disabled:bg-gray-100"
              >

                <option value="">
                  Select locker
                </option>

                {!availableLockers.some(
                  (locker) =>
                    locker.id === equipment.locker_id
                ) && (
                  <option value={equipment.locker_id}>
                    Current assigned locker
                  </option>
                )}

                {availableLockers.map((locker) => (
                  <option
                    key={locker.id}
                    value={locker.id}
                  >
                    {locker.locker_code} — {locker.name}
                    {locker.status !== 'active'
                      ? ` (${locker.status})`
                      : ''}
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

              {/* Borrowed Equipment Warning */}
              {isBorrowed && (
                <div className="mt-3 flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-700">

                  <Info
                    size={18}
                    className="shrink-0"
                  />

                  <p>
                    This equipment is currently borrowed.
                    Its assigned locker cannot be changed
                    until it is returned.
                  </p>

                </div>
              )}

            </div>

            {/* Description */}
            <div>

              <label
                htmlFor="edit-equipment-description"
                className="mb-2 block text-sm font-medium text-gray-700"
              >
                Description

                <span className="ml-2 text-xs font-normal text-gray-400">
                  Optional
                </span>

              </label>

              <textarea
                id="edit-equipment-description"
                rows={3}
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value)
                  setError('')
                }}
                disabled={loading}
                placeholder="Enter additional equipment information..."
                className="w-full resize-none rounded-lg border border-gray-300 px-4 py-3 text-sm text-gray-900 outline-none focus:border-blue-600 disabled:bg-gray-50"
              />

            </div>

            {/* Current Status */}
            <div>

              <p className="mb-2 text-sm font-medium text-gray-700">
                Current Status
              </p>

              <div className="flex items-center justify-between rounded-lg border border-gray-200 bg-slate-50 px-4 py-3">

                <span className="text-sm text-gray-600">
                  Equipment Status
                </span>

                <span
                  className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${statusColor}`}
                >
                  {equipment.status}
                </span>

              </div>

              <p className="mt-1.5 text-xs text-gray-400">
                Use the Change Status action to update
                equipment status.
              </p>

            </div>

            {/* Information */}
            <div className="flex items-start gap-3 rounded-lg border border-blue-100 bg-blue-50 p-4">

              <Info
                size={20}
                className="shrink-0 text-blue-600"
              />

              <div>

                <p className="text-sm font-semibold text-blue-950">
                  Equipment Information
                </p>

                <p className="mt-1 text-xs leading-relaxed text-blue-700">
                  Updating equipment information will not
                  change its unique equipment ID, QR code,
                  or existing transaction history.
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
              disabled={loading || !hasChanges}
              className="flex items-center gap-2 rounded-lg bg-blue-950 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-blue-900 disabled:cursor-not-allowed disabled:opacity-50"
            >

              {loading ? (
                <>
                  <LoaderCircle
                    size={18}
                    className="animate-spin"
                  />
                  Saving...
                </>
              ) : (
                <>
                  <Save size={18} />
                  Save Changes
                </>
              )}

            </button>

          </div>

        </form>

      </div>

    </div>
  )
}
