'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import LogoutButton from '@/components/shared/LogoutButton'
import { useBranding } from '@/components/shared/BrandingProvider'

import {
  LockKeyhole,
  LayoutDashboard,
  Users,
  Archive,
  Package,
  ArrowLeftRight,
  ClipboardList,
  Settings,
} from 'lucide-react'

const menuItems = [
  {
    name: 'Dashboard',
    href: '/admin/dashboard',
    icon: LayoutDashboard,
  },
  {
    name: 'Staff Management',
    href: '/admin/staff',
    icon: Users,
  },
  {
    name: 'Locker Management',
    href: '/admin/lockers',
    icon: Archive,
  },
  {
    name: 'Equipment',
    href: '/admin/equipment',
    icon: Package,
  },
  {
    name: 'Transactions',
    href: '/admin/transactions',
    icon: ArrowLeftRight,
  },
  {
    name: 'Activity Logs',
    href: '/admin/activity-logs',
    icon: ClipboardList,
  },
  {
    name: 'Settings',
    href: '/admin/settings',
    icon: Settings,
  },
]

export default function Sidebar() {
  const pathname = usePathname()

  const { branding } = useBranding()

  return (
    <aside className="fixed left-0 top-0 flex h-screen w-64 flex-col bg-blue-950 text-white">

      {/* Dynamic Branding */}
      <div className="flex items-center gap-3 border-b border-white/10 px-6 py-7">

        <div className="shrink-0 rounded-xl bg-white/10 p-3">
          <LockKeyhole size={24} />
        </div>

        <div className="min-w-0 flex-1">

          <h1
            title={branding.systemName}
            className="truncate text-xl font-bold"
          >
            {branding.systemName}
          </h1>

          <p
            title={branding.organizationName}
            className="truncate text-xs text-blue-200"
          >
            {branding.organizationName}
          </p>

        </div>
      </div>

      {/* Navigation */}
      <nav
        aria-label="Administrator navigation"
        className="flex-1 overflow-y-auto px-4 py-6"
      >

        <p className="mb-4 px-3 text-xs font-semibold tracking-wider text-blue-300">
          ADMIN PANEL
        </p>

        <div className="space-y-2">

          {menuItems.map((item) => {
            const Icon = item.icon

            const isActive =
              pathname === item.href ||
              pathname.startsWith(item.href + '/')

            return (
              <Link
                key={item.name}
                href={item.href}
                aria-current={isActive ? 'page' : undefined}
                className={`flex items-center gap-3 rounded-lg px-4 py-3 text-sm transition ${
                  isActive
                    ? 'bg-blue-800 font-semibold text-white'
                    : 'text-blue-100 hover:bg-white/10'
                }`}
              >
                <Icon size={20} className="shrink-0" />

                {item.name}

              </Link>
            )
          })}

        </div>
      </nav>

      {/* Logout */}
      <div className="border-t border-white/10 px-4 py-3">
        <LogoutButton />
      </div>

      {/* Dynamic Footer */}
      <div className="border-t border-white/10 p-5">

        <p
          title={branding.organizationName}
          className="break-words text-center text-xs text-blue-300"
        >
          © 2026 {branding.organizationName}
        </p>

      </div>

    </aside>
  )
}