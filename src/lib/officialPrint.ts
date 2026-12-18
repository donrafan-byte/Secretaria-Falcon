import {
  COMMISSION_OUTCOME_LABELS,
  COMMISSION_STATUS_LABELS,
  DESTACAMENTO_META,
  INCIDENT_SEVERITY_LABELS,
  INCIDENT_TYPE_LABELS,
  SHIFT_TURN_LABELS,
  type Commission,
  type Incident,
  type ShiftHandover,
} from '../types/operations';
import { formatCoords } from './geo';
import { computeTrailDistanceKm } from '../hooks/useCommissionInactivity';
import type { DailyCommandSummary } from './dailyCommandReport';
import type { SitrepReportData } from './sitrepReport';
import type { BiDashboardAnalytics } from './biAnalytics';

function escapeHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDateTimeVE(date?: Date | null): string {
  const target = date ?? new Date();
  try {
    return new Intl.DateTimeFormat('es-VE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(target);
  } catch {
    return target.toISOString();
  }
}

function getEmblemAbsoluteUrl(): string {
  if (typeof window === 'undefined') return '/assets/escudo-ssc-falcon.png';
  return `${window.location.origin}/assets/escudo-ssc-falcon.png`;
}

function printHtmlDocument(title: string, bodyHtml: string): boolean {
  if (typeof document === 'undefined') return false;

  const fullHtml = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    @page { size: letter portrait; margin: 14mm 15mm; }
    * { box-sizing: border-box; }
    body {
      font-family: 'Segoe UI', Arial, Helvetica, sans-serif;
      color: #0f172a;
      background: #ffffff;
      margin: 0;
      padding: 0;
      font-size: 11px;
      line-height: 1.45;
    }
    .letterhead {
      display: flex;
      align-items: center;
      gap: 14px;
      border-bottom: 2.5px solid #7a142b;
      padding-bottom: 10px;
      margin-bottom: 14px;
    }
    .letterhead img {
      width: 64px;
      height: 64px;
      object-fit: contain;
    }
    .letterhead-text {
      flex: 1;
      text-align: center;
    }
    .letterhead-text .sup {
      font-size: 9px;
      font-weight: 700;
      letter-spacing: 0.6px;
      color: #334155;
      text-transform: uppercase;
    }
    .letterhead-text .main {
      font-size: 14px;
      font-weight: 800;
      color: #7a142b;
      margin: 2px 0;
      letter-spacing: 0.4px;
      text-transform: uppercase;
    }
    .letterhead-text .sub {
      font-size: 10px;
      font-weight: 600;
      color: #0f172a;
    }
    .doc-title-bar {
      background: #f1f5f9;
      border-left: 4px solid #047857;
      padding: 8px 12px;
      margin-bottom: 14px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
    }
    .doc-title-bar h1 {
      font-size: 13px;
      font-weight: 800;
      margin: 0;
      color: #0f172a;
      text-transform: uppercase;
    }
    .doc-title-bar .meta {
      font-size: 9.5px;
      color: #475569;
      text-align: right;
      font-family: Consolas, 'Courier New', monospace;
    }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 8px;
      margin-bottom: 14px;
    }
    .kpi-box {
      border: 1px solid #cbd5e1;
      border-radius: 4px;
      padding: 7px 9px;
      background: #f8fafc;
    }
    .kpi-label {
      font-size: 8.5px;
      font-weight: 700;
      text-transform: uppercase;
      color: #475569;
    }
    .kpi-value {
      font-size: 15px;
      font-weight: 800;
      color: #0f172a;
      margin-top: 2px;
      font-family: Consolas, 'Courier New', monospace;
    }
    .kpi-sub {
      font-size: 8.5px;
      color: #64748b;
    }
    h2 {
      font-size: 11px;
      font-weight: 800;
      text-transform: uppercase;
      color: #0f172a;
      border-bottom: 1px solid #cbd5e1;
      padding-bottom: 3px;
      margin: 14px 0 8px;
      letter-spacing: 0.3px;
    }
    .info-grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 6px 14px;
      margin-bottom: 10px;
    }
    .info-item {
      border-bottom: 1px dotted #e2e8f0;
      padding-bottom: 3px;
    }
    .info-item strong {
      color: #334155;
      font-size: 9.5px;
      text-transform: uppercase;
      display: block;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 12px;
      font-size: 10px;
    }
    th, td {
      border: 1px solid #cbd5e1;
      padding: 5px 6px;
      text-align: left;
      vertical-align: top;
    }
    th {
      background: #e2e8f0;
      font-weight: 700;
      text-transform: uppercase;
      font-size: 9px;
      color: #1e293b;
    }
    .mono { font-family: Consolas, 'Courier New', monospace; }
    .box-note {
      border: 1px solid #cbd5e1;
      background: #f8fafc;
      padding: 8px 10px;
      border-radius: 4px;
      margin-bottom: 10px;
      white-space: pre-wrap;
    }
    .alert-box {
      border: 1.5px solid #b91c1c;
      background: #fef2f2;
      color: #7f1d1d;
      padding: 8px 10px;
      border-radius: 4px;
      margin-bottom: 10px;
      font-weight: 600;
    }
    .ok-box {
      border: 1.5px solid #047857;
      background: #ecfdf5;
      color: #064e3b;
      padding: 8px 10px;
      border-radius: 4px;
      margin-bottom: 10px;
      font-weight: 600;
    }
    .signatures {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 18px;
      margin-top: 28px;
      page-break-inside: avoid;
    }
    .sig-col {
      text-align: center;
      padding-top: 28px;
    }
    .sig-line {
      border-top: 1px solid #0f172a;
      padding-top: 4px;
      font-size: 9.5px;
      font-weight: 700;
    }
    .sig-role {
      font-size: 8.5px;
      color: #475569;
    }
    .footer-stamp {
      margin-top: 18px;
      padding-top: 6px;
      border-top: 1px dashed #cbd5e1;
      display: flex;
      justify-content: space-between;
      font-size: 8.5px;
      color: #64748b;
    }
  </style>
</head>
<body>
  <div class="letterhead">
    <img src="${escapeHtml(getEmblemAbsoluteUrl())}" alt="Escudo SSC Falcón" />
    <div class="letterhead-text">
      <div class="sup">República Bolivariana de Venezuela · Gobernación del Estado Falcón</div>
      <div class="sup">Ente Rector de Seguridad Ciudadana y Órganos de Seguridad (OSC)</div>
      <div class="main">Secretaría de Seguridad Ciudadana del Estado Falcón</div>
      <div class="sub">Policía del Estado Falcón (Polifalcón) · Cuadrantes de Paz · Sala Situacional y Control Operativo</div>
    </div>
    <div style="width:64px"></div>
  </div>
  ${bodyHtml}
  <div class="footer-stamp">
    <span>Sistema de Comando y Control — Secretaría de Seguridad Ciudadana del Estado Falcón</span>
    <span>Generado: ${escapeHtml(formatDateTimeVE(new Date()))} (Hora Legal VET)</span>
  </div>
</body>
</html>`;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const win = iframe.contentWindow;
  const doc = win?.document;
  if (!win || !doc) {
    document.body.removeChild(iframe);
    return false;
  }

  doc.open();
  doc.write(fullHtml);
  doc.close();

  const cleanup = () => {
    window.setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }, 1500);
  };

  let printed = false;
  const runPrint = () => {
    if (printed) return;
    printed = true;
    try {
      win.focus();
      win.print();
    } finally {
      cleanup();
    }
  };

  const images = Array.from(doc.images || []);
  if (images.length === 0 || images.every((img) => img.complete)) {
    window.setTimeout(runPrint, 250);
  } else {
    let remaining = images.length;
    const onImgDone = () => {
      remaining -= 1;
      if (remaining <= 0) {
        window.setTimeout(runPrint, 120);
      }
    };
    images.forEach((img) => {
      if (img.complete) {
        onImgDone();
      } else {
        img.addEventListener('load', onImgDone, { once: true });
        img.addEventListener('error', onImgDone, { once: true });
      }
    });
    window.setTimeout(runPrint, 1400);
  }

  return true;
}

export function printDailyCommandReportOfficial(
  summary: DailyCommandSummary,
  commissions: Commission[],
  incidents: Incident[],
  officerLabel?: string
): boolean {
  const matchDest = (d?: string) =>
    summary.destacamento === 'ALL' || (d || 'REG-CENTRAL') === summary.destacamento;

  const activeComms = commissions.filter(
    (c) => matchDest(c.destacamento) && c.estado !== 'finalizada'
  );
  const finalizedComms = commissions
    .filter((c) => matchDest(c.destacamento) && c.estado === 'finalizada')
    .slice(0, 15);
  const recentIncidents = incidents
    .filter((i) => matchDest(i.destacamento))
    .slice(0, 15);

  const activeRows =
    activeComms.length === 0
      ? '<tr><td colspan="6" style="text-align:center;color:#64748b;">Sin comisiones activas en este ámbito.</td></tr>'
      : activeComms
          .map(
            (c) => `<tr>
              <td class="mono"><strong>${escapeHtml(c.codigo)}</strong></td>
              <td>${escapeHtml(c.destacamento || 'SSC-FALCON')}</td>
              <td>${escapeHtml(c.jefeGrado)} ${escapeHtml(c.jefeNombre)}</td>
              <td>${escapeHtml(c.sector)}</td>
              <td class="mono">${c.efectivos.length} eff / ${c.armamento.length} arm</td>
              <td>${escapeHtml(COMMISSION_STATUS_LABELS[c.estado])}</td>
            </tr>`
          )
          .join('');

  const finalizedRows =
    finalizedComms.length === 0
      ? '<tr><td colspan="6" style="text-align:center;color:#64748b;">Sin comisiones finalizadas registradas.</td></tr>'
      : finalizedComms
          .map(
            (c) => `<tr>
              <td class="mono"><strong>${escapeHtml(c.codigo)}</strong></td>
              <td>${escapeHtml(c.jefeGrado)} ${escapeHtml(c.jefeNombre)}</td>
              <td>${escapeHtml(c.resultadoCategoria ? COMMISSION_OUTCOME_LABELS[c.resultadoCategoria] : 'Finalizada')}</td>
              <td>${escapeHtml((c.resultadoResumen || 'Sin observaciones').slice(0, 110))}</td>
              <td>${c.armamentoRetornadoConforme === false ? 'CON NOVEDAD' : 'Conforme'}</td>
              <td>${escapeHtml(c.vistoBuenoPor || 'Pendiente Vo.Bo.')}</td>
            </tr>`
          )
          .join('');

  const incidentRows =
    recentIncidents.length === 0
      ? '<tr><td colspan="5" style="text-align:center;color:#64748b;">Sin novedades registradas.</td></tr>'
      : recentIncidents
          .map(
            (inc) => `<tr>
              <td>${escapeHtml(INCIDENT_TYPE_LABELS[inc.tipo])}</td>
              <td>${escapeHtml(inc.municipio)} — ${escapeHtml(inc.sector)}</td>
              <td>${escapeHtml(INCIDENT_SEVERITY_LABELS[inc.severidad])}</td>
              <td>${escapeHtml(inc.titulo)}</td>
              <td>${escapeHtml(inc.estado)}</td>
            </tr>`
          )
          .join('');

  const body = `
    <div class="doc-title-bar">
      <div>
        <h1>Parte Operativo Consolidado — ${escapeHtml(summary.destacamentoLabel)}</h1>
        <div style="font-size:10px;color:#334155;">Período evaluado: ${escapeHtml(summary.windowLabel)}</div>
      </div>
      <div class="meta">
        FECHA: ${escapeHtml(formatDateTimeVE(summary.generatedAt))}<br/>
        REF: SSCF-PO-${summary.generatedAt.getFullYear()}${String(summary.generatedAt.getMonth() + 1).padStart(2, '0')}${String(summary.generatedAt.getDate()).padStart(2, '0')}
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi-box">
        <div class="kpi-label">Comisiones Activas</div>
        <div class="kpi-value">${summary.totalActiveNow}</div>
        <div class="kpi-sub">${summary.activeTerrestre} Terrestres · ${summary.activeLacustre} Marítimas</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">Fuerza Desplegada</div>
        <div class="kpi-value">${summary.activePersonnelNow}</div>
        <div class="kpi-sub">${summary.activeWeaponsNow} armas asignadas</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">Cierres y Detenidos</div>
        <div class="kpi-value">${summary.finalizedInWindow} / ${summary.totalDetenidos}</div>
        <div class="kpi-sub">${summary.authorizedInWindow} autorizadas en período</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">Novedades / Chequeos</div>
        <div class="kpi-value">${summary.incidentsInWindow} / ${summary.verificationsInWindow}</div>
        <div class="kpi-sub">${summary.patrolPointsInWindow} puntos patrullados</div>
      </div>
    </div>

    ${
      summary.weaponReturnIssuesCount > 0 || summary.activeSosNow > 0
        ? `<div class="alert-box">ATENCIÓN DE COMANDO: ${
            summary.activeSosNow > 0 ? `${summary.activeSosNow} alerta(s) S.O.S activa(s). ` : ''
          }${
            summary.weaponReturnIssuesCount > 0
              ? `${summary.weaponReturnIssuesCount} comisión(es) reportaron novedad en retorno de armamento/parque.`
              : ''
          }</div>`
        : ''
    }

    <h2>1. Despliegue de Comisiones Activas (${activeComms.length})</h2>
    <table>
      <thead>
        <tr>
          <th>Código</th>
          <th>Unidad</th>
          <th>Jefe de Comisión</th>
          <th>Sector / Cuadrante</th>
          <th>Fuerza / Armas</th>
          <th>Estado</th>
        </tr>
      </thead>
      <tbody>${activeRows}</tbody>
    </table>

    <h2>2. Últimas Comisiones Finalizadas y Control de Visto Bueno</h2>
    <table>
      <thead>
        <tr>
          <th>Código</th>
          <th>Jefe de Comisión</th>
          <th>Resultado</th>
          <th>Resumen</th>
          <th>Retorno Parque</th>
          <th>Visto Bueno</th>
        </tr>
      </thead>
      <tbody>${finalizedRows}</tbody>
    </table>

    <h2>3. Novedades Operativas y Delictivas Recientes</h2>
    <table>
      <thead>
        <tr>
          <th>Tipo</th>
          <th>Municipio / Sector</th>
          <th>Severidad</th>
          <th>Descripción Breve</th>
          <th>Estado</th>
        </tr>
      </thead>
      <tbody>${incidentRows}</tbody>
    </table>

    <div class="signatures">
      <div class="sig-col">
        <div class="sig-line">${escapeHtml(officerLabel || 'Oficial de Guardia / Operaciones')}</div>
        <div class="sig-role">Elaborado por — Sala Situacional</div>
      </div>
      <div class="sig-col">
        <div class="sig-line">Dirección de Operaciones — Polifalcón</div>
        <div class="sig-role">Revisión Operativa</div>
      </div>
      <div class="sig-col">
        <div class="sig-line">Secretario de Seguridad Ciudadana</div>
        <div class="sig-role">Visto Bueno — Ente Rector Estado Falcón</div>
      </div>
    </div>
  `;

  return printHtmlDocument(`Parte Operativo SSC Falcón — ${summary.destacamentoLabel}`, body);
}

export function printCommissionActaOfficial(commission: Commission): boolean {
  const destLabel = commission.destacamento
    ? DESTACAMENTO_META[commission.destacamento]?.nombreCompleto || commission.destacamento
    : 'Secretaría de Seguridad Ciudadana — Estado Falcón';
  const trailKm = computeTrailDistanceKm(commission.gpsTrail);

  const personnelRows = commission.efectivos
    .map(
      (e, idx) => `<tr>
        <td class="mono">${idx + 1}</td>
        <td>${escapeHtml(e.grado)}</td>
        <td>${escapeHtml(e.nombre)}</td>
        <td class="mono">${escapeHtml(e.cedula)}</td>
        <td>${escapeHtml(e.rol)}</td>
      </tr>`
    )
    .join('');

  const weaponRows = commission.armamento
    .map(
      (w, idx) => `<tr>
        <td class="mono">${idx + 1}</td>
        <td>${escapeHtml(w.tipo)}</td>
        <td class="mono"><strong>${escapeHtml(w.serial)}</strong></td>
        <td>${escapeHtml(w.municion)}</td>
        <td>${escapeHtml(w.asignadoA)}</td>
      </tr>`
    )
    .join('');

  const closureSection =
    commission.estado === 'finalizada'
      ? `
        <h2>4. Resultado Operativo y Retorno de Parque</h2>
        <div class="${commission.armamentoRetornadoConforme === false ? 'alert-box' : 'ok-box'}">
          Retorno de Armamento, Munición y Vehículo: ${
            commission.armamentoRetornadoConforme === false
              ? `CON NOVEDAD — ${escapeHtml(commission.novedadArmamentoRetorno || 'Sin detalle especificado')}`
              : 'RECIBIDO CONFORME EN PARQUE SIN NOVEDAD'
          }
        </div>
        <div class="info-grid">
          <div class="info-item"><strong>Clasificación del Resultado</strong>${escapeHtml(
            commission.resultadoCategoria
              ? COMMISSION_OUTCOME_LABELS[commission.resultadoCategoria]
              : 'Finalizada'
          )}</div>
          <div class="info-item"><strong>Detenidos Registrados</strong>${commission.detenidosCount ?? 0}</div>
          <div class="info-item"><strong>Finalizada Por</strong>${escapeHtml(commission.finalizadaPor || `${commission.jefeGrado} ${commission.jefeNombre}`)}</div>
          <div class="info-item"><strong>Fecha / Hora de Cierre</strong>${escapeHtml(
            commission.finalizadaAt?.toDate ? formatDateTimeVE(commission.finalizadaAt.toDate()) : 'Registrada'
          )}</div>
          <div class="info-item"><strong>Visto Bueno de Comando</strong>${escapeHtml(
            commission.vistoBuenoPor
              ? `${commission.vistoBuenoPor} (${
                  commission.vistoBuenoAt?.toDate
                    ? formatDateTimeVE(commission.vistoBuenoAt.toDate())
                    : 'Aprobado'
                })`
              : 'Pendiente de firma de Comando'
          )}</div>
          <div class="info-item"><strong>Incautaciones / Retenciones</strong>${escapeHtml(
            commission.incautacionesResumen || 'Ninguna'
          )}</div>
        </div>
        <div class="box-note"><strong>Resumen del Resultado:</strong>\n${escapeHtml(
          commission.resultadoResumen || 'Sin novedades adicionales.'
        )}</div>
      `
      : '';

  const body = `
    <div class="doc-title-bar">
      <div>
        <h1>Acta de Comisión Operativa — ${escapeHtml(commission.codigo)}</h1>
        <div style="font-size:10px;color:#334155;">${escapeHtml(commission.nombre)}</div>
      </div>
      <div class="meta">
        ESTADO: ${escapeHtml(COMMISSION_STATUS_LABELS[commission.estado].toUpperCase())}<br/>
        MODALIDAD: ${commission.modalidad === 'aereo_dron' ? 'VUELO NO TRIPULADO (DRON)' : commission.modalidad === 'lacustre' ? 'MARÍTIMA / COSTERA' : 'TERRESTRE'}
      </div>
    </div>

    <h2>1. Datos de Adscripción, Mando y Ubicación</h2>
    <div class="info-grid">
      <div class="info-item"><strong>Región / Unidad Policial</strong>${escapeHtml(destLabel)}</div>
      <div class="info-item"><strong>Estación / PAC</strong>${escapeHtml(
        [commission.compania, commission.puesto].filter(Boolean).join(' · ') || 'Sede Central / General'
      )}</div>
      <div class="info-item"><strong>Autorizada Por</strong>${escapeHtml(commission.autorizadaPor || 'Secretaría de Seguridad Ciudadana — Estado Falcón')}</div>
      <div class="info-item"><strong>Jefe de Comisión</strong>${escapeHtml(commission.jefeGrado)} ${escapeHtml(commission.jefeNombre)} (${escapeHtml(commission.jefeCedula)})</div>
      <div class="info-item"><strong>Contacto Directo</strong><span class="mono">${escapeHtml(commission.jefeTelefono)}</span></div>
      <div class="info-item"><strong>Vehículo / Embarcación</strong>${escapeHtml(commission.vehiculoTipo)} · Placa/Sigla: <span class="mono">${escapeHtml(commission.vehiculoPlaca)}</span></div>
      <div class="info-item"><strong>Sector / Cuadrante de Paz</strong>${escapeHtml(commission.sector)}${commission.cuadrantePaz ? ` (${escapeHtml(commission.cuadrantePaz)})` : ''}</div>
      <div class="info-item"><strong>Última Posición GPS y Recorrido</strong><span class="mono">${escapeHtml(formatCoords(commission.lat, commission.lng))}</span>${trailKm > 0 ? ` · ${trailKm.toFixed(2)} km` : ''}</div>
    </div>

    ${
      commission.notas
        ? `<div class="box-note"><strong>Órdenes / Consignas Operativas:</strong> ${escapeHtml(commission.notas)}</div>`
        : ''
    }

    <h2>2. Funcionarios Policiales / Efectivos Integrantes (${commission.efectivos.length})</h2>
    <table>
      <thead>
        <tr>
          <th style="width:32px">#</th>
          <th>Grado</th>
          <th>Apellidos y Nombres</th>
          <th>Cédula</th>
          <th>Rol / Función</th>
        </tr>
      </thead>
      <tbody>${personnelRows}</tbody>
    </table>

    <h2>3. Armamento y Munición Asignados (${commission.armamento.length})</h2>
    <table>
      <thead>
        <tr>
          <th style="width:32px">#</th>
          <th>Tipo de Armamento</th>
          <th>Serial</th>
          <th>Munición</th>
          <th>Asignado a</th>
        </tr>
      </thead>
      <tbody>${weaponRows}</tbody>
    </table>

    ${closureSection}

    <div class="signatures">
      <div class="sig-col">
        <div class="sig-line">${escapeHtml(commission.jefeGrado)} ${escapeHtml(commission.jefeNombre)}</div>
        <div class="sig-role">Jefe de Comisión (${escapeHtml(commission.jefeCedula)})</div>
      </div>
      <div class="sig-col">
        <div class="sig-line">${escapeHtml(commission.autorizadaPor || 'Oficial de Operaciones')}</div>
        <div class="sig-role">Autorización / Control de Parque</div>
      </div>
      <div class="sig-col">
        <div class="sig-line">${escapeHtml(commission.vistoBuenoPor || 'Visto Bueno SSC Falcón')}</div>
        <div class="sig-role">Recibido Conforme — SSC Falcón / Polifalcón</div>
      </div>
    </div>
  `;

  return printHtmlDocument(`Acta Comisión ${commission.codigo} — SSC Falcón`, body);
}

export function printShiftHandoverActaOfficial(handover: ShiftHandover): boolean {
  const destLabel =
    DESTACAMENTO_META[handover.destacamento]?.nombreCompleto || handover.destacamento;
  const createdStr = handover.createdAt?.toDate
    ? formatDateTimeVE(handover.createdAt.toDate())
    : formatDateTimeVE(new Date());
  const receivedStr = handover.recibidoAt?.toDate
    ? formatDateTimeVE(handover.recibidoAt.toDate())
    : '';

  const body = `
    <div class="doc-title-bar">
      <div>
        <h1>Acta de Entrega y Recepción de Guardia</h1>
        <div style="font-size:10px;color:#334155;">${escapeHtml(destLabel)} · ${escapeHtml(SHIFT_TURN_LABELS[handover.turno])}</div>
      </div>
      <div class="meta">
        FECHA ACTA: ${escapeHtml(createdStr)}<br/>
        ESTATUS: ${handover.recibidoPor ? 'RECIBIDA CONFORME' : 'PENDIENTE RECEPCIÓN'}
      </div>
    </div>

    <div class="info-grid">
      <div class="info-item"><strong>Oficial Saliente (Entrega)</strong>${escapeHtml(handover.oficialSaliente)} (${escapeHtml(handover.oficialSalienteCedula || 'S/C')})</div>
      <div class="info-item"><strong>Oficial Entrante (Recibe)</strong>${escapeHtml(handover.oficialEntrante)} (${escapeHtml(handover.oficialEntranteCedula || 'S/C')})</div>
    </div>

    <div class="kpi-grid">
      <div class="kpi-box">
        <div class="kpi-label">Comisiones Activas</div>
        <div class="kpi-value">${handover.comisionesActivasCount}</div>
        <div class="kpi-sub">En relevo de guardia</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">Efectivos en Campo</div>
        <div class="kpi-value">${handover.efectivosEnCampo}</div>
        <div class="kpi-sub">Desplegados al relevo</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">Armamento en Campo</div>
        <div class="kpi-value">${handover.armasEnCampo}</div>
        <div class="kpi-sub">${handover.armamentoNovedadCount} con novedad retorno</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">Novedades Abiertas</div>
        <div class="kpi-value">${handover.novedadesAbiertasCount}</div>
        <div class="kpi-sub">En seguimiento operativo</div>
      </div>
    </div>

    <h2>1. Comisiones Activas Entregadas en Relevo</h2>
    <div class="box-note">${escapeHtml(
      handover.comisionesActivasResumen || 'Sin comisiones activas al momento del relevo.'
    )}</div>

    <h2>2. Observaciones, Consignas y Novedades de Relevo</h2>
    <div class="box-note">${escapeHtml(
      handover.observacionesRelevo || 'Sin novedad especial al momento de la entrega de guardia.'
    )}</div>

    <div class="${handover.recibidoPor ? 'ok-box' : 'alert-box'}">
      ${
        handover.recibidoPor
          ? `RECEPCIÓN DIGITAL CONFIRMADA POR: ${escapeHtml(handover.recibidoPor)} · ${escapeHtml(receivedStr)}`
          : 'PENDIENTE DE FIRMA DIGITAL DE RECEPCIÓN POR EL OFICIAL ENTRANTE.'
      }
    </div>

    <div class="signatures">
      <div class="sig-col">
        <div class="sig-line">${escapeHtml(handover.oficialSaliente)}</div>
        <div class="sig-role">Oficial de Guardia Saliente</div>
      </div>
      <div class="sig-col">
        <div class="sig-line">${escapeHtml(handover.recibidoPor || handover.oficialEntrante)}</div>
        <div class="sig-role">Oficial de Guardia Entrante</div>
      </div>
      <div class="sig-col">
        <div class="sig-line">Secretaría de Seguridad Ciudadana</div>
        <div class="sig-role">Visto Bueno — SSC Falcón</div>
      </div>
    </div>
  `;

  return printHtmlDocument(`Acta Entrega de Guardia — ${handover.destacamento}`, body);
}

function formatSitrepDrugPrint(grams: number): string {
  if (grams <= 0) return '0 g';
  if (grams >= 1000) {
    const kg = grams / 1000;
    return `${kg.toFixed(kg >= 10 ? 1 : 2)} kg`;
  }
  return `${Math.round(grams * 10) / 10} g`;
}

export function printSitrepOfficialPdf(
  sitrep: SitrepReportData,
  officerLabel?: string
): boolean {
  const orgRows =
    sitrep.organismos.length === 0
      ? '<tr><td colspan="8" style="text-align:center;color:#64748b;">Sin organismos registrados para este filtro.</td></tr>'
      : sitrep.organismos
          .map(
            (org) => `<tr>
              <td>
                <strong>${escapeHtml(org.shortLabel)}</strong><br/>
                <span style="font-size:8.5px;color:#475569;">${escapeHtml(org.categoryLabel)}</span>
              </td>
              <td class="mono">${org.unidadesActivas} unid.<br/>${org.efectivosDesplegados} eff.</td>
              <td class="mono"><strong>${org.procedimientos}</strong><br/><span style="font-size:8.5px;color:#475569;">${org.novedadesCount} nov · ${org.comisionesCount} com</span></td>
              <td class="mono">${org.detenidos}</td>
              <td class="mono">${org.vehiculosMotos}</td>
              <td class="mono">${org.armas} / ${org.municiones}</td>
              <td class="mono">${escapeHtml(formatSitrepDrugPrint(org.drogaGramos))}</td>
              <td>${escapeHtml(org.resumenCualitativo)}</td>
            </tr>`
          )
          .join('');

  const eventRows =
    sitrep.novedadesRelevantes.length === 0
      ? '<tr><td colspan="5" style="text-align:center;color:#64748b;">Sin novedades críticas o relevantes reportadas en el período evaluado.</td></tr>'
      : sitrep.novedadesRelevantes
          .map(
            (ev, idx) => `<tr>
              <td class="mono"><strong>${idx + 1}.</strong> ${escapeHtml(ev.horaFechaLabel)}</td>
              <td><strong>${escapeHtml(ev.municipio)}</strong><br/><span style="font-size:8.5px;color:#475569;">${escapeHtml(ev.sector)}</span></td>
              <td><strong>${escapeHtml(ev.organismoBadge)}</strong><br/><span style="font-size:8.5px;color:#475569;">${escapeHtml(ev.severidadLabel.toUpperCase())}</span></td>
              <td><strong>${escapeHtml(ev.titulo)}</strong><br/><span style="font-size:9px;color:#334155;">${escapeHtml(ev.descripcion.slice(0, 170))}${ev.descripcion.length > 170 ? '…' : ''}</span></td>
              <td>${
                ev.impactoItems.length > 0
                  ? escapeHtml(ev.impactoItems.join(' · '))
                  : escapeHtml(ev.estado.replace('_', ' '))
              }</td>
            </tr>`
          )
          .join('');

  const body = `
    <div class="doc-title-bar">
      <div>
        <h1>Parte Situacional Automatizado (SITREP)</h1>
        <div style="font-size:10px;color:#334155;margin-top:2px;">
          <strong>${escapeHtml(sitrep.range.label)}</strong> · ${escapeHtml(sitrep.alcanceLabel)}
        </div>
      </div>
      <div class="meta">
        <span style="display:inline-block;background:#7a142b;color:#fff;padding:1px 6px;border-radius:3px;font-weight:800;margin-bottom:3px;">
          CLASIFICACIÓN: ${escapeHtml(sitrep.clasificacion)}
        </span><br/>
        CORTE: ${escapeHtml(sitrep.fechaCorteLabel)}<br/>
        REF: ${escapeHtml(sitrep.codigoSitrep)}
      </div>
    </div>

    <h2>1. Resumen Estadístico Consolidado (KPIs Operativos)</h2>
    <div class="kpi-grid">
      <div class="kpi-box">
        <div class="kpi-label">Total Procedimientos</div>
        <div class="kpi-value">${sitrep.kpis.totalProcedimientos}</div>
        <div class="kpi-sub">${sitrep.kpis.novedadesRegistradas} nov. · ${sitrep.kpis.comisionesFinalizadas} cierres</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">Ciudadanos Detenidos</div>
        <div class="kpi-value">${sitrep.kpis.ciudadanosDetenidos}</div>
        <div class="kpi-sub">${sitrep.kpis.verificacionesRealizadas} chequeos SIIPOL</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">Vehículos / Motos Recup.</div>
        <div class="kpi-value">${sitrep.kpis.totalVehiculosMotosRecuperados}</div>
        <div class="kpi-sub">${sitrep.kpis.vehiculosRecuperados} veh. · ${sitrep.kpis.motosRecuperadas} motos</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">Armas / Municiones</div>
        <div class="kpi-value">${sitrep.kpis.armasIncautadas} / ${sitrep.kpis.municionesIncautadas}</div>
        <div class="kpi-sub">Armas / cartuchos incautados</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">Droga Incautada</div>
        <div class="kpi-value">${escapeHtml(sitrep.kpis.drogaIncautadaLabel)}</div>
        <div class="kpi-sub">${sitrep.kpis.drogaProcedimientos} procedimiento(s)</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">Asistencia / Emergencias</div>
        <div class="kpi-value">${sitrep.kpis.serviciosAsistencialesEmergencias}</div>
        <div class="kpi-sub">${sitrep.kpis.fallecidos} fall. · ${sitrep.kpis.lesionados} les.</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">Efectivos Desplegados</div>
        <div class="kpi-value">${sitrep.kpis.efectivosDesplegados}</div>
        <div class="kpi-sub">${sitrep.kpis.comisionesActivas} comisiones activas</div>
      </div>
      <div class="kpi-box">
        <div class="kpi-label">Patrullaje Preventivo</div>
        <div class="kpi-value">${sitrep.kpis.patrullajesRegistrados}</div>
        <div class="kpi-sub">Puntos georreferenciados</div>
      </div>
    </div>

    <h2>2. Desglose Operativo Cuantitativo y Cualitativo por Organismo (OSC + ZODI/ADI)</h2>
    <table>
      <thead>
        <tr>
          <th style="width:17%">Organismo Actuante</th>
          <th style="width:9%">Fuerza</th>
          <th style="width:10%">Proced.</th>
          <th style="width:6%">Det.</th>
          <th style="width:7%">Veh/Mot</th>
          <th style="width:9%">Arm/Mun</th>
          <th style="width:8%">Droga</th>
          <th>Síntesis Cualitativa y Cobertura Territorial</th>
        </tr>
      </thead>
      <tbody>${orgRows}</tbody>
    </table>

    <h2>3. Novedades de Mayor Relevancia por Municipio (Orden Cronológico)</h2>
    <table>
      <thead>
        <tr>
          <th style="width:13%">Fecha / Hora</th>
          <th style="width:18%">Municipio / Sector</th>
          <th style="width:13%">OSC / Nivel</th>
          <th>Hecho / Novedad Situacional</th>
          <th style="width:18%">Impacto / Balance</th>
        </tr>
      </thead>
      <tbody>${eventRows}</tbody>
    </table>

    <div class="signatures">
      <div class="sig-col">
        <div class="sig-line">${escapeHtml(officerLabel || 'Oficial de Guardia C2')}</div>
        <div class="sig-role">Elaborado por — Sala Situacional SSC Falcón</div>
      </div>
      <div class="sig-col">
        <div class="sig-line">Comando Conj. ZODI-12 / Dirección Operativa</div>
        <div class="sig-role">Articulación Cívico-Militar-Policial</div>
      </div>
      <div class="sig-col">
        <div class="sig-line">Secretario de Seguridad Ciudadana</div>
        <div class="sig-role">Visto Bueno — Ente Rector Estado Falcón</div>
      </div>
    </div>
  `;

  return printHtmlDocument(`${sitrep.codigoSitrep} — Parte Situacional SSC Falcón`, body);
}

export function printBiExecutiveReportOfficial(
  analytics: BiDashboardAnalytics,
  officerLabel?: string
): boolean {
  const kpiBoxes = analytics.kpis
    .map(
      (k) => `
      <div class="kpi-box">
        <div class="kpi-label">${escapeHtml(k.label)}</div>
        <div class="kpi-value">${escapeHtml(k.valueDisplay)}</div>
        <div class="kpi-sub">
          <strong>${escapeHtml(k.deltaLabel)}</strong><br/>
          Anterior: ${escapeHtml(k.previousDisplay)}
        </div>
      </div>`
    )
    .join('');

  const muniRows =
    analytics.performanceTable.length === 0
      ? '<tr><td colspan="8" style="text-align:center;color:#64748b;">Sin registros para los filtros seleccionados.</td></tr>'
      : analytics.performanceTable
          .map(
            (r, idx) => `<tr>
              <td class="mono">${idx + 1}</td>
              <td><strong>${escapeHtml(r.municipio)}</strong><br/><span style="font-size:8.5px;color:#475569;">${escapeHtml(r.subregionLabel)}</span></td>
              <td><strong>${escapeHtml(r.liderOrganismoLabel)}</strong> (${r.liderProcedimientos})</td>
              <td class="mono"><strong>${r.volumenTotal}</strong></td>
              <td class="mono">${r.incidencias}</td>
              <td class="mono">${r.procedimientos} / ${r.aprehendidos} det.</td>
              <td class="mono">${r.emergenciasPcBomberos}</td>
              <td class="mono">${r.tiempoRespuestaMin !== null ? `${r.tiempoRespuestaMin} min` : '—'} · ${r.efectividadPct !== null ? `${r.efectividadPct}%` : '—'}</td>
            </tr>`
          )
          .join('');

  const oscRows =
    analytics.byOrganism.length === 0
      ? '<tr><td colspan="6" style="text-align:center;color:#64748b;">Sin datos de organismos en este rango.</td></tr>'
      : analytics.byOrganism
          .map(
            (o) => `<tr>
              <td><strong>${escapeHtml(o.organismoLabel)}</strong></td>
              <td class="mono">${o.procedimientos}</td>
              <td class="mono">${o.aprehendidos}</td>
              <td class="mono">${o.recuperados}</td>
              <td class="mono">${o.armas}</td>
              <td class="mono">${o.preventivos}</td>
            </tr>`
          )
          .join('');

  const typologyRows = analytics.typologyDistribution
    .map(
      (t) => `<tr>
        <td><strong>${escapeHtml(t.label)}</strong></td>
        <td class="mono">${t.count}</td>
        <td class="mono">${t.pct}%</td>
      </tr>`
    )
    .join('');

  const slotRows = analytics.timeSlots
    .map(
      (s) => `<tr>
        <td><strong>${escapeHtml(s.label)}</strong> (${escapeHtml(s.hoursLabel)})</td>
        <td class="mono">${s.eventos}</td>
        <td class="mono">${s.delitos}</td>
        <td class="mono">${s.vialEmergencias}</td>
        <td class="mono">${s.sharePct}%</td>
      </tr>`
    )
    .join('');

  const body = `
    <div class="doc-title-bar">
      <div>
        <h1>Informe Ejecutivo de Estadísticas e Inteligencia Operativa</h1>
        <div style="font-size:10px;color:#334155;margin-top:2px;">
          <strong>${escapeHtml(analytics.periodLabel)}</strong> · Alcance: ${escapeHtml(analytics.scopeLabel)}
        </div>
      </div>
      <div class="meta">
        EVENTOS ANALIZADOS: ${analytics.totalEventosPeriodo}<br/>
        PICO TEMPORAL: ${escapeHtml(analytics.peakDayLabel)} (${analytics.peakDayCount})
      </div>
    </div>

    <h2>1. Indicadores Clave de Rendimiento Comparativos (KPIs)</h2>
    <div class="kpi-grid">
      ${kpiBoxes}
    </div>

    <h2>2. Desempeño por Municipio, Eje Territorial y Organismo Líder</h2>
    <table>
      <thead>
        <tr>
          <th style="width:28px">#</th>
          <th>Municipio / Eje</th>
          <th>OSC Líder</th>
          <th>Vol. Total</th>
          <th>Incidencia</th>
          <th>Proc. / Det.</th>
          <th>Emerg. PC/B</th>
          <th>Resp. / Efect.</th>
        </tr>
      </thead>
      <tbody>${muniRows}</tbody>
    </table>

    <h2>3. Efectividad Operativa por Organismo de Seguridad Ciudadana (OSC)</h2>
    <table>
      <thead>
        <tr>
          <th>Organismo Actuante</th>
          <th>Procedimientos</th>
          <th>Aprehendidos</th>
          <th>Veh./Motos Recup.</th>
          <th>Armas Incaut.</th>
          <th>Serv. Preventivos</th>
        </tr>
      </thead>
      <tbody>${oscRows}</tbody>
    </table>

    <div class="info-grid">
      <div>
        <h2>4. Distribución Tipológica de Eventos</h2>
        <table>
          <thead>
            <tr>
              <th>Tipología Operativa</th>
              <th>Eventos</th>
              <th>Proporción</th>
            </tr>
          </thead>
          <tbody>${typologyRows}</tbody>
        </table>
      </div>
      <div>
        <h2>5. Análisis por Franja Horaria Crítica</h2>
        <table>
          <thead>
            <tr>
              <th>Franja Horaria</th>
              <th>Total</th>
              <th>Delitos</th>
              <th>Vial / Emerg.</th>
              <th>%</th>
            </tr>
          </thead>
          <tbody>${slotRows}</tbody>
        </table>
      </div>
    </div>

    <div class="signatures">
      <div class="sig-col">
        <div class="sig-line">${escapeHtml(officerLabel || 'Sala Situacional e Inteligencia BI')}</div>
        <div class="sig-role">Análisis Estadístico — SSC Falcón</div>
      </div>
      <div class="sig-col">
        <div class="sig-line">Estado Mayor de Seguridad Falcón</div>
        <div class="sig-role">ZODI-12 / Dirección de Operaciones</div>
      </div>
      <div class="sig-col">
        <div class="sig-line">Secretario de Seguridad Ciudadana</div>
        <div class="sig-role">Aprobación Estratégica — Estado Falcón</div>
      </div>
    </div>
  `;

  return printHtmlDocument(
    `Informe Estadístico BI — SSC Falcón (${analytics.scopeLabel})`,
    body
  );
}
