import Link from 'next/link'
export default function NotFound() {
  return <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col justify-center gap-3 p-6">
    <h1 className="text-2xl font-bold">No encontramos esta página</h1>
    <p className="text-gray-700">El laboratorio o la reserva pudo eliminarse, o el enlace está incompleto.</p>
    <p className="mt-2 flex flex-wrap gap-2"><Link href="/laboratories" className="btn btn-primary">Ver laboratorios</Link><Link href="/" className="btn btn-plain">Ir al inicio</Link></p>
  </main>
}
