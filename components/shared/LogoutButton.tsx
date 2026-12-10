
'use client'

import { useState } from 'react'
import { LogOut, Loader2 } from 'lucide-react'

type LogoutButtonProps = {
  className?: string
  compact?: boolean
}

export default function LogoutButton({
  className = '',
  compact = false,
}: LogoutButtonProps) {
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const [error, setError] = useState('')

  async function handleLogout() {
    if (isLoggingOut) return

    setIsLoggingOut(true)
    setError('')

    try {
      const response = await fetch('/api/auth/logout', {
        method: 'POST',
        cache: 'no-store',
        credentials: 'same-origin',
      })

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(
          data.error || 'Unable to log out.'
        )
      }

      window.location.replace('/login')

    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : 'Something went wrong. Please try again.'
      )

      setIsLoggingOut(false)
    }
  }

  return (
    <div className={compact ? 'relative' : 'w-full'}>

      <button
        type="button"
        onClick={handleLogout}
        disabled={isLoggingOut}
        aria-label={
          isLoggingOut ? 'Logging out' : 'Logout'
        }
        aria-busy={isLoggingOut}
        title="Logout"
        className={`flex items-center justify-center
          gap-3 rounded-lg text-sm font-medium
          text-red-300 transition
          hover:bg-red-500/10 hover:text-red-200
          disabled:cursor-not-allowed
          disabled:opacity-50
          ${
            compact
              ? 'h-11 w-11 bg-white/10'
              : 'w-full !justify-start px-4 py-3'
          }
          ${className}`}
      >

        {isLoggingOut ? (
          <Loader2
            size={20}
            className="animate-spin"
          />
        ) : (
          <LogOut size={20} />
        )}

        {!compact && (
          isLoggingOut ? 'Logging out...' : 'Logout'
        )}

      </button>

      {error && (
        <p
          role="alert"
          className={
            compact
              ? `absolute right-0 top-full z-50 mt-2
                 w-56 rounded-lg border border-red-200
                 bg-red-50 p-3 text-xs text-red-700
                 shadow-lg`
              : 'mt-2 px-4 text-xs text-red-300'
          }
        >
          {error}
        </p>
      )}

    </div>
  )
}
