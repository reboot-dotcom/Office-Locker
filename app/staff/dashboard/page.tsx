import { Suspense } from 'react'
import { connection } from 'next/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'

import {
  Package,
  PackageCheck,
  ArrowLeftRight,
  ScanQrCode,
  ChevronRight,
  History,
  Clock,
  AlertCircle,
} from 'lucide-react'

import { createClient } from '@/utils/supabase/server'

// ==========================================
// Types
// ==========================================

type StaffTransaction = {
  id: string
  borrowed_at: string
  returned_at: string | null

  equipment: {
    id: string
    item_code: string
    name: string
    category: string | null

    locker: {
      locker_code: string
      name: string
      location: string
    } | null
  } | null
}

// ==========================================
// Date Formatting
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

// ==========================================
// Loading Skeleton
// ==========================================

function DashboardLoading() {
  return (
    <div className="space-y-6 p-4 md:p-6">

      <div className="animate-pulse space-y-3">
        <div className="h-8 w-48 rounded bg-gray-200" />
        <div className="h-4 w-56 rounded bg-gray-200" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">

        {Array.from({ length: 3 }).map((_, index) => (
          <div
            key={index}
            className="h-32 animate-pulse rounded-xl bg-white"
          />
        ))}

      </div>

      <div className="h-56 animate-pulse rounded-xl bg-gray-200" />

      <div className="h-48 animate-pulse rounded-xl bg-white" />

      <div className="h-48 animate-pulse rounded-xl bg-white" />

    </div>
  )
}

// ==========================================
// Staff Dashboard
// ==========================================

export default function StaffDashboard() {
  return (
    <Suspense fallback={<DashboardLoading />}>
      <DashboardContent />
    </Suspense>
  )
}

// ==========================================
// Dashboard Content
// ==========================================

async function DashboardContent() {
  await connection()

  const supabase = await createClient()

  // Verify authenticated user
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    redirect('/login')
  }

  // Verify staff profile
  const { data: profile, error: profileError } =
    await supabase
      .from('profiles')
      .select('staff_id, full_name, role, is_active')
      .eq('id', user.id)
      .single()

  if (
    profileError ||
    !profile ||
    !profile.is_active
  ) {
    redirect('/login')
  }

  if (profile.role === 'admin') {
    redirect('/admin/dashboard')
  }

  if (profile.role !== 'staff') {
    redirect('/login')
  }

  // ==========================================
  // Retrieve Personal Statistics
  // ==========================================

  const [
    activeBorrowings,
    returnedItems,
    totalTransactions,
    borrowedEquipment,
    recentTransactions,
  ] = await Promise.all([

    // Active Borrowings
    supabase
      .from('transactions')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .is('returned_at', null),

    // Returned Items
    supabase
      .from('transactions')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .not('returned_at', 'is', null),

    // Total Transactions
    supabase
      .from('transactions')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id),

    // Currently Borrowed Equipment
    supabase
      .from('transactions')
      .select(`
        id,
        borrowed_at,
        returned_at,

        equipment:items!transactions_item_id_fkey (
          id,
          item_code,
          name,
          category,

          locker:lockers!items_locker_id_fkey (
            locker_code,
            name,
            location
          )
        )
      `)
      .eq('user_id', user.id)
      .is('returned_at', null)
      .order('borrowed_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(5)
      .returns<StaffTransaction[]>(),

    // Recent Transactions
    supabase
      .from('transactions')
      .select(`
        id,
        borrowed_at,
        returned_at,

        equipment:items!transactions_item_id_fkey (
          id,
          item_code,
          name,
          category,

          locker:lockers!items_locker_id_fkey (
            locker_code,
            name,
            location
          )
        )
      `)
      .eq('user_id', user.id)
      .order('borrowed_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(5)
      .returns<StaffTransaction[]>(),

  ])

  // ==========================================
  // Statistics Cards
  // ==========================================

  const stats = [
    {
      label: 'Active Borrowings',
      result: activeBorrowings,
      icon: Package,
      color: 'bg-blue-100 text-blue-700',
      description: 'Equipment awaiting return',
    },
    {
      label: 'Returned Items',
      result: returnedItems,
      icon: PackageCheck,
      color: 'bg-green-100 text-green-700',
      description: 'Completed borrowing records',
    },
    {
      label: 'Total Transactions',
      result: totalTransactions,
      icon: ArrowLeftRight,
      color: 'bg-purple-100 text-purple-700',
      description: 'All your borrowing records',
    },
  ]

  const borrowedItems = borrowedEquipment.data ?? []

  const transactions = recentTransactions.data ?? []

  const hasError = [
    activeBorrowings,
    returnedItems,
    totalTransactions,
    borrowedEquipment,
    recentTransactions,
  ].some((result) => result.error)

  // ==========================================
  // Dashboard UI
  // ==========================================

  return (
    <div className="space-y-6 p-4 md:p-6">

      {/* Page Heading */}
      <div>

        <h1 className="text-2xl font-bold text-blue-950">
          Staff Dashboard
        </h1>

        <p className="mt-1 text-sm text-gray-500">
          Welcome back, {profile.full_name}
        </p>

        <div className="mt-3 inline-flex rounded-lg bg-blue-100 px-3 py-1.5 text-xs font-medium text-blue-700">
          Staff ID: {profile.staff_id}
        </div>

      </div>

      {/* Error Message */}
      {hasError && (
        <div
          role="alert"
          className="flex items-center gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-600"
        >
          <AlertCircle size={20} className="shrink-0" />

          Some dashboard information could not be loaded.
          Please refresh and try again.
        </div>
      )}

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">

        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm"
          >

            <div className="flex items-center justify-between gap-2">

              <p className="text-sm font-medium text-gray-500">
                {stat.label}
              </p>

              <div
                className={`shrink-0 rounded-lg p-3 ${stat.color}`}
              >
                <stat.icon size={22} />
              </div>

            </div>

            <p className="mt-3 text-3xl font-bold text-blue-950">
              {stat.result.error
                ? '—'
                : stat.result.count ?? 0}
            </p>

            <p className="mt-2 text-xs text-gray-400">
              {stat.description}
            </p>

          </div>
        ))}

      </div>

      {/* QR Scanner Banner */}
      <div className="rounded-2xl bg-blue-950 p-6 text-white shadow-sm md:p-8">

        <div className="flex flex-col items-center gap-6 text-center sm:flex-row sm:text-left">

          <div className="rounded-2xl bg-white/10 p-5">
            <ScanQrCode size={52} />
          </div>

          <div className="flex-1">

            <h2 className="text-xl font-bold">
              Scan Equipment QR Code
            </h2>

            <p className="mt-2 text-sm leading-relaxed text-blue-200">
              Scan an equipment QR code to borrow or return
              office equipment quickly and easily.
            </p>

            <Link
              href="/staff/scan"
              className="mt-5 inline-flex items-center justify-center gap-2 rounded-lg bg-white px-5 py-3 text-sm font-semibold text-blue-950 transition hover:bg-blue-50"
            >
              <ScanQrCode size={18} />

              Open QR Scanner

              <ChevronRight size={16} />
            </Link>

          </div>

        </div>

      </div>

      {/* My Borrowed Equipment */}
      <div className="overflow-hidden rounded-xl bg-white shadow-sm">

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-5">

          <div>

            <h2 className="text-lg font-semibold text-blue-950">
              My Borrowed Equipment
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              Equipment currently under your responsibility
            </p>

          </div>

          <Link
            href="/staff/my-items"
            className="flex items-center gap-1 text-sm font-medium text-blue-600 hover:text-blue-800"
          >
            View All
            <ChevronRight size={16} />
          </Link>

        </div>

        {borrowedEquipment.error ? (

          <div className="p-10 text-center text-sm text-red-500">
            Unable to load borrowed equipment.
          </div>

        ) : borrowedItems.length === 0 ? (

          <div className="p-10 text-center">

            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-green-50">

              <PackageCheck
                size={32}
                className="text-green-600"
              />

            </div>

            <p className="font-semibold text-gray-700">
              No active borrowings
            </p>

            <p className="mt-1 text-sm text-gray-400">
              You currently have no borrowed equipment.
            </p>

          </div>

        ) : (

          <div className="divide-y divide-gray-100">

            {borrowedItems.map((transaction) => (
              <div
                key={transaction.id}
                className="flex flex-wrap items-start gap-4 p-5"
              >

                <div className="rounded-xl bg-blue-50 p-3 text-blue-600">
                  <Package size={24} />
                </div>

                <div className="min-w-0 flex-1">

                  <p className="font-semibold text-blue-950">
                    {transaction.equipment?.name ||
                      'Equipment unavailable'}
                  </p>

                  <p className="mt-1 text-xs text-gray-500">
                    {transaction.equipment?.item_code || '—'}
                  </p>

                  <p className="mt-2 text-sm text-gray-500">
                    Locker:{' '}
                    {transaction.equipment?.locker?.name ||
                      'Unavailable'}
                  </p>

                  <div className="mt-2 flex items-center gap-2 text-xs text-gray-500">

                    <Clock size={14} />

                    {formatDateTime(transaction.borrowed_at)}

                  </div>

                </div>

                <span className="rounded-full bg-purple-100 px-3 py-1 text-xs font-medium text-purple-700">
                  Borrowed
                </span>

              </div>
            ))}

          </div>

        )}

        {!borrowedEquipment.error &&
          borrowedItems.length > 0 && (
            <div className="border-t border-gray-100 px-5 py-3 text-xs text-gray-500">
              Showing {borrowedItems.length} latest active borrowings
            </div>
          )}

      </div>

      {/* Recent Transactions */}
      <div className="overflow-hidden rounded-xl bg-white shadow-sm">

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-5">

          <div>

            <h2 className="text-lg font-semibold text-blue-950">
              Recent Transactions
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              Your latest equipment borrowing records
            </p>

          </div>

          <Link
            href="/staff/history"
            className="flex items-center gap-1 text-sm font-medium text-blue-600 hover:text-blue-800"
          >
            View History
            <ChevronRight size={16} />
          </Link>

        </div>

        {recentTransactions.error ? (

          <div className="p-10 text-center text-sm text-red-500">
            Unable to load transaction history.
          </div>

        ) : transactions.length === 0 ? (

          <div className="p-10 text-center">

            <History
              size={40}
              className="mx-auto mb-3 text-gray-300"
            />

            <p className="font-medium text-gray-700">
              No transactions yet
            </p>

            <p className="mt-1 text-sm text-gray-400">
              Your borrowing and returning records will
              appear here.
            </p>

          </div>

        ) : (

          <div className="divide-y divide-gray-100">

            {transactions.map((transaction) => {
              const isReturned =
                transaction.returned_at !== null

              return (
                <div
                  key={transaction.id}
                  className="flex flex-wrap items-center gap-3 p-5"
                >

                  <div
                    className={`rounded-xl p-3 ${
                      isReturned
                        ? 'bg-green-100 text-green-700'
                        : 'bg-purple-100 text-purple-700'
                    }`}
                  >

                    {isReturned ? (
                      <PackageCheck size={22} />
                    ) : (
                      <Package size={22} />
                    )}

                  </div>

                  <div className="min-w-0 flex-1">

                    <p className="font-semibold text-blue-950">
                      {transaction.equipment?.name ||
                        'Equipment unavailable'}
                    </p>

                    <p className="mt-1 text-xs text-gray-500">
                      {transaction.equipment?.item_code ||
                        '—'}
                    </p>

                    <p className="mt-1 text-xs text-gray-500">
                      Borrowed: {formatDateTime(
                        transaction.borrowed_at
                      )}
                    </p>

                    {transaction.returned_at && (
                      <p className="mt-1 text-xs text-gray-500">
                        Returned: {formatDateTime(
                          transaction.returned_at
                        )}
                      </p>
                    )}

                  </div>

                  <span
                    className={`rounded-full px-3 py-1 text-xs font-medium ${
                      isReturned
                        ? 'bg-green-100 text-green-700'
                        : 'bg-purple-100 text-purple-700'
                    }`}
                  >
                    {isReturned ? 'Returned' : 'Borrowed'}
                  </span>

                </div>
              )
            })}

          </div>

        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 px-5 py-4 text-xs text-gray-500">

          <span>
            {recentTransactions.error
              ? 'Transaction records unavailable'
              : `Showing ${transactions.length} latest transactions`}
          </span>

          <span>
            Malaysia Time (MYT)
          </span>

        </div>

      </div>

    </div>
  )
}