'use client'

import {
  ClipboardList,
  X,
  Package,
  User,
  Archive,
  Clock,
  ArrowDownCircle,
  CheckCircle2,
} from 'lucide-react'

// ==========================================
// Types
// ==========================================

type Transaction = {
  id: string
  borrowed_at: string
  returned_at: string | null
  borrow_notes: string | null
  return_notes: string | null
  status: string
  duration_seconds: number

  borrower: {
    id: string
    staff_id: string
    full_name: string
  } | null

  equipment: {
    id: string
    item_code: string
    name: string
    category: string | null
    status: string

    locker: {
      id: string
      locker_code: string
      name: string
      location: string
    } | null
  } | null
}

type Props = {
  transaction: Transaction
  onClose: () => void
}

// ==========================================
// Formatting
// ==========================================

function formatDateTime(date: string) {
  return new Date(date).toLocaleString('en-MY', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kuala_Lumpur',
  })
}

function formatDuration(seconds: number) {
  const days = Math.floor(seconds / 86400)
  const hours = Math.floor((seconds % 86400) / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const remainingSeconds = seconds % 60

  const parts: string[] = []

  if (days > 0) parts.push(`${days}d`)
  if (hours > 0) parts.push(`${hours}h`)
  if (minutes > 0) parts.push(`${minutes}m`)
  if (remainingSeconds > 0) {
    parts.push(`${remainingSeconds}s`)
  }

  return parts.join(' ') || '0s'
}

// ==========================================
// Transaction Details Modal
// ==========================================

export default function TransactionDetailsModal({
  transaction,
  onClose,
}: Props) {
  const isReturned = transaction.status === 'returned'

  const equipment = transaction.equipment
  const borrower = transaction.borrower
  const locker = equipment?.locker

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="transaction-modal-title"
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-xl"
      >

        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-gray-200 p-6">

          <div className="rounded-xl bg-blue-100 p-3 text-blue-700">
            <ClipboardList size={24} />
          </div>

          <button
            type="button"
            aria-label="Close transaction details"
            onClick={onClose}
            className="rounded-lg p-2 text-gray-400 hover:bg-gray-100"
          >
            <X size={20} />
          </button>

        </div>

        {/* Modal Content */}
        <div className="space-y-5 p-6">

          <div>

            <h2
              id="transaction-modal-title"
              className="text-xl font-bold text-blue-950"
            >
              Transaction Details
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              Detailed equipment borrowing and returning information.
            </p>

          </div>

          {/* Transaction Status */}
          <div className="flex items-center justify-between">

            <p className="text-sm font-medium text-gray-600">
              Transaction Status
            </p>

            <span
              className={`rounded-full px-3 py-1.5 text-xs font-medium ${
                isReturned
                  ? 'bg-green-100 text-green-700'
                  : 'bg-purple-100 text-purple-700'
              }`}
            >
              {isReturned ? 'Returned' : 'Borrowed'}
            </span>

          </div>

          {/* Equipment and Borrower */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">

            {/* Equipment */}
            <div className="rounded-xl bg-slate-50 p-4">

              <div className="mb-3 flex items-center gap-2 text-gray-500">

                <Package size={17} />

                <p className="text-xs font-medium">
                  Equipment
                </p>

              </div>

              <p className="font-semibold text-blue-950">
                {equipment?.name || 'Unknown Equipment'}
              </p>

              <p className="mt-1 text-sm text-gray-500">
                {equipment?.item_code || '—'}
              </p>

              <p className="mt-1 text-xs text-gray-400">
                {equipment?.category || 'Uncategorized'}
              </p>

            </div>

            {/* Borrower */}
            <div className="rounded-xl bg-slate-50 p-4">

              <div className="mb-3 flex items-center gap-2 text-gray-500">

                <User size={17} />

                <p className="text-xs font-medium">
                  Borrower
                </p>

              </div>

              <p className="font-semibold text-blue-950">
                {borrower?.full_name || 'Unknown User'}
              </p>

              <p className="mt-1 text-sm text-gray-500">
                {borrower?.staff_id || '—'}
              </p>

            </div>

          </div>

          {/* Current Assigned Locker */}
          <div className="rounded-xl bg-slate-50 p-4">

            <div className="mb-3 flex items-center gap-2 text-gray-500">

              <Archive size={17} />

              <p className="text-xs font-medium">
                Current Assigned Locker
              </p>

            </div>

            <p className="font-semibold text-blue-950">
              {locker
                ? `${locker.locker_code} — ${locker.name}`
                : 'No locker information'}
            </p>

            <p className="mt-1 text-sm text-gray-500">
              {locker?.location || '—'}
            </p>

          </div>

          {/* Transaction Timeline */}
          <div>

            <h3 className="mb-4 text-sm font-semibold text-blue-950">
              Transaction Timeline
            </h3>

            <div className="space-y-4">

              {/* Borrowed */}
              <div className="flex items-start gap-3">

                <div className="rounded-lg bg-purple-100 p-2.5 text-purple-700">
                  <ArrowDownCircle size={20} />
                </div>

                <div>

                  <p className="text-sm font-medium text-gray-800">
                    Equipment Borrowed
                  </p>

                  <p className="mt-1 text-xs text-gray-500">
                    {formatDateTime(transaction.borrowed_at)}
                  </p>

                </div>

              </div>

              {/* Returned */}
              <div className="flex items-start gap-3">

                <div
                  className={`rounded-lg p-2.5 ${
                    isReturned
                      ? 'bg-green-100 text-green-700'
                      : 'bg-gray-100 text-gray-400'
                  }`}
                >
                  <CheckCircle2 size={20} />
                </div>

                <div>

                  <p className="text-sm font-medium text-gray-800">
                    {isReturned
                      ? 'Equipment Returned'
                      : 'Awaiting Return'}
                  </p>

                  <p className="mt-1 text-xs text-gray-500">
                    {transaction.returned_at
                      ? formatDateTime(transaction.returned_at)
                      : 'Equipment has not been returned.'}
                  </p>

                </div>

              </div>

            </div>

          </div>

          {/* Borrowing Duration */}
          <div className="flex items-center justify-between rounded-lg border border-blue-100 bg-blue-50 p-4">

            <div className="flex items-center gap-2 text-blue-700">

              <Clock size={18} />

              <p className="text-sm font-medium">
                Borrowing Duration
              </p>

            </div>

            <p className="font-semibold text-blue-950">
              {formatDuration(transaction.duration_seconds)}
            </p>

          </div>

          {/* Borrow Notes */}
          <div>

            <p className="mb-2 text-sm font-medium text-gray-600">
              Borrow Notes
            </p>

            <div className="whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-4 text-sm text-gray-700">
              {transaction.borrow_notes || 'No borrow notes provided.'}
            </div>

          </div>

          {/* Return Notes */}
          <div>

            <p className="mb-2 text-sm font-medium text-gray-600">
              Return Notes
            </p>

            <div className="whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-4 text-sm text-gray-700">
              {transaction.return_notes ||
                (isReturned
                  ? 'No return notes provided.'
                  : 'Equipment has not been returned yet.')}
            </div>

          </div>

          <p className="text-xs text-gray-400">
            All timestamps are displayed in Malaysia Time (UTC+8).
          </p>

        </div>

        {/* Modal Footer */}
        <div className="flex justify-end border-t border-gray-200 p-6">

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-blue-950 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-blue-900"
          >
            Close
          </button>

        </div>

      </div>

    </div>
  )
}