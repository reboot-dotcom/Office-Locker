
'use client'

import { useEffect, useState } from 'react'
import Image from 'next/image'
import QRCode from 'qrcode'

import {
  QrCode,
  Download,
  Printer,
  X,
  Package,
  Archive,
  MapPin,
  LoaderCircle,
} from 'lucide-react'

// ==========================================
// Types
// ==========================================

type Equipment = {
  id: string
  item_code: string
  name: string
  qr_code: string
  locker?: {
    locker_code: string
    name: string
    location: string
  } | null
}

type EquipmentQRModalProps = {
  equipment: Equipment
  onClose: () => void
}

// ==========================================
// Equipment QR Code Modal
// ==========================================

export default function EquipmentQRModal({
  equipment,
  onClose,
}: EquipmentQRModalProps) {
  const [qrImage, setQrImage] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // ==========================================
  // Generate QR code
  // ==========================================

  useEffect(() => {
    let cancelled = false

    async function generateQRCode() {
      try {
        if (!equipment.qr_code) {
          throw new Error(
            'QR code value is missing.'
          )
        }

        const image = await QRCode.toDataURL(
          equipment.qr_code,
          {
            width: 600,
            margin: 4,
            errorCorrectionLevel: 'H',
            color: {
              dark: '#000000',
              light: '#FFFFFF',
            },
          }
        )

        if (cancelled) return

        setQrImage(image)
        setError('')

      } catch (err) {
        if (cancelled) return

        setError(
          err instanceof Error
            ? err.message
            : 'Failed to generate QR code.'
        )

      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    void generateQRCode()

    return () => {
      cancelled = true
    }
  }, [equipment.qr_code])

  // ==========================================
  // Download QR code
  // ==========================================

  function handleDownload() {
    if (!qrImage) return

    const link = document.createElement('a')

    link.href = qrImage
    link.download = `${equipment.item_code}-QR.png`

    document.body.appendChild(link)
    link.click()
    link.remove()
  }

  // ==========================================
  // Print QR code label
  // ==========================================

  function handlePrint() {
    if (!qrImage) return

    const printWindow = window.open(
      '',
      '_blank',
      'width=600,height=700'
    )

    if (!printWindow) {
      setError(
        'Please allow pop-ups to print the QR code.'
      )
      return
    }

    const doc = printWindow.document

    doc.title = `${equipment.item_code} - QR Label`

    const style = doc.createElement('style')

    style.textContent = `
      body {
        font-family: Arial, sans-serif;
        display: flex;
        justify-content: center;
        padding: 30px;
        color: #000;
      }

      .label {
        width: 65mm;
        padding: 5mm;
        border: 1px solid #ccc;
        border-radius: 8px;
        text-align: center;
        box-sizing: border-box;
      }

      .label img {
        width: 45mm;
        height: 45mm;
      }

      h2 {
        font-size: 18px;
        margin: 8px 0;
      }

      p {
        font-size: 12px;
        margin: 5px 0;
        overflow-wrap: anywhere;
      }

      @media print {
        body {
          padding: 0;
          margin: 0;
        }

        .label {
          break-inside: avoid;
        }
      }
    `

    doc.head.appendChild(style)

    const label = doc.createElement('div')
    label.className = 'label'

    function addText(
      tag: string,
      value: string
    ) {
      const element = doc.createElement(tag)
      element.textContent = value
      label.appendChild(element)
    }

    addText('p', 'OfficeLocker')

    const image = doc.createElement('img')
    image.alt = 'Equipment QR Code'

    label.appendChild(image)

    addText('h2', equipment.item_code)
    addText('p', equipment.name)

    if (equipment.locker) {
      addText(
        'p',
        `${equipment.locker.locker_code} - ${equipment.locker.name}`
      )

      addText('p', equipment.locker.location)
    }

    addText('p', 'Scan to identify equipment')

    doc.body.appendChild(label)

    image.onload = () => {
      printWindow.focus()
      printWindow.print()
    }

    image.onerror = () => {
      printWindow.close()
      setError('Unable to prepare QR code for printing.')
    }

    printWindow.onafterprint = () => {
      printWindow.close()
    }

    image.src = qrImage
  }

  // ==========================================
  // Modal UI
  // ==========================================

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="equipment-qr-title"
        className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white shadow-xl"
      >

        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-gray-200 p-6">

          <div className="flex items-center gap-3">

            <div className="rounded-xl bg-blue-100 p-3 text-blue-700">
              <QrCode size={24} />
            </div>

            <div>
              <h2
                id="equipment-qr-title"
                className="text-lg font-bold text-blue-950"
              >
                Equipment QR Code
              </h2>

              <p className="mt-1 text-xs text-gray-500">
                View and print equipment identification.
              </p>
            </div>

          </div>

          <button
            type="button"
            aria-label="Close QR code modal"
            onClick={onClose}
            className="rounded-lg p-2 text-gray-400 hover:bg-gray-100"
          >
            <X size={20} />
          </button>

        </div>

        {/* Modal Content */}
        <div className="space-y-5 p-6">

          {/* QR Code */}
          <div className="flex flex-col items-center">

            <div className="flex min-h-60 w-full items-center justify-center rounded-xl border border-gray-200 bg-white p-4">

              {loading ? (

                <div className="flex flex-col items-center gap-3 text-gray-500">

                  <LoaderCircle
                    size={32}
                    className="animate-spin text-blue-600"
                  />

                  <p className="text-sm">
                    Generating QR code...
                  </p>

                </div>

              ) : qrImage ? (

                <Image
                  src={qrImage}
                  alt={`QR code for ${equipment.item_code}`}
                  width={220}
                  height={220}
                  unoptimized
                  className="h-auto w-55"
                />

              ) : (

                <div className="text-center text-gray-500">

                  <QrCode
                    size={48}
                    className="mx-auto mb-3 text-gray-300"
                  />

                  <p className="text-sm">
                    QR code unavailable
                  </p>

                </div>

              )}

            </div>

            <h3 className="mt-4 text-2xl font-bold text-blue-950">
              {equipment.item_code}
            </h3>

            <p className="mt-1 font-medium text-gray-700">
              {equipment.name}
            </p>

            <p className="mt-2 text-xs text-gray-400">
              Scan to identify equipment
            </p>

          </div>

          {/* Equipment Information */}
          <div className="space-y-4 rounded-xl bg-slate-50 p-4">

            <div className="flex items-center gap-3">

              <Package
                size={18}
                className="text-blue-600"
              />

              <div>
                <p className="text-xs text-gray-500">
                  Equipment
                </p>

                <p className="text-sm font-medium text-gray-800">
                  {equipment.name}
                </p>
              </div>

            </div>

            <div className="flex items-center gap-3">

              <Archive
                size={18}
                className="text-blue-600"
              />

              <div>
                <p className="text-xs text-gray-500">
                  Assigned Locker
                </p>

                <p className="text-sm font-medium text-gray-800">
                  {equipment.locker
                    ? `${equipment.locker.locker_code} - ${equipment.locker.name}`
                    : 'Not assigned'}
                </p>
              </div>

            </div>

            <div className="flex items-center gap-3">

              <MapPin
                size={18}
                className="text-blue-600"
              />

              <div>
                <p className="text-xs text-gray-500">
                  Location
                </p>

                <p className="text-sm font-medium text-gray-800">
                  {equipment.locker?.location || '—'}
                </p>
              </div>

            </div>

          </div>

          {/* Error Message */}
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600"
            >
              {error}
            </div>
          )}

          {/* Information */}
          <div className="rounded-lg bg-blue-50 p-3 text-xs leading-relaxed text-blue-700">
            Print this QR code and attach it to the equipment.
            Staff will use it to identify equipment when
            borrowing or returning items.
          </div>

        </div>

        {/* Modal Footer */}
        <div className="grid grid-cols-2 gap-3 border-t border-gray-200 p-6">

          <button
            type="button"
            onClick={handleDownload}
            disabled={loading || !qrImage}
            className="flex items-center justify-center gap-2 rounded-lg border border-gray-300 px-4 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download size={17} />
            Download PNG
          </button>

          <button
            type="button"
            onClick={handlePrint}
            disabled={loading || !qrImage}
            className="flex items-center justify-center gap-2 rounded-lg bg-blue-950 px-4 py-3 text-sm font-medium text-white hover:bg-blue-900 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Printer size={17} />
            Print QR Code
          </button>

        </div>

      </div>

    </div>
  )
}
