import {
  COMMISSION_OUTCOME_LABELS,
  getDestacamentoMeta,
  isEnvironmentalIncidentType,
  isPublicOrderIncidentType,
  isTrafficIncidentType,
  isViolentIncidentType,
  type Commission,
  type CommissionOutcomeCategory,
  type DestacamentoId,
  type Incident,
  type IncidentCategoryGroup,
  type PatrolPoint,
  type VerificationLog,
} from '../types/operations';
import { getCommissionInactivity } from '../hooks/useCommissionInactivity';

export type DailyReportWindow = '24h' | 'today' | '7d';

export interface DailyCommandSummary {
  window: DailyReportWindow;
  windowLabel: string;
  destacamento: DestacamentoId | 'ALL';
  destacamentoLabel: string;
  generatedAt: Date;
  // Commissions
  totalActiveNow: number;
  activeTerrestre: number;
  activeLacustre: number;
  activePersonnelNow: number;
  activeWeaponsNow: number;
  activeSosNow: number;
  staleCommissionsCount: number;
  authorizedInWindow: number;
  finalizedInWindow: number;
  outcomesByCategory: Record<CommissionOutcomeCategory, number>;
  totalDetenidos: number;
  incautacionesList: string[];
  weaponReturnIssuesCount: number;
  // Incidents
  incidentsInWindow: number;
  incidentsByCategory: Record<IncidentCategoryGroup, number>;
  totalFallecidos: number;
  totalLesionados: number;
  topMunicipios: { municipio: string; count: number }[];
  // Verifications & Patrol
  verificationsInWindow: number;
  verificationsWantedOrRetained: number;
  patrolPointsInWindow: number;
}

const WINDOW_LABELS: Record<DailyReportWindow, string> = {
  '24h': 'Últimas 24 Horas',
  today: 'Jornada de Hoy (desde 00:00)',
  '7d': 'Últimos 7 Días',
};

const CATEGORY_LABELS: Record<IncidentCategoryGroup, string> = {
  violento: 'Delitos Graves / Violentos',
  seguridad: 'Seguridad Ciudadana',
  vial: 'Seguridad Vial y Tránsito',
  orden_publico: 'Orden Público y Servicios',
  ambiental: 'Materia Ambiental',
};

function classifyIncidentGroup(tipo: Incident['tipo']): IncidentCategoryGroup {
  if (isViolentIncidentType(tipo)) return 'violento';
  if (isPublicOrderIncidentType(tipo)) return 'orden_publico';
  if (isTrafficIncidentType(tipo)) return 'vial';
  if (isEnvironmentalIncidentType(tipo)) return 'ambiental';
  return 'seguridad';
}

function getWindowCutoffMs(windowType: DailyReportWindow, now: Date): number {
  if (windowType === 'today') {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    return start.getTime();
  }
  if (windowType === '7d') {
    return now.getTime() - 7 * 24 * 60 * 60 * 1000;
  }
  return now.getTime() - 24 * 60 * 60 * 1000;
}

function getDocTimeMs(doc: { createdAt?: { toDate?: () => Date }; updatedAt?: { toDate?: () => Date } }): number {
  if (doc.createdAt?.toDate) return doc.createdAt.toDate().getTime();
  if (doc.updatedAt?.toDate) return doc.updatedAt.toDate().getTime();
  return 0;
}

export function buildDailyCommandSummary(params: {
  commissions: Commission[];
  incidents: Incident[];
  patrolPoints: PatrolPoint[];
  verificationLogs: VerificationLog[];
  window: DailyReportWindow;
  destacamento: DestacamentoId | 'ALL';
}): DailyCommandSummary {
  const now = new Date();
  const cutoffMs = getWindowCutoffMs(params.window, now);
  const matchDest = (d?: DestacamentoId) =>
    params.destacamento === 'ALL' || (d || 'REG-CENTRAL') === params.destacamento;

  const scopedComms = params.commissions.filter((c) => matchDest(c.destacamento));
  const activeComms = scopedComms.filter((c) => c.estado !== 'finalizada');
  const authorizedInWindow = scopedComms.filter((c) => getDocTimeMs(c) >= cutoffMs);
  const finalizedInWindow = scopedComms.filter((c) => {
    if (c.estado !== 'finalizada') return false;
    const closedMs = c.finalizadaAt?.toDate
      ? c.finalizadaAt.toDate().getTime()
      : getDocTimeMs(c);
    return closedMs >= cutoffMs;
  });

  const outcomesByCategory: Record<CommissionOutcomeCategory, number> = {
    sin_novedad: 0,
    con_detenidos: 0,
    incautacion_retencion: 0,
    apoyo_prestado: 0,
    novedad_reportada: 0,
    suspendida_reprogramada: 0,
  };
  let totalDetenidos = 0;
  const incautacionesList: string[] = [];
  let weaponReturnIssuesCount = 0;

  for (const c of finalizedInWindow) {
    const cat = c.resultadoCategoria || 'sin_novedad';
    outcomesByCategory[cat] += 1;
    totalDetenidos += c.detenidosCount ?? 0;
    if (c.incautacionesResumen?.trim()) {
      incautacionesList.push(`${c.codigo}: ${c.incautacionesResumen.trim()}`);
    }
    if (c.armamentoRetornadoConforme === false) {
      weaponReturnIssuesCount += 1;
    }
  }

  const staleCommissionsCount = activeComms.filter((c) =>
    Boolean(getCommissionInactivity(c, now.getTime()))
  ).length;

  const scopedIncidents = params.incidents.filter(
    (inc) => matchDest(inc.destacamento) && getDocTimeMs(inc) >= cutoffMs
  );
  const incidentsByCategory: Record<IncidentCategoryGroup, number> = {
    violento: 0,
    seguridad: 0,
    vial: 0,
    orden_publico: 0,
    ambiental: 0,
  };
  let totalFallecidos = 0;
  let totalLesionados = 0;
  const muniCounts = new Map<string, number>();

  for (const inc of scopedIncidents) {
    incidentsByCategory[classifyIncidentGroup(inc.tipo)] += 1;
    totalFallecidos += inc.fallecidos ?? 0;
    totalLesionados += inc.lesionados ?? 0;
    const muni = (inc.municipio || 'Sin municipio').trim();
    muniCounts.set(muni, (muniCounts.get(muni) || 0) + 1);
  }

  const topMunicipios = Array.from(muniCounts.entries())
    .map(([municipio, count]) => ({ municipio, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const scopedVerifs = params.verificationLogs.filter(
    (v) => getDocTimeMs(v) >= cutoffMs
  );
  const verificationsWantedOrRetained = scopedVerifs.filter(
    (v) => v.resultado === 'solicitado' || v.resultado === 'retenido'
  ).length;

  const scopedPatrols = params.patrolPoints.filter(
    (p) => matchDest(p.destacamento) && getDocTimeMs(p) >= cutoffMs
  );

  return {
    window: params.window,
    windowLabel: WINDOW_LABELS[params.window],
    destacamento: params.destacamento,
    destacamentoLabel:
      params.destacamento === 'ALL'
        ? 'SSC Falcón (Todas las Regiones Polifalcón)'
        : `${getDestacamentoMeta(params.destacamento).shortLabel} — ${getDestacamentoMeta(params.destacamento).nombreCompleto}`,
    generatedAt: now,
    totalActiveNow: activeComms.length,
    activeTerrestre: activeComms.filter((c) => c.modalidad === 'terrestre').length,
    activeLacustre: activeComms.filter((c) => c.modalidad === 'lacustre').length,
    activePersonnelNow: activeComms.reduce((a, c) => a + c.efectivos.length, 0),
    activeWeaponsNow: activeComms.reduce((a, c) => a + c.armamento.length, 0),
    activeSosNow: activeComms.filter(
      (c) => c.alertaApoyo || c.estado === 'apoyo_requerido'
    ).length,
    staleCommissionsCount,
    authorizedInWindow: authorizedInWindow.length,
    finalizedInWindow: finalizedInWindow.length,
    outcomesByCategory,
    totalDetenidos,
    incautacionesList,
    weaponReturnIssuesCount,
    incidentsInWindow: scopedIncidents.length,
    incidentsByCategory,
    totalFallecidos,
    totalLesionados,
    topMunicipios,
    verificationsInWindow: scopedVerifs.length,
    verificationsWantedOrRetained,
    patrolPointsInWindow: scopedPatrols.length,
  };
}

function formatDateTime(date: Date): string {
  try {
    return date.toLocaleString('es-VE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  } catch {
    return date.toISOString().slice(0, 16).replace('T', ' ');
  }
}

export function formatDailyCommandReportText(
  summary: DailyCommandSummary,
  style: 'messaging' | 'plain' = 'messaging'
): string {
  const b = (t: string) => (style === 'messaging' ? `*${t}*` : t);
  const sec = (t: string) => (style === 'messaging' ? `*${t}*` : `=== ${t} ===`);

  const lines: string[] = [];
  if (style === 'plain') {
    lines.push('==========================================================');
  }
  lines.push(b('PARTE DIARIO CONSOLIDADO — SECRETARÍA DE SEGURIDAD CIUDADANA ESTADO FALCÓN'));
  if (style === 'plain') {
    lines.push('==========================================================');
  }
  lines.push(`${b('Jurisdicción:')} ${summary.destacamentoLabel}`);
  lines.push(`${b('Período:')} ${summary.windowLabel}`);
  lines.push(`${b('Emisión:')} ${formatDateTime(summary.generatedAt)}`);

  lines.push('');
  lines.push(sec('1. DESPLIEGUE Y COMISIONES POLIFALCÓN'));
  lines.push(
    `• Comisiones Activas Ahora: ${summary.totalActiveNow} (${summary.activeTerrestre} Terrestres · ${summary.activeLacustre} Marítimas/Costeras)`
  );
  lines.push(
    `• Fuerza en Campo: ${summary.activePersonnelNow} efectivos · ${summary.activeWeaponsNow} piezas de armamento`
  );
  lines.push(`• Alertas SOS Activas: ${summary.activeSosNow}`);
  if (summary.staleCommissionsCount > 0) {
    lines.push(`• Comisiones sin reporte reciente (>2h): ${summary.staleCommissionsCount}`);
  }
  lines.push(`• Comisiones Autorizadas en Período: ${summary.authorizedInWindow}`);
  lines.push(`• Comisiones Finalizadas en Período: ${summary.finalizedInWindow}`);
  if (summary.finalizedInWindow > 0) {
    (Object.keys(summary.outcomesByCategory) as CommissionOutcomeCategory[]).forEach(
      (cat) => {
        const count = summary.outcomesByCategory[cat];
        if (count > 0) {
          lines.push(`  - ${COMMISSION_OUTCOME_LABELS[cat]}: ${count}`);
        }
      }
    );
  }

  lines.push('');
  lines.push(sec('2. RESULTADOS OPERATIVOS Y CONTROL'));
  lines.push(`• Personas Detenidas (en cierres): ${summary.totalDetenidos}`);
  lines.push(
    `• Verificaciones Personas/Vehículos: ${summary.verificationsInWindow} (${summary.verificationsWantedOrRetained} solicitados/retenidos)`
  );
  lines.push(`• Puntos de Patrullaje Registrados: ${summary.patrolPointsInWindow}`);
  if (summary.weaponReturnIssuesCount > 0) {
    lines.push(
      `• ATENCIÓN — Novedades en retorno de armamento/vehículo: ${summary.weaponReturnIssuesCount}`
    );
  }
  if (summary.incautacionesList.length > 0) {
    lines.push('• Incautaciones / Retenciones:');
    summary.incautacionesList.slice(0, 8).forEach((item) => {
      lines.push(`  - ${item}`);
    });
  }

  lines.push('');
  lines.push(sec(`3. NOVEDADES E INCIDENTES (${summary.incidentsInWindow})`));
  (Object.keys(summary.incidentsByCategory) as IncidentCategoryGroup[]).forEach((cat) => {
    const count = summary.incidentsByCategory[cat];
    if (count > 0) {
      lines.push(`• ${CATEGORY_LABELS[cat]}: ${count}`);
    }
  });
  if (summary.totalFallecidos > 0 || summary.totalLesionados > 0) {
    lines.push(
      `• Balance Humano: ${summary.totalFallecidos} fallecidos · ${summary.totalLesionados} lesionados`
    );
  }
  if (summary.topMunicipios.length > 0) {
    lines.push(
      `• Municipios con Mayor Incidencia: ${summary.topMunicipios
        .map((m) => `${m.municipio} (${m.count})`)
        .join(', ')}`
    );
  }

  return lines.join('\n');
}

function buildDailyFilename(summary: DailyCommandSummary, ext: 'txt' | 'png'): string {
  const d = summary.generatedAt;
  const pad = (n: number) => String(n).padStart(2, '0');
  const scope = summary.destacamento === 'ALL' ? 'SSC_FALCON' : summary.destacamento;
  return `parte_diario_${scope}_${summary.window}_${d.getFullYear()}-${pad(
    d.getMonth() + 1
  )}-${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}.${ext}`;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadDailyCommandTextReport(summary: DailyCommandSummary): string {
  const filename = buildDailyFilename(summary, 'txt');
  const text = formatDailyCommandReportText(summary, 'plain');
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  triggerBlobDownload(blob, filename);
  return filename;
}

function loadEmblemSafe(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = window.setTimeout(() => resolve(null), 2500);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export async function downloadDailyCommandImageReport(
  summary: DailyCommandSummary
): Promise<string> {
  const filename = buildDailyFilename(summary, 'png');
  const width = 1040;
  const height = 1060;
  const dpr = 2;
  const canvas = document.createElement('canvas');
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No se pudo inicializar el lienzo gráfico.');
  ctx.scale(dpr, dpr);

  const fontSans = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const fontMono = '"SFMono-Regular", Consolas, Menlo, monospace';

  // Background
  ctx.fillStyle = '#0B1117';
  ctx.fillRect(0, 0, width, height);

  // Top gold/crimson-emerald bar
  ctx.fillStyle = '#10b981';
  ctx.fillRect(0, 0, width, 6);

  // Header
  ctx.fillStyle = '#111822';
  ctx.fillRect(0, 6, width, 114);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 120, width, 1);

  const emblem = await loadEmblemSafe('/assets/aistudio/images_84cfc499.jpeg');
  const padX = 40;
  const textX = emblem ? padX + 80 : padX;
  if (emblem) {
    const h = 68;
    const w = Math.min(68, h * (emblem.naturalWidth / Math.max(1, emblem.naturalHeight)));
    ctx.drawImage(emblem, padX + (68 - w) / 2, 26, w, h);
  }

  ctx.fillStyle = '#94a3b8';
  ctx.font = `700 12px ${fontSans}`;
  ctx.fillText('GOBERNACIÓN DEL ESTADO FALCÓN · ENTE RECTOR OSC', textX, 42);
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 24px ${fontSans}`;
  ctx.fillText('PARTE DIARIO CONSOLIDADO — SSC FALCÓN', textX, 74);
  ctx.fillStyle = '#6ee7b7';
  ctx.font = `600 13px ${fontMono}`;
  ctx.fillText(
    `${summary.windowLabel.toUpperCase()}  ·  EMITIDO: ${formatDateTime(summary.generatedAt)}`,
    textX,
    99
  );

  // Jurisdiction bar
  let y = 140;
  roundRect(ctx, padX, y, width - padX * 2, 42, 8);
  ctx.fillStyle = '#111822';
  ctx.fill();
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#cbd5e1';
  ctx.font = `600 14px ${fontSans}`;
  ctx.fillText(`JURISDICCIÓN: ${summary.destacamentoLabel}`, padX + 18, y + 26);

  // 4 KPI Cards Row 1
  y += 60;
  const kpiGap = 16;
  const kpiW = (width - padX * 2 - kpiGap * 3) / 4;
  const kpis = [
    {
      label: 'COMISIONES ACTIVAS',
      value: String(summary.totalActiveNow),
      sub: `${summary.activeTerrestre} Terr. · ${summary.activeLacustre} Marít.`,
      color: '#10b981',
    },
    {
      label: 'AUTORIZADAS / CERRADAS',
      value: `${summary.authorizedInWindow} / ${summary.finalizedInWindow}`,
      sub: `${summary.activePersonnelNow} efectivos en campo`,
      color: '#38bdf8',
    },
    {
      label: 'NOVEDADES / DELITOS',
      value: String(summary.incidentsInWindow),
      sub: `${summary.totalFallecidos} fall. · ${summary.totalLesionados} les.`,
      color: '#f59e0b',
    },
    {
      label: 'DETENIDOS / SOS',
      value: `${summary.totalDetenidos} / ${summary.activeSosNow}`,
      sub: `${summary.verificationsInWindow} verificaciones`,
      color: summary.activeSosNow > 0 ? '#ef4444' : '#f43f5e',
    },
  ];

  kpis.forEach((k, i) => {
    const x = padX + i * (kpiW + kpiGap);
    roundRect(ctx, x, y, kpiW, 112, 10);
    ctx.fillStyle = '#111822';
    ctx.fill();
    ctx.strokeStyle = '#1e293b';
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.font = `700 11px ${fontSans}`;
    ctx.fillText(k.label, x + 16, y + 26);

    ctx.fillStyle = k.color;
    ctx.font = `800 32px ${fontMono}`;
    ctx.fillText(k.value, x + 16, y + 68);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = `500 12px ${fontSans}`;
    ctx.fillText(k.sub, x + 16, y + 94);
  });

  // Two-column main panels
  y += 132;
  const colW = (width - padX * 2 - 20) / 2;
  const panelH = 340;

  // Left Panel: Outcomes & Control
  roundRect(ctx, padX, y, colW, panelH, 10);
  ctx.fillStyle = '#111822';
  ctx.fill();
  ctx.strokeStyle = '#1e293b';
  ctx.stroke();

  ctx.fillStyle = '#38bdf8';
  ctx.font = `700 13px ${fontSans}`;
  ctx.fillText('BALANCE DE COMISIONES Y CONTROL', padX + 20, y + 30);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(padX + 20, y + 42, colW - 40, 1);

  let ly = y + 70;
  const leftLines: [string, string][] = [
    ['Armamento en Campo', `${summary.activeWeaponsNow} piezas`],
    ['Puntos de Patrullaje', `${summary.patrolPointsInWindow} puntos`],
    [
      'Verificaciones (Solic./Ret.)',
      `${summary.verificationsInWindow} (${summary.verificationsWantedOrRetained})`,
    ],
    ['Sin Reporte > 2h', `${summary.staleCommissionsCount}`],
    ['Sin Novedad (Cerradas)', `${summary.outcomesByCategory.sin_novedad}`],
    ['Con Detenidos (Cerradas)', `${summary.outcomesByCategory.con_detenidos}`],
    ['Incautación / Retención', `${summary.outcomesByCategory.incautacion_retencion}`],
    ['Apoyo Prestado', `${summary.outcomesByCategory.apoyo_prestado}`],
  ];
  leftLines.forEach(([label, val]) => {
    ctx.fillStyle = '#cbd5e1';
    ctx.font = `500 14px ${fontSans}`;
    ctx.fillText(label, padX + 20, ly);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 14px ${fontMono}`;
    ctx.textAlign = 'right';
    ctx.fillText(val, padX + colW - 20, ly);
    ctx.textAlign = 'left';
    ly += 31;
  });

  // Right Panel: Incidents by Category & Top Municipalities
  const rx = padX + colW + 20;
  roundRect(ctx, rx, y, colW, panelH, 10);
  ctx.fillStyle = '#111822';
  ctx.fill();
  ctx.strokeStyle = '#1e293b';
  ctx.stroke();

  ctx.fillStyle = '#f59e0b';
  ctx.font = `700 13px ${fontSans}`;
  ctx.fillText('NOVEDADES POR CATEGORÍA Y MUNICIPIO', rx + 20, y + 30);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(rx + 20, y + 42, colW - 40, 1);

  let ry = y + 70;
  (Object.keys(summary.incidentsByCategory) as IncidentCategoryGroup[]).forEach((cat) => {
    ctx.fillStyle = '#cbd5e1';
    ctx.font = `500 14px ${fontSans}`;
    ctx.fillText(CATEGORY_LABELS[cat], rx + 20, ry);
    ctx.fillStyle = '#fcd34d';
    ctx.font = `700 14px ${fontMono}`;
    ctx.textAlign = 'right';
    ctx.fillText(String(summary.incidentsByCategory[cat]), rx + colW - 20, ry);
    ctx.textAlign = 'left';
    ry += 30;
  });

  ry += 10;
  ctx.fillStyle = '#94a3b8';
  ctx.font = `700 12px ${fontSans}`;
  ctx.fillText('MUNICIPIOS CON MAYOR INCIDENCIA', rx + 20, ry);
  ry += 24;
  if (summary.topMunicipios.length === 0) {
    ctx.fillStyle = '#64748b';
    ctx.font = `400 13px ${fontSans}`;
    ctx.fillText('Sin novedades registradas en el período.', rx + 20, ry);
  } else {
    summary.topMunicipios.slice(0, 4).forEach((m) => {
      ctx.fillStyle = '#e2e8f0';
      ctx.font = `500 13px ${fontSans}`;
      ctx.fillText(`• ${m.municipio}`, rx + 20, ry);
      ctx.fillStyle = '#6ee7b7';
      ctx.font = `700 13px ${fontMono}`;
      ctx.textAlign = 'right';
      ctx.fillText(`${m.count} nov.`, rx + colW - 20, ry);
      ctx.textAlign = 'left';
      ry += 24;
    });
  }

  // Bottom Panel: Seizures & Weapon Return Control
  y += panelH + 20;
  const botH = 260;
  roundRect(ctx, padX, y, width - padX * 2, botH, 10);
  ctx.fillStyle = '#111822';
  ctx.fill();
  ctx.strokeStyle = '#1e293b';
  ctx.stroke();

  ctx.fillStyle = '#10b981';
  ctx.font = `700 13px ${fontSans}`;
  ctx.fillText('INCAUTACIONES, RETENCIONES Y CONTROL DE RETORNO', padX + 20, y + 30);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(padX + 20, y + 42, width - padX * 2 - 40, 1);

  let by = y + 72;
  ctx.fillStyle = summary.weaponReturnIssuesCount > 0 ? '#fca5a5' : '#6ee7b7';
  ctx.font = `700 14px ${fontSans}`;
  ctx.fillText(
    summary.weaponReturnIssuesCount > 0
      ? `ALERTA: ${summary.weaponReturnIssuesCount} comisión(es) finalizaron con novedad en retorno de armamento/vehículo.`
      : 'Control de Armamento y Munición: Todos los cierres registrados reportan retorno conforme.',
    padX + 20,
    by
  );
  by += 32;

  if (summary.incautacionesList.length === 0) {
    ctx.fillStyle = '#94a3b8';
    ctx.font = `400 14px ${fontSans}`;
    ctx.fillText(
      'Sin incautaciones ni retenciones documentadas en cierres de este período.',
      padX + 20,
      by
    );
  } else {
    summary.incautacionesList.slice(0, 6).forEach((item) => {
      ctx.fillStyle = '#e2e8f0';
      ctx.font = `500 13px ${fontSans}`;
      const clipped = item.length > 105 ? `${item.slice(0, 102)}...` : item;
      ctx.fillText(`• ${clipped}`, padX + 20, by);
      by += 24;
    });
  }

  // Footer
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(padX, height - 64, width - padX * 2, 1);
  ctx.fillStyle = '#64748b';
  ctx.font = `600 12px ${fontMono}`;
  ctx.fillText(
    'SSC ESTADO FALCÓN · SALA SITUACIONAL Y CONTROL OPERACIONAL',
    padX,
    height - 34
  );
  ctx.textAlign = 'right';
  ctx.fillText(formatDateTime(summary.generatedAt), width - padX, height - 34);
  ctx.textAlign = 'left';

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((res) => resolve(res), 'image/png', 0.96)
  );
  if (blob) {
    triggerBlobDownload(blob, filename);
  } else {
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }
  return filename;
}
