'use client'

import { useCallback, useEffect, useState } from 'react'

import {
  Package,
  CheckCircle2,
  ArrowLeftRight,
  Wrench,
  Search,
  Plus,
  Pencil,
  RefreshCw,
  QrCode,
  Archive,
  MapPin,
  AlertTriangle,
  BatteryCharging,
} from 'lucide-react'

import AddEquipmentModal from '@/components/admin/AddEquipmentModal'
import EditEquipmentModal from '@/components/admin/EditEquipmentModal'
import ChangeEquipmentStatusModal from '@/components/admin/ChangeEquipmentStatusModal'
import EquipmentQRModal from '@/components/admin/EquipmentQRModal'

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
  locker_id: string
  item_code: string
  name: string
  description: string | null
  category: string | null
  qr_code: string
  status: string
  created_at: string
  locker?: Locker | null
}

// ==========================================
// Dummy AutoCharge Configuration
// ==========================================

const dummyChargingLevels: Record<string, number> = {
  EQP002: 65,
  EQP003: 85,
}

// ==========================================
// Status configuration
// ==========================================

const statusConfig = {
  available: {
    label: 'Available',
    color: 'bg-green-100 text-green-700',
  },
  borrowed: {
    label: 'Borrowed',
    color: 'bg-blue-100 text-blue-700',
  },
  maintenance: {
    label: 'Maintenance',
    color: 'bg-amber-100 text-amber-700',
  },
}

function getStatusConfig(status: string) {
  return (
    statusConfig[status as keyof typeof statusConfig] || {
      label: status,
      color: 'bg-gray-100 text-gray-700',
    }
  )
}

// ==========================================
// Equipment Management Page
// ==========================================

export default function EquipmentManagementPage() {
  const [equipment, setEquipment] =
    useState<Equipment[]>([])

  const [lockers, setLockers] =
    useState<Locker[]>([])

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [lockerFilter, setLockerFilter] = useState('all')

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  // Modal states
  const [isAddModalOpen, setIsAddModalOpen] =
    useState(false)

  const [editingEquipment, setEditingEquipment] =
    useState<Equipment | null>(null)

  const [statusEquipment, setStatusEquipment] =
    useState<Equipment | null>(null)

  const [qrEquipment, setQrEquipment] =
    useState<Equipment | null>(null)

  // ==========================================
  // Retrieve equipment records
  // ==========================================

  const fetchEquipment = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const response = await fetch(
          '/api/admin/equipment',
          {
            cache: 'no-store',
            signal,
          }
        )

        const data = await response.json()

        if (!response.ok || data.success === false) {
          throw new Error(
            data.error ||
              'Failed to retrieve equipment records.'
          )
        }

        if (signal?.aborted) return

        setEquipment(data.equipment || [])
        setLockers(data.lockers || [])
        setError('')
      } catch (err) {
        if (signal?.aborted) return

        setError(
          err instanceof Error
            ? err.message
            : 'Failed to retrieve equipment records.'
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

    const timer = setTimeout(() => {
      if (!controller.signal.aborted) {
        void fetchEquipment(controller.signal)
      }
    }, 0)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [fetchEquipment])

  // ==========================================
  // Refresh equipment
  // ==========================================

  function handleRefresh() {
    setLoading(true)
    setError('')
    void fetchEquipment()
  }

  // ==========================================
  // Modal success handlers
  // ==========================================

  function handleEquipmentCreated() {
    setIsAddModalOpen(false)
    setSuccess('Equipment registered successfully!')
    handleRefresh()
  }

  function handleEquipmentUpdated() {
    setEditingEquipment(null)
    setSuccess('Equipment information updated successfully!')
    handleRefresh()
  }

  function handleStatusChanged() {
    setStatusEquipment(null)
    setSuccess('Equipment status updated successfully!')
    handleRefresh()
  }

  // Automatically hide success message
  useEffect(() => {
    if (!success) return

    const timer = setTimeout(() => {
      setSuccess('')
    }, 5000)

    return () => clearTimeout(timer)
  }, [success])

  // ==========================================
  // Equipment statistics
  // ==========================================

  const availableEquipment = equipment.filter(
    (item) => item.status === 'available'
  ).length

  const borrowedEquipment = equipment.filter(
    (item) => item.status === 'borrowed'
  ).length

  const maintenanceEquipment = equipment.filter(
    (item) => item.status === 'maintenance'
  ).length

  const stats = [
    {
      label: 'Total Equipment',
      value: equipment.length,
      icon: Package,
      color: 'bg-blue-100 text-blue-700',
    },
    {
      label: 'Available Equipment',
      value: availableEquipment,
      icon: CheckCircle2,
      color: 'bg-green-100 text-green-700',
    },
    {
      label: 'Borrowed Equipment',
      value: borrowedEquipment,
      icon: ArrowLeftRight,
      color: 'bg-purple-100 text-purple-700',
    },
    {
      label: 'Under Maintenance',
      value: maintenanceEquipment,
      icon: Wrench,
      color: 'bg-amber-100 text-amber-700',
    },
  ]

  // ==========================================
  // Locker information
  // ==========================================

  function getLocker(item: Equipment) {
    return (
      item.locker ||
      lockers.find(
        (locker) => locker.id === item.locker_id
      ) ||
      null
    )
  }

  const activeLockers = lockers.filter(
    (locker) => locker.status === 'active'
  )

  // ==========================================
  // Search and filter
  // ==========================================

  const filteredEquipment = equipment.filter((item) => {
    const searchTerm = search.trim().toLowerCase()
    const locker = getLocker(item)

    const searchableText = [
      item.item_code,
      item.name,
      item.category,
      item.description,
      locker?.locker_code,
      locker?.name,
      locker?.location,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()

    const matchesSearch =
      searchableText.includes(searchTerm)

    const matchesStatus =
      statusFilter === 'all' ||
      item.status === statusFilter

    const matchesLocker =
      lockerFilter === 'all' ||
      item.locker_id === lockerFilter

    return (
      matchesSearch &&
      matchesStatus &&
      matchesLocker
    )
  })

  // ==========================================
  // Page UI
  // ==========================================

  return (
    <div className="space-y-6 p-6">

      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>
          <h1 className="text-2xl font-bold text-blue-950">
            Equipment Management
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            Manage office equipment and availability.
          </p>
        </div>

        <div className="flex items-center gap-3">

          {/* Refresh Button */}
          <button
            type="button"
            title="Refresh equipment"
            aria-label="Refresh equipment"
            onClick={handleRefresh}
            disabled={loading}
            className="rounded-lg border border-gray-300 bg-white p-3 text-gray-600 transition hover:bg-gray-50 disabled:opacity-50"
          >
            <RefreshCw
              size={18}
              className={loading ? 'animate-spin' : ''}
            />
          </button>

          {/* Add Equipment Button */}
          <button
            type="button"
            disabled={
              loading ||
              !!error ||
              activeLockers.length === 0
            }
            onClick={() => {
              setSuccess('')
              setIsAddModalOpen(true)
            }}
            className="flex items-center gap-2 rounded-lg bg-blue-950 px-4 py-3 text-sm font-medium text-white transition hover:bg-blue-900 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus size={18} />
            Add Equipment
          </button>

        </div>

      </div>

      {/* Success Message */}
      {success && (
        <div
          role="status"
          className="flex items-center gap-3 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700"
        >
          <CheckCircle2 size={20} />
          {success}
        </div>
      )}

      {/* Error Message */}
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-600"
        >
          {error}
        </div>
      )}

      {/* No Active Lockers Warning */}
      {!loading &&
        !error &&
        activeLockers.length === 0 && (

        <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4">

          <AlertTriangle
            size={22}
            className="shrink-0 text-amber-600"
          />

          <div>
            <p className="text-sm font-semibold text-amber-800">
              No Active Lockers Available
            </p>

            <p className="mt-1 text-sm text-amber-700">
              Activate or register a locker before
              adding new equipment.
            </p>

            <a
              href="/admin/lockers"
              className="mt-2 inline-block text-sm font-medium text-amber-800 underline"
            >
              Go to Locker Management
            </a>
          </div>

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

      {/* Equipment Table */}
      <div className="overflow-hidden rounded-xl bg-white shadow-sm">

        {/* Search and Filters */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-200 p-5">

          {/* Search */}
          <div className="relative w-full max-w-sm">

            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />

            <input
              type="text"
              aria-label="Search equipment"
              placeholder="Search equipment name, ID or category..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-gray-300 py-2.5 pl-10 pr-4 text-sm text-gray-900 outline-none focus:border-blue-600"
            />

          </div>

          <div className="flex flex-wrap items-center gap-3">

            {/* Locker Filter */}
            <select
              aria-label="Filter equipment by locker"
              value={lockerFilter}
              onChange={(e) =>
                setLockerFilter(e.target.value)
              }
              className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm text-gray-700"
            >

              <option value="all">
                All Lockers
              </option>

              {lockers.map((locker) => (
                <option
                  key={locker.id}
                  value={locker.id}
                >
                  {locker.locker_code} - {locker.name}
                </option>
              ))}

            </select>

            {/* Status Filter */}
            <select
              aria-label="Filter equipment status"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value)
              }
              className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm text-gray-700"
            >

              <option value="all">All Status</option>
              <option value="available">Available</option>
              <option value="borrowed">Borrowed</option>
              <option value="maintenance">Maintenance</option>

            </select>

          </div>

        </div>

        {/* Table */}
        <div className="overflow-x-auto">

          <table className="w-full text-left text-sm">

            <thead className="bg-slate-50 text-gray-600">

              <tr>
                <th className="px-5 py-4">Equipment ID</th>
                <th className="px-5 py-4">Equipment Name</th>
                <th className="px-5 py-4">Category</th>
                <th className="px-5 py-4">Assigned Locker</th>
                <th className="px-5 py-4">Description</th>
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
                    Loading equipment records...
                  </td>
                </tr>

              ) : error ? (

                <tr>
                  <td
                    colSpan={7}
                    className="p-12 text-center text-red-500"
                  >
                    Unable to load equipment records.

                    <button
                      type="button"
                      onClick={handleRefresh}
                      className="mx-auto mt-3 block text-sm font-medium text-blue-700 hover:underline"
                    >
                      Try again
                    </button>

                  </td>
                </tr>

              ) : filteredEquipment.length === 0 ? (

                <tr>
                  <td
                    colSpan={7}
                    className="p-12 text-center"
                  >

                    <Package
                      size={44}
                      className="mx-auto mb-3 text-gray-300"
                    />

                    <p className="font-medium text-gray-700">
                      No equipment found
                    </p>

                    <p className="mt-1 text-sm text-gray-400">
                      {search ||
                      statusFilter !== 'all' ||
                      lockerFilter !== 'all'
                        ? 'Try changing your search or filters.'
                        : 'Registered equipment will appear here.'}
                    </p>

                  </td>
                </tr>

              ) : (

                filteredEquipment.map((item) => {
                  const locker = getLocker(item)

                  const status =
                    getStatusConfig(item.status)

                  // Dummy AutoCharge percentage
                  const chargingLevel =
                    dummyChargingLevels[item.item_code]

                  const isCharging =
                    item.status === 'available' &&
                    chargingLevel !== undefined

                  const isBorrowed =
                    item.status === 'borrowed'

                  const canChangeStatus =
                    item.status === 'available' ||
                    item.status === 'maintenance'

                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50"
                    >

                      {/* Equipment ID */}
                      <td className="px-5 py-4">

                        <div className="flex items-center gap-3">

                          <div className="rounded-lg bg-blue-50 p-2.5 text-blue-600">
                            <Package size={18} />
                          </div>

                          <span className="whitespace-nowrap font-medium text-blue-950">
                            {item.item_code}
                          </span>

                        </div>

                      </td>

                      {/* Equipment Name */}
                      <td className="px-5 py-4 font-medium text-gray-800">
                        {item.name}
                      </td>

                      {/* Category */}
                      <td className="px-5 py-4">

                        {item.category ? (
                          <span className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-gray-600">
                            {item.category}
                          </span>
                        ) : (
                          <span className="text-gray-400">
                            —
                          </span>
                        )}

                      </td>

                      {/* Assigned Locker */}
                      <td className="px-5 py-4">

                        {locker ? (

                          <div className="space-y-1">

                            <div className="flex items-center gap-2">

                              <Archive
                                size={15}
                                className="text-gray-400"
                              />

                              <span className="font-medium text-gray-700">
                                {locker.locker_code}
                              </span>

                            </div>

                            <p className="text-xs text-gray-500">
                              {locker.name}
                            </p>

                            <div className="flex items-center gap-1 text-xs text-gray-400">

                              <MapPin size={12} />
                              {locker.location}

                            </div>

                          </div>

                        ) : (

                          <span className="text-gray-400">
                            —
                          </span>

                        )}

                      </td>

                      {/* Description */}
                      <td className="max-w-xs px-5 py-4 text-gray-600">
                        {item.description || '—'}
                      </td>

                      {/* Status and AutoCharge */}
                      <td className="px-5 py-4">

                        <div className="flex flex-col items-start gap-2">

                          {/* Equipment Status */}
                          <span
                            className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${status.color}`}
                          >
                            {status.label}
                          </span>

                          {/* Dummy AutoCharge Display */}
                          {isCharging && (
                            <div
                              className="w-32 space-y-1"
                              title="Simulated AutoCharge battery level"
                            >

                              <div className="flex items-center justify-between gap-2">

                                <div className="flex items-center gap-1 text-green-600">

                                  <BatteryCharging
                                    size={15}
                                    className="shrink-0"
                                  />

                                  <span className="text-xs font-medium">
                                    Charging
                                  </span>

                                </div>

                                <span className="text-xs font-semibold text-gray-600">
                                  {chargingLevel}%
                                </span>

                              </div>

                              {/* Battery Progress Bar */}
                              <div
                                role="progressbar"
                                aria-label={`Simulated battery level for ${item.name}`}
                                aria-valuenow={chargingLevel}
                                aria-valuemin={0}
                                aria-valuemax={100}
                                className="h-1.5 w-full overflow-hidden rounded-full bg-gray-200"
                              >

                                <div
                                  className="h-full rounded-full bg-green-500 transition-all duration-500"
                                  style={{
                                    width: `${chargingLevel}%`,
                                  }}
                                />

                              </div>

                              <p className="text-[10px] text-gray-400">
                                AutoCharge · Demo
                              </p>

                            </div>
                          )}

                        </div>

                      </td>

                      {/* Actions */}
                      <td className="px-5 py-4">

                        <div className="flex items-center gap-2">

                          {/* Edit Equipment */}
                          <button
                            type="button"
                            disabled={isBorrowed}
                            title={
                              isBorrowed
                                ? 'Borrowed equipment cannot be edited'
                                : 'Edit equipment'
                            }
                            aria-label={`Edit ${item.name}`}
                            onClick={() => {
                              setSuccess('')
                              setEditingEquipment(item)
                            }}
                            className="rounded-lg bg-blue-50 p-2 text-blue-600 transition hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Pencil size={17} />
                          </button>

                          {/* Change Status */}
                          <button
                            type="button"
                            disabled={!canChangeStatus}
                            title={
                              canChangeStatus
                                ? 'Change equipment status'
                                : 'Status cannot be changed manually'
                            }
                            aria-label={`Change status for ${item.name}`}
                            onClick={() => {
                              setSuccess('')
                              setStatusEquipment(item)
                            }}
                            className="rounded-lg bg-amber-50 p-2 text-amber-600 transition hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <RefreshCw size={17} />
                          </button>

                          {/* View QR Code */}
                          <button
                            type="button"
                            disabled={!item.qr_code}
                            title={
                              item.qr_code
                                ? 'View equipment QR code'
                                : 'QR code unavailable'
                            }
                            aria-label={`View QR code for ${item.name}`}
                            onClick={() => {
                              setQrEquipment({
                                ...item,
                                locker,
                              })
                            }}
                            className="rounded-lg bg-purple-50 p-2 text-purple-600 transition hover:bg-purple-100 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <QrCode size={17} />
                          </button>

                        </div>

                      </td>

                    </tr>
                  )
                })

              )}

            </tbody>

          </table>

        </div>

        {/* Table Footer */}
        <div className="border-t border-gray-200 px-5 py-4 text-xs text-gray-500">

          Showing{' '}
          {loading || error
            ? 0
            : filteredEquipment.length}
          {' '}of {equipment.length} equipment records

        </div>

      </div>

      {/* Add Equipment Modal */}
      <AddEquipmentModal
        isOpen={isAddModalOpen}
        lockers={activeLockers}
        onClose={() => setIsAddModalOpen(false)}
        onSuccess={handleEquipmentCreated}
      />

      {/* Edit Equipment Modal */}
      {editingEquipment && (
        <EditEquipmentModal
          key={editingEquipment.id}
          equipment={editingEquipment}
          lockers={lockers}
          onClose={() => setEditingEquipment(null)}
          onSuccess={handleEquipmentUpdated}
        />
      )}

      {/* Change Equipment Status Modal */}
      {statusEquipment && (
        <ChangeEquipmentStatusModal
          key={statusEquipment.id}
          equipment={statusEquipment}
          onClose={() => setStatusEquipment(null)}
          onSuccess={handleStatusChanged}
        />
      )}

      {/* Equipment QR Code Modal */}
      {qrEquipment && (
        <EquipmentQRModal
          key={qrEquipment.id}
          equipment={qrEquipment}
          onClose={() => setQrEquipment(null)}
        />
      )}

    </div>
  )
}