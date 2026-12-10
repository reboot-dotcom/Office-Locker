
'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'

import {
  Package,
  PackageCheck,
  Archive,
  MapPin,
  Clock,
  CalendarDays,
  Tag,
  Search,
  RefreshCw,
  ScanQrCode,
  AlertCircle,
  Loader2,
  FileText,
  Info,
  ChevronRight,
  Timer,
  AlertTriangle,
  CheckCircle2,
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
  description: string | null
  category: string | null
  status: string
  locker: Locker | null
}

type BorrowedItem = {
  id: string
  item_id: string
  borrowed_at: string
  due_at: string
  returned_at: string | null
  borrow_notes: string | null
  status: string
  deadline_status:
    | 'on_time'
    | 'overdue'
    | 'tracking_disabled'
  duration_seconds: number
  allowed_duration_seconds: number
  remaining_seconds: number
  overdue_seconds: number
  is_overdue: boolean
  progress_percentage: number
  equipment: Equipment | null
}

type BorrowedItemsResponse = {
  success: boolean
  staff: {
    staff_id: string
    full_name: string
  }
  borrowedItems: BorrowedItem[]
  statistics: {
    activeBorrowings: number
    overdueBorrowings: number
  }
  overdue_tracking_enabled: boolean
  count: number
  totalCount: number
  limit: number
  server_time: string
  timezone: string
}

// ==========================================
// Date Formatter
// ==========================================

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat('en-MY', {
    timeZone: 'Asia/Kuala_Lumpur',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(new Date(value))
}

// ==========================================
// Duration Formatter
// ==========================================

function formatDuration(seconds: number) {
  const total = Math.max(0, Math.floor(seconds))

  const days = Math.floor(total / 86400)
  const hours = Math.floor((total % 86400) / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const remainingSeconds = total % 60

  if (days > 0) {
    return `${days}d ${hours}h ${minutes}m ${remainingSeconds}s`
  }

  if (hours > 0) {
    return `${hours}h ${minutes}m ${remainingSeconds}s`
  }

  if (minutes > 0) {
    return `${minutes}m ${remainingSeconds}s`
  }

  return `${remainingSeconds}s`
}

// ==========================================
// Calculate Live Deadline Information
// ==========================================

function calculateDeadline(
  item: BorrowedItem,
  currentTime: number,
  trackingEnabled: boolean
) {
  const borrowedTime = new Date(
    item.borrowed_at
  ).getTime()

  const dueTime = new Date(
    item.due_at
  ).getTime()

  const duration = currentTime > 0
    ? Math.max(
        0,
        Math.floor((currentTime - borrowedTime) / 1000)
      )
    : item.duration_seconds

  const allowedDuration = Math.max(
    0,
    item.allowed_duration_seconds
  )

  const remaining = currentTime > 0
    ? Math.max(
        0,
        Math.floor((dueTime - currentTime) / 1000)
      )
    : item.remaining_seconds

  const isOverdue =
    trackingEnabled &&
    (
      currentTime > 0
        ? currentTime > dueTime
        : item.is_overdue
    )

  const overdueDuration = isOverdue
    ? currentTime > 0
      ? Math.max(
          0,
          Math.floor((currentTime - dueTime) / 1000)
        )
      : item.overdue_seconds
    : 0

  const progress = allowedDuration > 0
    ? Math.min(
        100,
        Math.max(
          0,
          (duration / allowedDuration) * 100
        )
      )
    : 0

  const isDueSoon =
    trackingEnabled &&
    !isOverdue &&
    remaining <= 3600

  return {
    duration,
    allowedDuration,
    remaining,
    isOverdue,
    overdueDuration,
    progress,
    isDueSoon,
  }
}

// ==========================================
// Retrieve Borrowed Items
// ==========================================

async function getBorrowedItems(
  signal?: AbortSignal
): Promise<BorrowedItemsResponse> {
  const response = await fetch(
    '/api/staff/borrowed-items',
    {
      method: 'GET',
      cache: 'no-store',
      signal,
    }
  )

  const data = await response.json()

  if (!response.ok || !data.success) {
    throw new Error(
      data.error || 'Unable to load borrowed equipment.'
    )
  }

  return data
}

// ==========================================
// Main Page
// ==========================================

export default function BorrowedItemsPage() {
  const [borrowedItems, setBorrowedItems] =
    useState<BorrowedItem[]>([])

  const [totalCount, setTotalCount] = useState(0)

  const [serverOverdueCount, setServerOverdueCount] =
    useState(0)

  const [trackingEnabled, setTrackingEnabled] =
    useState(true)

  const [search, setSearch] = useState('')

  const [loading, setLoading] = useState(true)

  const [error, setError] = useState('')

  const [currentTime, setCurrentTime] = useState(0)

  const clockRef = useRef<{
    serverTime: number
    receivedAt: number
  } | null>(null)

  const requestRef =
    useRef<AbortController | null>(null)

  // ==========================================
  // Refresh Borrowed Items
  // ==========================================

  const fetchBorrowedItems = useCallback(async () => {
    requestRef.current?.abort()

    const controller = new AbortController()

    requestRef.current = controller

    setLoading(true)
    setError('')

    try {
      const data = await getBorrowedItems(
        controller.signal
      )

      if (controller.signal.aborted) return

      const serverTime = new Date(
        data.server_time
      ).getTime()

      clockRef.current = {
        serverTime,
        receivedAt: performance.now(),
      }

      setBorrowedItems(data.borrowedItems)
      setTotalCount(data.totalCount)

      setServerOverdueCount(
        data.statistics.overdueBorrowings
      )

      setTrackingEnabled(
        data.overdue_tracking_enabled
      )

      setCurrentTime(serverTime)

    } catch (err) {
      if (controller.signal.aborted) return

      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load borrowed equipment.'
      )

    } finally {
      if (!controller.signal.aborted) {
        setLoading(false)
      }
    }
  }, [])

  // ==========================================
  // Initial Data Loading
  // ==========================================

  useEffect(() => {
    void fetchBorrowedItems()

    return () => {
      requestRef.current?.abort()
    }
  }, [fetchBorrowedItems])

  // ==========================================
  // Server-Synchronized Live Countdown
  // ==========================================

  useEffect(() => {
    const timer = setInterval(() => {
      const clock = clockRef.current

      if (!clock) return

      const elapsed =
        performance.now() - clock.receivedAt

      setCurrentTime(
        clock.serverTime + elapsed
      )
    }, 1000)

    return () => clearInterval(timer)
  }, [])

  // ==========================================
  // Calculate Live Equipment Information
  // ==========================================

  const liveItems = borrowedItems.map((item) => ({
    ...item,
    deadline: calculateDeadline(
      item,
      currentTime,
      trackingEnabled
    ),
  }))

  // ==========================================
  // Statistics
  // ==========================================

  const assignedLockers = new Set(
    borrowedItems
      .map((item) => item.equipment?.locker?.id)
      .filter(Boolean)
  ).size

  const loadedOverdueCount = liveItems.filter(
    (item) => item.deadline.isOverdue
  ).length

  const originalLoadedOverdueCount =
    borrowedItems.filter(
      (item) => item.is_overdue
    ).length

  const overdueCount = trackingEnabled
    ? Math.max(
        0,
        serverOverdueCount +
          loadedOverdueCount -
          originalLoadedOverdueCount
      )
    : 0

  const stats = [
    {
      label: 'Currently Borrowed',
      value: totalCount,
      description: 'Equipment awaiting return',
      icon: Package,
      color: 'bg-blue-100 text-blue-700',
      valueColor: 'text-blue-950',
    },
    {
      label: 'Assigned Lockers',
      value: assignedLockers,
      description: 'Lockers associated with displayed items',
      icon: Archive,
      color: 'bg-purple-100 text-purple-700',
      valueColor: 'text-blue-950',
    },
    {
      label: 'Overdue Items',
      value: trackingEnabled ? overdueCount : '—',
      description: trackingEnabled
        ? 'Equipment past its return deadline'
        : 'Overdue tracking is disabled',
      icon: AlertTriangle,
      color: overdueCount > 0
        ? 'bg-red-100 text-red-700'
        : 'bg-green-100 text-green-700',
      valueColor: overdueCount > 0
        ? 'text-red-600'
        : 'text-blue-950',
    },
  ]

  // ==========================================
  // Search Equipment
  // ==========================================

  const filteredItems = liveItems.filter((item) => {
    const searchTerm = search.trim().toLowerCase()

    if (!searchTerm) return true

    const equipment = item.equipment

    return [
      equipment?.name,
      equipment?.item_code,
      equipment?.category,
      equipment?.locker?.name,
      equipment?.locker?.locker_code,
      equipment?.locker?.location,
    ].some((value) =>
      value?.toLowerCase().includes(searchTerm)
    )
  })

  return (
    <div className="space-y-6 p-4 sm:p-6">

      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>
          <h1 className="text-2xl font-bold text-blue-950">
            My Borrowed Items
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            View and manage equipment currently under
            your responsibility.
          </p>
        </div>

        <button
          type="button"
          onClick={fetchBorrowedItems}
          disabled={loading}
          className="flex items-center gap-2 rounded-lg bg-blue-950 px-4 py-3 text-sm font-medium text-white transition hover:bg-blue-900 disabled:opacity-50"
        >
          <RefreshCw
            size={17}
            className={loading ? 'animate-spin' : ''}
          />

          Refresh Items
        </button>

      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">

        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm"
          >

            <div className="flex items-center justify-between">

              <p className="text-sm font-medium text-gray-500">
                {stat.label}
              </p>

              <div className={`rounded-lg p-3 ${stat.color}`}>
                <stat.icon size={22} />
              </div>

            </div>

            <p className={`mt-3 text-3xl font-bold ${stat.valueColor}`}>
              {loading || error ? '—' : stat.value}
            </p>

            <p className="mt-2 text-xs text-gray-400">
              {stat.description}
            </p>

          </div>
        ))}

      </div>

      {/* Overdue Warning */}
      {!loading &&
        !error &&
        trackingEnabled &&
        overdueCount > 0 && (

          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4"
          >

            <AlertTriangle
              size={23}
              className="mt-0.5 shrink-0 text-red-600"
            />

            <div>

              <h2 className="text-sm font-semibold text-red-800">
                Overdue Equipment Detected
              </h2>

              <p className="mt-1 text-sm leading-relaxed text-red-700">
                You have {overdueCount} overdue{' '}
                {overdueCount === 1 ? 'item' : 'items'}.
                Please return the equipment as soon as
                possible to its assigned locker.
              </p>

            </div>

          </div>

        )}

      {/* Tracking Disabled Information */}
      {!loading && !error && !trackingEnabled && (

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
              Your administrator has disabled overdue
              tracking. Return deadlines remain recorded,
              but overdue alerts and countdowns are
              currently inactive.
            </p>

          </div>

        </div>

      )}

      {/* Responsibility Information */}
      <div className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4">

        <Info
          size={21}
          className="mt-0.5 shrink-0 text-blue-600"
        />

        <div>

          <h2 className="text-sm font-semibold text-blue-800">
            Equipment Responsibility
          </h2>

          <p className="mt-1 text-sm leading-relaxed text-blue-700">
            You are responsible for all equipment borrowed
            under your account. Please return equipment to
            its assigned locker and scan its QR code to
            complete the return process.
          </p>

        </div>

      </div>

      {/* Search Section */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-white p-5 shadow-sm">

        <div className="relative w-full max-w-sm">

          <Search
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
          />

          <input
            type="text"
            aria-label="Search borrowed equipment"
            placeholder="Search equipment name or ID..."
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
            className="w-full rounded-lg border border-gray-300 py-2.5 pl-10 pr-4 text-sm text-gray-900 outline-none focus:border-blue-600"
          />

        </div>

        <Link
          href="/staff/scan"
          className="flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 transition hover:bg-slate-50"
        >
          <ScanQrCode size={18} />

          Open QR Scanner

          <ChevronRight size={15} />
        </Link>

      </div>

      {/* Record Limit Warning */}
      {!loading &&
        !error &&
        totalCount > borrowedItems.length && (

          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">

            Showing the latest {borrowedItems.length} of{' '}
            {totalCount} active borrowings. Search and
            assigned locker statistics apply to the loaded
            records only. Refresh to update overdue counts
            for records outside the displayed list.

          </div>

        )}

      {/* Error State */}
      {error ? (

        <div
          role="alert"
          className="rounded-xl bg-white p-10 text-center shadow-sm"
        >

          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-red-100 text-red-600">
            <AlertCircle size={32} />
          </div>

          <h2 className="mt-4 font-semibold text-blue-950">
            Unable to Load Borrowed Items
          </h2>

          <p className="mt-2 text-sm text-gray-500">
            {error}
          </p>

          <button
            type="button"
            onClick={fetchBorrowedItems}
            className="mt-5 rounded-lg bg-blue-950 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-900"
          >
            Try Again
          </button>

        </div>

      ) : loading ? (

        /* Loading State */
        <div className="flex min-h-64 flex-col items-center justify-center gap-3 rounded-xl bg-white p-10 shadow-sm">

          <Loader2
            size={36}
            className="animate-spin text-blue-600"
          />

          <p className="text-sm text-gray-500">
            Loading borrowed equipment...
          </p>

        </div>

      ) : borrowedItems.length === 0 ? (

        /* Empty Borrowing State */
        <div className="rounded-xl bg-white p-12 text-center shadow-sm">

          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-green-50 text-green-600">
            <PackageCheck size={40} />
          </div>

          <h2 className="mt-5 text-lg font-semibold text-blue-950">
            No Active Borrowings
          </h2>

          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-gray-500">
            You currently have no borrowed equipment.
            Scan an equipment QR code to start borrowing.
          </p>

          <Link
            href="/staff/scan"
            className="mx-auto mt-6 inline-flex items-center gap-2 rounded-lg bg-blue-950 px-5 py-3 text-sm font-medium text-white hover:bg-blue-900"
          >
            <ScanQrCode size={18} />

            Scan Equipment
          </Link>

        </div>

      ) : filteredItems.length === 0 ? (

        /* No Search Results */
        <div className="rounded-xl bg-white p-12 text-center shadow-sm">

          <Search
            size={42}
            className="mx-auto text-gray-300"
          />

          <h2 className="mt-4 font-semibold text-gray-700">
            No Matching Equipment
          </h2>

          <p className="mt-2 text-sm text-gray-500">
            Try searching with a different equipment
            name, ID or locker.
          </p>

          <button
            type="button"
            onClick={() => setSearch('')}
            className="mt-4 text-sm font-medium text-blue-600 hover:underline"
          >
            Clear Search
          </button>

        </div>

      ) : (

        /* Borrowed Equipment Cards */
        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">

          {filteredItems.map((item) => {

            const equipment = item.equipment

            const locker = equipment?.locker

            const deadline = item.deadline

            return (
              <div
                key={item.id}
                className={`overflow-hidden rounded-xl border bg-white shadow-sm ${
                  deadline.isOverdue
                    ? 'border-red-200'
                    : 'border-gray-100'
                }`}
              >

                {/* Equipment Header */}
                <div className="flex flex-wrap items-center gap-4 border-b border-gray-100 p-5">

                  <div className="rounded-xl bg-blue-100 p-4 text-blue-700">
                    <Package size={28} />
                  </div>

                  <div className="min-w-0 flex-1">

                    <h2 className="break-words text-lg font-bold text-blue-950">
                      {equipment?.name || 'Unknown Equipment'}
                    </h2>

                    <p className="mt-1 text-sm text-gray-500">
                      {equipment?.item_code || '—'}
                    </p>

                  </div>

                  {/* Status Badge */}
                  {!trackingEnabled ? (

                    <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-medium text-blue-700">
                      Borrowed
                    </span>

                  ) : deadline.isOverdue ? (

                    <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-3 py-1 text-xs font-medium text-red-700">
                      <AlertCircle size={13} />
                      Overdue
                    </span>

                  ) : deadline.isDueSoon ? (

                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-700">
                      <Clock size={13} />
                      Due Soon
                    </span>

                  ) : (

                    <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-3 py-1 text-xs font-medium text-green-700">
                      <CheckCircle2 size={13} />
                      On Time
                    </span>

                  )}

                </div>

                {/* Equipment Information */}
                <div className="space-y-5 p-5">

                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">

                    {/* Category */}
                    <div className="flex items-start gap-3">

                      <Tag
                        size={19}
                        className="mt-0.5 shrink-0 text-gray-400"
                      />

                      <div>

                        <p className="text-xs text-gray-500">
                          Category
                        </p>

                        <p className="mt-1 text-sm font-medium text-gray-800">
                          {equipment?.category || 'Uncategorized'}
                        </p>

                      </div>

                    </div>

                    {/* Assigned Locker */}
                    <div className="flex items-start gap-3">

                      <Archive
                        size={19}
                        className="mt-0.5 shrink-0 text-gray-400"
                      />

                      <div>

                        <p className="text-xs text-gray-500">
                          Assigned Locker
                        </p>

                        <p className="mt-1 text-sm font-medium text-gray-800">
                          {locker
                            ? `${locker.locker_code} — ${locker.name}`
                            : 'Not available'}
                        </p>

                      </div>

                    </div>

                    {/* Location */}
                    <div className="flex items-start gap-3">

                      <MapPin
                        size={19}
                        className="mt-0.5 shrink-0 text-gray-400"
                      />

                      <div>

                        <p className="text-xs text-gray-500">
                          Location
                        </p>

                        <p className="mt-1 text-sm font-medium text-gray-800">
                          {locker?.location || 'Not available'}
                        </p>

                      </div>

                    </div>

                    {/* Borrowing Date */}
                    <div className="flex items-start gap-3">

                      <CalendarDays
                        size={19}
                        className="mt-0.5 shrink-0 text-gray-400"
                      />

                      <div>

                        <p className="text-xs text-gray-500">
                          Borrowed At
                        </p>

                        <p className="mt-1 text-sm font-medium text-gray-800">
                          {formatDateTime(item.borrowed_at)}
                        </p>

                      </div>

                    </div>

                    {/* Return Deadline */}
                    <div className="flex items-start gap-3">

                      <CalendarDays
                        size={19}
                        className={`mt-0.5 shrink-0 ${
                          deadline.isOverdue
                            ? 'text-red-500'
                            : 'text-gray-400'
                        }`}
                      />

                      <div>

                        <p className="text-xs text-gray-500">
                          Return Deadline
                        </p>

                        <p className={`mt-1 text-sm font-medium ${
                          deadline.isOverdue
                            ? 'text-red-700'
                            : 'text-gray-800'
                        }`}>
                          {formatDateTime(item.due_at)}
                        </p>

                      </div>

                    </div>

                    {/* Allowed Borrowing Duration */}
                    <div className="flex items-start gap-3">

                      <Timer
                        size={19}
                        className="mt-0.5 shrink-0 text-gray-400"
                      />

                      <div>

                        <p className="text-xs text-gray-500">
                          Borrowing Allowance
                        </p>

                        <p className="mt-1 text-sm font-medium text-gray-800">
                          {formatDuration(deadline.allowedDuration)}
                        </p>

                      </div>

                    </div>

                  </div>

                  {/* Equipment Description */}
                  {equipment?.description && (

                    <div className="flex items-start gap-3">

                      <Info
                        size={19}
                        className="mt-0.5 shrink-0 text-gray-400"
                      />

                      <div>

                        <p className="text-xs text-gray-500">
                          Equipment Description
                        </p>

                        <p className="mt-1 break-words text-sm text-gray-700">
                          {equipment.description}
                        </p>

                      </div>

                    </div>

                  )}

                  {/* Locker Status Warning */}
                  {locker && locker.status !== 'active' && (

                    <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">

                      <AlertCircle
                        size={18}
                        className="shrink-0"
                      />

                      <p>
                        The assigned locker is currently{' '}
                        {locker.status}. Please contact
                        your administrator if you need
                        assistance returning this equipment.
                      </p>

                    </div>

                  )}

                  {/* Live Borrowing Duration */}
                  <div className="flex items-center gap-3 rounded-xl border border-blue-100 bg-blue-50 p-4">

                    <div className="rounded-lg bg-blue-100 p-3 text-blue-600">
                      <Clock size={23} />
                    </div>

                    <div>

                      <p className="text-xs font-medium text-blue-600">
                        Borrowing Duration
                      </p>

                      <p className="mt-1 text-lg font-bold tabular-nums text-blue-950">
                        {formatDuration(deadline.duration)}
                      </p>

                    </div>

                  </div>

                  {/* Live Return Countdown */}
                  {trackingEnabled && (

                    <div className={`space-y-4 rounded-xl border p-4 ${
                      deadline.isOverdue
                        ? 'border-red-200 bg-red-50'
                        : deadline.isDueSoon
                          ? 'border-amber-200 bg-amber-50'
                          : 'border-green-200 bg-green-50'
                    }`}>

                      <div className="flex items-center gap-3">

                        <div className={`rounded-lg p-3 ${
                          deadline.isOverdue
                            ? 'bg-red-100 text-red-600'
                            : deadline.isDueSoon
                              ? 'bg-amber-100 text-amber-600'
                              : 'bg-green-100 text-green-600'
                        }`}>

                          {deadline.isOverdue
                            ? <AlertTriangle size={23} />
                            : <Timer size={23} />}

                        </div>

                        <div>

                          <p className={`text-xs font-medium ${
                            deadline.isOverdue
                              ? 'text-red-700'
                              : deadline.isDueSoon
                                ? 'text-amber-700'
                                : 'text-green-700'
                          }`}>

                            {deadline.isOverdue
                              ? 'Overdue Duration'
                              : 'Remaining Borrowing Time'}

                          </p>

                          <p className={`mt-1 text-2xl font-bold tabular-nums ${
                            deadline.isOverdue
                              ? 'text-red-700'
                              : deadline.isDueSoon
                                ? 'text-amber-700'
                                : 'text-green-700'
                          }`}>

                            {formatDuration(
                              deadline.isOverdue
                                ? deadline.overdueDuration
                                : deadline.remaining
                            )}

                          </p>

                        </div>

                      </div>

                      {/* Borrowing Progress Bar */}
                      <div className="space-y-2">

                        <div className="flex items-center justify-between text-xs text-gray-600">

                          <span>Borrowing Time Used</span>

                          <span className="font-medium">
                            {Math.floor(deadline.progress)}%
                          </span>

                        </div>

                        <div
                          role="progressbar"
                          aria-label="Borrowing time used"
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={Math.floor(deadline.progress)}
                          className="h-2.5 overflow-hidden rounded-full bg-gray-200"
                        >

                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              deadline.isOverdue
                                ? 'bg-red-500'
                                : deadline.isDueSoon
                                  ? 'bg-amber-500'
                                  : 'bg-green-500'
                            }`}
                            style={{
                              width: `${deadline.progress}%`,
                            }}
                          />

                        </div>

                        <div className="flex items-center justify-between text-xs text-gray-500">

                          <span>
                            {formatDuration(deadline.duration)} elapsed
                          </span>

                          <span>
                            {formatDuration(deadline.allowedDuration)} allowed
                          </span>

                        </div>

                      </div>

                      {/* Overdue Message */}
                      {deadline.isOverdue && (

                        <p className="text-xs font-medium leading-relaxed text-red-700">
                          This equipment has exceeded its
                          borrowing deadline. Please return
                          it as soon as possible.
                        </p>

                      )}

                      {/* Due Soon Message */}
                      {deadline.isDueSoon && (

                        <p className="text-xs font-medium leading-relaxed text-amber-700">
                          Your return deadline is within
                          one hour. Please prepare to
                          return this equipment.
                        </p>

                      )}

                    </div>

                  )}

                  {/* Borrowing Notes */}
                  <div className="rounded-lg border border-gray-100 bg-slate-50 p-4">

                    <div className="flex items-center gap-2">

                      <FileText
                        size={17}
                        className="text-gray-400"
                      />

                      <p className="text-xs font-medium text-gray-500">
                        Borrowing Notes
                      </p>

                    </div>

                    <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-gray-700">
                      {item.borrow_notes || 'No notes provided.'}
                    </p>

                  </div>

                  {/* Return Action */}
                  <Link
                    href="/staff/scan"
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-950 px-4 py-3 text-sm font-medium text-white transition hover:bg-blue-900"
                  >

                    <ScanQrCode size={19} />

                    Scan QR Code to Return

                  </Link>

                </div>

              </div>
            )
          })}

        </div>

      )}

      {/* Page Footer */}
      {!loading && !error && (

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white px-5 py-4 text-xs text-gray-500 shadow-sm">

          <p>
            Showing {filteredItems.length} of {totalCount}{' '}
            borrowed items
          </p>

          <div className="flex flex-wrap items-center gap-3">

            <span className="inline-flex items-center gap-1.5">

              <span className={`h-2 w-2 rounded-full ${
                trackingEnabled
                  ? 'bg-green-500'
                  : 'bg-gray-400'
              }`} />

              {trackingEnabled
                ? 'Overdue Tracking Active'
                : 'Overdue Tracking Disabled'}

            </span>

            <span>Malaysia Time (MYT)</span>

          </div>

        </div>

      )}

    </div>
  )
}
