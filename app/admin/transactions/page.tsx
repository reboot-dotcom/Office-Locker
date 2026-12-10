'use client'

import { useCallback, useEffect, useState } from 'react'

import {
  ClipboardList,
  ArrowLeftRight,
  CheckCircle2,
  CalendarDays,
  Search,
  RefreshCw,
  Eye,
  Package,
  Clock,
} from 'lucide-react'

import TransactionDetailsModal from '@/components/admin/TransactionDetailsModal'

// ==========================================
// Types
// ==========================================

type Transaction = {
  id: string
  user_id: string
  item_id: string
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

type Statistics = {
  total: number
  borrowed: number
  returned: number
  today: number
}

// ==========================================
// Date and duration formatting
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

function formatDuration(seconds: number) {
  const days = Math.floor(seconds / 86400)
  const hours = Math.floor((seconds % 86400) / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const remainingSeconds = seconds % 60

  if (days > 0) return `${days}d ${hours}h ${minutes}m`
  if (hours > 0) return `${hours}h ${minutes}m`
  if (minutes > 0) return `${minutes}m ${remainingSeconds}s`

  return `${remainingSeconds}s`
}

// ==========================================
// Transaction Management Page
// ==========================================

export default function TransactionsPage() {
  const [transactions, setTransactions] =
    useState<Transaction[]>([])

  const [statistics, setStatistics] =
    useState<Statistics>({
      total: 0,
      borrowed: 0,
      returned: 0,
      today: 0,
    })

  const [totalCount, setTotalCount] = useState(0)

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [selectedTransaction, setSelectedTransaction] =
    useState<Transaction | null>(null)

  // ==========================================
  // Retrieve transactions
  // ==========================================

  const fetchTransactions = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const response = await fetch(
          '/api/admin/transactions',
          {
            cache: 'no-store',
            signal,
          }
        )

        const data = await response.json()

        if (!response.ok || !data.success) {
          throw new Error(
            data.error || 'Failed to retrieve transactions.'
          )
        }

        if (signal?.aborted) return

        setTransactions(data.transactions || [])
        setStatistics(data.statistics)
        setTotalCount(data.totalCount ?? data.count ?? 0)
        setError('')

      } catch (err) {
        if (signal?.aborted) return

        setError(
          err instanceof Error
            ? err.message
            : 'Failed to retrieve transactions.'
        )

      } finally {
        if (!signal?.aborted) {
          setLoading(false)
        }
      }
    },
    []
  )

  useEffect(() => {
    const controller = new AbortController()

    void fetchTransactions(controller.signal)

    return () => controller.abort()
  }, [fetchTransactions])

  function handleRefresh() {
    setLoading(true)
    setError('')
    void fetchTransactions()
  }

  // ==========================================
  // Statistics cards
  // ==========================================

  const stats = [
    {
      label: 'Total Transactions',
      value: statistics.total,
      icon: ClipboardList,
      color: 'bg-blue-100 text-blue-700',
    },
    {
      label: 'Currently Borrowed',
      value: statistics.borrowed,
      icon: ArrowLeftRight,
      color: 'bg-purple-100 text-purple-700',
    },
    {
      label: 'Returned Transactions',
      value: statistics.returned,
      icon: CheckCircle2,
      color: 'bg-green-100 text-green-700',
    },
    {
      label: "Today's Transactions",
      value: statistics.today,
      icon: CalendarDays,
      color: 'bg-amber-100 text-amber-700',
    },
  ]

  // ==========================================
  // Search and filter
  // ==========================================

  const filteredTransactions = transactions.filter(
    (transaction) => {
      const searchTerm = search.trim().toLowerCase()

      const searchableText = [
        transaction.borrower?.staff_id,
        transaction.borrower?.full_name,
        transaction.equipment?.item_code,
        transaction.equipment?.name,
        transaction.equipment?.category,
        transaction.equipment?.locker?.locker_code,
        transaction.equipment?.locker?.name,
        transaction.borrow_notes,
        transaction.return_notes,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()

      const matchesSearch =
        searchableText.includes(searchTerm)

      const matchesStatus =
        statusFilter === 'all' ||
        transaction.status === statusFilter

      return matchesSearch && matchesStatus
    }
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
            Transaction Management
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            Monitor equipment borrowing and returning records.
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

          Refresh Transactions
        </button>

      </div>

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

      {/* Transaction Table */}
      <div className="overflow-hidden rounded-xl bg-white shadow-sm">

        {/* Search and Filters */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-200 p-5">

          <div className="relative w-full max-w-sm">

            <Search
              size={18}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />

            <input
              type="text"
              aria-label="Search transactions"
              placeholder="Search equipment, staff or locker..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-gray-300 py-2.5 pl-10 pr-4 text-sm text-gray-900 outline-none focus:border-blue-600"
            />

          </div>

          <select
            aria-label="Filter transaction status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm text-gray-700"
          >
            <option value="all">All Status</option>
            <option value="borrowed">Borrowed</option>
            <option value="returned">Returned</option>
          </select>

        </div>

        {/* Table */}
        <div className="overflow-x-auto">

          <table className="w-full text-left text-sm">

            <thead className="bg-slate-50 text-gray-600">

              <tr>
                <th className="px-5 py-4">Equipment</th>
                <th className="px-5 py-4">Borrower</th>
                <th className="px-5 py-4">Current Locker</th>
                <th className="px-5 py-4">Borrowed At</th>
                <th className="px-5 py-4">Returned At</th>
                <th className="px-5 py-4">Duration</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4">Details</th>
              </tr>

            </thead>

            <tbody className="divide-y divide-gray-100">

              {loading ? (

                <tr>
                  <td
                    colSpan={8}
                    className="p-12 text-center text-gray-500"
                  >
                    Loading transaction records...
                  </td>
                </tr>

              ) : error ? (

                <tr>
                  <td
                    colSpan={8}
                    className="p-12 text-center text-red-500"
                  >
                    Unable to load transaction records.

                    <button
                      type="button"
                      onClick={handleRefresh}
                      className="mx-auto mt-3 block text-sm font-medium text-blue-700 hover:underline"
                    >
                      Try again
                    </button>
                  </td>
                </tr>

              ) : filteredTransactions.length === 0 ? (

                <tr>
                  <td colSpan={8} className="p-12 text-center">

                    <ClipboardList
                      size={44}
                      className="mx-auto mb-3 text-gray-300"
                    />

                    <p className="font-medium text-gray-700">
                      No transactions found
                    </p>

                    <p className="mt-1 text-sm text-gray-400">
                      {search || statusFilter !== 'all'
                        ? 'Try changing your search or filter.'
                        : 'Borrowing and returning records will appear here.'}
                    </p>

                  </td>
                </tr>

              ) : (

                filteredTransactions.map((transaction) => {
                  const isReturned =
                    transaction.status === 'returned'

                  return (
                    <tr
                      key={transaction.id}
                      className="hover:bg-slate-50"
                    >

                      {/* Equipment */}
                      <td className="px-5 py-4">

                        <div className="flex items-center gap-3">

                          <div className="rounded-lg bg-blue-50 p-2.5 text-blue-600">
                            <Package size={18} />
                          </div>

                          <div>
                            <p className="font-medium text-blue-950">
                              {transaction.equipment?.name || 'Unknown Equipment'}
                            </p>

                            <p className="mt-1 text-xs text-gray-500">
                              {transaction.equipment?.item_code || '—'}
                            </p>
                          </div>

                        </div>

                      </td>

                      {/* Borrower */}
                      <td className="px-5 py-4">

                        <p className="font-medium text-gray-800">
                          {transaction.borrower?.full_name || 'Unknown User'}
                        </p>

                        <p className="mt-1 text-xs text-gray-500">
                          {transaction.borrower?.staff_id || '—'}
                        </p>

                      </td>

                      {/* Current Locker */}
                      <td className="px-5 py-4">

                        <p className="font-medium text-gray-700">
                          {transaction.equipment?.locker?.locker_code || '—'}
                        </p>

                        <p className="mt-1 text-xs text-gray-500">
                          {transaction.equipment?.locker?.name || '—'}
                        </p>

                      </td>

                      {/* Borrowed At */}
                      <td className="whitespace-nowrap px-5 py-4">

                        <p className="font-medium text-gray-700">
                          {formatDate(transaction.borrowed_at)}
                        </p>

                        <p className="mt-1 text-xs text-gray-500">
                          {formatTime(transaction.borrowed_at)}
                        </p>

                      </td>

                      {/* Returned At */}
                      <td className="whitespace-nowrap px-5 py-4">

                        {transaction.returned_at ? (
                          <>
                            <p className="font-medium text-gray-700">
                              {formatDate(transaction.returned_at)}
                            </p>

                            <p className="mt-1 text-xs text-gray-500">
                              {formatTime(transaction.returned_at)}
                            </p>
                          </>
                        ) : (
                          <span className="text-xs text-gray-400">
                            Not returned yet
                          </span>
                        )}

                      </td>

                      {/* Duration */}
                      <td className="whitespace-nowrap px-5 py-4">

                        <div className="flex items-center gap-2 text-gray-600">

                          <Clock size={15} />

                          {formatDuration(transaction.duration_seconds)}

                        </div>

                      </td>

                      {/* Status */}
                      <td className="px-5 py-4">

                        <span
                          className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${
                            isReturned
                              ? 'bg-green-100 text-green-700'
                              : 'bg-purple-100 text-purple-700'
                          }`}
                        >
                          {isReturned ? 'Returned' : 'Borrowed'}
                        </span>

                      </td>

                      {/* View Details */}
                      <td className="px-5 py-4">

                        <button
                          type="button"
                          title="View transaction details"
                          aria-label="View transaction details"
                          onClick={() =>
                            setSelectedTransaction(transaction)
                          }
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
            Showing {loading || error ? 0 : filteredTransactions.length}
            {' '}of {transactions.length} loaded records
            {' '}({totalCount} total)
          </span>

          <span>
            Malaysia Time (MYT, UTC+8)
          </span>

        </div>

      </div>

      {/* Transaction Details Modal */}
      {selectedTransaction && (
        <TransactionDetailsModal
          key={selectedTransaction.id}
          transaction={selectedTransaction}
          onClose={() => setSelectedTransaction(null)}
        />
      )}

    </div>
  )
}