'use client'

import { useEffect, useRef, useState } from 'react'
import {
  Camera,
  CameraOff,
  Upload,
  ScanQrCode,
  AlertCircle,
  Search,
  Loader2,
} from 'lucide-react'

import {
  Html5Qrcode,
  Html5QrcodeSupportedFormats,
} from 'html5-qrcode'

type QRScannerProps = {
  onScan: (qrCode: string) => void
  disabled?: boolean
}

export default function QRScanner({
  onScan,
  disabled = false,
}: QRScannerProps) {
  const scannerRef = useRef<Html5Qrcode | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const processingRef = useRef(false)
  const mountedRef = useRef(false)
  const detectedRef = useRef(false)

  const [cameraActive, setCameraActive] = useState(false)
  const [loading, setLoading] = useState(false)
  const [manualCode, setManualCode] = useState('')
  const [error, setError] = useState('')

  const readerId = 'equipment-qr-reader'

  // Initialize and clean up scanner
  useEffect(() => {
    mountedRef.current = true

    return () => {
      mountedRef.current = false

      const scanner = scannerRef.current

      if (scanner && !processingRef.current) {
        void (async () => {
          try {
            if (scanner.isScanning) {
              await scanner.stop()
            }

            scanner.clear()
          } catch (err) {
            console.warn('Scanner cleanup warning:', err)
          }
        })()
      }
    }
  }, [])

  // Create scanner instance
  function getScanner() {
    if (!scannerRef.current) {
      scannerRef.current = new Html5Qrcode(
        readerId,
        {
          formatsToSupport: [
            Html5QrcodeSupportedFormats.QR_CODE,
          ],
          verbose: false,
        }
      )
    }

    return scannerRef.current
  }

  // Stop camera
  async function stopCamera() {
    const scanner = scannerRef.current

    if (scanner) {
      if (scanner.isScanning) {
        await scanner.stop()
      }

      scanner.clear()
    }

    if (mountedRef.current) {
      setCameraActive(false)
    }
  }

  // Start camera
  async function startCamera() {
    if (
      disabled ||
      processingRef.current ||
      cameraActive
    ) {
      return
    }

    setError('')

    // Check secure browser context
    if (
      !window.isSecureContext ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      setError(
        'Camera access requires HTTPS or localhost. Please upload a QR image or enter the code manually.'
      )
      return
    }

    processingRef.current = true
    detectedRef.current = false
    setLoading(true)

    try {
      const scanner = getScanner()

      await scanner.start(
        {
          facingMode: 'environment',
        },
        {
          fps: 10,
          qrbox: {
            width: 220,
            height: 220,
          },
        },
        async (decodedText) => {
          if (
            detectedRef.current ||
            processingRef.current ||
            !mountedRef.current
          ) {
            return
          }

          detectedRef.current = true
          processingRef.current = true
          setLoading(true)

          try {
            await stopCamera()

            if (mountedRef.current) {
              onScan(decodedText.trim())
            }
          } catch (err) {
            console.warn('QR processing warning:', err)

            if (mountedRef.current) {
              setError(
                'Unable to process the scanned QR code. Please try again.'
              )
            }
          } finally {
            processingRef.current = false

            if (mountedRef.current) {
              setLoading(false)
            }
          }
        },
        () => {
          // Ignore unsuccessful individual scan frames
        }
      )

      if (!mountedRef.current) {
        await scanner.stop()
        scanner.clear()
        return
      }

      setCameraActive(true)

    } catch (err) {
      console.warn('Camera unavailable:', err)

      const message =
        err instanceof Error
          ? `${err.name}: ${err.message}`
          : String(err)

      // Clean up unsuccessful camera initialization
      try {
        const scanner = scannerRef.current

        if (scanner?.isScanning) {
          await scanner.stop()
        }

        scanner?.clear()
      } catch (cleanupError) {
        console.warn(
          'Camera cleanup warning:',
          cleanupError
        )
      }

      scannerRef.current = null

      if (mountedRef.current) {
        setCameraActive(false)

        // No camera detected
        if (
          /NotFoundError|DevicesNotFoundError|Requested device not found|No camera found/i.test(
            message
          )
        ) {
          setError(
            'No camera detected. Please connect a camera, upload a QR image, or enter the QR code manually.'
          )

        // Camera permission denied
        } else if (
          /NotAllowedError|PermissionDeniedError|Permission denied|Permission dismissed/i.test(
            message
          )
        ) {
          setError(
            'Camera permission denied. Please allow camera access in your browser settings or use another scanning method.'
          )

        // Camera unavailable or already in use
        } else if (
          /NotReadableError|TrackStartError|Could not start video source/i.test(
            message
          )
        ) {
          setError(
            'The camera is unavailable or being used by another application. Please close other camera applications and try again.'
          )

        // Unsupported camera configuration
        } else if (
          /OverconstrainedError|ConstraintNotSatisfiedError/i.test(
            message
          )
        ) {
          setError(
            'Your camera does not support the requested configuration. Please try another camera or upload a QR image.'
          )

        // Security restriction
        } else if (
          /SecurityError|secure context/i.test(message)
        ) {
          setError(
            'Camera access is restricted. Please use HTTPS or localhost.'
          )

        // General camera error
        } else {
          setError(
            'Unable to start the camera. Please try again, upload a QR image, or enter the QR code manually.'
          )
        }
      }

    } finally {
      processingRef.current = false

      if (mountedRef.current) {
        setLoading(false)
      }
    }
  }

  // Handle stop camera button
  async function handleStopCamera() {
    if (processingRef.current) return

    processingRef.current = true
    setLoading(true)
    setError('')

    try {
      await stopCamera()

    } catch (err) {
      console.warn('Camera stop warning:', err)

      if (mountedRef.current) {
        setError('Unable to stop the camera.')
      }

    } finally {
      processingRef.current = false

      if (mountedRef.current) {
        setLoading(false)
      }
    }
  }

  // Scan uploaded QR image
  async function handleImageUpload(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0]

    event.target.value = ''

    if (
      !file ||
      disabled ||
      processingRef.current
    ) {
      return
    }

    setError('')

    // Validate image file
    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file.')
      return
    }

    // Maximum image size: 10 MB
    if (file.size > 10 * 1024 * 1024) {
      setError('Image size cannot exceed 10 MB.')
      return
    }

    processingRef.current = true
    setLoading(true)

    try {
      await stopCamera()

      const scanner = getScanner()

      const decodedText = await scanner.scanFile(
        file,
        false
      )

      scanner.clear()

      if (mountedRef.current) {
        onScan(decodedText.trim())
      }

    } catch (err) {
      console.warn('Image scanning warning:', err)

      try {
        scannerRef.current?.clear()
      } catch (cleanupError) {
        console.warn(
          'Image scanner cleanup warning:',
          cleanupError
        )
      }

      if (mountedRef.current) {
        setError(
          'No readable QR code was found. Please upload a clearer image or enter the QR code manually.'
        )
      }

    } finally {
      processingRef.current = false

      if (mountedRef.current) {
        setLoading(false)
      } else {
        try {
          scannerRef.current?.clear()
        } catch {
          // Scanner element may already be removed
        }
      }
    }
  }

  // Handle manual QR entry
  function handleManualSubmit(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault()

    if (
      disabled ||
      processingRef.current ||
      cameraActive
    ) {
      return
    }

    setError('')

    const qrCode = manualCode.trim()

    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

    if (!uuidPattern.test(qrCode)) {
      setError(
        'Please enter a valid OfficeLocker QR code.'
      )
      return
    }

    onScan(qrCode.toLowerCase())
    setManualCode('')
  }

  return (
    <div className="overflow-hidden rounded-xl bg-white shadow-sm">

      {/* Scanner Header */}
      <div className="flex items-center gap-3 border-b border-gray-200 p-5">

        <div className="rounded-lg bg-blue-100 p-3 text-blue-700">
          <ScanQrCode size={24} />
        </div>

        <div>
          <h2 className="font-semibold text-blue-950">
            Equipment QR Scanner
          </h2>

          <p className="mt-1 text-sm text-gray-500">
            Scan an equipment QR code to continue.
          </p>
        </div>

      </div>

      <div className="space-y-5 p-5">

        {/* Camera Preview */}
        <div className="relative overflow-hidden rounded-xl bg-slate-900">

          <div
            id={readerId}
            className="w-full overflow-hidden"
          />

          {!cameraActive && !loading && (
            <div className="flex min-h-72 flex-col items-center justify-center p-8">

              <div className="relative flex h-40 w-40 items-center justify-center">

                <div className="absolute left-0 top-0 h-9 w-9 rounded-tl-xl border-l-4 border-t-4 border-green-400" />

                <div className="absolute right-0 top-0 h-9 w-9 rounded-tr-xl border-r-4 border-t-4 border-green-400" />

                <div className="absolute bottom-0 left-0 h-9 w-9 rounded-bl-xl border-b-4 border-l-4 border-green-400" />

                <div className="absolute bottom-0 right-0 h-9 w-9 rounded-br-xl border-b-4 border-r-4 border-green-400" />

                <ScanQrCode
                  size={72}
                  className="text-slate-400"
                  strokeWidth={1.2}
                />

              </div>

              <p className="mt-6 text-sm font-medium text-white">
                Camera is not active
              </p>

              <p className="mt-2 text-center text-xs text-slate-400">
                Start your camera and position the QR code
                inside the scanning frame.
              </p>

            </div>
          )}

          {loading && !cameraActive && (
            <div className="flex min-h-72 flex-col items-center justify-center gap-3">

              <Loader2
                size={32}
                className="animate-spin text-white"
              />

              <p className="text-sm text-slate-300">
                Preparing scanner...
              </p>

            </div>
          )}

        </div>

        {/* Camera Status */}
        {cameraActive && (
          <div className="flex items-center justify-center gap-2 text-sm text-green-600">

            <span className="h-2 w-2 animate-pulse rounded-full bg-green-500" />

            Camera active — scanning for QR code

          </div>
        )}

        {/* Camera Controls */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">

          {cameraActive ? (
            <button
              type="button"
              onClick={handleStopCamera}
              disabled={loading}
              className="flex items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-3 text-sm font-medium text-white transition hover:bg-red-700 disabled:opacity-50"
            >
              <CameraOff size={18} />
              Stop Camera
            </button>
          ) : (
            <button
              type="button"
              onClick={startCamera}
              disabled={disabled || loading}
              className="flex items-center justify-center gap-2 rounded-lg bg-blue-950 px-4 py-3 text-sm font-medium text-white transition hover:bg-blue-900 disabled:opacity-50"
            >
              {loading ? (
                <Loader2
                  size={18}
                  className="animate-spin"
                />
              ) : (
                <Camera size={18} />
              )}

              Start Camera
            </button>
          )}

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={disabled || loading}
            className="flex items-center justify-center gap-2 rounded-lg border border-gray-300 px-4 py-3 text-sm font-medium text-gray-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            <Upload size={18} />
            Upload QR Image
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleImageUpload}
            className="hidden"
          />

        </div>

        {/* Error Message */}
        {error && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800"
          >
            <AlertCircle
              size={19}
              className="mt-0.5 shrink-0"
            />

            <div className="flex-1">
              <p>{error}</p>

              <button
                type="button"
                onClick={() => setError('')}
                className="mt-2 text-xs font-medium text-amber-700 underline hover:text-amber-900"
              >
                Dismiss message
              </button>
            </div>

          </div>
        )}

        {/* Divider */}
        <div className="flex items-center gap-4">

          <div className="h-px flex-1 bg-gray-200" />

          <span className="text-xs text-gray-400">
            OR
          </span>

          <div className="h-px flex-1 bg-gray-200" />

        </div>

        {/* Manual QR Entry */}
        <form
          onSubmit={handleManualSubmit}
          className="space-y-3"
        >

          <div>
            <h3 className="text-sm font-semibold text-blue-950">
              Manual QR Code Entry
            </h3>

            <p className="mt-1 text-xs text-gray-500">
              Enter the equipment QR code if scanning is unavailable.
            </p>
          </div>

          <input
            type="text"
            aria-label="Equipment QR code"
            value={manualCode}
            onChange={(event) =>
              setManualCode(event.target.value)
            }
            placeholder="Enter equipment QR code..."
            disabled={disabled || loading || cameraActive}
            autoComplete="off"
            className="w-full rounded-lg border border-gray-300 px-4 py-3 text-sm text-gray-900 outline-none focus:border-blue-600 disabled:bg-gray-100"
          />

          <button
            type="submit"
            disabled={
              disabled ||
              loading ||
              cameraActive ||
              !manualCode.trim()
            }
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-950 px-4 py-3 text-sm font-medium text-white transition hover:bg-blue-900 disabled:opacity-50"
          >
            <Search size={18} />
            Find Equipment
          </button>

        </form>

      </div>

    </div>
  )
}