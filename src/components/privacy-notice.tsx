/** Plain-language summary under Ecuador's Ley Orgánica de Protección de Datos Personales (LOPDP). */
export function PrivacyNotice() {
  const H = ({ children }: { children: string }) => <h2 className="mt-5 font-bold">{children}</h2>
  return <div className="max-w-prose text-sm leading-relaxed text-gray-800">
    <p>LABFIS usa tus datos solo para gestionar el uso de los laboratorios de la Facultad de Ingeniería de Sistemas, conforme a la Ley Orgánica de Protección de Datos Personales.</p>
    <H>Qué datos guardamos</H>
    <ul className="mt-1 list-disc space-y-1 pl-5"><li>Tu nombre, correo y rol.</li><li>Tus solicitudes: laboratorio, fecha, horario, asistentes, motivo y documentos de respaldo.</li><li>Un registro de los cambios hechos en el sistema, con su autor y fecha.</li></ul>
    <p className="mt-2">Si consultas laboratorios u horarios sin cuenta no te pedimos ningún dato personal. El lector de QR trabaja en tu dispositivo: las imágenes no se envían.</p>
    <H>Quién puede verlos</H>
    <p className="mt-1">Gestores y administradores de LABFIS ven las solicitudes y los documentos. Las páginas públicas muestran si un espacio está ocupado y la materia, nunca el nombre del docente ni el motivo.</p>
    <H>Dónde se guardan</H>
    <p className="mt-1">En servicios de Supabase y Cloudflare, con acceso cifrado. Usamos solo las cookies necesarias para mantener tu sesión; no hay publicidad ni seguimiento.</p>
    <H>Tus derechos</H>
    <p className="mt-1">Puedes pedir acceso, corrección, actualización o eliminación de tus datos, u oponerte a su uso, a la administración de LABFIS en la Facultad de Ingeniería de Sistemas de la EPN. También puedes acudir a la Superintendencia de Protección de Datos Personales.</p>
  </div>
}
