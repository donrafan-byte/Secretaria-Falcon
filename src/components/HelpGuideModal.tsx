import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BellRing,
  Building2,
  Car,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Compass,
  Download,
  FileSpreadsheet,
  Flame,
  HelpCircle,
  Loader2,
  Lock,
  Map as MapIcon,
  Megaphone,
  Palette,
  Radio,
  Search,
  Shield,
  Smartphone,
  Star,
  Sun,
  UserCheck,
  X,
} from 'lucide-react';

export type HelpNavTab =
  | 'mapa'
  | 'monitor'
  | 'comando'
  | 'estadisticas'
  | 'unidades'
  | 'comisiones'
  | 'verificacion'
  | 'criminalidad'
  | 'inteligencia';

interface HelpSection {
  id: string;
  title: string;
  shortTitle: string;
  summary: string;
  icon: React.ComponentType<{ className?: string }>;
  accentClass: string;
  badgeText?: string;
  navTab?: HelpNavTab;
  navLabel?: string;
  adminNote?: string;
  steps: string[];
  tip?: string;
  keywords: string[];
}

interface HelpGuideModalProps {
  isCommandAdmin: boolean;
  isRestrictedOperator?: boolean;
  generatedBy?: string;
  userRoleLabel?: string;
  onClose: () => void;
  onNavigateTab: (tab: HelpNavTab) => void;
}

const FRIENDLY_COLOR_LEGEND = [
  { name: 'SSC Falcón (Secretaría de Seguridad Ciudadana)', colorLabel: 'Azul Institucional', swatch: '#0284C7', border: '#7DD3FC' },
  { name: 'Polifalcón — Policía del Estado Falcón', colorLabel: 'Azul claro', swatch: '#38BDF8', border: '#E0F2FE' },
  { name: 'VEN-911 Falcón (Emergencias)', colorLabel: 'Rojo Carmesí', swatch: '#E11D48', border: '#FDA4AF' },
  { name: 'PNB (Policía Nacional Bolivariana)', colorLabel: 'Azul oscuro', swatch: '#0F295C', border: '#60A5FA' },
  { name: 'Policía Municipal (Polimiranda / Policarirubana / Policolina)', colorLabel: 'Amarillo', swatch: '#FACC15', border: '#FEF08A' },
  { name: 'GNB (Guardia Nacional Bolivariana — CZGNB-13)', colorLabel: 'Vinotinto', swatch: '#7A142B', border: '#FB7185' },
  { name: 'CONAS', colorLabel: 'Negro', swatch: '#05070A', border: '#CBD5E1' },
  { name: 'CICPC', colorLabel: 'Verde', swatch: '#15803D', border: '#86EFAC' },
  { name: 'SEBIN / DGCIM', colorLabel: 'Índigo / Pizarra', swatch: '#312E81', border: '#A5B4FC' },
  { name: 'Guardacostas (Litoral Falconiano)', colorLabel: 'Turquesa', swatch: '#0F766E', border: '#5EEAD4' },
  { name: 'ZODI-12 Falcón / Ejército Bolivariano', colorLabel: 'Dorado / Verde oliva', swatch: '#92400E', border: '#FCD34D' },
  { name: 'MILICIA — ADI (Defensa Integral)', colorLabel: 'Beige', swatch: '#E6D5B8', border: '#8C6D46' },
  { name: 'Protección Civil / Bomberos', colorLabel: 'Naranja / Rojo', swatch: '#EA580C', border: '#FDBA74' },
  { name: 'Hospitales / CDI y Centros de Salud', colorLabel: 'Rosa / Esmeralda', swatch: '#E11D48', border: '#FDA4AF' },
  { name: 'Gobernación / Alcaldías', colorLabel: 'Púrpura / Violeta', swatch: '#6B21A8', border: '#D8B4FE' },
];

const MAP_SYMBOL_LEGEND: Array<{
  label: string;
  dot: string;
  detail: string;
  insignia?: 'sun' | 'two-stars' | 'one-star-yellow';
}> = [
  {
    label: 'Sede SSC Falcón — Ente Rector (Símbolo de Sol)',
    dot: '#0284C7',
    insignia: 'sun',
    detail: 'Secretaría de Seguridad Ciudadana del Estado Falcón (Santa Ana de Coro, Mcpio. Miranda), identificada con un sol dorado.',
  },
  {
    label: 'Ejes Policiales Polifalcón / CCPs (2 Estrellas)',
    dot: '#065F46',
    insignia: 'two-stars',
    detail: 'Eje Central, Eje Península, Eje Oriental, Eje Occidental y Eje La Sierra diferenciados en mapa y panel por doble estrella.',
  },
  {
    label: 'Dirección de Patrullaje Vial Falcón (Amarillo · 1 Estrella)',
    dot: '#FACC15',
    insignia: 'one-star-yellow',
    detail: 'Etiqueta amarilla de alta visibilidad con una estrella para patrullaje y control en Troncal 003 (Falcón–Zulia y Morón–Coro), Troncal 004 e Istmo.',
  },
  { label: 'Estaciones Policiales y Módulos / PACs', dot: '#DC2626', detail: 'Estaciones y Puntos de Atención al Ciudadano de Polifalcón distribuidos en los 25 municipios.' },
  { label: 'Comisión Terrestre activa', dot: '#10B981', detail: 'Unidad policial en patrullaje o punto de control por tierra.' },
  { label: 'Comisión Marítima / Costera activa', dot: '#06B6D4', detail: 'Patrulla o lancha desplegada en el litoral Caribe, Península de Paraguaná o Parque Nacional Morrocoy.' },
  { label: 'Alerta SOS (Apoyo Requerido)', dot: '#EF4444', detail: 'Emergencia crítica pulsante con cálculo de unidades y OSC más cercanos.' },
  { label: 'Desvío de Patrullaje', dot: '#F59E0B', detail: 'Comisión fuera del radio asignado (por defecto 5 km del sector o cuadrante).' },
  { label: 'Manifestación / Cierre de Vía (Reporte Telegram)', dot: '#D946EF', detail: 'Protesta o cierre de vía con botón directo para formato oficial *EN PROCESO* / *FINALIZO*.' },
  { label: 'Seguridad Vial / Accidente', dot: '#FB923C', detail: 'Colisión, volcamiento, arrollamiento, derrumbe o control vial.' },
  { label: 'Homicidio / Delito Grave / Banda', dot: '#B91C1C', detail: 'Novedad violenta o polígono/radio de grupo delictivo (GEDO).' },
  { label: 'Límites Reales de Estado y 25 Municipios', dot: '#F8FAFC', detail: 'Contorno oficial exacto del Estado Falcón (doble trazo de alto contraste) y sus 25 municipios.' },
  { label: 'Cuadrante de Paz y Puntos Patrullados', dot: '#34D399', detail: 'Cobertura de patrullaje con fotografía y coordenadas GPS selladas.' },
];

const HELP_SECTIONS: HelpSection[] = [
  {
    id: 'doctrina_roles',
    title: 'Reglas Doctrinales: Mando Superior (Sala Situacional) vs Ejecución (Operadores)',
    shortTitle: 'Mando vs Operadores',
    summary:
      'Diferenciación estricta de responsabilidades operativas: los Supervisores y el Administrador en la Sala Situacional operan desde sede fija sin requerir GPS y registran incidencias directas sin GPS con un clic en el mapa; los Operadores de campo manejan GPS automático y despliegue de comisiones.',
    icon: Shield,
    accentClass: 'text-indigo-400 bg-indigo-950/60 border-indigo-500/40',
    steps: [
      'Modo Sala Situacional / Administrador: Opera desde sede fija (Coro o sedes de mando). No solicita GPS del dispositivo y no despliega comisiones (esta atribución recae exclusivamente en los operadores de cada OSC).',
      'Ingreso Directo en Sala: Permite registrar incidencias recibidas por teléfono o radio en la sala mediante un modal limpio, fijando la ubicación haciendo clic sobre el mapa o seleccionando Municipio y Cuadrante de Paz.',
      'Modo Operador en Campo: Consola ultrarrápida móvil con GPS automático activo y despacho de comisiones desde el lugar de los hechos.',
      'Limpieza absoluta de accesos no operativos: Se eliminaron por completo los botones de "Llamar al 911" y "SIIPOL" en toda la interfaz.',
    ],
    tip: 'El Administrador y Supervisores gestionan la Sala Situacional, el Visto Bueno, la auditoría de datos y el parte SITREP 24h.',
    keywords: ['doctrina', 'sala situacional', 'mando', 'supervisor', 'operador', 'gps', 'sede fija', 'ingreso directo', '911', 'siipol'],
  },
  {
    id: 'acceso_institucional',
    title: 'Acceso Institucional, Registro con CAPTCHA y Autorización',
    shortTitle: 'Acceso y Seguridad',
    summary:
      'Ingreso seguro con correo institucional como usuario, contraseña independiente, reto anti-automatización CAPTCHA, selección de Organismo OSC y alerta automática de autorización al Mando.',
    icon: UserCheck,
    accentClass: 'text-cyan-400 bg-cyan-950/60 border-cyan-500/40',
    steps: [
      'En el inicio de sesión o registro, introduce tu correo electrónico institucional como usuario y crea tu contraseña independiente.',
      'Selecciona el Organismo de Seguridad Ciudadana (OSC) al que perteneces y completa la verificación CAPTCHA en pantalla.',
      'Al solicitar acceso por primera vez, se emite automáticamente una alerta hacia el Administrador o Supervisor (botón Usuarios y campana de alertas) para validar tu identidad y habilitar tu nivel de acceso.',
      'Los 4 niveles de usuario son: Administrador Principal, Supervisor (Sala Situacional), Operador OSC (Campo) y Solo Consulta.',
    ],
    tip: 'El Manual PDF descargable incluye la matriz completa de permisos para exponer los 4 niveles de usuario en reuniones de capacitación.',
    keywords: ['acceso', 'login', 'correo', 'clave', 'contraseña', 'captcha', 'autorizacion', 'usuarios', 'roles', 'niveles'],
  },
  {
    id: 'cadena_mando_excel',
    title: 'Cadena de Mando, Cuadrantes de Paz e Importación desde Excel',
    shortTitle: 'Cadena de Mando y Excel',
    summary:
      'Control nominal de comandantes/jefes de cada sede, CCP, Destacamento, ADI y PAC, conteo de detenidos en resguardo, capa de Cuadrantes de Paz con teléfono oficial y carga masiva en Excel.',
    icon: FileSpreadsheet,
    accentClass: 'text-emerald-400 bg-emerald-950/60 border-emerald-500/40',
    navTab: 'mapa',
    navLabel: 'Abrir Mapa y Directorio',
    steps: [
      'Haz clic en cualquier sede o comando en el mapa para abrir la ficha táctica en el panel derecho con el Comandante (grado y nombre), enlace directo, pie de fuerza, parque automotor y detenidos en resguardo.',
      'Usa la pestaña "Cadena de Mando" en la barra izquierda para filtrar por organismo o municipio y editar en segundos cuando ocurra un relevo de comandante.',
      'Activa el interruptor "Cuadrantes de Paz" en la barra izquierda y busca por sector o número (ej. P-01, P-04, C-01) en el buscador del mapa para identificar unidad, comandante y teléfono oficial del cuadrante.',
      'Importa o exporta el inventario oficial en Excel respetando las 15 columnas estándar (organismo, codigoUnidad, nombreUnidad, ejeTerritorial, municipio, parroquia, lat, lng, comandanteNombre, pieFuerza, patrullas, motos, ambulancias, telefono, estatus).',
    ],
    tip: 'Al importar un archivo Excel, la plataforma actualiza automáticamente las unidades existentes usando codigoUnidad sin generar duplicados.',
    keywords: ['cadena de mando', 'comandante', 'jefe', 'directorio', 'relevo', 'detenidos', 'cuadrantes de paz', 'excel', 'importar', 'plantilla', 'ccp', 'adi'],
  },
  {
    id: 'control_guardia',
    title: 'Control de Guardia en Sala Situacional (Relevo y Cierre de Turno)',
    shortTitle: 'Control de Guardia',
    summary:
      'Entrega y recepción formal de turno en Sala Situacional (08:00 - 08:00) con indicador permanente en barra superior y consolidado automático de novedades del turno saliente.',
    icon: Clock,
    accentClass: 'text-amber-400 bg-amber-950/60 border-amber-500/40',
    navTab: 'mapa',
    navLabel: 'Ir a Sala Situacional',
    steps: [
      'Consulta en la barra superior el indicador discreto de Guardia vigente (horario 08:00 - 08:00 y Oficial de Guardia en turno).',
      'Al finalizar el turno, pulsa "Relevo de Guardia / Cierre de Turno" en el panel derecho del Supervisor (o haz clic sobre el indicador de guardia en la barra superior).',
      'Revisa el resumen automático consolidado (novedades, comisiones activas, pie de fuerza, flota y detenidos en resguardo), registra el nombre del oficial entrante y consigna las novedades pendientes.',
      'Confirma el relevo para asentar el acta en el Libro Digital de Guardia y actualizar de inmediato al Oficial en Turno.',
    ],
    keywords: ['guardia', 'relevo', 'turno', 'cierre', 'entrega', 'recepcion', 'oficial', '08:00', 'libro'],
  },
  {
    id: 'hidrometeo',
    title: 'Monitor HidroMeteo & OSINT en Vivo',
    shortTitle: 'HidroMeteo & OSINT',
    summary:
      'Centro unificado en tiempo real con telemetría Open-Meteo (clima, oleaje, sismos, CRP), monitoreo vivo de prensa/redes del Estado Falcón y gestión de Alertas OSINT registradas.',
    icon: Sun,
    accentClass: 'text-amber-400 bg-amber-950/60 border-amber-500/40',
    navTab: 'monitor',
    navLabel: 'Ir a HidroMeteo & OSINT',
    steps: [
      'Abre la pestaña "Monitor HidroMeteo & OSINT" para supervisar en vivo el clima, oleaje, sismos y noticias regionales por eje territorial del Estado Falcón.',
      'Alterna a la subpestaña "Alertas OSINT Registradas" para registrar, verificar o escalar alertas ciudadanas o de prensa a novedades operativas.',
      'Consulta la síntesis situacional automática y coordina despliegues preventivos con Protección Civil, Bomberos u otros OSC.',
    ],
    keywords: ['hidrometeo', 'osint', 'clima', 'lluvias', 'vientos', 'temperatura', 'open-meteo', 'proteccion civil', 'bomberos', 'riesgo', 'prensa', 'redes'],
  },
  {
    id: 'offline_queue',
    title: 'Modo Sin Conexión y Cola de Sincronización Automática (Rural Falcón)',
    shortTitle: 'Sincronización Offline',
    summary:
      'Persistencia local e IndexedDB para garantizar operaciones continuas en zonas rurales o costeras de la Sierra, Occidente o Paraguaná sin señal.',
    icon: Smartphone,
    accentClass: 'text-emerald-400 bg-emerald-950/60 border-emerald-500/40',
    steps: [
      'Almacenamiento local automático: la plataforma guarda los reportes en la cola offline ("cola_reportes_offline") si la conexión se interrumpe.',
      'Sincronización automática: tan pronto como el dispositivo recupera señal (evento online), los reportes pendientes se envían a la Sala Situacional notificando al operador.',
    ],
    keywords: ['offline', 'sin conexion', 'cola', 'sincronizacion', 'rural', 'sierra', 'paraguana', 'indexeddb'],
  },
  {
    id: 'unidades',
    title: 'Órganos de Seguridad Ciudadana (OSC) — Articulación Cívico-Militar-Policial',
    shortTitle: 'Fuerza OSC & GEDO',
    summary:
      'Centro integral coordinado por la Secretaría de Seguridad Ciudadana del Estado Falcón en perfecta unión cívico-militar-policial con ZODI-12 Falcón, GNB CZ-13, CONAS, Polifalcón (brazo policial principal), PNB, Policías Municipales, CICPC, GOES, SIPEF, Bomberos y Protección Civil.',
    icon: Building2,
    accentClass: 'text-sky-400 bg-sky-950/60 border-sky-500/40',
    navTab: 'unidades',
    navLabel: 'Ir a Fuerza OSC & GEDO',
    steps: [
      'Abre la pestaña "Fuerza OSC & GEDO" para explorar en una sola vista el Despliegue Policial OSC, Amenazas GEDO georreferenciadas, Sedes de Salud y Auxilio Cívico, y el Apresto Operacional de la Flota vehicular.',
      'Filtra individualmente por ZODI, GNB, CONAS, Polifalcón, PNB, Polimiranda, Policarirubana, CICPC, GOES, SIPEF, Bomberos, Protección Civil o agrega nuevos organismos en "Otros OSC".',
      'Desde cualquier unidad o puesto OSC puedes consultar contacto, ubicar su posición diferenciada por color institucional en el mapa, cambiar su estado operativo o pulsar "Desplegar Aquí" para abrir una comisión ya precargada.',
      'Registra y supervisa zonas de amenaza GEDO con radio de influencia delictiva, líderes identificados y estado de neutralización.',
    ],
    tip: 'Cada organismo tiene su color e insignia distintiva en tarjetas y marcadores del mapa (verde oliva para ZODI/GNB, negro/dorado para CONAS, azul estadal para Polifalcón, azul oscuro para PNB, gris oscuro para CICPC, rojo/naranja para Bomberos y PC).',
    keywords: ['ssc', 'secretaria', 'falcon', 'osc', 'zodi', 'gedo', 'gnb', 'conas', 'polifalcon', 'pnb', 'polimiranda', 'policarirubana', 'cicpc', 'goes', 'sipef', 'bomberos', 'proteccion civil', 'eje', 'ccp', 'unidades', 'crear', 'reubicar', 'eliminar'],
  },
  {
    id: 'mapa',
    title: 'Mapa Operativo, Límites Oficiales y Capas Tácticas',
    shortTitle: 'Mapa y Capas',
    summary:
      'Visualiza en tiempo real los límites oficiales exactos del Estado Falcón y sus 25 municipios, unidades de los Órganos de Seguridad Ciudadana (OSC), comisiones desplegadas, novedades, Cuadrantes de Paz y sedes institucionales.',
    icon: MapIcon,
    accentClass: 'text-emerald-400 bg-emerald-500/15 border-emerald-500/30',
    navTab: 'mapa',
    navLabel: 'Ir al Mapa Operativo',
    steps: [
      'Usa el buscador del mapa para localizar municipios, parroquias, carreteras o sectores de Falcón y trazar rutas terrestres o referencias marítimas/costeras.',
      'Activa o desactiva la capa "Límites Edo/Mun" para mostrar el contorno real de alto contraste del Estado Falcón y la división exacta de sus 25 municipios con etiquetas centradas en cada capital; toca cualquier municipio para ver su Eje Territorial y conteo operativo.',
      'Usa la barra de Capas para alternar: Límites Edo/Mun, Comisiones, Unidades OSC, Cuadrantes de Paz, Geocerca, GPS Vivo, Patrullaje, Novedades, Mapa de Calor, Bandas y Sedes OSC/FANB.',
      'Cambia el modo de interacción entre Inspeccionar, Registrar Novedad, Marcar Punto Patrullado o Reubicar una comisión haciendo clic directo sobre el terreno.',
      'Usa el botón "Leyenda" en la barra superior del mapa para consultar la simbología rápida, y en escritorio oculta cualquiera de las columnas laterales o pulsa "Ampliar" para trabajar a pantalla completa.',
      'En teléfonos móviles, alterna fácilmente entre las pestañas Mapa, Lista y Detalle en la parte superior.',
    ],
    tip: 'Toca cualquier municipio o marcador en el mapa para abrir su ficha completa; en las novedades de orden público podrás lanzar el reporte oficial a Telegram directo desde el popup.',
    keywords: ['mapa', 'capas', 'limites', 'municipios', 'estado', 'contorno', 'oficial', 'colores', 'leyenda', 'ampliar', 'ocultar', 'columnas', 'paneles', 'rutas', 'satelite', 'buscar', 'falcon', 'coro', 'punto fijo', 'coordenadas', 'ubicacion'],
  },
  {
    id: 'comando',
    title: 'Sala Situacional SSC, Parte Diario 24h, Relevo de Guardia y Auditoría de Datos',
    shortTitle: 'Sala Situacional',
    summary:
      'Tablero ejecutivo para la Secretaría de Seguridad Ciudadana, Parte Consolidado 24h, Actas PDF con membrete oficial, Libro Digital de Entrega de Guardia y Auditoría de Integridad de Datos.',
    icon: BarChart3,
    accentClass: 'text-rose-300 bg-rose-950/60 border-rose-500/40',
    navTab: 'comando',
    navLabel: 'Ir a Sala Situacional',
    steps: [
      'Abre la pestaña "Sala SSC" para ver KPIs consolidados de las Regiones Policiales de Polifalcón y Patrullaje Vial, porcentaje de Visto Bueno, gráficos de despliegue y tendencia de novedades de 14 días.',
      'Pulsa "Modo Presentación" para proyectar la Sala Situacional en pantalla completa en televisores o proyectores durante reuniones del Estado Mayor / Secretaría (pulsa ESC para salir).',
      'Usa "Parte 24h" (en la barra superior o en Sala SSC) para generar el Parte Diario Consolidado (24h, Hoy o 7 días) en formato Imprimir / PDF Oficial con membrete y bloques de firma, imagen PNG, texto .TXT, WhatsApp o Telegram.',
      'En el Libro Digital de Entrega y Recepción de Guardia registra el relevo de turno (Saliente → Entrante): congela automáticamente comisiones activas, efectivos y armamento en calle, permite la firma digital de recepción del oficial entrante y genera su Acta PDF oficial.',
    ],
    adminNote:
      'El Administrador cuenta en la Sala Situacional con "Auditoría de Datos" (detecta comisiones huérfanas, ubicaciones GPS en vivo sin comisión activa y referencias rotas, permitiendo depurar registros huérfanos en 1 clic y exportar el informe en TXT/JSON) y con "Respaldo JSON" completo.',
    keywords: ['comando', 'sala situacional', 'ssc', 'presentacion', 'parte 24h', 'parte diario', 'pdf', 'imprimir', 'acta', 'entrega de guardia', 'relevo', 'turno', 'respaldo', 'backup', 'auditoria de datos', 'huerfanas', 'gps huerfano', 'integridad'],
  },
  {
    id: 'ovs',
    title: 'Estadísticas Semanales OVS (Carga PDF Oficial y Separación Anual)',
    shortTitle: 'Estadísticas OVS',
    summary:
      'Importa directamente los boletines semanales en PDF del Observatorio Venezolano de Seguridad Ciudadana (OVS) para el Estado Falcón con lectura 100% local, separación estricta por año estadístico y mapa coroplético municipal.',
    icon: BarChart3,
    accentClass: 'text-emerald-300 bg-emerald-950/60 border-emerald-500/40',
    navTab: 'estadisticas',
    navLabel: 'Ver Estadísticas OVS en BI',
    steps: [
      'Consulta el panel del Observatorio Venezolano de Seguridad (OVS) directamente en la subpestaña "Estadísticas OVS" integrada dentro del módulo "Estadísticas BI" (o accede mediante el atajo desde "Comando C2").',
      'Usa el selector de Año Estadístico (ej. 2026, 2027) y el selector de Semana para revisar el ranking nacional, comparativo trienal de los 11 delitos, variación semanal (interanual y semana anterior), matriz de los 25 municipios de Falcón y cuadrantes prioritarios.',
      'Al iniciar un año nuevo y cargar la semana 1 (ej. SEM_01_2027), el sistema abre automáticamente un ciclo anual independiente sin mezclar acumulados, gráficos ni cuadrantes con el año anterior, el cual queda resguardado como histórico.',
      'Pulsa "Mapa OVS" (o activa la capa "OVS Municipal" en el Mapa Operativo) para colorear los 25 municipios según la incidencia oficial del delito elegido y ver su desglose al tocar cada municipio.',
    ],
    adminNote:
      'Administradores y Supervisores disponen del botón "Cargar PDF OVS" para importar cada semana el archivo oficial del OVS en segundos (procesamiento local sin consumo de IA ni subida externa) con vista previa de verificación antes de guardar.',
    keywords: ['ovs', 'observatorio', 'estadisticas', 'semanal', 'pdf', 'cargar pdf', 'boletin', 'anio', 'separacion anual', 'semana 1', 'cuadrantes prioritarios', 'coropletico', 'municipal', 'falcon'],
  },
  {
    id: 'comisiones',
    title: 'Comisiones de Polifalcón, Rastro GPS, Parque, Finalización y Visto Bueno',
    shortTitle: 'Comisiones y GPS',
    summary:
      'Despliega comisiones terrestres y marítimas/costeras con control anti-duplicidad de armamento/vehículos, rastro histórico GPS, retorno de parque y firma de Visto Bueno de la Secretaría.',
    icon: Radio,
    accentClass: 'text-cyan-400 bg-cyan-500/15 border-cyan-500/30',
    navTab: 'comisiones',
    navLabel: 'Ir a Comisiones',
    steps: [
      'Pulsa "Nueva Comisión" para registrar modalidad Terrestre o Marítima / Costera, jefe de comisión, efectivos, patrulla/unidad y seriales de armamento. El sistema verifica en tiempo real que la placa o seriales de armas no estén asignados simultáneamente a otra comisión activa.',
      'Activa "GPS en Vivo" o reubica la comisión en el mapa: el sistema guarda el rastro histórico GPS (trazado punteado cian en el mapa) y calcula la distancia patrullada en kilómetros.',
      'Las comisiones activas con más de 2 horas sin reporte o más de 6 horas abiertas muestran una alerta visual automática de inactividad y desvío por geocerca.',
      'Al culminar la misión, el Jefe de Comisión (o Supervisor/Admin) pulsa "Finalizar" para registrar el resultado, detenidos, incautaciones y confirmar el retorno conforme de armamento, munición y vehículo. Luego un Supervisor/Administrador puede otorgar "Visto Bueno (Recibido Conforme)" en el Registro Histórico e imprimir el Acta Oficial PDF.',
    ],
    tip: 'Desde el menú Compartir de cualquier comisión puedes enviar el reporte resumido a WhatsApp o Telegram, descargar tarjeta PNG/.TXT o imprimir el Acta Oficial PDF con membrete de la SSC Falcón.',
    keywords: ['comision', 'comisiones', 'polifalcon', 'terrestre', 'maritima', 'costera', 'lancha', 'gps', 'rastro', 'vivo', 'desvio', 'radio', 'armamento', 'duplicidad', 'parque', 'finalizar', 'historico', 'visto bueno', 'inactividad', 'pdf'],
  },
  {
    id: 'cuadrantes',
    title: 'Cuadrantes de Paz (Falcón) y Puntos Patrullados',
    shortTitle: 'Cuadrantes de Paz',
    summary:
      'Controla el patrullaje sobre los Cuadrantes de Paz del Estado Falcón en sus 25 municipios y registra puntos verificados con fotografía GPS.',
    icon: Compass,
    accentClass: 'text-teal-400 bg-teal-500/15 border-teal-500/30',
    navTab: 'mapa',
    navLabel: 'Ver Cuadrantes en Mapa',
    steps: [
      'Activa la capa "Cuadrantes de Paz" para ver en el mapa los cuadrantes rurales, urbanos, viales y marítimos/costeros junto con el contador de cobertura (cubiertos vs. pendientes).',
      'Selecciona cualquier Cuadrante de Paz para consultar su municipio, sectores y teléfono de contacto operativo.',
      'Usa "Marcar Punto Patrullado" para registrar la hora de paso, Cuadrante, condición del sector (Sin Novedad, Sospechoso, Control Vial, Manifestación/Cierre de Vía o Novedad Detectada), flujo vehicular y visibilidad.',
      'Adjunta o toma una fotografía en el sitio: la app le estampa automáticamente la fecha, hora y coordenadas GPS como evidencia operativa.',
    ],
    tip: 'Al marcar un punto patrullado dentro de un Cuadrante de Paz, este se refleja de inmediato como cubierto en el resumen táctico.',
    keywords: ['cuadrante', 'cuadrantes', 'paz', 'falcon', 'patrullaje', 'punto patrullado', 'foto', 'fotografia', '911', 'cobertura'],
  },
  {
    id: 'vial',
    title: 'Seguridad Vial y Accidentes de Tránsito',
    shortTitle: 'Seguridad Vial',
    summary:
      'Registra y georreferencia accidentes viales en la Troncal 003 (Falcón–Zulia y Morón–Coro), Troncal 004 (Coro–Churuguara), Istmo de los Médanos y carreteras estadales.',
    icon: Car,
    accentClass: 'text-orange-400 bg-orange-500/15 border-orange-500/30',
    navTab: 'criminalidad',
    navLabel: 'Ir a Seguridad Vial',
    steps: [
      'Registra un hecho desde el botón de nueva novedad en el mapa o en la pestaña Criminalidad eligiendo un tipo vial: Colisión, Volcamiento, Arrollamiento, Accidente de Moto, Obstrucción/Derrumbe o Infracción Grave.',
      'Completa la ficha de seguridad vial: arteria o troncal, estado de la vía, cantidad de vehículos involucrados, placas, lesionados, fallecidos y causa probable.',
      'Filtra por "Seguridad Vial" en la pestaña Criminalidad para revisar el resumen de siniestros y enfocarlos en el mapa.',
    ],
    keywords: ['vial', 'transito', 'accidente', 'choque', 'colision', 'volcamiento', 'arrollamiento', 'moto', 'troncal', 'moron coro', 'falcon zulia', 'istmo', 'carretera'],
  },
  {
    id: 'criminalidad',
    title: 'Homicidios, Seguridad Ciudadana y Delitos Ambientales',
    shortTitle: 'Delitos y Ambiente',
    summary:
      'Mapa de incidencia delictiva con formularios adaptativos según el delito: drogas, armas de fuego, solicitados, delitos recurrentes de seguridad ciudadana, homicidios y ambiente.',
    icon: Flame,
    accentClass: 'text-red-400 bg-red-500/15 border-red-500/30',
    navTab: 'criminalidad',
    navLabel: 'Ir a Criminalidad',
    steps: [
      'Registra novedades clasificadas por categoría: Seguridad Ciudadana (drogas, porte ilícito de arma de fuego, persona solicitada, robo, hurto genérico, robo/hurto de vehículos, extorsión, violencia de género, lesiones, estafa, material estratégico, contrabando de combustible, abigeato, entre otros), Homicidios / Delitos Graves y Delitos Ambientales.',
      'El formulario se adapta automáticamente al delito seleccionado: para Drogas solicita tipo de sustancia, presentación y peso (g/kg); para Arma de Fuego solicita tipo, marca, calibre, si posee o no munición y cantidad; para Persona Solicitada solicita nombre, cédula, tribunal y causa/expediente.',
      'Asigna la severidad (Crítica, Alta, Media, Baja), actualiza el estado del caso y utiliza los filtros por categoría o Cuadrante de Paz para analizar zonas críticas.',
      'Abre la subpestaña "Mapa de Calor" en Criminalidad (o activa la capa "Mapa de Calor" en el Mapa Operativo) para visualizar la densidad térmica de incidentes por ventana de tiempo (24h, 7d, 30d, 90d o histórico) y reproducir su evolución cronológica.',
    ],
    keywords: ['homicidio', 'femicidio', 'seguridad ciudadana', 'droga', 'arma', 'municion', 'solicitado', 'tribunal', 'causa', 'delito', 'criminalidad', 'ambiental', 'abigeato', 'extorsion', 'mapa de calor', 'heatmap'],
  },
  {
    id: 'manifestaciones',
    title: 'Manifestaciones, Cierres de Vías y Reporte Oficial Telegram (1 Toque)',
    shortTitle: 'Manifestaciones / Telegram',
    summary:
      'Monitorea protestas y cierres de vías por servicios públicos con alerta superior en tiempo real y genera en 1 toque el parte preestablecido (*EN PROCESO* y *FINALIZO*) listo para Telegram y WhatsApp.',
    icon: Megaphone,
    accentClass: 'text-fuchsia-400 bg-fuchsia-500/15 border-fuchsia-500/30',
    navTab: 'criminalidad',
    navLabel: 'Ver Alertas Viales',
    steps: [
      'Registra una novedad de tipo Manifestación Pacífica, Manifestación Violenta, Cierre de Vía por Servicios Públicos o Tranca Gremial indicando personas aproximadas, sector, sentido/vía afectada, municipio y parroquia.',
      'Al guardar, la app abre automáticamente el Reporte Oficial *EN PROCESO* con saludo según la hora de Venezuela, cantidad de personas escrita en letras y números (ej. ciento veinte (120) personas) y el encabezado y firma fijos de la Secretaría de Seguridad Ciudadana, listo para enviar en 1 toque por Telegram, WhatsApp o copiar.',
      'Mientras la manifestación esté activa, todos los usuarios verán la barra fucsia superior con botones rápidos para Ubicar en mapa, abrir el formato de Telegram en cualquier momento o marcar "Vía Despejada".',
      'Al pulsar "Vía Despejada" (o cerrar la novedad en la tabla), la app cierra la alerta en auditoría y abre de inmediato el reporte oficial de cierre en estado *FINALIZO* para enviarlo en 1 toque por Telegram.',
    ],
    tip: 'También puedes reabrir el reporte oficial de cualquier manifestación (activa o cerrada) pulsando el botón "Telegram" en su popup del mapa o en la tabla de Criminalidad.',
    keywords: ['manifestacion', 'protesta', 'cierre', 'via', 'tranca', 'servicios publicos', 'agua', 'luz', 'electricidad', 'gas', 'combustible', 'despejada', 'telegram', 'whatsapp', 'en proceso', 'finalizo', 'parroquia', 'sentido', 'secretaria', '1 toque'],
  },
  {
    id: 'sos',
    title: 'Botón de Apoyo (SOS) y Notificaciones Push',
    shortTitle: 'Apoyo SOS y Alertas',
    summary:
      'Activa emergencias tácticas con cálculo de refuerzos cercanos y recibe notificaciones en tiempo real de cada evento crítico.',
    icon: BellRing,
    accentClass: 'text-rose-400 bg-rose-500/15 border-rose-500/30',
    navTab: 'mapa',
    navLabel: 'Ir al Centro Operativo',
    steps: [
      'Desde la ficha de cualquier comisión, pulsa "Solicitar Apoyo (SOS)" y escribe el motivo: se activará una barra roja de emergencia en todas las sesiones con sonido táctico.',
      'La barra SOS muestra automáticamente las comisiones y sedes de OSC más cercanos junto con su distancia en kilómetros para despachar apoyo.',
      'Toca el icono de Ajustes (engranaje) en la barra superior, el botón "Ajustes" dentro de la campana o tu perfil en la parte inferior izquierda para personalizar qué tipos de alertas push deseas recibir: Alertas S.O.S, Novedades Operativas y Alertas de Inteligencia (GEDOs y OSC), además del sonido.',
      'Haz clic en cualquier alerta del historial o notificación emergente para centrar el mapa en el lugar del evento.',
    ],
    tip: 'Tus preferencias de notificaciones se guardan automáticamente por usuario. En Ajustes o en la campana puedes usar "Probar Alerta" para verificar tu dispositivo.',
    keywords: ['sos', 'apoyo', 'emergencia', 'notificacion', 'notificaciones', 'push', 'campana', 'sonido', 'alerta', 'refuerzo', 'ajustes', 'perfil', 'preferencias', 'filtrar', 'inteligencia'],
  },
  {
    id: 'verificacion',
    title: 'Verificación de Personas/Vehículos y Estadísticas',
    shortTitle: 'Verificación y Fechas',
    summary:
      'Consulta ciudadanos y vehículos contra el registro de solicitados y analiza métricas con filtros por rango de fechas.',
    icon: ClipboardCheck,
    accentClass: 'text-sky-400 bg-sky-500/15 border-sky-500/30',
    navTab: 'verificacion',
    navLabel: 'Ir a Verificación',
    steps: [
      'En la pestaña Verificación, introduce la cédula de una persona o la placa/serial de un vehículo para verificar instantáneamente si aparece en el listado de solicitados y guardar el chequeo.',
      'Agrega nuevos ciudadanos o vehículos al registro de Solicitados (o edita/elimina entradas) cuando exista una orden vigente.',
      'En el Panel de Estadísticas, selecciona el período deseado: Hoy, Últimos 7 días, Últimos 30 días o Fecha personalizada (desde / hasta) para filtrar totales, solicitados detectados y el gráfico diario.',
    ],
    keywords: ['verificacion', 'verificar', 'cedula', 'placa', 'vehiculo', 'solicitado', 'solicitados', 'estadisticas', 'fecha', 'rango', '7 dias', '30 dias'],
  },
  {
    id: 'inteligencia',
    title: 'Inteligencia: Zonas de Bandas y Órganos de Seguridad Ciudadana (OSC)',
    shortTitle: 'Bandas y OSC',
    summary:
      'Mantiene actualizado el mapa de grupos delictivos y las sedes de los Órganos de Seguridad Ciudadana (OSC) diferenciados por color oficial.',
    icon: Shield,
    accentClass: 'text-amber-400 bg-amber-500/15 border-amber-500/30',
    navTab: 'unidades',
    navLabel: 'Ir a Fuerza OSC & GEDO',
    steps: [
      'Consulta el Panel de Resumen Estadístico en la parte superior para comparar la cantidad de zonas de bandas (GEDOs) y sedes de OSC por municipio y por organismo; haz clic sobre la barra de cualquier municipio para filtrar los listados.',
      'Registra Zonas de Bandas indicando nombre o alias, municipio, sector, radio de amenaza, peligrosidad, modalidad delictiva y recomendación táctica.',
      'Registra sedes de Órganos de Seguridad Ciudadana (SSC Falcón, Polifalcón, VEN-911, PNB, Policías Municipales, GNB, SEBIN, DGCIM, CONAS, CICPC, Guardacostas, ZODI-12 Falcón, Protección Civil, Bomberos, Hospitales, Centros de Salud, Gobernación y Alcaldías) con su color institucional automático, teléfono y coordenadas.',
      'Si existe algún error de tipeo en el nombre, sector, teléfono o cualquier dato, pulsa el botón "Editar" en la tarjeta de la banda u organismo para corregirlo inmediatamente.',
      'Usa los botones rápidos de cada tarjeta para ubicar la sede en el mapa o llamar directamente al organismo.',
    ],
    tip: 'Revisa la sección "Colores y Símbolos" en esta misma guía para identificar de un vistazo el color de cada OSC y los distintivos de la SSC Falcón / Polifalcón en el mapa.',
    keywords: ['inteligencia', 'osc', 'bandas', 'gedo', 'gedos', 'estadisticas', 'grafico', 'municipios', 'grupos', 'fuerzas amigas', 'aliados', 'editar', 'corregir', 'ssc', 'polifalcon', 'ven911', 'gnb', 'pnb', 'conas', 'cicpc', 'policia', 'zodi', 'sebin', 'dgcim', 'bomberos', 'proteccion civil', 'colores'],
  },
  {
    id: 'acceso',
    title: 'Control de Acceso, Privilegios y Protección de Sesión',
    shortTitle: 'Accesos y Seguridad',
    summary:
      'Restringe el ingreso a personal autorizado, asigna privilegios por rol y protege las cuentas activas con cierre automático por inactividad y bloqueo ante intentos fallidos.',
    icon: Lock,
    accentClass: 'text-indigo-400 bg-indigo-500/15 border-indigo-500/30',
    steps: [
      'Todo usuario nuevo debe solicitar acceso indicando jerarquía, nombre, cédula y unidad; no podrá ingresar hasta ser aprobado por el Administrador o canjear un Código Secreto válido. Los intentos fallidos repetidos activan un bloqueo temporal progresivo contra fuerza bruta.',
      'Al compartir el enlace, los destinatarios ingresan en Modo Usuario (por defecto Operador), sin privilegios para modificar la estructura de la aplicación ni ver el panel administrativo.',
      'Existen cuatro niveles de privilegio controlados por el Administrador: Solo Consulta (lectura), Usuario Operador (operaciones de campo y GPS), Supervisor Operativo (catálogos, Visto Bueno y moderación) y Administrador.',
      'Cierre automático por inactividad: tras 30 minutos sin interacción, la sesión se cierra por seguridad con un aviso previo de 2 minutos para extenderla ("Continuar sesión"). Este temporizador se pausa automáticamente mientras transmites GPS en Vivo.',
    ],
    adminNote:
      'Como Administrador dispones de "Usuarios y Privilegios" en la barra superior para gestionar accesos, cambiar roles, generar o revocar códigos secretos, revisar la bitácora completa y exportar registros filtrados en CSV (UTF-8), además de la "Auditoría de Datos" en la Sala Situacional.',
    keywords: ['acceso', 'codigo secreto', 'expulsar', 'bloquear', 'administrador', 'auditoria', 'registro', 'usuarios', 'privilegio', 'privilegios', 'rol', 'permiso', 'exportar', 'csv', 'excel', 'bitacora', 'seguridad', 'ciberseguridad', 'inactividad', 'sesion', 'bloqueo', 'fuerza bruta'],
  },
  {
    id: 'pwa',
    title: 'Compartir Enlace, Acceso Móvil y Modo Sin Conexión',
    shortTitle: 'Compartir y Móvil',
    summary:
      'Comparte el enlace de acceso en Modo Usuario con otros funcionarios, abre la app en tu celular y consulta información si baja la señal.',
    icon: Smartphone,
    accentClass: 'text-emerald-300 bg-emerald-500/15 border-emerald-500/30',
    steps: [
      'Botón Compartir: pulsa "Compartir" para enviar el enlace de la aplicación por WhatsApp o copiarlo. Quienes ingresen desde el enlace lo harán siempre en Modo Usuario sin poder modificar la estructura de la app.',
      'Acceso desde teléfono: recomienda abrir el enlace directamente en Chrome (Android) o Safari (iPhone), fuera del navegador interno de WhatsApp, para iniciar sesión con Google sin bloqueos.',
      'Modo sin conexión (caché local): la aplicación guarda persistencia local en el dispositivo (IndexedDB). Si pierdes cobertura en zonas de la Sierra, Occidente o litoral de Falcón, podrás seguir consultando los registros y encolar novedades; al recuperar señal se sincronizan automáticamente.',
      'Compartir partes y actas: dentro de cualquier comisión o alerta SOS, pulsa Compartir para enviar el resumen por WhatsApp/Telegram, descargar tarjeta PNG/.TXT o imprimir el Acta Oficial PDF.',
    ],
    keywords: ['celular', 'telefono', 'movil', 'android', 'iphone', 'offline', 'sin conexion', 'cache', 'indexeddb', 'compartir', 'whatsapp', 'telegram', 'enlace', 'modo usuario'],
  },
];

export const HelpGuideModal: React.FC<HelpGuideModalProps> = ({
  isCommandAdmin,
  isRestrictedOperator = false,
  generatedBy,
  userRoleLabel,
  onClose,
  onNavigateTab,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSectionId, setSelectedSectionId] = useState<string>('all');
  const [pdfGenerating, setPdfGenerating] = useState(false);
  const [pdfFeedback, setPdfFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleDownloadPdfManual = async () => {
    if (pdfGenerating) return;
    setPdfGenerating(true);
    setPdfFeedback(null);
    try {
      const { generateUserManualPdf } = await import('../lib/userManualPdf');
      const fileName = await generateUserManualPdf({
        generatedBy,
        userRoleLabel,
      });
      setPdfFeedback({
        type: 'ok',
        text: `Manual descargado: ${fileName} (cubre los 4 niveles de usuario y todos los módulos).`,
      });
    } catch {
      setPdfFeedback({
        type: 'err',
        text: 'No se pudo generar el PDF en este momento. Intenta nuevamente.',
      });
    } finally {
      setPdfGenerating(false);
    }
  };

  const availableSections = useMemo(
    () =>
      isRestrictedOperator
        ? HELP_SECTIONS.filter(
            (s) =>
              ![
                'comando',
                'ovs',
                'comisiones',
                'vial',
                'criminalidad',
                'manifestaciones',
                'sos',
              ].includes(s.id)
          )
        : HELP_SECTIONS,
    [isRestrictedOperator]
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredSections = useMemo(() => {
    return availableSections.filter((section) => {
      if (selectedSectionId !== 'all' && selectedSectionId !== 'colores') {
        if (section.id !== selectedSectionId) return false;
      }
      if (!normalizedQuery) return true;
      const haystack = [
        section.title,
        section.shortTitle,
        section.summary,
        section.tip || '',
        section.adminNote || '',
        ...section.steps,
        ...section.keywords,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [availableSections, normalizedQuery, selectedSectionId]);

  const showColorsSection = useMemo(() => {
    if (selectedSectionId !== 'all' && selectedSectionId !== 'colores') {
      return false;
    }
    if (!normalizedQuery) return true;
    const colorHaystack = [
      'colores simbolos leyenda fuerzas amigas mapa marcadores',
      ...FRIENDLY_COLOR_LEGEND.map((c) => `${c.name} ${c.colorLabel}`),
      ...MAP_SYMBOL_LEGEND.map((m) => `${m.label} ${m.detail}`),
    ]
      .join(' ')
      .toLowerCase();
    return colorHaystack.includes(normalizedQuery);
  }, [normalizedQuery, selectedSectionId]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-guide-title"
    >
      <div
        className="w-full max-w-5xl max-h-[90vh] bg-[#0F1620] border border-slate-700/90 rounded-xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-4 sm:px-6 py-4 bg-[#121B27] border-b border-slate-800 flex flex-wrap items-start justify-between gap-3 shrink-0">
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div className="w-10 h-10 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-400 flex items-center justify-center shrink-0">
              <HelpCircle className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2
                id="help-guide-title"
                className="font-display text-lg sm:text-xl font-bold text-white leading-tight"
              >
                Manual de Usuario y Guía Operativa — SSC Estado Falcón
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
                Especificación completa para todos los niveles de acceso (Administrador · Supervisor · Operador OSC · Solo Consulta).
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadPdfManual}
              disabled={pdfGenerating}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:bg-sky-800/70 text-white text-xs sm:text-sm font-semibold border border-sky-400/50 shadow-sm transition-colors cursor-pointer disabled:cursor-wait"
              title="Generar y descargar el Manual de Usuario institucional en formato PDF para todos los niveles"
            >
              {pdfGenerating ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              ) : (
                <Download className="w-4 h-4 shrink-0" />
              )}
              <span>{pdfGenerating ? 'Generando PDF...' : 'Descargar Manual PDF'}</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
              aria-label="Cerrar guía de ayuda"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {pdfFeedback && (
          <div
            className={`px-4 sm:px-6 py-2 text-xs flex items-center justify-between gap-2 border-b shrink-0 ${
              pdfFeedback.type === 'ok'
                ? 'bg-emerald-950/60 border-emerald-700/50 text-emerald-200'
                : 'bg-red-950/60 border-red-700/50 text-red-200'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {pdfFeedback.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
              )}
              <span className="truncate">{pdfFeedback.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setPdfFeedback(null)}
              className="text-slate-400 hover:text-white cursor-pointer shrink-0"
              aria-label="Cerrar aviso"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Search & Mobile Topic Picker */}
        <div className="px-4 sm:px-6 py-3 bg-[#101823] border-b border-slate-800/90 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (e.target.value.trim() && selectedSectionId !== 'all') {
                  setSelectedSectionId('all');
                }
              }}
              placeholder="Buscar función (ej: Telegram, Polifalcón, OSC, Cuadrantes, Auditoría, GPS, SOS)..."
              className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm bg-[#0B1017] border border-slate-700/80 rounded-lg text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                aria-label="Limpiar búsqueda"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="md:hidden">
            <select
              value={selectedSectionId}
              onChange={(e) => setSelectedSectionId(e.target.value)}
              aria-label="Filtrar tema de ayuda"
              className="w-full px-3 py-2 text-xs bg-[#0B1017] border border-slate-700/80 rounded-lg text-slate-200 focus:outline-none focus:border-emerald-500"
            >
              <option value="all">Todas las funciones ({availableSections.length + 1})</option>
              {availableSections.map((sec) => (
                <option key={sec.id} value={sec.id}>
                  {sec.shortTitle}
                </option>
              ))}
              <option value="colores">Colores y Símbolos</option>
            </select>
          </div>
        </div>

        {/* Body: Left Desktop Index + Right Scrollable Content */}
        <div className="flex-1 min-h-0 flex overflow-hidden">
          <aside className="hidden md:flex w-64 shrink-0 flex-col border-r border-slate-800 bg-[#0C121B] overflow-y-auto p-3 gap-1">
            <button
              type="button"
              onClick={() => setSelectedSectionId('all')}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left text-xs font-semibold transition-colors cursor-pointer ${
                selectedSectionId === 'all'
                  ? 'bg-emerald-600/20 text-emerald-300 border border-emerald-500/35'
                  : 'text-slate-300 hover:bg-slate-800/70 hover:text-white border border-transparent'
              }`}
            >
              <span>Ver manual completo</span>
              <span className="font-mono-tabular text-[11px] opacity-80">
                {availableSections.length + 1}
              </span>
            </button>

            <div className="h-px bg-slate-800 my-1.5" />

            {availableSections.map((section) => {
              const Icon = section.icon;
              const active = selectedSectionId === section.id;
              return (
                <button
                  key={section.id}
                  type="button"
                  onClick={() => {
                    setSelectedSectionId(section.id);
                    setSearchQuery('');
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#172334] text-white border border-slate-600'
                      : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0 text-slate-300" />
                  <span className="truncate">{section.shortTitle}</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => {
                setSelectedSectionId('colores');
                setSearchQuery('');
              }}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-xs font-medium transition-colors cursor-pointer ${
                selectedSectionId === 'colores'
                  ? 'bg-[#172334] text-white border border-slate-600'
                  : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200 border border-transparent'
              }`}
            >
              <Palette className="w-3.5 h-3.5 shrink-0 text-amber-300" />
              <span className="truncate">Colores y Símbolos</span>
            </button>
          </aside>

          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
            {filteredSections.length === 0 && !showColorsSection ? (
              <div className="py-14 text-center border border-dashed border-slate-800 rounded-xl bg-[#0C121B]">
                <HelpCircle className="w-8 h-8 text-slate-500 mx-auto mb-2" />
                <p className="text-sm font-semibold text-slate-200">
                  No se encontraron resultados para "{searchQuery}"
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Prueba buscando palabras como GPS, SOS, Cuadrantes, Vial, Bandas o Auditoría.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedSectionId('all');
                  }}
                  className="mt-3 px-3 py-1.5 text-xs font-semibold text-emerald-300 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 rounded-md cursor-pointer"
                >
                  Mostrar toda la guía
                </button>
              </div>
            ) : (
              <>
                {filteredSections.map((section) => {
                  const Icon = section.icon;
                  return (
                    <section
                      key={section.id}
                      className="rounded-xl bg-[#131C28] border border-slate-800 p-4 sm:p-5 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-start gap-3 min-w-0">
                          <div
                            className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${section.accentClass}`}
                          >
                            <Icon className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <h3 className="text-sm sm:text-base font-bold text-white leading-snug">
                              {section.title}
                            </h3>
                            <p className="text-xs sm:text-sm text-slate-300 mt-0.5 leading-relaxed">
                              {section.summary}
                            </p>
                          </div>
                        </div>

                        {section.navTab &&
                          section.navLabel &&
                          (!isRestrictedOperator ||
                            ['mapa', 'unidades', 'verificacion', 'inteligencia'].includes(
                              section.navTab
                            )) && (
                          <button
                            type="button"
                            onClick={() => onNavigateTab(section.navTab!)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <span>{section.navLabel}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="space-y-1.5 pt-1">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          Cómo usar esta función
                        </div>
                        <ul className="space-y-2">
                          {section.steps.map((step, idx) => (
                            <li
                              key={idx}
                              className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-200 leading-relaxed"
                            >
                              <span className="font-mono-tabular w-5 h-5 rounded-md bg-[#0C121B] border border-slate-700 text-emerald-400 text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                                {idx + 1}
                              </span>
                              <span>{step}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {section.tip && (
                        <div className="rounded-lg bg-emerald-950/35 border border-emerald-800/50 px-3 py-2 text-xs text-emerald-200 leading-relaxed">
                          <span className="font-semibold text-emerald-300">Consejo práctico: </span>
                          {section.tip}
                        </div>
                      )}

                      {section.adminNote && isCommandAdmin && (
                        <div className="rounded-lg px-3 py-2 text-xs leading-relaxed border bg-amber-950/40 border-amber-600/40 text-amber-100">
                          <span className="font-semibold text-amber-300 inline-flex items-center gap-1 mr-1">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            Nota de Administrador:
                          </span>
                          {section.adminNote}
                        </div>
                      )}
                    </section>
                  );
                })}

                {showColorsSection && (
                  <section className="rounded-xl bg-[#131C28] border border-slate-800 p-4 sm:p-5 space-y-4">
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-lg border border-amber-500/30 bg-amber-500/15 text-amber-300 flex items-center justify-center shrink-0">
                        <Palette className="w-4 h-4" />
                      </div>
                      <div>
                        <h3 className="text-sm sm:text-base font-bold text-white">
                          Referencia Rápida de Colores y Símbolos
                        </h3>
                        <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
                          Identificación visual inmediata de organismos aliados y marcadores en el mapa.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      <div className="rounded-lg bg-[#0D141E] border border-slate-800 p-3.5 space-y-2.5">
                        <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                          Colores de Órganos de Seguridad Ciudadana (OSC)
                        </div>
                        <div className="space-y-2">
                          {FRIENDLY_COLOR_LEGEND.map((item) => (
                            <div
                              key={item.name}
                              className="flex items-center justify-between gap-2 text-xs"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span
                                  className="w-3.5 h-3.5 rounded-full shrink-0 border"
                                  style={{
                                    backgroundColor: item.swatch,
                                    borderColor: item.border,
                                  }}
                                />
                                <span className="text-slate-200 truncate">{item.name}</span>
                              </div>
                              <span className="text-slate-400 font-medium shrink-0">
                                {item.colorLabel}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="rounded-lg bg-[#0D141E] border border-slate-800 p-3.5 space-y-2.5">
                        <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                          Marcadores y Distintivos del Mapa Operativo
                        </div>
                        <div className="space-y-2">
                          {MAP_SYMBOL_LEGEND.map((item) => (
                            <div key={item.label} className="flex items-start gap-2.5 text-xs">
                              {item.insignia === 'sun' ? (
                                <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-[#0284C7] border border-amber-300/80 text-amber-300 shrink-0 mt-0.5">
                                  <Sun className="w-3 h-3" />
                                </span>
                              ) : item.insignia === 'two-stars' ? (
                                <span className="inline-flex items-center justify-center gap-0.5 px-1 h-5 rounded bg-emerald-950 border border-emerald-400/70 text-amber-300 shrink-0 mt-0.5">
                                  <Star className="w-2.5 h-2.5 fill-current" />
                                  <Star className="w-2.5 h-2.5 fill-current" />
                                </span>
                              ) : item.insignia === 'one-star-yellow' ? (
                                <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-yellow-400 border border-yellow-100 text-slate-950 shrink-0 mt-0.5">
                                  <Star className="w-3 h-3 fill-current" />
                                </span>
                              ) : (
                                <span
                                  className="w-3 h-3 rounded-full shrink-0 mt-1"
                                  style={{ backgroundColor: item.dot }}
                                />
                              )}
                              <div className="min-w-0">
                                <div className="font-semibold text-slate-200">{item.label}</div>
                                <div className="text-slate-400 leading-snug">{item.detail}</div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </section>
                )}
              </>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3 bg-[#111924] border-t border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <p className="text-[11px] sm:text-xs text-slate-400">
            Puedes abrir esta guía en cualquier momento pulsando el icono <strong className="text-slate-200">(?)</strong> en la barra superior.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-md transition-colors cursor-pointer shrink-0"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
};
