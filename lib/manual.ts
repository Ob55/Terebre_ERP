// Reads the fields rendered by <ManualEntryFields>.
export function readManual(form: FormData) {
  const is_manual = form.get('is_manual') === 'on'
  return {
    is_manual,
    manual_reason: is_manual ? String(form.get('manual_reason') ?? '').trim() || null : null,
    txn_date: is_manual ? String(form.get('txn_date') ?? '') || undefined : undefined,
  }
}
