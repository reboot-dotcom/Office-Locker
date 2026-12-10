'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'

import {
  ScanQrCode,
  Package,
  PackageCheck,
  ArrowLeftRight,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  MapPin,
  Archive,
  Clock,
  CalendarDays,
  Loader2,
  RefreshCw,
  LayoutDashboard,
  Info,
  X,
  Wrench,
  Tag,
  ShieldCheck,
  Layers,
} from 'lucide-react'

import QRScanner from '@/components/staff/QRScanner'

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
  locker: Locker
}

type BorrowingPolicy = {
  maintenance_mode: boolean
  max_active_borrowings: number
  default_borrowing_hours: number
  active_borrowings: number
  remaining_slots: number
  limit_reached: boolean
}

type ScanResult = {
  success: boolean
  equipment: Equipment
  action: 'borrow' | 'return' | 'blocked'
  message: string
  blockedReason: string | null
  canBorrow: boolean
  canReturn: boolean
  isBorrowedByCurrentUser: boolean

  activeTransaction: {
    id: string
    borrowed_at: string
    due_at: string
  } | null

  borrowingPolicy: BorrowingPolicy | null
  estimated_due_at: string | null
  server_time: string
  timezone: string
}

type TransactionResult = {
  transaction_id: string
  item_code: string
  equipment_name: string
  borrowed_at: string
  returned_at?: string
  due_at?: string
  borrowing_hours?: number
  active_borrowings?: number
  max_active_borrowings?: number
  status: string
}

type CompletedTransaction = {
  action: 'borrow' | 'return'
  transaction: TransactionResult
}

// ==========================================
// Date Formatter
// ==========================================

function formatDateTime(value: string) {
  if (!Number.isFinite(Date.parse(value))) {
    return 'Unavailable'
  }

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
// Status Badge
// ==========================================

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    available: 'bg-green-100 text-green-700',
    borrowed: 'bg-blue-100 text-blue-700',
    maintenance: 'bg-amber-100 text-amber-700',
    active: 'bg-green-100 text-green-700',
    inactive: 'bg-red-100 text-red-700',
  }

  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${
        styles[status] || 'bg-gray-100 text-gray-600'
      }`}
    >
      {status}
    </span>
  )
}

// ==========================================
// Borrowing Policy Card
// ==========================================

function BorrowingPolicyCard({
  policy,
  estimatedDueAt,
}: {
  policy: BorrowingPolicy
  estimatedDueAt: string | null
}) {
  const capacity = Math.min(
    100,
    Math.max(
      0,
      Math.round(
        (policy.active_borrowings /
          policy.max_active_borrowings) *
          100
      )
    )
  )

  const progressColor = policy.limit_reached
    ? 'bg-red-500'
    : capacity >= 80
      ? 'bg-amber-500'
      : 'bg-blue-600'

  return (
    <div className="space-y-4 rounded-xl border border-blue-100 bg-slate-50 p-4">

      <div className="flex items-center gap-2">
        <Clock size={19} className="text-blue-600" />

        <h3 className="font-semibold text-blue-950">
          Borrowing Information
        </h3>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">

        {/* Borrowing Duration */}
        <div className="rounded-lg border border-gray-200 bg-white p-3">

          <Clock size={19} className="text-blue-600" />

          <p className="mt-2 text-xs text-gray-500">
            Borrowing Duration
          </p>

          <p className="mt-1 text-lg font-bold text-blue-950">
            {policy.default_borrowing_hours} hours
          </p>

        </div>

        {/* Active Borrowings */}
        <div className="rounded-lg border border-gray-200 bg-white p-3">

          <Package size={19} className="text-blue-600" />

          <p className="mt-2 text-xs text-gray-500">
            Active Borrowings
          </p>

          <p className="mt-1 text-lg font-bold text-blue-950">
            {policy.active_borrowings}
            {' / '}
            {policy.max_active_borrowings}
          </p>

        </div>

        {/* Remaining Slots */}
        <div className="rounded-lg border border-gray-200 bg-white p-3">

          <Layers
            size={19}
            className={
              policy.limit_reached
                ? 'text-red-600'
                : 'text-green-600'
            }
          />

          <p className="mt-2 text-xs text-gray-500">
            Remaining Slots
          </p>

          <p
            className={`mt-1 text-lg font-bold ${
              policy.limit_reached
                ? 'text-red-600'
                : 'text-green-700'
            }`}
          >
            {policy.remaining_slots}
            {' '}
            {policy.remaining_slots === 1
              ? 'item'
              : 'items'}
          </p>

        </div>

        {/* Estimated Return Deadline */}
        <div className="rounded-lg border border-gray-200 bg-white p-3">

          <CalendarDays
            size={19}
            className="text-blue-600"
          />

          <p className="mt-2 text-xs text-gray-500">
            Estimated Return Deadline
          </p>

          <p className="mt-1 text-sm font-semibold text-blue-950">
            {estimatedDueAt
              ? formatDateTime(estimatedDueAt)
              : 'Unavailable'}
          </p>

          {estimatedDueAt && (
            <p className="mt-1 text-xs text-gray-400">
              Malaysia Time (MYT)
            </p>
          )}

        </div>

      </div>

      {/* Borrowing Capacity */}
      <div className="space-y-2">

        <div className="flex items-center justify-between text-xs">

          <span className="font-medium text-gray-600">
            Borrowing Capacity
          </span>

          <span
            className={`font-semibold ${
              policy.limit_reached
                ? 'text-red-600'
                : 'text-blue-700'
            }`}
          >
            {capacity}%
          </span>

        </div>

        <div
          role="progressbar"
          aria-label="Borrowing capacity"
          aria-valuenow={capacity}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-2.5 overflow-hidden rounded-full bg-gray-200"
        >
          <div
            className={`h-full rounded-full transition-all ${progressColor}`}
            style={{ width: `${capacity}%` }}
          />
        </div>

        <p className="text-xs text-gray-500">
          {policy.active_borrowings} of{' '}
          {policy.max_active_borrowings} borrowing
          slots used.
        </p>

      </div>

      {/* Policy Information */}
      <div className="flex items-start gap-2 rounded-lg bg-blue-50 p-3 text-xs leading-relaxed text-blue-700">

        <Info size={17} className="shrink-0" />

        <p>
          These policies reflect the settings at scan
          time. Final borrowing eligibility and the
          actual return deadline will be determined
          when borrowing is confirmed.
        </p>

      </div>

    </div>
  )
}

// ==========================================
// Main Scanner Page
// ==========================================

export default function ScanPage() {
  const router = useRouter()

  const requestLock = useRef(false)

  const [qrCode, setQrCode] = useState('')

  const [scanResult, setScanResult] =
    useState<ScanResult | null>(null)

  const [notes, setNotes] = useState('')
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const [showConfirmation, setShowConfirmation] =
    useState(false)

  const [completedTransaction, setCompletedTransaction] =
    useState<CompletedTransaction | null>(null)

  const [scannerKey, setScannerKey] = useState(0)

  // ==========================================
  // Scan Equipment
  // ==========================================

  async function handleScan(scannedCode: string) {
    if (requestLock.current) return

    requestLock.current = true

    setLoading(true)
    setError('')
    setScanResult(null)
    setCompletedTransaction(null)
    setShowConfirmation(false)
    setNotes('')

    const normalizedCode =
      scannedCode.trim().toLowerCase()

    setQrCode(normalizedCode)

    try {
      const response = await fetch('/api/staff/scan', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          qrCode: normalizedCode,
        }),
        cache: 'no-store',
      })

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(
          data.error || 'Unable to identify equipment.'
        )
      }

      setScanResult(data)

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Something went wrong. Please try again.'
      )

    } finally {
      requestLock.current = false
      setLoading(false)
    }
  }

  // ==========================================
  // Confirm Borrowing or Returning
  // ==========================================

  async function handleTransaction() {
    if (
      !scanResult ||
      !qrCode ||
      requestLock.current
    ) {
      return
    }

    const action = scanResult.action

    if (
      action === 'blocked' ||
      (action === 'borrow' && !scanResult.canBorrow) ||
      (action === 'return' && !scanResult.canReturn)
    ) {
      return
    }

    requestLock.current = true

    setSubmitting(true)
    setError('')

    const endpoint =
      action === 'borrow'
        ? '/api/staff/borrow'
        : '/api/staff/return'

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          qrCode,
          notes: notes.trim(),
        }),
        cache: 'no-store',
      })

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(
          data.error ||
            'Transaction could not be completed.'
        )
      }

      if (!data.transaction) {
        throw new Error(
          'Transaction result unavailable. Please check My Items or Transaction History before trying again.'
        )
      }

      setCompletedTransaction({
        action,
        transaction: data.transaction,
      })

      setShowConfirmation(false)
      setScanResult(null)
      setNotes('')

      router.refresh()

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to confirm the transaction. Please check your transaction history before trying again.'
      )

      // Clear outdated scan information.
      // Staff must scan again to retrieve current status.
      setShowConfirmation(false)
      setScanResult(null)
      setScannerKey((previous) => previous + 1)

    } finally {
      requestLock.current = false
      setSubmitting(false)
    }
  }

  // ==========================================
  // Reset Scanner
  // ==========================================

  function resetScanner() {
    if (requestLock.current) return

    setQrCode('')
    setScanResult(null)
    setNotes('')
    setError('')
    setCompletedTransaction(null)
    setShowConfirmation(false)

    setScannerKey((previous) => previous + 1)
  }

  // ==========================================
  // Derived Values
  // ==========================================

  const equipment = scanResult?.equipment

  const policy = scanResult?.borrowingPolicy

  const isBorrowAction =
    scanResult?.action === 'borrow' &&
    scanResult.canBorrow

  const isReturnAction =
    scanResult?.action === 'return' &&
    scanResult.canReturn

  const isBlocked =
    !!scanResult &&
    !isBorrowAction &&
    !isReturnAction

  const completed = completedTransaction?.transaction

  const completedRemainingSlots =
    typeof completed?.active_borrowings === 'number' &&
    typeof completed?.max_active_borrowings === 'number'
      ? Math.max(
          0,
          completed.max_active_borrowings -
            completed.active_borrowings
        )
      : null

  return (
    <div className="space-y-6 p-4 sm:p-6">

      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>
          <h1 className="text-2xl font-bold text-blue-950">
            Scan QR Code
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            Scan equipment QR codes to borrow or return
            office equipment.
          </p>
        </div>

        <Link
          href="/staff/dashboard"
          className="flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          <LayoutDashboard size={17} />
          Back to Dashboard
        </Link>

      </div>

      {/* Error Message */}
      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >

          <AlertCircle size={20} className="shrink-0" />

          <p className="flex-1">{error}</p>

          <button
            type="button"
            aria-label="Dismiss error"
            onClick={() => setError('')}
          >
            <X size={18} />
          </button>

        </div>
      )}

      {/* Successful Transaction */}
      {completedTransaction && completed ? (

        <div className="mx-auto max-w-2xl rounded-xl bg-white p-6 shadow-sm sm:p-8">

          <div className="text-center">

            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-green-100 text-green-600">
              <CheckCircle2 size={44} />
            </div>

            <h2 className="mt-5 text-2xl font-bold text-blue-950">
              {completedTransaction.action === 'borrow'
                ? 'Equipment Borrowed Successfully!'
                : 'Equipment Returned Successfully!'}
            </h2>

            <p className="mt-2 text-sm text-gray-500">
              Your transaction has been recorded
              successfully.
            </p>

          </div>

          {/* Transaction Summary */}
          <div className="mt-6 space-y-4 rounded-xl border border-gray-200 bg-slate-50 p-5">

            <div className="flex items-center gap-4">

              <div className="rounded-xl bg-blue-100 p-3 text-blue-700">
                <Package size={26} />
              </div>

              <div className="min-w-0 flex-1">

                <h3 className="break-words font-semibold text-blue-950">
                  {completed.equipment_name}
                </h3>

                <p className="mt-1 text-sm text-gray-500">
                  {completed.item_code}
                </p>

              </div>

              <StatusBadge status={completed.status} />

            </div>

            <div className="border-t border-gray-200" />

            {/* Borrowed At */}
            <div className="flex flex-wrap justify-between gap-2 text-sm">

              <span className="text-gray-500">
                Borrowed At
              </span>

              <span className="font-medium text-gray-800">
                {formatDateTime(completed.borrowed_at)}
              </span>

            </div>

            {/* Borrowing Duration */}
            {typeof completed.borrowing_hours ===
              'number' && (

              <div className="flex flex-wrap justify-between gap-2 text-sm">

                <span className="text-gray-500">
                  Borrowing Duration
                </span>

                <span className="font-medium text-gray-800">
                  {completed.borrowing_hours} hours
                </span>

              </div>
            )}

            {/* Confirmed Return Deadline */}
            {completedTransaction.action === 'borrow' &&
              completed.due_at && (

              <div className="rounded-lg border border-blue-200 bg-blue-50 p-4">

                <div className="flex items-start gap-3">

                  <CalendarDays
                    size={22}
                    className="shrink-0 text-blue-600"
                  />

                  <div>

                    <p className="text-xs font-medium text-blue-700">
                      Confirmed Return Deadline
                    </p>

                    <p className="mt-1 text-lg font-bold text-blue-950">
                      {formatDateTime(completed.due_at)}
                    </p>

                    <p className="mt-1 text-xs text-blue-600">
                      Please return the equipment before
                      this deadline.
                    </p>

                  </div>

                </div>

              </div>
            )}

            {/* Returned At */}
            {completed.returned_at && (

              <div className="flex flex-wrap justify-between gap-2 text-sm">

                <span className="text-gray-500">
                  Returned At
                </span>

                <span className="font-medium text-gray-800">
                  {formatDateTime(completed.returned_at)}
                </span>

              </div>
            )}

            {/* Updated Borrowing Count */}
            {typeof completed.active_borrowings ===
              'number' &&
              typeof completed.max_active_borrowings ===
                'number' && (

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">

                <div className="rounded-lg border border-gray-200 bg-white p-4">

                  <p className="text-xs text-gray-500">
                    Active Borrowings
                  </p>

                  <p className="mt-1 text-xl font-bold text-blue-950">
                    {completed.active_borrowings}
                    {' / '}
                    {completed.max_active_borrowings}
                  </p>

                </div>

                <div className="rounded-lg border border-gray-200 bg-white p-4">

                  <p className="text-xs text-gray-500">
                    Remaining Slots
                  </p>

                  <p className="mt-1 text-xl font-bold text-green-700">
                    {completedRemainingSlots}
                  </p>

                </div>

              </div>
            )}

            <p className="text-right text-xs text-gray-400">
              Malaysia Time (MYT)
            </p>

          </div>

          {/* Success Information */}
          <div className="mt-5 flex items-start gap-3 rounded-lg bg-green-50 p-4 text-sm text-green-700">

            <Info size={19} className="shrink-0" />

            <p>
              {completedTransaction.action === 'borrow'
                ? 'You are responsible for this equipment until it is returned. Please handle it with care and return it before the deadline.'
                : 'Thank you for returning the equipment. It is now available for other staff members.'}
            </p>

          </div>

          {/* Success Actions */}
          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2">

            <button
              type="button"
              onClick={resetScanner}
              className="flex items-center justify-center gap-2 rounded-lg bg-blue-950 px-4 py-3 text-sm font-medium text-white hover:bg-blue-900"
            >
              <ScanQrCode size={18} />
              Scan Another Equipment
            </button>

            <Link
              href={
                completedTransaction.action === 'borrow'
                  ? '/staff/my-items'
                  : '/staff/history'
              }
              className="flex items-center justify-center gap-2 rounded-lg border border-gray-300 px-4 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              <Package size={18} />

              {completedTransaction.action === 'borrow'
                ? 'View My Items'
                : 'View Transaction History'}
            </Link>

          </div>

          <Link
            href="/staff/dashboard"
            className="mt-4 flex items-center justify-center gap-2 text-sm font-medium text-blue-700 hover:underline"
          >
            <LayoutDashboard size={17} />
            Back to Dashboard
          </Link>

        </div>

      ) : (

        <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">

          {/* Left Section - QR Scanner */}
          <div className="space-y-6">

            {!scanResult ? (

              <QRScanner
                key={scannerKey}
                onScan={handleScan}
                disabled={loading || submitting}
              />

            ) : (

              <div className="rounded-xl bg-white p-6 shadow-sm">

                <div className="flex items-center gap-3">

                  <div className="rounded-lg bg-green-100 p-3 text-green-700">
                    <ScanQrCode size={25} />
                  </div>

                  <div>

                    <h2 className="font-semibold text-blue-950">
                      QR Code Detected
                    </h2>

                    <p className="mt-1 text-sm text-gray-500">
                      Equipment information retrieved
                      successfully.
                    </p>

                  </div>

                </div>

                <div className="mt-5 flex items-center gap-3 rounded-lg bg-green-50 p-4 text-sm text-green-700">

                  <CheckCircle2 size={20} />

                  Equipment identified successfully.

                </div>

                <button
                  type="button"
                  onClick={resetScanner}
                  disabled={submitting}
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg border border-gray-300 px-4 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                >
                  <RefreshCw size={17} />
                  Scan Another QR Code
                </button>

              </div>

            )}

            {/* Instructions */}
            <div className="rounded-xl bg-white p-6 shadow-sm">

              <div className="flex items-center gap-2">

                <Info size={20} className="text-blue-600" />

                <h2 className="font-semibold text-blue-950">
                  How It Works
                </h2>

              </div>

              <div className="mt-5 space-y-5">

                {[
                  {
                    title: 'Locate the QR Code',
                    description:
                      'Find the QR code attached to the office equipment.',
                  },
                  {
                    title: 'Scan the Equipment',
                    description:
                      'Use your camera, upload a QR image or enter the code manually.',
                  },
                  {
                    title: 'Review Equipment Details',
                    description:
                      'Check the equipment information, borrowing policies and available actions.',
                  },
                  {
                    title: 'Confirm Transaction',
                    description:
                      'Confirm borrowing or returning to complete the transaction.',
                  },
                ].map((step, index) => (

                  <div
                    key={step.title}
                    className="flex items-start gap-3"
                  >

                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-100 text-sm font-semibold text-blue-700">
                      {index + 1}
                    </div>

                    <div>

                      <h3 className="text-sm font-medium text-blue-950">
                        {step.title}
                      </h3>

                      <p className="mt-1 text-xs leading-relaxed text-gray-500">
                        {step.description}
                      </p>

                    </div>

                  </div>

                ))}

              </div>

            </div>

          </div>

          {/* Right Section - Equipment Details */}
          <div className="overflow-hidden rounded-xl bg-white shadow-sm">

            <div className="border-b border-gray-200 p-5">

              <h2 className="font-semibold text-blue-950">
                Equipment Information
              </h2>

              <p className="mt-1 text-sm text-gray-500">
                Review equipment details before
                proceeding.
              </p>

            </div>

            {loading ? (

              <div className="flex min-h-80 flex-col items-center justify-center gap-3 p-8">

                <Loader2
                  size={36}
                  className="animate-spin text-blue-600"
                />

                <p className="text-sm font-medium text-gray-700">
                  Retrieving equipment information...
                </p>

              </div>

            ) : !equipment || !scanResult ? (

              <div className="flex min-h-80 flex-col items-center justify-center p-8 text-center">

                <div className="rounded-full bg-slate-100 p-5 text-gray-400">
                  <Package size={44} />
                </div>

                <h3 className="mt-5 font-semibold text-gray-700">
                  No Equipment Scanned
                </h3>

                <p className="mt-2 max-w-xs text-sm leading-relaxed text-gray-500">
                  Scan an equipment QR code to view its
                  information and available actions.
                </p>

              </div>

            ) : (

              <div className="space-y-5 p-5">

                {/* Equipment Summary */}
                <div className="flex flex-wrap items-center gap-4 rounded-xl border border-gray-200 bg-slate-50 p-4">

                  <div className="rounded-xl bg-blue-100 p-4 text-blue-700">
                    <Package size={30} />
                  </div>

                  <div className="min-w-0 flex-1">

                    <h3 className="break-words text-lg font-bold text-blue-950">
                      {equipment.name}
                    </h3>

                    <p className="mt-1 text-sm text-gray-500">
                      {equipment.item_code}
                    </p>

                  </div>

                  <StatusBadge status={equipment.status} />

                </div>

                {/* Equipment Details */}
                <div className="space-y-4">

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
                        {equipment.category ||
                          'Uncategorized'}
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
                        {equipment.locker.locker_code}
                        {' — '}
                        {equipment.locker.name}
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
                        {equipment.locker.location}
                      </p>

                    </div>

                  </div>

                  {/* Locker Status */}
                  <div className="flex items-start gap-3">

                    <ShieldCheck
                      size={19}
                      className="mt-0.5 shrink-0 text-gray-400"
                    />

                    <div>

                      <p className="mb-2 text-xs text-gray-500">
                        Locker Status
                      </p>

                      <StatusBadge
                        status={equipment.locker.status}
                      />

                    </div>

                  </div>

                  {/* Description */}
                  {equipment.description && (

                    <div className="flex items-start gap-3">

                      <Info
                        size={19}
                        className="mt-0.5 shrink-0 text-gray-400"
                      />

                      <div>

                        <p className="text-xs text-gray-500">
                          Description
                        </p>

                        <p className="mt-1 break-words text-sm text-gray-700">
                          {equipment.description}
                        </p>

                      </div>

                    </div>

                  )}

                </div>

                {/* Dynamic Borrowing Policies */}
                {policy && (

                  <BorrowingPolicyCard
                    policy={policy}
                    estimatedDueAt={
                      scanResult.estimated_due_at
                    }
                  />

                )}

                {/* Active Borrowing Information */}
                {scanResult.activeTransaction && (

                  <div className="space-y-3 rounded-xl border border-blue-200 bg-blue-50 p-4">

                    <div className="flex items-start gap-3">

                      <Clock
                        size={20}
                        className="shrink-0 text-blue-600"
                      />

                      <div>

                        <p className="text-sm font-semibold text-blue-800">
                          Currently Borrowed by You
                        </p>

                        <p className="mt-1 text-xs text-blue-700">
                          Borrowed on{' '}
                          {formatDateTime(
                            scanResult.activeTransaction
                              .borrowed_at
                          )}
                        </p>

                      </div>

                    </div>

                    {/* Recorded Return Deadline */}
                    {scanResult.activeTransaction.due_at && (

                      <div className="flex items-start gap-3 border-t border-blue-200 pt-3">

                        <CalendarDays
                          size={20}
                          className="shrink-0 text-blue-600"
                        />

                        <div>

                          <p className="text-xs font-medium text-blue-700">
                            Recorded Return Deadline
                          </p>

                          <p className="mt-1 text-sm font-semibold text-blue-950">
                            {formatDateTime(
                              scanResult.activeTransaction
                                .due_at
                            )}
                          </p>

                          <p className="mt-1 text-xs text-blue-600">
                            Malaysia Time (MYT)
                          </p>

                        </div>

                      </div>

                    )}

                  </div>

                )}

                {/* Availability Message */}
                <div
                  className={`flex items-start gap-3 rounded-lg border p-4 text-sm ${
                    isBorrowAction
                      ? 'border-green-200 bg-green-50 text-green-700'
                      : isReturnAction
                        ? 'border-blue-200 bg-blue-50 text-blue-700'
                        : 'border-amber-200 bg-amber-50 text-amber-700'
                  }`}
                >

                  {isBlocked ? (

                    equipment.status === 'maintenance' ||
                    scanResult.blockedReason ===
                      'MAINTENANCE_MODE' ? (

                      <Wrench
                        size={20}
                        className="shrink-0"
                      />

                    ) : (

                      <AlertTriangle
                        size={20}
                        className="shrink-0"
                      />

                    )

                  ) : (

                    <CheckCircle2
                      size={20}
                      className="shrink-0"
                    />

                  )}

                  <div>

                    {scanResult.blockedReason ===
                      'MAINTENANCE_MODE' && (

                      <p className="mb-1 font-semibold">
                        System Maintenance
                      </p>

                    )}

                    {scanResult.blockedReason ===
                      'BORROWING_LIMIT_REACHED' && (

                      <p className="mb-1 font-semibold">
                        Borrowing Limit Reached
                      </p>

                    )}

                    {scanResult.blockedReason ===
                      'BORROWED_BY_ANOTHER_STAFF' && (

                      <p className="mb-1 font-semibold">
                        Equipment Currently Borrowed
                      </p>

                    )}

                    {scanResult.blockedReason ===
                      'LOCKER_UNAVAILABLE' && (

                      <p className="mb-1 font-semibold">
                        Locker Unavailable
                      </p>

                    )}

                    {scanResult.blockedReason ===
                      'EQUIPMENT_MAINTENANCE' && (

                      <p className="mb-1 font-semibold">
                        Equipment Under Maintenance
                      </p>

                    )}

                    <p>{scanResult.message}</p>

                  </div>

                </div>

                {/* Borrowing Limit Action */}
                {scanResult.blockedReason ===
                  'BORROWING_LIMIT_REACHED' && (

                  <Link
                    href="/staff/my-items"
                    className="flex w-full items-center justify-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-medium text-blue-700 hover:bg-blue-100"
                  >
                    <Package size={18} />
                    View My Borrowed Items
                  </Link>

                )}

                {/* Borrowing / Returning Notes */}
                {!isBlocked && (

                  <div className="space-y-2">

                    <label
                      htmlFor="transaction-notes"
                      className="text-sm font-medium text-blue-950"
                    >

                      {isBorrowAction
                        ? 'Borrowing Notes'
                        : 'Return Notes'}

                      <span className="ml-1 font-normal text-gray-400">
                        (Optional)
                      </span>

                    </label>

                    <textarea
                      id="transaction-notes"
                      value={notes}
                      onChange={(event) =>
                        setNotes(event.target.value)
                      }
                      maxLength={500}
                      rows={4}
                      disabled={submitting}
                      placeholder={
                        isBorrowAction
                          ? 'Enter your purpose of borrowing...'
                          : 'Describe the equipment condition upon return...'
                      }
                      className="w-full resize-none rounded-lg border border-gray-300 p-3 text-sm text-gray-800 outline-none focus:border-blue-600 disabled:bg-gray-100"
                    />

                    <p className="text-right text-xs text-gray-400">
                      {notes.length}/500 characters
                    </p>

                  </div>

                )}

                {/* Borrow Equipment Button */}
                {isBorrowAction && (

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() =>
                      setShowConfirmation(true)
                    }
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-950 px-4 py-3 text-sm font-medium text-white hover:bg-blue-900 disabled:opacity-50"
                  >
                    <ArrowLeftRight size={19} />
                    Borrow Equipment
                  </button>

                )}

                {/* Return Equipment Button */}
                {isReturnAction && (

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() =>
                      setShowConfirmation(true)
                    }
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-green-600 px-4 py-3 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50"
                  >
                    <PackageCheck size={19} />
                    Return Equipment
                  </button>

                )}

                {/* Blocked Equipment */}
                {isBlocked && (

                  <div className="space-y-3">

                    <div className="flex w-full items-center justify-center gap-2 rounded-lg bg-gray-100 px-4 py-3 text-sm font-medium text-gray-500">

                      <AlertCircle size={18} />

                      Transaction Unavailable

                    </div>

                    <button
                      type="button"
                      onClick={resetScanner}
                      className="flex w-full items-center justify-center gap-2 rounded-lg border border-gray-300 px-4 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50"
                    >
                      <ScanQrCode size={19} />
                      Scan Another Equipment
                    </button>

                  </div>

                )}

              </div>

            )}

          </div>

        </div>

      )}

      {/* Transaction Confirmation Modal */}
      {showConfirmation && equipment && !isBlocked && (

        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">

          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirmation-title"
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white shadow-xl"
          >

            {/* Modal Header */}
            <div className="flex items-center gap-3 border-b border-gray-200 p-5">

              <div
                className={`rounded-xl p-3 ${
                  isBorrowAction
                    ? 'bg-blue-100 text-blue-700'
                    : 'bg-green-100 text-green-700'
                }`}
              >

                {isBorrowAction ? (

                  <ArrowLeftRight size={24} />

                ) : (

                  <PackageCheck size={24} />

                )}

              </div>

              <div className="flex-1">

                <h2
                  id="confirmation-title"
                  className="font-bold text-blue-950"
                >
                  {isBorrowAction
                    ? 'Confirm Borrowing'
                    : 'Confirm Return'}
                </h2>

                <p className="mt-1 text-xs text-gray-500">
                  Please review before confirming.
                </p>

              </div>

              <button
                type="button"
                aria-label="Close confirmation"
                disabled={submitting}
                onClick={() =>
                  setShowConfirmation(false)
                }
                className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 disabled:opacity-50"
              >
                <X size={20} />
              </button>

            </div>

            {/* Modal Content */}
            <div className="space-y-4 p-5">

              <p className="text-sm leading-relaxed text-gray-600">

                Are you sure you want to{' '}

                <strong>
                  {isBorrowAction ? 'borrow' : 'return'}
                </strong>

                {' '}this equipment?

              </p>

              {/* Equipment Summary */}
              <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-slate-50 p-4">

                <div className="rounded-lg bg-blue-100 p-3 text-blue-700">
                  <Package size={23} />
                </div>

                <div>

                  <h3 className="font-semibold text-blue-950">
                    {equipment.name}
                  </h3>

                  <p className="mt-1 text-xs text-gray-500">
                    {equipment.item_code}
                  </p>

                </div>

              </div>

              {/* Borrowing Confirmation Policy */}
              {isBorrowAction && policy && (

                <div className="space-y-3 rounded-lg border border-blue-200 bg-blue-50 p-4">

                  <div className="flex items-center gap-2">

                    <Clock
                      size={18}
                      className="text-blue-600"
                    />

                    <h3 className="text-sm font-semibold text-blue-950">
                      Borrowing Policy
                    </h3>

                  </div>

                  <div className="flex flex-wrap justify-between gap-2 text-xs">

                    <span className="text-blue-700">
                      Borrowing Duration
                    </span>

                    <span className="font-semibold text-blue-950">
                      {policy.default_borrowing_hours}
                      {' '}hours
                    </span>

                  </div>

                  <div className="flex flex-wrap justify-between gap-2 text-xs">

                    <span className="text-blue-700">
                      Active Borrowings After Confirmation
                      (Estimated)
                    </span>

                    <span className="font-semibold text-blue-950">
                      {policy.active_borrowings + 1}
                      {' / '}
                      {policy.max_active_borrowings}
                    </span>

                  </div>

                  {scanResult?.estimated_due_at && (

                    <div className="border-t border-blue-200 pt-3">

                      <p className="text-xs text-blue-700">
                        Estimated Return Deadline
                      </p>

                      <p className="mt-1 text-sm font-bold text-blue-950">
                        {formatDateTime(
                          scanResult.estimated_due_at
                        )}
                      </p>

                      <p className="mt-1 text-xs text-blue-600">
                        Malaysia Time (MYT)
                      </p>

                    </div>

                  )}

                  <p className="text-xs leading-relaxed text-blue-700">
                    Final eligibility and the actual
                    deadline will be determined by the
                    server when you confirm.
                  </p>

                </div>

              )}

              {/* Return Confirmation Deadline */}
              {isReturnAction &&
                scanResult?.activeTransaction?.due_at && (

                <div className="rounded-lg border border-blue-200 bg-blue-50 p-4">

                  <div className="flex items-start gap-3">

                    <CalendarDays
                      size={20}
                      className="shrink-0 text-blue-600"
                    />

                    <div>

                      <p className="text-xs text-blue-700">
                        Recorded Return Deadline
                      </p>

                      <p className="mt-1 text-sm font-semibold text-blue-950">
                        {formatDateTime(
                          scanResult.activeTransaction
                            .due_at
                        )}
                      </p>

                      <p className="mt-1 text-xs text-blue-600">
                        Malaysia Time (MYT)
                      </p>

                    </div>

                  </div>

                </div>

              )}

              {/* Notes Summary */}
              {notes.trim() && (

                <div className="rounded-lg bg-slate-50 p-4">

                  <p className="text-xs font-medium text-gray-500">
                    {isBorrowAction
                      ? 'Borrowing Notes'
                      : 'Return Notes'}
                  </p>

                  <p className="mt-2 whitespace-pre-wrap break-words text-sm text-gray-700">
                    {notes.trim()}
                  </p>

                </div>

              )}

              {/* Responsibility Notice */}
              <div className="flex items-start gap-3 rounded-lg bg-blue-50 p-4 text-xs leading-relaxed text-blue-700">

                <Info size={18} className="shrink-0" />

                <p>
                  {isBorrowAction
                    ? 'By confirming, you accept responsibility for this equipment until it is returned.'
                    : 'Please ensure the equipment has been physically returned to its assigned locker before confirming.'}
                </p>

              </div>

            </div>

            {/* Modal Footer */}
            <div className="flex flex-wrap justify-end gap-3 border-t border-gray-200 p-5">

              <button
                type="button"
                disabled={submitting}
                onClick={() =>
                  setShowConfirmation(false)
                }
                className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={submitting}
                onClick={handleTransaction}
                className={`flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50 ${
                  isBorrowAction
                    ? 'bg-blue-950 hover:bg-blue-900'
                    : 'bg-green-600 hover:bg-green-700'
                }`}
              >

                {submitting ? (

                  <Loader2
                    size={17}
                    className="animate-spin"
                  />

                ) : (

                  <CheckCircle2 size={17} />

                )}

                {submitting
                  ? 'Processing...'
                  : isBorrowAction
                    ? 'Confirm Borrowing'
                    : 'Confirm Return'}

              </button>

            </div>

          </div>

        </div>

      )}

    </div>
  )
}