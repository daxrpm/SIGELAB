import type { SupabaseClient } from '@supabase/supabase-js'
import { must } from '@/lib/domain/errors'
import type { AvailabilityCell, CulturalBlock } from '@/types'

export async function getAvailability(db: SupabaseClient, date: string): Promise<AvailabilityCell[]> {
  return must(await db.rpc('get_availability', { p_date: date })) as AvailabilityCell[]
}
export async function listCulturalBlocks(db: SupabaseClient): Promise<CulturalBlock[]> {
  return must(await db.from('cultural_blocks').select('weekday, slot_id, label').order('weekday').order('slot_id')) as CulturalBlock[]
}
