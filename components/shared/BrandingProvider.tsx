'use client'

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  type ReactNode,
} from 'react'

import {
  DEFAULT_BRANDING,
  normalizeBranding,
  type Branding,
} from '@/lib/branding'

type BrandingSource = 'database' | 'fallback'

type BrandingResult = {
  branding: Branding
  source: BrandingSource
}

type BrandingContextType = {
  branding: Branding
  loading: boolean
  source: BrandingSource
  refreshBranding: () => Promise<void>
}

const BrandingContext =
  createContext<BrandingContextType | null>(null)

// Independent API function.
// This function does not update React state.
async function fetchBranding(
  signal: AbortSignal
): Promise<BrandingResult> {
  const response = await fetch('/api/branding', {
    method: 'GET',
    cache: 'no-store',
    signal,
  })

  if (!response.ok) {
    throw new Error('Unable to retrieve branding.')
  }

  const data = await response.json()

  if (
    data.success !== true ||
    !data.branding ||
    !['database', 'fallback'].includes(data.source)
  ) {
    throw new Error('Invalid branding response.')
  }

  return {
    branding: normalizeBranding(data.branding),
    source: data.source,
  }
}

export default function BrandingProvider({
  children,
}: {
  children: ReactNode
}) {
  const [branding, setBranding] = useState<Branding>({
    ...DEFAULT_BRANDING,
  })

  const [loading, setLoading] = useState(true)

  const [source, setSource] =
    useState<BrandingSource>('fallback')

  const requestRef = useRef<AbortController | null>(
    null
  )

  // Manual refresh for user-triggered actions
  const refreshBranding = useCallback(async () => {
    requestRef.current?.abort()

    const controller = new AbortController()

    requestRef.current = controller

    setLoading(true)

    try {
      const result = await fetchBranding(
        controller.signal
      )

      if (controller.signal.aborted) return

      if (result.source === 'database') {
        setBranding(result.branding)
      }

      setSource(result.source)

    } catch {
      if (controller.signal.aborted) return

      setSource('fallback')

      console.warn(
        '[Branding] Unable to refresh system branding.'
      )

    } finally {
      if (
        requestRef.current === controller &&
        !controller.signal.aborted
      ) {
        setLoading(false)
        requestRef.current = null
      }
    }
  }, [])

  // Initial branding retrieval
  useEffect(() => {
    requestRef.current?.abort()

    const controller = new AbortController()

    requestRef.current = controller

    fetchBranding(controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return

        if (result.source === 'database') {
          setBranding(result.branding)
        }

        setSource(result.source)
      })
      .catch(() => {
        if (controller.signal.aborted) return

        setSource('fallback')

        console.warn(
          '[Branding] Unable to load system branding.'
        )
      })
      .finally(() => {
        if (
          requestRef.current === controller &&
          !controller.signal.aborted
        ) {
          setLoading(false)
          requestRef.current = null
        }
      })

    return () => {
      requestRef.current?.abort()
      requestRef.current = null
    }
  }, [])

  // Refresh when returning to the browser tab
  useEffect(() => {
    function handleFocus() {
      void refreshBranding()
    }

    window.addEventListener('focus', handleFocus)

    return () => {
      window.removeEventListener('focus', handleFocus)
    }
  }, [refreshBranding])

  // Update browser tab title
  useEffect(() => {
    document.title = branding.systemName
  }, [branding.systemName])

  return (
    <BrandingContext.Provider
      value={{
        branding,
        loading,
        source,
        refreshBranding,
      }}
    >
      {children}
    </BrandingContext.Provider>
  )
}

export function useBranding() {
  const context = useContext(BrandingContext)

  if (!context) {
    throw new Error(
      'useBranding must be used within BrandingProvider.'
    )
  }

  return context
}