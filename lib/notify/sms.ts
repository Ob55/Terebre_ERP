// Africa's Talking bulk SMS. Username "sandbox" uses the sandbox API.
export const smsConfigured = () => Boolean(process.env.AT_USERNAME && process.env.AT_API_KEY)

export async function sendSms(to: string, message: string): Promise<string> {
  const username = process.env.AT_USERNAME!
  const host = username === 'sandbox' ? 'api.sandbox.africastalking.com' : 'api.africastalking.com'
  const form = new URLSearchParams({ username, to: to.startsWith('+') ? to : `+${to}`, message })
  if (process.env.AT_SENDER_ID) form.set('from', process.env.AT_SENDER_ID)

  const res = await fetch(`https://${host}/version1/messaging`, {
    method: 'POST',
    headers: {
      apiKey: process.env.AT_API_KEY!,
      Accept: 'application/json',
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: form,
  })
  const json = await res.json().catch(() => null)
  const recipient = json?.SMSMessageData?.Recipients?.[0]
  if (!res.ok || !recipient || recipient.statusCode >= 300) {
    throw new Error(recipient?.status ?? json?.SMSMessageData?.Message ?? `HTTP ${res.status}`)
  }
  return recipient.messageId as string
}
