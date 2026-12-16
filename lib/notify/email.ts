// Resend transactional email.
export const emailConfigured = () => Boolean(process.env.RESEND_API_KEY)

export async function sendEmail(to: string, subject: string, text: string, html?: string): Promise<string> {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [to], subject, text, html }),
  })
  const json = await res.json().catch(() => null)
  if (!res.ok) throw new Error(json?.message ?? `HTTP ${res.status}`)
  return json.id as string
}
