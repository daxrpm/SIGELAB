'use client'
import type { ReactNode } from 'react'
import { ActionForm, TextArea } from '@/components/form'
import { DialogButton } from '@/components/modal'
import type { ActionResult } from '@/types'

/** Asks before something that cannot be undone, optionally with a reason. */
export function ConfirmButton({ action, values, label, title, confirm, success, children, icon, iconOnly, className, reason, danger = true, redirectTo }: {
  action: (values: Record<string, unknown>) => Promise<ActionResult<unknown>>; values: Record<string, unknown>
  label: string; title: string; confirm: string; success: string; children?: ReactNode; icon?: ReactNode; iconOnly?: boolean
  className?: string; reason?: { label: string; hint?: string }; danger?: boolean; redirectTo?: string
}) {
  return (
    <DialogButton label={label} title={title} icon={icon} iconOnly={iconOnly} className={className ?? 'btn btn-danger-plain'}>
      <ActionForm action={action} values={values} submit={confirm} success={success} danger={danger} redirectTo={redirectTo}>
        {children && <div className="text-sm text-gray-700">{children}</div>}
        {reason && <TextArea name="reason" label={reason.label} hint={reason.hint} maxLength={500} autoFocus />}
      </ActionForm>
    </DialogButton>
  )
}
