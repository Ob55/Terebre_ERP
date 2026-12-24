// Checkout details kept in an online order's notes, where staff read them. The email comes last, so it can be
// read back for the receipt: an existing customer's own email is never changed by a guest checkout.
export const orderNotes = (o: { address: string | null; name: string; email: string }) => [
  o.address ? `Online order. DELIVER to: ${o.address}. Delivery fee to be agreed.` : 'Online order. PICK-UP at Sharp Center, Muthaiga.',
  o.name && `Name given: ${o.name}.`, o.email && `Email given: ${o.email}.`,
].filter(Boolean).join(' ')

export const typedEmail = (notes: string | null) => /Email given: ([^\s@]+@[^\s@]+\.[^\s@]+)\.$/.exec(notes ?? '')?.[1] ?? null

// Paybill customers do not type a name. The database replaces this with the name on the payment.
export const UNKNOWN_NAME = 'M-Pesa customer'
