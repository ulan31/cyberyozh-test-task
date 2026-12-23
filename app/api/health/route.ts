import { NextResponse } from 'next/server'

/** Liveness probe used by the Docker HEALTHCHECK. */
export function GET() {
  return NextResponse.json(
    { status: 'ok' },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
