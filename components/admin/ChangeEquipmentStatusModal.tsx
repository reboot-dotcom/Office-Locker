
'use client'

import { useState } from 'react'
import type { FormEvent } from 'react'

import {
  X,
  RefreshCw,
  CheckCircle2,
  Wrench,
  Package,
  AlertTriangle,
  Info,
  LoaderCircle,
} from 'lucide-react'

// ==========================================
// Types
// ==========================================

type EquipmentStatus =
  | 'available'
  | 'maintenance'

type Equipment = {
  id: string
  item_code: string
  name: string
  status: string
}

type ChangeEquipmentStatusModalProps = {
  equipment: Equipment
  onClose: () => void
  onSuccess: () => void
}

// ==========================================
// Status configuration
// ==========================================

const statusOptions = [
  {
    value: 'available' as const,
    label: 'Available',
    description:
      'Equipment is ready to be borrowed by staff.',
    icon: CheckCircle2,
    color: 'bg-green-100 text-green-700',
    selectedColor:
      'border-green-500 bg-green-50',
  },
  {
    value: 'maintenance' as const,
    label: 'Maintenance',
    description:
      'Equipment is temporarily unavailable for borrowing.',
    icon: Wrench,
    color: 'bg-amber-100 text-amber-700',
    selectedColor:
      'border-amber-500 bg-amber-50',
  },
]

function getStatusColor(status: string) {
  switch (status) {
    case 'available':
      return 'bg-green-100 text-green-700'

    case 'borrowed':
      return 'bg-blue-100 text-blue-700'

    case 'maintenance':
      return 'bg-amber-100 text-amber-700'

    default:
      return 'bg-gray-100 text-gray-700'
  }
}

// ==========================================
// Change Equipment Status Modal
// ==========================================

export default function ChangeEquipmentStatusModal({
  equipment,
  onClose,
  onSuccess,
}: ChangeEquipmentStatusModalProps) {

  const [status, setStatus] =
    useState<EquipmentStatus | ''>(
      equipment.status === 'available' ||
      equipment.status === 'maintenance'
        ? equipment.status
        : ''
    )

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const isBorrowed =
    equipment.status === 'borrowed'

  const canChangeStatus =
    equipment.status === 'available' ||
    equipment.status === 'maintenance'

  const hasChanges =
    status !== '' &&
    status !== equipment.status

  // ==========================================
  // Close modal
  // ==========================================

  function handleClose() {
    if (loading) return

    onClose()
  }

  // ==========================================
  // Submit status update
  // ==========================================

  async function handleSubmit(
    e: FormEvent<HTMLFormElement>
  ) {
    e.preventDefault()

    if (loading) return

    setError('')

    if (!canChangeStatus) {
      setError(
        'This equipment status cannot be changed manually.'
      )
      return
    }

    if (
      status !== 'available' &&
      status !== 'maintenance'
    ) {
      setError('Please select a valid status.')
      return
    }

    if (!hasChanges) {
      setError('Please select a different status.')
      return
    }

    setLoading(true)

    try {
      const response = await fetch(
        '/api/admin/equipment',
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            id: equipment.id,
            status,
          }),
        }
      )

      const data = await response.json()

      if (!response.ok || data.success === false) {
        throw new Error(
          data.error ||
            'Failed to update equipment status.'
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
  // Modal UI
  // ==========================================

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="equipment-status-title"
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-xl"
      >

        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-gray-200 p-6">

          <div className="flex items-center gap-4">

            <div className="rounded-xl bg-amber-100 p-3 text-amber-700">
              <RefreshCw size={24} />
            </div>

            <div>

              <h2
                id="equipment-status-title"
                className="text-xl font-bold text-blue-950"
              >
                Change Equipment Status
              </h2>

              <p className="mt-1 text-sm text-gray-500">
                Manage equipment availability.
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

        {/* Status Form */}
        <form onSubmit={handleSubmit}>

          <div className="space-y-5 p-6">

            {/* Error Message */}
            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600"
              >
                {error}
              </div>
            )}

            {/* Equipment Information */}
            <div className="flex items-center gap-4 rounded-xl border border-gray-200 bg-slate-50 p-4">

              <div className="rounded-lg bg-blue-100 p-3 text-blue-700">
                <Package size={24} />
              </div>

              <div className="min-w-0 flex-1">

                <p className="font-semibold text-blue-950">
                  {equipment.name}
                </p>

                <p className="mt-1 text-sm text-gray-500">
                  {equipment.item_code}
                </p>

              </div>

              <span
                className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${
                  getStatusColor(equipment.status)
                }`}
              >
                {equipment.status}
              </span>

            </div>

            {/* Current Status */}
            <div>

              <p className="mb-2 text-sm font-medium text-gray-500">
                Current Status
              </p>

              <span
                className={`inline-flex rounded-full px-3 py-1.5 text-sm font-medium capitalize ${
                  getStatusColor(equipment.status)
                }`}
              >
                {equipment.status}
              </span>

            </div>

            {/* Borrowed Equipment Warning */}
            {isBorrowed ? (

              <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4">

                <AlertTriangle
                  size={22}
                  className="shrink-0 text-amber-600"
                />

                <div>

                  <p className="text-sm font-semibold text-amber-800">
                    Equipment Currently Borrowed
                  </p>

                  <p className="mt-2 text-sm leading-relaxed text-amber-700">
                    This equipment is currently borrowed
                    by a staff member. Its status cannot
                    be changed manually until the
                    equipment has been returned.
                  </p>

                </div>

              </div>

            ) : !canChangeStatus ? (

              <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-700">
                This equipment status cannot be
                changed manually.
              </div>

            ) : (

              <>
                {/* New Status Options */}
                <fieldset disabled={loading}>

                  <legend className="mb-3 text-sm font-medium text-gray-700">
                    Select New Status
                  </legend>

                  <div className="space-y-3">

                    {statusOptions.map((option) => {
                      const StatusIcon = option.icon
                      const isSelected =
                        status === option.value

                      return (
                        <label
                          key={option.value}
                          className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition ${
                            isSelected
                              ? option.selectedColor
                              : 'border-gray-200 hover:bg-gray-50'
                          }`}
                        >

                          <div
                            className={`rounded-lg p-3 ${option.color}`}
                          >
                            <StatusIcon size={22} />
                          </div>

                          <div className="flex-1">

                            <p className="text-sm font-semibold text-gray-800">
                              {option.label}
                            </p>

                            <p className="mt-1 text-xs leading-relaxed text-gray-500">
                              {option.description}
                            </p>

                          </div>

                          <input
                            type="radio"
                            name="equipment-status"
                            value={option.value}
                            checked={isSelected}
                            onChange={() => {
                              setStatus(option.value)
                              setError('')
                            }}
                            className="h-4 w-4 accent-blue-950"
                          />

                        </label>
                      )
                    })}

                  </div>

                </fieldset>

                {/* Maintenance Warning */}
                {status === 'maintenance' &&
                  hasChanges && (

                  <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4">

                    <AlertTriangle
                      size={20}
                      className="shrink-0 text-amber-600"
                    />

                    <div>

                      <p className="text-sm font-semibold text-amber-800">
                        Maintenance Notice
                      </p>

                      <p className="mt-1 text-xs leading-relaxed text-amber-700">
                        This equipment will become
                        unavailable for borrowing until
                        its status is changed back to
                        Available.
                      </p>

                    </div>

                  </div>

                )}

                {/* Available Notice */}
                {status === 'available' &&
                  hasChanges && (

                  <div className="flex items-start gap-3 rounded-lg border border-green-200 bg-green-50 p-4">

                    <CheckCircle2
                      size={20}
                      className="shrink-0 text-green-600"
                    />

                    <div>

                      <p className="text-sm font-semibold text-green-800">
                        Equipment Availability
                      </p>

                      <p className="mt-1 text-xs leading-relaxed text-green-700">
                        This equipment will be marked
                        as available. Staff can borrow
                        it when its assigned locker
                        is also active.
                      </p>

                    </div>

                  </div>

                )}

              </>

            )}

            {/* Activity Log Information */}
            <div className="flex items-start gap-3 rounded-lg border border-blue-100 bg-blue-50 p-4">

              <Info
                size={20}
                className="shrink-0 text-blue-600"
              />

              <p className="text-xs leading-relaxed text-blue-700">
                Changing equipment status does not
                modify its equipment ID, QR code,
                assigned locker, or transaction history.
              </p>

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
              {canChangeStatus ? 'Cancel' : 'Close'}
            </button>

            {canChangeStatus && (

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
                    Updating...
                  </>
                ) : (
                  <>
                    <RefreshCw size={18} />
                    Update Status
                  </>
                )}

              </button>

            )}

          </div>

        </form>

      </div>

    </div>
  )
}
