
'use client'

import { useCallback, useEffect, useState } from 'react'
import {
  Users,
  UserCheck,
  UserX,
  Search,
  Plus,
  Pencil,
  KeyRound,
  AlertTriangle,
  X,
} from 'lucide-react'

import AddStaffModal from '@/components/admin/AddStaffModal'
import EditStaffModal from '@/components/admin/EditStaffModal'
import ResetPasswordModal from '@/components/admin/ResetPasswordModal'

type Staff = {
  id: string
  staff_id: string
  full_name: string
  phone: string | null
  role: string
  is_active: boolean
  created_at: string
}

// Shared function for retrieving staff records
async function getStaffRecords(
  signal?: AbortSignal
): Promise<Staff[]> {
  const response = await fetch('/api/admin/staff', {
    cache: 'no-store',
    signal,
  })

  const data = await response.json()

  if (!response.ok) {
    throw new Error(data.error || 'Failed to load staff')
  }

  return data.staff || []
}

export default function StaffManagementPage() {
  const [staff, setStaff] = useState<Staff[]>([])
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // Modal states
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [editingStaff, setEditingStaff] = useState<Staff | null>(null)
  const [resetPasswordStaff, setResetPasswordStaff] = useState<Staff | null>(null)
  const [statusStaff, setStatusStaff] = useState<Staff | null>(null)
  const [updatingStatus, setUpdatingStatus] = useState(false)
  const [statusError, setStatusError] = useState('')

  // Refresh staff records after user actions
  const fetchStaff = useCallback(async () => {
    setLoading(true)
    setError('')

    try {
      const records = await getStaffRecords()

      setStaff(records)

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to load staff'
      )
    } finally {
      setLoading(false)
    }
  }, [])

  // Load initial staff records
  useEffect(() => {
    const controller = new AbortController()

    async function loadInitialStaff() {
      try {
        const records = await getStaffRecords(
          controller.signal
        )

        if (!controller.signal.aborted) {
          setStaff(records)
        }

      } catch (err) {
        if (!controller.signal.aborted) {
          setError(
            err instanceof Error
              ? err.message
              : 'Failed to load staff'
          )
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    void loadInitialStaff()

    return () => {
      controller.abort()
    }
  }, [])

  // Handle successful staff creation
  function handleStaffCreated() {
    setIsAddModalOpen(false)
    setSuccess('Staff account created successfully!')
    fetchStaff()
  }

  // Handle successful staff update
  function handleStaffUpdated() {
    setEditingStaff(null)
    setSuccess('Staff information updated successfully!')
    fetchStaff()
  }

  // Handle successful password reset
  function handlePasswordReset() {
    setResetPasswordStaff(null)
    setSuccess('Staff password reset successfully!')
  }

  // Open account status confirmation
  function openStatusModal(person: Staff) {
    setSuccess('')
    setStatusError('')
    setStatusStaff(person)
  }

  // Activate or deactivate staff
  async function handleStatusChange() {
    if (!statusStaff || updatingStatus) return

    setUpdatingStatus(true)
    setStatusError('')

    try {
      const response = await fetch('/api/admin/staff', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          id: statusStaff.id,
          isActive: !statusStaff.is_active,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.error || 'Failed to update account status.'
        )
      }

      setSuccess(
        statusStaff.is_active
          ? 'Staff account deactivated successfully!'
          : 'Staff account activated successfully!'
      )

      setStatusStaff(null)
      await fetchStaff()

    } catch (err) {
      setStatusError(
        err instanceof Error
          ? err.message
          : 'Something went wrong. Please try again.'
      )
    } finally {
      setUpdatingStatus(false)
    }
  }

  // Automatically hide success message
  useEffect(() => {
    if (!success) return

    const timer = setTimeout(() => {
      setSuccess('')
    }, 5000)

    return () => clearTimeout(timer)
  }, [success])

  // Staff statistics
  const activeStaff = staff.filter(
    (person) => person.is_active
  ).length

  const inactiveStaff = staff.filter(
    (person) => !person.is_active
  ).length

  // Search and filter
  const filteredStaff = staff.filter((person) => {
    const searchTerm = search.trim().toLowerCase()

    const matchesSearch =
      person.full_name.toLowerCase().includes(searchTerm) ||
      person.staff_id.toLowerCase().includes(searchTerm)

    const matchesStatus =
      status === 'all' ||
      (status === 'active' && person.is_active) ||
      (status === 'inactive' && !person.is_active)

    return matchesSearch && matchesStatus
  })

  const stats = [
    {
      label: 'Total Staff',
      value: staff.length,
      icon: Users,
      color: 'bg-blue-100 text-blue-700',
    },
    {
      label: 'Active Staff',
      value: activeStaff,
      icon: UserCheck,
      color: 'bg-green-100 text-green-700',
    },
    {
      label: 'Inactive Staff',
      value: inactiveStaff,
      icon: UserX,
      color: 'bg-red-100 text-red-700',
    },
  ]

  return (
    <div className="space-y-6 p-6">

      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-blue-950">
            Staff Management
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            Manage staff accounts and access permissions.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setSuccess('')
            setIsAddModalOpen(true)
          }}
          className="flex items-center gap-2 rounded-lg bg-blue-950 px-4 py-3 text-sm font-medium text-white transition hover:bg-blue-900"
        >
          <Plus size={18} />
          Add Staff
        </button>
      </div>

      {/* Success Message */}
      {success && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700"
        >
          <UserCheck size={20} />
          {success}
        </div>
      )}

      {/* Statistics */}
      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl bg-white p-5 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm text-gray-500">
                {stat.label}
              </p>

              <div className={`rounded-lg p-3 ${stat.color}`}>
                <stat.icon size={22} />
              </div>
            </div>

            <p className="mt-3 text-3xl font-bold text-blue-950">
              {loading || error ? '—' : stat.value}
            </p>
          </div>
        ))}
      </div>

      {/* Error Message */}
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-600"
        >
          {error}
        </div>
      )}

      {/* Staff Table */}
      <div className="overflow-hidden rounded-xl bg-white shadow-sm">

        {/* Search and Filter */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-200 p-5">

          <div className="relative w-full max-w-sm">
            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />

            <input
              type="text"
              aria-label="Search staff"
              placeholder="Search staff name or ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-gray-300 py-2.5 pl-10 pr-4 text-sm text-gray-900 outline-none focus:border-blue-600"
            />
          </div>

          <select
            aria-label="Filter account status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm text-gray-700"
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>

        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">

            <thead className="bg-slate-50 text-gray-600">
              <tr>
                <th className="px-5 py-4">Staff ID</th>
                <th className="px-5 py-4">Full Name</th>
                <th className="px-5 py-4">Phone</th>
                <th className="px-5 py-4">Role</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">

              {loading ? (
                <tr>
                  <td colSpan={6} className="p-12 text-center text-gray-500">
                    Loading staff records...
                  </td>
                </tr>

              ) : error ? (
                <tr>
                  <td colSpan={6} className="p-12 text-center text-red-500">
                    Unable to load staff records.

                    <button
                      type="button"
                      onClick={fetchStaff}
                      className="mx-auto mt-3 block text-sm font-medium text-blue-700 hover:underline"
                    >
                      Try again
                    </button>
                  </td>
                </tr>

              ) : filteredStaff.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-12 text-center">
                    <Users
                      size={40}
                      className="mx-auto mb-3 text-gray-300"
                    />

                    <p className="font-medium text-gray-700">
                      No staff found
                    </p>

                    <p className="mt-1 text-sm text-gray-400">
                      {search || status !== 'all'
                        ? 'Try changing your search or filter.'
                        : 'Staff accounts will appear here.'}
                    </p>
                  </td>
                </tr>

              ) : (
                filteredStaff.map((person) => (
                  <tr key={person.id} className="hover:bg-slate-50">

                    <td className="px-5 py-4 font-medium text-blue-950">
                      {person.staff_id}
                    </td>

                    <td className="px-5 py-4 text-gray-700">
                      {person.full_name}
                    </td>

                    <td className="px-5 py-4 text-gray-600">
                      {person.phone || '—'}
                    </td>

                    <td className="px-5 py-4 capitalize text-gray-600">
                      {person.role}
                    </td>

                    <td className="px-5 py-4">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-medium ${
                          person.is_active
                            ? 'bg-green-100 text-green-700'
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {person.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>

                    {/* Staff Actions */}
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">

                        {/* Edit Staff */}
                        <button
                          type="button"
                          title="Edit staff"
                          aria-label={`Edit ${person.full_name}`}
                          onClick={() => {
                            setSuccess('')
                            setEditingStaff(person)
                          }}
                          className="rounded-lg bg-blue-50 p-2 text-blue-600 transition hover:bg-blue-100"
                        >
                          <Pencil size={17} />
                        </button>

                        {/* Reset Password */}
                        <button
                          type="button"
                          title="Reset Password"
                          aria-label={`Reset password for ${person.staff_id}`}
                          onClick={() => {
                            setSuccess('')
                            setResetPasswordStaff(person)
                          }}
                          className="rounded-lg bg-amber-50 p-2 text-amber-600 transition hover:bg-amber-100"
                        >
                          <KeyRound size={17} />
                        </button>

                        {/* Activate / Deactivate */}
                        <button
                          type="button"
                          title={
                            person.is_active
                              ? 'Deactivate staff'
                              : 'Activate staff'
                          }
                          aria-label={`${
                            person.is_active
                              ? 'Deactivate'
                              : 'Activate'
                          } ${person.full_name}`}
                          onClick={() => openStatusModal(person)}
                          className={`rounded-lg p-2 transition ${
                            person.is_active
                              ? 'bg-red-50 text-red-600 hover:bg-red-100'
                              : 'bg-green-50 text-green-600 hover:bg-green-100'
                          }`}
                        >
                          {person.is_active ? (
                            <UserX size={17} />
                          ) : (
                            <UserCheck size={17} />
                          )}
                        </button>

                      </div>
                    </td>

                  </tr>
                ))
              )}

            </tbody>
          </table>
        </div>

        {/* Table Footer */}
        <div className="border-t border-gray-200 px-5 py-4 text-xs text-gray-500">
          Showing {filteredStaff.length} of {staff.length} staff
        </div>

      </div>

      {/* Add Staff Modal */}
      <AddStaffModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSuccess={handleStaffCreated}
      />

      {/* Edit Staff Modal */}
      {editingStaff && (
        <EditStaffModal
          key={editingStaff.id}
          staff={editingStaff}
          onClose={() => setEditingStaff(null)}
          onSuccess={handleStaffUpdated}
        />
      )}

      {/* Reset Password Modal */}
      {resetPasswordStaff && (
        <ResetPasswordModal
          key={resetPasswordStaff.id}
          staff={resetPasswordStaff}
          onClose={() => setResetPasswordStaff(null)}
          onSuccess={handlePasswordReset}
        />
      )}

      {/* Account Status Confirmation Modal */}
      {statusStaff && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="status-modal-title"
            className="w-full max-w-md rounded-2xl bg-white shadow-xl"
          >

            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-gray-200 p-6">

              <div
                className={`rounded-xl p-3 ${
                  statusStaff.is_active
                    ? 'bg-red-100 text-red-600'
                    : 'bg-green-100 text-green-600'
                }`}
              >
                {statusStaff.is_active ? (
                  <AlertTriangle size={24} />
                ) : (
                  <UserCheck size={24} />
                )}
              </div>

              <button
                type="button"
                disabled={updatingStatus}
                onClick={() => setStatusStaff(null)}
                aria-label="Close confirmation"
                className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 disabled:opacity-50"
              >
                <X size={20} />
              </button>

            </div>

            {/* Modal Content */}
            <div className="space-y-4 p-6">

              <h2
                id="status-modal-title"
                className="text-xl font-bold text-blue-950"
              >
                {statusStaff.is_active
                  ? 'Deactivate Staff'
                  : 'Activate Staff'}
              </h2>

              <p className="text-sm leading-relaxed text-gray-600">
                Are you sure you want to{' '}
                {statusStaff.is_active
                  ? 'deactivate'
                  : 'activate'}{' '}
                <strong>{statusStaff.full_name}</strong>?
              </p>

              <div className="rounded-lg bg-slate-50 p-4 text-sm">

                <p className="text-gray-500">
                  Staff ID
                </p>

                <p className="mt-1 font-semibold text-blue-950">
                  {statusStaff.staff_id}
                </p>

              </div>

              <div
                className={`rounded-lg p-3 text-sm ${
                  statusStaff.is_active
                    ? 'bg-red-50 text-red-700'
                    : 'bg-green-50 text-green-700'
                }`}
              >
                {statusStaff.is_active
                  ? 'This account will be marked inactive and blocked from signing in through OfficeLocker. Existing records will be preserved.'
                  : 'This account will be marked active and allowed to sign in again.'}
              </div>

              {statusError && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600"
                >
                  {statusError}
                </div>
              )}

            </div>

            {/* Modal Footer */}
            <div className="flex justify-end gap-3 border-t border-gray-200 p-6">

              <button
                type="button"
                disabled={updatingStatus}
                onClick={() => setStatusStaff(null)}
                className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={updatingStatus}
                onClick={handleStatusChange}
                className={`flex items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-medium text-white disabled:opacity-50 ${
                  statusStaff.is_active
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-green-600 hover:bg-green-700'
                }`}
              >
                {updatingStatus
                  ? 'Updating...'
                  : statusStaff.is_active
                    ? 'Deactivate'
                    : 'Activate'}
              </button>

            </div>

          </div>

        </div>
      )}

    </div>
  )
}
