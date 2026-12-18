'use client'

import { useRouter } from 'next/navigation'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { InModal } from '@/components/form-shell'
import { cn } from '@/lib/utils'

const SIZE = { md: 'sm:max-w-2xl', lg: 'sm:max-w-3xl', xl: 'sm:max-w-5xl' } as const

// Popup for an intercepted "new record" route (app/(app)/@modal). Closing goes back to the page underneath.
export function RouteModal({ size = 'lg', children }: { size?: keyof typeof SIZE; children: React.ReactNode }) {
  const router = useRouter()
  return (
    <Dialog open onOpenChange={(open) => { if (!open) router.back() }}>
      <DialogContent className={cn('max-h-[90dvh] gap-3 overflow-y-auto p-6', SIZE[size])}>
        <InModal.Provider value>{children}</InModal.Provider>
      </DialogContent>
    </Dialog>
  )
}
