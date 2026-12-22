-- LABFIS · Catalogue data taken from public EPN sources (consulted 2026-12-21).
-- Subjects: official Software curriculum, pénsum 2020 (epn.edu.ec/wp-content/uploads/2024/09/malla_software.pdf).
-- Rooms 302-308: "Laboratorios de Docencia" listing at fis.epn.edu.ec; LAB-FIS is on the 3rd floor of building 20.
-- Computación (2020) and Ciencia de Datos e IA (2023): malla_computacion.pdf and malla_ciencia_datos_IA.pdf, same site.
-- Sistemas de Información (2023): the official PDF is not reachable, so only the codes confirmed on the career page
-- are loaded, without semester. Complete the rest from the Materias panel (CSV import).
insert into public.careers (code, name) values
  ('SW', 'Software'), ('CC', 'Computación'), ('CD', 'Ciencia de Datos e Inteligencia Artificial'), ('SI', 'Sistemas de Información')
on conflict (code) do nothing;

insert into public.subjects (career_id, code, semester, name)
select c.id, v.code, v.semester, v.name from public.careers c cross join (values
  ('MATD113', 1, 'Álgebra Lineal'),
  ('MATD123', 1, 'Cálculo en una Variable'),
  ('FISD134', 1, 'Mecánica Newtoniana'),
  ('ICCD144', 1, 'Programación I'),
  ('CSHD111', 1, 'Comunicación Oral y Escrita'),
  ('MATD213', 2, 'Ecuaciones Diferenciales Ordinarias'),
  ('ICCD224', 2, 'Matemáticas Computacionales y Teoría de la Computación'),
  ('ICCD233', 2, 'Fundamentos de Electrónica para Computación'),
  ('ICCD244', 2, 'Programación II'),
  ('CSHD211', 2, 'Análisis Socioeconómico y Político del Ecuador'),
  ('MATD223', 3, 'Probabilidad y Estadísticas Básicas'),
  ('ICCD323', 3, 'Sistemas Operativos'),
  ('ICCD332', 3, 'Arquitectura de Computadores'),
  ('ICCD343', 3, 'Estructura de Datos y Algoritmos I'),
  ('ICCD353', 3, 'Fundamentos de Redes y Conectividad'),
  ('ISWD414', 4, 'Ingeniería de Software y de Requerimientos'),
  ('ICCD422', 4, 'Compiladores y Lenguajes'),
  ('ISWD433', 4, 'Fundamentos de Sistemas de Información'),
  ('ICCD442', 4, 'Estructura de Datos y Algoritmos II'),
  ('ISWD453', 4, 'Fundamentos de Bases de Datos'),
  ('ADMD511', 5, 'Gestión Organizacional'),
  ('ISWD523', 5, 'Diseño de Software'),
  ('ICCD533', 5, 'Computación Gráfica'),
  ('ISWD543', 5, 'Inteligencia Artificial y Aprendizaje Automático'),
  ('ISWD553', 5, 'Bases de Datos Distribuidas'),
  ('ISWD613', 6, 'Aplicaciones Web'),
  ('ISWD622', 6, 'Metodologías Ágiles'),
  ('ISWD633', 6, 'Construcción y Evolución de Software'),
  ('ICCD643', 6, 'Tecnologías de Seguridad'),
  ('ISWD652', 6, 'Calidad de Software'),
  ('ADMD611', 6, 'Gestión de Procesos y Calidad'),
  ('ADMD711', 6, 'Ingeniería Financiera'),
  ('ISWD713', 7, 'Aplicaciones Móviles'),
  ('ISWD723', 7, 'Interacción Humano Computador'),
  ('ISWD732', 7, 'Usabilidad y Accesibilidad'),
  ('ISWD743', 7, 'Business Intelligence'),
  ('ISWD752', 7, 'Verificación y Validación de Software'),
  ('ISWD762', 7, 'Automatización de Procesos'),
  ('ISWD813', 8, 'Aplicaciones Web Avanzadas'),
  ('ISWD823', 8, 'Desarrollo de Juegos Interactivos'),
  ('ISWD833', 8, 'Auditoría Informática'),
  ('ICCD842', 8, 'Profesionalismo en Informática'),
  ('ISWD853', 8, 'Desarrollo de Software Seguro'),
  ('ISWD913', 9, 'Sistemas Embebidos'),
  ('ISWD922', 9, 'Gestión de Proyectos de Software')
) as v(code, semester, name) where c.code = 'SW'
on conflict (career_id, code) do nothing;

insert into public.subjects (career_id, code, semester, name)
select c.id, v.code, v.semester, v.name from public.careers c cross join (values
  ('MATD113', 1, 'Álgebra Lineal'),
  ('MATD123', 1, 'Cálculo en una Variable'),
  ('FISD134', 1, 'Mecánica Newtoniana'),
  ('ICCD144', 1, 'Programación I'),
  ('CSHD111', 1, 'Comunicación Oral y Escrita'),
  ('MATD213', 2, 'Ecuaciones Diferenciales Ordinarias'),
  ('ICCD224', 2, 'Matemáticas Computacionales y Teoría de la Computación'),
  ('ICCD233', 2, 'Fundamentos de Electrónica para Computación'),
  ('ICCD244', 2, 'Programación II'),
  ('CSHD211', 2, 'Análisis Socioeconómico y Político del Ecuador'),
  ('MATD223', 3, 'Probabilidad y Estadísticas Básicas'),
  ('ICCD323', 3, 'Sistemas Operativos'),
  ('ICCD332', 3, 'Arquitectura de Computadores'),
  ('ICCD343', 3, 'Estructura de Datos y Algoritmos I'),
  ('ICCD353', 3, 'Fundamentos de Redes y Conectividad'),
  ('CSHD300', 3, 'Asignatura de Artes y Humanidades'),
  ('ICCD412', 4, 'Métodos Numéricos'),
  ('ICCD422', 4, 'Compiladores y Lenguajes'),
  ('ICCD432', 4, 'Multiprocesamiento y Arquitecturas Alternativas'),
  ('ICCD442', 4, 'Estructura de Datos y Algoritmos II'),
  ('ICCD453', 4, 'Fundamentos de Bases de Datos'),
  ('ICCD463', 4, 'Redes de Computadores I'),
  ('CSHD400', 4, 'Asignatura de Economía y Sociedad'),
  ('ICCD512', 5, 'Ingeniería de Software I'),
  ('ICCD523', 5, 'Inteligencia Artificial'),
  ('ICCD533', 5, 'Computación Gráfica'),
  ('ADMD511', 5, 'Gestión Organizacional'),
  ('ISWD553', 5, 'Bases de Datos Distribuidas'),
  ('ICCD563', 5, 'Redes de Computadores II'),
  ('ISWD613', 6, 'Aplicaciones Web'),
  ('ICCD623', 6, 'Data Mining y Machine Learning'),
  ('ICCD632', 6, 'Ingeniería de Software II'),
  ('ICCD643', 6, 'Tecnologías de Seguridad'),
  ('ICCD654', 6, 'Computación Distribuida'),
  ('ISWD713', 7, 'Aplicaciones Móviles'),
  ('ISWD723', 7, 'Interacción Humano Computador'),
  ('ICCD733', 7, 'Seguridad Informática'),
  ('ISWD743', 7, 'Business Intelligence'),
  ('ICCD753', 7, 'Recuperación de Información'),
  ('ICCD814', 8, 'Modelos y Simulación'),
  ('ICCD823', 8, 'Cloud Computing'),
  ('ICCD833', 8, 'Auditoría Informática'),
  ('ICCD842', 8, 'Profesionalismo en Informática'),
  ('ADMD711', 8, 'Ingeniería Financiera'),
  ('ADMD611', 8, 'Gestión de Procesos y Calidad'),
  ('ICCD943', 9, 'Gestión de Tecnologías de la Información y Comunicación')
) as v(code, semester, name) where c.code = 'CC'
on conflict (career_id, code) do nothing;

insert into public.subjects (career_id, code, semester, name)
select c.id, v.code, v.semester, v.name from public.careers c cross join (values
  ('MATD113', 1, 'Álgebra Lineal'),
  ('MATD123', 1, 'Cálculo en una Variable'),
  ('FISD134', 1, 'Mecánica Newtoniana'),
  ('ICCD144', 1, 'Programación I'),
  ('CSHD111', 1, 'Comunicación Oral y Escrita'),
  ('MATD213', 2, 'Ecuaciones Diferenciales Ordinarias'),
  ('ISID223', 2, 'Introducción a los Sistemas de Información'),
  ('ISID232', 2, 'Fundamentos de Ciencias de la Computación'),
  ('ICCD244', 2, 'Programación II'),
  ('ICCD332', 2, 'Arquitectura de Computadores'),
  ('CSHD211', 2, 'Análisis Socioeconómico y Político del Ecuador'),
  ('MATD223', 3, 'Probabilidad y Estadística Básicas'),
  ('ICCD323', 3, 'Sistemas Operativos'),
  ('ISWD453', 3, 'Fundamentos de Bases de Datos'),
  ('ICCD343', 3, 'Estructura de Datos y Algoritmos I'),
  ('ICCD353', 3, 'Fundamentos de Redes y Conectividad'),
  ('IDSD413', 4, 'Fundamentos de Big Data'),
  ('IDSD422', 4, 'Estadística y Programación para Ciencias de Datos I'),
  ('ICCD422', 4, 'Compiladores y Lenguajes'),
  ('ICCD442', 4, 'Estructura de Datos y Algoritmos II'),
  ('ISWD553', 4, 'Bases de Datos Distribuidas'),
  ('CSHD300', 4, 'Asignatura de Artes y Humanidades'),
  ('IDSD513', 5, 'Infraestructura para Big Data'),
  ('IDSD522', 5, 'Estadística y Programación para Ciencias de Datos II'),
  ('IDSD533', 5, 'Computación Numérica'),
  ('ICCD523', 5, 'Inteligencia Artificial'),
  ('ISID512', 5, 'Desarrollo y Mantenimiento de Software'),
  ('CSHD400', 5, 'Asignatura de Economía y Sociedad'),
  ('ADMD511', 5, 'Gestión Organizacional'),
  ('IDSD613', 6, 'Almacenamiento de Datos Masivos'),
  ('IDSD623', 6, 'Computación Paralela para Big Data'),
  ('IDSD633', 6, 'Aprendizaje Automático I'),
  ('ISWD613', 6, 'Aplicaciones Web'),
  ('ICCD643', 6, 'Tecnologías de Seguridad'),
  ('IDSD713', 7, 'Procesamiento de Datos Masivos'),
  ('IDSD723', 7, 'Aprendizaje Automático II'),
  ('IDSD733', 7, 'Minería de Datos I'),
  ('IDSD742', 7, 'Seguridad y Privacidad de Datos'),
  ('ISID642', 7, 'User Experience'),
  ('ADMD611', 7, 'Gestión de Procesos y Calidad'),
  ('ADMD711', 7, 'Ingeniería Financiera'),
  ('IDSD813', 8, 'Visualización de Datos'),
  ('IDSD823', 8, 'Servicios en la Nube para Big Data'),
  ('IDSD833', 8, 'Minería de Datos II'),
  ('IDSD843', 8, 'Analítica Avanzada'),
  ('ICCD842', 8, 'Profesionalismo en Informática'),
  ('IDSD933', 9, 'Aplicaciones Emergentes de Ciencia de Datos'),
  ('IDSD942', 9, 'Administración de Proyectos de Ciencia de Datos')
) as v(code, semester, name) where c.code = 'CD'
on conflict (career_id, code) do nothing;

insert into public.subjects (career_id, code, semester, name)
select c.id, v.code, v.semester, v.name from public.careers c cross join (values
  ('ISID223', null::smallint, 'Introducción a los Sistemas de Información'),
  ('ISID232', null::smallint, 'Fundamentos de Ciencias de la Computación'),
  ('ISID413', null::smallint, 'Administración de la Información y Datos'),
  ('ISID423', null::smallint, 'Análisis y Diseño de Sistemas de Información'),
  ('ISID432', null::smallint, 'Desarrollo y Mantenimiento de Software'),
  ('ICCD442', null::smallint, 'Estructura de Datos y Algoritmos II'),
  ('ISID533', null::smallint, 'Arquitectura Empresarial'),
  ('ISID553', null::smallint, 'Infraestructura de Tecnologías de Información'),
  ('ISID623', null::smallint, 'Automatización de Procesos de Negocio'),
  ('ISID653', null::smallint, 'Fundamentos de Ciencia de Datos'),
  ('ISID723', null::smallint, 'Analítica Predictiva'),
  ('ISWD723', null::smallint, 'Interacción Humano Computador'),
  ('ISID743', null::smallint, 'Gobernanza y Calidad de Datos'),
  ('ISID752', null::smallint, 'Liderazgo y Comunicación')
) as v(code, semester, name) where c.code = 'SI'
on conflict (career_id, code) do nothing;

-- Existing rows keep their id, code, capacity and reservations; only the public label/location is corrected.
update public.labs l set name = v.name, building = 'Edificio 20 (FIS)', floor = 'Piso 3', room = v.room
from (values ('Laboratorio Beta', 'Laboratorio Beta', 'Sala 302'), ('Laboratorio Epsilon', 'Laboratorio Épsilon', 'Sala 305'),
             ('Laboratorio Kappa', 'Laboratorio Kappa', 'Sala 306'), ('Laboaratorio Sigma', 'Laboratorio Sigma', 'Sala 307')) as v(old_name, name, room)
where l.name = v.old_name;

-- Alpha is not managed by LABFIS bookings: staff can still assign it.
update public.labs set is_visible = false where name = 'Laboratorio Alpha';

-- Known labs whose capacity is not published: hidden until a manager confirms the data.
insert into public.labs (code, name, building, floor, room, capacity, is_visible, notes)
select v.code, v.name, v.building, v.floor, v.room, v.capacity, false, v.notes
from (values
  ('LAB-09', 'Laboratorio Gamma', 'Edificio 20 (FIS)', 'Piso 3', 'Sala 303', 1, 'Por completar: confirmar capacidad y equipos antes de hacerlo visible.'),
  ('LAB-10', 'Laboratorio Delta', 'Edificio 20 (FIS)', 'Piso 3', 'Sala 304', 30, 'Capacidad de una nota antigua de la EPN (30 puestos, 23 iMac). Confirmar antes de hacerlo visible.'),
  ('LAB-11', 'Laboratorio Lambda', 'Edificio 20 (FIS)', 'Piso 3', 'Sala 308', 1, 'Por completar: confirmar capacidad y equipos antes de hacerlo visible.'),
  ('LAB-12', 'Laboratorio Rho', 'Por confirmar', 'Por confirmar', 'Por confirmar', 1, 'Por completar: mencionado por LAB-FIS, sin datos públicos.'),
  ('LAB-13', 'Laboratorio Chi', 'Por confirmar', 'Por confirmar', 'Por confirmar', 1, 'Por completar: mencionado por LAB-FIS, sin datos públicos.'),
  ('LAB-14', 'Laboratorio Pi', 'Por confirmar', 'Por confirmar', 'Por confirmar', 1, 'Por completar: mencionado por LAB-FIS, sin datos públicos.'),
  ('LAB-15', 'Laboratorio Omega', 'Por confirmar', 'Por confirmar', 'Por confirmar', 1, 'Por completar: mencionado por LAB-FIS, sin datos públicos.')
) as v(code, name, building, floor, room, capacity, notes)
where not exists (select 1 from public.labs l where l.code = v.code or l.name = v.name);
