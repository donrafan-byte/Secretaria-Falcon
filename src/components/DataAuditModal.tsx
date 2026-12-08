import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Database,
  Download,
  Loader2,
  MapPin,
  Radio,
  RefreshCw,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import {
  formatDataAuditReportText,
  type DataAuditReport,
  type OrphanLiveLocationFinding,
} from '../lib/dataAudit';

interface DataAuditModalProps {
  report: DataAuditReport | null;
  running: boolean;
  executedBy: string;
  onReRunAudit: () => Promise<void>;
  onDeleteOrphanLiveLocation?: (finding: OrphanLiveLocationFinding) => Promise<void>;
  onCleanAllOrphanLiveLocations?: (findings: OrphanLiveLocationFinding[]) => Promise<void>;
  onLocateCoords?: (lat: number, lng: number, zoom?: number) => void;
  onClose: () => void;
}

function formatTs(ms: number): string {
  if (!ms) return 'Sin registro';
  try {
    return new Date(ms).toLocaleString('es-VE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  } catch {
    return '—';
  }
}

export const DataAuditModal: React.FC<DataAuditModalProps> = ({
  report,
  running,
  executedBy,
  onReRunAudit,
  onDeleteOrphanLiveLocation,
  onCleanAllOrphanLiveLocations,
  onLocateCoords,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);
  const [cleaningId, setCleaningId] = useState<string | null>(null);
  const [cleaningAll, setCleaningAll] = useState(false);

  const handleCopyReport = async () => {
    if (!report) return;
    const text = formatDataAuditReportText(report, executedBy);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = (format: 'txt' | 'json') => {
    if (!report) return;
    const stamp = report.executedAt.toISOString().slice(0, 16).replace(/[:T]/g, '-');
    const content =
      format === 'json'
        ? JSON.stringify(
            {
              sistema: 'Secretaría de Seguridad Ciudadana — Estado Falcón',
              tipo: 'Auditoria de Integridad de Datos',
              ejecutadoPor: executedBy,
              ...report,
            },
            null,
            2
          )
        : formatDataAuditReportText(report, executedBy);
    const mime =
      format === 'json' ? 'application/json;charset=utf-8' : 'text/plain;charset=utf-8';
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Auditoria-Datos-SSCFalcon-${stamp}.${format}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDeleteOne = async (finding: OrphanLiveLocationFinding) => {
    if (!onDeleteOrphanLiveLocation) return;
    setCleaningId(finding.locationId);
    try {
      await onDeleteOrphanLiveLocation(finding);
    } finally {
      setCleaningId(null);
    }
  };

  const handleCleanAll = async () => {
    if (!report || !onCleanAllOrphanLiveLocations || report.orphanLiveLocations.length === 0) {
      return;
    }
    setCleaningAll(true);
    try {
      await onCleanAllOrphanLiveLocations(report.orphanLiveLocations);
    } finally {
      setCleaningAll(false);
    }
  };

  const removableLiveFindings = report
    ? report.orphanLiveLocations.filter((f) => f.reasonCode !== 'ubicacion_obsoleta')
    : [];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] bg-[#111822] border border-slate-700 rounded-lg shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0 bg-[#0E151E]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-md bg-amber-950/80 border border-amber-500/50 flex items-center justify-center shrink-0">
              <Database className="w-5 h-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-xl font-bold text-white truncate">
                Auditoría de Integridad de Datos — SSC Falcón
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                Detección de comisiones huérfanas, ubicaciones GPS en vivo sin comisión activa y referencias rotas
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded cursor-pointer"
            aria-label="Cerrar auditoría"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {running && !report ? (
            <div className="py-14 flex flex-col items-center justify-center gap-3 text-slate-300">
              <Loader2 className="w-8 h-8 animate-spin text-amber-400" />
              <div className="text-sm font-semibold">
                Ejecutando script de auditoría sobre Firestore...
              </div>
              <div className="text-xs text-slate-400">
                Verificando comisiones, ubicaciones en vivo, oficiales y referencias cruzadas.
              </div>
            </div>
          ) : report ? (
            <>
              {/* Summary Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-[#0B1117] border border-slate-800 rounded-md p-3">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                    Ubic. en Vivo Huérfanas
                  </div>
                  <div
                    className={`font-mono-tabular text-2xl font-bold mt-0.5 ${
                      report.summary.orphanLiveLocationsCount > 0
                        ? 'text-red-400'
                        : 'text-emerald-400'
                    }`}
                  >
                    {report.summary.orphanLiveLocationsCount}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    de {report.summary.totalLiveLocations} registros GPS
                  </div>
                </div>

                <div className="bg-[#0B1117] border border-slate-800 rounded-md p-3">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                    Comisiones Huérfanas
                  </div>
                  <div
                    className={`font-mono-tabular text-2xl font-bold mt-0.5 ${
                      report.summary.orphanCommissionsCount > 0
                        ? 'text-amber-400'
                        : 'text-emerald-400'
                    }`}
                  >
                    {report.summary.orphanCommissionsCount}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    de {report.summary.totalCommissions} ({report.summary.activeCommissions} activas)
                  </div>
                </div>

                <div className="bg-[#0B1117] border border-slate-800 rounded-md p-3">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                    Referencias Rotas
                  </div>
                  <div
                    className={`font-mono-tabular text-2xl font-bold mt-0.5 ${
                      report.summary.brokenReferencesCount > 0
                        ? 'text-amber-300'
                        : 'text-emerald-400'
                    }`}
                  >
                    {report.summary.brokenReferencesCount}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    en novedades, patrullaje y verif.
                  </div>
                </div>

                <div className="bg-[#0B1117] border border-slate-800 rounded-md p-3">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                    Estado General
                  </div>
                  <div
                    className={`font-mono-tabular text-2xl font-bold mt-0.5 ${
                      report.summary.totalFindings === 0
                        ? 'text-emerald-400'
                        : report.summary.criticalCount > 0
                          ? 'text-red-400'
                          : 'text-amber-300'
                    }`}
                  >
                    {report.summary.totalFindings === 0
                      ? 'ÓPTIMO'
                      : `${report.summary.totalFindings} hallazgos`}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {formatTs(report.executedAt.getTime())}
                  </div>
                </div>
              </div>

              {report.summary.totalFindings === 0 && (
                <div className="bg-emerald-950/40 border border-emerald-500/50 rounded-lg p-4 flex items-center gap-3">
                  <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" />
                  <div>
                    <div className="text-sm font-bold text-emerald-200">
                      Integridad de datos verificada sin anomalías
                    </div>
                    <p className="text-xs text-emerald-200/80 mt-0.5">
                      Todas las ubicaciones en vivo corresponden a comisiones activas válidas y no se detectaron comisiones huérfanas ni referencias rotas.
                    </p>
                  </div>
                </div>
              )}

              {/* Section 1: Orphan Live Locations */}
              <section className="bg-[#0E151E] border border-slate-800 rounded-lg overflow-hidden">
                <div className="px-4 py-3 bg-[#151F2E] border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Radio className="w-4 h-4 text-red-400" />
                    <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                      Ubicaciones en Vivo sin Comisión Activa ({report.orphanLiveLocations.length})
                    </h3>
                  </div>
                  {onCleanAllOrphanLiveLocations && removableLiveFindings.length > 0 && (
                    <button
                      type="button"
                      disabled={cleaningAll || running}
                      onClick={() => void handleCleanAll()}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold bg-red-700 hover:bg-red-600 disabled:opacity-60 text-white rounded cursor-pointer"
                    >
                      {cleaningAll ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Trash2 className="w-3 h-3" />
                      )}
                      Limpiar huérfanas ({report.orphanLiveLocations.length})
                    </button>
                  )}
                </div>
                {report.orphanLiveLocations.length === 0 ? (
                  <div className="px-4 py-4 text-xs text-slate-400">
                    No se detectaron ubicaciones en vivo sin comisión activa asociada.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-800/80">
                    {report.orphanLiveLocations.map((item) => (
                      <div
                        key={item.locationId}
                        className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                                item.severity === 'critica'
                                  ? 'bg-red-950/90 text-red-300 border border-red-500/60'
                                  : 'bg-amber-950/90 text-amber-300 border border-amber-500/60'
                              }`}
                            >
                              {item.severity}
                            </span>
                            <span className="text-xs font-bold text-white">
                              {item.displayName}
                            </span>
                            <span className="font-mono-tabular text-[10px] text-slate-400">
                              Ref: {item.commissionCodigo || item.commissionId || 'Sin comisión'}
                            </span>
                          </div>
                          <p className="text-xs text-slate-300">{item.reason}</p>
                          <div className="text-[10px] text-slate-500 font-mono-tabular">
                            Doc: {item.locationId} · Última señal: {formatTs(item.lastUpdatedMs)}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {onLocateCoords &&
                            Number.isFinite(item.lat) &&
                            Number.isFinite(item.lng) && (
                              <button
                                type="button"
                                onClick={() => {
                                  onLocateCoords(item.lat, item.lng, 14);
                                  onClose();
                                }}
                                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 rounded cursor-pointer"
                              >
                                <MapPin className="w-3 h-3 text-sky-400" />
                                Ubicar
                              </button>
                            )}
                          {onDeleteOrphanLiveLocation && (
                            <button
                              type="button"
                              disabled={cleaningId === item.locationId || cleaningAll}
                              onClick={() => void handleDeleteOne(item)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold bg-red-950/80 hover:bg-red-900 border border-red-500/50 text-red-200 rounded cursor-pointer disabled:opacity-50"
                            >
                              {cleaningId === item.locationId ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Trash2 className="w-3 h-3" />
                              )}
                              Limpiar
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Section 2: Orphan Commissions */}
              <section className="bg-[#0E151E] border border-slate-800 rounded-lg overflow-hidden">
                <div className="px-4 py-3 bg-[#151F2E] border-b border-slate-800 flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-400" />
                  <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                    Comisiones Huérfanas o Irregulares ({report.orphanCommissions.length})
                  </h3>
                </div>
                {report.orphanCommissions.length === 0 ? (
                  <div className="px-4 py-4 text-xs text-slate-400">
                    No se detectaron comisiones huérfanas ni abiertas con propietario ausente/expulsado.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-800/80">
                    {report.orphanCommissions.map((item) => (
                      <div
                        key={item.commissionId}
                        className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                                item.severity === 'critica'
                                  ? 'bg-red-950/90 text-red-300 border border-red-500/60'
                                  : 'bg-amber-950/90 text-amber-300 border border-amber-500/60'
                              }`}
                            >
                              {item.severity}
                            </span>
                            <span className="font-mono-tabular text-xs font-bold text-amber-200">
                              {item.codigo}
                            </span>
                            <span className="text-xs font-semibold text-white">
                              {item.nombre}
                            </span>
                            <span className="text-[10px] text-slate-400">
                              ({item.destacamento} · {item.estado})
                            </span>
                          </div>
                          <p className="text-xs text-slate-300">{item.reason}</p>
                          <div className="text-[10px] text-slate-500 font-mono-tabular">
                            Última actualización: {formatTs(item.lastUpdatedMs)}
                          </div>
                        </div>
                        {onLocateCoords &&
                          Number.isFinite(item.lat) &&
                          Number.isFinite(item.lng) && (
                            <button
                              type="button"
                              onClick={() => {
                                onLocateCoords(item.lat, item.lng, 14);
                                onClose();
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 rounded cursor-pointer shrink-0"
                            >
                              <MapPin className="w-3 h-3 text-sky-400" />
                              Ubicar
                            </button>
                          )}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Section 3: Broken References */}
              {report.brokenReferences.length > 0 && (
                <section className="bg-[#0E151E] border border-slate-800 rounded-lg overflow-hidden">
                  <div className="px-4 py-3 bg-[#151F2E] border-b border-slate-800 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-300" />
                    <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                      Referencias Rotas a Comisiones Eliminadas ({report.brokenReferences.length})
                    </h3>
                  </div>
                  <div className="divide-y divide-slate-800/80">
                    {report.brokenReferences.map((ref) => (
                      <div key={`${ref.collection}_${ref.recordId}`} className="px-4 py-2.5 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px] font-semibold">
                            {ref.collectionLabel}
                          </span>
                          <span className="font-semibold text-white">{ref.titulo}</span>
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono-tabular mt-0.5">
                          commissionId inexistente: {ref.missingCommissionId}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </>
          ) : null}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-slate-800 bg-[#0E151E] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            disabled={running}
            onClick={() => void onReRunAudit()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-amber-600 hover:bg-amber-500 disabled:opacity-60 text-white rounded-md cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${running ? 'animate-spin' : ''}`} />
            {running ? 'Auditando...' : 'Re-ejecutar Auditoría'}
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!report}
              onClick={() => void handleCopyReport()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-200 rounded-md cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copiado' : 'Copiar Reporte'}
            </button>
            <button
              type="button"
              disabled={!report}
              onClick={() => handleDownload('txt')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-200 rounded-md cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" />
              TXT
            </button>
            <button
              type="button"
              disabled={!report}
              onClick={() => handleDownload('json')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-200 rounded-md cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-sky-400" />
              JSON
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
