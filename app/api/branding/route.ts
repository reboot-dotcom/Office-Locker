import { NextResponse } from 'next/server'
import { connection } from 'next/server'
import { getBranding } from '@/lib/branding-server'

export async function GET() {
  await connection()

  const result = await getBranding()

  return NextResponse.json(
    {
      success: true,
      branding: result.branding,
      source: result.source,
    },
    {
      status: 200,
      headers: {
        'Cache-Control':
          'no-store, max-age=0, must-revalidate',
      },
    }
  )
}