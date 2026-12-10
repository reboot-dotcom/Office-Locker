'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import LogoutButton from '@/components/shared/LogoutButton'
import { useBranding } from '@/components/shared/BrandingProvider'

import {
  LockKeyhole,
  LayoutDashboard,
  ScanQrCode,
  Package,
  History,
  UserRound,
} from 'lucide-react'

const navigation = [
  {
    label: 'Dashboard',
    mobileLabel: 'Home',
    href: '/staff/dashboard',
    icon: LayoutDashboard,
  },
  {
    label: 'Scan QR Code',
    mobileLabel: 'Scan',
    href: '/staff/scan',
    icon: ScanQrCode,
  },
  {
    label: 'My Borrowed Items',
    mobileLabel: 'Items',
    href: '/staff/my-items',
    icon: Package,
  },
  {
    label: 'Transaction History',
    mobileLabel: 'History',
    href: '/staff/history',
    icon: History,
  },
  {
    label: 'My Profile',
    mobileLabel: 'Profile',
    href: '/staff/profile',
    icon: UserRound,
  },
]

export default function StaffNavigation() {
  const pathname = usePathname()

  const { branding } = useBranding()

  function isActive(href: string) {
    return (
      pathname === href ||
      pathname.startsWith(`${href}/`)
    )
  }

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col bg-blue-950 text-white md:flex">

        {/* Dynamic Branding */}
        <div className="flex items-center gap-3 border-b border-white/10 px-6 py-7">

          <div className="shrink-0 rounded-xl bg-white/10 p-3">
            <LockKeyhole size={24} />
          </div>

          <div className="min-w-0 flex-1">

            <h1
              title={branding.systemName}
              className="truncate text-lg font-bold"
            >
              {branding.systemName}
            </h1>

            <p
              title={branding.organizationName}
              className="truncate text-xs text-blue-200"
            >
              {branding.organizationName}
            </p>

            <p className="mt-1 text-xs text-blue-300">
              Staff Portal
            </p>

          </div>

        </div>

        {/* Navigation */}
        <nav
          aria-label="Staff navigation"
          className="flex-1 space-y-2 overflow-y-auto px-4 py-6"
        >

          <p className="mb-4 px-3 text-xs font-semibold tracking-wider text-blue-300">
            STAFF PANEL
          </p>

          {navigation.map((item) => {
            const active = isActive(item.href)

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-3 rounded-lg px-3 py-3 text-sm transition ${
                  active
                    ? 'bg-blue-700 font-medium text-white'
                    : 'text-blue-100 hover:bg-white/10'
                }`}
              >
                <item.icon
                  size={19}
                  className="shrink-0"
                />

                {item.label}
              </Link>
            )
          })}

        </nav>

        {/* Desktop Logout */}
        <div className="border-t border-white/10 px-4 py-3">
          <LogoutButton />
        </div>

        {/* Dynamic Footer */}
        <div className="border-t border-white/10 p-5 text-center text-xs text-blue-300">

          <p className="break-words">
            © 2026 {branding.organizationName}
          </p>

          <p className="mt-1">
            Staff Portal
          </p>

        </div>

      </aside>

      {/* Mobile Header */}
      <header className="sticky top-0 z-40 flex items-center gap-3 bg-blue-950 px-4 py-4 text-white shadow-sm md:hidden">

        <div className="shrink-0 rounded-lg bg-white/10 p-2.5">
          <LockKeyhole size={22} />
        </div>

        <div className="min-w-0 flex-1">

          <h1
            title={branding.systemName}
            className="truncate font-bold"
          >
            {branding.systemName}
          </h1>

          <p
            title={branding.organizationName}
            className="truncate text-xs text-blue-200"
          >
            {branding.organizationName}
          </p>

          <p className="text-xs text-blue-300">
            Staff Portal
          </p>

        </div>

        {/* Mobile Logout */}
        <div className="shrink-0">
          <LogoutButton compact />
        </div>

      </header>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="Mobile staff navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-gray-200 bg-white pb-[env(safe-area-inset-bottom)] shadow-lg md:hidden"
      >

        <div className="grid grid-cols-5">

          {navigation.map((item) => {
            const active = isActive(item.href)

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-1 py-3 text-[10px] font-medium ${
                  active
                    ? 'text-blue-700'
                    : 'text-gray-500 hover:text-blue-700'
                }`}
              >

                <div
                  className={`rounded-lg px-3 py-1.5 ${
                    active ? 'bg-blue-100' : ''
                  }`}
                >
                  <item.icon size={22} />
                </div>

                {item.mobileLabel}

              </Link>
            )
          })}

        </div>

      </nav>
    </>
  )
}