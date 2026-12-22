'use client'
import { useRouter } from 'next/navigation'
/** Reaches any date beyond the two visible weeks. */
export function DateJump({ selected, min, max, template }: { selected: string; min: string; max: string; template: string }) {
  const router = useRouter()
  return <label className="field shrink-0 max-md:flex max-md:items-center max-md:gap-2">Otra fecha<input key={selected} type="date" defaultValue={selected} min={min} max={max} className="input !w-38" onChange={(e) => { const v = e.target.value; if (v >= min && v <= max) router.push(template.replace('DATE', v)) }} /></label>
}
