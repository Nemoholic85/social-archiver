import { NextRequest, NextResponse } from 'next/server';

const ALLOWED_ORIGINS = [
  'chrome-extension://',
];

export function corsHeaders(req: NextRequest) {
  const origin = req.headers.get('origin') ?? '';
  const isAllowed = ALLOWED_ORIGINS.some((o) => origin.startsWith(o))
    || origin.includes('localhost');

  return {
    'Access-Control-Allow-Origin': isAllowed ? origin : '',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };
}

export function handleCors(req: NextRequest) {
  return NextResponse.json(null, {
    status: 204,
    headers: corsHeaders(req),
  });
}
