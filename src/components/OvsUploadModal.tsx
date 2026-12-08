import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Loader2,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { parseOvsPdfFile } from '../lib/ovsPdfParser';
import type { OvsWeeklyReport, OvsWeeklyReportPayload } from '../types/operations';

interface OvsUploadModalProps {
  open: boolean;
  existingReports: OvsWeeklyReport[];
  onClose: () => void;
  onSaveReport: (report: OvsWeeklyReportPayload) => Promise<void>;
}

function formatOvsId(year: number, weekNumber: number): string {
  const safeYear = Math.max(2020, Math.min(2100, Math.trunc(year) || new Date().getFullYear()));
  const safeWeek = Math.max(1, Math.min(53, Math.trunc(weekNumber) || 1));
  return `${safeYear}_SEM_${String(safeWeek).padStart(2, '0')}`;
}

export const OvsUploadModal: React.FC<OvsUploadModalProps> = ({
  open,
  existingReports,
  onClose,
  onSaveReport,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [pagesScanned, setPagesScanned] = useState<number>(0);
  const [parsedReport, setParsedReport] = useState<OvsWeeklyReportPayload | null>(null);

  // Editable metadata overrides (ensuring clean annual partitioning even if cover format shifts)
  const [editYear, setEditYear] = useState<number>(new Date().getFullYear());
  const [editWeek, setEditWeek] = useState<number>(1);
  const [editDateRange, setEditDateRange] = useState<string>('');
  const [editAccRange, setEditAccRange] = useState<string>('');

  const existingYears = useMemo(() => {
    return Array.from(new Set(existingReports.map((r) => r.year))).sort((a, b) => b - a);
  }, [existingReports]);

  const targetId = useMemo(() => formatOvsId(editYear, editWeek), [editYear, editWeek]);

  const existingSameId = useMemo(
    () => existingReports.find((r) => r.id === targetId),
    [existingReports, targetId]
  );

  const isNewAnnualCycle = useMemo(() => {
    if (existingYears.length === 0) return false;
    return !existingYears.includes(editYear);
  }, [existingYears, editYear]);

  if (!open) return null;

  const resetState = () => {
    setError(null);
    setWarnings([]);
    setPagesScanned(0);
    setParsedReport(null);
    setParsing(false);
    setSaving(false);
  };

  const handleClose = () => {
    if (saving || parsing) return;
    resetState();
    onClose();
  };

  const processFile = async (file: File) => {
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setError('Seleccione un archivo PDF oficial del Observatorio Venezolano de Seguridad Ciudadana (OVS).');
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setError('El archivo PDF excede el límite de 25 MB.');
      return;
    }

    setError(null);
    setWarnings([]);
    setParsedReport(null);
    setParsing(true);

    try {
      const result = await parseOvsPdfFile(file);
      setParsedReport(result.report);
      setWarnings(result.warnings);
      setPagesScanned(result.pagesScanned);
      setEditYear(result.report.year);
      setEditWeek(result.report.weekNumber);
      setEditDateRange(result.report.dateRange);
      setEditAccRange(result.report.accumulatedRange);
    } catch (err) {
      console.error('Error al procesar PDF OVS:', err);
      setError(
        err instanceof Error
          ? `No se pudo leer el archivo PDF: ${err.message}`
          : 'No se pudo leer el archivo PDF del OVS. Verifique que no esté protegido con contraseña ni sea únicamente una imagen escaneada.'
      );
    } finally {
      setParsing(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void processFile(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  };

  const handleConfirmSave = async () => {
    if (!parsedReport || saving) return;

    const safeYear = Math.max(2020, Math.min(2100, Math.trunc(editYear)));
    const safeWeek = Math.max(1, Math.min(53, Math.trunc(editWeek)));
    const canonicalId = formatOvsId(safeYear, safeWeek);
    const canonicalWeekLabel = `SEM_${String(safeWeek).padStart(2, '0')}_${safeYear}`;

    const finalPayload: OvsWeeklyReportPayload = {
      ...parsedReport,
      id: canonicalId,
      year: safeYear,
      weekNumber: safeWeek,
      weekLabel: canonicalWeekLabel,
      weeklyWoW: {
        ...parsedReport.weeklyWoW,
        currLabel: canonicalWeekLabel,
      },
      weeklyYoY: {
        ...parsedReport.weeklyYoY,
        currLabel: canonicalWeekLabel,
      },
      dateRange: (editDateRange.trim() || parsedReport.dateRange || `SEM ${safeWeek} ${safeYear}`).slice(0, 80),
      accumulatedRange: (
        editAccRange.trim() ||
        parsedReport.accumulatedRange ||
        `01ENE${String(safeYear).slice(-2)} AL CIERRE SEM ${safeWeek}`
      ).slice(0, 80),
    };

    setSaving(true);
    setError(null);
    try {
      await onSaveReport(finalPayload);
      resetState();
      onClose();
    } catch (err) {
      console.error('Error guardando boletín OVS:', err);
      setError(
        err instanceof Error
          ? `No se pudo guardar el boletín en la base de datos: ${err.message}`
          : 'No se pudo guardar el boletín OVS en Firestore. Verifique sus permisos de Supervisor o Administrador.'
      );
    } finally {
      setSaving(false);
    }
  };

  const municipalityTotal = parsedReport
    ? parsedReport.municipalities.reduce((acc, m) => acc + m.total, 0)
    : 0;

  return (
    <div
      className="fixed inset-0 z-[1200] flex items-center justify-center bg-slate-950/80 p-3 backdrop-blur-sm sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ovs-upload-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-700/80 bg-slate-900 text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950/70 px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
              <FileSpreadsheet className="h-5 w-5" />
            </div>
            <div>
              <h2 id="ovs-upload-title" className="text-base font-semibold tracking-tight text-white">
                Cargar Boletín Semanal OVS (PDF Oficial)
              </h2>
              <p className="text-xs text-slate-400">
                Lectura 100% local en su dispositivo · Separación automática por año estadístico y semana
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={saving || parsing}
            className="rounded-lg border border-slate-700/80 bg-slate-800/80 p-1.5 text-slate-300 transition hover:bg-slate-700 hover:text-white disabled:opacity-50"
            aria-label="Cerrar ventana"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {/* Drop zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={handleDrop}
            onClick={() => !parsing && !saving && fileInputRef.current?.click()}
            className={`cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition ${
              dragging
                ? 'border-emerald-400 bg-emerald-500/10'
                : 'border-slate-700 bg-slate-950/50 hover:border-slate-500 hover:bg-slate-950/80'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf,.pdf"
              onChange={handleFileChange}
              className="hidden"
            />
            {parsing ? (
              <div className="flex flex-col items-center gap-2 py-2">
                <Loader2 className="h-8 w-8 animate-spin text-emerald-400" />
                <p className="text-sm font-medium text-white">Analizando estructura y tablas del PDF OVS…</p>
                <p className="text-xs text-slate-400">
                  Extrayendo ranking nacional, comparativo trienal, 25 municipios y cuadrantes prioritarios
                </p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <div className="flex h-11 w-11 items-center justify-center rounded-full border border-slate-700 bg-slate-800/90 text-emerald-400">
                  <Upload className="h-5 w-5" />
                </div>
                <p className="text-sm font-medium text-slate-100">
                  {parsedReport
                    ? `Archivo cargado: ${parsedReport.sourceFileName} (clic para seleccionar otro PDF)`
                    : 'Arrastre aquí el PDF semanal del OVS (ej. FALCON_SEM_48_2026.pdf) o haga clic para buscarlo'}
                </p>
                <p className="text-xs text-slate-400">
                  Compatible con boletines semanales 2026, 2027 y años futuros · Sin costo de IA ni subida a terceros
                </p>
              </div>
            )}
          </div>

          {error && (
            <div className="flex items-start gap-2.5 rounded-lg border border-red-500/40 bg-red-950/50 p-3 text-xs text-red-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">{error}</span>
            </div>
          )}

          {/* Parsed Verification Preview */}
          {parsedReport && (
            <div className="space-y-4">
              {/* Annual Separation Notice */}
              {isNewAnnualCycle ? (
                <div className="flex items-start gap-2.5 rounded-lg border border-cyan-500/40 bg-cyan-950/40 p-3.5 text-xs text-cyan-100">
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />
                  <div>
                    <p className="font-semibold text-cyan-200">
                      Nuevo Ciclo Anual Detectado: Año Estadístico {editYear}
                    </p>
                    <p className="mt-0.5 text-cyan-100/80">
                      Este boletín abrirá un ciclo independiente para el año <strong>{editYear}</strong> (ID:{' '}
                      <span className="font-mono">{targetId}</span>). Los acumulados, gráficos semanales y
                      cuadrantes de años anteriores ({existingYears.join(', ')}) permanecerán intactos y
                      separados en su propio selector anual.
                    </p>
                  </div>
                </div>
              ) : existingSameId ? (
                <div className="flex items-start gap-2.5 rounded-lg border border-amber-500/40 bg-amber-950/40 p-3.5 text-xs text-amber-100">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  <div>
                    <p className="font-semibold text-amber-200">
                      Actualización de Semana Existente ({targetId})
                    </p>
                    <p className="mt-0.5 text-amber-100/80">
                      Ya existe un boletín guardado para la Semana {String(editWeek).padStart(2, '0')} del año{' '}
                      {editYear}. Al confirmar se actualizará únicamente esta semana con los datos del nuevo PDF.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-2.5 rounded-lg border border-emerald-500/35 bg-emerald-950/35 p-3 text-xs text-emerald-100">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <div>
                    <span className="font-semibold text-emerald-200">
                      PDF verificado ({pagesScanned} páginas escaneadas).
                    </span>{' '}
                    Se registrará como <span className="font-mono font-semibold">{targetId}</span> dentro del
                    ciclo anual <strong>{editYear}</strong>.
                  </div>
                </div>
              )}

              {/* Editable Year / Week Partition Controls */}
              <div className="grid grid-cols-1 gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4 sm:grid-cols-4">
                <div>
                  <label className="mb-1 flex items-center gap-1 text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    <Calendar className="h-3 w-3" /> Año Estadístico
                  </label>
                  <input
                    type="number"
                    min={2020}
                    max={2100}
                    value={editYear}
                    onChange={(e) => setEditYear(Number(e.target.value) || new Date().getFullYear())}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 font-mono text-sm font-semibold text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    Semana Nro. (1–53)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={53}
                    value={editWeek}
                    onChange={(e) => setEditWeek(Number(e.target.value) || 1)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 font-mono text-sm font-semibold text-white focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    Rango de la Semana
                  </label>
                  <input
                    type="text"
                    value={editDateRange}
                    onChange={(e) => setEditDateRange(e.target.value)}
                    placeholder="LUN 16NOV26 AL DOM 22NOV26"
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-4">
                  <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    Período Acumulado Anual
                  </label>
                  <input
                    type="text"
                    value={editAccRange}
                    onChange={(e) => setEditAccRange(e.target.value)}
                    placeholder="01ENE26 HASTA 22NOV26"
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-sm text-slate-100 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Extraction Summary Cards */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    Total Acumulado
                  </p>
                  <p className="mt-1 font-mono text-xl font-bold text-white">
                    {parsedReport.multiYearTotal.y2.toLocaleString('es-VE')}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    Var. {parsedReport.comparisonYears[1]}→{parsedReport.comparisonYears[2]}:{' '}
                    <span
                      className={
                        parsedReport.multiYearTotal.varY1vsY2 > 0
                          ? 'font-semibold text-red-400'
                          : parsedReport.multiYearTotal.varY1vsY2 < 0
                            ? 'font-semibold text-sky-400'
                            : 'font-semibold text-emerald-400'
                      }
                    >
                      {parsedReport.multiYearTotal.varY1vsY2 > 0 ? '+' : ''}
                      {parsedReport.multiYearTotal.varY1vsY2}%
                    </span>
                  </p>
                </div>

                <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    Ranking Nacional
                  </p>
                  <p className="mt-1 font-mono text-xl font-bold text-white">
                    #{parsedReport.nationalGeneral.rank}
                    <span className="ml-1.5 text-xs font-normal text-slate-400">
                      ({parsedReport.nationalGeneral.pct}%)
                    </span>
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    Homicidio: <strong className="text-slate-200">#{parsedReport.nationalHomicide.rank}</strong> (
                    {parsedReport.nationalHomicide.count})
                  </p>
                </div>

                <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    Municipios (25)
                  </p>
                  <p className="mt-1 font-mono text-xl font-bold text-white">
                    {parsedReport.municipalities.length}
                    <span className="text-sm font-normal text-slate-400">/25</span>
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    Suma municipal: <span className="font-mono text-slate-200">{municipalityTotal}</span>
                  </p>
                </div>

                <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    Cuadrantes / Semanal
                  </p>
                  <p className="mt-1 font-mono text-xl font-bold text-white">
                    {parsedReport.cuadranteTables.length}
                    <span className="ml-1 text-xs font-normal text-slate-400">tablas</span>
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    Sem. {parsedReport.weeklyWoW.total.curr} casos ({parsedReport.cuadrantePrevYear}/
                    {parsedReport.cuadranteCurrYear})
                  </p>
                </div>
              </div>

              {/* Quick Top-5 Municipalities Preview */}
              {parsedReport.municipalities.length > 0 && (
                <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-3.5">
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                    <FileText className="h-3.5 w-3.5 text-emerald-400" />
                    Vista previa · Top 5 Municipios con Mayor Incidencia ({editYear})
                  </p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-5">
                    {parsedReport.municipalities.slice(0, 5).map((m, idx) => (
                      <div
                        key={m.municipioId}
                        className="rounded-md border border-slate-800 bg-slate-900/90 px-2.5 py-2"
                      >
                        <p className="truncate text-[11px] text-slate-400">
                          {idx + 1}. {m.municipio}
                        </p>
                        <p className="mt-0.5 font-mono text-sm font-bold text-white">
                          {m.total} <span className="text-[10px] font-normal text-slate-400">casos</span>
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Parser Warnings */}
              {warnings.length > 0 && (
                <div className="rounded-lg border border-amber-500/35 bg-amber-950/30 p-3 text-xs text-amber-200">
                  <p className="mb-1 font-semibold">Observaciones de lectura:</p>
                  <ul className="list-disc space-y-0.5 pl-4 text-amber-200/90">
                    {warnings.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 bg-slate-950/80 px-5 py-3.5">
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            <span>Registro auditado en Firestore · ID canónico: {parsedReport ? targetId : 'AAAA_SEM_SS'}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleClose}
              disabled={saving || parsing}
              className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-700 disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => void handleConfirmSave()}
              disabled={!parsedReport || saving || parsing}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Guardando boletín…
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Guardar {parsedReport ? targetId : 'Boletín OVS'}
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
