'use client'

import { useCallback, useEffect, useState } from 'react'

import {
  Activity,
  CalendarDays,
  KeyRound,
  Search,
  RefreshCw,
  UserPlus,
  UserCheck,
  UserX,
  Pencil,
  ClipboardList,
  Eye,
  X,
  Users,
  Archive,
  Package,
  Plus,
  ArrowRight,
  ArrowLeftRight,
  CheckCircle2,
} from 'lucide-react'

// ==========================================
// Types
// ==========================================

type ActivityCategory =
  | 'staff'
  | 'locker'
  | 'equipment'
  | 'transaction'
  | 'other'

type ActivityDetails = {
  target_id?: string

  // Staff information
  staff_id?: string
  full_name?: string

  // Locker information
  locker_code?: string
  locker_name?: string
  name?: string
  location?: string

  // Equipment information
  item_code?: string
  item_name?: string
  equipment_name?: string
  category?: string | null
  previous_locker_id?: string
  new_locker_id?: string

  // Transaction information
  transaction_id?: string
  item_id?: string
  borrower_id?: string
  borrower_name?: string
  borrower_staff_id?: string
  borrowed_at?: string
  returned_at?: string
  borrow_notes?: string | null
  return_notes?: string | null

  // Status information
  status?: string
  old_status?: string
  new_status?: string
  previous_status?: string

  // General information
  description?: string
  changed_fields?: string[]
}

type Performer = {
  id: string
  staff_id: string
  full_name: string
  role: string
}

type ActivityLog = {
  id: string
  user_id: string
  action: string
  details: ActivityDetails | null
  created_at: string
  performed_by: Performer | null
}

// ==========================================
// Action Configuration
// ==========================================

const actionConfig = {
  STAFF_CREATED: {
    label: 'Staff Created',
    icon: UserPlus,
    color: 'bg-green-100 text-green-700',
  },

  STAFF_UPDATED: {
    label: 'Staff Updated',
    icon: Pencil,
    color: 'bg-blue-100 text-blue-700',
  },

  STAFF_ACTIVATED: {
    label: 'Staff Activated',
    icon: UserCheck,
    color: 'bg-emerald-100 text-emerald-700',
  },

  STAFF_DEACTIVATED: {
    label: 'Staff Deactivated',
    icon: UserX,
    color: 'bg-red-100 text-red-700',
  },

  STAFF_PASSWORD_RESET: {
    label: 'Password Reset',
    icon: KeyRound,
    color: 'bg-amber-100 text-amber-700',
  },

  LOCKER_CREATED: {
    label: 'Locker Created',
    icon: Plus,
    color: 'bg-green-100 text-green-700',
  },

  LOCKER_UPDATED: {
    label: 'Locker Updated',
    icon: Pencil,
    color: 'bg-blue-100 text-blue-700',
  },

  LOCKER_STATUS_CHANGED: {
    label: 'Locker Status Changed',
    icon: RefreshCw,
    color: 'bg-amber-100 text-amber-700',
  },

  EQUIPMENT_CREATED: {
    label: 'Equipment Created',
    icon: Plus,
    color: 'bg-green-100 text-green-700',
  },

  EQUIPMENT_UPDATED: {
    label: 'Equipment Updated',
    icon: Pencil,
    color: 'bg-blue-100 text-blue-700',
  },

  EQUIPMENT_STATUS_CHANGED: {
    label: 'Equipment Status Changed',
    icon: RefreshCw,
    color: 'bg-amber-100 text-amber-700',
  },

  EQUIPMENT_BORROWED: {
    label: 'Equipment Borrowed',
    icon: ArrowLeftRight,
    color: 'bg-purple-100 text-purple-700',
  },

  EQUIPMENT_RETURNED: {
    label: 'Equipment Returned',
    icon: CheckCircle2,
    color: 'bg-green-100 text-green-700',
  },
}

function getActionConfig(action: string) {
  return (
    actionConfig[action as keyof typeof actionConfig] || {
      label: action.replaceAll('_', ' '),
      icon: Activity,
      color: 'bg-gray-100 text-gray-700',
    }
  )
}

// ==========================================
// Category Configuration
// ==========================================

const categoryConfig = {
  staff: {
    label: 'Staff',
    color: 'bg-purple-100 text-purple-700',
    icon: Users,
  },

  locker: {
    label: 'Locker',
    color: 'bg-amber-100 text-amber-700',
    icon: Archive,
  },

  equipment: {
    label: 'Equipment',
    color: 'bg-cyan-100 text-cyan-700',
    icon: Package,
  },

  transaction: {
    label: 'Transaction',
    color: 'bg-indigo-100 text-indigo-700',
    icon: ArrowLeftRight,
  },

  other: {
    label: 'Other',
    color: 'bg-gray-100 text-gray-700',
    icon: Activity,
  },
}

function getCategory(action: string): ActivityCategory {
  // Check transaction actions before equipment actions
  if (
    action === 'EQUIPMENT_BORROWED' ||
    action === 'EQUIPMENT_RETURNED' ||
    action.startsWith('TRANSACTION_')
  ) {
    return 'transaction'
  }

  if (action.startsWith('STAFF_')) {
    return 'staff'
  }

  if (action.startsWith('LOCKER_')) {
    return 'locker'
  }

  if (action.startsWith('EQUIPMENT_')) {
    return 'equipment'
  }

  return 'other'
}

// ==========================================
// Target Information
// ==========================================

function getTarget(log: ActivityLog) {
  const category = getCategory(log.action)
  const details = log.details

  if (category === 'staff') {
    return {
      label: 'Target Staff',
      code: details?.staff_id || '—',
      name: details?.full_name || '—',
    }
  }

  if (category === 'locker') {
    return {
      label: 'Target Locker',
      code: details?.locker_code || '—',
      name:
        details?.locker_name ||
        details?.name ||
        '—',
    }
  }

  if (
    category === 'equipment' ||
    category === 'transaction'
  ) {
    return {
      label: 'Target Equipment',
      code: details?.item_code || '—',
      name:
        details?.item_name ||
        details?.equipment_name ||
        details?.name ||
        '—',
    }
  }

  return {
    label: 'Target',
    code: details?.target_id || '—',
    name: details?.name || '—',
  }
}

// ==========================================
// Borrower Information
// ==========================================

function getBorrower(log: ActivityLog) {
  return {
    name:
      log.details?.borrower_name ||
      log.details?.full_name ||
      (log.performed_by?.role === 'staff'
        ? log.performed_by.full_name
        : '—'),

    staffId:
      log.details?.borrower_staff_id ||
      log.details?.staff_id ||
      (log.performed_by?.role === 'staff'
        ? log.performed_by.staff_id
        : '—'),
  }
}

// ==========================================
// Status Configuration
// ==========================================

function getStatusColor(status: string) {
  switch (status.toLowerCase()) {
    case 'active':
    case 'available':
    case 'returned':
      return 'bg-green-100 text-green-700'

    case 'inactive':
      return 'bg-red-100 text-red-700'

    case 'borrowed':
      return 'bg-blue-100 text-blue-700'

    case 'maintenance':
      return 'bg-amber-100 text-amber-700'

    default:
      return 'bg-gray-100 text-gray-700'
  }
}

// ==========================================
// Date and Time Formatting
// ==========================================

function formatDate(date: string) {
  return new Date(date).toLocaleDateString('en-MY', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kuala_Lumpur',
  })
}

function formatTime(date: string) {
  return new Date(date).toLocaleTimeString('en-MY', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kuala_Lumpur',
  })
}

function getDateKey(date: Date) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kuala_Lumpur',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

// ==========================================
// Activity Logs Page
// ==========================================

export default function ActivityLogsPage() {
  const [logs, setLogs] = useState<ActivityLog[]>([])
  const [search, setSearch] = useState('')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [actionFilter, setActionFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [todayKey, setTodayKey] = useState('')

  const [selectedLog, setSelectedLog] =
    useState<ActivityLog | null>(null)

  // ==========================================
  // Retrieve Activity Logs
  // ==========================================

  const fetchLogs = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const response = await fetch(
          '/api/admin/activity-logs',
          {
            cache: 'no-store',
            signal,
          }
        )

        const data = await response.json()

        if (!response.ok || data.success === false) {
          throw new Error(
            data.error ||
              'Failed to retrieve activity logs.'
          )
        }

        if (signal?.aborted) return

        setLogs(data.logs || [])
        setTodayKey(getDateKey(new Date()))
        setError('')

      } catch (err) {
        if (signal?.aborted) return

        setError(
          err instanceof Error
            ? err.message
            : 'Failed to retrieve activity logs.'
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

    void fetchLogs(controller.signal)

    return () => controller.abort()
  }, [fetchLogs])

  // Refresh activity logs
  function handleRefresh() {
    setLoading(true)
    setError('')
    void fetchLogs()
  }

  // ==========================================
  // Activity Statistics
  // ==========================================

  const todayActivities = logs.filter(
    (log) =>
      getDateKey(new Date(log.created_at)) === todayKey
  ).length

  const staffActivities = logs.filter(
    (log) => getCategory(log.action) === 'staff'
  ).length

  const lockerActivities = logs.filter(
    (log) => getCategory(log.action) === 'locker'
  ).length

  const equipmentActivities = logs.filter(
    (log) => getCategory(log.action) === 'equipment'
  ).length

  const transactionActivities = logs.filter(
    (log) => getCategory(log.action) === 'transaction'
  ).length

  const stats = [
    {
      label: 'Recent Activities',
      value: logs.length,
      icon: Activity,
      color: 'bg-blue-100 text-blue-700',
    },
    {
      label: "Today's Activities",
      value: todayActivities,
      icon: CalendarDays,
      color: 'bg-green-100 text-green-700',
    },
    {
      label: 'Staff Activities',
      value: staffActivities,
      icon: Users,
      color: 'bg-purple-100 text-purple-700',
    },
    {
      label: 'Locker Activities',
      value: lockerActivities,
      icon: Archive,
      color: 'bg-amber-100 text-amber-700',
    },
    {
      label: 'Equipment Activities',
      value: equipmentActivities,
      icon: Package,
      color: 'bg-cyan-100 text-cyan-700',
    },
    {
      label: 'Transaction Activities',
      value: transactionActivities,
      icon: ArrowLeftRight,
      color: 'bg-indigo-100 text-indigo-700',
    },
  ]

  // ==========================================
  // Search and Filter
  // ==========================================

  const filteredLogs = logs.filter((log) => {
    const searchTerm = search.trim().toLowerCase()

    const config = getActionConfig(log.action)
    const category = getCategory(log.action)
    const target = getTarget(log)

    const borrower =
      category === 'transaction'
        ? getBorrower(log)
        : null

    const searchableText = [
      log.action,
      config.label,
      category,
      target.code,
      target.name,
      log.details?.location,
      log.details?.category,
      log.details?.locker_code,
      log.details?.previous_locker_id,
      log.details?.new_locker_id,
      log.details?.description,
      log.details?.status,
      log.details?.old_status,
      log.details?.previous_status,
      log.details?.new_status,
      log.details?.changed_fields?.join(' '),
      log.details?.transaction_id,
      log.details?.borrow_notes,
      log.details?.return_notes,
      borrower?.name,
      borrower?.staffId,
      log.performed_by?.full_name,
      log.performed_by?.staff_id,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()

    const matchesSearch =
      searchableText.includes(searchTerm)

    const matchesCategory =
      categoryFilter === 'all' ||
      category === categoryFilter

    const matchesAction =
      actionFilter === 'all' ||
      log.action === actionFilter

    return (
      matchesSearch &&
      matchesCategory &&
      matchesAction
    )
  })

  // Generate action options
  const actionOptions = [
    ...new Set([
      ...Object.keys(actionConfig),
      ...logs.map((log) => log.action),
    ]),
  ].filter(
    (action) =>
      categoryFilter === 'all' ||
      getCategory(action) === categoryFilter
  )

  function handleCategoryChange(category: string) {
    setCategoryFilter(category)
    setActionFilter('all')
  }

  function handleClearFilters() {
    setSearch('')
    setCategoryFilter('all')
    setActionFilter('all')
  }

  const hasFilters =
    search.trim() !== '' ||
    categoryFilter !== 'all' ||
    actionFilter !== 'all'

  // ==========================================
  // Selected Activity Information
  // ==========================================

  const selectedCategory = selectedLog
    ? getCategory(selectedLog.action)
    : null

  const selectedTarget = selectedLog
    ? getTarget(selectedLog)
    : null

  const selectedBorrower =
    selectedLog && selectedCategory === 'transaction'
      ? getBorrower(selectedLog)
      : null

  const previousStatus =
    selectedLog?.details?.old_status ||
    selectedLog?.details?.previous_status

  const newStatus =
    selectedLog?.details?.new_status ||
    selectedLog?.details?.status

  const showEquipmentDetails =
    selectedCategory === 'equipment' ||
    selectedCategory === 'transaction'

  const showStatusDetails =
    selectedCategory === 'locker' ||
    showEquipmentDetails

  const TargetIcon = selectedCategory
    ? categoryConfig[selectedCategory].icon
    : Activity

  // ==========================================
  // Page UI
  // ==========================================

  return (
    <div className="space-y-6 p-6">

      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>
          <h1 className="text-2xl font-bold text-blue-950">
            Activity Logs
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            Monitor and review system activities.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={loading}
          className="flex items-center gap-2 rounded-lg bg-blue-950 px-4 py-3 text-sm font-medium text-white transition hover:bg-blue-900 disabled:opacity-50"
        >
          <RefreshCw
            size={18}
            className={loading ? 'animate-spin' : ''}
          />

          Refresh Logs
        </button>

      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">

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

            <p className="mt-1 text-xs text-gray-400">
              Based on latest 100 records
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

      {/* Activity Logs Table */}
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
              aria-label="Search activity logs"
              placeholder="Search activities..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-gray-300 py-2.5 pl-10 pr-4 text-sm text-gray-900 outline-none focus:border-blue-600"
            />

          </div>

          <div className="flex flex-wrap items-center gap-3">

            {/* Category Filter */}
            <select
              aria-label="Filter activity category"
              value={categoryFilter}
              onChange={(e) =>
                handleCategoryChange(e.target.value)
              }
              className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm text-gray-700"
            >
              <option value="all">All Categories</option>
              <option value="staff">Staff</option>
              <option value="locker">Locker</option>
              <option value="equipment">Equipment</option>
              <option value="transaction">Transaction</option>
              <option value="other">Other</option>
            </select>

            {/* Action Filter */}
            <select
              aria-label="Filter activity action"
              value={actionFilter}
              onChange={(e) =>
                setActionFilter(e.target.value)
              }
              className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm text-gray-700"
            >

              <option value="all">All Actions</option>

              {actionOptions.map((action) => (
                <option key={action} value={action}>
                  {getActionConfig(action).label}
                </option>
              ))}

            </select>

            {/* Clear Filters */}
            {hasFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="flex items-center gap-1.5 rounded-lg px-3 py-2.5 text-sm text-gray-500 hover:bg-gray-100 hover:text-gray-700"
              >
                <X size={16} />
                Clear
              </button>
            )}

          </div>

        </div>

        {/* Table */}
        <div className="overflow-x-auto">

          <table className="w-full text-left text-sm">

            <thead className="bg-slate-50 text-gray-600">

              <tr>
                <th className="px-5 py-4">Action</th>
                <th className="px-5 py-4">Category</th>
                <th className="px-5 py-4">Performed By</th>
                <th className="px-5 py-4">Target</th>
                <th className="px-5 py-4">Description</th>
                <th className="px-5 py-4">Date & Time</th>
                <th className="px-5 py-4">Details</th>
              </tr>

            </thead>

            <tbody className="divide-y divide-gray-100">

              {loading ? (

                <tr>
                  <td
                    colSpan={7}
                    className="p-12 text-center text-gray-500"
                  >
                    Loading activity records...
                  </td>
                </tr>

              ) : error ? (

                <tr>
                  <td
                    colSpan={7}
                    className="p-12 text-center text-red-500"
                  >
                    Unable to load activity records.

                    <button
                      type="button"
                      onClick={handleRefresh}
                      className="mx-auto mt-3 block text-sm font-medium text-blue-700 hover:underline"
                    >
                      Try again
                    </button>

                  </td>
                </tr>

              ) : filteredLogs.length === 0 ? (

                <tr>
                  <td colSpan={7} className="p-12 text-center">

                    <ClipboardList
                      size={40}
                      className="mx-auto mb-3 text-gray-300"
                    />

                    <p className="font-medium text-gray-700">
                      No activity logs found
                    </p>

                    <p className="mt-1 text-sm text-gray-400">
                      {hasFilters
                        ? 'Try changing your search or filter.'
                        : 'System activities will appear here.'}
                    </p>

                    {hasFilters && (
                      <button
                        type="button"
                        onClick={handleClearFilters}
                        className="mt-3 text-sm font-medium text-blue-700 hover:underline"
                      >
                        Clear all filters
                      </button>
                    )}

                  </td>
                </tr>

              ) : (

                filteredLogs.map((log) => {
                  const config = getActionConfig(log.action)
                  const ActionIcon = config.icon

                  const category = getCategory(log.action)
                  const categoryInfo = categoryConfig[category]

                  const target = getTarget(log)

                  return (
                    <tr
                      key={log.id}
                      className="hover:bg-slate-50"
                    >

                      {/* Action */}
                      <td className="px-5 py-4">

                        <div className="flex items-center gap-3">

                          <div
                            className={`shrink-0 rounded-lg p-2.5 ${config.color}`}
                          >
                            <ActionIcon size={18} />
                          </div>

                          <span className="whitespace-nowrap font-medium text-gray-800">
                            {config.label}
                          </span>

                        </div>

                      </td>

                      {/* Category */}
                      <td className="px-5 py-4">

                        <span
                          className={`rounded-full px-3 py-1 text-xs font-medium ${categoryInfo.color}`}
                        >
                          {categoryInfo.label}
                        </span>

                      </td>

                      {/* Performed By */}
                      <td className="px-5 py-4">

                        <p className="font-medium text-blue-950">
                          {log.performed_by?.full_name ||
                            'Unknown User'}
                        </p>

                        <p className="mt-1 text-xs text-gray-500">
                          {log.performed_by?.staff_id || '—'}
                        </p>

                      </td>

                      {/* Dynamic Target */}
                      <td className="px-5 py-4">

                        <p className="font-medium text-gray-800">
                          {target.code}
                        </p>

                        <p className="mt-1 text-xs text-gray-500">
                          {target.name}
                        </p>

                      </td>

                      {/* Description */}
                      <td className="max-w-xs px-5 py-4 text-gray-600">

                        <p className="wrap-break-word">
                          {log.details?.description || '—'}
                        </p>

                      </td>

                      {/* Date and Time */}
                      <td className="whitespace-nowrap px-5 py-4">

                        <p className="font-medium text-gray-700">
                          {formatDate(log.created_at)}
                        </p>

                        <p className="mt-1 text-xs text-gray-500">
                          {formatTime(log.created_at)}
                        </p>

                      </td>

                      {/* View Details */}
                      <td className="px-5 py-4">

                        <button
                          type="button"
                          title="View activity details"
                          aria-label={`View ${config.label} details`}
                          onClick={() => setSelectedLog(log)}
                          className="rounded-lg bg-blue-50 p-2 text-blue-600 transition hover:bg-blue-100"
                        >
                          <Eye size={18} />
                        </button>

                      </td>

                    </tr>
                  )
                })

              )}

            </tbody>

          </table>

        </div>

        {/* Table Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-200 px-5 py-4 text-xs text-gray-500">

          <span>
            Showing {loading || error ? 0 : filteredLogs.length}
            {' '}of {logs.length} activity records
          </span>

          <span>
            Malaysia Time (MYT, UTC+8)
          </span>

        </div>

      </div>

      {/* Activity Details Modal */}
      {selectedLog && selectedTarget && selectedCategory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="activity-modal-title"
            className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-xl"
          >

            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-gray-200 p-6">

              <div className="rounded-xl bg-blue-100 p-3 text-blue-700">
                <Activity size={24} />
              </div>

              <button
                type="button"
                aria-label="Close activity details"
                onClick={() => setSelectedLog(null)}
                className="rounded-lg p-2 text-gray-400 hover:bg-gray-100"
              >
                <X size={20} />
              </button>

            </div>

            {/* Modal Content */}
            <div className="space-y-5 p-6">

              <div>
                <h2
                  id="activity-modal-title"
                  className="text-xl font-bold text-blue-950"
                >
                  Activity Details
                </h2>

                <p className="mt-1 text-sm text-gray-500">
                  Detailed information about this system activity.
                </p>
              </div>

              {/* Action and Category */}
              <div className="grid grid-cols-2 gap-4">

                <div>

                  <p className="mb-2 text-sm font-medium text-gray-500">
                    Action
                  </p>

                  <span
                    className={`inline-flex rounded-full px-3 py-1.5 text-xs font-medium ${
                      getActionConfig(selectedLog.action).color
                    }`}
                  >
                    {getActionConfig(selectedLog.action).label}
                  </span>

                </div>

                <div>

                  <p className="mb-2 text-sm font-medium text-gray-500">
                    Category
                  </p>

                  <span
                    className={`inline-flex rounded-full px-3 py-1.5 text-xs font-medium ${
                      categoryConfig[selectedCategory].color
                    }`}
                  >
                    {categoryConfig[selectedCategory].label}
                  </span>

                </div>

              </div>

              {/* Performed By */}
              <div className="rounded-lg bg-slate-50 p-4">

                <p className="text-xs text-gray-500">
                  Performed By
                </p>

                <p className="mt-1 font-semibold text-blue-950">
                  {selectedLog.performed_by?.full_name ||
                    'Unknown User'}
                </p>

                <p className="mt-1 text-sm text-gray-500">
                  {selectedLog.performed_by?.staff_id || '—'}
                </p>

                {selectedLog.performed_by?.role && (
                  <p className="mt-1 text-xs capitalize text-gray-400">
                    {selectedLog.performed_by.role}
                  </p>
                )}

              </div>

              {/* Dynamic Target */}
              <div className="rounded-lg bg-slate-50 p-4">

                <div className="flex items-center gap-3">

                  <div className="rounded-lg bg-white p-2.5 text-blue-700">
                    <TargetIcon size={20} />
                  </div>

                  <div className="min-w-0">

                    <p className="text-xs text-gray-500">
                      {selectedTarget.label}
                    </p>

                    <p className="mt-1 font-semibold text-blue-950">
                      {selectedTarget.name}
                    </p>

                    <p className="mt-1 wrap-break-word text-sm text-gray-500">
                      {selectedTarget.code}
                    </p>

                  </div>

                </div>

                {/* Locker Location */}
                {selectedCategory === 'locker' &&
                  selectedLog.details?.location && (
                    <div className="mt-3 border-t border-gray-200 pt-3">

                      <p className="text-xs text-gray-500">
                        Location
                      </p>

                      <p className="mt-1 text-sm text-gray-700">
                        {selectedLog.details.location}
                      </p>

                    </div>
                  )}

              </div>

              {/* Transaction Borrower */}
              {selectedCategory === 'transaction' &&
                selectedBorrower && (
                  <div className="rounded-lg bg-indigo-50 p-4">

                    <div className="flex items-center gap-3">

                      <div className="rounded-lg bg-white p-2.5 text-indigo-600">
                        <Users size={20} />
                      </div>

                      <div>

                        <p className="text-xs text-indigo-600">
                          Borrower
                        </p>

                        <p className="mt-1 font-semibold text-blue-950">
                          {selectedBorrower.name}
                        </p>

                        <p className="mt-1 text-sm text-gray-500">
                          {selectedBorrower.staffId}
                        </p>

                      </div>

                    </div>

                  </div>
                )}

              {/* Description */}
              <div>

                <p className="text-sm font-medium text-gray-500">
                  Description
                </p>

                <p className="mt-2 text-sm leading-relaxed text-gray-700">
                  {selectedLog.details?.description || '—'}
                </p>

              </div>

              {/* Status Transition */}
              {showStatusDetails &&
                previousStatus &&
                newStatus &&
                previousStatus !== newStatus && (
                  <div>

                    <p className="mb-3 text-sm font-medium text-gray-500">
                      Status Change
                    </p>

                    <div className="flex flex-wrap items-center gap-3 rounded-lg bg-slate-50 p-4">

                      <span
                        className={`rounded-full px-3 py-1.5 text-xs font-medium capitalize ${getStatusColor(previousStatus)}`}
                      >
                        {previousStatus}
                      </span>

                      <ArrowRight
                        size={18}
                        className="text-gray-400"
                      />

                      <span
                        className={`rounded-full px-3 py-1.5 text-xs font-medium capitalize ${getStatusColor(newStatus)}`}
                      >
                        {newStatus}
                      </span>

                    </div>

                  </div>
                )}

              {/* Recorded Status */}
              {showStatusDetails &&
                newStatus &&
                (!previousStatus ||
                  previousStatus === newStatus) && (
                  <div>

                    <p className="mb-2 text-sm font-medium text-gray-500">
                      {showEquipmentDetails
                        ? 'Recorded Equipment Status'
                        : 'Recorded Locker Status'}
                    </p>

                    <span
                      className={`rounded-full px-3 py-1.5 text-xs font-medium capitalize ${getStatusColor(newStatus)}`}
                    >
                      {newStatus}
                    </span>

                  </div>
                )}

              {/* Equipment Information */}
              {showEquipmentDetails && (
                <div className="space-y-3">

                  {/* Equipment Category */}
                  {selectedLog.details?.category && (
                    <div>

                      <p className="text-sm font-medium text-gray-500">
                        Equipment Category
                      </p>

                      <p className="mt-1 text-sm text-gray-700">
                        {selectedLog.details.category}
                      </p>

                    </div>
                  )}

                  {/* Recorded Locker */}
                  {selectedLog.details?.locker_code && (
                    <div>

                      <p className="text-sm font-medium text-gray-500">
                        Recorded Locker
                      </p>

                      <p className="mt-1 text-sm text-gray-700">
                        {selectedLog.details.locker_code}
                      </p>

                    </div>
                  )}

                  {/* Locker Reassignment */}
                  {selectedLog.details?.previous_locker_id &&
                    selectedLog.details?.new_locker_id &&
                    selectedLog.details.previous_locker_id !==
                      selectedLog.details.new_locker_id && (
                      <div className="space-y-2 rounded-lg bg-slate-50 p-4">

                        <p className="text-sm font-medium text-gray-700">
                          Locker Reassignment
                        </p>

                        <p className="text-xs text-gray-500">
                          Previous Locker (UUID)
                        </p>

                        <p className="break-all text-sm text-gray-700">
                          {selectedLog.details.previous_locker_id}
                        </p>

                        <ArrowRight
                          size={18}
                          className="text-gray-400"
                        />

                        <p className="text-xs text-gray-500">
                          New Locker (UUID)
                        </p>

                        <p className="break-all text-sm text-gray-700">
                          {selectedLog.details.new_locker_id}
                        </p>

                      </div>
                    )}

                </div>
              )}

              {/* Transaction Information */}
              {selectedCategory === 'transaction' && (
                <div className="space-y-4">

                  <div className="rounded-lg border border-gray-200 p-4">

                    <p className="text-sm font-semibold text-blue-950">
                      Transaction Information
                    </p>

                    <div className="mt-3 space-y-3">

                      {/* Transaction Action */}
                      <div>

                        <p className="text-xs text-gray-500">
                          Recorded Transaction Action
                        </p>

                        <span
                          className={`mt-1 inline-flex rounded-full px-3 py-1 text-xs font-medium ${
                            getActionConfig(selectedLog.action).color
                          }`}
                        >
                          {getActionConfig(selectedLog.action).label}
                        </span>

                      </div>

                      {/* Transaction ID */}
                      {selectedLog.details?.transaction_id && (
                        <div>

                          <p className="text-xs text-gray-500">
                            Transaction ID
                          </p>

                          <p className="mt-1 break-all text-sm text-gray-700">
                            {selectedLog.details.transaction_id}
                          </p>

                        </div>
                      )}

                      {/* Borrowed Date */}
                      {selectedLog.details?.borrowed_at && (
                        <div>

                          <p className="text-xs text-gray-500">
                            Borrowed At
                          </p>

                          <p className="mt-1 text-sm text-gray-700">
                            {formatDate(
                              selectedLog.details.borrowed_at
                            )}
                            {' at '}
                            {formatTime(
                              selectedLog.details.borrowed_at
                            )}
                          </p>

                        </div>
                      )}

                      {/* Returned Date */}
                      {selectedLog.details?.returned_at && (
                        <div>

                          <p className="text-xs text-gray-500">
                            Returned At
                          </p>

                          <p className="mt-1 text-sm text-gray-700">
                            {formatDate(
                              selectedLog.details.returned_at
                            )}
                            {' at '}
                            {formatTime(
                              selectedLog.details.returned_at
                            )}
                          </p>

                        </div>
                      )}

                    </div>

                  </div>

                  {/* Borrow Notes */}
                  {selectedLog.details?.borrow_notes && (
                    <div className="rounded-lg bg-purple-50 p-4">

                      <p className="text-sm font-medium text-purple-700">
                        Borrow Notes
                      </p>

                      <p className="mt-2 wrap-break-word text-sm text-gray-700">
                        {selectedLog.details.borrow_notes}
                      </p>

                    </div>
                  )}

                  {/* Return Notes */}
                  {selectedLog.details?.return_notes && (
                    <div className="rounded-lg bg-green-50 p-4">

                      <p className="text-sm font-medium text-green-700">
                        Return Notes
                      </p>

                      <p className="mt-2 wrap-break-word text-sm text-gray-700">
                        {selectedLog.details.return_notes}
                      </p>

                    </div>
                  )}

                </div>
              )}

              {/* Changed Fields */}
              {!!selectedLog.details?.changed_fields?.length && (
                <div>

                  <p className="mb-2 text-sm font-medium text-gray-500">
                    Changed Fields
                  </p>

                  <div className="flex flex-wrap gap-2">

                    {selectedLog.details.changed_fields.map(
                      (field) => (
                        <span
                          key={field}
                          className="rounded-md bg-blue-50 px-3 py-1.5 text-xs font-medium capitalize text-blue-700"
                        >
                          {field.replaceAll('_', ' ')}
                        </span>
                      )
                    )}

                  </div>

                </div>
              )}

              {/* Date and Time */}
              <div className="border-t border-gray-200 pt-4">

                <p className="text-sm font-medium text-gray-500">
                  Date & Time
                </p>

                <p className="mt-2 text-sm font-medium text-blue-950">
                  {formatDate(selectedLog.created_at)}
                  {' at '}
                  {formatTime(selectedLog.created_at)}
                </p>

                <p className="mt-1 text-xs text-gray-400">
                  Malaysia Time (UTC+8)
                </p>

              </div>

            </div>

            {/* Modal Footer */}
            <div className="flex justify-end border-t border-gray-200 p-6">

              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="rounded-lg bg-blue-950 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-900"
              >
                Close
              </button>

            </div>

          </div>

        </div>
      )}

    </div>
  )
}