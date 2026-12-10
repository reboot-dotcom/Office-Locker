'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useBranding } from '@/components/shared/BrandingProvider'

export default function LoginPage() {
  const router = useRouter()

  const { branding } = useBranding()

  const [staffId, setStaffId] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleLogin(
    e: React.FormEvent<HTMLFormElement>
  ) {
    e.preventDefault()

    setError('')
    setLoading(true)

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          staffId: staffId.trim().toUpperCase(),
          password,
        }),
      })

      const data = await response.json()

      if (!response.ok) {
        setError(data.error || 'Login failed.')
        return
      }

      if (data.role === 'admin') {
        router.replace('/admin/dashboard')
      } else if (data.role === 'staff') {
        router.replace('/staff/dashboard')
      } else {
        setError('Invalid account role.')
        return
      }

      router.refresh()

    } catch {
      setError('Unable to connect. Please try again.')

    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-8">

      <div className="w-full max-w-md">

        <div className="rounded-2xl bg-white p-8 shadow-lg">

          {/* Dynamic Branding */}
          <div className="mb-8 text-center">

            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-950 text-3xl">
              🔐
            </div>

            <h1 className="break-words text-3xl font-bold text-blue-950">
              {branding.systemName}
            </h1>

            <p className="mt-2 break-words text-sm font-medium text-gray-700">
              {branding.organizationName}
            </p>

            <p className="mt-1 text-sm text-gray-500">
              Office Management & Equipment Tracking System
            </p>

          </div>

          <div className="mb-6 border-t border-gray-200" />

          {/* Login Heading */}
          <h2 className="text-xl font-semibold text-gray-900">
            Welcome back
          </h2>

          <p className="mb-6 mt-1 text-sm text-gray-500">
            Sign in to access your account.
          </p>

          {/* Error Message */}
          {error && (
            <div
              role="alert"
              className="mb-5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600"
            >
              {error}
            </div>
          )}

          {/* Login Form */}
          <form
            onSubmit={handleLogin}
            className="space-y-5"
          >

            {/* Staff ID */}
            <div>
              <label
                htmlFor="staffId"
                className="mb-2 block text-sm font-medium text-gray-700"
              >
                Staff ID
              </label>

              <input
                id="staffId"
                name="staffId"
                type="text"
                value={staffId}
                onChange={(e) =>
                  setStaffId(e.target.value.toUpperCase())
                }
                placeholder="Enter your Staff ID"
                autoComplete="username"
                autoCapitalize="characters"
                spellCheck={false}
                disabled={loading}
                required
                className="w-full rounded-lg border border-gray-300 px-4 py-3 text-gray-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            {/* Password */}
            <div>
              <label
                htmlFor="password"
                className="mb-2 block text-sm font-medium text-gray-700"
              >
                Password
              </label>

              <div className="relative">

                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) =>
                    setPassword(e.target.value)
                  }
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  disabled={loading}
                  required
                  className="w-full rounded-lg border border-gray-300 px-4 py-3 pr-16 text-gray-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
                />

                <button
                  type="button"
                  onClick={() =>
                    setShowPassword(!showPassword)
                  }
                  disabled={loading}
                  aria-label={
                    showPassword
                      ? 'Hide password'
                      : 'Show password'
                  }
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-gray-500"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>

              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-blue-950 py-3 font-semibold text-white transition hover:bg-blue-900 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>

          </form>

          {/* Account Assistance */}
          <p className="mt-6 text-center text-xs text-gray-500">
            Contact your administrator for account assistance.
          </p>

        </div>

        {/* Dynamic Footer */}
        <p className="mt-6 break-words text-center text-xs text-gray-500">
          © 2026 {branding.organizationName}. All rights reserved.
        </p>

      </div>

    </main>
  )
}