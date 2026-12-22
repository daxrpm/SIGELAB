import type { Metadata, Viewport } from 'next'
import { connection } from 'next/server'
import { Toaster } from '@/components/toaster'
import './globals.css'

export const metadata: Metadata = { title: 'LABFIS · Gestión de espacios', description: 'Reserva y disponibilidad de laboratorios · Lab-fis FIS · Grupo 7' }
export const viewport: Viewport = { width: 'device-width', initialScale: 1 }

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  await connection() // the CSP nonce changes on every request, so no page can be prerendered
  return <html lang="es"><body className="min-h-dvh antialiased">{children}<Toaster /></body></html>
}
