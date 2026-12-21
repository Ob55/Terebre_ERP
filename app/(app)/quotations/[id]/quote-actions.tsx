'use client'

import { useActionState } from 'react'
import { Send, Check, X, ArrowRight, FileDown } from 'lucide-react'
import { resendQuotation, updateQuoteStatus, convertToOrder } from '../actions'
import { Button, buttonVariants } from '@/components/ui/button'
import { FormMessage } from '@/components/form-message'

export function QuoteActions({ quoteId, status, sent }: { quoteId: string; status: string; sent: boolean }) {
  const [sendState, sendAction, sendPending] = useActionState(resendQuotation, null)
  const [statusState, statusAction, statusPending] = useActionState(updateQuoteStatus, null)
  const [convertState, convertAction, convertPending] = useActionState(convertToOrder, null)

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        {(status === 'draft' || status === 'sent') && (
          <form action={sendAction}>
            <input type="hidden" name="quote_id" value={quoteId} />
            <Button type="submit" disabled={sendPending}><Send /> {sendPending ? 'Sending...' : sent ? 'Resend to customer' : 'Send to customer'}</Button>
          </form>
        )}
        <a href={`/api/quotations/${quoteId}/pdf`} target="_blank" rel="noreferrer" className={buttonVariants({ variant: 'outline' })}><FileDown /> PDF</a>
        <FormMessage state={sendState} />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {(status === 'draft' || status === 'sent') && (
          <form action={statusAction}
                onSubmit={(e) => { if (!confirm('Accept this quotation? You can then convert it to a sales order.')) e.preventDefault() }}>
            <input type="hidden" name="id" value={quoteId} />
            <input type="hidden" name="status" value="accepted" />
            <Button type="submit" variant="outline" disabled={statusPending}><Check /> Accept</Button>
          </form>
        )}
        {(status === 'draft' || status === 'sent') && (
          <form action={statusAction}
                onSubmit={(e) => { if (!confirm('Cancel this quotation?')) e.preventDefault() }}>
            <input type="hidden" name="id" value={quoteId} />
            <input type="hidden" name="status" value="cancelled" />
            <Button type="submit" variant="ghost" disabled={statusPending}><X /> Cancel</Button>
          </form>
        )}
        <FormMessage state={statusState} />

        {status === 'accepted' && (
          <>
            <form action={convertAction}
                  onSubmit={(e) => { if (!confirm('Convert this quote to a sales order? An invoice will be generated.')) e.preventDefault() }}>
              <input type="hidden" name="quote_id" value={quoteId} />
              <Button type="submit" disabled={convertPending}><ArrowRight /> Convert to order</Button>
            </form>
            <FormMessage state={convertState} />
          </>
        )}
      </div>
    </div>
  )
}
