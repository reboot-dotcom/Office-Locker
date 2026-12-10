'use client'

import { useEffect, useState } from 'react'

import {
  ArrowLeftRight,
  Package,
  PackageCheck,
  Search,
  RefreshCw,
  Eye,
  CalendarDays,
  AlertCircle,
  AlertTriangle,
  Loader2,
  History,
  ChevronLeft,
  ChevronRight,
  X,
  Clock,
  CheckCircle2,
  Timer,
  Info,
} from 'lucide-react'

import TransactionDetailsModal, {
  type Transaction,
  formatDateTime,
  formatDuration,
} from '@/components/staff/TransactionDetailsModal'

// ==========================================
// Deadline Status Types
// ==========================================

type DeadlineStatus =
  | 'on_time'
  | 'due_soon'
  | 'overdue'
  | 'returned_on_time'
  | 'returned_late'
  | 'tracking_disabled'
  | 'no_deadline'

// ==========================================
// Extended Transaction Type
// ==========================================

type HistoryTransaction = Transaction & {
  due_at: string | null
  deadline_status: DeadlineStatus
  allowed_duration_seconds: number
  remaining_seconds: number
  overdue_seconds: number
  is_overdue: boolean
  is_due_soon: boolean
  is_returned_late: boolean
  progress_percentage: number
}

// ==========================================
// API Response Types
// ==========================================

type Statistics = {
  totalTransactions: number
  activeBorrowings: number
  returnedItems: number
  overdueBorrowings: number
  onTimeReturns: number
  lateReturns: number
  returnsWithoutDeadline: number
}

type HistoryResponse = {
  success: boolean

  staff: {
    staff_id: string
    full_name: string
  }

  transactions: HistoryTransaction[]

  statistics: Statistics

  overdue_tracking_enabled: boolean

  count: number
  totalCount: number
  page: number
  limit: number
  totalPages: number
  server_time: string
  timezone: string
}

// ==========================================
// Default Statistics
// ==========================================

const defaultStatistics: Statistics = {
  totalTransactions: 0,
  activeBorrowings: 0,
  returnedItems: 0,
  overdueBorrowings: 0,
  onTimeReturns: 0,
  lateReturns: 0,
  returnsWithoutDeadline: 0,
}

// ==========================================
// Retrieve Transaction History
// ==========================================

async function getTransactionHistory(
  page: number,
  signal?: AbortSignal
): Promise<HistoryResponse> {
  const response = await fetch(
    `/api/staff/history?page=${page}&limit=100`,
    {
      method: 'GET',
      cache: 'no-store',
      signal,
    }
  )

  const data = await response.json()

  if (!response.ok || !data.success) {
    throw new Error(
      data.error ||
        'Unable to load transaction history.'
    )
  }

  return data
}

// ==========================================
// Malaysia Date Formatter
// ==========================================

function getMalaysiaDate(value: string) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kuala_Lumpur',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(value))

  const year = parts.find(
    (part) => part.type === 'year'
  )?.value

  const month = parts.find(
    (part) => part.type === 'month'
  )?.value

  const day = parts.find(
    (part) => part.type === 'day'
  )?.value

  return `${year}-${month}-${day}`
}

// ==========================================
// Deadline Badge Configuration
// ==========================================

function getDeadlineBadge(status: DeadlineStatus) {
  switch (status) {
    case 'on_time':
      return {
        label: 'On Time',
        color: 'bg-green-100 text-green-700',
        icon: CheckCircle2,
      }

    case 'due_soon':
      return {
        label: 'Due Soon',
        color: 'bg-amber-100 text-amber-700',
        icon: Clock,
      }

    case 'overdue':
      return {
        label: 'Overdue',
        color: 'bg-red-100 text-red-700',
        icon: AlertCircle,
      }

    case 'returned_on_time':
      return {
        label: 'Returned On Time',
        color: 'bg-green-100 text-green-700',
        icon: CheckCircle2,
      }

    case 'returned_late':
      return {
        label: 'Returned Late',
        color: 'bg-red-100 text-red-700',
        icon: AlertTriangle,
      }

    case 'tracking_disabled':
      return {
        label: 'Tracking Disabled',
        color: 'bg-gray-100 text-gray-600',
        icon: Info,
      }

    default:
      return {
        label: 'No Deadline',
        color: 'bg-gray-100 text-gray-600',
        icon: Info,
      }
  }
}

// ==========================================
// Live Transaction Calculation
// ==========================================

function calculateLiveTransaction(
  transaction: HistoryTransaction,
  currentTime: number,
  trackingEnabled: boolean
): HistoryTransaction {
  // Completed transactions retain their historical
  // classification and recorded duration.

  if (
    transaction.returned_at ||
    currentTime <= 0
  ) {
    return transaction
  }

  const borrowedTime = new Date(
    transaction.borrowed_at
  ).getTime()

  const durationSeconds = Math.max(
    0,
    Math.floor(
      (currentTime - borrowedTime) / 1000
    )
  )

  const dueTime = transaction.due_at
    ? new Date(transaction.due_at).getTime()
    : null

  const remainingSeconds =
    dueTime !== null
      ? Math.max(
          0,
          Math.floor(
            (dueTime - currentTime) / 1000
          )
        )
      : 0

  const isOverdue =
    trackingEnabled &&
    dueTime !== null &&
    currentTime > dueTime

  const isDueSoon =
    trackingEnabled &&
    dueTime !== null &&
    !isOverdue &&
    remainingSeconds <= 3600

  const overdueSeconds =
    isOverdue && dueTime !== null
      ? Math.max(
          0,
          Math.floor(
            (currentTime - dueTime) / 1000
          )
        )
      : 0

  const progressPercentage =
    transaction.allowed_duration_seconds > 0
      ? Math.min(
          100,
          Math.floor(
            (
              durationSeconds /
              transaction.allowed_duration_seconds
            ) * 100
          )
        )
      : 0

  let deadlineStatus: DeadlineStatus

  if (!trackingEnabled) {
    deadlineStatus = 'tracking_disabled'
  } else if (dueTime === null) {
    deadlineStatus = 'no_deadline'
  } else if (isOverdue) {
    deadlineStatus = 'overdue'
  } else if (isDueSoon) {
    deadlineStatus = 'due_soon'
  } else {
    deadlineStatus = 'on_time'
  }

  return {
    ...transaction,

    duration_seconds: durationSeconds,

    remaining_seconds: remainingSeconds,

    overdue_seconds: overdueSeconds,

    deadline_status: deadlineStatus,

    is_overdue: isOverdue,

    is_due_soon: isDueSoon,

    progress_percentage: progressPercentage,
  }
}

// ==========================================
// Main Transaction History Page
// ==========================================

export default function TransactionHistoryPage() {
  const [transactions, setTransactions] =
    useState<HistoryTransaction[]>([])

  const [statistics, setStatistics] =
    useState<Statistics>(defaultStatistics)

  const [trackingEnabled, setTrackingEnabled] =
    useState(true)

  const [loading, setLoading] = useState(true)

  const [error, setError] = useState('')

  // ==========================================
  // Search and Filter States
  // ==========================================

  const [search, setSearch] = useState('')

  const [status, setStatus] = useState('all')

  const [deadlineStatus, setDeadlineStatus] =
    useState('all')

  const [date, setDate] = useState('')

  // ==========================================
  // Pagination States
  // ==========================================

  const [page, setPage] = useState(1)

  const [totalPages, setTotalPages] =
    useState(1)

  const [totalCount, setTotalCount] =
    useState(0)

  // ==========================================
  // Refresh State
  // ==========================================

  const [refreshKey, setRefreshKey] =
    useState(0)

  // ==========================================
  // Server Time Synchronization
  // ==========================================

  const [currentTime, setCurrentTime] =
    useState(0)

  const [clockOffset, setClockOffset] =
    useState(0)

  // ==========================================
  // Modal State
  // ==========================================

  const [
    selectedTransactionId,
    setSelectedTransactionId,
  ] = useState<string | null>(null)

  // ==========================================
  // Load Transaction History
  // ==========================================

  useEffect(() => {
    const controller = new AbortController()

    async function loadHistory() {
      try {
        const data = await getTransactionHistory(
          page,
          controller.signal
        )

        if (controller.signal.aborted) return

        const lastPage = Math.max(
          1,
          data.totalPages
        )

        if (page > lastPage) {
          setPage(lastPage)
          return
        }

        setTransactions(data.transactions)

        setStatistics(data.statistics)

        setTrackingEnabled(
          data.overdue_tracking_enabled
        )

        setTotalPages(lastPage)

        setTotalCount(data.totalCount)

        // Synchronize the live timer with server time.

        const serverTime = new Date(
          data.server_time
        ).getTime()

        const offset = serverTime - Date.now()

        setClockOffset(offset)

        setCurrentTime(serverTime)

      } catch (err) {
        if (!controller.signal.aborted) {
          setError(
            err instanceof Error
              ? err.message
              : 'Unable to load transaction history.'
          )
        }

      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    void loadHistory()

    return () => controller.abort()

  }, [page, refreshKey])

  // ==========================================
  // Live Borrowing Timer
  // ==========================================

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(
        Date.now() + clockOffset
      )
    }, 1000)

    return () => clearInterval(timer)

  }, [clockOffset])

  // ==========================================
  // Refresh History
  // ==========================================

  function refreshHistory() {
    setLoading(true)

    setError('')

    setRefreshKey(
      (previous) => previous + 1
    )
  }

  // ==========================================
  // Change Page
  // ==========================================

  function changePage(nextPage: number) {
    if (
      nextPage < 1 ||
      nextPage > totalPages
    ) {
      return
    }

    setLoading(true)

    setError('')

    setSelectedTransactionId(null)

    setPage(nextPage)
  }

  // ==========================================
  // Clear Filters
  // ==========================================

  function clearFilters() {
    setSearch('')

    setStatus('all')

    setDeadlineStatus('all')

    setDate('')
  }

  const hasFilters =
    search.trim() !== '' ||
    status !== 'all' ||
    deadlineStatus !== 'all' ||
    date !== ''

  // ==========================================
  // Calculate Live Transactions
  // ==========================================

  const liveTransactions = transactions.map(
    (transaction) =>
      calculateLiveTransaction(
        transaction,
        currentTime,
        trackingEnabled
      )
  )

  // ==========================================
  // Selected Transaction
  // ==========================================

  const selectedTransaction =
    liveTransactions.find(
      (transaction) =>
        transaction.id === selectedTransactionId
    ) ?? null

  // ==========================================
  // Live Overdue Statistics
  // ==========================================

  const originalPageOverdueCount =
    transactions.filter(
      (transaction) => transaction.is_overdue
    ).length

  const livePageOverdueCount =
    liveTransactions.filter(
      (transaction) => transaction.is_overdue
    ).length

  const overdueCount = trackingEnabled
    ? Math.max(
        0,
        statistics.overdueBorrowings -
          originalPageOverdueCount +
          livePageOverdueCount
      )
    : 0

  // ==========================================
  // Search and Filter Transactions
  // ==========================================

  const filteredTransactions =
    liveTransactions.filter((transaction) => {
      const searchTerm =
        search.trim().toLowerCase()

      const equipment = transaction.equipment

      const matchesSearch =
        !searchTerm ||
        [
          equipment?.name,
          equipment?.item_code,
          equipment?.category,
          equipment?.locker?.name,
          equipment?.locker?.locker_code,
          equipment?.locker?.location,
        ].some((value) =>
          value?.toLowerCase().includes(
            searchTerm
          )
        )

      const matchesStatus =
        status === 'all' ||
        transaction.status === status

      const matchesDeadline =
        deadlineStatus === 'all' ||
        transaction.deadline_status ===
          deadlineStatus

      const matchesDate =
        !date ||
        getMalaysiaDate(
          transaction.borrowed_at
        ) === date

      return (
        matchesSearch &&
        matchesStatus &&
        matchesDeadline &&
        matchesDate
      )
    })

  // ==========================================
  // Statistics Cards
  // ==========================================

  const stats = [
    {
      label: 'Total Transactions',
      value: statistics.totalTransactions,
      description: 'All borrowing records',
      icon: ArrowLeftRight,
      color: 'bg-purple-100 text-purple-700',
    },
    {
      label: 'Active Borrowings',
      value: statistics.activeBorrowings,
      description: 'Equipment awaiting return',
      icon: Package,
      color: 'bg-blue-100 text-blue-700',
    },
    {
      label: 'Returned Items',
      value: statistics.returnedItems,
      description: 'Completed borrowing records',
      icon: PackageCheck,
      color: 'bg-green-100 text-green-700',
    },
    {
      label: 'Overdue Items',
      value: trackingEnabled
        ? overdueCount
        : '—',
      description: trackingEnabled
        ? 'Equipment past its deadline'
        : 'Overdue tracking disabled',
      icon: AlertTriangle,
      color: 'bg-red-100 text-red-700',
    },
    {
      label: 'On-Time Returns',
      value: statistics.onTimeReturns,
      description: 'Returned within the deadline',
      icon: CheckCircle2,
      color: 'bg-green-100 text-green-700',
    },
    {
      label: 'Late Returns',
      value: statistics.lateReturns,
      description: 'Returned after the deadline',
      icon: Clock,
      color: 'bg-orange-100 text-orange-700',
    },
  ]

  return (
    <div className="space-y-6 p-4 sm:p-6">

      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>

          <h1 className="text-2xl font-bold text-blue-950">
            Transaction History
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            View your equipment borrowing, return
            and deadline records.
          </p>

        </div>

        <button
          type="button"
          onClick={refreshHistory}
          disabled={loading}
          className="flex items-center gap-2 rounded-lg bg-blue-950 px-4 py-3 text-sm font-medium text-white transition hover:bg-blue-900 disabled:opacity-50"
        >

          <RefreshCw
            size={18}
            className={loading ? 'animate-spin' : ''}
          />

          Refresh History

        </button>

      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">

        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm"
          >

            <div className="flex items-center justify-between">

              <p className="text-sm font-medium text-gray-500">
                {stat.label}
              </p>

              <div
                className={`rounded-lg p-3 ${stat.color}`}
              >
                <stat.icon size={23} />
              </div>

            </div>

            <p className="mt-3 text-3xl font-bold text-blue-950">
              {loading || error ? '—' : stat.value}
            </p>

            <p className="mt-2 text-xs text-gray-400">
              {stat.description}
            </p>

          </div>
        ))}

      </div>

      {/* Overdue Equipment Warning */}
      {!loading &&
        !error &&
        trackingEnabled &&
        overdueCount > 0 && (

          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4"
          >

            <AlertTriangle
              size={21}
              className="mt-0.5 shrink-0 text-red-600"
            />

            <div>

              <h2 className="text-sm font-semibold text-red-800">
                Overdue Equipment Detected
              </h2>

              <p className="mt-1 text-sm text-red-700">
                You have {overdueCount} overdue{' '}
                {overdueCount === 1
                  ? 'item'
                  : 'items'}.
                Please return the equipment as soon
                as possible.
              </p>

            </div>

          </div>

        )}

      {/* Overdue Tracking Disabled */}
      {!loading &&
        !error &&
        !trackingEnabled && (

          <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">

            <Info
              size={21}
              className="mt-0.5 shrink-0 text-amber-600"
            />

            <div>

              <h2 className="text-sm font-semibold text-amber-800">
                Overdue Tracking Disabled
              </h2>

              <p className="mt-1 text-sm leading-relaxed text-amber-700">
                Your administrator has disabled active
                overdue tracking. Historical return
                classifications and recorded deadlines
                remain available.
              </p>

            </div>

          </div>

        )}

      {/* Return Performance Information */}
      {!loading &&
        !error &&
        statistics.returnsWithoutDeadline > 0 && (

          <div className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4">

            <Info
              size={20}
              className="shrink-0 text-blue-600"
            />

            <p className="text-sm text-blue-700">
              {statistics.returnsWithoutDeadline}{' '}
              completed transaction(s) have no recorded
              return deadline and are excluded from
              on-time and late return statistics.
            </p>

          </div>

        )}

      {/* Error Message */}
      {error && (

        <div
          role="alert"
          className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >

          <AlertCircle
            size={20}
            className="shrink-0"
          />

          <div className="flex-1">

            <p>{error}</p>

            <button
              type="button"
              onClick={refreshHistory}
              className="mt-2 font-medium underline"
            >
              Try again
            </button>

          </div>

        </div>

      )}

      {/* Transaction Table Container */}
      <div className="overflow-hidden rounded-xl bg-white shadow-sm">

        {/* Table Heading */}
        <div className="border-b border-gray-100 p-5">

          <h2 className="font-semibold text-blue-950">
            My Transactions
          </h2>

          <p className="mt-1 text-sm text-gray-500">
            A record of your personal equipment activities
            and return deadline performance.
          </p>

        </div>

        {/* Search and Filters */}
        <div className="flex flex-wrap items-center gap-3 border-b border-gray-200 p-5">

          {/* Search */}
          <div className="relative w-full sm:max-w-sm">

            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />

            <input
              type="text"
              aria-label="Search transactions"
              placeholder="Search equipment name or ID..."
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              className="w-full rounded-lg border border-gray-300 py-2.5 pl-10 pr-4 text-sm text-gray-900 outline-none focus:border-blue-600"
            />

          </div>

          {/* Transaction Status Filter */}
          <select
            aria-label="Filter transaction status"
            value={status}
            onChange={(event) =>
              setStatus(event.target.value)
            }
            className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm text-gray-700 outline-none focus:border-blue-600"
          >

            <option value="all">
              All Status
            </option>

            <option value="borrowed">
              Borrowed
            </option>

            <option value="returned">
              Returned
            </option>

          </select>

          {/* Deadline Status Filter */}
          <select
            aria-label="Filter deadline status"
            value={deadlineStatus}
            onChange={(event) =>
              setDeadlineStatus(event.target.value)
            }
            className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm text-gray-700 outline-none focus:border-blue-600"
          >

            <option value="all">
              All Deadlines
            </option>

            <option value="on_time">
              On Time
            </option>

            <option value="due_soon">
              Due Soon
            </option>

            <option value="overdue">
              Overdue
            </option>

            <option value="returned_on_time">
              Returned On Time
            </option>

            <option value="returned_late">
              Returned Late
            </option>

            <option value="tracking_disabled">
              Tracking Disabled
            </option>

            <option value="no_deadline">
              No Deadline
            </option>

          </select>

          {/* Date Filter */}
          <div className="flex items-center gap-2 rounded-lg border border-gray-300 px-3 py-2.5">

            <CalendarDays
              size={17}
              className="text-gray-400"
            />

            <input
              type="date"
              aria-label="Filter by borrowing date"
              title="Filter by borrowing date"
              value={date}
              onChange={(event) =>
                setDate(event.target.value)
              }
              className="bg-transparent text-sm text-gray-700 outline-none"
            />

          </div>

          {/* Clear Filters */}
          {hasFilters && (

            <button
              type="button"
              onClick={clearFilters}
              className="flex items-center gap-2 rounded-lg bg-slate-100 px-4 py-2.5 text-sm font-medium text-gray-600 transition hover:bg-slate-200"
            >

              <X size={16} />

              Clear Filters

            </button>

          )}

        </div>

        {/* Filter Information */}
        {!loading &&
          !error &&
          totalPages > 1 && (

            <div className="border-b border-amber-100 bg-amber-50 px-5 py-3 text-xs text-amber-800">
              Search and filters apply to the current
              page of transaction records. Live deadline
              changes apply to loaded records. Refresh
              history to update all statistics.
            </div>

          )}

        {/* Transaction Table */}
        <div className="overflow-x-auto">

          <table className="w-full min-w-[1200px] text-left text-sm">

            <thead className="bg-slate-50 text-gray-600">

              <tr>

                <th className="px-5 py-4 font-medium">
                  Equipment
                </th>

                <th className="px-5 py-4 font-medium">
                  Borrowed At
                </th>

                <th className="px-5 py-4 font-medium">
                  Return Deadline
                </th>

                <th className="px-5 py-4 font-medium">
                  Returned At
                </th>

                <th className="px-5 py-4 font-medium">
                  Duration
                </th>

                <th className="px-5 py-4 font-medium">
                  Status
                </th>

                <th className="px-5 py-4 font-medium">
                  Deadline Status
                </th>

                <th className="px-5 py-4 font-medium">
                  Actions
                </th>

              </tr>

            </thead>

            <tbody className="divide-y divide-gray-100">

              {loading ? (

                /* Loading State */
                <tr>

                  <td
                    colSpan={8}
                    className="p-12 text-center"
                  >

                    <Loader2
                      size={32}
                      className="mx-auto animate-spin text-blue-600"
                    />

                    <p className="mt-3 text-sm text-gray-500">
                      Loading transaction history...
                    </p>

                  </td>

                </tr>

              ) : error ? (

                /* Error State */
                <tr>

                  <td
                    colSpan={8}
                    className="p-12 text-center text-red-500"
                  >
                    Unable to load transaction history.
                  </td>

                </tr>

              ) : filteredTransactions.length === 0 ? (

                /* Empty State */
                <tr>

                  <td
                    colSpan={8}
                    className="p-12 text-center"
                  >

                    <History
                      size={44}
                      className="mx-auto mb-3 text-gray-300"
                    />

                    <p className="font-medium text-gray-700">
                      No Transactions Found
                    </p>

                    <p className="mt-2 text-sm text-gray-400">

                      {hasFilters
                        ? 'Try changing your search or filters.'
                        : 'Your equipment borrowing records will appear here.'}

                    </p>

                    {hasFilters && (

                      <button
                        type="button"
                        onClick={clearFilters}
                        className="mt-4 text-sm font-medium text-blue-600 hover:underline"
                      >
                        Clear Filters
                      </button>

                    )}

                  </td>

                </tr>

              ) : (

                filteredTransactions.map(
                  (transaction) => {

                    const equipment =
                      transaction.equipment

                    const isReturned =
                      transaction.status === 'returned'

                    const deadlineBadge =
                      getDeadlineBadge(
                        transaction.deadline_status
                      )

                    const DeadlineIcon =
                      deadlineBadge.icon

                    return (
                      <tr
                        key={transaction.id}
                        className={`transition hover:bg-slate-50 ${
                          transaction.is_overdue
                            ? 'bg-red-50/40'
                            : ''
                        }`}
                      >

                        {/* Equipment */}
                        <td className="px-5 py-4">

                          <div className="flex items-center gap-3">

                            <div className="shrink-0 rounded-lg bg-blue-50 p-3 text-blue-600">

                              <Package size={20} />

                            </div>

                            <div>

                              <p className="font-medium text-blue-950">
                                {equipment?.name ||
                                  'Unknown Equipment'}
                              </p>

                              <p className="mt-1 text-xs text-gray-500">
                                {equipment?.item_code || '—'}
                              </p>

                            </div>

                          </div>

                        </td>

                        {/* Borrowed At */}
                        <td className="whitespace-nowrap px-5 py-4 text-gray-600">

                          {formatDateTime(
                            transaction.borrowed_at
                          )}

                        </td>

                        {/* Return Deadline */}
                        <td className="whitespace-nowrap px-5 py-4">

                          <p
                            className={
                              transaction.is_overdue ||
                              transaction.is_returned_late
                                ? 'font-medium text-red-600'
                                : 'text-gray-600'
                            }
                          >

                            {transaction.due_at
                              ? formatDateTime(
                                  transaction.due_at
                                )
                              : '—'}

                          </p>

                          {transaction.due_at && (

                            <p className="mt-1 text-xs text-gray-400">

                              {formatDuration(
                                transaction.allowed_duration_seconds
                              )}{' '}
                              allowed

                            </p>

                          )}

                        </td>

                        {/* Returned At */}
                        <td className="whitespace-nowrap px-5 py-4 text-gray-600">

                          {transaction.returned_at
                            ? formatDateTime(
                                transaction.returned_at
                              )
                            : '—'}

                        </td>

                        {/* Borrowing Duration */}
                        <td className="whitespace-nowrap px-5 py-4 font-medium tabular-nums text-gray-700">

                          {formatDuration(
                            transaction.duration_seconds
                          )}

                          {!isReturned && (

                            <p className="mt-1 text-xs font-normal text-blue-500">
                              Ongoing
                            </p>

                          )}

                        </td>

                        {/* Transaction Status */}
                        <td className="px-5 py-4">

                          <span
                            className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${
                              isReturned
                                ? 'bg-green-100 text-green-700'
                                : 'bg-blue-100 text-blue-700'
                            }`}
                          >

                            {isReturned
                              ? 'Returned'
                              : 'Borrowed'}

                          </span>

                        </td>

                        {/* Deadline Status */}
                        <td className="whitespace-nowrap px-5 py-4">

                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${deadlineBadge.color}`}
                          >

                            <DeadlineIcon size={13} />

                            {deadlineBadge.label}

                          </span>

                          {/* Remaining Time */}
                          {!isReturned &&
                            trackingEnabled &&
                            transaction.due_at &&
                            !transaction.is_overdue && (

                              <p
                                className={`mt-2 flex items-center gap-1 text-xs tabular-nums ${
                                  transaction.is_due_soon
                                    ? 'text-amber-600'
                                    : 'text-gray-500'
                                }`}
                              >

                                <Timer size={13} />

                                {formatDuration(
                                  transaction.remaining_seconds
                                )}{' '}
                                remaining

                              </p>

                            )}

                          {/* Active Overdue Duration */}
                          {transaction.is_overdue && (

                            <p className="mt-2 text-xs font-medium tabular-nums text-red-600">

                              {formatDuration(
                                transaction.overdue_seconds
                              )}{' '}
                              overdue

                            </p>

                          )}

                          {/* Historical Late Return */}
                          {transaction.is_returned_late && (

                            <p className="mt-2 text-xs font-medium tabular-nums text-red-600">

                              {formatDuration(
                                transaction.overdue_seconds
                              )}{' '}
                              late

                            </p>

                          )}

                        </td>

                        {/* View Details */}
                        <td className="px-5 py-4">

                          <button
                            type="button"
                            title="View transaction details"
                            aria-label={`View transaction for ${
                              equipment?.name || 'equipment'
                            }`}
                            onClick={() =>
                              setSelectedTransactionId(
                                transaction.id
                              )
                            }
                            className="rounded-lg bg-blue-50 p-2.5 text-blue-600 transition hover:bg-blue-100"
                          >

                            <Eye size={18} />

                          </button>

                        </td>

                      </tr>
                    )
                  }
                )

              )}

            </tbody>

          </table>

        </div>

        {/* Table Footer and Pagination */}
        {!loading && !error && (

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-gray-200 px-5 py-4">

            <div>

              <p className="text-xs text-gray-500">

                Showing {filteredTransactions.length}{' '}
                of {transactions.length} loaded transactions

              </p>

              <p className="mt-1 text-xs text-gray-400">

                {totalCount} total records · Malaysia Time
                (MYT)

              </p>

            </div>

            {/* Pagination Controls */}
            {totalPages > 1 && (

              <div className="flex items-center gap-3">

                <button
                  type="button"
                  aria-label="Previous page"
                  disabled={page <= 1 || loading}
                  onClick={() =>
                    changePage(page - 1)
                  }
                  className="rounded-lg border border-gray-200 p-2 text-gray-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >

                  <ChevronLeft size={18} />

                </button>

                <span className="text-xs font-medium text-gray-600">

                  Page {page} of {totalPages}

                </span>

                <button
                  type="button"
                  aria-label="Next page"
                  disabled={
                    page >= totalPages || loading
                  }
                  onClick={() =>
                    changePage(page + 1)
                  }
                  className="rounded-lg border border-gray-200 p-2 text-gray-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >

                  <ChevronRight size={18} />

                </button>

              </div>

            )}

          </div>

        )}

      </div>

      {/* Transaction Details Modal */}
      {selectedTransaction && (

        <TransactionDetailsModal
          key={selectedTransaction.id}
          transaction={selectedTransaction}
          onClose={() =>
            setSelectedTransactionId(null)
          }
        />

      )}

    </div>
  )
}