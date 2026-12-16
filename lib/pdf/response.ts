export function pdfResponse(buf: Buffer | Uint8Array, filename: string, download = false) {
  return new Response(new Uint8Array(buf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `${download ? 'attachment' : 'inline'}; filename="${filename}"`,
      'Cache-Control': 'private, no-store',
    },
  })
}

const ISO = /^\d{4}-\d{2}-\d{2}$/
export function statementRange(from: string | null, to: string | null) {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Nairobi' }).format(new Date())
  const t = to && ISO.test(to) ? to : today
  const f = from && ISO.test(from) ? from : `${t.slice(0, 4)}-01-01`
  return f <= t ? { from: f, to: t } : { from: t, to: f }
}
