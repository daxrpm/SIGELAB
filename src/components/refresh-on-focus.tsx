'use client'
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
/** Coming back to the tab shows decisions and new requests without reloading. At most once a minute. */
export function RefreshOnFocus() {
  const router = useRouter()
  useEffect(() => {
    let last = Date.now()
    const refresh = () => { if (!document.hidden && Date.now() - last > 60_000) { last = Date.now(); router.refresh() } }
    document.addEventListener('visibilitychange', refresh)
    return () => document.removeEventListener('visibilitychange', refresh)
  }, [router])
  return null
}
