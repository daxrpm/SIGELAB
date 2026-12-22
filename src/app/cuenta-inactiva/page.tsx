import { signOutAction } from '@/actions/auth'
export default function InactivePage() {
  return <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col justify-center gap-3 p-6">
    <h1 className="text-2xl font-bold">Tu cuenta está desactivada</h1>
    <p className="text-gray-700">Escribe a la administración de LABFIS si necesitas volver a usarla. Los laboratorios y horarios siguen disponibles sin cuenta.</p>
    <form action={signOutAction} className="mt-2"><button className="btn btn-primary">Cerrar sesión</button></form>
  </main>
}
