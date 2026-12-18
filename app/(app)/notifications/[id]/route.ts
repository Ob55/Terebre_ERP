import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

// Opening a notification marks it read, then goes to what it points at.
export async function GET(_: Request, ctx: RouteContext<'/notifications/[id]'>) {
  const { id } = await ctx.params
  const supabase = await createClient()
  const { data } = await supabase.from('notifications').update({ read_at: new Date().toISOString() })
    .eq('id', id).is('read_at', null).select('link').maybeSingle()
  const link = data?.link ?? (await supabase.from('notifications').select('link').eq('id', id).maybeSingle()).data?.link
  redirect(link && link.startsWith('/') ? link : '/notifications')
}
