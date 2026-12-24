import Link from 'next/link'
import { ArrowLeft, ShoppingCart } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { TEST_SKU } from '@/lib/shop/catalogue'

export const metadata = { title: 'Shop' }

const kes = new Intl.NumberFormat('en-KE', { style: 'currency', currency: 'KES', minimumFractionDigits: 0 })

type Product = {
  id: string
  name: string
  sku: string
  line: string
  unit: string
  pack_size: string | null
  sell_price: number
  active: boolean
}

const LINE_ORDER = ['Herbal teas', 'Extracts', 'Ointments', 'Cashew', 'Flours'] as const
const LINE_COLORS: Record<string, string> = {
  'Herbal teas': 'bg-[#7ED957]/15 text-[#3F7A22]',
  Extracts: 'bg-amber-50 text-amber-700',
  Ointments: 'bg-purple-50 text-purple-700',
  Cashew: 'bg-orange-50 text-orange-700',
  Flours: 'bg-sky-50 text-sky-700',
}

export default async function ShopPage() {
  const supabase = await createClient()
  const { data: products } = await supabase
    .from('products')
    .select('id, name, sku, line, unit, pack_size, sell_price, active')
    .eq('active', true)
    .gt('sell_price', 0)
    .neq('sku', TEST_SKU)
    .order('line')
    .order('name')

  const rows = (products ?? []) as Product[]

  const grouped = rows.reduce<Record<string, Product[]>>((acc, p) => {
    acc[p.line] ??= []
    acc[p.line].push(p)
    return acc
  }, {})

  const lines = Object.keys(grouped).sort((a, b) => {
    const ai = LINE_ORDER.indexOf(a as (typeof LINE_ORDER)[number])
    const bi = LINE_ORDER.indexOf(b as (typeof LINE_ORDER)[number])
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi)
  })

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/portal" className="grid size-8 place-items-center rounded-lg hover:bg-muted">
          <ArrowLeft className="size-4" />
        </Link>
        <div>
          <h1 className="text-xl font-semibold">Shop</h1>
          <p className="text-sm text-muted-foreground">{rows.length} products available</p>
        </div>
      </div>

      {lines.map((line) => (
        <section key={line}>
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">{line}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {grouped[line].map((p) => (
              <div
                key={p.id}
                className="flex flex-col rounded-2xl bg-card p-4 neu-raised"
              >
                <div className="flex items-start gap-3">
                  <span className={`mt-0.5 grid size-10 shrink-0 place-items-center rounded-lg text-xs font-bold ${LINE_COLORS[line] ?? 'bg-muted text-muted-foreground'}`}>
                    {p.name.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold leading-snug">{p.name}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {p.pack_size ?? p.unit} · {p.sku}
                    </p>
                  </div>
                </div>
                <div className="mt-4 flex items-end justify-between">
                  <p className="text-lg font-semibold tabular-nums">{kes.format(Number(p.sell_price))}</p>
                  <button
                    type="button"
                    className="inline-flex h-9 items-center gap-2 rounded-xl bg-[#7ED957] px-4 text-sm font-medium text-white transition-colors hover:bg-[#6BC448]"
                  >
                    <ShoppingCart className="size-4" />
                    Add
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}

      {rows.length === 0 && (
        <div className="rounded-2xl bg-card p-10 text-center text-sm text-muted-foreground neu-raised">
          No products available yet. Check back soon.
        </div>
      )}
    </div>
  )
}
