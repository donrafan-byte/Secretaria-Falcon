import React, { useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellOff,
  BellRing,
  Building2,
  CheckCircle2,
  Edit3,
  Flame,
  LogOut,
  Phone,
  Radar,
  RotateCcw,
  Send,
  Settings,
  Shield,
  Trash2,
  User,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  DEFAULT_PUSH_PREFS,
  isIOSBrowserNotStandalone,
  type PushNotificationPrefs,
  type PushPermissionState,
} from '../lib/pushNotifications';
import {
  OFFICER_PRIVILEGE_LABELS,
  getDestacamentoMeta,
  type OfficerPrivilege,
  type OfficerProfile,
} from '../types/operations';

export type UserSettingsTab = 'notificaciones' | 'perfil';

interface UserSettingsModalProps {
  initialTab?: UserSettingsTab;
  email: string;
  displayLabel: string;
  officerProfile: OfficerProfile | null;
  privilege: OfficerPrivilege;
  isPrimaryAdmin: boolean;
  isCommandAdmin: boolean;
  pushPermission: PushPermissionState;
  pushPrefs: PushNotificationPrefs;
  onRequestPushPermission: () => Promise<void>;
  onUpdatePushPrefs: (patch: Partial<PushNotificationPrefs>) => void;
  onSendTestAlert: () => void;
  onEditOfficerProfile: () => void;
  onOpenAdminUsers?: () => void;
  demoSeedTotal?: number;
  demoSeedBreakdown?: string;
  onPurgeDemoData?: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onClose: () => void;
}

export const UserSettingsModal: React.FC<UserSettingsModalProps> = ({
  initialTab = 'notificaciones',
  email,
  displayLabel,
  officerProfile,
  privilege,
  isPrimaryAdmin,
  isCommandAdmin,
  pushPermission,
  pushPrefs,
  onRequestPushPermission,
  onUpdatePushPrefs,
  onSendTestAlert,
  onEditOfficerProfile,
  onOpenAdminUsers,
  demoSeedTotal = 0,
  demoSeedBreakdown = '',
  onPurgeDemoData,
  onSignOut,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<UserSettingsTab>(initialTab);
  const [requesting, setRequesting] = useState(false);
  const [confirmPurge, setConfirmPurge] = useState(false);
  const [purging, setPurging] = useState(false);

  const iosNeedsInstall = isIOSBrowserNotStandalone();

  const activeCategoriesCount =
    Number(pushPrefs.notifySupport) +
    Number(pushPrefs.notifyIncidents) +
    Number(pushPrefs.notifyIntelligence);

  const handleEnablePush = async () => {
    setRequesting(true);
    try {
      await onRequestPushPermission();
    } finally {
      setRequesting(false);
    }
  };

  const handleResetDefaults = () => {
    onUpdatePushPrefs({
      enabled: DEFAULT_PUSH_PREFS.enabled,
      notifySupport: DEFAULT_PUSH_PREFS.notifySupport,
      notifyIncidents: DEFAULT_PUSH_PREFS.notifyIncidents,
      notifyIntelligence: DEFAULT_PUSH_PREFS.notifyIntelligence,
      soundEnabled: DEFAULT_PUSH_PREFS.soundEnabled,
    });
  };

  const alertCategories = [
    {
      key: 'notifySupport' as const,
      title: 'Alertas S.O.S (Apoyo Requerido)',
      description:
        'Emergencias críticas de máxima prioridad cuando una comisión solicita refuerzo o apoyo táctico inmediato.',
      enabled: pushPrefs.notifySupport,
      Icon: AlertTriangle,
      activeBox: 'bg-red-950/35 border-red-500/55',
      activeIcon: 'text-red-400 bg-red-950/80 border-red-500/40',
      toggleBg: 'bg-red-600',
    },
    {
      key: 'notifyIncidents' as const,
      title: 'Novedades Operativas',
      description:
        'Homicidios y hechos violentos, accidentes viales, manifestaciones, cierres de vías por servicios públicos, delitos rurales y ambientales.',
      enabled: pushPrefs.notifyIncidents,
      Icon: Flame,
      activeBox: 'bg-amber-950/30 border-amber-500/50',
      activeIcon: 'text-amber-300 bg-amber-950/80 border-amber-500/40',
      toggleBg: 'bg-amber-500',
    },
    {
      key: 'notifyIntelligence' as const,
      title: 'Alertas de Inteligencia (GEDOs y Aliados)',
      description:
        'Notificaciones en tiempo real cuando se registren nuevas zonas de bandas (GEDOs) o nuevos puestos de Órganos de Seguridad Ciudadana (OSC) en Falcón.',
      enabled: pushPrefs.notifyIntelligence,
      Icon: Radar,
      activeBox: 'bg-indigo-950/35 border-indigo-500/55',
      activeIcon: 'text-indigo-300 bg-indigo-950/80 border-indigo-500/40',
      toggleBg: 'bg-indigo-500',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="w-full max-w-xl bg-[#111822] border border-slate-700/80 rounded-lg shadow-2xl overflow-hidden my-auto">
        {/* Header */}
        <div className="px-5 py-4 bg-[#0E151E] border-b border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-md bg-emerald-950/80 border border-emerald-500/40 flex items-center justify-center text-emerald-300 shrink-0">
              <Settings className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold text-white leading-tight truncate">
                Perfil y Ajustes de Usuario
              </h2>
              <p className="text-xs text-slate-400 truncate">
                {displayLabel} · {email}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded hover:bg-slate-800 cursor-pointer shrink-0"
            aria-label="Cerrar ajustes"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 pt-3 bg-[#0E151E] border-b border-slate-800 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('notificaciones')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'notificaciones'
                ? 'border-emerald-400 text-emerald-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <BellRing className="w-3.5 h-3.5" />
            Notificaciones Push ({activeCategoriesCount}/3)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('perfil')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'perfil'
                ? 'border-emerald-400 text-emerald-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            Mi Perfil
          </button>
        </div>

        {/* Body */}
        {activeTab === 'notificaciones' ? (
          <div className="p-5 space-y-4 max-h-[72dvh] overflow-y-auto">
            {/* System Push Permission / Master Switch */}
            <div className="bg-[#0B1117] border border-slate-800 rounded-md p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  {pushPermission === 'granted' && pushPrefs.enabled ? (
                    <Bell className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <BellOff className="w-4 h-4 text-slate-400 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white">
                      Notificaciones Push del Dispositivo
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {pushPermission === 'granted'
                        ? pushPrefs.enabled
                          ? 'Activas en este equipo — recibirás avisos del sistema.'
                          : 'En pausa — las alertas siguen visibles dentro de la app.'
                        : pushPermission === 'denied'
                          ? 'Bloqueadas en el navegador (habilítalas desde el candado de la barra de dirección).'
                          : pushPermission === 'unsupported'
                            ? iosNeedsInstall
                              ? 'En iPhone/iPad, agrega la app a Pantalla de Inicio para activar push del sistema.'
                              : 'El navegador no soporta push nativo; las alertas en pantalla siguen funcionando.'
                            : 'Concede permiso para recibir alertas incluso con la ventana en segundo plano.'}
                    </div>
                  </div>
                </div>

                {pushPermission === 'default' && (
                  <button
                    type="button"
                    disabled={requesting}
                    onClick={() => void handleEnablePush()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-md cursor-pointer shrink-0"
                  >
                    <BellRing className="w-3.5 h-3.5" />
                    {requesting ? 'Solicitando...' : 'Permitir Push'}
                  </button>
                )}

                {pushPermission === 'granted' && (
                  <button
                    type="button"
                    role="switch"
                    aria-checked={pushPrefs.enabled}
                    onClick={() => onUpdatePushPrefs({ enabled: !pushPrefs.enabled })}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                      pushPrefs.enabled ? 'bg-emerald-600' : 'bg-slate-700'
                    }`}
                    title={pushPrefs.enabled ? 'Pausar push del sistema' : 'Activar push del sistema'}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        pushPrefs.enabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                )}
              </div>
            </div>

            {/* Granular Alert Type Filters */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                    Tipos de Alertas que Deseo Recibir
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Activa o desactiva cada categoría según tu rol y guardia operativa.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleResetDefaults}
                  className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-200 cursor-pointer shrink-0"
                  title="Activar todas las categorías por defecto"
                >
                  <RotateCcw className="w-3 h-3" />
                  Restablecer
                </button>
              </div>

              <div className="space-y-2">
                {alertCategories.map((cat) => {
                  const Icon = cat.Icon;
                  return (
                    <div
                      key={cat.key}
                      onClick={() => onUpdatePushPrefs({ [cat.key]: !cat.enabled })}
                      className={`rounded-md border p-3 flex items-start justify-between gap-3 transition-colors cursor-pointer ${
                        cat.enabled
                          ? cat.activeBox
                          : 'bg-[#0B1117]/80 border-slate-800/90 opacity-75 hover:opacity-100'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div
                          className={`p-2 rounded-md border shrink-0 mt-0.5 ${
                            cat.enabled
                              ? cat.activeIcon
                              : 'bg-[#111822] border-slate-800 text-slate-500'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white flex items-center gap-2 flex-wrap">
                            <span>{cat.title}</span>
                            <span
                              className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                                cat.enabled
                                  ? 'bg-emerald-950/90 text-emerald-300 border border-emerald-500/40'
                                  : 'bg-slate-800 text-slate-400'
                              }`}
                            >
                              {cat.enabled ? 'Activado' : 'Silenciado'}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400 leading-relaxed mt-0.5">
                            {cat.description}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={cat.enabled}
                        aria-label={`Alternar ${cat.title}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onUpdatePushPrefs({ [cat.key]: !cat.enabled });
                        }}
                        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer mt-1 ${
                          cat.enabled ? cat.toggleBg : 'bg-slate-700'
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                            cat.enabled ? 'translate-x-6' : 'translate-x-1'
                          }`}
                        />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Sound Preference */}
            <div
              onClick={() => onUpdatePushPrefs({ soundEnabled: !pushPrefs.soundEnabled })}
              className="rounded-md border border-slate-800 bg-[#0B1117] p-3 flex items-center justify-between gap-3 cursor-pointer hover:border-slate-700 transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`p-2 rounded-md border shrink-0 ${
                    pushPrefs.soundEnabled
                      ? 'bg-emerald-950/70 border-emerald-500/40 text-emerald-300'
                      : 'bg-[#111822] border-slate-800 text-slate-500'
                  }`}
                >
                  {pushPrefs.soundEnabled ? (
                    <Volume2 className="w-4 h-4" />
                  ) : (
                    <VolumeX className="w-4 h-4" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white">Sonido de Alerta Táctica</div>
                  <div className="text-[11px] text-slate-400">
                    Reproducir tono audible al recibir una alerta habilitada.
                  </div>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={pushPrefs.soundEnabled}
                aria-label="Alternar sonido de alerta"
                onClick={(e) => {
                  e.stopPropagation();
                  onUpdatePushPrefs({ soundEnabled: !pushPrefs.soundEnabled });
                }}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                  pushPrefs.soundEnabled ? 'bg-emerald-600' : 'bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    pushPrefs.soundEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {/* Saved Notice & Test Action */}
            <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                Preferencias guardadas automáticamente para tu cuenta.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onSendTestAlert}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-[#192332] hover:bg-[#243349] text-sky-200 border border-slate-700 rounded-md cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5 text-sky-400" />
                  Probar Alerta
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-1.5 text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-md cursor-pointer"
                >
                  Listo
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-5 space-y-4 max-h-[72dvh] overflow-y-auto">
            {/* Officer Identity Summary */}
            <div className="bg-[#0B1117] border border-slate-800 rounded-md p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white truncate">{displayLabel}</div>
                  <div className="text-xs text-slate-400 truncate mt-0.5">{email}</div>
                </div>
                <span
                  className={`px-2 py-0.5 text-[11px] font-bold rounded border shrink-0 ${
                    isPrimaryAdmin || isCommandAdmin
                      ? 'bg-amber-950/80 border-amber-500/50 text-amber-300'
                      : 'bg-emerald-950/80 border-emerald-500/40 text-emerald-300'
                  }`}
                >
                  {isPrimaryAdmin
                    ? 'Administrador Principal'
                    : isCommandAdmin
                      ? 'Administrador'
                      : OFFICER_PRIVILEGE_LABELS[privilege]}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-800/80 text-xs">
                <div className="space-y-0.5">
                  <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                    Cédula de Identidad
                  </div>
                  <div className="font-mono-tabular text-slate-200">
                    {officerProfile?.cedula || 'Sin registrar'}
                  </div>
                </div>

                <div className="space-y-0.5">
                  <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                    Teléfono de Contacto
                  </div>
                  <div className="font-mono-tabular text-slate-200 inline-flex items-center gap-1">
                    <Phone className="w-3 h-3 text-slate-500" />
                    {officerProfile?.telefono || 'Sin registrar'}
                  </div>
                </div>

                <div className="space-y-0.5">
                  <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                    Unidad Orgánica SSC Falcón
                  </div>
                  <div className="text-slate-200 inline-flex items-center gap-1">
                    <Building2 className="w-3 h-3 text-emerald-400 shrink-0" />
                    <span>
                      {officerProfile?.destacamento
                        ? getDestacamentoMeta(officerProfile.destacamento).shortLabel
                        : 'SSC Falcón'}
                      {officerProfile?.compania ? ` · ${officerProfile.compania}` : ''}
                      {officerProfile?.puesto ? ` · ${officerProfile.puesto}` : ''}
                    </span>
                  </div>
                </div>

                <div className="space-y-0.5">
                  <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                    Cargo / Función
                  </div>
                  <div className="text-slate-200 inline-flex items-center gap-1">
                    <Shield className="w-3 h-3 text-sky-400 shrink-0" />
                    <span>{officerProfile?.cargo || 'Oficial de Guardia — SSC Falcón'}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Admin Demo Data Cleanup Maintenance Card */}
            {isCommandAdmin && onPurgeDemoData && demoSeedTotal > 0 && (
              <div className="bg-amber-950/25 border border-amber-500/40 rounded-md p-3.5 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-amber-200 flex items-center gap-1.5">
                      <Trash2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                      Limpiar Datos de Demostración ({demoSeedTotal})
                    </div>
                    <p className="text-[11px] text-slate-300 mt-0.5 leading-relaxed">
                      Elimina únicamente los registros de demostración iniciales ({demoSeedBreakdown || 'seed_*'}) sin tocar las unidades orgánicas de la SSC Falcón / Polifalcón ni los registros reales creados por funcionarios.
                    </p>
                  </div>
                </div>

                {!confirmPurge ? (
                  <button
                    type="button"
                    onClick={() => setConfirmPurge(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-amber-700/80 hover:bg-amber-600 text-white rounded-md cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Eliminar {demoSeedTotal} registros de demostración
                  </button>
                ) : (
                  <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-amber-500/30">
                    <span className="text-[11px] font-semibold text-amber-100">
                      ¿Confirmar purga irreversible de registros demo?
                    </span>
                    <button
                      type="button"
                      disabled={purging}
                      onClick={async () => {
                        setPurging(true);
                        try {
                          await onPurgeDemoData();
                          setConfirmPurge(false);
                        } finally {
                          setPurging(false);
                        }
                      }}
                      className="px-3 py-1 text-xs font-bold bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white rounded cursor-pointer"
                    >
                      {purging ? 'Limpiando...' : 'Sí, Limpiar Ahora'}
                    </button>
                    <button
                      type="button"
                      disabled={purging}
                      onClick={() => setConfirmPurge(false)}
                      className="px-2.5 py-1 text-xs font-medium bg-[#192332] hover:bg-[#233146] text-slate-300 rounded cursor-pointer"
                    >
                      Cancelar
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Quick Profile Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEditOfficerProfile();
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-emerald-700 hover:bg-emerald-600 text-white rounded-md cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Editar Mis Datos
                </button>

                {isCommandAdmin && onOpenAdminUsers && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAdminUsers();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#192332] hover:bg-[#243349] text-amber-200 border border-amber-500/40 rounded-md cursor-pointer"
                  >
                    <Users className="w-3.5 h-3.5 text-amber-400" />
                    Usuarios y Privilegios
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  onClose();
                  void onSignOut();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-red-950/60 hover:bg-red-900/70 text-red-200 border border-red-500/40 rounded-md cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Cerrar Sesión
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
