import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

type JsPDFWithAutoTable = jsPDF & {
  lastAutoTable?: {
    finalY?: number;
  };
};

export interface UserManualPdfOptions {
  generatedBy?: string;
  userRoleLabel?: string;
}

const COLORS = {
  navy: [15, 41, 92] as [number, number, number],
  slateDark: [15, 23, 42] as [number, number, number],
  slatePanel: [23, 35, 52] as [number, number, number],
  blueAccent: [2, 132, 199] as [number, number, number],
  emerald: [5, 150, 105] as [number, number, number],
  amber: [217, 119, 6] as [number, number, number],
  crimson: [185, 28, 28] as [number, number, number],
  surface: [241, 245, 249] as [number, number, number],
  surfaceAlt: [248, 250, 252] as [number, number, number],
  border: [203, 213, 225] as [number, number, number],
  textDark: [30, 41, 59] as [number, number, number],
  textMuted: [100, 116, 139] as [number, number, number],
  white: [255, 255, 255] as [number, number, number],
};

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [15, 41, 92];
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [
    Number.isFinite(r) ? r : 15,
    Number.isFinite(g) ? g : 41,
    Number.isFinite(b) ? b : 92,
  ];
}

async function loadImageAsDataUrl(url: string): Promise<string | null> {
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const blob = await response.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        resolve(typeof reader.result === 'string' ? reader.result : null);
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function generateUserManualPdf(
  options: UserManualPdfOptions = {},
): Promise<string> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  }) as JsPDFWithAutoTable;

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 16;
  const contentWidth = pageWidth - marginX * 2;
  const topLimit = 24;
  const bottomLimit = pageHeight - 19;

  const now = new Date();
  const formattedDate = now.toLocaleDateString('es-VE', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  const fileDateStamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
    now.getDate(),
  ).padStart(2, '0')}`;

  const crestDataUrl = await loadImageAsDataUrl('/assets/escudo-ssc-falcon.png');

  let cursorY = topLimit;

  const ensureSpace = (neededMm: number) => {
    if (cursorY + neededMm > bottomLimit) {
      doc.addPage();
      cursorY = topLimit;
    }
  };

  const getLastTableY = (fallbackY: number): number => {
    const finalY = doc.lastAutoTable?.finalY;
    return typeof finalY === 'number' ? finalY : fallbackY;
  };

  const drawChapterHeader = (chapterNum: string, title: string, subtitle?: string) => {
    ensureSpace(26);
    if (cursorY > topLimit + 4) {
      cursorY += 4;
    }

    // Chapter badge + bar
    doc.setFillColor(...COLORS.navy);
    doc.roundedRect(marginX, cursorY, contentWidth, subtitle ? 15 : 11, 2, 2, 'F');

    doc.setFillColor(...COLORS.amber);
    doc.rect(marginX, cursorY, 3, subtitle ? 15 : 11, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(...COLORS.white);
    doc.text(`${chapterNum}  ${title.toUpperCase()}`, marginX + 6.5, cursorY + 7);

    if (subtitle) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.2);
      doc.setTextColor(203, 213, 225);
      doc.text(subtitle, marginX + 6.5, cursorY + 12.2);
    }

    cursorY += (subtitle ? 15 : 11) + 5;
  };

  const drawSubHeading = (title: string, accent: [number, number, number] = COLORS.blueAccent) => {
    ensureSpace(12);
    cursorY += 1.5;
    doc.setFillColor(...accent);
    doc.rect(marginX, cursorY - 3.2, 2.2, 4.8, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...COLORS.slateDark);
    doc.text(title, marginX + 4.5, cursorY + 0.5);
    cursorY += 5.5;
  };

  const drawParagraph = (text: string, fontSize = 9, color = COLORS.textDark) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(fontSize);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(text, contentWidth);
    const lineHeight = fontSize * 0.44;
    ensureSpace(lines.length * lineHeight + 3);
    doc.text(lines, marginX, cursorY);
    cursorY += lines.length * lineHeight + 2.5;
  };

  const drawBullets = (
    items: Array<{ lead?: string; text: string }>,
    bulletColor: [number, number, number] = COLORS.blueAccent,
  ) => {
    const lineHeight = 4.05;
    items.forEach((item) => {
      const fullText = item.lead ? `${item.lead}: ${item.text}` : item.text;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.8);
      const wrapped = doc.splitTextToSize(fullText, contentWidth - 6);
      ensureSpace(wrapped.length * lineHeight + 2.2);

      // Draw bullet dot
      doc.setFillColor(...bulletColor);
      doc.circle(marginX + 2.2, cursorY - 1.1, 0.9, 'F');

      if (item.lead) {
        // Render bold lead on first line if it fits cleanly, otherwise render wrapped block with bold prefix
        const leadPrefix = `${item.lead}: `;
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(...COLORS.slateDark);
        const leadWidth = doc.getTextWidth(leadPrefix);
        if (leadWidth < contentWidth - 28) {
          doc.text(leadPrefix, marginX + 5.5, cursorY);
          doc.setFont('helvetica', 'normal');
          doc.setTextColor(...COLORS.textDark);
          const firstLineRest = doc.splitTextToSize(item.text, contentWidth - 6 - leadWidth);
          doc.text(firstLineRest[0] || '', marginX + 5.5 + leadWidth, cursorY);
          if (firstLineRest.length > 1) {
            const remainderText = item.text.slice((firstLineRest[0] || '').length).trim();
            const restLines = doc.splitTextToSize(remainderText, contentWidth - 6);
            restLines.forEach((line: string, idx: number) => {
              doc.text(line, marginX + 5.5, cursorY + (idx + 1) * lineHeight);
            });
            cursorY += (restLines.length + 1) * lineHeight + 1.4;
          } else {
            cursorY += lineHeight + 1.4;
          }
        } else {
          doc.setFont('helvetica', 'normal');
          doc.setTextColor(...COLORS.textDark);
          doc.text(wrapped, marginX + 5.5, cursorY);
          cursorY += wrapped.length * lineHeight + 1.4;
        }
      } else {
        doc.setTextColor(...COLORS.textDark);
        doc.text(wrapped, marginX + 5.5, cursorY);
        cursorY += wrapped.length * lineHeight + 1.4;
      }
    });
    cursorY += 1.5;
  };

  const drawCalloutBox = (
    title: string,
    body: string,
    accent: [number, number, number] = COLORS.blueAccent,
    bg: [number, number, number] = COLORS.surface,
  ) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.6);
    const bodyLines = doc.splitTextToSize(body, contentWidth - 10);
    const boxHeight = 9 + bodyLines.length * 3.9 + 3.5;
    ensureSpace(boxHeight + 4);

    doc.setFillColor(...bg);
    doc.setDrawColor(...COLORS.border);
    doc.roundedRect(marginX, cursorY, contentWidth, boxHeight, 2, 2, 'FD');

    doc.setFillColor(...accent);
    doc.rect(marginX, cursorY, 2.8, boxHeight, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...accent);
    doc.text(title, marginX + 6, cursorY + 5.6);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...COLORS.textDark);
    doc.text(bodyLines, marginX + 6, cursorY + 10.4);

    cursorY += boxHeight + 4;
  };

  const drawRoleProfileCard = (
    levelTag: string,
    roleTitle: string,
    accent: [number, number, number],
    scope: string,
    duties: string[],
    restriction: string,
  ) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    const scopeLines = doc.splitTextToSize(scope, contentWidth - 10);
    const dutyLineCount = duties.reduce(
      (sum, d) => sum + doc.splitTextToSize(`• ${d}`, contentWidth - 12).length,
      0,
    );
    const restLines = doc.splitTextToSize(`Restricción / Límite: ${restriction}`, contentWidth - 10);
    const cardHeight = 14 + scopeLines.length * 3.8 + dutyLineCount * 3.8 + restLines.length * 3.8 + 8;

    ensureSpace(cardHeight + 4);

    doc.setFillColor(...COLORS.surfaceAlt);
    doc.setDrawColor(...COLORS.border);
    doc.roundedRect(marginX, cursorY, contentWidth, cardHeight, 2.2, 2.2, 'FD');

    // Header band inside card
    doc.setFillColor(...accent);
    doc.roundedRect(marginX, cursorY, contentWidth, 8.5, 2.2, 2.2, 'F');
    doc.rect(marginX, cursorY + 4.5, contentWidth, 4, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.6);
    doc.setTextColor(...COLORS.white);
    doc.text(`${levelTag}  —  ${roleTitle}`, marginX + 4.5, cursorY + 5.8);

    let innerY = cursorY + 13;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.4);
    doc.setTextColor(...COLORS.slateDark);
    doc.text(scopeLines, marginX + 5, innerY);
    innerY += scopeLines.length * 3.8 + 2;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.3);
    doc.setTextColor(...COLORS.textDark);
    duties.forEach((duty) => {
      const wrapped = doc.splitTextToSize(`- ${duty}`, contentWidth - 11);
      doc.text(wrapped, marginX + 6, innerY);
      innerY += wrapped.length * 3.8 + 0.6;
    });

    innerY += 1.5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.1);
    doc.setTextColor(...COLORS.crimson);
    doc.text(restLines, marginX + 5, innerY);

    cursorY += cardHeight + 4;
  };

  // =========================================================================
  // PORTADA INSTITUCIONAL (PÁGINA 1)
  // =========================================================================
  doc.setFillColor(...COLORS.slateDark);
  doc.rect(0, 0, pageWidth, 138, 'F');

  // Tactical accent strips
  doc.setFillColor(...COLORS.blueAccent);
  doc.rect(0, 138, pageWidth, 2.4, 'F');
  doc.setFillColor(...COLORS.amber);
  doc.rect(0, 140.4, pageWidth, 1.2, 'F');

  // Top institutional line
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(148, 163, 184);
  doc.text(
    'REPÚBLICA BOLIVARIANA DE VENEZUELA  ·  GOBERNACIÓN DEL ESTADO FALCÓN',
    pageWidth / 2,
    18,
    { align: 'center' },
  );

  // Official Crest or Vector Fallback
  if (crestDataUrl) {
    try {
      doc.addImage(crestDataUrl, 'PNG', pageWidth / 2 - 19, 24, 38, 38, undefined, 'FAST');
    } catch {
      doc.setDrawColor(...COLORS.amber);
      doc.setLineWidth(0.8);
      doc.circle(pageWidth / 2, 43, 16, 'S');
    }
  } else {
    doc.setDrawColor(...COLORS.amber);
    doc.setLineWidth(0.8);
    doc.circle(pageWidth / 2, 43, 16, 'S');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...COLORS.amber);
    doc.text('SSC FALCÓN', pageWidth / 2, 45, { align: 'center' });
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(125, 211, 252);
  doc.text('SECRETARÍA DE SEGURIDAD CIUDADANA DEL ESTADO FALCÓN', pageWidth / 2, 73, {
    align: 'center',
  });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(23);
  doc.setTextColor(...COLORS.white);
  doc.text('MANUAL DE USUARIO', pageWidth / 2, 88, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(251, 191, 36);
  doc.text('PLATAFORMA DE COMANDO Y CONTROL (C2)', pageWidth / 2, 98, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(226, 232, 240);
  const coverSubLines = doc.splitTextToSize(
    'Guía Técnica y Operacional para la Exposición, Capacitación y Uso Diario de Todos los Niveles de Acceso — Polifalcón · Cuadrantes de Paz · Organismos de Seguridad Ciudadana (OSC)',
    158,
  );
  doc.text(coverSubLines, pageWidth / 2, 110, { align: 'center' });

  // Badge pill on cover
  doc.setFillColor(...COLORS.navy);
  doc.setDrawColor(56, 189, 248);
  doc.roundedRect(pageWidth / 2 - 44, 123, 88, 8.5, 4, 4, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(224, 242, 254);
  doc.text('COBERTURA INTEGRAL: TODOS LOS NIVELES', pageWidth / 2, 128.5, { align: 'center' });

  // 4-Level Executive Overview Grid on lower half of Cover
  let coverY = 152;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...COLORS.navy);
  doc.text('ALCANCE POR NIVEL DE USUARIO EN LA PLATAFORMA', marginX, coverY);
  coverY += 6;

  const coverLevels: Array<{
    badge: string;
    title: string;
    desc: string;
    accent: [number, number, number];
  }> = [
    {
      badge: 'NIVEL 1',
      title: 'Administrador Principal / Mando Superior',
      desc: 'Gobierno total de la plataforma, autorización de accesos institucionales, Cadena de Mando, auditoría de integridad, respaldo JSON, SITREP 24h y Plan Candado.',
      accent: COLORS.navy,
    },
    {
      badge: 'NIVEL 2',
      title: 'Supervisor / Sala Situacional (Sede Fija)',
      desc: 'Monitoreo geoespacial de 3 paneles, registro directo de incidencias sin GPS, Control de Guardia y Relevo de Turno, Visto Bueno, Excel masivo, OVS PDF y OSINT.',
      accent: COLORS.blueAccent,
    },
    {
      badge: 'NIVEL 3',
      title: 'Operador OSC (Despliegue en Campo)',
      desc: 'Consola móvil con GPS automático, despliegue de comisiones (terrestre, marítima y dron/VANT), reporte fotográfico/video, alerta SOS y consulta SIIPOL.',
      accent: COLORS.emerald,
    },
    {
      badge: 'NIVEL 4',
      title: 'Solo Consulta (Observador Autorizado)',
      desc: 'Visualización controlada del mapa situacional, capas tácticas, Cuadrantes de Paz e indicadores ejecutivos sin permisos de modificación ni borrado.',
      accent: COLORS.amber,
    },
  ];

  const cardGap = 4;
  const halfW = (contentWidth - cardGap) / 2;
  coverLevels.forEach((lvl, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = marginX + col * (halfW + cardGap);
    const y = coverY + row * 34;

    doc.setFillColor(...COLORS.surfaceAlt);
    doc.setDrawColor(...COLORS.border);
    doc.roundedRect(x, y, halfW, 30, 2, 2, 'FD');

    doc.setFillColor(...lvl.accent);
    doc.rect(x, y, 2.8, 30, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.6);
    doc.setTextColor(...lvl.accent);
    doc.text(lvl.badge, x + 5.5, y + 6);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(...COLORS.slateDark);
    doc.text(lvl.title, x + 5.5, y + 11.2);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.7);
    doc.setTextColor(...COLORS.textMuted);
    const descLines = doc.splitTextToSize(lvl.desc, halfW - 8);
    doc.text(descLines, x + 5.5, y + 16.2);
  });

  // Institutional Metadata Footer Box on Cover
  const metaY = 232;
  doc.setFillColor(...COLORS.surface);
  doc.setDrawColor(...COLORS.border);
  doc.roundedRect(marginX, metaY, contentWidth, 42, 2.2, 2.2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLORS.navy);
  doc.text('FICHA DE CONTROL DOCUMENTAL', marginX + 5, metaY + 7);

  doc.setDrawColor(...COLORS.border);
  doc.line(marginX + 5, metaY + 9.5, marginX + contentWidth - 5, metaY + 9.5);

  const metaRows: Array<[string, string, string, string]> = [
    ['Ente Rector:', 'Secretaría de Seguridad Ciudadana — Estado Falcón', 'Versión:', 'Edición C2 v4.0'],
    ['Jurisdicción:', '25 Municipios · 5 Ejes Policiales · Litoral Falconiano', 'Fecha de Emisión:', formattedDate],
    [
      'Dirigido a:',
      'Administradores, Supervisores de Sala, Operadores OSC y Consulta',
      'Clasificación:',
      'Uso Institucional',
    ],
    [
      'Emitido por:',
      options.generatedBy || 'Sala Situacional / Comando de Control C2',
      'Perfil Emisor:',
      options.userRoleLabel || 'Nivel Institucional',
    ],
  ];

  let mY = metaY + 15;
  metaRows.forEach(([k1, v1, k2, v2]) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(...COLORS.textMuted);
    doc.text(k1, marginX + 5, mY);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...COLORS.slateDark);
    doc.text(v1, marginX + 27, mY);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...COLORS.textMuted);
    doc.text(k2, marginX + 116, mY);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...COLORS.slateDark);
    doc.text(v2, marginX + 143, mY);
    mY += 6.2;
  });

  // =========================================================================
  // PÁGINA 2: ÍNDICE TEMÁTICO Y CAPÍTULO 1
  // =========================================================================
  doc.addPage();
  cursorY = topLimit;

  drawChapterHeader(
    'ÍNDICE',
    'Contenido General del Manual de Usuario',
    'Estructura completa por módulos, flujos de trabajo y niveles de responsabilidad institucional',
  );

  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    headStyles: {
      fillColor: COLORS.navy,
      textColor: COLORS.white,
      fontSize: 8.5,
      fontStyle: 'bold',
      cellPadding: 2.8,
    },
    bodyStyles: {
      fontSize: 8.3,
      textColor: COLORS.textDark,
      cellPadding: 2.4,
    },
    alternateRowStyles: {
      fillColor: COLORS.surfaceAlt,
    },
    columnStyles: {
      0: { cellWidth: 16, halign: 'center', fontStyle: 'bold', textColor: COLORS.navy },
      1: { cellWidth: 68, fontStyle: 'bold' },
      2: { cellWidth: 'auto' },
    },
    head: [['Cap.', 'Sección del Manual', 'Temas y Funciones Especificadas']],
    body: [
      ['01', 'Arquitectura General de la Plataforma', 'Diseño de 3 paneles C2, consola móvil de campo y operación sin señal (modo offline).'],
      ['02', 'Acceso Institucional y Seguridad', 'Registro por correo + contraseña + CAPTCHA, selección de OSC y autorización por mando.'],
      ['03', 'Niveles de Usuario y Matriz de Permisos', 'Detalle de los 4 perfiles, doctrina Sede Fija vs Campo y tabla comparativa de permisos.'],
      ['04', 'Guías Paso a Paso por Nivel de Usuario', 'Procedimientos operativos diarios para Administrador, Supervisor, Operador OSC y Consulta.'],
      ['05', 'Mapa Situacional y Capas Tácticas', 'Límites de Falcón (25 municipios), mapas base, buscador unificado y trazado de rutas.'],
      ['06', 'Cadena de Mando, Cuadrantes y Excel', 'Directorio rápido, ficha de comandante y detenidos, Cuadrantes de Paz e importación Excel (15 columnas).'],
      ['07', 'Control de Guardia en Sala Situacional', 'Indicador de turno 08:00-08:00, consolidado de novedades y Relevo / Cierre de Turno.'],
      ['08', 'Campo, Control Vial, HidroMeteo y OSINT', 'Comisiones (tierra/mar/dron), SOS, Control Vial/PAC, Plan Candado, clima/OSINT y SIIPOL.'],
      ['09', 'Comando C2, BI, OVS PDF y SITREP 24h', 'Modo Presentación, boletines PDF del OVS, reportes Telegram y generación de SITREP 24h.'],
      ['10', 'Anexo: Simbología y Colores OSC', 'Paleta oficial de Organismos de Seguridad Ciudadana e insignias tácticas del mapa.'],
    ],
  });
  cursorY = getLastTableY(cursorY) + 8;

  // CAPÍTULO 1
  drawChapterHeader(
    'CAP. 01',
    'Visión General y Arquitectura de la Plataforma',
    'Entorno operacional unificado para el Estado Falcón (25 municipios · 5 ejes policiales · litoral costero)',
  );

  drawParagraph(
    'La Plataforma de Comando y Control (C2) de la Secretaría de Seguridad Ciudadana del Estado Falcón integra en tiempo real el despliegue de los Organismos de Seguridad Ciudadana (OSC), la Cadena de Mando territorial, los Cuadrantes de Paz, el Control de Guardia en Sala Situacional, la vigilancia HidroMeteo/OSINT y el análisis estadístico del delito.',
  );

  drawSubHeading('1.1 Arquitectura de 3 Paneles en Escritorio (Sala Situacional)');
  drawBullets([
    {
      lead: 'Panel Izquierdo (Control Táctico y Directorio)',
      text: 'Concentra dos pestañas operativas: (a) "Capas y Resumen", con el conmutador de capas del mapa (incluyendo Cuadrantes de Paz), filtros por eje/organismo y resumen vivo; y (b) "Cadena de Mando", un directorio rápido para localizar comandantes y registrar relevos.',
    },
    {
      lead: 'Panel Central (Mapa Situacional Geoespacial)',
      text: 'Muestra los límites oficiales exactos del Estado Falcón y sus 25 municipios, 3 cartografías base (Vial OSM, Relieve Topográfico y Satélite), buscador inteligente y visualización en tiempo real de unidades, cuadrantes, incidencias, PAC y alertas.',
    },
    {
      lead: 'Panel Derecho (Inspección Táctica y Control de Guardia)',
      text: 'Al seleccionar cualquier sede, unidad, cuadrante o novedad en el mapa, despliega su ficha completa en primer plano (Comandante, contacto directo, pie de fuerza, parque automotor y detenidos en resguardo). Incluye el botón permanente de Relevo de Guardia / Cierre de Turno para Supervisores.',
    },
  ]);

  drawSubHeading('1.2 Consola Móvil y Resiliencia Offline (Sierra, Occidente y Paraguaná)');
  drawBullets([
    {
      lead: 'Diseño Adaptativo Móvil',
      text: 'En teléfonos y tabletas de funcionarios en campo, la barra de navegación se adapta a pestañas inferiores de acceso táctil rápido (Mapa, Comisión, Reportes, SIIPOL y Menú) priorizando una sola mano.',
    },
    {
      lead: 'Cola de Sincronización Offline',
      text: 'Cuando una unidad patrulla en zonas sin cobertura celular o internet, las novedades, puntos patrullados y evidencias se resguardan automáticamente en memoria local cifrada del dispositivo y se sincronizan al servidor al recuperar señal sin pérdida de datos.',
    },
  ]);

  // =========================================================================
  // CAPÍTULO 2: ACCESO INSTITUCIONAL Y SEGURIDAD
  // =========================================================================
  doc.addPage();
  cursorY = topLimit;

  drawChapterHeader(
    'CAP. 02',
    'Acceso Institucional, Registro con CAPTCHA y Autorización',
    'Control estricto de identidad institucional, verificación humana y aprobación supervisada',
  );

  drawParagraph(
    'El acceso a la plataforma está reservado exclusivamente a personal autorizado de la Secretaría de Seguridad Ciudadana y los Organismos de Seguridad Ciudadana desplegados en el Estado Falcón. Todo usuario debe autenticarse con credenciales individuales y ser aprobado por el Mando antes de operar.',
  );

  drawSubHeading('2.1 Procedimiento de Registro e Inicio de Sesión');
  drawBullets([
    {
      lead: 'Paso 1 — Correo Institucional como Usuario',
      text: 'En la pantalla de acceso, el funcionario ingresa su correo electrónico institucional o personal autorizado como identificador único de usuario.',
    },
    {
      lead: 'Paso 2 — Contraseña Independiente',
      text: 'Cada funcionario crea y gestiona su propia contraseña independiente de acceso, protegiendo la trazabilidad individual de cada acción registrada.',
    },
    {
      lead: 'Paso 3 — Selección de Organismo OSC',
      text: 'Durante el registro, selecciona obligatoriamente la institución a la cual pertenece (SSC Falcón, Polifalcón, GNB CZGNB-13, ZODI-12, ADI, PNB, CONAS, CICPC, Polimiranda, Policarirubana, GOES, SIPEF, Bomberos, Protección Civil, VEN-911 u otro OSC).',
    },
    {
      lead: 'Paso 4 — Validación CAPTCHA',
      text: 'Completa el reto visual de seguridad (CAPTCHA) para bloquear accesos automatizados o no autorizados antes de enviar la solicitud.',
    },
    {
      lead: 'Paso 5 — Alerta y Autorización por Administrador / Supervisor',
      text: 'Al registrarse un usuario nuevo, el sistema genera de inmediato una alerta visible en la barra superior (botón "Usuarios" con contador rojo y campana de notificaciones). Hasta que un Administrador o Supervisor apruebe la solicitud y confirme el nivel de acceso, la cuenta permanece en estado Pendiente.',
    },
  ]);

  drawCalloutBox(
    'SEGURIDAD Y TRAZABILIDAD DE CUENTAS',
    'Todas las acciones críticas (registro de novedades, relevo de comandantes, cierre de guardia, carga de Excel, activación de Plan Candado y aprobaciones de acceso) quedan firmadas con el nombre, organismo, fecha y hora del funcionario autenticado. Al concluir el turno o retirarse de la estación, utilice siempre el botón de cierre de sesión desde el menú de Perfil/Ajustes.',
    COLORS.navy,
  );

  // =========================================================================
  // CAPÍTULO 3: NIVELES DE USUARIO Y MATRIZ DE PERMISOS
  // =========================================================================
  drawChapterHeader(
    'CAP. 03',
    'Niveles de Usuario, Doctrina Operativa y Matriz de Permisos',
    'Roles diferenciados para garantizar orden jerárquico, seguridad de la información y limpieza operativa',
  );

  drawCalloutBox(
    'REGLA DOCTRINAL FUNDAMENTAL: SEDE FIJA (SALA SITUACIONAL) VS. CAMPO (OPERADORES)',
    'Los perfiles de Administrador Principal y Supervisor operan desde la Sala Situacional fija: por doctrina NO requieren rastreo GPS ni disponen de botones de despliegue de comisiones en la barra izquierda; en su lugar, registran incidencias directas haciendo clic sobre el mapa, supervisan todas las unidades, gestionan la Cadena de Mando y ejecutan el Control de Guardia. Por el contrario, los Operadores OSC actúan en el terreno con GPS en vivo automático, despliegue de comisiones y visualización estrictamente aislada a sus propios registros.',
    COLORS.amber,
    [255, 251, 235],
  );

  drawRoleProfileCard(
    'NIVEL 1',
    'Administrador Principal / Mando Superior',
    COLORS.navy,
    'Autoridad máxima del sistema (Secretario de Seguridad Ciudadana, Director de Sala Situacional y Administradores designados).',
    [
      'Autoriza, suspende o cambia el nivel de acceso de nuevos funcionarios solicitantes.',
      'Administra el catálogo completo de Sedes OSC, Cadena de Mando, Cuadrantes de Paz, Zonas GEDO y Control Vial.',
      'Ejecuta la Auditoría de Integridad de Datos (detección y limpieza de registros huérfanos) y exporta respaldos completos en JSON.',
      'Emite reportes SITREP 24h, activa/desactiva Plan Candado, carga boletines PDF del OVS y presenta indicadores en Modo Comando C2.',
    ],
    'Opera desde sede fija (sin botón de GPS personal ni despliegue de comisiones en barra izquierda).',
  );

  drawRoleProfileCard(
    'NIVEL 2',
    'Supervisor / Oficial de Guardia en Sala Situacional',
    COLORS.blueAccent,
    'Coordinación operativa 24/7 en la Sala Situacional (turnos rotativos de guardia 08:00 - 08:00).',
    [
      'Supervisa el mapa situacional completo, comisiones activas de todos los OSC, alertas SOS y desvíos de geocerca.',
      'Registra incidencias directamente en sala con un clic en el mapa (sin requerir GPS) y otorga Visto Bueno a comisiones.',
      'Gestiona el Directorio de Cadena de Mando (relevo rápido de comandantes), importa plantillas Excel y verifica alertas OSINT.',
      'Ejecuta el Relevo de Guardia / Cierre de Turno consolidando novedades, pie de fuerza y detenidos en resguardo.',
    ],
    'Sede fija (sin GPS propio ni despliegue de comisiones). Acciones destructivas de sistema reservadas al Administrador.',
  );

  drawRoleProfileCard(
    'NIVEL 3',
    'Operador OSC (Funcionario Desplegado en Campo)',
    COLORS.emerald,
    'Patrulleros, jefes de comisión terrestre/marítima, operadores de dron/VANT y funcionarios de calle de cualquier OSC.',
    [
      'Comparte ubicación GPS automática en vivo ("Mi Posición GPS") durante su despliegue operacional.',
      'Inicia y finaliza comisiones (terrestre, marítima/costera o dron/VANT) con control de armamento y vehículo.',
      'Reporta novedades, puntos patrullados con fotografía/video georreferenciado, consultas SIIPOL y alertas SOS de apoyo inmediato.',
      'Consulta la capa de Cuadrantes de Paz (incluyendo teléfono oficial del cuadrante) y el monitor climático de su eje.',
    ],
    'Aislamiento de seguridad: solo visualiza sus propias comisiones y reportes; no accede a Comando C2, BI global, OVS ni gestión de usuarios.',
  );

  drawRoleProfileCard(
    'NIVEL 4',
    'Solo Consulta (Observador Institucional Autorizado)',
    COLORS.amber,
    'Enlace interinstitucional, analistas invitados o autoridades en modo visualización sin intervención directa.',
    [
      'Visualiza el Mapa Situacional, capas cartográficas, Cuadrantes de Paz, sedes OSC y alertas informativas.',
      'Consulta fichas tácticas de unidades, Monitor HidroMeteo/OSINT e indicadores permitidos según asignación.',
    ],
    'Modo estrictamente de solo lectura: no puede crear, editar, aprobar ni eliminar ningún registro del sistema.',
  );

  // MATRIZ DE PERMISOS
  drawSubHeading('3.1 Matriz Comparativa de Permisos por Módulo y Nivel de Acceso');
  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    headStyles: {
      fillColor: COLORS.slateDark,
      textColor: COLORS.white,
      fontSize: 8,
      fontStyle: 'bold',
      halign: 'center',
      cellPadding: 2.5,
    },
    bodyStyles: {
      fontSize: 7.7,
      textColor: COLORS.textDark,
      cellPadding: 2.2,
    },
    alternateRowStyles: { fillColor: COLORS.surfaceAlt },
    columnStyles: {
      0: { cellWidth: 58, fontStyle: 'bold', textColor: COLORS.slateDark },
      1: { cellWidth: 30, halign: 'center' },
      2: { cellWidth: 30, halign: 'center' },
      3: { cellWidth: 30, halign: 'center' },
      4: { cellWidth: 30, halign: 'center' },
    },
    head: [['Módulo / Funcionalidad', 'Administrador', 'Supervisor', 'Operador OSC', 'Solo Consulta']],
    body: [
      ['Mapa Situacional y Capas', 'Control Total', 'Control Total', 'Propios + Capas', 'Solo Lectura'],
      ['Capa Cuadrantes de Paz y Buscador', 'Ver / Editar', 'Ver / Editar', 'Consulta / Tel.', 'Solo Lectura'],
      ['Cadena de Mando y Relevos Rápidos', 'Ver / Editar', 'Ver / Editar', 'Solo Consulta', 'Solo Lectura'],
      ['Importación / Exportación Excel', 'Completo', 'Completo', 'No Permitido', 'No Permitido'],
      ['Control de Guardia / Relevo Turno', 'Ejecutar / Ver', 'Ejecutar / Ver', 'Indicador Turno', 'Indicador Turno'],
      ['Ingreso Directo Incidencia en Sala', 'Clic en Mapa', 'Clic en Mapa', 'Con GPS Campo', 'No Permitido'],
      ['Despliegue de Comisiones y GPS', 'Sede Fija (N/A)', 'Sede Fija (N/A)', 'Activo (Campo)', 'No Permitido'],
      ['Visto Bueno y Cierre de Comisiones', 'Aprobar', 'Aprobar', 'Solo Finalizar', 'No Permitido'],
      ['Alerta SOS (Botón de Pánico)', 'Recibir / Dirigir', 'Recibir / Dirigir', 'Emitir en Campo', 'Solo Lectura'],
      ['Monitor HidroMeteo & OSINT', 'Ver / Verificar', 'Ver / Verificar', 'Ver / Reportar', 'Solo Lectura'],
      ['Control Vial, PAC y Plan Candado', 'Activar / Editar', 'Activar / Editar', 'Reportar Vía', 'Solo Lectura'],
      ['Fuerza OSC, GEDO y Apresto Flota', 'Control Total', 'Crear / Editar', 'No Permitido', 'Solo Lectura'],
      ['Verificación SIIPOL', 'Supervisar', 'Supervisar', 'Registrar', 'No Permitido'],
      ['Comando C2, BI y Boletín OVS PDF', 'Completo', 'Completo', 'Restringido', 'Solo Lectura'],
      ['Parte SITREP 24h y Rep. Telegram', 'Generar / Enviar', 'Generar / Enviar', 'Rep. Campo', 'Solo Lectura'],
      ['Usuarios, Aprobaciones y Auditoría', 'Control Total', 'Aprobar Accesos', 'Solo Mi Perfil', 'Solo Mi Perfil'],
    ],
  });
  cursorY = getLastTableY(cursorY) + 6;

  // =========================================================================
  // CAPÍTULO 4: GUÍAS RÁPIDAS PASO A PASO POR NIVEL
  // =========================================================================
  doc.addPage();
  cursorY = topLimit;

  drawChapterHeader(
    'CAP. 04',
    'Guías Rápidas de Operación por Nivel de Usuario',
    'Secuencias prácticas paso a paso para inducción y uso diario en cada puesto de trabajo',
  );

  drawSubHeading('4.1 Flujo Diario del Administrador Principal / Mando Superior', COLORS.navy);
  drawBullets(
    [
      {
        lead: '1. Revisar Solicitudes de Acceso',
        text: 'Verifique el contador rojo en el botón "Usuarios" de la barra superior. Apruebe únicamente correos institucionales verificados asignando el rol y organismo correspondiente.',
      },
      {
        lead: '2. Supervisar Tablero Comando C2 y SITREP 24h',
        text: 'Ingrese a "Comando C2" para revisar indicadores consolidados, active el Modo Presentación en reuniones de Estado Mayor y genere el parte "SITREP 24h" desde la barra superior.',
      },
      {
        lead: '3. Mantener Cadena de Mando y Catálogos Actualizados',
        text: 'Use la pestaña "Cadena de Mando" en el panel izquierdo o la importación masiva desde Excel en "Fuerza OSC & GEDO" para reflejar cambios de comandantes, pie de fuerza o parque automotor.',
      },
      {
        lead: '4. Auditoría y Respaldo',
        text: 'Ejecute periódicamente la Auditoría de Integridad desde el panel de Administración para limpiar registros huérfanos y descargue respaldos JSON institucionales.',
      },
    ],
    COLORS.navy,
  );

  drawSubHeading('4.2 Flujo Diario del Supervisor / Sala Situacional', COLORS.blueAccent);
  drawBullets(
    [
      {
        lead: '1. Recibir la Guardia (08:00 - 08:00)',
        text: 'Verifique el indicador de Guardia en la barra superior y revise las novedades pendientes dejadas por el oficial saliente.',
      },
      {
        lead: '2. Monitoreo Continuo en 3 Paneles',
        text: 'Mantenga visible el Mapa Situacional con las capas prioritarias (Comisiones, Incidencias, Cuadrantes de Paz y Sedes OSC). Atienda en segundos cualquier alerta SOS o desvío de geocerca.',
      },
      {
        lead: '3. Registro Directo de Incidencias en Sala',
        text: 'Cuando ingrese un reporte por radio, llamada o VEN-911, utilice el botón "Incidencia en Sala" (sin GPS), haga clic sobre el punto exacto del mapa y complete los datos de la novedad.',
      },
      {
        lead: '4. Validar Comisiones, OSINT y Control Vial',
        text: 'Otorgue Visto Bueno a las comisiones desplegadas, valide alertas entrantes en "Monitor HidroMeteo & OSINT" y actualice bloqueos o cierres en "Control Vial / Plan Candado".',
      },
      {
        lead: '5. Ejecutar Relevo de Guardia / Cierre de Turno',
        text: 'Al concluir la jornada, presione "Relevo de Guardia / Cierre de Turno" en el panel derecho, verifique el consolidado automático (novedades, comisiones, pie de fuerza y detenidos), indique el Oficial Entrante y cierre el acta digital.',
      },
    ],
    COLORS.blueAccent,
  );

  drawSubHeading('4.3 Flujo Diario del Operador OSC (Campo / Móvil)', COLORS.emerald);
  drawBullets(
    [
      {
        lead: '1. Activar GPS y Desplegar Comisión',
        text: 'Al iniciar servicio, conceda permiso de ubicación GPS. Desde la pestaña "Comisiones" o botón de despliegue, registre tipo de operación (terrestre, marítima/costera o dron/VANT), vehículo, armamento y sector asignado.',
      },
      {
        lead: '2. Reportar Puntos Patrullados y Novedades',
        text: 'Durante el recorrido, capture evidencias fotográficas o de video directamente desde la app (se sellan automáticamente con coordenadas GPS y hora) y regístrelas en su comisión o como novedad.',
      },
      {
        lead: '3. Consultar Cuadrantes de Paz y SIIPOL',
        text: 'Active la capa Cuadrantes de Paz para identificar teléfonos y límites de su sector, y registre verificaciones de ciudadanos o vehículos en la pestaña "Verificación SIIPOL".',
      },
      {
        lead: '4. Botón SOS y Cierre de Comisión',
        text: 'Ante una emergencia crítica que requiera apoyo inmediato, active la Alerta SOS para notificar a Sala Situacional con su ubicación exacta. Al retornar a base, finalice la comisión con el resumen del servicio.',
      },
    ],
    COLORS.emerald,
  );

  drawSubHeading('4.4 Flujo del Usuario de Solo Consulta', COLORS.amber);
  drawBullets(
    [
      {
        lead: '1. Exploración Cartográfica y Filtros',
        text: 'Utilice los interruptores del panel izquierdo para activar o desactivar capas y el buscador superior del mapa para ubicar sectores, cuadrantes, sedes o municipios.',
      },
      {
        lead: '2. Inspección de Fichas e Indicadores',
        text: 'Haga clic en cualquier unidad o marcador para revisar su ficha táctica en el panel derecho y consulte el Monitor HidroMeteo o estadísticas habilitadas sin alterar registros.',
      },
    ],
    COLORS.amber,
  );

  // =========================================================================
  // CAPÍTULO 5: MAPA SITUACIONAL Y CAPAS TÁCTICAS
  // =========================================================================
  doc.addPage();
  cursorY = topLimit;

  drawChapterHeader(
    'CAP. 05',
    'Mapa Situacional, Capas Tácticas y Búsqueda Inteligente',
    'Cartografía oficial del Estado Falcón con búsqueda multicriterio y cálculo de rutas operacionales',
  );

  drawSubHeading('5.1 Cartografía Oficial y Controles del Mapa');
  drawBullets([
    {
      lead: 'Límites Oficiales de Falcón y 25 Municipios',
      text: 'El mapa delimita con trazo de alto contraste el territorio completo del Estado Falcón, sus 25 municipios y los 5 Ejes Policiales (Central, Península de Paraguaná, Oriental, Occidental y La Sierra).',
    },
    {
      lead: 'Selector de Mapa Base (3 Vistas)',
      text: 'Permite alternar en un clic entre: (1) Callejero Vial OSM (ideal para sectores urbanos y avenidas), (2) Relieve Topográfico (ideal para La Sierra y zonas rurales) y (3) Satélite de Alta Resolución (ideal para costas, Morrocoy e instalaciones).',
    },
    {
      lead: 'Control de Densidad de Pines',
      text: 'Ajuste la densidad o agrupación visual de marcadores cuando existan múltiples unidades cercanas para mantener el mapa legible en todo nivel de zoom.',
    },
  ]);

  drawSubHeading('5.2 Buscador Inteligente y Trazado de Rutas');
  drawParagraph(
    'En la parte superior del mapa se encuentra el buscador geoespacial unificado. Con solo escribir una palabra clave o código, el sistema localiza y centra el mapa automáticamente:',
  );
  drawBullets([
    {
      lead: 'Por Cuadrante de Paz o Sector',
      text: 'Escriba el código del cuadrante (ej. "P-01", "P-04", "C-01", "V-01") o el nombre de un sector/urbanización para identificar al instante qué unidad, comandante y teléfono oficial responden por esa zona.',
    },
    {
      lead: 'Por Unidad o Comandante',
      text: 'Busque por siglas ("CCP-01", "D-131", "ADI-121", "PC-SILVA"), nombre de sede o apellido del jefe de unidad.',
    },
    {
      lead: 'Por Coordenadas Exactas',
      text: 'Admite coordenadas decimales (ej. 11.4045, -69.6734) y grados/minutos/segundos (DMS) para posicionar un pin táctico exacto.',
    },
    {
      lead: 'Rutas Terrestres (OSRM) y Marítimas',
      text: 'Calcule distancia y tiempo estimado de llegada entre dos puntos o desde una sede/comisión hacia una emergencia SOS.',
    },
  ]);

  drawSubHeading('5.3 Capas Tácticas Conmutables (Panel Izquierdo)');
  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    headStyles: { fillColor: COLORS.navy, textColor: COLORS.white, fontSize: 8.2, cellPadding: 2.5 },
    bodyStyles: { fontSize: 8, textColor: COLORS.textDark, cellPadding: 2.2 },
    alternateRowStyles: { fillColor: COLORS.surfaceAlt },
    columnStyles: {
      0: { cellWidth: 46, fontStyle: 'bold', textColor: COLORS.slateDark },
      1: { cellWidth: 'auto' },
    },
    head: [['Capa del Mapa', 'Información Visualizada y Utilidad Operativa']],
    body: [
      ['Sedes y Unidades OSC', 'Comandos, CCP, Estaciones, Destacamentos GNB, ZODI, ADI, PNB, CICPC, CONAS, Bomberos y Protección Civil.'],
      ['Cuadrantes de Paz', 'Polígonos/zonas de cobertura con código, tipo (Urbano/Rural/Marítimo/Vial), sectores, unidad base y teléfono oficial.'],
      ['Comisiones Activas', 'Patrullas terrestres, lanchas costeras y drones/VANT desplegados con ubicación, ruta y estado de servicio.'],
      ['Incidencias / Novedades', 'Eventos registrados en sala o campo (accidentes, orden público, delitos, auxilios) codificados por severidad.'],
      ['Control Vial y PAC', 'Puntos de Atención al Ciudadano y novedades en Troncales 003, 004, Istmo y carreteras principales.'],
      ['Zonas GEDO', 'Áreas de incidencia de grupos estructurados de delincuencia organizada para prevención y vigilancia táctica.'],
      ['Salud y Auxilio', 'Hospitales, CDI, ambulatorios y centros de respuesta médica de referencia ante emergencias.'],
      ['Mapa de Calor', 'Concentración georreferenciada de incidencias para orientar el despliegue preventivo de patrullaje.'],
    ],
  });
  cursorY = getLastTableY(cursorY) + 6;

  // =========================================================================
  // CAPÍTULO 6: CADENA DE MANDO, CUADRANTES DE PAZ E IMPORTACIÓN EXCEL
  // =========================================================================
  doc.addPage();
  cursorY = topLimit;

  drawChapterHeader(
    'CAP. 06',
    'Cadena de Mando, Cuadrantes de Paz e Importación Excel',
    'Control nominal de comandantes, resguardo de detenidos, cobertura territorial y carga masiva oficial',
  );

  drawSubHeading('6.1 Cadena de Mando en Sedes, CCP, Destacamentos, ADI y PAC');
  drawParagraph(
    'Cada sede y unidad desplegada de los Organismos de Seguridad Ciudadana (Polifalcón, GNB, ZODI, ADI, PNB, CONAS, CICPC, Polimiranda, Policarirubana, GOES, SIPEF, Bomberos y Protección Civil) incorpora una ficha estandarizada de mando y apresto operacional:',
  );
  drawBullets([
    {
      lead: 'Código / Siglas de la Unidad',
      text: 'Identificador institucional único (ej. CCP-01, D-131, ADI-121, PC-SILVA) usado para búsqueda rápida y sincronización con Excel.',
    },
    {
      lead: 'Comandante / Jefe de Unidad',
      text: 'Grado o título profesional más Nombre y Apellido del responsable directo de la sede o comando.',
    },
    {
      lead: 'Enlace Directo (Teléfono / Frecuencia)',
      text: 'Número telefónico oficial y frecuencia/canal de radio para comunicación inmediata desde Sala Situacional.',
    },
    {
      lead: 'Apresto Operativo y Detenidos en Resguardo',
      text: 'Pie de fuerza activo, parque automotor operativo (patrullas, motos y ambulancias) y conteo actual vs. capacidad máxima de detenidos en resguardo (para comandos policiales y militares).',
    },
  ]);

  drawSubHeading('6.2 Ficha Táctica en Mapa y Directorio Rápido de Mando');
  drawBullets([
    {
      lead: 'Ficha Táctica al Clic en el Mapa',
      text: 'Al seleccionar cualquier unidad sobre el mapa, el panel derecho destaca en primer plano el bloque del Comandante/Jefe responsable, su teléfono/frecuencia de enlace, pie de fuerza, vehículos operativos y barra de ocupación de detenidos en resguardo.',
    },
    {
      lead: 'Pestaña "Cadena de Mando" (Panel Izquierdo)',
      text: 'Permite al Administrador o Supervisor filtrar el organigrama operativo por organismo o municipio y pulsar el botón de edición rápida cuando ocurre un relevo de comandante, actualizando el mapa al instante.',
    },
  ]);

  drawSubHeading('6.3 Capa y Gestión de Cuadrantes de Paz');
  drawBullets([
    {
      lead: 'Activación Inmediata',
      text: 'Active el interruptor "Cuadrantes de Paz" en la barra lateral izquierda para visualizar la red territorial sobre el mapa.',
    },
    {
      lead: 'Ficha Completa del Cuadrante',
      text: 'Muestra código (ej. P-01, P-04, C-01), tipo (Urbano, Rural, Marítimo o Vial), organismo responsable, CCP/unidad base, comandante a cargo, listado de sectores que abarca y el teléfono oficial del cuadrante.',
    },
    {
      lead: 'Identificación Inmediata por Sector',
      text: 'Escriba cualquier barrio, parroquia o código de cuadrante en el buscador del mapa para saber de inmediato qué unidad y comandante responden por esa zona.',
    },
  ]);

  drawSubHeading('6.4 Importación y Exportación Masiva desde Excel (.xlsx / .csv)');
  drawParagraph(
    'Desde el módulo "Fuerza OSC & GEDO" (o botón de importación en Cadena de Mando), el Administrador y el Supervisor pueden descargar la plantilla oficial en Excel o cargar archivos con la data institucional. Al subir un archivo, el sistema empareja automáticamente cada fila por "codigoUnidad" para actualizar unidades existentes sin crear duplicados.',
  );

  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    headStyles: { fillColor: COLORS.navy, textColor: COLORS.white, fontSize: 7.8, cellPadding: 2.2 },
    bodyStyles: { fontSize: 7.5, textColor: COLORS.textDark, cellPadding: 1.9 },
    alternateRowStyles: { fillColor: COLORS.surfaceAlt },
    columnStyles: {
      0: { cellWidth: 36, font: 'courier', fontStyle: 'bold', textColor: COLORS.navy },
      1: { cellWidth: 24, halign: 'center' },
      2: { cellWidth: 'auto' },
    },
    head: [['Columna Excel Exacta', 'Tipo', 'Descripción y Ejemplo de Carga Oficial']],
    body: [
      ['organismo', 'Obligatorio', 'Siglas/nombre del OSC (Polifalcón, GNB, ZODI, ADI, PNB, CONAS, CICPC, Bomberos, PC...).'],
      ['codigoUnidad', 'Obligatorio', 'Código único de la sede o comando (ej. CCP-01, D-131, ADI-121, PC-SILVA).'],
      ['nombreUnidad', 'Obligatorio', 'Nombre completo de la sede, estación, destacamento o PAC.'],
      ['ejeTerritorial', 'Obligatorio', 'Eje del Estado Falcón: Central, Península, Oriental, Occidental o La Sierra.'],
      ['municipio', 'Obligatorio', 'Nombre oficial del municipio falconiano (ej. Miranda, Carirubana, Silva).'],
      ['parroquia', 'Obligatorio', 'Parroquia donde se ubica la sede o punto de despliegue.'],
      ['lat / lng', 'Numérico', 'Coordenadas decimales GPS (ej. lat: 11.4045, lng: -69.6734).'],
      ['comandanteNombre', 'Obligatorio', 'Grado o título + Nombre y Apellido del Comandante o Jefe de Unidad.'],
      ['pieFuerza', 'Numérico', 'Cantidad total de funcionarios activos asignados a la unidad.'],
      ['patrullas', 'Numérico', 'Cantidad de unidades radiopatrullas o vehículos tácticos operativos.'],
      ['motos', 'Numérico', 'Cantidad de motocicletas operativas asignadas.'],
      ['ambulancias', 'Numérico', 'Cantidad de ambulancias o vehículos de rescate operativos.'],
      ['telefono', 'Texto', 'Número telefónico oficial o enlace directo de la unidad / comandante.'],
      ['estatus', 'Texto', 'Estado operativo: Operativa, Alerta, Mantenimiento o Inactiva.'],
      ['Campos Opcionales', 'Opcional', 'comandanteGrado, frecuenciaRadio, detenidosResguardo, detenidosCapacidad.'],
    ],
  });
  cursorY = getLastTableY(cursorY) + 6;

  // =========================================================================
  // CAPÍTULO 7: CONTROL DE GUARDIA EN SALA SITUACIONAL
  // =========================================================================
  doc.addPage();
  cursorY = topLimit;

  drawChapterHeader(
    'CAP. 07',
    'Control de Guardia en Sala Situacional (Relevo y Cierre)',
    'Continuidad operacional 24/7 mediante entrega y recepción formal de turno (08:00 - 08:00)',
  );

  drawSubHeading('7.1 Indicador Activo en Barra Superior');
  drawParagraph(
    'En la barra superior del sistema (junto al usuario autenticado) se muestra en todo momento un indicador discreto con el horario de guardia vigente ("Guardia: 08:00 - 08:00") y el nombre del Supervisor u Oficial de Guardia en turno. Al hacer clic sobre este indicador, el Supervisor accede directamente al panel de relevo.',
  );

  drawSubHeading('7.2 Procedimiento de Relevo de Guardia / Cierre de Turno');
  drawBullets([
    {
      lead: 'Paso 1 — Apertura desde el Panel Derecho',
      text: 'En el panel derecho del Supervisor se ubica el botón permanente "Relevo de Guardia / Cierre de Turno". Al pulsarlo se abre el acta de entrega y recepción.',
    },
    {
      lead: 'Paso 2 — Consolidado Automático del Turno Saliente',
      text: 'La plataforma calcula de manera automática el balance operacional del turno: total de novedades atendidas, incidencias críticas o abiertas, comisiones activas en calle, pie de fuerza total registrado, flota operativa y total de detenidos en resguardo.',
    },
    {
      lead: 'Paso 3 — Registro del Oficial Entrante y Consignas',
      text: 'El oficial saliente ingresa el grado y nombre del Oficial de Guardia Entrante, selecciona el horario del nuevo turno y documenta las observaciones o casos en seguimiento que deben quedar bajo vigilancia prioritaria.',
    },
    {
      lead: 'Paso 4 — Confirmación y Registro en Libro Digital',
      text: 'Al confirmar el cierre, el acta queda almacenada en el Libro Digital de Guardia con sello de fecha y hora, actualizando automáticamente el nombre del Oficial de Guardia en la barra superior.',
    },
  ]);

  // =========================================================================
  // CAPÍTULO 8: OPERACIONES DE CAMPO, CONTROL VIAL, HIDROMETEO & OSINT
  // =========================================================================
  drawChapterHeader(
    'CAP. 08',
    'Comisiones, Control Vial, Monitor HidroMeteo/OSINT y SIIPOL',
    'Módulos tácticos para ejecución en terreno, monitoreo en vivo y respuesta rápida',
  );

  drawSubHeading('8.1 Comisiones, Patrullaje (Terrestre, Marítimo, Dron/VANT) y SOS');
  drawBullets([
    {
      lead: 'Despliegue con Control Anti-Duplicidad',
      text: 'El sistema valida que un mismo vehículo o armamento no sea asignado simultáneamente a dos comisiones activas, evitando inconsistencias de inventario.',
    },
    {
      lead: 'Vigilancia de Geocerca (Desvío 5 km)',
      text: 'Si una comisión se desplaza fuera del radio operacional asignado a su sector o cuadrante (por defecto 5 km), el mapa muestra una alerta ámbar de desvío para verificación inmediata en Sala Situacional.',
    },
    {
      lead: 'Alerta SOS de Emergencia Crítica',
      text: 'Genera una señal pulsante roja con sonido en Sala Situacional y calcula automáticamente las unidades y sedes OSC más cercanas con distancia estimada para coordinar el apoyo.',
    },
  ]);

  drawSubHeading('8.2 Control Vial, PAC y Plan Candado');
  drawBullets([
    {
      lead: 'Alimentación Real de Datos Viales',
      text: 'El módulo de Control Vial se alimenta exclusivamente de los reportes reales ingresados por la Sala Situacional y los operadores desplegados en las Troncales 003 (Falcón–Zulia y Morón–Coro), Troncal 004 e Istmo (sin datos simulados ni ficticios).',
    },
    {
      lead: 'Activación de Plan Candado',
      text: 'Ante delitos de alto impacto, fugas o robos de vehículos, el Mando activa el "Plan Candado" indicando descripción del objetivo y ejes cerrados, destacando los PAC y puntos de cierre perimetral en el mapa para todos los organismos.',
    },
  ]);

  drawSubHeading('8.3 Monitor HidroMeteo & OSINT Unificado');
  drawBullets([
    {
      lead: 'Clima, Oleaje y Sismos en Vivo',
      text: 'Consulta en tiempo real variables meteorológicas (lluvia, viento, temperatura, oleaje costero) mediante Open-Meteo por eje territorial de Falcón para prevención ante lluvias intensas o marejadas.',
    },
    {
      lead: 'Inteligencia de Fuentes Abiertas (OSINT)',
      text: 'Integra el seguimiento de prensa regional y alertas ciudadanas en un solo módulo optimizado: permite registrar hallazgos, marcarlos como Verificados, geolocalizarlos en el mapa y escalarlos a incidencia formal en Sala.',
    },
  ]);

  drawSubHeading('8.4 Fuerza OSC & GEDO, Salud/Auxilio, Apresto Flota y SIIPOL');
  drawBullets([
    {
      lead: 'Módulo Unificado Fuerza OSC & GEDO',
      text: 'Consolida sin duplicidades las sedes OSC, la Cadena de Mando, las zonas de atención GEDO, centros de salud y el estado real del parque automotor (Apresto de Flota).',
    },
    {
      lead: 'Verificación SIIPOL',
      text: 'Permite a los operadores registrar verificaciones de cédulas y placas vehiculares durante operativos o puntos de control, marcando alertas de ciudadanos o vehículos solicitados.',
    },
  ]);

  // =========================================================================
  // CAPÍTULO 9: COMANDO C2, BI, OVS PDF, TELEGRAM Y SITREP 24H
  // =========================================================================
  doc.addPage();
  cursorY = topLimit;

  drawChapterHeader(
    'CAP. 09',
    'Comando C2, Estadísticas BI, OVS Semanal y SITREP 24h',
    'Herramientas ejecutivas de análisis delictivo, reportes estandarizados y presentación al Mando',
  );

  drawSubHeading('9.1 Sala Comando C2 y Modo Presentación');
  drawBullets([
    {
      lead: 'Tablero Ejecutivo de Indicadores',
      text: 'Resume en tiempo real comisiones activas, incidencias del día, pie de fuerza desplegado, operatividad de flota, alertas SOS y detenidos en resguardo por organismo y eje territorial.',
    },
    {
      lead: 'Modo Presentación (Pantalla Completa)',
      text: 'Oculta controles secundarios y amplía gráficos y KPIs para proyectar en televisores o videowall durante reuniones de la Secretaría, ZODI-12 o Gobernación.',
    },
  ]);

  drawSubHeading('9.2 Estadísticas BI, Delitos & Histórico y Carga de Boletín PDF OVS');
  drawBullets([
    {
      lead: 'Inteligencia de Negocios (BI) y Mapa de Calor',
      text: 'Compara incidencias por municipio, parroquia, categoría delictiva, día y franja horaria para sustentar decisiones operativas basadas en evidencia.',
    },
    {
      lead: 'Importación Local de Boletines PDF del OVS',
      text: 'El Supervisor o Administrador puede cargar directamente el boletín semanal en PDF del Observatorio Venezolano de Seguridad (OVS). El sistema extrae los indicadores, separa comparativos por año y genera un mapa coroplético municipal del Estado Falcón.',
    },
  ]);

  drawSubHeading('9.3 Reporte Oficial de Manifestaciones / Cierres de Vía (Telegram)');
  drawParagraph(
    'Al registrar o inspeccionar una incidencia de orden público, manifestación o cierre de vía, el botón de Reporte Telegram genera automáticamente el texto estandarizado institucional (*EN PROCESO* o *FINALIZO*) con fecha, hora, municipio, sector, cantidad estimada de personas, motivo y organismo actuante listo para copiar y difundir.',
  );

  drawSubHeading('9.4 Generador Automatizado de Parte Situacional (SITREP 24h)');
  drawBullets([
    {
      lead: 'Acceso Directo en Barra Superior',
      text: 'Pulse el botón verde "SITREP 24h" en la barra superior para consolidar toda la actividad de las últimas 24 horas en un parte estructurado.',
    },
    {
      lead: 'Múltiples Formatos de Salida',
      text: 'Exporte el parte en PDF institucional, imagen PNG para difusión rápida, texto estructurado o envío directo por WhatsApp y Telegram.',
    },
  ]);

  // =========================================================================
  // CAPÍTULO 10 (ANEXO): SIMBOLOGÍA DE COLORES E INSIGNIAS
  // =========================================================================
  doc.addPage();
  cursorY = topLimit;

  drawChapterHeader(
    'ANEXO',
    'Simbología Oficial de Colores OSC e Insignias del Mapa',
    'Referencia visual estándar para identificación rápida de fuerzas amigas, comandos y eventos tácticos',
  );

  drawSubHeading('A.1 Paleta Oficial de Organismos de Seguridad Ciudadana (OSC)');

  const oscPalette: Array<{ name: string; colorLabel: string; hex: string }> = [
    { name: 'SSC Falcón (Secretaría de Seguridad Ciudadana)', colorLabel: 'Azul Institucional', hex: '#0284C7' },
    { name: 'Polifalcón — Policía del Estado Falcón', colorLabel: 'Azul Claro', hex: '#38BDF8' },
    { name: 'VEN-911 Falcón (Emergencias)', colorLabel: 'Rojo Carmesí', hex: '#E11D48' },
    { name: 'PNB (Policía Nacional Bolivariana)', colorLabel: 'Azul Oscuro', hex: '#0F295C' },
    { name: 'Policía Municipal (Polimiranda / Policarirubana)', colorLabel: 'Amarillo', hex: '#FACC15' },
    { name: 'GNB (Guardia Nacional Bolivariana — CZGNB-13)', colorLabel: 'Vinotinto', hex: '#7A142B' },
    { name: 'CONAS (Comando Nacional Antiextorsión y Secuestro)', colorLabel: 'Negro', hex: '#05070A' },
    { name: 'CICPC (Cuerpo de Investigaciones Científicas)', colorLabel: 'Verde', hex: '#15803D' },
    { name: 'SEBIN / DGCIM', colorLabel: 'Índigo / Pizarra', hex: '#312E81' },
    { name: 'Guardacostas (Litoral Falconiano)', colorLabel: 'Turquesa', hex: '#0F766E' },
    { name: 'ZODI-12 Falcón / Ejército Bolivariano', colorLabel: 'Dorado / Oliva', hex: '#92400E' },
    { name: 'MILICIA — ADI (Área de Defensa Integral)', colorLabel: 'Beige', hex: '#E6D5B8' },
    { name: 'Protección Civil / Bomberos', colorLabel: 'Naranja / Rojo', hex: '#EA580C' },
    { name: 'Hospitales / CDI y Centros de Salud', colorLabel: 'Rosa / Esmeralda', hex: '#E11D48' },
    { name: 'Gobernación / Alcaldías', colorLabel: 'Púrpura / Violeta', hex: '#6B21A8' },
  ];

  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    headStyles: { fillColor: COLORS.slateDark, textColor: COLORS.white, fontSize: 8, cellPadding: 2.3 },
    bodyStyles: { fontSize: 7.8, textColor: COLORS.textDark, cellPadding: 2.1 },
    alternateRowStyles: { fillColor: COLORS.surfaceAlt },
    columnStyles: {
      0: { cellWidth: 18, halign: 'center' },
      1: { cellWidth: 106, fontStyle: 'bold', textColor: COLORS.slateDark },
      2: { cellWidth: 'auto' },
    },
    head: [['Color', 'Organismo / Institución', 'Denominación Oficial']],
    body: oscPalette.map((item) => ['', item.name, item.colorLabel]),
    didDrawCell: (data) => {
      if (data.section === 'body' && data.column.index === 0) {
        const item = oscPalette[data.row.index];
        if (!item) return;
        const rgb = hexToRgb(item.hex);
        const boxW = 9;
        const boxH = 4.2;
        const x = data.cell.x + (data.cell.width - boxW) / 2;
        const y = data.cell.y + (data.cell.height - boxH) / 2;
        doc.setFillColor(...rgb);
        doc.setDrawColor(100, 116, 139);
        doc.roundedRect(x, y, boxW, boxH, 0.8, 0.8, 'FD');
      }
    },
  });
  cursorY = getLastTableY(cursorY) + 7;

  drawSubHeading('A.2 Símbolos e Insignias Tácticas en el Mapa Situacional');

  const symbolRows: Array<{ label: string; detail: string; hex: string }> = [
    {
      label: 'Sede SSC Falcón (Símbolo de Sol)',
      detail: 'Ente Rector en Santa Ana de Coro (Mcpio. Miranda), identificado con insignia de sol dorado.',
      hex: '#0284C7',
    },
    {
      label: 'Ejes Policiales Polifalcón / CCPs (2 Estrellas)',
      detail: 'Eje Central, Península, Oriental, Occidental y La Sierra diferenciados por doble estrella.',
      hex: '#065F46',
    },
    {
      label: 'Patrullaje Vial Falcón (Amarillo · 1 Estrella)',
      detail: 'Control vial en Troncal 003 (Falcón–Zulia y Morón–Coro), Troncal 004 e Istmo.',
      hex: '#FACC15',
    },
    {
      label: 'Estaciones Policiales y PACs',
      detail: 'Estaciones y Puntos de Atención al Ciudadano distribuidos en los 25 municipios.',
      hex: '#DC2626',
    },
    {
      label: 'Comisión Terrestre / Marítima Activa',
      detail: 'Verde Esmeralda para patrullas terrestres; Cian para lanchas en el litoral y Morrocoy.',
      hex: '#10B981',
    },
    {
      label: 'Alerta SOS / Desvío de Geocerca',
      detail: 'Rojo pulsante para solicitud de apoyo urgente; Ámbar para desvío mayor a 5 km.',
      hex: '#EF4444',
    },
    {
      label: 'Manifestación / Cierre de Vía (Telegram)',
      detail: 'Fucsia para eventos de orden público con botón de parte oficial *EN PROCESO* / *FINALIZO*.',
      hex: '#D946EF',
    },
    {
      label: 'Cuadrantes de Paz y Zonas GEDO',
      detail: 'Verde menta para Cuadrantes de Paz; Rojo oscuro para polígonos de vigilancia GEDO.',
      hex: '#34D399',
    },
  ];

  autoTable(doc, {
    startY: cursorY,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    headStyles: { fillColor: COLORS.navy, textColor: COLORS.white, fontSize: 8, cellPadding: 2.3 },
    bodyStyles: { fontSize: 7.7, textColor: COLORS.textDark, cellPadding: 2.1 },
    alternateRowStyles: { fillColor: COLORS.surfaceAlt },
    columnStyles: {
      0: { cellWidth: 14, halign: 'center' },
      1: { cellWidth: 62, fontStyle: 'bold', textColor: COLORS.slateDark },
      2: { cellWidth: 'auto' },
    },
    head: [['Marca', 'Elemento Cartográfico', 'Significado Operacional']],
    body: symbolRows.map((row) => ['', row.label, row.detail]),
    didDrawCell: (data) => {
      if (data.section === 'body' && data.column.index === 0) {
        const row = symbolRows[data.row.index];
        if (!row) return;
        const rgb = hexToRgb(row.hex);
        const cx = data.cell.x + data.cell.width / 2;
        const cy = data.cell.y + data.cell.height / 2;
        doc.setFillColor(...rgb);
        doc.setDrawColor(71, 85, 105);
        doc.circle(cx, cy, 2.2, 'FD');
      }
    },
  });
  cursorY = getLastTableY(cursorY) + 8;

  ensureSpace(22);
  doc.setFillColor(...COLORS.slateDark);
  doc.roundedRect(marginX, cursorY, contentWidth, 18, 2, 2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  doc.setTextColor(...COLORS.white);
  doc.text(
    'SECRETARÍA DE SEGURIDAD CIUDADANA DEL ESTADO FALCÓN  ·  CENTRO DE COMANDO Y CONTROL (C2)',
    pageWidth / 2,
    cursorY + 7.2,
    { align: 'center' },
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `Documento oficial de referencia operativa y capacitación para todos los niveles de acceso · Emitido el ${formattedDate}`,
    pageWidth / 2,
    cursorY + 13.2,
    { align: 'center' },
  );

  // =========================================================================
  // ENCABEZADOS Y PIES DE PÁGINA EN PÁGINAS 2..N
  // =========================================================================
  const totalPages = doc.getNumberOfPages();
  for (let pageNum = 2; pageNum <= totalPages; pageNum++) {
    doc.setPage(pageNum);

    // Top running header
    doc.setDrawColor(...COLORS.navy);
    doc.setLineWidth(0.5);
    doc.line(marginX, 14.5, pageWidth - marginX, 14.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.4);
    doc.setTextColor(...COLORS.navy);
    doc.text('SECRETARÍA DE SEGURIDAD CIUDADANA DEL ESTADO FALCÓN', marginX, 12);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...COLORS.textMuted);
    doc.text('MANUAL DE USUARIO C2 — TODOS LOS NIVELES', pageWidth - marginX, 12, {
      align: 'right',
    });

    // Bottom running footer
    doc.setDrawColor(...COLORS.border);
    doc.setLineWidth(0.35);
    doc.line(marginX, pageHeight - 13.5, pageWidth - marginX, pageHeight - 13.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.3);
    doc.setTextColor(...COLORS.textMuted);
    doc.text(
      'Plataforma C2 Falcón · Polifalcón · Cuadrantes de Paz · Organismos de Seguridad Ciudadana',
      marginX,
      pageHeight - 9.2,
    );

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...COLORS.navy);
    doc.text(`Página ${pageNum} de ${totalPages}`, pageWidth - marginX, pageHeight - 9.2, {
      align: 'right',
    });
  }

  const fileName = `Manual_Usuario_SSC_Falcon_C2_${fileDateStamp}.pdf`;
  doc.save(fileName);
  return fileName;
}
