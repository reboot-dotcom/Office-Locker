
'use client'

import { useState, type FormEvent } from 'react'
import { Archive, Plus, X } from 'lucide-react'

type AddLockerModalProps = {
  isOpen: boolean
  onClose: () => void
  onSuccess: (message: string) => void
}

export default function AddLockerModal({
  isOpen,
  onClose,
  onSuccess,
}: AddLockerModalProps) {
  const [name, setName] = useState('')
  const [location, setLocation] = useState('')
  const [description, setDescription] = useState('')
  const [status, setStatus] = useState('active')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  function resetForm() {
    setName('')
    setLocation('')
    setDescription('')
    setStatus('active')
    setError('')
  }

  function handleClose() {
    if (loading) return

    resetForm()
    onClose()
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()

    if (loading) return

    setError('')

    if (!name.trim() || !location.trim()) {
      setError('Please complete all required fields.')
      return
    }

    setLoading(true)

    try {
      const response = await fetch('/api/admin/lockers', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: name.trim(),
          location: location.trim(),
          description: description.trim() || null,
          status,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.error || 'Failed to create locker.'
        )
      }

      resetForm()

      onSuccess(
        data.activity_logged === false
          ? 'Locker created, but activity logging failed.'
          : 'Locker created successfully!'
      )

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

  const inputClass =
    'w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm text-gray-900 outline-none focus:border-blue-600 disabled:bg-gray-100'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-locker-title"
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-xl"
      >

        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-gray-200 p-6">

          <div className="flex items-center gap-3">

            <div className="rounded-xl bg-blue-100 p-3 text-blue-700">
              <Archive size={24} />
            </div>

            <div>
              <h2
                id="add-locker-title"
                className="text-xl font-bold text-blue-950"
              >
                Add New Locker
              </h2>

              <p className="mt-1 text-sm text-gray-500">
                Register a new office locker.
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

        <form onSubmit={handleSubmit}>

          {/* Modal Content */}
          <div className="space-y-5 p-6">

            {/* Locker Code */}
            <div>
              <label
                htmlFor="locker-code"
                className="mb-2 block text-sm font-medium text-gray-700"
              >
                Locker Code
              </label>

              <input
                id="locker-code"
                type="text"
                value="Automatically generated"
                disabled
                className="w-full rounded-lg border border-gray-200 bg-slate-100 px-4 py-2.5 text-sm text-gray-500"
              />

              <p className="mt-1.5 text-xs text-gray-400">
                A unique locker code will be generated automatically.
              </p>
            </div>

            {/* Locker Name */}
            <div>
              <label
                htmlFor="locker-name"
                className="mb-2 block text-sm font-medium text-gray-700"
              >
                Locker Name
                <span className="ml-1 text-red-500">*</span>
              </label>

              <input
                id="locker-name"
                type="text"
                placeholder="e.g. Locker A"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={100}
                required
                disabled={loading}
                className={inputClass}
              />
            </div>

            {/* Location */}
            <div>
              <label
                htmlFor="locker-location"
                className="mb-2 block text-sm font-medium text-gray-700"
              >
                Location
                <span className="ml-1 text-red-500">*</span>
              </label>

              <input
                id="locker-location"
                type="text"
                placeholder="e.g. Main Office, Level 2"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                maxLength={200}
                required
                disabled={loading}
                className={inputClass}
              />
            </div>

            {/* Description */}
            <div>
              <label
                htmlFor="locker-description"
                className="mb-2 block text-sm font-medium text-gray-700"
              >
                Description
                <span className="ml-2 text-xs font-normal text-gray-400">
                  Optional
                </span>
              </label>

              <textarea
                id="locker-description"
                placeholder="Enter additional locker information..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                maxLength={1000}
                disabled={loading}
                className={`${inputClass} resize-none`}
              />

              <p className="mt-1 text-right text-xs text-gray-400">
                {description.length}/1000
              </p>
            </div>

            {/* Locker Status */}
            <div>
              <label
                htmlFor="locker-status"
                className="mb-2 block text-sm font-medium text-gray-700"
              >
                Locker Status
              </label>

              <select
                id="locker-status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                disabled={loading}
                className={inputClass}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="maintenance">Maintenance</option>
              </select>
            </div>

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
              onClick={handleClose}
              disabled={loading}
              className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-2 rounded-lg bg-blue-950 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-900 disabled:opacity-50"
            >
              <Plus size={18} />

              {loading ? 'Creating...' : 'Create Locker'}
            </button>

          </div>

        </form>

      </div>

    </div>
  )
}
