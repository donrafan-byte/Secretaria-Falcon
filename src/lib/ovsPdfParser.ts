import {
  OVS_CRIME_LABELS,
  OVS_CRIME_ORDER,
  type OvsCharacterizationGroup,
  type OvsCrimeKey,
  type OvsCuadranteRow,
  type OvsCuadranteTable,
  type OvsMetricFilterKey,
  type OvsMultiYearRow,
  type OvsMultiYearTotal,
  type OvsMunicipalityRow,
  type OvsNationalRank,
  type OvsWeeklyComparisonBlock,
  type OvsWeeklyComparisonRow,
  type OvsWeeklyReportPayload,
} from '../types/operations';

export interface PdfTextToken {
  str: string;
  x: number;
  y: number;
  width: number;
}

export interface PdfExtractedPage {
  pageNumber: number;
  tokens: PdfTextToken[];
}

export interface OvsParseResult {
  report: OvsWeeklyReportPayload;
  warnings: string[];
  pagesScanned: number;
}

interface VisualRow {
  y: number;
  tokens: PdfTextToken[];
  text: string;
}

function normalizeUpper(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function parseEsInt(raw: string): number {
  const trimmed = raw.trim();
  if (trimmed === '-' || trimmed === '–' || trimmed === '—') return 0;
  const cleaned = trimmed.replace(/\./g, '').replace(/,/g, '').replace(/[^\d-]/g, '');
  const n = Number.parseInt(cleaned, 10);
  if (!Number.isFinite(n)) return 0;
  return n === 0 ? 0 : n;
}

function parseEsFloat(raw: string): number {
  const cleaned = raw
    .replace(/%/g, '')
    .replace(/\s+/g, '')
    .replace(/\.(?=\d{3}(?:[,\D]|$))/g, '')
    .replace(',', '.');
  const n = Number.parseFloat(cleaned);
  if (!Number.isFinite(n)) return 0;
  const fixed = Number(n.toFixed(2));
  return fixed === 0 ? 0 : fixed;
}

function toTitleCaseEs(input: string): string {
  const minor = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'y', 'o', 'al']);
  return input
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .split(' ')
    .map((word, idx) => {
      if (!word) return '';
      if (idx > 0 && minor.has(word)) return word;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
}

const CANONICAL_MUNICIPALITIES: Array<{
  id: string;
  nombre: string;
  aliases: string[];
}> = [
  { id: 'acosta', nombre: 'Acosta', aliases: ['ACOSTA'] },
  { id: 'bolivar', nombre: 'Bolívar', aliases: ['BOLIVAR'] },
  { id: 'buchivacoa', nombre: 'Buchivacoa', aliases: ['BUCHIVACOA'] },
  { id: 'cacique_manaure', nombre: 'Cacique Manaure', aliases: ['CACIQUE MANAURE', 'MANAURE'] },
  { id: 'carirubana', nombre: 'Carirubana', aliases: ['CARIRUBANA', 'PUNTO FIJO'] },
  { id: 'colina', nombre: 'Colina', aliases: ['COLINA', 'LA VELA'] },
  { id: 'dabajuro', nombre: 'Dabajuro', aliases: ['DABAJURO'] },
  { id: 'democracia', nombre: 'Democracia', aliases: ['DEMOCRACIA'] },
  { id: 'falcon', nombre: 'Falcón', aliases: ['FALCON'] },
  { id: 'federacion', nombre: 'Federación', aliases: ['FEDERACION'] },
  { id: 'jacura', nombre: 'Jacura', aliases: ['JACURA'] },
  {
    id: 'jose_laurencio_silva',
    nombre: 'José Laurencio Silva',
    aliases: ['JOSE LAURENCIO SILVA', 'SILVA', 'TUCACAS'],
  },
  { id: 'los_taques', nombre: 'Los Taques', aliases: ['LOS TAQUES', 'TAQUES'] },
  { id: 'mauroa', nombre: 'Mauroa', aliases: ['MAUROA', 'MENE DE MAUROA'] },
  { id: 'miranda', nombre: 'Miranda', aliases: ['MIRANDA', 'CORO'] },
  {
    id: 'monsenor_iturriza',
    nombre: 'Monseñor Iturriza',
    aliases: ['MONSENOR ITURRIZA', 'ITURRIZA', 'CHICHIRIVICHE'],
  },
  { id: 'palmasola', nombre: 'Palmasola', aliases: ['PALMASOLA'] },
  { id: 'petit', nombre: 'Petit', aliases: ['PETIT'] },
  { id: 'piritu', nombre: 'Píritu', aliases: ['PIRITU'] },
  { id: 'san_francisco', nombre: 'San Francisco', aliases: ['SAN FRANCISCO'] },
  { id: 'sucre', nombre: 'Sucre', aliases: ['SUCRE'] },
  { id: 'tocopero', nombre: 'Tocópero', aliases: ['TOCOPERO'] },
  { id: 'union', nombre: 'Unión', aliases: ['UNION'] },
  { id: 'urumaco', nombre: 'Urumaco', aliases: ['URUMACO'] },
  { id: 'zamora', nombre: 'Zamora', aliases: ['ZAMORA', 'CUMAREBO'] },
];

export function matchTrujilloMunicipality(rawName: string): { id: string; nombre: string } | null {
  const norm = normalizeUpper(rawName);
  if (!norm || norm.includes('TOTAL GENERAL')) return null;

  for (const m of CANONICAL_MUNICIPALITIES) {
    for (const alias of m.aliases) {
      if (norm === alias) return { id: m.id, nombre: m.nombre };
    }
  }
  for (const m of CANONICAL_MUNICIPALITIES) {
    for (const alias of m.aliases) {
      if (norm.includes(alias)) return { id: m.id, nombre: m.nombre };
    }
  }
  return null;
}

const INDICATOR_MATCHERS: Array<{ key: OvsCrimeKey; patterns: string[] }> = [
  { key: 'homicidio', patterns: ['VICTIMA DE HOMICIDIO', 'HOMICIDIO'] },
  { key: 'lesionesPersonales', patterns: ['LESIONES PERSONALES'] },
  { key: 'hurtoVehiculo', patterns: ['HURTO DE VEHICULO'] },
  { key: 'hurto', patterns: ['HURTO'] },
  { key: 'roboVehiculo', patterns: ['ROBO DE VEHICULO'] },
  { key: 'robo', patterns: ['ROBO'] },
  { key: 'secuestro', patterns: ['SECUESTRO'] },
  { key: 'violacion', patterns: ['VIOLACION'] },
  { key: 'violenciaFisica', patterns: ['VIOLENCIA FISICA'] },
  { key: 'extorsion', patterns: ['EXTORSION'] },
  { key: 'delitosInformaticos', patterns: ['DELITOS INFORMATICOS'] },
];

function matchCrimeIndicator(rawLabel: string): OvsCrimeKey | null {
  const norm = normalizeUpper(rawLabel);
  if (!norm || norm.includes('TOTAL GENERAL')) return null;
  for (const item of INDICATOR_MATCHERS) {
    for (const pat of item.patterns) {
      if (norm.includes(pat)) return item.key;
    }
  }
  return null;
}

function groupTokensIntoRows(tokens: PdfTextToken[], yTolerance = 4.5): VisualRow[] {
  const clean = tokens
    .map((t) => ({ ...t, str: t.str.replace(/\s+/g, ' ').trim() }))
    .filter((t) => t.str.length > 0);

  // PDF coordinates have larger y at the top of the page
  clean.sort((a, b) => b.y - a.y || a.x - b.x);

  const rows: VisualRow[] = [];
  for (const tok of clean) {
    let targetRow: VisualRow | null = null;
    for (let i = rows.length - 1; i >= 0 && i >= rows.length - 4; i -= 1) {
      if (Math.abs(rows[i].y - tok.y) <= yTolerance) {
        targetRow = rows[i];
        break;
      }
    }
    if (!targetRow) {
      rows.push({ y: tok.y, tokens: [tok], text: '' });
    } else {
      targetRow.tokens.push(tok);
    }
  }

  for (const r of rows) {
    r.tokens.sort((a, b) => a.x - b.x);
    r.text = r.tokens.map((t) => t.str).join(' ').replace(/\s+/g, ' ').trim();
  }

  return rows;
}

function getPageFullText(rows: VisualRow[]): string {
  return rows.map((r) => r.text).join('\n');
}

function parseNationalRankingPage(rows: VisualRow[]): OvsNationalRank | null {
  let rank = 0;
  let count = 0;
  let pct = 0;
  let nationalTotal = 0;

  for (const row of rows) {
    const norm = normalizeUpper(row.text);
    if (norm.includes('TOTAL GENERAL') || norm.includes('TOTAL NACIONAL')) {
      const m = row.text.match(/TOTAL\s+(?:GENERAL|NACIONAL)\s+([\d.,]+)/i);
      if (m) nationalTotal = parseEsInt(m[1]);
      continue;
    }
    if (/\bFALCON\b/.test(norm) && !norm.includes('INCIDENCIA') && !norm.includes('HOMICIDIO')) {
      // Expected: "11 FALCÓN 892 3,0%" (also supports "11. ESTADO FALCÓN 1234 3,0 %")
      const m = row.text.match(
        /(\d{1,2})[°º.\-\s]+(?:ESTADO\s+)?FALC[OÓ]N\s+([\d.,]+)\s+([\d.,]+)\s*%?/i
      );
      if (m) {
        rank = parseEsInt(m[1]);
        count = parseEsInt(m[2]);
        pct = parseEsFloat(m[3]);
      } else {
        const rev = row.text.match(
          /(?:ESTADO\s+)?FALC[OÓ]N\s+(\d{1,2})\s+([\d.,]+)\s+([\d.,]+)\s*%?/i
        );
        if (rev) {
          rank = parseEsInt(rev[1]);
          count = parseEsInt(rev[2]);
          pct = parseEsFloat(rev[3]);
        }
      }
    }
  }

  if (rank > 0) {
    return { rank, count, pct, nationalTotal };
  }
  return null;
}

function parseMultiYearPage(
  rows: VisualRow[],
  fallbackYear: number
): {
  years: [number, number, number];
  indicators: OvsMultiYearRow[];
  total: OvsMultiYearTotal;
} | null {
  let years: [number, number, number] = [fallbackYear - 2, fallbackYear - 1, fallbackYear];
  for (const row of rows) {
    const yearMatches = row.text.match(/\b(20\d{2})\b/g);
    if (yearMatches && yearMatches.length >= 3) {
      const uniq = Array.from(new Set(yearMatches.map((y) => Number.parseInt(y, 10)))).sort(
        (a, b) => a - b
      );
      if (uniq.length >= 3) {
        years = [uniq[0], uniq[1], uniq[2]];
        break;
      }
    }
  }

  const byKey = new Map<OvsCrimeKey, OvsMultiYearRow>();
  let total: OvsMultiYearTotal | null = null;

  for (const row of rows) {
    const norm = normalizeUpper(row.text);
    // Match 3 integers + 2 percentages (with optional +/- and %) at the end of the row
    const numMatch = row.text.match(
      /([\d.,]+)\s+([\d.,]+)\s+([\d.,]+)\s+([+-]?[\d.,]+)\s*%?\s+([+-]?[\d.,]+)\s*%?\s*$/
    );
    if (!numMatch) continue;

    const y0 = parseEsInt(numMatch[1]);
    const y1 = parseEsInt(numMatch[2]);
    const y2 = parseEsInt(numMatch[3]);
    const varY0vsY2 = parseEsFloat(numMatch[4]);
    const varY1vsY2 = parseEsFloat(numMatch[5]);

    if (norm.includes('TOTAL GENERAL')) {
      total = { y0, y1, y2, varY0vsY2, varY1vsY2 };
      continue;
    }

    const labelPart = row.text.slice(0, numMatch.index).trim();
    const key = matchCrimeIndicator(labelPart);
    if (key) {
      byKey.set(key, {
        key,
        label: OVS_CRIME_LABELS[key],
        y0,
        y1,
        y2,
        varY0vsY2,
        varY1vsY2,
      });
    }
  }

  if (byKey.size < 6) return null;

  const indicators = OVS_CRIME_ORDER.map(
    (key) =>
      byKey.get(key) ?? {
        key,
        label: OVS_CRIME_LABELS[key],
        y0: 0,
        y1: 0,
        y2: 0,
        varY0vsY2: 0,
        varY1vsY2: 0,
      }
  );

  if (!total) {
    const y0 = indicators.reduce((s, r) => s + r.y0, 0);
    const y1 = indicators.reduce((s, r) => s + r.y1, 0);
    const y2 = indicators.reduce((s, r) => s + r.y2, 0);
    total = {
      y0,
      y1,
      y2,
      varY0vsY2: y0 > 0 ? Number((((y2 - y0) / y0) * 100).toFixed(1)) : 0,
      varY1vsY2: y1 > 0 ? Number((((y2 - y1) / y1) * 100).toFixed(1)) : 0,
    };
  }

  return { years, indicators, total };
}

function expandCompositeRowTokens(rowTokens: PdfTextToken[]): PdfTextToken[] {
  const expanded: PdfTextToken[] = [];
  for (const tok of rowTokens) {
    const parts = tok.str.split(/\s+/).filter(Boolean);
    const hasNumPart = parts.some((p) => /^(?:\d{1,3}(?:[.,]\d{3})+|\d{1,6}|[-–—])$/.test(p));
    if (parts.length > 1 && hasNumPart) {
      const totalChars = tok.str.length || 1;
      let cursor = 0;
      for (const part of parts) {
        const idx = tok.str.indexOf(part, cursor);
        const rel = idx >= 0 ? idx / totalChars : cursor / totalChars;
        const partWidth = (part.length / totalChars) * tok.width;
        expanded.push({
          str: part,
          x: tok.x + rel * tok.width,
          y: tok.y,
          width: partWidth,
        });
        cursor = (idx >= 0 ? idx : cursor) + part.length;
      }
    } else {
      expanded.push(tok);
    }
  }
  return expanded;
}

function isIntCellToken(str: string): boolean {
  return /^(?:\d{1,3}(?:[.,]\d{3})+|\d{1,6}|[-–—])$/.test(str.trim());
}

function parseMunicipalitiesPage(tokens: PdfTextToken[], rows: VisualRow[]): OvsMunicipalityRow[] {
  // Find numeric rows that have >= 12 integer tokens (11 crimes + total, optionally preceded by a rank #)
  const numericRows: Array<{
    y: number;
    firstNumX: number;
    nums: number[];
    inlinePrefix: string;
  }> = [];

  for (const row of rows) {
    const norm = normalizeUpper(row.text);
    if (norm.includes('TOTAL GENERAL')) continue;

    const expandedTokens = expandCompositeRowTokens(row.tokens);
    const intTokens = expandedTokens.filter((t) => isIntCellToken(t.str));
    if (intTokens.length >= 12) {
      // Take the last 12 numeric cells in case column 0 is a row rank (1..25)
      const dataTokens = intTokens.slice(-12);
      const firstNumX = dataTokens[0].x;
      const inlinePrefix = expandedTokens
        .filter((t) => t.x < firstNumX - 4 && !/^\d{1,2}[°º.]?$/.test(t.str.trim()))
        .map((t) => t.str)
        .join(' ')
        .trim();
      numericRows.push({
        y: row.y,
        firstNumX,
        nums: dataTokens.map((t) => parseEsInt(t.str)),
        inlinePrefix,
      });
    }
  }

  if (numericRows.length === 0) return [];

  // Sort numeric rows top to bottom (y descending)
  numericRows.sort((a, b) => b.y - a.y);

  // Left-column text tokens (to recover 2-line wrapped municipality names)
  const minFirstNumX = Math.min(...numericRows.map((r) => r.firstNumX));
  const leftTokens = tokens
    .filter((t) => t.x < minFirstNumX - 6 && !/^\d+[°º.]?$/.test(t.str.trim()))
    .filter((t) => {
      const u = normalizeUpper(t.str);
      return (
        u.length > 0 &&
        !u.includes('MUNICIPIOS') &&
        !u.includes('INCIDENCIA') &&
        !u.includes('ACUMULADO') &&
        !u.includes('TOTAL GENERAL') &&
        !u.includes('HOMICIDIO') &&
        !u.includes('LESIONES')
      );
    });

  const parsedMap = new Map<string, OvsMunicipalityRow>();

  for (let idx = 0; idx < numericRows.length; idx += 1) {
    const nr = numericRows[idx];
    const prevY = idx > 0 ? numericRows[idx - 1].y : nr.y + 40;
    const nextY = idx < numericRows.length - 1 ? numericRows[idx + 1].y : nr.y - 40;
    const upperBound = (nr.y + prevY) / 2;
    const lowerBound = (nr.y + nextY) / 2;

    let candidateName = nr.inlinePrefix;
    let matched = matchTrujilloMunicipality(candidateName);

    if (!matched) {
      const nearby = leftTokens
        .filter((t) => t.y <= upperBound && t.y >= lowerBound && Math.abs(t.y - nr.y) <= 22)
        .sort((a, b) => b.y - a.y || a.x - b.x);
      candidateName = nearby.map((t) => t.str).join(' ').replace(/\s+/g, ' ').trim();
      matched = matchTrujilloMunicipality(candidateName);
    }

    if (!matched) continue;

    const [
      homicidio,
      lesionesPersonales,
      hurto,
      hurtoVehiculo,
      robo,
      roboVehiculo,
      secuestro,
      violacion,
      violenciaFisica,
      extorsion,
      delitosInformaticos,
      total,
    ] = nr.nums;

    parsedMap.set(matched.id, {
      municipioId: matched.id,
      municipio: matched.nombre,
      homicidio,
      lesionesPersonales,
      hurto,
      hurtoVehiculo,
      robo,
      roboVehiculo,
      secuestro,
      violacion,
      violenciaFisica,
      extorsion,
      delitosInformaticos,
      total,
    });
  }

  return Array.from(parsedMap.values()).sort((a, b) => b.total - a.total);
}

function parseWeeklyComparisonPage(rows: VisualRow[]): {
  kind: 'yoy' | 'wow';
  block: OvsWeeklyComparisonBlock;
} | null {
  const fullText = getPageFullText(rows);
  const semMatches = Array.from(fullText.matchAll(/SEM(?:ANA)?[_\-\s.]+(\d{1,2})[_\-\s./]+(20\d{2})/gi));
  if (semMatches.length < 2) return null;

  // Deduplicate keeping order
  const uniqueSems: Array<{ label: string; week: number; year: number }> = [];
  for (const m of semMatches) {
    const wk = Number.parseInt(m[1], 10);
    const yr = Number.parseInt(m[2], 10);
    if (wk < 1 || wk > 53) continue;
    const label = `SEM_${String(wk).padStart(2, '0')}_${yr}`;
    if (!uniqueSems.some((s) => s.label === label)) {
      uniqueSems.push({
        label,
        week: wk,
        year: yr,
      });
    }
  }
  if (uniqueSems.length < 2) return null;

  // Sort chronologically so prev is older and curr is newer
  uniqueSems.sort((a, b) => a.year - b.year || a.week - b.week);
  const prevSem = uniqueSems[0];
  const currSem = uniqueSems[uniqueSems.length - 1];

  const captionRow = rows.find((r) =>
    /SEM(?:ANA)?[_\-\s.]+\d{1,2}[_\-\s./]+20\d{2}.*VS\.?\s*SEM(?:ANA)?[_\-\s.]+\d{1,2}[_\-\s./]+20\d{2}/i.test(
      r.text
    )
  );
  const caption = captionRow ? captionRow.text.trim() : `${prevSem.label} VS. ${currSem.label}`;

  // YoY when same week number in previous year (e.g. SEM_47_2025 vs SEM_47_2026)
  // WoW when consecutive weeks (including SEM_52_2026 vs SEM_01_2027)
  const isYoY = prevSem.year < currSem.year && prevSem.week === currSem.week;

  const byKey = new Map<OvsCrimeKey, OvsWeeklyComparisonRow>();
  let total: { prev: number; curr: number; varPct: number; diffAbs: number } | null = null;

  for (const row of rows) {
    const norm = normalizeUpper(row.text);
    const m = row.text.match(
      /([\d.,]+)\s+([\d.,]+)\s+([+-]?[\d.,]+)(\s*%?)\s+([+-]?[\d.,]+)(\s*%?)\s*$/
    );
    if (!m) continue;

    const prev = parseEsInt(m[1]);
    const curr = parseEsInt(m[2]);
    // Support either (varPct%, diffAbs) or (diffAbs, varPct%)
    const fourthIsPct = m[6].includes('%') && !m[4].includes('%');
    const varPct = parseEsFloat(fourthIsPct ? m[5] : m[3]);
    const diffAbs = parseEsInt(fourthIsPct ? m[3] : m[5]);

    if (norm.includes('TOTAL GENERAL')) {
      total = { prev, curr, varPct, diffAbs };
      continue;
    }

    const labelPart = row.text.slice(0, m.index).trim();
    const key = matchCrimeIndicator(labelPart);
    if (key) {
      byKey.set(key, {
        key,
        label: OVS_CRIME_LABELS[key],
        prev,
        curr,
        varPct,
        diffAbs,
      });
    }
  }

  if (byKey.size < 6) return null;

  const outRows = OVS_CRIME_ORDER.map(
    (key) =>
      byKey.get(key) ?? {
        key,
        label: OVS_CRIME_LABELS[key],
        prev: 0,
        curr: 0,
        varPct: 0,
        diffAbs: 0,
      }
  );

  if (!total) {
    const prev = outRows.reduce((s, r) => s + r.prev, 0);
    const curr = outRows.reduce((s, r) => s + r.curr, 0);
    total = {
      prev,
      curr,
      varPct: prev > 0 ? Number((((curr - prev) / prev) * 100).toFixed(1)) : curr > 0 ? 100 : 0,
      diffAbs: curr - prev,
    };
  }

  return {
    kind: isYoY ? 'yoy' : 'wow',
    block: {
      prevLabel: prevSem.label,
      currLabel: currSem.label,
      caption: caption.slice(0, 160),
      rows: outRows,
      total,
    },
  };
}

function detectCuadranteCrimeFromTitle(titleNorm: string): {
  crimeKey: OvsMetricFilterKey;
  crimeLabel: string;
} {
  if (titleNorm.includes('DELITO DE HOMICIDIO')) {
    return { crimeKey: 'homicidio', crimeLabel: 'Homicidio' };
  }
  if (titleNorm.includes('LESIONES PERSONALES')) {
    return { crimeKey: 'lesionesPersonales', crimeLabel: 'Lesiones Personales' };
  }
  if (titleNorm.includes('HURTO DE VEHICULO')) {
    return { crimeKey: 'hurtoVehiculo', crimeLabel: 'Hurto de Vehículo' };
  }
  if (titleNorm.includes('DELITO DE HURTO')) {
    return { crimeKey: 'hurto', crimeLabel: 'Hurto' };
  }
  if (titleNorm.includes('ROBO DE VEHICULO')) {
    return { crimeKey: 'roboVehiculo', crimeLabel: 'Robo de Vehículo' };
  }
  if (titleNorm.includes('DELITO DE ROBO')) {
    return { crimeKey: 'robo', crimeLabel: 'Robo' };
  }
  if (titleNorm.includes('SECUESTRO')) {
    return { crimeKey: 'secuestro', crimeLabel: 'Secuestro' };
  }
  if (titleNorm.includes('VIOLACION')) {
    return { crimeKey: 'violacion', crimeLabel: 'Violación' };
  }
  if (titleNorm.includes('VIOLENCIA FISICA')) {
    return { crimeKey: 'violenciaFisica', crimeLabel: 'Violencia Física' };
  }
  if (titleNorm.includes('EXTORSION')) {
    return { crimeKey: 'extorsion', crimeLabel: 'Extorsión' };
  }
  if (titleNorm.includes('DELITOS INFORMATICOS')) {
    return { crimeKey: 'delitosInformaticos', crimeLabel: 'Delitos Informáticos' };
  }
  return { crimeKey: 'total', crimeLabel: 'Incidencia Delictiva General' };
}

function parseCuadranteTablePage(
  rows: VisualRow[],
  fallbackYear: number
): {
  prevYear: number;
  currYear: number;
  table: OvsCuadranteTable;
} | null {
  const fullText = getPageFullText(rows);
  const fullNorm = normalizeUpper(fullText);

  // Extract crime category from page heading
  const titleRow = rows.find((r) => normalizeUpper(r.text).includes('CUADRANTES DE MAYOR REGISTRO'));
  const titleNorm = normalizeUpper(titleRow?.text || fullNorm);
  const { crimeKey, crimeLabel } = detectCuadranteCrimeFromTitle(titleNorm);

  // Find table header row with MUNICIPIO, PARROQUIA, CUADRANTE
  const headerRow = rows.find((r) => {
    const n = normalizeUpper(r.text);
    return n.includes('MUNICIPIO') && n.includes('PARROQUIA') && n.includes('CUADRANTE');
  });
  if (!headerRow) return null;

  let prevYear = fallbackYear - 1;
  let currYear = fallbackYear;
  const headerYears = headerRow.text.match(/\b(20\d{2})\b/g);
  if (headerYears && headerYears.length >= 2) {
    const sorted = Array.from(new Set(headerYears.map((y) => Number.parseInt(y, 10)))).sort(
      (a, b) => a - b
    );
    if (sorted.length >= 2) {
      prevYear = sorted[0];
      currYear = sorted[sorted.length - 1];
    }
  }

  // Locate column X-anchors from header tokens
  const findHeaderX = (needle: string): number | null => {
    const tok = headerRow.tokens.find((t) => normalizeUpper(t.str).includes(needle));
    return tok ? tok.x + tok.width / 2 : null;
  };

  const xNum = findHeaderX('N') ?? 100;
  const xMun = findHeaderX('MUNICIPIO') ?? 200;
  const xPar = findHeaderX('PARROQUIA') ?? 360;
  const xCua = findHeaderX('CUADRANTE') ?? 500;
  const xPrev = findHeaderX(String(prevYear)) ?? 600;

  // Midpoint boundaries between columns
  const splitNumMun = (xNum + xMun) / 2;
  const splitMunPar = (xMun + xPar) / 2;
  const splitParCua = (xPar + xCua) / 2;
  const splitCuaPrev = (xCua + xPrev) / 2;

  const parsedRows: OvsCuadranteRow[] = [];

  for (const row of rows) {
    if (row.y >= headerRow.y - 2) continue; // only rows below table header

    // Data rows end with: prevCount currCount varPct%
    const tailMatch = row.text.match(/(\d+)\s+(\d+)\s+(-?[\d.,]+)\s*%\s*$/);
    if (!tailMatch) continue;

    // First token must be rank integer 1..30
    const firstTok = row.tokens[0];
    if (!firstTok || !/^\d{1,2}$/.test(firstTok.str)) continue;
    const rank = Number.parseInt(firstTok.str, 10);
    if (rank < 1 || rank > 30) continue;

    const prevCount = parseEsInt(tailMatch[1]);
    const currCount = parseEsInt(tailMatch[2]);
    const varPct = parseEsFloat(tailMatch[3]);

    // Assign text tokens before the numeric columns to Municipio / Parroquia / Cuadrante using X-centers
    const munParts: string[] = [];
    const parParts: string[] = [];
    const cuaParts: string[] = [];

    for (let i = 1; i < row.tokens.length; i += 1) {
      const tok = row.tokens[i];
      const cx = tok.x + tok.width / 2;
      if (cx >= splitCuaPrev) continue; // numeric tail columns
      if (cx < splitNumMun) continue;
      if (cx < splitMunPar) {
        munParts.push(tok.str);
      } else if (cx < splitParCua) {
        parParts.push(tok.str);
      } else {
        cuaParts.push(tok.str);
      }
    }

    const rawMun = munParts.join(' ').replace(/\s+/g, ' ').trim();
    const rawPar = parParts.join(' ').replace(/\s+/g, ' ').trim();
    const rawCua = cuaParts.join(' ').replace(/\s+/g, ' ').trim();
    if (!rawMun || !rawCua) continue;

    const matchedMun = matchTrujilloMunicipality(rawMun);

    parsedRows.push({
      rank,
      municipio: matchedMun ? matchedMun.nombre : toTitleCaseEs(rawMun),
      parroquia: toTitleCaseEs(rawPar || rawMun),
      cuadrante: rawCua.toUpperCase(),
      prevYear: prevCount,
      currYear: currCount,
      varPct,
    });
  }

  if (parsedRows.length === 0) return null;

  // Capture bottom narrative sentence ("En FALCÓN el cuadrante con mayor incidencia...")
  const highlightStartIdx = rows.findIndex(
    (r) => r.y < headerRow.y && /^En\s+FALC[OÓ]N/i.test(r.text)
  );
  let highlight = '';
  if (highlightStartIdx >= 0) {
    const startY = rows[highlightStartIdx].y;
    const parts: string[] = [rows[highlightStartIdx].text];
    for (let i = highlightStartIdx + 1; i < rows.length; i += 1) {
      const candidate = rows[i];
      if (startY - candidate.y > 42) break;
      const trimmed = candidate.text.trim();
      if (!trimmed || /^\d{1,3}$/.test(trimmed)) continue;
      if (/^Tabla\s+\d+/i.test(trimmed) || /^COMPARACI/i.test(trimmed)) continue;
      parts.push(trimmed);
    }
    highlight = parts.join(' ').replace(/\s+/g, ' ').trim().slice(0, 260);
  }

  parsedRows.sort((a, b) => a.rank - b.rank);

  return {
    prevYear,
    currYear,
    table: {
      crimeKey,
      crimeLabel,
      highlight,
      rows: parsedRows.slice(0, 25),
    },
  };
}

function parseCharacterizationPage(rows: VisualRow[]): OvsCharacterizationGroup[] {
  const fullText = getPageFullText(rows);
  const norm = normalizeUpper(fullText);
  if (
    !norm.includes('CARACTERIZACION') &&
    !norm.includes('RANGO DE HORA') &&
    !norm.includes('ARMA UTILIZADA') &&
    !norm.includes('ARMA O MEDIO') &&
    !norm.includes('SITIO DEL SUCESO') &&
    !norm.includes('CATEGORIZACION DE REFERENCIAS')
  ) {
    return [];
  }

  // Extract percentage items like "DOMINGO 100%" or "VÍA PÚBLICA 50%"
  const items: Array<{ label: string; pct: number }> = [];
  for (const row of rows) {
    const matches = Array.from(
      row.text.matchAll(/([A-ZÁÉÍÓÚÑ0-9:./\-\s]{3,40}?)\s+(\d{1,3}(?:[.,]\d+)?)\s*%/gi)
    );
    for (const m of matches) {
      const label = m[1].trim();
      const pct = parseEsFloat(m[2]);
      const u = normalizeUpper(label);
      if (
        label.length >= 3 &&
        pct > 0 &&
        pct <= 100 &&
        !u.includes('TOTAL') &&
        !u.includes('FALCON') &&
        !u.includes('VAR')
      ) {
        items.push({ label: toTitleCaseEs(label).slice(0, 60), pct });
      }
    }
  }

  if (items.length === 0) return [];

  // Caption is placed at the bottom of OVS characterization slides ("CARACTERIZACIÓN ...")
  const captionLines = rows
    .filter((r) => r.y < 60 && !/^\d{1,3}$/.test(r.text.trim()))
    .map((r) => r.text.trim());
  const rawCaption = captionLines.join(' ').replace(/\s*SEM_\d{1,2}_\d{4}\s*/gi, '').trim();
  const normCaption = normalizeUpper(rawCaption);

  const category = norm.includes('CATEGORIZACION DE REFERENCIAS')
    ? 'Sitio del Suceso'
    : normCaption.includes('RANGOS DE HORA')
      ? 'Rangos de Hora (Vehículo)'
      : normCaption.includes('DELITO DE HOMICIDIO') || norm.includes('ARMA UTILIZADA')
        ? 'Homicidio'
        : norm.includes('VEHICULO')
          ? 'Hurto / Robo de Vehículo'
          : 'Caracterización Semanal';

  const cleanTitle = rawCaption
    ? toTitleCaseEs(rawCaption).replace(/\s+-\s*$/, '').slice(0, 90)
    : category;

  return [
    {
      category,
      title: cleanTitle,
      items: items.slice(0, 10),
    },
  ];
}

export function parseOvsExtractedPages(
  pages: PdfExtractedPage[],
  sourceFileName: string
): OvsParseResult {
  const warnings: string[] = [];

  let year = new Date().getFullYear();
  let weekNumber = 1;
  let weekLabel = '';
  let dateRange = '';
  let accumulatedRange = '';

  let nationalGeneral: OvsNationalRank | null = null;
  let nationalHomicide: OvsNationalRank | null = null;
  let comparisonYears: [number, number, number] = [year - 2, year - 1, year];
  let multiYearIndicators: OvsMultiYearRow[] = [];
  let multiYearTotal: OvsMultiYearTotal | null = null;
  let municipalities: OvsMunicipalityRow[] = [];
  const municipalitiesMap = new Map<string, OvsMunicipalityRow>();
  let weeklyYoY: OvsWeeklyComparisonBlock | null = null;
  let weeklyWoW: OvsWeeklyComparisonBlock | null = null;
  const characterization: OvsCharacterizationGroup[] = [];
  let cuadrantePrevYear = year - 1;
  let cuadranteCurrYear = year;
  const cuadranteTablesMap = new Map<OvsMetricFilterKey, OvsCuadranteTable>();

  const pageRowsList = pages.map((p) => ({
    pageNumber: p.pageNumber,
    tokens: p.tokens,
    rows: groupTokensIntoRows(p.tokens),
  }));

  // Pass 1: Extract Week Label, Year, Date Range, Accumulated Range
  for (const p of pageRowsList) {
    const text = getPageFullText(p.rows);
    if (!weekLabel) {
      const semMatch = text.match(/SEM(?:ANA)?[_\-\s.]+(\d{1,2})[_\-\s./]+(20\d{2})/i);
      if (semMatch) {
        const wk = Number.parseInt(semMatch[1], 10);
        const yr = Number.parseInt(semMatch[2], 10);
        if (wk >= 1 && wk <= 53) {
          weekNumber = wk;
          year = yr;
          weekLabel = `SEM_${String(weekNumber).padStart(2, '0')}_${year}`;
        }
      }
    }
    if (!dateRange) {
      const rangeMatch = text.match(
        /\(?\s*((?:LUN|MAR|MIE|MIÉ|JUE|VIE|SAB|SÁB|DOM)\s+\d{1,2}[A-Z]{3}\d{2}\s+AL\s+(?:LUN|MAR|MIE|MIÉ|JUE|VIE|SAB|SÁB|DOM)\s+\d{1,2}[A-Z]{3}\d{2})\s*\)?/i
      );
      if (rangeMatch) {
        dateRange = rangeMatch[1].toUpperCase().replace(/\s+/g, ' ').trim();
      }
    }
    if (!accumulatedRange) {
      const accMatch = text.match(/ACUMULADO\s+([0-9A-Z\s]+?HASTA\s+[0-9A-Z]+)/i);
      if (accMatch) {
        accumulatedRange = accMatch[1].toUpperCase().replace(/\s+/g, ' ').trim();
      }
    }
  }

  // Fallback from file name or cover "SEMANA XX" text if cover SEM_XX_YYYY didn't match
  if (!weekLabel) {
    const fnMatch = sourceFileName.match(/SEM(?:ANA)?[_\-\s.]*(\d{1,2})[_\-\s./]*(20\d{2})?/i);
    if (fnMatch) {
      const wk = Number.parseInt(fnMatch[1], 10);
      if (wk >= 1 && wk <= 53) {
        weekNumber = wk;
        if (fnMatch[2]) year = Number.parseInt(fnMatch[2], 10);
        weekLabel = `SEM_${String(weekNumber).padStart(2, '0')}_${year}`;
      }
    }
  }
  if (!weekLabel && pageRowsList.length > 0) {
    const coverText = getPageFullText(pageRowsList[0].rows);
    const covSem = coverText.match(/SEMANA\s*(?:N[°º.]?\s*)?(\d{1,2})\b/i);
    const covYr = coverText.match(/\b(20\d{2})\b/);
    if (covSem) {
      const wk = Number.parseInt(covSem[1], 10);
      if (wk >= 1 && wk <= 53) {
        weekNumber = wk;
        if (covYr) year = Number.parseInt(covYr[1], 10);
        weekLabel = `SEM_${String(weekNumber).padStart(2, '0')}_${year}`;
      }
    }
  }
  if (!weekLabel) {
    warnings.push(
      'No se detectó automáticamente el código SEM_XX_YYYY en la portada; verifica el año y número de semana antes de guardar.'
    );
    weekLabel = `SEM_${String(weekNumber).padStart(2, '0')}_${year}`;
  }

  comparisonYears = [year - 2, year - 1, year];
  cuadrantePrevYear = year - 1;
  cuadranteCurrYear = year;

  // Pass 2: Dynamically classify and parse each page by its headers/content
  for (const p of pageRowsList) {
    const fullText = getPageFullText(p.rows);
    const norm = normalizeUpper(fullText);

    // 1. National General Ranking
    if (
      !nationalGeneral &&
      (norm.includes('POSICION DE ENTIDADES POR INCIDENCIA DELICTIVA') ||
        (norm.includes('ENTIDADES') && norm.includes('INCIDENCIA DELICTIVA')))
    ) {
      nationalGeneral = parseNationalRankingPage(p.rows);
      if (!nationalGeneral) {
        nationalGeneral = parseNationalRankingPage(groupTokensIntoRows(p.tokens, 6.5));
      }
      continue;
    }

    // 2. National Homicide Ranking
    if (
      !nationalHomicide &&
      (norm.includes('POSICION DE ENTIDADES POR EL DELITO DE HOMICIDIO') ||
        (norm.includes('ENTIDADES') && norm.includes('HOMICIDIO')))
    ) {
      nationalHomicide = parseNationalRankingPage(p.rows);
      if (!nationalHomicide) {
        nationalHomicide = parseNationalRankingPage(groupTokensIntoRows(p.tokens, 6.5));
      }
      continue;
    }

    // 3. Multi-Year 3-year comparison table (e.g. 2024-2025-2026 or 2025-2026-2027)
    if (
      multiYearIndicators.length === 0 &&
      norm.includes('INDICADORES DE SEGURIDAD') &&
      (norm.includes('VAR%') || norm.includes('VARIACION')) &&
      !norm.includes('DIFERENCIA EN PUNTOS')
    ) {
      const parsed = parseMultiYearPage(p.rows, year);
      if (parsed) {
        comparisonYears = parsed.years;
        multiYearIndicators = parsed.indicators;
        multiYearTotal = parsed.total;
        continue;
      }
    }

    // 4. 25 Municipalities × 11 Crimes Matrix (supports multi-page tables)
    if (
      (norm.includes('ACUMULADO POR MUNICIPIO') ||
        norm.includes('INCIDENCIA DELICTIVA POR MUNICIPIO') ||
        norm.includes('DELITOS POR MUNICIPIO') ||
        norm.includes('MUNICIPIOS')) &&
      norm.includes('HOMICIDIO') &&
      (norm.includes('DELITOS') || norm.includes('LESIONES') || norm.includes('HURTO'))
    ) {
      const parsedMunis = parseMunicipalitiesPage(p.tokens, p.rows);
      if (parsedMunis.length > 0) {
        for (const m of parsedMunis) {
          municipalitiesMap.set(m.municipioId, m);
        }
        continue;
      }
    }

    // 5. Weekly Comparisons (YoY and WoW)
    if (
      (norm.includes('INDICADORES DE SEGURIDAD') || norm.includes('COMPARATIVO') || norm.includes('COMPARACION')) &&
      (norm.includes('DIFERENCIA') || norm.includes('VARIACION') || norm.includes('VAR%')) &&
      /SEM(?:ANA)?[_\-\s.]+\d{1,2}[_\-\s./]+20\d{2}/i.test(fullText)
    ) {
      const parsedComp = parseWeeklyComparisonPage(p.rows);
      if (parsedComp) {
        if (parsedComp.kind === 'yoy' && !weeklyYoY) {
          weeklyYoY = parsedComp.block;
        } else if (parsedComp.kind === 'wow' && !weeklyWoW) {
          weeklyWoW = parsedComp.block;
        }
        continue;
      }
    }

    // 6. Priority Cuadrantes de Paz tables (Tablas 2–11)
    if (norm.includes('CUADRANTES DE MAYOR REGISTRO')) {
      const parsedQuad = parseCuadranteTablePage(p.rows, year);
      if (parsedQuad && !cuadranteTablesMap.has(parsedQuad.table.crimeKey)) {
        cuadrantePrevYear = parsedQuad.prevYear;
        cuadranteCurrYear = parsedQuad.currYear;
        cuadranteTablesMap.set(parsedQuad.table.crimeKey, parsedQuad.table);
        continue;
      }
    }

    // 7. Optional Weekly Characterization slides (present on weeks with homicides/vehicle thefts)
    if (
      norm.includes('CARACTERIZACION') ||
      norm.includes('RANGO DE HORA') ||
      norm.includes('ARMA O MEDIO')
    ) {
      const groups = parseCharacterizationPage(p.rows);
      for (const g of groups) {
        if (characterization.length < 10) characterization.push(g);
      }
    }
  }

  municipalities = Array.from(municipalitiesMap.values()).sort((a, b) => b.total - a.total);

  // Build safe defaults & consistency warnings
  if (!nationalGeneral) {
    warnings.push('No se encontró la lámina de Posición Nacional por Incidencia Delictiva.');
    nationalGeneral = {
      rank: 0,
      count: multiYearTotal?.y2 ?? 0,
      pct: 0,
      nationalTotal: 0,
    };
  }
  if (!nationalHomicide) {
    warnings.push('No se encontró la lámina de Posición Nacional por Homicidio.');
    const homRow = multiYearIndicators.find((r) => r.key === 'homicidio');
    nationalHomicide = {
      rank: 0,
      count: homRow?.y2 ?? 0,
      pct: 0,
      nationalTotal: 0,
    };
  }
  if (multiYearIndicators.length === 0) {
    warnings.push('No se detectó la tabla comparativa multianual de los 11 indicadores.');
    multiYearIndicators = OVS_CRIME_ORDER.map((key) => ({
      key,
      label: OVS_CRIME_LABELS[key],
      y0: 0,
      y1: 0,
      y2: 0,
      varY0vsY2: 0,
      varY1vsY2: 0,
    }));
  }
  if (!multiYearTotal) {
    multiYearTotal = { y0: 0, y1: 0, y2: 0, varY0vsY2: 0, varY1vsY2: 0 };
  }
  if (municipalities.length < 25) {
    warnings.push(
      `Se extrajeron ${municipalities.length}/25 municipios en la matriz municipal.`
    );
  }

  const emptyWeeklyBlock = (prevLabel: string, currLabel: string): OvsWeeklyComparisonBlock => ({
    prevLabel,
    currLabel,
    caption: `${prevLabel} VS. ${currLabel}`,
    rows: OVS_CRIME_ORDER.map((key) => ({
      key,
      label: OVS_CRIME_LABELS[key],
      prev: 0,
      curr: 0,
      varPct: 0,
      diffAbs: 0,
    })),
    total: { prev: 0, curr: 0, varPct: 0, diffAbs: 0 },
  });

  if (!weeklyYoY) {
    warnings.push('No se encontró el comparativo semanal interanual (misma semana año anterior).');
    weeklyYoY = emptyWeeklyBlock(
      `SEM_${String(weekNumber).padStart(2, '0')}_${year - 1}`,
      weekLabel
    );
  }
  if (!weeklyWoW) {
    warnings.push('No se encontró el comparativo respecto a la semana inmediata anterior.');
    const prevWk = weekNumber > 1 ? weekNumber - 1 : 52;
    const prevYr = weekNumber > 1 ? year : year - 1;
    weeklyWoW = emptyWeeklyBlock(
      `SEM_${String(prevWk).padStart(2, '0')}_${prevYr}`,
      weekLabel
    );
  }

  // Order Cuadrante tables cleanly: General first, then OVS_CRIME_ORDER
  const tableOrder: OvsMetricFilterKey[] = ['total', ...OVS_CRIME_ORDER];
  const cuadranteTables = tableOrder
    .map((k) => cuadranteTablesMap.get(k))
    .filter((t): t is OvsCuadranteTable => Boolean(t));

  const id = `${year}_SEM_${String(weekNumber).padStart(2, '0')}`;

  return {
    report: {
      id,
      year,
      weekNumber,
      weekLabel,
      dateRange: (dateRange || `SEMANA ${weekNumber} — AÑO ${year}`).slice(0, 120),
      accumulatedRange: (accumulatedRange || `01ENE${String(year).slice(-2)} AL CIERRE SEM ${weekNumber}`).slice(0, 120),
      sourceFileName: sourceFileName.slice(0, 140),
      nationalGeneral,
      nationalHomicide,
      comparisonYears,
      multiYearIndicators,
      multiYearTotal,
      municipalities,
      weeklyYoY,
      weeklyWoW,
      characterization,
      cuadrantePrevYear,
      cuadranteCurrYear,
      cuadranteTables,
    },
    warnings,
    pagesScanned: pages.length,
  };
}

/**
 * 100% client-side PDF parser using pdfjs-dist (no server upload, no AI API calls).
 */
export async function parseOvsPdfFile(file: File): Promise<OvsParseResult> {
  const buffer = await file.arrayBuffer();
  const pdfjs = await import('pdfjs-dist');
  const workerModule = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
  pdfjs.GlobalWorkerOptions.workerSrc = workerModule.default;

  const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;

  const pages: PdfExtractedPage[] = [];
  try {
    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
      const page = await pdf.getPage(pageNum);
      const textContent = await page.getTextContent();
      const tokens: PdfTextToken[] = [];
      for (const item of textContent.items) {
        if ('str' in item && typeof item.str === 'string' && item.str.trim()) {
          const tx = Array.isArray(item.transform) ? item.transform : [1, 0, 0, 1, 0, 0];
          tokens.push({
            str: item.str,
            x: Number(tx[4]) || 0,
            y: Number(tx[5]) || 0,
            width: typeof item.width === 'number' ? item.width : 0,
          });
        }
      }
      pages.push({ pageNumber: pageNum, tokens });
    }
  } finally {
    await loadingTask.destroy();
  }

  return parseOvsExtractedPages(pages, file.name);
}

function clampInt(val: unknown, min: number, max: number, fallback = 0): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? Math.trunc(val) : fallback;
  const clamped = Math.max(min, Math.min(max, n));
  return clamped === 0 ? 0 : clamped;
}

function clampNum(val: unknown, min: number, max: number, fallback = 0): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? Number(val.toFixed(2)) : fallback;
  const clamped = Math.max(min, Math.min(max, n));
  return clamped === 0 ? 0 : clamped;
}

function cleanStr(val: unknown, maxLen: number, fallback: string): string {
  const s = typeof val === 'string' ? val.trim() : '';
  return (s || fallback).slice(0, maxLen);
}

/**
 * Guarantees that any parsed or user-edited OVS report payload strictly adheres
 * to every Firestore security rule constraint (exact keys, bounds, no -0/NaN/undefined).
 */
export function sanitizeOvsReportPayload(
  payload: OvsWeeklyReportPayload
): OvsWeeklyReportPayload {
  const year = clampInt(payload.year, 2020, 2100, new Date().getFullYear());
  const weekNumber = clampInt(payload.weekNumber, 1, 53, 1);
  const id = `${year}_SEM_${String(weekNumber).padStart(2, '0')}`;
  const weekLabel = `SEM_${String(weekNumber).padStart(2, '0')}_${year}`;

  const sanitizeRank = (r?: Partial<OvsNationalRank>): OvsNationalRank => ({
    rank: clampInt(r?.rank, 0, 30, 0),
    count: clampInt(r?.count, 0, 1000000, 0),
    pct: clampNum(r?.pct, 0, 100, 0),
    nationalTotal: clampInt(r?.nationalTotal, 0, 5000000, 0),
  });

  const sanitizeWeeklyBlock = (
    b: Partial<OvsWeeklyComparisonBlock> | undefined,
    fallbackPrev: string
  ): OvsWeeklyComparisonBlock => ({
    prevLabel: cleanStr(b?.prevLabel, 40, fallbackPrev),
    currLabel: cleanStr(b?.currLabel, 40, weekLabel),
    caption: cleanStr(b?.caption, 200, `${fallbackPrev} VS. ${weekLabel}`),
    rows: (Array.isArray(b?.rows) ? b.rows : []).slice(0, 15).map((row) => ({
      key: row.key,
      label: cleanStr(row.label, 80, String(row.key)),
      prev: clampInt(row.prev, 0, 1000000, 0),
      curr: clampInt(row.curr, 0, 1000000, 0),
      varPct: clampNum(row.varPct, -10000, 1000000, 0),
      diffAbs: clampInt(row.diffAbs, -1000000, 1000000, 0),
    })),
    total: {
      prev: clampInt(b?.total?.prev, 0, 1000000, 0),
      curr: clampInt(b?.total?.curr, 0, 1000000, 0),
      varPct: clampNum(b?.total?.varPct, -10000, 1000000, 0),
      diffAbs: clampInt(b?.total?.diffAbs, -1000000, 1000000, 0),
    },
  });

  const rawYears = Array.isArray(payload.comparisonYears) ? payload.comparisonYears : [];
  const comparisonYears: [number, number, number] = [
    clampInt(rawYears[0], 2015, 2100, year - 2),
    clampInt(rawYears[1], 2015, 2100, year - 1),
    clampInt(rawYears[2], 2015, 2100, year),
  ];

  return {
    id,
    year,
    weekNumber,
    weekLabel,
    dateRange: cleanStr(payload.dateRange, 100, `SEMANA ${weekNumber} — AÑO ${year}`),
    accumulatedRange: cleanStr(
      payload.accumulatedRange,
      100,
      `01ENE${String(year).slice(-2)} AL CIERRE SEM ${weekNumber}`
    ),
    sourceFileName: cleanStr(payload.sourceFileName, 160, `FALCON_${weekLabel}.pdf`),
    nationalGeneral: sanitizeRank(payload.nationalGeneral),
    nationalHomicide: sanitizeRank(payload.nationalHomicide),
    comparisonYears,
    multiYearIndicators: (Array.isArray(payload.multiYearIndicators)
      ? payload.multiYearIndicators
      : []
    )
      .slice(0, 15)
      .map((row) => ({
        key: row.key,
        label: cleanStr(row.label, 80, String(row.key)),
        y0: clampInt(row.y0, 0, 1000000, 0),
        y1: clampInt(row.y1, 0, 1000000, 0),
        y2: clampInt(row.y2, 0, 1000000, 0),
        varY0vsY2: clampNum(row.varY0vsY2, -10000, 1000000, 0),
        varY1vsY2: clampNum(row.varY1vsY2, -10000, 1000000, 0),
      })),
    multiYearTotal: {
      y0: clampInt(payload.multiYearTotal?.y0, 0, 1000000, 0),
      y1: clampInt(payload.multiYearTotal?.y1, 0, 1000000, 0),
      y2: clampInt(payload.multiYearTotal?.y2, 0, 1000000, 0),
      varY0vsY2: clampNum(payload.multiYearTotal?.varY0vsY2, -10000, 1000000, 0),
      varY1vsY2: clampNum(payload.multiYearTotal?.varY1vsY2, -10000, 1000000, 0),
    },
    municipalities: (Array.isArray(payload.municipalities) ? payload.municipalities : [])
      .slice(0, 25)
      .map((m) => ({
        municipioId: cleanStr(m.municipioId, 60, 'miranda'),
        municipio: cleanStr(m.municipio, 80, 'Miranda'),
        homicidio: clampInt(m.homicidio, 0, 100000, 0),
        lesionesPersonales: clampInt(m.lesionesPersonales, 0, 100000, 0),
        hurto: clampInt(m.hurto, 0, 100000, 0),
        hurtoVehiculo: clampInt(m.hurtoVehiculo, 0, 100000, 0),
        robo: clampInt(m.robo, 0, 100000, 0),
        roboVehiculo: clampInt(m.roboVehiculo, 0, 100000, 0),
        secuestro: clampInt(m.secuestro, 0, 100000, 0),
        violacion: clampInt(m.violacion, 0, 100000, 0),
        violenciaFisica: clampInt(m.violenciaFisica, 0, 100000, 0),
        extorsion: clampInt(m.extorsion, 0, 100000, 0),
        delitosInformaticos: clampInt(m.delitosInformaticos, 0, 100000, 0),
        total: clampInt(m.total, 0, 1000000, 0),
      })),
    weeklyYoY: sanitizeWeeklyBlock(
      payload.weeklyYoY,
      `SEM_${String(weekNumber).padStart(2, '0')}_${year - 1}`
    ),
    weeklyWoW: sanitizeWeeklyBlock(
      payload.weeklyWoW,
      `SEM_${String(weekNumber > 1 ? weekNumber - 1 : 52).padStart(2, '0')}_${
        weekNumber > 1 ? year : year - 1
      }`
    ),
    characterization: (Array.isArray(payload.characterization) ? payload.characterization : [])
      .slice(0, 10)
      .map((g) => ({
        category: cleanStr(g.category, 60, 'Caracterización'),
        title: cleanStr(g.title, 100, 'Caracterización Semanal'),
        items: (Array.isArray(g.items) ? g.items : []).slice(0, 10).map((it) => ({
          label: cleanStr(it.label, 80, 'Registro'),
          pct: clampNum(it.pct, 0, 100, 0),
        })),
      })),
    cuadrantePrevYear: clampInt(payload.cuadrantePrevYear, 2019, 2100, year - 1),
    cuadranteCurrYear: clampInt(payload.cuadranteCurrYear, 2020, 2100, year),
    cuadranteTables: (Array.isArray(payload.cuadranteTables) ? payload.cuadranteTables : [])
      .slice(0, 15)
      .map((t) => ({
        crimeKey: t.crimeKey,
        crimeLabel: cleanStr(t.crimeLabel, 80, 'Incidencia'),
        highlight: cleanStr(t.highlight, 300, ''),
        rows: (Array.isArray(t.rows) ? t.rows : []).slice(0, 25).map((r, idx) => ({
          rank: clampInt(r.rank, 1, 50, idx + 1),
          municipio: cleanStr(r.municipio, 80, 'Miranda'),
          parroquia: cleanStr(r.parroquia, 80, ''),
          cuadrante: cleanStr(r.cuadrante, 40, ''),
          prevYear: clampInt(r.prevYear, 0, 100000, 0),
          currYear: clampInt(r.currYear, 0, 100000, 0),
          varPct: clampNum(r.varPct, -10000, 1000000, 0),
        })),
      })),
  };
}
