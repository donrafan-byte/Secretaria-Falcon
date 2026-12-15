import { Timestamp } from 'firebase/firestore';
import {
  OSINT_EVENT_CATEGORY_SHORT_LABELS,
  type Incident,
  type IncidentSeverity,
  type IncidentType,
  type OsintAlert,
  type OsintEventCategory,
  type OsintSourceCategory,
  type OsintVerificationStatus,
} from '../types/operations';

export interface OsintMediaPreset {
  label: string;
  category: OsintSourceCategory;
  handleHint: string;
  domainHints: string[];
}

export const OSINT_MEDIA_PRESETS: OsintMediaPreset[] = [
  {
    label: 'Nuevo Día',
    category: 'prensa_regional',
    handleHint: '@NuevoDiaFalcon',
    domainHints: ['nuevodia.com.ve', 'nuevodia'],
  },
  {
    label: 'La Mañana',
    category: 'prensa_regional',
    handleHint: '@LaMananaDigital',
    domainHints: ['lamanana.com.ve', 'lamanana', 'la mañana'],
  },
  {
    label: 'NotiFalcón',
    category: 'prensa_regional',
    handleHint: '@NotiFalcon',
    domainHints: ['notifalcon.com', 'notifalcon'],
  },
  {
    label: 'Cactus24',
    category: 'prensa_regional',
    handleHint: '@Cactus24Noticia',
    domainHints: ['cactus24.com.ve', 'cactus24'],
  },
  {
    label: 'X (Twitter)',
    category: 'redes_sociales',
    handleHint: '@ReporteFalconX',
    domainHints: ['x.com', 'twitter.com'],
  },
  {
    label: 'Instagram',
    category: 'redes_sociales',
    handleHint: '@sucesosfalcon',
    domainHints: ['instagram.com', 'instagr.am'],
  },
  {
    label: 'Telegram',
    category: 'redes_sociales',
    handleHint: 'Canal Alertas Falcón',
    domainHints: ['t.me', 'telegram.me', 'telegram'],
  },
  {
    label: 'TikTok',
    category: 'redes_sociales',
    handleHint: '@alertas_falcon',
    domainHints: ['tiktok.com', 'vm.tiktok'],
  },
  {
    label: 'Reporte Ciudadano / Vecinal',
    category: 'reporte_ciudadano',
    handleHint: 'Red Vecinal / Cuadrante',
    domainHints: ['whatsapp', 'wa.me', 'vecinal', 'comunal'],
  },
];

export interface OsintFalconSectorPreset {
  id: string;
  label: string;
  municipio: string;
  sector: string;
  eje: string;
  lat: number;
  lng: number;
}

export const OSINT_FALCON_SECTOR_PRESETS: OsintFalconSectorPreset[] = [
  {
    id: 'coro_centro',
    label: 'Coro — Av. Independencia / Casco Central',
    municipio: 'Miranda',
    sector: 'Av. Independencia / Casco Histórico de Coro',
    eje: 'Eje Central',
    lat: 11.4045,
    lng: -69.6734,
  },
  {
    id: 'coro_medanos',
    label: 'Coro — Distribuidor Los Médanos / Cruz Verde',
    municipio: 'Miranda',
    sector: 'Distribuidor Los Médanos / Urb. Cruz Verde',
    eje: 'Eje Central',
    lat: 11.4258,
    lng: -69.6695,
  },
  {
    id: 'coro_pantano',
    label: 'Coro — Sector Pantano / Las Velitas',
    municipio: 'Miranda',
    sector: 'Sector Pantano / Urb. Las Velitas',
    eje: 'Eje Central',
    lat: 11.3912,
    lng: -69.6902,
  },
  {
    id: 'punto_fijo_centro',
    label: 'Punto Fijo — Av. Bolívar / Casco Comercial',
    municipio: 'Carirubana',
    sector: 'Av. Bolívar / Casco Central Punto Fijo',
    eje: 'Península de Paraguaná',
    lat: 11.6914,
    lng: -70.1995,
  },
  {
    id: 'punto_fijo_margaritas',
    label: 'Punto Fijo — Av. Ollarvides / Las Margaritas',
    municipio: 'Carirubana',
    sector: 'Av. Ollarvides altura Las Margaritas',
    eje: 'Península de Paraguaná',
    lat: 11.6962,
    lng: -70.1755,
  },
  {
    id: 'punto_fijo_cardon',
    label: 'Punto Fijo — Punta Cardón / Zarabón',
    municipio: 'Carirubana',
    sector: 'Punta Cardón / Comunidad Cardón',
    eje: 'Península de Paraguaná',
    lat: 11.6535,
    lng: -70.2192,
  },
  {
    id: 'los_taques_judibana',
    label: 'Los Taques — Judibana / Eje Amuay',
    municipio: 'Los Taques',
    sector: 'Urb. Judibana / Eje Comercial Amuay',
    eje: 'Península de Paraguaná',
    lat: 11.7518,
    lng: -70.1984,
  },
  {
    id: 'tucacas_morrocoy',
    label: 'Tucacas — Acceso Parque Nacional Morrocoy',
    municipio: 'José Laurencio Silva',
    sector: 'Av. Libertador / Acceso Parque Morrocoy',
    eje: 'Costa Oriental',
    lat: 10.7906,
    lng: -68.3256,
  },
  {
    id: 'chichiriviche',
    label: 'Chichiriviche — Malecón y Casco Turístico',
    municipio: 'Monseñor Iturriza',
    sector: 'Malecón de Chichiriviche / Vía Morrocoy',
    eje: 'Costa Oriental',
    lat: 10.9278,
    lng: -68.2738,
  },
  {
    id: 'dabajuro_troncal3',
    label: 'Dabajuro — Casco Urbano / Troncal 003',
    municipio: 'Dabajuro',
    sector: 'Casco Central Dabajuro / Troncal 003',
    eje: 'Eje Occidente',
    lat: 11.0238,
    lng: -70.6772,
  },
  {
    id: 'mauroa_mene',
    label: 'Mauroa — Mene de Mauroa / Límite Zulia',
    municipio: 'Mauroa',
    sector: 'Mene de Mauroa / Corredor Falcón–Zulia',
    eje: 'Eje Occidente',
    lat: 10.7885,
    lng: -71.0315,
  },
  {
    id: 'churuguara_sierra',
    label: 'Sierra de Falcón — Churuguara / Troncal 004',
    municipio: 'Federación',
    sector: 'Churuguara / Eje Vial La Chapa–Troncal 004',
    eje: 'Eje Sierra',
    lat: 10.8124,
    lng: -69.5382,
  },
  {
    id: 'san_luis_sierra',
    label: 'Sierra de Falcón — San Luis / Curimagua',
    municipio: 'Bolívar',
    sector: 'San Luis / Carretera Sierra de San Luis',
    eje: 'Eje Sierra',
    lat: 11.1156,
    lng: -69.6948,
  },
  {
    id: 'la_vela_colina',
    label: 'La Vela de Coro — Paseo Generalísimo Miranda',
    municipio: 'Colina',
    sector: 'La Vela de Coro / Puerto Muaco',
    eje: 'Eje Central',
    lat: 11.4565,
    lng: -69.5682,
  },
  {
    id: 'cumarebo_zamora',
    label: 'Puerto Cumarebo — Casco Urbano / Morón–Coro',
    municipio: 'Zamora',
    sector: 'Puerto Cumarebo / Troncal 003',
    eje: 'Eje Central',
    lat: 11.4882,
    lng: -69.3515,
  },
];

export const OSINT_VERIFICATION_STYLES: Record<
  OsintVerificationStatus,
  { badge: string; dot: string; border: string; pinBg: string }
> = {
  sin_verificar: {
    badge: 'bg-amber-950/75 text-amber-200 border-amber-500/50',
    dot: 'bg-amber-400',
    border: 'border-amber-500/40',
    pinBg: 'bg-cyan-600',
  },
  confirmado_osc: {
    badge: 'bg-emerald-950/75 text-emerald-200 border-emerald-500/50',
    dot: 'bg-emerald-400',
    border: 'border-emerald-500/40',
    pinBg: 'bg-emerald-600',
  },
  falso_descartado: {
    badge: 'bg-rose-950/75 text-rose-200 border-rose-500/50',
    dot: 'bg-rose-400',
    border: 'border-rose-500/40',
    pinBg: 'bg-slate-600',
  },
};

export const OSINT_CATEGORY_BADGE_STYLES: Record<OsintEventCategory, string> = {
  sucesos_seguridad: 'bg-purple-950/75 text-purple-200 border-purple-500/45',
  orden_publico: 'bg-rose-950/75 text-rose-200 border-rose-500/45',
  servicios_publicos: 'bg-sky-950/75 text-sky-200 border-sky-500/45',
  emergencias_clima: 'bg-cyan-950/75 text-cyan-200 border-cyan-500/45',
  rumor_desinformacion: 'bg-fuchsia-950/75 text-fuchsia-200 border-fuchsia-500/45',
};

export const OSINT_SOURCE_BADGE_STYLES: Record<OsintSourceCategory, string> = {
  prensa_regional: 'bg-indigo-950/80 text-indigo-200 border-indigo-500/40',
  redes_sociales: 'bg-cyan-950/80 text-cyan-200 border-cyan-500/40',
  reporte_ciudadano: 'bg-teal-950/80 text-teal-200 border-teal-500/40',
};

export function isSafeExternalHttpUrl(raw?: string | null): boolean {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export interface OsintExtractedDraft {
  titular?: string;
  resumen?: string;
  urlFuente?: string;
  fuenteCategoria?: OsintSourceCategory;
  medioFuente?: string;
  autorCuenta?: string;
  categoria?: OsintEventCategory;
  municipio?: string;
  sector?: string;
  lat?: number;
  lng?: number;
  oscAsignado?: string;
  detectedHints: string[];
}

/**
 * Deterministic client-side text extraction assistant for pasted regional press headlines,
 * X/Instagram/Telegram posts, or WhatsApp community forwards.
 */
export function extractOsintFromRawText(rawText: string): OsintExtractedDraft {
  const cleaned = rawText.trim();
  if (!cleaned) return { detectedHints: [] };

  const detectedHints: string[] = [];
  const draft: OsintExtractedDraft = { detectedHints };

  // 1. Extract first HTTP/HTTPS URL
  const urlMatch = cleaned.match(/https?:\/\/[^\s<>"')]+/i);
  if (urlMatch) {
    draft.urlFuente = urlMatch[0].replace(/[.,;!?]+$/, '').slice(0, 400);
    detectedHints.push('URL detectada');
  }

  // 2. Extract @handle if present
  const handleMatch = cleaned.match(/@[A-Za-z0-9_.]{3,40}/);
  if (handleMatch) {
    draft.autorCuenta = handleMatch[0];
    detectedHints.push(`Cuenta ${handleMatch[0]}`);
  }

  // 3. Detect regional media or social network
  const lower = cleaned.toLowerCase();
  for (const preset of OSINT_MEDIA_PRESETS) {
    if (
      preset.domainHints.some((hint) => lower.includes(hint)) ||
      lower.includes(preset.label.toLowerCase())
    ) {
      draft.medioFuente = preset.label;
      draft.fuenteCategoria = preset.category;
      if (!draft.autorCuenta) {
        draft.autorCuenta = preset.handleHint;
      }
      detectedHints.push(`Medio: ${preset.label}`);
      break;
    }
  }

  // 4. Detect event category & suggested OSC
  if (/fake\s*news|rumor|falso|desmiente|audio\s+viral|cadena\s+falsa|bulo/i.test(cleaned)) {
    draft.categoria = 'rumor_desinformacion';
    draft.oscAsignado = 'POLIFALCON';
    detectedHints.push('Categoría: Rumor / Desinformación');
  } else if (
    /protesta|manifestaci|tranca|cierre\s+de\s+v[ií]a|concentraci|quema\s+de\s+caucho|gremial/i.test(
      cleaned
    )
  ) {
    draft.categoria = 'orden_publico';
    draft.oscAsignado = 'POLIFALCON';
    detectedHints.push('Categoría: Orden Público');
  } else if (
    /apag[oó]n|falla\s+el[eé]ctrica|sin\s+luz|subestaci[oó]n|corpoelec|hidrofalc[oó]n|sin\s+agua|cantv|telecom|fibra|transformador/i.test(
      cleaned
    )
  ) {
    draft.categoria = 'servicios_publicos';
    draft.oscAsignado = 'POLIFALCON';
    detectedHints.push('Categoría: Servicios Públicos');
  } else if (
    /colisi[oó]n|choque|volcamiento|arrollamiento|accidente|inundaci[oó]n|anegaci|lluvia|oleaje|deslizamiento|derrumbe|incendio|rescate/i.test(
      cleaned
    )
  ) {
    draft.categoria = 'emergencias_clima';
    draft.oscAsignado = /colisi[oó]n|choque|volcamiento|arrollamiento|accidente/i.test(cleaned)
      ? 'PNB'
      : /incendio/i.test(cleaned)
        ? 'BOMBEROS'
        : 'PROTECCION_CIVIL';
    detectedHints.push('Categoría: Emergencias / Clima');
  } else if (
    /robo|hurto|homicidio|enfrentamiento|secuestro|extorsi[oó]n|tiroteo|arma|banda|sujetos\s+armados|motorizados|detenid|sicariato/i.test(
      cleaned
    )
  ) {
    draft.categoria = 'sucesos_seguridad';
    draft.oscAsignado = /secuestro|extorsi[oó]n/i.test(cleaned)
      ? 'CONAS'
      : /homicidio|sicariato/i.test(cleaned)
        ? 'CICPC'
        : 'POLIFALCON';
    detectedHints.push('Categoría: Sucesos / Seguridad');
  }

  // 5. Detect Falcón sector / municipality & coordinates
  const sectorMatchers: Array<{ pattern: RegExp; presetId: string }> = [
    { pattern: /los\s+m[eé]danos|cruz\s+verde/i, presetId: 'coro_medanos' },
    { pattern: /pantano|las\s+velitas/i, presetId: 'coro_pantano' },
    { pattern: /oll[aá]rvides|las\s+margaritas/i, presetId: 'punto_fijo_margaritas' },
    { pattern: /punta\s+card[oó]n|zarab[oó]n|card[oó]n/i, presetId: 'punto_fijo_cardon' },
    { pattern: /judibana|amuay|los\s+taques/i, presetId: 'los_taques_judibana' },
    { pattern: /tucacas|morrocoy|boca\s+de\s+aroa|silva/i, presetId: 'tucacas_morrocoy' },
    { pattern: /chichiriviche|iturriza/i, presetId: 'chichiriviche' },
    { pattern: /dabajuro/i, presetId: 'dabajuro_troncal3' },
    { pattern: /mauroa|mene\s+de\s+mauroa/i, presetId: 'mauroa_mene' },
    { pattern: /churuguara|la\s+chapa|federaci[oó]n|sierra\s+de\s+falc[oó]n/i, presetId: 'churuguara_sierra' },
    { pattern: /san\s+luis|curimagua/i, presetId: 'san_luis_sierra' },
    { pattern: /la\s+vela|muaco|colina/i, presetId: 'la_vela_colina' },
    { pattern: /cumarebo|zamora/i, presetId: 'cumarebo_zamora' },
    { pattern: /punto\s+fijo|carirubana|paraguan[aá]/i, presetId: 'punto_fijo_centro' },
    { pattern: /\bcoro\b|miranda|av\.?\s*independencia/i, presetId: 'coro_centro' },
  ];

  for (const matcher of sectorMatchers) {
    if (matcher.pattern.test(cleaned)) {
      const preset = OSINT_FALCON_SECTOR_PRESETS.find((p) => p.id === matcher.presetId);
      if (preset) {
        draft.municipio = preset.municipio;
        draft.sector = preset.sector;
        draft.lat = preset.lat;
        draft.lng = preset.lng;
        detectedHints.push(`Ubicación: ${preset.municipio}`);
        break;
      }
    }
  }

  // 6. Derive clean headline & summary without raw URL noise
  const textWithoutUrl = cleaned.replace(/https?:\/\/[^\s<>"')]+/gi, '').trim();
  const lines = textWithoutUrl
    .split(/\r?\n/)
    .map((l) => l.replace(/^[\s#*\-•🚨⚠️📢]+/, '').trim())
    .filter(Boolean);

  if (lines.length > 0) {
    const firstLine = lines[0];
    draft.titular = firstLine.length > 180 ? `${firstLine.slice(0, 177)}...` : firstLine;
    const bodyText = lines.length > 1 ? lines.slice(1).join(' ') : firstLine;
    draft.resumen = bodyText.length > 560 ? `${bodyText.slice(0, 557)}...` : bodyText;
  }

  return draft;
}

export function mapOsintToIncidentDefaults(alert: OsintAlert): {
  defaultTipo: IncidentType;
  defaultSeveridad: IncidentSeverity;
  defaultOrganismo: string;
  defaultTitulo: string;
  defaultDescripcion: string;
  defaultMunicipio: string;
  defaultSector: string;
  coords: { lat: number; lng: number };
} {
  let defaultTipo: IncidentType = 'sospechoso';
  let defaultSeveridad: IncidentSeverity = 'alta';
  let defaultOrganismo = alert.oscAsignado || 'POLIFALCON';
  const text = `${alert.titular} ${alert.resumen}`.toLowerCase();

  switch (alert.categoria) {
    case 'sucesos_seguridad':
      if (/veh[ií]culo|camioneta|moto\s+robada/i.test(text)) defaultTipo = 'hurto_vehiculo';
      else if (/robo|atraco|despoja/i.test(text)) defaultTipo = 'robo';
      else if (/secuestro/i.test(text)) {
        defaultTipo = 'secuestro';
        defaultSeveridad = 'critica';
        defaultOrganismo = alert.oscAsignado || 'CONAS';
      } else if (/extorsi/i.test(text)) {
        defaultTipo = 'extorsion';
        defaultOrganismo = alert.oscAsignado || 'CONAS';
      } else if (/homicidio|tiroteo|enfrentamiento/i.test(text)) {
        defaultTipo = 'enfrentamiento';
        defaultSeveridad = 'critica';
      } else {
        defaultTipo = 'sospechoso';
      }
      break;
    case 'orden_publico':
      defaultTipo = /violenta|quema|enfrentamiento/i.test(text)
        ? 'manifestacion_violenta'
        : /agua|luz|el[eé]ctric|gas|servicio/i.test(text)
          ? 'cierre_via_servicios'
          : 'manifestacion_pacifica';
      defaultSeveridad = defaultTipo === 'manifestacion_violenta' ? 'critica' : 'alta';
      defaultOrganismo = alert.oscAsignado || 'POLIFALCON';
      break;
    case 'servicios_publicos':
      defaultTipo = 'falla_servicio_critico';
      defaultSeveridad = 'media';
      defaultOrganismo = alert.oscAsignado || 'PROTECCION_CIVIL';
      break;
    case 'emergencias_clima':
      if (/colisi[oó]n|choque/i.test(text)) {
        defaultTipo = 'accidente_colision';
        defaultOrganismo = alert.oscAsignado || 'PNB';
      } else if (/volcamiento/i.test(text)) {
        defaultTipo = 'accidente_volcamiento';
        defaultOrganismo = alert.oscAsignado || 'PNB';
      } else if (/moto|motorizado/i.test(text)) {
        defaultTipo = 'accidente_moto';
        defaultOrganismo = alert.oscAsignado || 'PNB';
      } else if (/deslizamiento|derrumbe|[aá]rbol|obstru/i.test(text)) {
        defaultTipo = 'obstruccion_vial';
        defaultOrganismo = alert.oscAsignado || 'PROTECCION_CIVIL';
      } else if (/incendio/i.test(text)) {
        defaultTipo = 'incendio_forestal';
        defaultOrganismo = alert.oscAsignado || 'BOMBEROS';
      } else {
        defaultTipo = 'obstruccion_vial';
        defaultOrganismo = alert.oscAsignado || 'PROTECCION_CIVIL';
      }
      defaultSeveridad = 'alta';
      break;
    case 'rumor_desinformacion':
      defaultTipo = 'sospechoso';
      defaultSeveridad = 'baja';
      defaultOrganismo = alert.oscAsignado || 'POLIFALCON';
      break;
  }

  const tituloRaw = `[OSINT] ${alert.titular}`.trim();
  const defaultTitulo = tituloRaw.length > 118 ? `${tituloRaw.slice(0, 115)}...` : tituloRaw;

  const fuenteInfo = `Fuente OSINT: ${alert.medioFuente}${alert.autorCuenta ? ` (${alert.autorCuenta})` : ''} · Ref: ${alert.codigo}`;
  const urlLine = alert.urlFuente ? ` | Enlace: ${alert.urlFuente}` : '';
  const descRaw = `${alert.resumen} — ${fuenteInfo}${urlLine}`.trim();
  const defaultDescripcion = descRaw.length > 590 ? `${descRaw.slice(0, 587)}...` : descRaw;

  return {
    defaultTipo,
    defaultSeveridad,
    defaultOrganismo,
    defaultTitulo,
    defaultDescripcion,
    defaultMunicipio: alert.municipio,
    defaultSector: alert.sector,
    coords: { lat: alert.lat, lng: alert.lng },
  };
}

/**
 * Converts a non-discarded OSINT alert into a lightweight Incident-shaped record
 * solely for optional inclusion inside the Leaflet Thermal Heatmap overlay.
 */
export function osintAlertToHeatmapIncident(alert: OsintAlert): Incident {
  const mapped = mapOsintToIncidentDefaults(alert);
  return {
    id: `osint_heat_${alert.id}`,
    ownerId: alert.ownerId,
    titulo: alert.titular,
    tipo: mapped.defaultTipo,
    severidad:
      alert.verificacion === 'confirmado_osc'
        ? mapped.defaultSeveridad
        : mapped.defaultSeveridad === 'critica'
          ? 'alta'
          : 'media',
    modalidad: 'terrestre',
    sector: alert.sector,
    municipio: alert.municipio,
    organismo: mapped.defaultOrganismo,
    descripcion: `[${OSINT_EVENT_CATEGORY_SHORT_LABELS[alert.categoria]}] ${alert.resumen}`,
    commissionId: '',
    reportadoPor: alert.medioFuente,
    lat: alert.lat,
    lng: alert.lng,
    estado: alert.verificacion === 'confirmado_osc' ? 'en_atencion' : 'abierta',
    createdAt: alert.createdAt,
    updatedAt: alert.updatedAt,
  };
}

function makeHoursAgoTimestamp(hoursAgo: number): Timestamp {
  return Timestamp.fromMillis(Date.now() - Math.round(hoursAgo * 60 * 60 * 1000));
}

export const INITIAL_OSINT_ALERTS: OsintAlert[] = [
  {
    id: 'seed_osint_coro_electrico',
    ownerId: 'system_ref',
    codigo: 'OSINT-FAL-001',
    titular: 'Reportan fluctuación eléctrica y corte parcial en sectores de Coro tras falla en línea Coro II',
    resumen:
      'Usuarios y corresponsales de Nuevo Día reportan interrupción del servicio eléctrico en Av. Independencia, Urb. Cruz Verde y casco central de Coro. Se activó patrullaje preventivo en zonas comerciales.',
    urlFuente: 'https://nuevodia.com.ve/falcon/sucesos-servicios-coro',
    fuenteCategoria: 'prensa_regional',
    medioFuente: 'Nuevo Día',
    autorCuenta: '@NuevoDiaFalcon',
    categoria: 'servicios_publicos',
    municipio: 'Miranda',
    sector: 'Av. Independencia / Urb. Cruz Verde, Coro',
    lat: 11.4085,
    lng: -69.6748,
    verificacion: 'confirmado_osc',
    oscAsignado: 'POLIFALCON',
    notaVerificacion:
      'Confirmado en sitio por comisión de Polifalcón y cuadrilla de Corpoelec; resguardo perimetral activo sin alteración de orden público.',
    escalatedIncidentId: '',
    mencionesEstimadas: 148,
    reportadoPor: 'Sala Situacional OSINT SSC Falcón',
    verificadoPor: 'CCP Miranda — Polifalcón',
    createdAt: makeHoursAgoTimestamp(1.5),
    updatedAt: makeHoursAgoTimestamp(1.1),
  },
  {
    id: 'seed_osint_coro_medanos_protesta',
    ownerId: 'system_ref',
    codigo: 'OSINT-FAL-002',
    titular: 'Concentración vecinal genera retención vehicular intermitente en Distribuidor Los Médanos',
    resumen:
      'Publicaciones en X muestran un grupo de vecinos con pancartas solicitando cronograma de bombeo de agua en el acceso norte de Coro. Tránsito lento sentido Punto Fijo.',
    urlFuente: 'https://x.com/ReporteFalconX/status/1890421091234',
    fuenteCategoria: 'redes_sociales',
    medioFuente: 'X (Twitter)',
    autorCuenta: '@ReporteFalconX',
    categoria: 'orden_publico',
    municipio: 'Miranda',
    sector: 'Distribuidor Los Médanos, Coro',
    lat: 11.4258,
    lng: -69.6695,
    verificacion: 'sin_verificar',
    oscAsignado: 'POLIFALCON',
    notaVerificacion:
      'Unidad motorizada de Polimiranda y Polifalcón en desplazamiento para mediación y despeje preventivo.',
    escalatedIncidentId: '',
    mencionesEstimadas: 96,
    reportadoPor: 'Analista OSINT — Turno Diurno',
    createdAt: makeHoursAgoTimestamp(2.2),
    updatedAt: makeHoursAgoTimestamp(2.0),
  },
  {
    id: 'seed_osint_punto_fijo_vial',
    ownerId: 'system_ref',
    codigo: 'OSINT-FAL-003',
    titular: 'Colisión entre vehículo sedán y motocicleta deja un lesionado en Av. Ollarvides de Punto Fijo',
    resumen:
      'Portal NotiFalcón difunde imágenes del siniestro vial a la altura de Las Margaritas en sentido Puerta Maraven. Ambulancia y División de Tránsito PNB atendieron en sitio.',
    urlFuente: 'https://notifalcon.com/sucesos/colision-av-ollarvides-punto-fijo',
    fuenteCategoria: 'prensa_regional',
    medioFuente: 'NotiFalcón',
    autorCuenta: '@NotiFalcon',
    categoria: 'emergencias_clima',
    municipio: 'Carirubana',
    sector: 'Av. Ollarvides altura Las Margaritas, Punto Fijo',
    lat: 11.6962,
    lng: -70.1755,
    verificacion: 'confirmado_osc',
    oscAsignado: 'PNB',
    notaVerificacion:
      'Verificado por PNB Tránsito Terrestre y Protección Civil Carirubana. Lesionado trasladado al Hospital Calles Sierra.',
    escalatedIncidentId: '',
    mencionesEstimadas: 112,
    reportadoPor: 'Sala Situacional OSINT SSC Falcón',
    verificadoPor: 'PNB Tránsito Paraguaná',
    createdAt: makeHoursAgoTimestamp(3.4),
    updatedAt: makeHoursAgoTimestamp(2.9),
  },
  {
    id: 'seed_osint_punto_fijo_fake_fuga',
    ownerId: 'system_ref',
    codigo: 'OSINT-FAL-004',
    titular: 'Cadena de audio viral en Telegram asegura presunta fuga masiva en retén policial de Punto Fijo',
    resumen:
      'Circula nota de voz reenviada en grupos de Telegram y TikTok alertando de supuesta evasión de privados de libertad en Carirubana. Genera alarma injustificada en comercios del centro.',
    urlFuente: 'https://t.me/alertas_paraguana_osint/4821',
    fuenteCategoria: 'redes_sociales',
    medioFuente: 'Telegram',
    autorCuenta: 'Canal Alertas Paraguaná',
    categoria: 'rumor_desinformacion',
    municipio: 'Carirubana',
    sector: 'Casco Central Punto Fijo',
    lat: 11.6914,
    lng: -70.1995,
    verificacion: 'falso_descartado',
    oscAsignado: 'POLIFALCON',
    notaVerificacion:
      'DESMENTIDO EN SITIO: Inspección conjunta de Polifalcón, Policarirubana y ZODI Falcón confirmó normalidad total y conteo completo de privados de libertad.',
    escalatedIncidentId: '',
    mencionesEstimadas: 215,
    reportadoPor: 'Analista OSINT — Sala Situacional',
    verificadoPor: 'Cmdo. CCP Paraguaná',
    createdAt: makeHoursAgoTimestamp(4.8),
    updatedAt: makeHoursAgoTimestamp(4.1),
  },
  {
    id: 'seed_osint_lostaques_sucesos',
    ownerId: 'system_ref',
    codigo: 'OSINT-FAL-005',
    titular: 'Comerciantes de Judibana alertan por pareja en motocicleta cometiendo robos relámpago',
    resumen:
      'Cactus24 recoge denuncias de vecinos y comerciantes de Los Taques sobre dos sujetos a bordo de moto negra merodeando paradas y locales comerciales en horario vespertino.',
    urlFuente: 'https://cactus24.com.ve/sucesos/alerta-comerciantes-judibana-los-taques',
    fuenteCategoria: 'prensa_regional',
    medioFuente: 'Cactus24',
    autorCuenta: '@Cactus24Noticia',
    categoria: 'sucesos_seguridad',
    municipio: 'Los Taques',
    sector: 'Urb. Judibana / Eje Comercial Amuay',
    lat: 11.7518,
    lng: -70.1984,
    verificacion: 'sin_verificar',
    oscAsignado: 'CICPC',
    notaVerificacion:
      'Pendiente verificación y saturación de cuadrante en coordinación con Polifalcón y Delegación Municipal CICPC Punto Fijo.',
    escalatedIncidentId: '',
    mencionesEstimadas: 84,
    reportadoPor: 'Sala Situacional OSINT SSC Falcón',
    createdAt: makeHoursAgoTimestamp(5.5),
    updatedAt: makeHoursAgoTimestamp(5.3),
  },
  {
    id: 'seed_osint_tucacas_lluvias',
    ownerId: 'system_ref',
    codigo: 'OSINT-FAL-006',
    titular: 'Precipitaciones intensas y mar de leva provocan anegación temporal en acceso a Tucacas',
    resumen:
      'Diario La Mañana publica reportes de conductores en el Eje Costa Oriental señalando acumulación de agua en la Av. Libertador y fuerte oleaje en embarcaderos hacia Morrocoy.',
    urlFuente: 'https://lamanana.com.ve/regionales/lluvias-oleaje-tucacas-costa-oriental',
    fuenteCategoria: 'prensa_regional',
    medioFuente: 'La Mañana',
    autorCuenta: '@LaMananaDigital',
    categoria: 'emergencias_clima',
    municipio: 'José Laurencio Silva',
    sector: 'Av. Libertador / Acceso Parque Morrocoy, Tucacas',
    lat: 10.7906,
    lng: -68.3256,
    verificacion: 'confirmado_osc',
    oscAsignado: 'PROTECCION_CIVIL',
    notaVerificacion:
      'Confirmado por Protección Civil Silva y Bomberos. Zarpe de embarcaciones menores restringido preventivamente; drenajes en monitoreo.',
    escalatedIncidentId: '',
    mencionesEstimadas: 132,
    reportadoPor: 'Sala Situacional OSINT SSC Falcón',
    verificadoPor: 'PC Costa Oriental',
    createdAt: makeHoursAgoTimestamp(6.8),
    updatedAt: makeHoursAgoTimestamp(6.1),
  },
  {
    id: 'seed_osint_dabajuro_sospechoso',
    ownerId: 'system_ref',
    codigo: 'OSINT-FAL-007',
    titular: 'Productores agropecuarios de Dabajuro reportan camioneta sin placas merodeando fincas',
    resumen:
      'Historia en Instagram difundida por asociación ganadera local alerta presencia de vehículo rústico oscuro en caminos rurales adyacentes a la Troncal 003 en horas de la madrugada.',
    urlFuente: 'https://instagram.com/p/falcon_occidente_alerta_dabajuro',
    fuenteCategoria: 'redes_sociales',
    medioFuente: 'Instagram',
    autorCuenta: '@ganaderos_occidente_fal',
    categoria: 'sucesos_seguridad',
    municipio: 'Dabajuro',
    sector: 'Zona Agropecuaria / Troncal 003 Dabajuro',
    lat: 11.0238,
    lng: -70.6772,
    verificacion: 'sin_verificar',
    oscAsignado: 'GNB',
    notaVerificacion:
      'Enlazado con PAC Dabajuro (GNB) y CONAS Falcón para patrullaje rural y descarte de intento de abigeato o extorsión.',
    escalatedIncidentId: '',
    mencionesEstimadas: 61,
    reportadoPor: 'Analista OSINT — Eje Occidente',
    createdAt: makeHoursAgoTimestamp(9.2),
    updatedAt: makeHoursAgoTimestamp(8.7),
  },
  {
    id: 'seed_osint_sierra_deslizamiento',
    ownerId: 'system_ref',
    codigo: 'OSINT-FAL-008',
    titular: 'Deslizamiento de talud y árbol caído restringe un canal en Troncal 004 vía Churuguara',
    resumen:
      'Reporte vecinal recibido vía red comunitaria de la Sierra de Falcón indica obstrucción parcial por sedimentos tras llovizna persistente en tramo La Chapa – Churuguara.',
    urlFuente: '',
    fuenteCategoria: 'reporte_ciudadano',
    medioFuente: 'Reporte Ciudadano / Vecinal',
    autorCuenta: 'Red Vecinal Sierra — Federación',
    categoria: 'emergencias_clima',
    municipio: 'Federación',
    sector: 'Troncal 004 tramo La Chapa – Churuguara',
    lat: 10.8124,
    lng: -69.5382,
    verificacion: 'confirmado_osc',
    oscAsignado: 'BOMBEROS',
    notaVerificacion:
      'Confirmado por Cuerpo de Bomberos y GNB Sierra; paso alterno habilitado mientras maquinaria realiza despeje de sedimentos.',
    escalatedIncidentId: '',
    mencionesEstimadas: 74,
    reportadoPor: 'Enlace Comunitario Eje Sierra',
    verificadoPor: 'Bomberos / PC Federación',
    createdAt: makeHoursAgoTimestamp(11.5),
    updatedAt: makeHoursAgoTimestamp(10.8),
  },
];
