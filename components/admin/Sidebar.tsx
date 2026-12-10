'use client'

import { useEffect, useRef, useState } from 'react'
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
  Menu,
  X,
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

  const [mobileOpen, setMobileOpen] = useState(false)

  const dialogRef = useRef<HTMLDialogElement>(null)
  const menuButtonRef = useRef<HTMLButtonElement>(null)

  // Close the mobile sidebar
  function closeMobileMenu() {
    setMobileOpen(false)
  }

  // Synchronize the native dialog with menu state
  useEffect(() => {
    const dialog = dialogRef.current

    if (!dialog) return

    if (mobileOpen && !dialog.open) {
      dialog.showModal()
    }

    if (!mobileOpen && dialog.open) {
      dialog.close()
    }
  }, [mobileOpen])

  // Prevent background scrolling when the mobile menu is open
  useEffect(() => {
    if (!mobileOpen) return

    const previousOverflow = document.body.style.overflow

    document.body.style.overflow = 'hidden'

    return () => {
      document.body.style.overflow = previousOverflow
    }
  }, [mobileOpen])

  // Close the mobile menu when switching to tablet or desktop
  useEffect(() => {
    const mediaQuery = window.matchMedia('(min-width: 768px)')

    function handleScreenChange(event: MediaQueryListEvent) {
      if (event.matches) {
        setMobileOpen(false)
      }
    }

    mediaQuery.addEventListener('change', handleScreenChange)

    return () => {
      mediaQuery.removeEventListener('change', handleScreenChange)
    }
  }, [])

  // Close the menu after route navigation
  useEffect(() => {
    function handleNavigation() {
      dialogRef.current?.close()
    }

    handleNavigation()
  }, [pathname])

  return (
    <>
      {/* ======================================== */}
      {/* MOBILE HEADER                           */}
      {/* ======================================== */}

      <header
        className="
          fixed inset-x-0 top-0 z-40
          flex h-16 items-center gap-3
          border-b border-white/10
          bg-blue-950 px-4 text-white
          shadow-sm md:hidden
        "
      >
        <button
          ref={menuButtonRef}
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Open navigation menu"
          aria-expanded={mobileOpen}
          aria-controls="admin-mobile-navigation"
          className="
            flex h-11 w-11 shrink-0
            items-center justify-center
            rounded-lg hover:bg-white/10
            focus-visible:outline-2
            focus-visible:outline-blue-300
          "
        >
          <Menu size={24} />
        </button>

        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div className="shrink-0 rounded-lg bg-white/10 p-2">
            <LockKeyhole size={20} />
          </div>

          <div className="min-w-0">
            <h1
              title={branding.systemName}
              className="truncate text-base font-bold"
            >
              {branding.systemName}
            </h1>

            <p className="truncate text-xs text-blue-200">
              Admin Panel
            </p>
          </div>
        </div>
      </header>

      {/* ======================================== */}
      {/* MOBILE NAVIGATION DRAWER                */}
      {/* ======================================== */}

      <dialog
        ref={dialogRef}
        id="admin-mobile-navigation"
        aria-labelledby="mobile-navigation-title"
        onClose={() => {
          setMobileOpen(false)

          if (window.innerWidth < 768) {
            menuButtonRef.current?.focus()
          }
        }}
        onCancel={(event) => {
          event.preventDefault()
          closeMobileMenu()
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) {
            closeMobileMenu()
          }
        }}
        className="
          fixed inset-0 m-0
          h-dvh max-h-none
          w-screen max-w-none
          border-0 bg-transparent p-0
          backdrop:bg-black/50
          md:hidden
        "
      >
        <aside
          className="
            flex h-full w-72 max-w-[85vw]
            flex-col bg-blue-950
            text-white shadow-2xl
          "
        >
          {/* Mobile Branding */}

          <div
            className="
              flex items-center gap-3
              border-b border-white/10
              px-4 py-5
            "
          >
            <div className="shrink-0 rounded-xl bg-white/10 p-3">
              <LockKeyhole size={24} />
            </div>

            <div className="min-w-0 flex-1">
              <h2
                id="mobile-navigation-title"
                title={branding.systemName}
                className="truncate text-lg font-bold"
              >
                {branding.systemName}
              </h2>

              <p
                title={branding.organizationName}
                className="truncate text-xs text-blue-200"
              >
                {branding.organizationName}
              </p>
            </div>

            <button
              type="button"
              onClick={closeMobileMenu}
              aria-label="Close navigation menu"
              className="
                flex h-11 w-11 shrink-0
                items-center justify-center
                rounded-lg hover:bg-white/10
                focus-visible:outline-2
                focus-visible:outline-blue-300
              "
            >
              <X size={22} />
            </button>
          </div>

          {/* Mobile Navigation Links */}

          <nav
            aria-label="Mobile administrator navigation"
            className="min-h-0 flex-1 overflow-y-auto px-4 py-6"
          >
            <p
              className="
                mb-4 px-3 text-xs font-semibold
                tracking-wider text-blue-300
              "
            >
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
                    onClick={closeMobileMenu}
                    aria-current={isActive ? 'page' : undefined}
                    className={`
                      flex min-h-11 items-center gap-3
                      rounded-lg px-4 py-3
                      text-sm transition-colors
                      focus-visible:outline-2
                      focus-visible:outline-blue-300
                      ${
                        isActive
                          ? 'bg-blue-800 font-semibold text-white'
                          : 'text-blue-100 hover:bg-white/10'
                      }
                    `}
                  >
                    <Icon size={20} className="shrink-0" />

                    <span>{item.name}</span>
                  </Link>
                )
              })}
            </div>
          </nav>

          {/* Mobile Logout */}

          <div className="shrink-0 border-t border-white/10 px-4 py-3">
            <LogoutButton />
          </div>

          {/* Mobile Footer */}

          <div className="shrink-0 border-t border-white/10 p-4">
            <p
              title={branding.organizationName}
              className="break-words text-center text-xs text-blue-300"
            >
              © 2026 {branding.organizationName}
            </p>
          </div>
        </aside>
      </dialog>

      {/* ======================================== */}
      {/* TABLET AND DESKTOP SIDEBAR              */}
      {/* ======================================== */}

      <aside
        className="
          fixed left-0 top-0 z-30
          hidden h-dvh w-20 flex-col
          bg-blue-950 text-white
          md:flex xl:w-64
        "
      >
        {/* Dynamic Branding */}

        <div
          className="
            flex shrink-0 items-center justify-center
            gap-3 border-b border-white/10
            px-3 py-7
            xl:justify-start xl:px-6
          "
        >
          <div
            title={branding.systemName}
            className="shrink-0 rounded-xl bg-white/10 p-3"
          >
            <LockKeyhole size={24} />
          </div>

          <div className="hidden min-w-0 flex-1 xl:block">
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
          className="
            min-h-0 flex-1 overflow-y-auto
            px-3 py-6 xl:px-4
          "
        >
          <p
            className="
              mb-4 hidden px-3 text-xs
              font-semibold tracking-wider
              text-blue-300 xl:block
            "
          >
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
                  title={item.name}
                  aria-label={item.name}
                  aria-current={isActive ? 'page' : undefined}
                  className={`
                    flex min-h-11 items-center
                    justify-center gap-3 rounded-lg
                    px-3 py-3 text-sm
                    transition-colors
                    focus-visible:outline-2
                    focus-visible:outline-blue-300
                    xl:justify-start xl:px-4
                    ${
                      isActive
                        ? 'bg-blue-800 font-semibold text-white'
                        : 'text-blue-100 hover:bg-white/10'
                    }
                  `}
                >
                  <Icon size={20} className="shrink-0" />

                  <span className="hidden xl:inline">
                    {item.name}
                  </span>
                </Link>
              )
            })}
          </div>
        </nav>

        {/* Logout */}

        <div
          className="
            shrink-0 border-t border-white/10
            px-3 py-3 xl:px-4
          "
        >
          {/* Compact tablet logout */}

          <div className="flex justify-center xl:hidden">
            <LogoutButton compact />
          </div>

          {/* Full desktop logout */}

          <div className="hidden xl:block">
            <LogoutButton />
          </div>
        </div>

        {/* Dynamic Footer */}

        <div
          className="
            hidden shrink-0
            border-t border-white/10
            p-5 xl:block
          "
        >
          <p
            title={branding.organizationName}
            className="break-words text-center text-xs text-blue-300"
          >
            © 2026 {branding.organizationName}
          </p>
        </div>
      </aside>
    </>
  )
}