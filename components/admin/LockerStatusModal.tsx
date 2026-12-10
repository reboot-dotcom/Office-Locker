
'use client'

import { useState, type FormEvent } from 'react'
import {
  RefreshCw,
  CircleCheck,
  CircleX,
  Wrench,
  AlertTriangle,
  X,
} from 'lucide-react'

type LockerStatus = 'active' | 'inactive' | 'maintenance'

type Locker = {
  id: string
  locker_code: string
  name: string
  status: LockerStatus
  item_count: number
}

type ChangeLockerStatusModalProps = {
  locker: Locker
  onClose: () => void
  onSuccess: (message: string) => void
}

const statusOptions = [
  {
    value: 'active',
    label: 'Active',
    description: 'Available for normal operation.',
    icon: CircleCheck,
    color: 'bg-green-100 text-green-700',
    selected: 'border-green-500 bg-green-50',
  },
  {
    value: 'inactive',
    label: 'Inactive',
    description: 'Temporarily unavailable for use.',
    icon: CircleX,
    color: 'bg-red-100 text-red-700',
    selected: 'border-red-500 bg-red-50',
  },
  {
    value: 'maintenance',
    label: 'Maintenance',
    description: 'Undergoing maintenance or inspection.',
    icon: Wrench,
    color: 'bg-amber-100 text-amber-700',
    selected: 'border-amber-500 bg-amber-50',
  },
] as const

export default function ChangeLockerStatusModal({
  locker,
  onClose,
  onSuccess,
}: ChangeLockerStatusModalProps) {
  const [status, setStatus] = useState<LockerStatus>(
    locker.status
  )

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const hasChanges = status !== locker.status

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()

    if (loading || !hasChanges) return

    setLoading(true)
    setError('')

    try {
      const response = await fetch('/api/admin/lockers', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          id: locker.id,
          status,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.error || 'Failed to update locker status.'
        )
      }

      onSuccess(
        data.activity_logged === false
          ? 'Locker status updated, but activity logging failed.'
          : data.message || 'Locker status updated successfully!'
      )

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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="change-status-title"
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-xl"
      >

        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-gray-200 p-6">

          <div className="flex items-center gap-3">

            <div className="rounded-xl bg-amber-100 p-3 text-amber-700">
              <RefreshCw size={24} />
            </div>

            <div>
              <h2
                id="change-status-title"
                className="text-xl font-bold text-blue-950"
              >
                Change Locker Status
              </h2>

              <p className="mt-1 text-sm text-gray-500">
                Manage locker availability.
              </p>
            </div>

          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            aria-label="Close modal"
            className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 disabled:opacity-50"
          >
            <X size={20} />
          </button>

        </div>

        <form onSubmit={handleSubmit}>

          <div className="space-y-5 p-6">

            {/* Locker Information */}
            <div className="rounded-xl bg-slate-50 p-4">

              <div className="grid grid-cols-2 gap-4 text-sm">

                <div>
                  <p className="text-gray-500">Locker Code</p>
                  <p className="mt-1 font-semibold text-blue-950">
                    {locker.locker_code}
                  </p>
                </div>

                <div>
                  <p className="text-gray-500">Locker Name</p>
                  <p className="mt-1 font-semibold text-blue-950">
                    {locker.name}
                  </p>
                </div>

                <div>
                  <p className="text-gray-500">Current Status</p>
                  <p className="mt-1 font-semibold capitalize text-blue-950">
                    {locker.status}
                  </p>
                </div>

                <div>
                  <p className="text-gray-500">Equipment</p>
                  <p className="mt-1 font-semibold text-blue-950">
                    {locker.item_count} items
                  </p>
                </div>

              </div>

            </div>

            {/* Status Selection */}
            <fieldset disabled={loading}>

              <legend className="mb-3 text-sm font-medium text-gray-700">
                Select New Status
              </legend>

              <div className="space-y-3">

                {statusOptions.map((option) => {
                  const Icon = option.icon

                  return (
                    <label
                      key={option.value}
                      className={`flex cursor-pointer items-center gap-3 rounded-xl border p-4 transition ${
                        status === option.value
                          ? option.selected
                          : 'border-gray-200 hover:bg-gray-50'
                      }`}
                    >

                      <input
                        type="radio"
                        name="locker-status"
                        value={option.value}
                        checked={status === option.value}
                        onChange={() => {
                          setStatus(option.value)
                          setError('')
                        }}
                        className="accent-blue-950"
                      />

                      <div className={`rounded-lg p-2.5 ${option.color}`}>
                        <Icon size={20} />
                      </div>

                      <div className="flex-1">

                        <p className="text-sm font-semibold text-gray-800">
                          {option.label}

                          {locker.status === option.value && (
                            <span className="ml-2 text-xs font-normal text-gray-500">
                              (Current)
                            </span>
                          )}
                        </p>

                        <p className="mt-1 text-xs text-gray-500">
                          {option.description}
                        </p>

                      </div>

                    </label>
                  )
                })}

              </div>

            </fieldset>

            {/* Equipment Warning */}
            {hasChanges &&
              status !== 'active' &&
              locker.item_count > 0 && (
                <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-700">

                  <AlertTriangle
                    size={20}
                    className="mt-0.5 shrink-0"
                  />

                  <div>
                    <p className="font-semibold">
                      Equipment assigned to this locker
                    </p>

                    <p className="mt-1">
                      This locker contains {locker.item_count} assigned
                      equipment records. Changing its status will not
                      remove or relocate them.
                    </p>
                  </div>

                </div>
              )}

            {/* Status Confirmation */}
            {hasChanges && (
              <div className="rounded-lg bg-slate-50 p-3 text-sm text-gray-600">
                Change status from{' '}
                <strong className="capitalize">
                  {locker.status}
                </strong>
                {' '}to{' '}
                <strong className="capitalize">
                  {status}
                </strong>
                ?
              </div>
            )}

            {/* Error Message */}
            {error && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600"
              >
                {error}
              </div>
            )}

          </div>

          {/* Modal Footer */}
          <div className="flex justify-end gap-3 border-t border-gray-200 p-6">

            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={loading || !hasChanges}
              className="flex items-center gap-2 rounded-lg bg-blue-950 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-900 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw size={17} />

              {loading ? 'Updating...' : 'Update Status'}
            </button>

          </div>

        </form>

      </div>

    </div>
  )
}
