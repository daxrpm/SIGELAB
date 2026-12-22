'use client'
import { createContext, useContext, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { X } from 'lucide-react'

const CloseContext = createContext<(() => void) | null>(null)
export const useCloseModal = () => useContext(CloseContext)

/** Native <dialog>: the browser traps focus, handles Escape and gives focus back to the opener. */
export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useLayoutEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  return (
    <dialog ref={ref} className={`modal${wide ? ' modal--wide' : ''}`} aria-labelledby={id}
      onCancel={(e) => { e.preventDefault(); onClose() }} onMouseDown={(e) => { if (e.target === ref.current) onClose() }}>
      <div className="flex items-center justify-between gap-3 border-b border-gray-200 py-2 pl-5 pr-2">
        <h2 id={id} className="text-base font-bold">{title}</h2>
        <button type="button" onClick={onClose} aria-label="Cerrar" className="btn btn-icon"><X size={18} aria-hidden="true" /></button>
      </div>
      <div className="overflow-y-auto p-5"><CloseContext value={onClose}>{children}</CloseContext></div>
    </dialog>
  )
}

/** Button that opens its children in a dialog. Children mount on open, so forms always start clean. */
export function DialogButton({ label, title, icon, children, className = 'btn btn-plain', wide, iconOnly, disabled }: {
  label: string; title?: string; icon?: ReactNode; children: ReactNode; className?: string; wide?: boolean; iconOnly?: boolean; disabled?: boolean
}) {
  const [open, setOpen] = useState(false)
  return <>
    <button type="button" className={className} disabled={disabled} onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label={iconOnly ? label : undefined} title={iconOnly ? label : undefined}>{icon}{!iconOnly && label}</button>
    {open && <Modal title={title ?? label} wide={wide} onClose={() => setOpen(false)}>{children}</Modal>}
  </>
}
