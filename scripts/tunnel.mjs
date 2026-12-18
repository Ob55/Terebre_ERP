// Local M-Pesa testing: open a public https tunnel to the dev server (Safaricom can only call https),
// write its address into .env.local as MPESA_PUBLIC_URL, and keep it open until Ctrl+C.
// Restart `npm run dev` after the address is written so the app picks it up.
//   npm run tunnel
import { spawn } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

const PORT = process.env.PORT ?? '3010'
const ENV = '.env.local'

function setEnv(key, value) {
  const text = readFileSync(ENV, 'utf8')
  const line = `${key}=${value}`
  const next = new RegExp(`^${key}=.*$`, 'm').test(text) ? text.replace(new RegExp(`^${key}=.*$`, 'm'), line) : `${text.trimEnd()}\n${line}\n`
  writeFileSync(ENV, next)
}

const cf = spawn('cloudflared', ['tunnel', '--no-autoupdate', '--url', `http://localhost:${PORT}`], { stdio: ['ignore', 'pipe', 'pipe'] })
cf.on('error', (e) => { console.error(`Could not start cloudflared (${e.message}). Install it, or use ngrok and set MPESA_PUBLIC_URL by hand.`); process.exit(1) })
let found = false
const scan = (buf) => {
  const m = !found && String(buf).match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/)
  if (!m) return
  found = true
  setEnv('MPESA_PUBLIC_URL', m[0])
  console.log(`\nTunnel open: ${m[0]} -> http://localhost:${PORT}`)
  console.log(`MPESA_PUBLIC_URL written to ${ENV}. Restart "npm run dev" now, then send a prompt from an invoice or customer.`)
  console.log('Keep this window open while testing. Ctrl+C closes the tunnel.\n')
}
cf.stdout.on('data', scan)
cf.stderr.on('data', scan)
process.on('SIGINT', () => { cf.kill('SIGINT'); process.exit(0) })
cf.on('exit', (code) => { console.log(`cloudflared stopped (${code}).`); process.exit(code ?? 0) })
