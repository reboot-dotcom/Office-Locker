
'use client'

import { useEffect, useRef } from 'react'
import {
  X,
  Package,
  Archive,
  MapPin,
  CalendarDays,
  Clock,
  FileText,
  ArrowLeftRight,
  Tag,
  Timer,
  AlertTriangle,
  CheckCircle2,
  Info,
  ClockAlert,
} from 'lucide-react'

// ==========================================
// Deadline Status Type
// ==========================================

export type DeadlineStatus =
  | 'on_time'
  | 'due_soon'
  | 'overdue'
  | 'returned_on_time'
  | 'returned_late'
  | 'tracking_disabled'
  | 'no_deadline'

// ==========================================
// Transaction Types
// ==========================================

export type Transaction = {
  id: string
  user_id: string
  item_id: string

  borrowed_at: string
  due_at: string | null
  returned_at: string | null

  borrow_notes: string | null
  return_notes: string | null

  status: 'borrowed' | 'returned'
  deadline_status: DeadlineStatus

  duration_seconds: number
  allowed_duration_seconds: number
  remaining_seconds: number
  overdue_seconds: number

  is_overdue: boolean
  is_due_soon: boolean
  is_returned_late: boolean

  progress_percentage: number

  equipment: {
    id: string
    item_code: string
    name: string
    description: string | null
    category: string | null
    status: string

    locker: {
      id: string
      locker_code: string
      name: string
      location: string
      status: string
    } | null
  } | null
}

type TransactionDetailsModalProps = {
  transaction: Transaction
  onClose: () => void
}

// ==========================================
// Date Formatter
// ==========================================

export function formatDateTime(value: string | null) {
  if (!value) return '—'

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

export function formatDuration(seconds: number) {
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
// Deadline Status Configuration
// ==========================================

function getDeadlineConfig(status: DeadlineStatus) {
  switch (status) {
    case 'on_time':
      return {
        label: 'On Time',
        icon: CheckCircle2,
        badge: 'bg-green-100 text-green-700',
        panel: 'border-green-200 bg-green-50',
        text: 'text-green-700',
        progress: 'bg-green-500',
        message:
          'This equipment is within its borrowing allowance.',
      }

    case 'due_soon':
      return {
        label: 'Due Soon',
        icon: ClockAlert,
        badge: 'bg-amber-100 text-amber-700',
        panel: 'border-amber-200 bg-amber-50',
        text: 'text-amber-700',
        progress: 'bg-amber-500',
        message:
          'The return deadline is within one hour. Please prepare to return this equipment.',
      }

    case 'overdue':
      return {
        label: 'Overdue',
        icon: AlertTriangle,
        badge: 'bg-red-100 text-red-700',
        panel: 'border-red-200 bg-red-50',
        text: 'text-red-700',
        progress: 'bg-red-500',
        message:
          'This equipment has exceeded its return deadline. Please return it as soon as possible.',
      }

    case 'returned_on_time':
      return {
        label: 'Returned On Time',
        icon: CheckCircle2,
        badge: 'bg-green-100 text-green-700',
        panel: 'border-green-200 bg-green-50',
        text: 'text-green-700',
        progress: 'bg-green-500',
        message:
          'This equipment was returned within the allowed borrowing duration.',
      }

    case 'returned_late':
      return {
        label: 'Returned Late',
        icon: ClockAlert,
        badge: 'bg-orange-100 text-orange-700',
        panel: 'border-orange-200 bg-orange-50',
        text: 'text-orange-700',
        progress: 'bg-orange-500',
        message:
          'This equipment was returned after its recorded return deadline.',
      }

    case 'tracking_disabled':
      return {
        label: 'Tracking Disabled',
        icon: Info,
        badge: 'bg-slate-100 text-slate-600',
        panel: 'border-slate-200 bg-slate-50',
        text: 'text-slate-600',
        progress: 'bg-slate-400',
        message:
          'Overdue tracking is currently disabled by the administrator.',
      }

    case 'no_deadline':
    default:
      return {
        label: 'No Deadline',
        icon: Info,
        badge: 'bg-slate-100 text-slate-600',
        panel: 'border-slate-200 bg-slate-50',
        text: 'text-slate-600',
        progress: 'bg-slate-400',
        message:
          'No return deadline was recorded for this transaction.',
      }
  }
}

// ==========================================
// Transaction Details Modal
// ==========================================

export default function TransactionDetailsModal({
  transaction,
  onClose,
}: TransactionDetailsModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null)

  const equipment = transaction.equipment
  const locker = equipment?.locker

  const isReturned =
    transaction.status === 'returned'

  const hasDeadline =
    Boolean(transaction.due_at)

  const deadlineStatus =
    transaction.deadline_status

  const deadlineConfig =
    getDeadlineConfig(deadlineStatus)

  const DeadlineIcon = deadlineConfig.icon

  const trackingDisabled =
    deadlineStatus === 'tracking_disabled'

  const showProgress =
    hasDeadline &&
    !trackingDisabled &&
    transaction.allowed_duration_seconds > 0

  const progressPercentage = Math.min(
    100,
    Math.max(
      0,
      transaction.progress_percentage || 0
    )
  )

  // ==========================================
  // Modal Keyboard and Scroll Behaviour
  // ==========================================

  useEffect(() => {
    const previousFocus =
      document.activeElement as HTMLElement | null

    const previousOverflow =
      document.body.style.overflow

    document.body.style.overflow = 'hidden'

    dialogRef.current
      ?.querySelector<HTMLElement>('button')
      ?.focus()

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose()
        return
      }

      // Keep keyboard focus inside the modal
      if (event.key === 'Tab') {
        const focusableElements =
          dialogRef.current?.querySelectorAll<HTMLElement>(
            'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]'
          )

        if (!focusableElements?.length) return

        const first = focusableElements[0]

        const last =
          focusableElements[
            focusableElements.length - 1
          ]

        if (
          event.shiftKey &&
          document.activeElement === first
        ) {
          event.preventDefault()
          last.focus()
        } else if (
          !event.shiftKey &&
          document.activeElement === last
        ) {
          event.preventDefault()
          first.focus()
        }
      }
    }

    document.addEventListener(
      'keydown',
      handleKeyDown
    )

    return () => {
      document.removeEventListener(
        'keydown',
        handleKeyDown
      )

      document.body.style.overflow =
        previousOverflow

      previousFocus?.focus()
    }
  }, [onClose])

  // ==========================================
  // Equipment Information
  // ==========================================

  const equipmentDetails = [
    {
      label: 'Equipment Name',
      value: equipment?.name || 'Unknown Equipment',
      icon: Package,
    },
    {
      label: 'Equipment ID',
      value: equipment?.item_code || '—',
      icon: Package,
    },
    {
      label: 'Category',
      value: equipment?.category || 'Uncategorized',
      icon: Tag,
    },
    {
      label: 'Assigned Locker',
      value: locker
        ? `${locker.locker_code} — ${locker.name}`
        : 'Not available',
      icon: Archive,
    },
    {
      label: 'Locker Location',
      value: locker?.location || 'Not available',
      icon: MapPin,
    },
  ]

  // ==========================================
  // Borrowing Information
  // ==========================================

  const borrowingDetails = [
    {
      label: 'Borrowed At',
      value: formatDateTime(
        transaction.borrowed_at
      ),
      icon: CalendarDays,
    },
    {
      label: 'Return Deadline',
      value: transaction.due_at
        ? formatDateTime(transaction.due_at)
        : 'No deadline recorded',
      icon: CalendarDays,
    },
    {
      label: 'Returned At',
      value: transaction.returned_at
        ? formatDateTime(transaction.returned_at)
        : 'Not yet returned',
      icon: CalendarDays,
    },
    {
      label: 'Borrowing Allowance',
      value: hasDeadline
        ? formatDuration(
            transaction.allowed_duration_seconds
          )
        : 'Not available',
      icon: Timer,
    },
  ]

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="transaction-details-title"
        onClick={(event) => event.stopPropagation()}
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl"
      >

        {/* Modal Header */}
        <div className="flex items-center justify-between gap-4 border-b border-gray-200 p-6">

          <div className="flex items-center gap-3">

            <div className="rounded-xl bg-blue-100 p-3 text-blue-700">
              <ArrowLeftRight size={25} />
            </div>

            <div>
              <h2
                id="transaction-details-title"
                className="text-xl font-bold text-blue-950"
              >
                Transaction Details
              </h2>

              <p className="mt-1 text-sm text-gray-500">
                Equipment borrowing and deadline information
              </p>
            </div>

          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close transaction details"
            className="rounded-lg p-2 text-gray-400 transition hover:bg-gray-100"
          >
            <X size={22} />
          </button>

        </div>

        {/* Modal Content */}
        <div className="space-y-6 overflow-y-auto p-6">

          {/* Transaction Status */}
          <div
            className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 ${
              isReturned
                ? 'border-green-200 bg-green-50'
                : 'border-blue-200 bg-blue-50'
            }`}
          >

            <div>
              <p className="text-xs text-gray-500">
                Transaction Status
              </p>

              <p
                className={`mt-1 font-semibold ${
                  isReturned
                    ? 'text-green-700'
                    : 'text-blue-700'
                }`}
              >
                {isReturned
                  ? 'Equipment Returned'
                  : 'Currently Borrowed'}
              </p>
            </div>

            <span
              className={`rounded-full px-3 py-1 text-xs font-medium ${
                isReturned
                  ? 'bg-green-100 text-green-700'
                  : 'bg-blue-100 text-blue-700'
              }`}
            >
              {isReturned ? 'Returned' : 'Borrowed'}
            </span>

          </div>

          {/* Equipment Information */}
          <section className="space-y-4">

            <h3 className="text-sm font-semibold text-blue-950">
              Equipment Information
            </h3>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">

              {equipmentDetails.map((detail) => (
                <div
                  key={detail.label}
                  className="flex items-start gap-3"
                >
                  <detail.icon
                    size={19}
                    className="mt-0.5 shrink-0 text-gray-400"
                  />

                  <div className="min-w-0">

                    <p className="text-xs text-gray-500">
                      {detail.label}
                    </p>

                    <p className="mt-1 break-words text-sm font-medium text-gray-800">
                      {detail.value}
                    </p>

                  </div>
                </div>
              ))}

            </div>

          </section>

          {/* Equipment Description */}
          {equipment?.description && (
            <div className="rounded-lg border border-gray-100 bg-slate-50 p-4">

              <p className="text-xs font-medium text-gray-500">
                Equipment Description
              </p>

              <p className="mt-2 whitespace-pre-wrap break-words text-sm text-gray-700">
                {equipment.description}
              </p>

            </div>
          )}

          {/* Borrowing Information */}
          <section className="space-y-4 border-t border-gray-100 pt-5">

            <h3 className="text-sm font-semibold text-blue-950">
              Borrowing Information
            </h3>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">

              {borrowingDetails.map((detail) => (
                <div
                  key={detail.label}
                  className="flex items-start gap-3"
                >

                  <detail.icon
                    size={19}
                    className="mt-0.5 shrink-0 text-gray-400"
                  />

                  <div className="min-w-0">

                    <p className="text-xs text-gray-500">
                      {detail.label}
                    </p>

                    <p className="mt-1 break-words text-sm font-medium text-gray-800">
                      {detail.value}
                    </p>

                  </div>

                </div>
              ))}

            </div>

          </section>

          {/* Borrowing Duration */}
          <div className="flex items-center gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4">

            <div className="rounded-lg bg-blue-100 p-3 text-blue-600">
              <Clock size={22} />
            </div>

            <div>

              <p className="text-xs font-medium text-blue-600">
                Borrowing Duration
              </p>

              <p className="mt-1 text-lg font-bold tabular-nums text-blue-950">
                {formatDuration(
                  transaction.duration_seconds
                )}
              </p>

              {!isReturned && (
                <p className="mt-1 text-xs text-blue-500">
                  Ongoing borrowing
                </p>
              )}

            </div>

          </div>

          {/* Deadline Information */}
          <section className="space-y-3">

            <h3 className="text-sm font-semibold text-blue-950">
              Deadline Information
            </h3>

            <div
              className={`space-y-4 rounded-xl border p-4 ${deadlineConfig.panel}`}
            >

              {/* Deadline Status */}
              <div className="flex flex-wrap items-center justify-between gap-3">

                <div className="flex items-center gap-3">

                  <DeadlineIcon
                    size={22}
                    className={deadlineConfig.text}
                  />

                  <div>

                    <p className="text-xs text-gray-500">
                      Deadline Status
                    </p>

                    <p
                      className={`mt-1 font-semibold ${deadlineConfig.text}`}
                    >
                      {deadlineConfig.label}
                    </p>

                  </div>

                </div>

                <span
                  className={`rounded-full px-3 py-1 text-xs font-medium ${deadlineConfig.badge}`}
                >
                  {deadlineConfig.label}
                </span>

              </div>

              {/* Remaining Borrowing Time */}
              {!isReturned &&
                hasDeadline &&
                !trackingDisabled &&
                !transaction.is_overdue && (
                  <div>

                    <p className="text-xs text-gray-500">
                      Remaining Borrowing Time
                    </p>

                    <p
                      className={`mt-1 text-xl font-bold tabular-nums ${deadlineConfig.text}`}
                    >
                      {formatDuration(
                        transaction.remaining_seconds
                      )}
                    </p>

                  </div>
                )}

              {/* Active Overdue Duration */}
              {!isReturned &&
                transaction.is_overdue && (
                  <div>

                    <p className="text-xs text-red-600">
                      Overdue Duration
                    </p>

                    <p className="mt-1 text-xl font-bold tabular-nums text-red-700">
                      {formatDuration(
                        transaction.overdue_seconds
                      )}
                    </p>

                  </div>
                )}

              {/* Historical Late Return Duration */}
              {isReturned &&
                transaction.is_returned_late && (
                  <div>

                    <p className="text-xs text-orange-600">
                      Returned Late By
                    </p>

                    <p className="mt-1 text-xl font-bold tabular-nums text-orange-700">
                      {formatDuration(
                        transaction.overdue_seconds
                      )}
                    </p>

                  </div>
                )}

              {/* Borrowing Progress */}
              {showProgress && (
                <div className="space-y-2">

                  <div className="flex items-center justify-between gap-2 text-xs text-gray-600">

                    <span>
                      Borrowing Allowance Used
                    </span>

                    <span className="font-medium tabular-nums">
                      {progressPercentage}%
                    </span>

                  </div>

                  <div
                    role="progressbar"
                    aria-label="Borrowing allowance used"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={progressPercentage}
                    className="h-2.5 overflow-hidden rounded-full bg-gray-200"
                  >

                    <div
                      className={`h-full rounded-full transition-all duration-300 ${deadlineConfig.progress}`}
                      style={{
                        width: `${progressPercentage}%`,
                      }}
                    />

                  </div>

                  <div className="flex flex-wrap justify-between gap-2 text-xs text-gray-500">

                    <span>
                      {formatDuration(
                        transaction.duration_seconds
                      )}{' '}
                      elapsed
                    </span>

                    <span>
                      {formatDuration(
                        transaction.allowed_duration_seconds
                      )}{' '}
                      allowed
                    </span>

                  </div>

                </div>
              )}

              {/* Deadline Message */}
              <p
                className={`text-xs leading-relaxed ${deadlineConfig.text}`}
              >
                {deadlineConfig.message}
              </p>

            </div>

            {!isReturned && (
              <p className="text-xs text-gray-400">
                Duration and deadline information reflect
                the last history refresh.
              </p>
            )}

          </section>

          {/* Borrowing Notes */}
          <div className="rounded-lg border border-gray-200 p-4">

            <div className="flex items-center gap-2">

              <FileText
                size={18}
                className="text-blue-600"
              />

              <h3 className="text-sm font-semibold text-blue-950">
                Borrowing Notes
              </h3>

            </div>

            <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-gray-600">
              {transaction.borrow_notes ||
                'No borrowing notes provided.'}
            </p>

          </div>

          {/* Return Notes */}
          <div className="rounded-lg border border-gray-200 p-4">

            <div className="flex items-center gap-2">

              <FileText
                size={18}
                className="text-green-600"
              />

              <h3 className="text-sm font-semibold text-blue-950">
                Return Notes
              </h3>

            </div>

            <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-gray-600">
              {!isReturned
                ? 'Equipment has not been returned.'
                : transaction.return_notes ||
                  'No return notes provided.'}
            </p>

          </div>

          {/* Transaction Reference */}
          <div className="rounded-lg bg-slate-50 p-4">

            <p className="text-xs text-gray-500">
              Transaction Reference
            </p>

            <p className="mt-1 break-all font-mono text-xs text-gray-600">
              {transaction.id}
            </p>

          </div>

          {/* Timezone Information */}
          <p className="text-xs leading-relaxed text-gray-400">
            All timestamps are displayed in Malaysia Time
            (MYT). Equipment and locker details reflect
            their current information.
          </p>

        </div>

        {/* Modal Footer */}
        <div className="flex justify-end border-t border-gray-200 p-5">

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-blue-950 px-6 py-2.5 text-sm font-medium text-white transition hover:bg-blue-900"
          >
            Close
          </button>

        </div>

      </div>

    </div>
  )
}
