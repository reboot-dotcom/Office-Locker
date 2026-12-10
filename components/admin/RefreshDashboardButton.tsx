'use client'

import { useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { RefreshCw } from 'lucide-react'

export default function RefreshDashboardButton() {
  const router = useRouter()

  const [isPending, startTransition] = useTransition()

  function handleRefresh() {
    startTransition(() => {
      router.refresh()
    })
  }

  return (
    <button
      type="button"
      onClick={handleRefresh}
      disabled={isPending}
      className="flex items-center gap-2 rounded-lg bg-blue-950 px-4 py-3 text-sm font-medium text-white transition hover:bg-blue-900 disabled:opacity-50"
    >
      <RefreshCw
        size={18}
        className={isPending ? 'animate-spin' : ''}
      />

      {isPending
        ? 'Refreshing...'
        : 'Refresh Dashboard'}
    </button>
  )
}