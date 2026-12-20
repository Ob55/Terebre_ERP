'use client'

import { useActionState } from 'react'
import { Send, Check, X, ArrowRight } from 'lucide-react'
import { updateQuoteStatus, convertToOrder } from '../actions'
import { Button } from '@/components/ui/button'
import { FormMessage } from '@/components/form-message'

export function QuoteActions({ quoteId, status }: { quoteId: string; status: string }) {
  const [statusState, statusAction, statusPending] = useActionState(updateQuoteStatus, null)
  const [convertState, convertAction, convertPending] = useActionState(convertToOrder, null)

  return (
    <div className="flex flex-wrap items-center gap-3">
      {status === 'draft' && (
        <form action={statusAction}>
          <input type="hidden" name="id" value={quoteId} />
          <input type="hidden" name="status" value="sent" />
          <Button type="submit" disabled={statusPending}><Send /> Mark sent</Button>
        </form>
      )}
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
  )
}
