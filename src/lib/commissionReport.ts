import {
  COMMISSION_OUTCOME_LABELS,
  COMMISSION_STATUS_LABELS,
  type Commission,
} from '../types/operations';
import { formatCoords } from './geo';

export type CommissionReportStyle = 'messaging' | 'plain';

export interface FormatCommissionReportOptions {
  style?: CommissionReportStyle;
  includeConsoleUrl?: boolean;
  generatedAt?: Date;
}

function formatReportTimestamp(date: Date): string {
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

export function formatCommissionReportText(
  commission: Commission,
  consoleUrl?: string,
  options: FormatCommissionReportOptions = {}
): string {
  const {
    style = 'messaging',
    includeConsoleUrl = true,
    generatedAt = new Date(),
  } = options;

  const isSos = commission.alertaApoyo || commission.estado === 'apoyo_requerido';
  const modeLabel =
    commission.modalidad === 'lacustre' ? 'Vía Marítima / Costera' : 'Vía Terrestre';
  const statusLabel = COMMISSION_STATUS_LABELS[commission.estado];
  const mapsLink = `https://www.openstreetmap.org/?mlat=${commission.lat.toFixed(6)}&mlon=${commission.lng.toFixed(6)}#map=16/${commission.lat.toFixed(6)}/${commission.lng.toFixed(6)}`;
  const timestamp = formatReportTimestamp(generatedAt);

  const unitHierarchy = [
    commission.destacamento,
    commission.compania,
    commission.puesto,
  ]
    .filter(Boolean)
    .join(' · ');

  const b = (text: string) => (style === 'messaging' ? `*${text}*` : text);
  const sectionHeader = (title: string) =>
    style === 'messaging' ? `*${title}*` : `=== ${title} ===`;

  const lines: string[] = [];

  if (style === 'plain') {
    lines.push('====================================================');
  }
  lines.push(
    b(
      isSos
        ? 'ALERTA DE APOYO (SOS) — SSC FALCÓN / POLIFALCÓN'
        : 'REPORTE RESUMIDO DE COMISIÓN — SSC FALCÓN / POLIFALCÓN'
    )
  );
  if (style === 'plain') {
    lines.push('====================================================');
  }
  lines.push(`Fecha/Hora: ${timestamp}`);
  lines.push(`${b('Comisión:')} ${commission.codigo} · ${commission.nombre}`);
  if (unitHierarchy) {
    lines.push(`${b('Unidad Orgánica:')} ${unitHierarchy}`);
  }
  if (commission.autorizadaPor?.trim()) {
    lines.push(`${b('Autorizada por:')} ${commission.autorizadaPor.trim()}`);
  }
  lines.push(`${b('Modalidad:')} ${modeLabel} | ${b('Estado:')} ${statusLabel}`);

  if (isSos && commission.motivoAlerta?.trim()) {
    lines.push(`${b('MOTIVO SOS:')} ${commission.motivoAlerta.trim()}`);
  }

  lines.push('');
  lines.push(sectionHeader('UBICACIÓN Y UNIDAD'));
  lines.push(`• Sector: ${commission.sector || 'No especificado'}`);
  if (commission.cuadrantePaz?.trim()) {
    lines.push(`• Cuadrante de Paz: ${commission.cuadrantePaz.trim()}`);
  }
  lines.push(`• Coordenadas: ${formatCoords(commission.lat, commission.lng)}`);
  lines.push(`• Mapa GPS: ${mapsLink}`);
  lines.push(
    `• Vehículo/Unidad: ${commission.vehiculoTipo || 'N/A'}${
      commission.vehiculoPlaca ? ` (Placa/Matrícula: ${commission.vehiculoPlaca})` : ''
    }`
  );

  lines.push('');
  lines.push(sectionHeader(`PERSONAL (${commission.efectivos.length} EFECTIVOS)`));
  lines.push(
    `• Jefe de Comisión: ${commission.jefeGrado} ${commission.jefeNombre}${
      commission.jefeCedula ? ` · C.I. ${commission.jefeCedula}` : ''
    }${commission.jefeTelefono ? ` · Tel. ${commission.jefeTelefono}` : ''}`
  );

  if (commission.efectivos.length > 0) {
    commission.efectivos.forEach((member, idx) => {
      const meta = [member.cedula, member.rol].filter(Boolean).join(' · ');
      lines.push(
        `  ${idx + 1}. ${member.grado} ${member.nombre}${meta ? ` (${meta})` : ''}`
      );
    });
  } else {
    lines.push('  Sin efectivos adicionales registrados.');
  }

  lines.push('');
  lines.push(sectionHeader(`ARMAMENTO (${commission.armamento.length} PIEZAS)`));
  if (commission.armamento.length > 0) {
    commission.armamento.forEach((weapon, idx) => {
      const details: string[] = [];
      if (weapon.serial) details.push(`Serial: ${weapon.serial}`);
      if (weapon.municion) details.push(`Munición: ${weapon.municion}`);
      if (weapon.asignadoA) details.push(`Asignado a: ${weapon.asignadoA}`);
      lines.push(
        `  ${idx + 1}. ${weapon.tipo}${details.length > 0 ? ` — ${details.join(' | ')}` : ''}`
      );
    });
  } else {
    lines.push('  Sin armamento registrado.');
  }

  if (commission.estado === 'finalizada' && commission.resultadoResumen?.trim()) {
    lines.push('');
    lines.push(sectionHeader('RESULTADO DE FINALIZACIÓN'));
    if (commission.resultadoCategoria) {
      lines.push(
        `• Resultado: ${COMMISSION_OUTCOME_LABELS[commission.resultadoCategoria]}`
      );
    }
    lines.push(`• Resumen: ${commission.resultadoResumen.trim()}`);
    if ((commission.detenidosCount ?? 0) > 0) {
      lines.push(`• Detenidos: ${commission.detenidosCount}`);
    }
    if (commission.incautacionesResumen?.trim()) {
      lines.push(`• Incautaciones/Retenciones: ${commission.incautacionesResumen.trim()}`);
    }
    if (commission.armamentoRetornadoConforme !== undefined) {
      lines.push(
        commission.armamentoRetornadoConforme
          ? '• Retorno de Armamento/Unidad: Conforme sin novedad'
          : `• Retorno de Armamento/Unidad: CON NOVEDAD — ${commission.novedadArmamentoRetorno || 'Ver detalle'}`
      );
    }
    if (commission.finalizadaPor?.trim()) {
      const closedDate = commission.finalizadaAt?.toDate
        ? ` (${formatReportTimestamp(commission.finalizadaAt.toDate())})`
        : '';
      lines.push(`• Finalizada por: ${commission.finalizadaPor.trim()}${closedDate}`);
    }
    if (commission.vistoBuenoPor?.trim()) {
      const vbDate = commission.vistoBuenoAt?.toDate
        ? ` (${formatReportTimestamp(commission.vistoBuenoAt.toDate())})`
        : '';
      lines.push(`• Visto Bueno Comando: ${commission.vistoBuenoPor.trim()}${vbDate}`);
    }
  }

  if (commission.notas?.trim()) {
    lines.push('');
    lines.push(sectionHeader('OBSERVACIONES'));
    lines.push(commission.notas.trim());
  }

  if (includeConsoleUrl && consoleUrl?.trim()) {
    lines.push('');
    lines.push(`${b('Consola SSC Estado Falcón:')} ${consoleUrl.trim()}`);
  }

  return lines.join('\n');
}

export function buildCommissionReportFilename(
  commission: Commission,
  ext: 'txt' | 'png',
  date: Date = new Date()
): string {
  const safeCode = (commission.codigo || 'comision')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32) || 'comision';

  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}_${pad(date.getHours())}${pad(date.getMinutes())}`;

  return `reporte_${safeCode}_${stamp}.${ext}`;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadCommissionTextReport(
  commission: Commission,
  consoleUrl?: string
): string {
  const now = new Date();
  const content = formatCommissionReportText(commission, consoleUrl, {
    style: 'plain',
    includeConsoleUrl: Boolean(consoleUrl),
    generatedAt: now,
  });
  const filename = buildCommissionReportFilename(commission, 'txt', now);
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  triggerBlobDownload(blob, filename);
  return filename;
}

function loadImageSafe(src: string, timeoutMs = 2500): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (typeof Image === 'undefined') {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    let settled = false;
    const done = (result: HTMLImageElement | null) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(result);
    };
    const timer = window.setTimeout(() => done(null), timeoutMs);
    img.onload = () => done(img);
    img.onerror = () => done(null);
    img.src = src;
  });
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [''];
  const words = cleaned.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (ctx.measureText(word).width > maxWidth) {
        let chunk = '';
        for (const ch of word) {
          if (ctx.measureText(chunk + ch).width <= maxWidth) {
            chunk += ch;
          } else {
            if (chunk) lines.push(chunk);
            chunk = ch;
          }
        }
        current = chunk;
      } else {
        current = word;
      }
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export async function downloadCommissionImageReport(
  commission: Commission,
  consoleUrl?: string
): Promise<string> {
  const now = new Date();
  const filename = buildCommissionReportFilename(commission, 'png', now);
  const isSos = commission.alertaApoyo || commission.estado === 'apoyo_requerido';
  const isLacustre = commission.modalidad === 'lacustre';
  const accentColor = isSos ? '#ef4444' : isLacustre ? '#38bdf8' : '#10b981';
  const accentBg = isSos
    ? 'rgba(127, 29, 29, 0.55)'
    : isLacustre
      ? 'rgba(12, 74, 110, 0.5)'
      : 'rgba(6, 78, 59, 0.5)';
  const accentText = isSos ? '#fecaca' : isLacustre ? '#bae6fd' : '#a7f3d0';

  const unitHierarchy = [
    commission.destacamento,
    commission.compania,
    commission.puesto,
  ]
    .filter(Boolean)
    .join(' · ');

  const modeLabel = isLacustre ? 'MARÍTIMA / COSTERA' : 'VÍA TERRESTRE';
  const statusLabel = COMMISSION_STATUS_LABELS[commission.estado].toUpperCase();
  const coordsText = formatCoords(commission.lat, commission.lng);
  const timestamp = formatReportTimestamp(now);

  const width = 960;
  const padX = 40;
  const contentW = width - padX * 2;
  const innerW = contentW - 40;

  // Measure layout using a scratch canvas context
  const measureCanvas = document.createElement('canvas');
  measureCanvas.width = 10;
  measureCanvas.height = 10;
  const mctx = measureCanvas.getContext('2d');
  if (!mctx) {
    throw new Error('No se pudo inicializar el motor gráfico del navegador.');
  }

  const fontSans = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const fontMono = '"SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace';

  mctx.font = `700 28px ${fontSans}`;
  const titleLines = wrapCanvasText(
    mctx,
    `${commission.codigo} · ${commission.nombre}`,
    innerW
  );

  mctx.font = `600 16px ${fontSans}`;
  const sosLines =
    isSos && commission.motivoAlerta?.trim()
      ? wrapCanvasText(mctx, `MOTIVO SOS: ${commission.motivoAlerta.trim()}`, innerW - 12)
      : [];

  mctx.font = `500 17px ${fontSans}`;
  const sectorLines = wrapCanvasText(
    mctx,
    commission.sector || 'No especificado',
    innerW - 120
  );
  const vehicleLines = wrapCanvasText(
    mctx,
    `${commission.vehiculoTipo || 'N/A'}${
      commission.vehiculoPlaca ? `  ·  Placa: ${commission.vehiculoPlaca}` : ''
    }`,
    innerW - 120
  );

  mctx.font = `500 16px ${fontSans}`;
  const personnelRows: { primary: string[]; meta: string }[] =
    commission.efectivos.length > 0
      ? commission.efectivos.map((e, idx) => ({
          primary: wrapCanvasText(
            mctx,
            `${idx + 1}. ${e.grado} ${e.nombre}`,
            innerW - 220
          ),
          meta: [e.cedula, e.rol].filter(Boolean).join(' · '),
        }))
      : [{ primary: ['Sin efectivos adicionales registrados.'], meta: '' }];

  const weaponRows: { primary: string[]; serial: string; sub: string[] }[] =
    commission.armamento.length > 0
      ? commission.armamento.map((w, idx) => {
          const subParts: string[] = [];
          if (w.municion) subParts.push(`Munición: ${w.municion}`);
          if (w.asignadoA) subParts.push(`Asignado a: ${w.asignadoA}`);
          return {
            primary: wrapCanvasText(mctx, `${idx + 1}. ${w.tipo}`, innerW - 210),
            serial: w.serial || 'S/N',
            sub:
              subParts.length > 0
                ? wrapCanvasText(mctx, subParts.join('  ·  '), innerW - 24)
                : [],
          };
        })
      : [{ primary: ['Sin armamento registrado.'], serial: '', sub: [] }];

  mctx.font = `400 16px ${fontSans}`;
  const notesLines = commission.notas?.trim()
    ? wrapCanvasText(mctx, commission.notas.trim(), innerW)
    : [];

  // Calculate exact card heights
  const headerH = 112;
  const heroH =
    28 +
    titleLines.length * 34 +
    (unitHierarchy ? 26 : 0) +
    36 +
    (sosLines.length > 0 ? 22 + sosLines.length * 22 + 16 : 0) +
    18;

  const locationH =
    48 +
    Math.max(1, sectorLines.length) * 24 +
    (commission.cuadrantePaz?.trim() ? 30 : 0) +
    32 +
    Math.max(1, vehicleLines.length) * 24 +
    20;

  const personnelListH = personnelRows.reduce(
    (acc, row) => acc + Math.max(1, row.primary.length) * 22 + 14,
    0
  );
  const personnelH = 48 + 64 + personnelListH + 14;

  const weaponListH = weaponRows.reduce(
    (acc, row) =>
      acc +
      Math.max(1, row.primary.length) * 22 +
      row.sub.length * 19 +
      16,
    0
  );
  const weaponH = 48 + weaponListH + 14;

  const notesH = notesLines.length > 0 ? 48 + notesLines.length * 22 + 18 : 0;
  const footerH = 64;
  const gap = 18;

  const totalHeight =
    headerH +
    gap +
    heroH +
    gap +
    locationH +
    gap +
    personnelH +
    gap +
    weaponH +
    (notesH > 0 ? gap + notesH : 0) +
    gap +
    footerH +
    20;

  const dpr = 2;
  const canvas = document.createElement('canvas');
  canvas.width = width * dpr;
  canvas.height = totalHeight * dpr;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('No se pudo renderizar la imagen del reporte.');
  }
  ctx.scale(dpr, dpr);

  // Background
  ctx.fillStyle = '#0B1117';
  ctx.fillRect(0, 0, width, totalHeight);

  // Top accent stripe
  ctx.fillStyle = accentColor;
  ctx.fillRect(0, 0, width, 6);

  // Subtle header surface
  ctx.fillStyle = '#111822';
  ctx.fillRect(0, 6, width, headerH - 6);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, headerH, width, 1);

  // Emblem
  const emblem = await loadImageSafe('/assets/aistudio/images_84cfc499.jpeg');
  const textStartX = emblem ? padX + 76 : padX;
  if (emblem) {
    const targetH = 64;
    const ratio = emblem.naturalWidth > 0 ? emblem.naturalWidth / emblem.naturalHeight : 1;
    const targetW = Math.min(64, targetH * ratio);
    ctx.drawImage(emblem, padX + (64 - targetW) / 2, 24, targetW, targetH);
  }

  ctx.fillStyle = '#94a3b8';
  ctx.font = `700 12px ${fontSans}`;
  ctx.fillText('SECRETARÍA DE SEGURIDAD CIUDADANA — ESTADO FALCÓN', textStartX, 42);

  ctx.fillStyle = '#ffffff';
  ctx.font = `800 24px ${fontSans}`;
  ctx.fillText(
    isSos ? 'REPORTE DE ALERTA SOS' : 'REPORTE RESUMIDO DE COMISIÓN',
    textStartX,
    72
  );

  ctx.fillStyle = '#94a3b8';
  ctx.font = `500 13px ${fontMono}`;
  ctx.fillText(`EMITIDO: ${timestamp}`, textStartX, 95);

  // Status badge top-right
  const badgeText = isSos ? 'APOYO SOS' : statusLabel;
  ctx.font = `700 13px ${fontSans}`;
  const badgeW = Math.max(130, ctx.measureText(badgeText).width + 32);
  drawRoundedRect(ctx, width - padX - badgeW, 34, badgeW, 34, 6);
  ctx.fillStyle = accentBg;
  ctx.fill();
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = accentText;
  ctx.textAlign = 'center';
  ctx.fillText(badgeText, width - padX - badgeW / 2, 56);
  ctx.textAlign = 'left';

  let cursorY = headerH + gap;

  // Helper to draw section card
  const drawCard = (y: number, h: number, borderCol = '#1e293b') => {
    drawRoundedRect(ctx, padX, y, contentW, h, 10);
    ctx.fillStyle = '#111822';
    ctx.fill();
    ctx.strokeStyle = borderCol;
    ctx.lineWidth = 1.25;
    ctx.stroke();
  };

  // 1. Commission Hero Card
  drawCard(cursorY, heroH, isSos ? 'rgba(239,68,68,0.65)' : '#263449');
  let innerY = cursorY + 34;

  ctx.fillStyle = '#ffffff';
  ctx.font = `700 26px ${fontSans}`;
  for (const line of titleLines) {
    ctx.fillText(line, padX + 20, innerY);
    innerY += 34;
  }

  if (unitHierarchy) {
    ctx.fillStyle = '#cbd5e1';
    ctx.font = `600 15px ${fontSans}`;
    ctx.fillText(unitHierarchy, padX + 20, innerY + 2);
    innerY += 26;
  }

  // Pills row (mode + counts)
  const metaPills = [
    modeLabel,
    `${commission.efectivos.length} EFECTIVOS`,
    `${commission.armamento.length} ARMAS`,
  ];
  let pillX = padX + 20;
  ctx.font = `700 12px ${fontMono}`;
  for (const label of metaPills) {
    const pw = ctx.measureText(label).width + 20;
    drawRoundedRect(ctx, pillX, innerY - 4, pw, 24, 5);
    ctx.fillStyle = '#192332';
    ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(label, pillX + 10, innerY + 12);
    pillX += pw + 10;
  }
  innerY += 34;

  if (sosLines.length > 0) {
    const sosBoxH = sosLines.length * 22 + 16;
    drawRoundedRect(ctx, padX + 20, innerY, innerW, sosBoxH, 6);
    ctx.fillStyle = 'rgba(127, 29, 29, 0.55)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.7)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#fecaca';
    ctx.font = `700 15px ${fontSans}`;
    let sy = innerY + 23;
    for (const sl of sosLines) {
      ctx.fillText(sl, padX + 32, sy);
      sy += 22;
    }
  }

  cursorY += heroH + gap;

  // 2. Ubicación Card
  drawCard(cursorY, locationH);
  ctx.fillStyle = accentColor;
  ctx.font = `700 13px ${fontSans}`;
  ctx.fillText('UBICACIÓN Y UNIDAD DE DESPLAZAMIENTO', padX + 20, cursorY + 28);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(padX + 20, cursorY + 38, innerW, 1);

  let locY = cursorY + 62;
  const drawKV = (label: string, valueLines: string[], mono = false) => {
    ctx.fillStyle = '#94a3b8';
    ctx.font = `600 14px ${fontSans}`;
    ctx.fillText(label, padX + 20, locY);
    ctx.fillStyle = mono ? '#6ee7b7' : '#f1f5f9';
    ctx.font = mono ? `600 16px ${fontMono}` : `500 16px ${fontSans}`;
    valueLines.forEach((vl, i) => {
      ctx.fillText(vl, padX + 150, locY + i * 24);
    });
    locY += Math.max(1, valueLines.length) * 24 + 8;
  };

  drawKV('Sector:', sectorLines);
  if (commission.cuadrantePaz?.trim()) {
    drawKV('Cuadrante:', [commission.cuadrantePaz.trim()]);
  }
  drawKV('Coordenadas:', [coordsText], true);
  drawKV('Vehículo:', vehicleLines);

  cursorY += locationH + gap;

  // 3. Personal Card
  drawCard(cursorY, personnelH);
  ctx.fillStyle = '#38bdf8';
  ctx.font = `700 13px ${fontSans}`;
  ctx.fillText(
    `PERSONAL INTEGRANTE (${commission.efectivos.length} EFECTIVOS)`,
    padX + 20,
    cursorY + 28
  );
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(padX + 20, cursorY + 38, innerW, 1);

  // Jefe box
  const jefeY = cursorY + 48;
  drawRoundedRect(ctx, padX + 20, jefeY, innerW, 50, 7);
  ctx.fillStyle = '#0B1117';
  ctx.fill();
  ctx.strokeStyle = '#253245';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = '#94a3b8';
  ctx.font = `700 11px ${fontSans}`;
  ctx.fillText('JEFE DE COMISIÓN', padX + 34, jefeY + 19);

  ctx.fillStyle = '#ffffff';
  ctx.font = `700 16px ${fontSans}`;
  ctx.fillText(
    `${commission.jefeGrado} ${commission.jefeNombre}`,
    padX + 34,
    jefeY + 39
  );

  ctx.fillStyle = '#cbd5e1';
  ctx.font = `500 14px ${fontMono}`;
  ctx.textAlign = 'right';
  const jefeMeta = [commission.jefeCedula, commission.jefeTelefono]
    .filter(Boolean)
    .join('  ·  ');
  ctx.fillText(jefeMeta, padX + 20 + innerW - 14, jefeY + 38);
  ctx.textAlign = 'left';

  let pY = jefeY + 72;
  personnelRows.forEach((row, idx) => {
    if (idx > 0) {
      ctx.fillStyle = 'rgba(30, 41, 59, 0.7)';
      ctx.fillRect(padX + 20, pY - 17, innerW, 1);
    }
    ctx.fillStyle = '#e2e8f0';
    ctx.font = `500 15px ${fontSans}`;
    row.primary.forEach((line, li) => {
      ctx.fillText(line, padX + 24, pY + li * 22);
    });
    if (row.meta) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = `500 13px ${fontMono}`;
      ctx.textAlign = 'right';
      ctx.fillText(row.meta, padX + 20 + innerW - 4, pY);
      ctx.textAlign = 'left';
    }
    pY += Math.max(1, row.primary.length) * 22 + 14;
  });

  cursorY += personnelH + gap;

  // 4. Armamento Card
  drawCard(cursorY, weaponH);
  ctx.fillStyle = '#fbbf24';
  ctx.font = `700 13px ${fontSans}`;
  ctx.fillText(
    `ARMAMENTO Y SERIALES (${commission.armamento.length} PIEZAS)`,
    padX + 20,
    cursorY + 28
  );
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(padX + 20, cursorY + 38, innerW, 1);

  let wY = cursorY + 62;
  weaponRows.forEach((row, idx) => {
    if (idx > 0) {
      ctx.fillStyle = 'rgba(30, 41, 59, 0.7)';
      ctx.fillRect(padX + 20, wY - 17, innerW, 1);
    }
    ctx.fillStyle = '#f1f5f9';
    ctx.font = `600 15px ${fontSans}`;
    row.primary.forEach((line, li) => {
      ctx.fillText(line, padX + 24, wY + li * 22);
    });
    if (row.serial) {
      ctx.fillStyle = '#fcd34d';
      ctx.font = `700 14px ${fontMono}`;
      ctx.textAlign = 'right';
      ctx.fillText(`SERIAL: ${row.serial}`, padX + 20 + innerW - 4, wY);
      ctx.textAlign = 'left';
    }
    let nextY = wY + Math.max(1, row.primary.length) * 22;
    if (row.sub.length > 0) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = `400 13px ${fontSans}`;
      row.sub.forEach((sl) => {
        ctx.fillText(sl, padX + 40, nextY);
        nextY += 19;
      });
    }
    wY = nextY + 16;
  });

  cursorY += weaponH + gap;

  // 5. Optional Notas Card
  if (notesH > 0) {
    drawCard(cursorY, notesH);
    ctx.fillStyle = '#94a3b8';
    ctx.font = `700 13px ${fontSans}`;
    ctx.fillText('OBSERVACIONES OPERATIVAS', padX + 20, cursorY + 28);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(padX + 20, cursorY + 38, innerW, 1);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = `400 15px ${fontSans}`;
    let ny = cursorY + 62;
    for (const nl of notesLines) {
      ctx.fillText(nl, padX + 20, ny);
      ny += 22;
    }
    cursorY += notesH + gap;
  }

  // Footer
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(padX, cursorY, contentW, 1);
  ctx.fillStyle = '#64748b';
  ctx.font = `600 12px ${fontMono}`;
  ctx.fillText(
    'SSC ESTADO FALCÓN · POLIFALCÓN · CONTROL OPERACIONAL',
    padX,
    cursorY + 26
  );
  if (consoleUrl?.trim()) {
    ctx.fillStyle = '#64748b';
    ctx.font = `400 11px ${fontMono}`;
    const trimmedUrl =
      consoleUrl.length > 82 ? `${consoleUrl.slice(0, 79)}...` : consoleUrl;
    ctx.fillText(trimmedUrl, padX, cursorY + 46);
  }
  ctx.textAlign = 'right';
  ctx.fillStyle = '#64748b';
  ctx.font = `500 12px ${fontMono}`;
  ctx.fillText(coordsText, width - padX, cursorY + 26);
  ctx.textAlign = 'left';

  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((result) => resolve(result), 'image/png', 0.96);
  });

  if (blob) {
    triggerBlobDownload(blob, filename);
  } else {
    const dataUrl = canvas.toDataURL('image/png');
    const anchor = document.createElement('a');
    anchor.href = dataUrl;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  }

  return filename;
}
