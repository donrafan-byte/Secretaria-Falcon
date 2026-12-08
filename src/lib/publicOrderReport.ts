import type { Incident } from '../types/operations';

/**
 * Official Public Order / Road-Closure Report Formatter for Secretaría de Seguridad Ciudadana del Estado Falcón.
 */
export const OFFICIAL_PUBLIC_ORDER_RECIPIENT = 'Ciudadano Gobernador / Sala Situacional Nacional' as const;
export const OFFICIAL_PUBLIC_ORDER_COMMANDER =
  'Secretaría de Seguridad Ciudadana del Estado Falcón (Sala Situacional OSC)' as const;

export type PublicOrderReportPhase = 'en_proceso' | 'finalizo';
export type PublicOrderGreeting = 'Bns días' | 'Bns tardes' | 'Bns noches';

export interface PublicOrderReportFields {
  personasConcentradas: number;
  sector: string;
  sentidoVia: string;
  municipio: string;
  parroquia: string;
}

export interface PublicOrderReportOptions {
  greeting?: PublicOrderGreeting;
  itemNumber?: number;
}

/**
 * Auto-detects the Venezuela local time (America/Caracas, UTC-4) greeting:
 *  05:00 - 11:59 => "Bns días"
 *  12:00 - 18:59 => "Bns tardes"
 *  19:00 - 04:59 => "Bns noches"
 */
export function getVenezuelaTimeGreeting(now: Date = new Date()): PublicOrderGreeting {
  let hour = now.getHours();
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Caracas',
      hour: 'numeric',
      hour12: false,
    }).formatToParts(now);
    const hourPart = parts.find((p) => p.type === 'hour')?.value;
    if (hourPart !== undefined) {
      const parsed = Number.parseInt(hourPart, 10);
      if (!Number.isNaN(parsed)) {
        hour = parsed === 24 ? 0 : parsed;
      }
    }
  } catch {
    // Fallback to device local time if Intl timeZone is unavailable
  }

  if (hour >= 5 && hour < 12) return 'Bns días';
  if (hour >= 12 && hour < 19) return 'Bns tardes';
  return 'Bns noches';
}

const UNITS_FEM: Record<number, string> = {
  0: 'cero',
  1: 'una',
  2: 'dos',
  3: 'tres',
  4: 'cuatro',
  5: 'cinco',
  6: 'seis',
  7: 'siete',
  8: 'ocho',
  9: 'nueve',
  10: 'diez',
  11: 'once',
  12: 'doce',
  13: 'trece',
  14: 'catorce',
  15: 'quince',
  16: 'dieciséis',
  17: 'diecisiete',
  18: 'dieciocho',
  19: 'diecinueve',
  20: 'veinte',
  21: 'veintiuna',
  22: 'veintidós',
  23: 'veintitrés',
  24: 'veinticuatro',
  25: 'veinticinco',
  26: 'veintiséis',
  27: 'veintisiete',
  28: 'veintiocho',
  29: 'veintinueve',
};

const TENS: Record<number, string> = {
  3: 'treinta',
  4: 'cuarenta',
  5: 'cincuenta',
  6: 'sesenta',
  7: 'setenta',
  8: 'ochenta',
  9: 'noventa',
};

const HUNDREDS_FEM: Record<number, string> = {
  1: 'ciento',
  2: 'doscientas',
  3: 'trescientas',
  4: 'cuatrocientas',
  5: 'quinientas',
  6: 'seiscientas',
  7: 'setecientas',
  8: 'ochocientas',
  9: 'novecientas',
};

function convertUnder1000Feminine(n: number): string {
  if (n === 0) return '';
  if (n === 100) return 'cien';
  if (n < 30) return UNITS_FEM[n] ?? String(n);
  if (n < 100) {
    const t = Math.floor(n / 10);
    const u = n % 10;
    return u === 0 ? TENS[t] : `${TENS[t]} y ${UNITS_FEM[u]}`;
  }
  const h = Math.floor(n / 100);
  const rem = n % 100;
  if (rem === 0) return h === 1 ? 'cien' : HUNDREDS_FEM[h];
  return `${HUNDREDS_FEM[h]} ${convertUnder1000Feminine(rem)}`;
}

/**
 * Converts an integer (0..50000) into Spanish words agreed in feminine form for "personas"
 * (e.g. 120 -> "ciento veinte", 200 -> "doscientas", 1 -> "una").
 */
export function numberToSpanishWordsFeminine(value: number): string {
  const n = Math.max(0, Math.min(50000, Math.floor(Number.isFinite(value) ? value : 0)));
  if (n === 0) return 'cero';
  if (n < 1000) return convertUnder1000Feminine(n);

  const thousands = Math.floor(n / 1000);
  const rem = n % 1000;
  let thousandsText = '';
  if (thousands === 1) {
    thousandsText = 'mil';
  } else {
    // For thousands before "mil" use apocopated/standard Spanish (e.g., "veintiún mil", "treinta y un mil")
    const rawThousands = convertUnder1000Feminine(thousands)
      .replace(/veintiuna$/, 'veintiún')
      .replace(/ y una$/, ' y un')
      .replace(/doscientas/, 'doscientos')
      .replace(/trescientas/, 'trescientos')
      .replace(/cuatrocientas/, 'cuatrocientos')
      .replace(/quinientas/, 'quinientos')
      .replace(/seiscientas/, 'seiscientos')
      .replace(/setecientas/, 'setecientos')
      .replace(/ochocientas/, 'ochocientos')
      .replace(/novecientas/, 'novecientos');
    thousandsText = `${rawThousands} mil`;
  }

  if (rem === 0) return thousandsText;
  return `${thousandsText} ${convertUnder1000Feminine(rem)}`;
}

function cleanPrefix(raw: string, prefixPattern: RegExp): string {
  return raw.trim().replace(prefixPattern, '').trim();
}

export function extractPublicOrderReportFields(incident: Incident): PublicOrderReportFields {
  return {
    personasConcentradas:
      typeof incident.personasConcentradas === 'number' && incident.personasConcentradas > 0
        ? Math.floor(incident.personasConcentradas)
        : 0,
    sector: (incident.sector || '').trim(),
    sentidoVia: (incident.viaAfectada || '').trim(),
    municipio: (incident.municipio || '').trim(),
    parroquia: (incident.parroquia || '').trim(),
  };
}

/**
 * Formats the exact pre-established CZGNB-23 Public Order road-closure report
 * for either INICIO (*EN PROCESO*) or FINALIZACIÓN (*FINALIZO*).
 * Commander and recipient are strictly fixed and non-modifiable.
 */
export function formatPublicOrderOfficialReport(
  fields: PublicOrderReportFields,
  phase: PublicOrderReportPhase,
  options?: PublicOrderReportOptions
): string {
  const greeting = options?.greeting ?? getVenezuelaTimeGreeting();
  const itemNumber = Math.max(1, Math.floor(options?.itemNumber ?? 1));

  const actionVerb = phase === 'en_proceso' ? 'inicia' : 'finaliza';
  const statusTag = phase === 'en_proceso' ? '*EN PROCESO*' : '*FINALIZO*';

  const personasCount = Math.max(0, Math.min(50000, Math.floor(fields.personasConcentradas || 0)));
  const personasSegment =
    personasCount > 0
      ? `de ${numberToSpanishWordsFeminine(personasCount)} (${personasCount}) ${
          personasCount === 1 ? 'persona' : 'personas'
        } `
      : '';

  const cleanSector = cleanPrefix(fields.sector, /^sector\s+/i) || 'por confirmar';
  const rawSentido = fields.sentidoVia.trim();
  let sentidoSegment = '';
  if (rawSentido) {
    if (/^sentido\b/i.test(rawSentido)) {
      sentidoSegment = ` ${rawSentido}`;
    } else if (/^(troncal|autopista|v[ií]a|carretera|av\.|avenida|corredor|eje)\b/i.test(rawSentido)) {
      sentidoSegment = `, ${rawSentido}`;
    } else {
      sentidoSegment = ` sentido ${rawSentido}`;
    }
  }

  const cleanMunicipio = cleanPrefix(fields.municipio, /^municipio\s+/i) || 'Miranda';
  const cleanParroquia = cleanPrefix(fields.parroquia, /^parroquia\s+/i);
  const parroquiaSegment = cleanParroquia
    ? `. Parroquia ${cleanParroquia} del Estado Falcón.`
    : ' del Estado Falcón.';

  const headerLine = `${greeting} ${OFFICIAL_PUBLIC_ORDER_RECIPIENT}, reporta ${OFFICIAL_PUBLIC_ORDER_COMMANDER}, respetuosamente le informo que ${actionVerb} concentración de manifestación de cierre de vía.`;
  const bodyLine = `${itemNumber}. ${statusTag} Manifestación ${personasSegment}con cierre de vía en el sector ${cleanSector}${sentidoSegment}, del municipio ${cleanMunicipio}${parroquiaSegment}`;
  const signatureLine = `${OFFICIAL_PUBLIC_ORDER_COMMANDER}.`;

  return `${headerLine}\n\n${bodyLine}\n\n${signatureLine}`;
}

export function buildPublicOrderTelegramUrl(reportText: string): string {
  return `https://t.me/share/url?text=${encodeURIComponent(reportText)}`;
}

export function buildPublicOrderWhatsAppUrl(reportText: string): string {
  return `https://wa.me/?text=${encodeURIComponent(reportText)}`;
}
