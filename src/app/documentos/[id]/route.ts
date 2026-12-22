import { NextResponse } from 'next/server'
import { requireUser } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

/** RLS decides who sees the document; the file itself is reachable for one minute only. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  await requireUser()
  const { id } = await params
  const db = await createClient()
  const { data: doc } = /^[0-9a-f-]{36}$/i.test(id) ? await db.from('request_documents').select('path, file_name').eq('id', id).maybeSingle() : { data: null }
  const signed = doc && (await db.storage.from('request-documents').createSignedUrl(doc.path, 60, { download: doc.file_name })).data
  if (!signed) return new NextResponse('No encontramos este documento o no tienes permiso para verlo.', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
  return NextResponse.redirect(signed.signedUrl, { headers: { 'Cache-Control': 'private, no-store' } })
}
