
'use client'

import { useCallback, useEffect, useState } from 'react'

import {
  Archive,
  CircleCheck,
  CircleX,
  Wrench,
  Search,
  Plus,
  MapPin,
  Package,
  RefreshCw,
  CheckCircle,
  AlertTriangle,
  Pencil,
} from 'lucide-react'

import AddLockerModal from '@/components/admin/AddLockerModal'
import EditLockerModal from '@/components/admin/EditLockerModal'
import ChangeLockerStatusModal from '@/components/admin/ChangeLockerStatusModal'

// ==========================================
// Types
// ==========================================

type LockerStatus = 'active' | 'inactive' | 'maintenance'

type Locker = {
  id: string
  locker_code: string
  name: string
  location: string
  description: string | null
  status: LockerStatus
  created_at: string
  item_count: number
}

// ==========================================
// Status Configuration
// ==========================================

const statusConfig = {
  active: {
    label: 'Active',
    color: 'bg-green-100 text-green-700',
  },
  inactive: {
    label: 'Inactive',
    color: 'bg-red-100 text-red-700',
  },
  maintenance: {
    label: 'Maintenance',
    color: 'bg-amber-100 text-amber-700',
  },
}

// ==========================================
// Locker Management Page
// ==========================================

export default function LockerManagementPage() {
  const [lockers, setLockers] = useState<Locker[]>([])
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // Modal states
  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [editingLocker, setEditingLocker] = useState<Locker | null>(null)
  const [statusLocker, setStatusLocker] = useState<Locker | null>(null)

  // ==========================================
  // Retrieve Locker Records
  // ==========================================

  const fetchLockers = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const response = await fetch('/api/admin/lockers', {
          cache: 'no-store',
          signal,
        })

        const data = await response.json()

        if (!response.ok) {
          throw new Error(
            data.error || 'Failed to retrieve lockers.'
          )
        }

        if (signal?.aborted) return

        setLockers(data.lockers || [])
        setError('')

      } catch (err) {
        if (signal?.aborted) return

        setError(
          err instanceof Error
            ? err.message
            : 'Failed to retrieve lockers.'
        )
      } finally {
        if (!signal?.aborted) {
          setLoading(false)
        }
      }
    },
    []
  )

  // Initial page loading
  useEffect(() => {
    const controller = new AbortController()

    void fetchLockers(controller.signal)

    return () => controller.abort()
  }, [fetchLockers])

  // Refresh locker records
  function handleRefresh() {
    setLoading(true)
    setError('')
    void fetchLockers()
  }

  // ==========================================
  // Modal Success Handlers
  // ==========================================

  function handleLockerCreated(message: string) {
    setIsAddModalOpen(false)
    setSuccess(message)
    handleRefresh()
  }

  function handleLockerUpdated(message: string) {
    setEditingLocker(null)
    setSuccess(message)
    handleRefresh()
  }

  function handleStatusUpdated(message: string) {
    setStatusLocker(null)
    setSuccess(message)
    handleRefresh()
  }

  // Automatically hide success messages
  useEffect(() => {
    if (!success) return

    const timer = setTimeout(() => {
      setSuccess('')
    }, 5000)

    return () => clearTimeout(timer)
  }, [success])

  // ==========================================
  // Locker Statistics
  // ==========================================

  const activeLockers = lockers.filter(
    (locker) => locker.status === 'active'
  ).length

  const inactiveLockers = lockers.filter(
    (locker) => locker.status === 'inactive'
  ).length

  const maintenanceLockers = lockers.filter(
    (locker) => locker.status === 'maintenance'
  ).length

  const stats = [
    {
      label: 'Total Lockers',
      value: lockers.length,
      icon: Archive,
      color: 'bg-blue-100 text-blue-700',
    },
    {
      label: 'Active Lockers',
      value: activeLockers,
      icon: CircleCheck,
      color: 'bg-green-100 text-green-700',
    },
    {
      label: 'Inactive Lockers',
      value: inactiveLockers,
      icon: CircleX,
      color: 'bg-red-100 text-red-700',
    },
    {
      label: 'Under Maintenance',
      value: maintenanceLockers,
      icon: Wrench,
      color: 'bg-amber-100 text-amber-700',
    },
  ]

  // ==========================================
  // Search and Filter
  // ==========================================

  const filteredLockers = lockers.filter((locker) => {
    const searchTerm = search.trim().toLowerCase()

    const matchesSearch = [
      locker.locker_code,
      locker.name,
      locker.location,
      locker.description,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(searchTerm)

    const matchesStatus =
      status === 'all' || locker.status === status

    return matchesSearch && matchesStatus
  })

  const loggingWarning = success.includes(
    'activity logging failed'
  )

  // ==========================================
  // Page UI
  // ==========================================

  return (
    <div className="space-y-6 p-6">

      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>
          <h1 className="text-2xl font-bold text-blue-950">
            Locker Management
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            Manage office lockers and storage locations.
          </p>
        </div>

        <div className="flex items-center gap-3">

          <button
            type="button"
            onClick={handleRefresh}
            disabled={loading}
            title="Refresh lockers"
            aria-label="Refresh lockers"
            className="rounded-lg border border-gray-300 bg-white p-3 text-gray-600 hover:bg-gray-50 disabled:opacity-50"
          >
            <RefreshCw
              size={18}
              className={loading ? 'animate-spin' : ''}
            />
          </button>

          <button
            type="button"
            disabled={loading}
            onClick={() => {
              setSuccess('')
              setIsAddModalOpen(true)
            }}
            className="flex items-center gap-2 rounded-lg bg-blue-950 px-4 py-3 text-sm font-medium text-white transition hover:bg-blue-900 disabled:opacity-50"
          >
            <Plus size={18} />
            Add Locker
          </button>

        </div>

      </div>

      {/* Success or Warning Message */}
      {success && (
        <div
          role="status"
          className={`flex items-center gap-3 rounded-lg border p-4 text-sm ${
            loggingWarning
              ? 'border-amber-200 bg-amber-50 text-amber-700'
              : 'border-green-200 bg-green-50 text-green-700'
          }`}
        >
          {loggingWarning ? (
            <AlertTriangle size={20} />
          ) : (
            <CheckCircle size={20} />
          )}

          {success}
        </div>
      )}

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">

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

      {/* Locker Table */}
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
              aria-label="Search lockers"
              placeholder="Search locker name, ID or location..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-gray-300 py-2.5 pl-10 pr-4 text-sm text-gray-900 outline-none focus:border-blue-600"
            />

          </div>

          <select
            aria-label="Filter locker status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm text-gray-700"
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
            <option value="maintenance">Maintenance</option>
          </select>

        </div>

        {/* Table */}
        <div className="overflow-x-auto">

          <table className="w-full text-left text-sm">

            <thead className="bg-slate-50 text-gray-600">
              <tr>
                <th className="px-5 py-4">Locker ID</th>
                <th className="px-5 py-4">Locker Name</th>
                <th className="px-5 py-4">Location</th>
                <th className="px-5 py-4">Description</th>
                <th className="px-5 py-4">Equipment</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">

              {loading ? (

                <tr>
                  <td
                    colSpan={7}
                    className="p-12 text-center text-gray-500"
                  >
                    Loading locker records...
                  </td>
                </tr>

              ) : error ? (

                <tr>
                  <td
                    colSpan={7}
                    className="p-12 text-center text-red-500"
                  >
                    Unable to load locker records.

                    <button
                      type="button"
                      onClick={handleRefresh}
                      className="mx-auto mt-3 block text-sm font-medium text-blue-700 hover:underline"
                    >
                      Try again
                    </button>
                  </td>
                </tr>

              ) : filteredLockers.length === 0 ? (

                <tr>
                  <td colSpan={7} className="p-12 text-center">

                    <Archive
                      size={40}
                      className="mx-auto mb-3 text-gray-300"
                    />

                    <p className="font-medium text-gray-700">
                      No lockers found
                    </p>

                    <p className="mt-1 text-sm text-gray-400">
                      {search || status !== 'all'
                        ? 'Try changing your search or filter.'
                        : 'Registered lockers will appear here.'}
                    </p>

                    {!search && status === 'all' && (
                      <button
                        type="button"
                        onClick={() => {
                          setSuccess('')
                          setIsAddModalOpen(true)
                        }}
                        className="mx-auto mt-4 flex items-center gap-2 rounded-lg bg-blue-950 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-900"
                      >
                        <Plus size={16} />
                        Add First Locker
                      </button>
                    )}

                  </td>
                </tr>

              ) : (

                filteredLockers.map((locker) => (
                  <tr
                    key={locker.id}
                    className="hover:bg-slate-50"
                  >

                    {/* Locker ID */}
                    <td className="px-5 py-4">

                      <div className="flex items-center gap-3">

                        <div className="rounded-lg bg-blue-50 p-2.5 text-blue-700">
                          <Archive size={18} />
                        </div>

                        <span className="font-medium text-blue-950">
                          {locker.locker_code}
                        </span>

                      </div>

                    </td>

                    {/* Locker Name */}
                    <td className="px-5 py-4 font-medium text-gray-700">
                      {locker.name}
                    </td>

                    {/* Location */}
                    <td className="px-5 py-4">

                      <div className="flex items-center gap-2 text-gray-600">
                        <MapPin
                          size={16}
                          className="shrink-0 text-gray-400"
                        />
                        {locker.location}
                      </div>

                    </td>

                    {/* Description */}
                    <td className="max-w-xs px-5 py-4 text-gray-600">
                      <p className="wrap-break-word">
                        {locker.description || '—'}
                      </p>
                    </td>

                    {/* Equipment Count */}
                    <td className="px-5 py-4">

                      <div className="flex items-center gap-2 text-gray-600">

                        <Package
                          size={16}
                          className="text-gray-400"
                        />

                        <span>
                          {locker.item_count}
                          {' '}
                          {locker.item_count === 1
                            ? 'item'
                            : 'items'}
                        </span>

                      </div>

                    </td>

                    {/* Locker Status */}
                    <td className="px-5 py-4">

                      <span
                        className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${
                          statusConfig[locker.status].color
                        }`}
                      >
                        {statusConfig[locker.status].label}
                      </span>

                    </td>

                    {/* Locker Actions */}
                    <td className="px-5 py-4">

                      <div className="flex items-center gap-2">

                        {/* Edit Locker */}
                        <button
                          type="button"
                          title="Edit locker"
                          aria-label={`Edit ${locker.locker_code}`}
                          onClick={() => {
                            setSuccess('')
                            setEditingLocker(locker)
                          }}
                          className="rounded-lg bg-blue-50 p-2 text-blue-600 transition hover:bg-blue-100"
                        >
                          <Pencil size={17} />
                        </button>

                        {/* Change Locker Status */}
                        <button
                          type="button"
                          title="Change locker status"
                          aria-label={`Change status for ${locker.locker_code}`}
                          onClick={() => {
                            setSuccess('')
                            setStatusLocker(locker)
                          }}
                          className="rounded-lg bg-amber-50 p-2 text-amber-600 transition hover:bg-amber-100"
                        >
                          <RefreshCw size={17} />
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
          Showing {loading || error ? 0 : filteredLockers.length}
          {' '}of {lockers.length} lockers
        </div>

      </div>

      {/* Add Locker Modal */}
      <AddLockerModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSuccess={handleLockerCreated}
      />

      {/* Edit Locker Modal */}
      {editingLocker && (
        <EditLockerModal
          key={editingLocker.id}
          locker={editingLocker}
          onClose={() => setEditingLocker(null)}
          onSuccess={handleLockerUpdated}
        />
      )}

      {/* Change Locker Status Modal */}
      {statusLocker && (
        <ChangeLockerStatusModal
          key={statusLocker.id}
          locker={statusLocker}
          onClose={() => setStatusLocker(null)}
          onSuccess={handleStatusUpdated}
        />
      )}

    </div>
  )
}
