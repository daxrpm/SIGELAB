import { FlaskConical } from 'lucide-react'
import Link from '@/components/navigation-link'
import { LoginForm } from './login-form'

export default function LoginPage() {
  return (
    <main className="login-page"><div className="login-layout">
      <div className="login-intro mb-8 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-soft text-brand"><FlaskConical /></div>
        <p className="text-xs tracking-widest text-gray-500">LABFIS</p>
        <h1 className="text-2xl font-bold">Gestión de espacios</h1>
        <p className="text-sm text-gray-500">Reserva y disponibilidad de laboratorios</p>
      </div>
      <div className="login-form-panel"><LoginForm />
        <div className="mt-6 border-t border-gray-200 pt-5"><p className="text-sm font-semibold">¿Eres estudiante?</p><p className="text-sm text-gray-600">Consulta laboratorios, horarios y espacios libres sin cuenta.</p>
          <Link href="/laboratories" className="btn btn-plain mt-3 w-full">Ver laboratorios y horarios</Link></div>
      </div>
      <p className="login-footer text-xs text-gray-600">Facultad de Ingeniería de Sistemas · LABFIS · Grupo 7 · <Link href="/privacidad" className="underline">Aviso de privacidad</Link></p>
    </div></main>
  )
}
