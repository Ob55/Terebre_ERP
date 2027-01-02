'use client'

import { createContext, useContext } from 'react'
import { PageHeader } from '@/components/page-header'
import { Card, CardContent } from '@/components/ui/card'
import { DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'

// True inside <RouteModal>: the same "new record" page then renders as a popup body.
export const InModal = createContext(false)

// Frame for a "new record" page. As a full page (direct link or refresh): header + card.
// Inside the popup: a dialog title, and the form without the extra card.
export function FormShell({ title, description, card = true, children }: {
  title: string; description?: string; card?: boolean; children: React.ReactNode
}) {
  if (useContext(InModal)) {
    return (
      <>
        <DialogHeader className="pr-8">
          <DialogTitle className="text-lg">{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <div className="pt-2">{children}</div>
      </>
    )
  }
  return (
    <div className="form-wide w-full">
      <PageHeader title={title} description={description} />
      {card ? <Card><CardContent className="pt-6">{children}</CardContent></Card> : children}
    </div>
  )
}
