import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
  X,
} from 'lucide-react';
import type { ZoneUnit } from '../types/operations';
import type { ZoneUnitFormValues } from './ZoneUnitFormModal';
import {
  ZONE_UNIT_EXCEL_COLUMNS,
  downloadZoneUnitsExcelTemplate,
  parseZoneUnitsExcelFile,
  type ExcelImportParseResult,
} from '../lib/zoneUnitsExcel';

interface ZoneUnitsExcelImportModalProps {
  open: boolean;
  existingUnits: ZoneUnit[];
  onClose: () => void;
  onImportUnits: (rows: ZoneUnitFormValues[]) => Promise<{ created: number; updated: number; failed: number }>;
}

export const ZoneUnitsExcelImportModal: React.FC<ZoneUnitsExcelImportModalProps> = ({
  open,
  existingUnits,
  onClose,
  onImportUnits,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [parsing, setParsing] = useState(false);
  const [importing, setImporting] = useState(false);
  const [fileName, setFileName] = useState('');
  const [parseResult, setParseResult] = useState<ExcelImportParseResult | null>(null);
  const [importSummary, setImportSummary] = useState<{
    created: number;
    updated: number;
    failed: number;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const existingCodeSet = new Set(
    existingUnits.map((u) => u.codigo.trim().toUpperCase())
  );

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setImportSummary(null);
    setFileName(file.name);
    setParsing(true);
    try {
      const result = await parseZoneUnitsExcelFile(file);
      setParseResult(result);
    } catch (err) {
      console.error('Error leyendo archivo Excel:', err);
      setErrorMsg('No se pudo leer el archivo. Verifica que sea formato .xlsx, .xls o .csv.');
      setParseResult(null);
    } finally {
      setParsing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleConfirmImport = async () => {
    if (!parseResult || parseResult.validRows.length === 0) return;
    setImporting(true);
    setErrorMsg(null);
    try {
      const summary = await onImportUnits(parseResult.validRows.map((r) => r.values));
      setImportSummary(summary);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error importando unidades a Firestore.');
    } finally {
      setImporting(false);
    }
  };

  const handleClose = () => {
    if (importing) return;
    setParseResult(null);
    setImportSummary(null);
    setFileName('');
    setErrorMsg(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-4 overflow-y-auto">
      <div className="w-full max-w-3xl bg-[#111822] border border-slate-700/90 rounded-xl shadow-2xl overflow-hidden my-auto max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="px-4 py-3.5 bg-[#0D141E] border-b border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-emerald-950/90 border border-emerald-500/40 flex items-center justify-center shrink-0">
              <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-white truncate">
                Importación Masiva desde Excel — Cadena de Mando y Sedes OSC
              </h3>
              <p className="text-[11px] text-slate-400 truncate">
                Actualiza sedes existentes por <span className="font-mono text-emerald-300">codigoUnidad</span> o crea nuevas unidades en tiempo real.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto space-y-4 flex-1">
          {/* Expected Columns Info */}
          <div className="rounded-lg bg-[#0B1117] border border-slate-800 p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                Columnas Oficiales de la Plantilla Excel
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => downloadZoneUnitsExcelTemplate([])}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-semibold text-slate-100 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-400" />
                  Plantilla Vacía (.xlsx)
                </button>
                {existingUnits.length > 0 && (
                  <button
                    type="button"
                    onClick={() => downloadZoneUnitsExcelTemplate(existingUnits)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-950/70 hover:bg-emerald-900/70 border border-emerald-500/40 text-[11px] font-semibold text-emerald-200 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-300" />
                    Exportar Actuales ({existingUnits.length})
                  </button>
                )}
              </div>
            </div>
            <div className="flex flex-wrap gap-1">
              {ZONE_UNIT_EXCEL_COLUMNS.map((col) => (
                <span
                  key={col}
                  className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700/80 font-mono text-[10px] text-emerald-300"
                >
                  {col}
                </span>
              ))}
            </div>
            <p className="text-[10px] text-slate-500">
              Columnas opcionales adicionales soportadas: <span className="font-mono text-slate-400">comandanteGrado, frecuenciaRadio, detenidosResguardo, detenidosCapacidad, nivel, sector, notas</span>.
            </p>
          </div>

          {/* File Picker */}
          <div className="rounded-lg border-2 border-dashed border-slate-700 hover:border-emerald-500/60 bg-[#0D141E]/60 p-5 text-center transition-colors">
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />
            <FileSpreadsheet className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
            <p className="text-xs font-semibold text-slate-200">
              {fileName ? `Archivo cargado: ${fileName}` : 'Selecciona tu archivo oficial de Excel (.xlsx, .xls o .csv)'}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">
              Se validarán las coordenadas dentro del Estado Falcón y la estructura de organismo antes de guardar.
            </p>
            <button
              type="button"
              disabled={parsing || importing}
              onClick={() => fileInputRef.current?.click()}
              className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
            >
              {parsing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
              {parsing ? 'Analizando hoja...' : 'Seleccionar Archivo Excel'}
            </button>
          </div>

          {errorMsg && (
            <div className="rounded-lg bg-red-950/60 border border-red-500/50 p-3 text-xs text-red-200 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {importSummary && (
            <div className="rounded-lg bg-emerald-950/60 border border-emerald-500/50 p-3.5 text-xs text-emerald-100 flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
              <div>
                <div className="font-bold">Importación completada</div>
                <div className="text-[11px] text-emerald-200/90 mt-0.5">
                  {importSummary.created} unidades creadas · {importSummary.updated} actualizadas
                  {importSummary.failed > 0 ? ` · ${importSummary.failed} con error de permisos/validación` : ''}.
                </div>
              </div>
            </div>
          )}

          {/* Validation Preview */}
          {parseResult && (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-md bg-[#0B1117] border border-slate-800 p-2">
                  <div className="text-[10px] uppercase text-slate-400">Filas Leídas</div>
                  <div className="text-base font-bold text-white font-mono-tabular">
                    {parseResult.totalRows}
                  </div>
                </div>
                <div className="rounded-md bg-emerald-950/35 border border-emerald-500/40 p-2">
                  <div className="text-[10px] uppercase text-emerald-300">Listas para Cargar</div>
                  <div className="text-base font-bold text-emerald-300 font-mono-tabular">
                    {parseResult.validRows.length}
                  </div>
                </div>
                <div className="rounded-md bg-amber-950/35 border border-amber-500/40 p-2">
                  <div className="text-[10px] uppercase text-amber-300">Con Errores</div>
                  <div className="text-base font-bold text-amber-300 font-mono-tabular">
                    {parseResult.errors.length}
                  </div>
                </div>
              </div>

              {parseResult.errors.length > 0 && (
                <div className="rounded-lg bg-amber-950/40 border border-amber-500/40 p-3 space-y-1.5 max-h-36 overflow-y-auto">
                  <div className="text-[11px] font-bold text-amber-300">
                    Filas omitidas por validación ({parseResult.errors.length}):
                  </div>
                  {parseResult.errors.map((err, i) => (
                    <div key={`${err.rowNumber}-${i}`} className="text-[11px] text-amber-100/90">
                      <span className="font-mono text-amber-300">Fila {err.rowNumber}</span> ({err.codigoUnidad}): {err.reason}
                    </div>
                  ))}
                </div>
              )}

              {parseResult.validRows.length > 0 && (
                <div className="rounded-lg border border-slate-800 overflow-hidden">
                  <div className="px-3 py-2 bg-[#0D141E] border-b border-slate-800 text-[11px] font-bold text-slate-200">
                    Vista Previa ({parseResult.validRows.length} unidades válidas)
                  </div>
                  <div className="max-h-56 overflow-auto">
                    <table className="w-full text-left border-collapse text-[11px]">
                      <thead className="bg-[#0B1117] text-slate-400 sticky top-0">
                        <tr>
                          <th className="px-2.5 py-1.5 font-semibold">Acción</th>
                          <th className="px-2.5 py-1.5 font-semibold">Código</th>
                          <th className="px-2.5 py-1.5 font-semibold">OSC</th>
                          <th className="px-2.5 py-1.5 font-semibold">Unidad / Municipio</th>
                          <th className="px-2.5 py-1.5 font-semibold">Comandante</th>
                          <th className="px-2.5 py-1.5 font-semibold text-right">Fuerza</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {parseResult.validRows.slice(0, 60).map((row) => {
                          const willUpdate = existingCodeSet.has(
                            row.values.codigo.trim().toUpperCase()
                          );
                          return (
                            <tr key={row.rowNumber} className="hover:bg-[#141D2A]">
                              <td className="px-2.5 py-1.5 whitespace-nowrap">
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                                    willUpdate
                                      ? 'bg-sky-950 text-sky-300 border border-sky-500/40'
                                      : 'bg-emerald-950 text-emerald-300 border border-emerald-500/40'
                                  }`}
                                >
                                  {willUpdate ? 'Actualizar' : 'Nueva'}
                                </span>
                              </td>
                              <td className="px-2.5 py-1.5 font-mono text-white font-semibold whitespace-nowrap">
                                {row.values.codigo}
                              </td>
                              <td className="px-2.5 py-1.5 text-slate-300 whitespace-nowrap">
                                {row.values.organismo}
                              </td>
                              <td className="px-2.5 py-1.5 text-slate-200 max-w-[200px] truncate">
                                <div className="truncate font-medium">{row.values.nombre}</div>
                                <div className="text-[10px] text-slate-400 truncate">
                                  {row.values.municipio}
                                  {row.values.parroquia ? ` · ${row.values.parroquia}` : ''}
                                </div>
                              </td>
                              <td className="px-2.5 py-1.5 text-slate-300 max-w-[160px] truncate">
                                {row.values.comandanteGrado ? `${row.values.comandanteGrado} ` : ''}
                                {row.values.comandante || (
                                  <span className="text-slate-500 italic">Por asignar</span>
                                )}
                              </td>
                              <td className="px-2.5 py-1.5 text-right font-mono-tabular text-slate-200 whitespace-nowrap">
                                {row.values.efectivosGuardia} ef. · {row.values.patrullasActivas}P/{row.values.motosActivas}M
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 bg-[#0D141E] border-t border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={handleClose}
            disabled={importing}
            className="px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
          >
            {importSummary ? 'Cerrar' : 'Cancelar'}
          </button>
          {!importSummary && (
            <button
              type="button"
              disabled={importing || !parseResult || parseResult.validRows.length === 0}
              onClick={() => void handleConfirmImport()}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-bold cursor-pointer"
            >
              {importing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
              {importing
                ? 'Guardando en Base de Datos...'
                : `Importar ${parseResult?.validRows.length ?? 0} Unidades`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
