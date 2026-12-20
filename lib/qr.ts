const SITE = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3010'

export function batchUrl(batchNo: string): string {
  return `${SITE}/portal/batch/${encodeURIComponent(batchNo)}`
}

export function qrApiUrl(text: string, size = 200): string {
  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(text)}`
}

export function batchQrUrl(batchNo: string, size = 200): string {
  return qrApiUrl(batchUrl(batchNo), size)
}
