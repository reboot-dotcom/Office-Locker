import { Suspense } from 'react'
import { connection } from 'next/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'

import {
  Users,
  Archive,
  LockKeyhole,
  Package,
  CheckCircle2,
  ArrowLeftRight,
  UserPlus,
  PackagePlus,
  ClipboardList,
  ChevronRight,
  CalendarDays,
} from 'lucide-react'

import { createClient } from '@/utils/supabase/server'
import RefreshDashboardButton from '@/components/admin/RefreshDashboardButton'

// ==========================================
// Types
// ==========================================

type RecentTransaction = {
  id: string
  borrowed_at: string
  returned_at: string | null

  borrower: {
    staff_id: string
    full_name: string
  } | null

  equipment: {
    item_code: string
    name: string
  } | null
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

// ==========================================
// Malaysia Today's Date Range
// ==========================================

function getTodayRange() {
  const now = new Date()

  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kuala_Lumpur',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now)

  const year = parts.find(
    (part) => part.type === 'year'
  )?.value

  const month = parts.find(
    (part) => part.type === 'month'
  )?.value

  const day = parts.find(
    (part) => part.type === 'day'
  )?.value

  const start = new Date(
    `${year}-${month}-${day}T00:00:00+08:00`
  )

  const end = new Date(
    start.getTime() + 24 * 60 * 60 * 1000
  )

  return {
    start: start.toISOString(),
    end: end.toISOString(),
  }
}

// ==========================================
// Dashboard Loading Skeleton
// ==========================================

function DashboardLoading() {
  return (
    <div className="space-y-6 p-6">

      <div className="animate-pulse space-y-3">

        <div className="h-8 w-48 rounded bg-gray-200" />

        <div className="h-4 w-64 rounded bg-gray-200" />

      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">

        {Array.from({ length: 6 }).map((_, index) => (
          <div
            key={index}
            className="h-36 animate-pulse rounded-xl bg-white"
          />
        ))}

      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">

        <div className="h-72 animate-pulse rounded-xl bg-white" />

        <div className="h-72 animate-pulse rounded-xl bg-white" />

      </div>

      <div className="h-64 animate-pulse rounded-xl bg-white" />

    </div>
  )
}

// ==========================================
// Admin Dashboard
// ==========================================

export default function AdminDashboard() {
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

  // ==========================================
  // Verify Authenticated User
  // ==========================================

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    redirect('/login')
  }

  // ==========================================
  // Verify Administrator Role
  // ==========================================

  const { data: profile, error: profileError } =
    await supabase
      .from('profiles')
      .select('full_name, role, is_active')
      .eq('id', user.id)
      .single()

  if (profileError || !profile) {
    return (
      <div className="p-6">

        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-600">
          Unable to verify your account.
        </div>

      </div>
    )
  }

  if (profile.role !== 'admin' || !profile.is_active) {
    redirect('/login')
  }

  const today = getTodayRange()

  // ==========================================
  // Retrieve Dashboard Statistics
  // ==========================================

  const [
    staff,
    activeStaff,
    lockers,
    activeLockers,
    equipment,
    availableEquipment,
    activeBorrowings,
    borrowedEquipment,
    maintenanceEquipment,
    todayTransactions,
    recentTransactions,
  ] = await Promise.all([

    // Total Staff
    supabase
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('role', 'staff'),

    // Active Staff
    supabase
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('role', 'staff')
      .eq('is_active', true),

    // Total Lockers
    supabase
      .from('lockers')
      .select('id', { count: 'exact', head: true }),

    // Active Lockers
    supabase
      .from('lockers')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'active'),

    // Total Equipment
    supabase
      .from('items')
      .select('id', { count: 'exact', head: true }),

    // Available Equipment
    supabase
      .from('items')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'available'),

    // Active Borrowings
    supabase
      .from('transactions')
      .select('id', { count: 'exact', head: true })
      .is('returned_at', null),

    // Borrowed Equipment
    supabase
      .from('items')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'borrowed'),

    // Maintenance Equipment
    supabase
      .from('items')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'maintenance'),

    // Today's Transactions
    supabase
      .from('transactions')
      .select('id', { count: 'exact', head: true })
      .gte('borrowed_at', today.start)
      .lt('borrowed_at', today.end),

    // Recent Transactions
    supabase
      .from('transactions')
      .select(`
        id,
        borrowed_at,
        returned_at,

        borrower:profiles!transactions_user_id_fkey (
          staff_id,
          full_name
        ),

        equipment:items!transactions_item_id_fkey (
          item_code,
          name
        )
      `)
      .order('borrowed_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(5)
      .returns<RecentTransaction[]>(),

  ])

  // ==========================================
  // Statistics Cards
  // ==========================================

  const stats = [
    {
      label: 'Total Staff',
      result: staff,
      icon: Users,
      color: 'bg-blue-100 text-blue-700',
      description: activeStaff.error
        ? 'Active staff unavailable'
        : `${activeStaff.count ?? 0} active staff`,
      href: '/admin/staff',
    },

    {
      label: 'Total Lockers',
      result: lockers,
      icon: Archive,
      color: 'bg-purple-100 text-purple-700',
      description: 'Registered lockers',
      href: '/admin/lockers',
    },

    {
      label: 'Active Lockers',
      result: activeLockers,
      icon: LockKeyhole,
      color: 'bg-green-100 text-green-700',
      description: 'Operational lockers',
      href: '/admin/lockers',
    },

    {
      label: 'Total Equipment',
      result: equipment,
      icon: Package,
      color: 'bg-cyan-100 text-cyan-700',
      description: 'Registered equipment',
      href: '/admin/equipment',
    },

    {
      label: 'Available Equipment',
      result: availableEquipment,
      icon: CheckCircle2,
      color: 'bg-emerald-100 text-emerald-700',
      description: 'Equipment marked available',
      href: '/admin/equipment',
    },

    {
      label: 'Active Borrowings',
      result: activeBorrowings,
      icon: ArrowLeftRight,
      color: 'bg-orange-100 text-orange-700',
      description: 'Equipment awaiting return',
      href: '/admin/transactions',
    },
  ]

  // ==========================================
  // Equipment Status
  // ==========================================

  const equipmentStatus = [
    {
      label: 'Available',
      result: availableEquipment,
      color: 'bg-green-500',
    },

    {
      label: 'Borrowed',
      result: borrowedEquipment,
      color: 'bg-blue-500',
    },

    {
      label: 'Maintenance',
      result: maintenanceEquipment,
      color: 'bg-orange-500',
    },
  ]

  // ==========================================
  // Quick Actions
  // ==========================================

  const quickActions = [
    {
      label: 'Manage Staff',
      description: 'Register and manage staff accounts',
      icon: UserPlus,
      color: 'bg-blue-100 text-blue-700',
      href: '/admin/staff',
    },

    {
      label: 'Manage Lockers',
      description: 'Register and manage office lockers',
      icon: Archive,
      color: 'bg-purple-100 text-purple-700',
      href: '/admin/lockers',
    },

    {
      label: 'Manage Equipment',
      description: 'Register and manage equipment',
      icon: PackagePlus,
      color: 'bg-cyan-100 text-cyan-700',
      href: '/admin/equipment',
    },

    {
      label: 'View Transactions',
      description: 'Monitor borrowing and returning records',
      icon: ClipboardList,
      color: 'bg-green-100 text-green-700',
      href: '/admin/transactions',
    },
  ]

  // ==========================================
  // Prepare Dashboard Data
  // ==========================================

  const totalEquipment = equipment.count ?? 0

  const transactions = recentTransactions.data ?? []

  const hasError = [
    staff,
    activeStaff,
    lockers,
    activeLockers,
    equipment,
    availableEquipment,
    activeBorrowings,
    borrowedEquipment,
    maintenanceEquipment,
    todayTransactions,
    recentTransactions,
  ].some((result) => result.error)

  // ==========================================
  // Dashboard UI
  // ==========================================

  return (
    <div className="space-y-6 p-6">

      {/* Page Heading */}
      <div className="flex flex-wrap items-center justify-between gap-4">

        <div>

          <h1 className="text-2xl font-bold text-blue-950">
            Admin Dashboard
          </h1>

          <p className="mt-1 text-sm text-gray-500">
            Welcome back, {profile.full_name}
          </p>

        </div>

        <RefreshDashboardButton />

      </div>

      {/* Error Message */}
      {hasError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-600"
        >
          Some dashboard information could not be loaded.
          Please refresh the dashboard or check database
          permissions.
        </div>
      )}

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">

        {stats.map((stat) => (
          <Link
            key={stat.label}
            href={stat.href}
            className="rounded-xl border border-gray-100 bg-white p-6 shadow-sm transition hover:border-blue-200 hover:shadow-md"
          >

            <div className="flex items-center justify-between">

              <p className="text-sm font-medium text-gray-500">
                {stat.label}
              </p>

              <div
                className={`flex h-11 w-11 items-center justify-center rounded-lg ${stat.color}`}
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

          </Link>
        ))}

      </div>

      {/* Equipment Status and Quick Actions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">

        {/* Equipment Status */}
        <div className="rounded-xl bg-white p-6 shadow-sm">

          <h2 className="text-lg font-semibold text-blue-950">
            Equipment Status
          </h2>

          <p className="mt-1 text-sm text-gray-500">
            Current equipment availability
          </p>

          <div className="mt-6 space-y-6">

            {equipmentStatus.map((status) => {
              const count = status.result.count ?? 0

              const percentage =
                !equipment.error &&
                !status.result.error &&
                totalEquipment > 0
                  ? Math.min(
                      100,
                      (count / totalEquipment) * 100
                    )
                  : 0

              return (
                <div key={status.label}>

                  <div className="mb-2 flex items-center justify-between text-sm">

                    <span className="text-gray-600">
                      {status.label}
                    </span>

                    <div className="flex items-center gap-2">

                      <span className="font-semibold text-gray-900">
                        {status.result.error ? '—' : count}
                      </span>

                      <span className="text-xs text-gray-400">
                        {equipment.error || status.result.error
                          ? '—'
                          : `(${percentage.toFixed(0)}%)`}
                      </span>

                    </div>

                  </div>

                  <div className="h-3 overflow-hidden rounded-full bg-gray-100">

                    <div
                      className={`h-full rounded-full transition-all ${status.color}`}
                      style={{
                        width: `${percentage}%`,
                      }}
                    />

                  </div>

                </div>
              )
            })}

          </div>

          {/* Total Equipment Summary */}
          <div className="mt-6 flex items-center justify-between border-t border-gray-100 pt-4">

            <p className="text-sm text-gray-500">
              Total Registered Equipment
            </p>

            <p className="font-semibold text-blue-950">
              {equipment.error ? '—' : totalEquipment}
            </p>

          </div>

        </div>

        {/* Quick Actions */}
        <div className="rounded-xl bg-white p-6 shadow-sm">

          <h2 className="text-lg font-semibold text-blue-950">
            Quick Actions
          </h2>

          <p className="mt-1 text-sm text-gray-500">
            Manage your office resources
          </p>

          <div className="mt-5 space-y-3">

            {quickActions.map((action) => (
              <Link
                key={action.label}
                href={action.href}
                className="group flex items-center justify-between gap-3 rounded-lg border border-gray-200 p-3 transition hover:border-blue-200 hover:bg-blue-50"
              >

                <div className="flex items-center gap-3">

                  <div className={`rounded-lg p-2.5 ${action.color}`}>

                    <action.icon size={20} />

                  </div>

                  <div>

                    <p className="text-sm font-medium text-blue-950">
                      {action.label}
                    </p>

                    <p className="mt-1 text-xs text-gray-500">
                      {action.description}
                    </p>

                  </div>

                </div>

                <ChevronRight
                  size={18}
                  className="shrink-0 text-gray-400 group-hover:text-blue-600"
                />

              </Link>
            ))}

          </div>

        </div>

      </div>

      {/* Recent Transactions */}
      <div className="overflow-hidden rounded-xl bg-white shadow-sm">

        {/* Section Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-100 p-6">

          <div>

            <h2 className="text-lg font-semibold text-blue-950">
              Recent Transactions
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              Latest equipment borrowing records and return status
            </p>

          </div>

          <Link
            href="/admin/transactions"
            className="flex items-center gap-2 text-sm font-medium text-blue-600 transition hover:text-blue-800"
          >
            View All Transactions

            <ChevronRight size={16} />

          </Link>

        </div>

        {/* Today's Transactions Summary */}
        <div className="border-b border-gray-100 px-6 py-4">

          <div className="flex items-center gap-3">

            <div className="rounded-lg bg-amber-100 p-2.5 text-amber-700">

              <CalendarDays size={20} />

            </div>

            <div>

              <p className="text-xs text-gray-500">
                Today&apos;s Transactions
              </p>

              <p className="mt-1 text-lg font-semibold text-blue-950">
                {todayTransactions.error
                  ? '—'
                  : todayTransactions.count ?? 0}
              </p>

            </div>

          </div>

        </div>

        {/* Transaction Table */}
        {recentTransactions.error ? (

          <div className="p-12 text-center">

            <p className="text-sm text-red-500">
              Unable to retrieve recent transactions.
            </p>

          </div>

        ) : transactions.length === 0 ? (

          <div className="p-12 text-center">

            <ClipboardList
              size={44}
              className="mx-auto mb-3 text-gray-300"
            />

            <p className="font-medium text-gray-700">
              No transactions yet
            </p>

            <p className="mt-1 text-sm text-gray-400">
              Equipment borrowing and returning records
              will appear here.
            </p>

          </div>

        ) : (

          <div className="overflow-x-auto">

            <table className="w-full text-left text-sm">

              <thead className="bg-slate-50 text-gray-600">

                <tr>

                  <th className="px-6 py-4">
                    Equipment
                  </th>

                  <th className="px-6 py-4">
                    Borrower
                  </th>

                  <th className="px-6 py-4">
                    Borrowed At
                  </th>

                  <th className="px-6 py-4">
                    Returned At
                  </th>

                  <th className="px-6 py-4">
                    Status
                  </th>

                </tr>

              </thead>

              <tbody className="divide-y divide-gray-100">

                {transactions.map((transaction) => {
                  const isReturned =
                    transaction.returned_at !== null

                  return (
                    <tr
                      key={transaction.id}
                      className="hover:bg-slate-50"
                    >

                      {/* Equipment */}
                      <td className="px-6 py-4">

                        <div className="flex items-center gap-3">

                          <div className="rounded-lg bg-blue-50 p-2.5 text-blue-600">

                            <Package size={18} />

                          </div>

                          <div>

                            <p className="font-medium text-blue-950">
                              {transaction.equipment?.name ||
                                'Unknown Equipment'}
                            </p>

                            <p className="mt-1 text-xs text-gray-500">
                              {transaction.equipment?.item_code ||
                                '—'}
                            </p>

                          </div>

                        </div>

                      </td>

                      {/* Borrower */}
                      <td className="px-6 py-4">

                        <p className="font-medium text-gray-800">
                          {transaction.borrower?.full_name ||
                            'Unknown User'}
                        </p>

                        <p className="mt-1 text-xs text-gray-500">
                          {transaction.borrower?.staff_id ||
                            '—'}
                        </p>

                      </td>

                      {/* Borrowed At */}
                      <td className="whitespace-nowrap px-6 py-4">

                        <p className="font-medium text-gray-700">
                          {formatDate(transaction.borrowed_at)}
                        </p>

                        <p className="mt-1 text-xs text-gray-500">
                          {formatTime(transaction.borrowed_at)}
                        </p>

                      </td>

                      {/* Returned At */}
                      <td className="whitespace-nowrap px-6 py-4">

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

                      {/* Status */}
                      <td className="px-6 py-4">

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

                    </tr>
                  )
                })}

              </tbody>

            </table>

          </div>

        )}

        {/* Table Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 px-6 py-4 text-xs text-gray-500">

          <span>
            {recentTransactions.error
              ? 'Transaction records unavailable'
              : `Showing ${transactions.length} latest transactions`}
          </span>

          <span>
            Malaysia Time (MYT, UTC+8)
          </span>

        </div>

      </div>

    </div>
  )
}