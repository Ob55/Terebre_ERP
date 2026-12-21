import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { PageHeader } from '@/components/page-header'
import { DataTable, type Row } from '@/components/data-table'
import { StatusBadge } from '@/components/status-badge'

export const metadata = { title: 'Food Lists' }

export default async function FoodListsPage() {
  await requireRole('admin', 'lead', 'care', 'viewer')
  const supabase = await createClient()
  const { data: foods } = await supabase.from('food_lists').select('id, name, category, recommendation, condition_tags').order('category').order('name')

  const categories = [...new Set((foods ?? []).map(f => f.category))]

  return (
    <div>
      <PageHeader title="Diet Food Lists" description="Food recommendations by health condition. These guide meal scoring and dietary advice." />
      {categories.map(cat => (
        <section key={cat} className="mb-6">
          <h2 className="text-sm font-semibold text-muted-foreground mb-2 uppercase tracking-wide">{cat}</h2>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {(foods ?? []).filter(f => f.category === cat).map(f => (
              <div key={f.id} className="flex items-center justify-between rounded-lg border p-3 text-sm">
                <div>
                  <p className="font-medium">{f.name}</p>
                  {f.condition_tags?.length > 0 && (
                    <p className="text-xs text-muted-foreground">{(f.condition_tags as string[]).join(', ')}</p>
                  )}
                </div>
                <StatusBadge status={f.recommendation} />
              </div>
            ))}
          </div>
        </section>
      ))}
      {(foods ?? []).length === 0 && <p className="text-muted-foreground">No food items yet. Run the migration to seed the list.</p>}
    </div>
  )
}
