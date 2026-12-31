import { readFileSync } from 'fs'
import { join } from 'path'

let cached: string | null = null
let mpesaCached: string | null = null

export function logoDataUri(): string {
  if (cached) return cached
  const buf = readFileSync(join(process.cwd(), 'public/brand/logo.png'))
  cached = `data:image/png;base64,${buf.toString('base64')}`
  return cached
}

export function mpesaLogoDataUri(): string {
  if (mpesaCached) return mpesaCached
  const buf = readFileSync(join(process.cwd(), 'public/brand/mpesa-logo.jpg'))
  mpesaCached = `data:image/jpeg;base64,${buf.toString('base64')}`
  return mpesaCached
}
