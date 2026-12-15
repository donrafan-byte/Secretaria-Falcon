import React, { useEffect, useMemo, useState } from 'react';
import {
  getRedirectResult,
  signInWithPopup,
  signInWithRedirect,
} from 'firebase/auth';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Copy,
  Flame,
  KeyRound,
  Lock,
  LogIn,
  Shield,
  ShieldCheck,
  UserCheck,
  Users,
} from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import {
  DEMO_ROLE_PRESETS,
  RBAC_ROLE_META,
  RBAC_ROLE_ORDER,
} from '../lib/rbac';
import { getOscAgencyMeta } from '../data/oscCatalog';
import { ShareAppButton, getShareableAppUrl } from './ShareModal';

function detectIosInAppBrowser(): { isIOS: boolean; isInApp: boolean; isIframe: boolean } {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return { isIOS: false, isInApp: false, isIframe: false };
  }
  const ua = navigator.userAgent || '';
  const isIOS = /iPad|iPhone|iPod/.test(ua);
  const isIframe = window.self !== window.top;
  const knownInApp = /WhatsApp|FBAN|FBAV|Instagram|Line|MicroMessenger|Twitter|LinkedInApp/i.test(ua);
  const isStandalone =
    (navigator as Navigator & { standalone?: boolean }).standalone === true ||
    window.matchMedia('(display-mode: standalone)').matches;
  const isIosWebView = isIOS && !isStandalone && !/Safari\//i.test(ua) && !/CriOS|FxiOS/i.test(ua);

  return {
    isIOS,
    isInApp: knownInApp || isIosWebView,
    isIframe,
  };
}

interface AuthGateProps {
  idleSignedOut?: boolean;
}

export const AuthGate: React.FC<AuthGateProps> = ({ idleSignedOut = false }) => {
  const { loginDemoPreset, loginWithDemoCredential } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showRedirectFallback, setShowRedirectFallback] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Institutional Demo credential form state (strictly client-side demo auditing, zero real secrets)
  const [credencial, setCredencial] = useState('polifalcon.op');
  const [claveTurno, setClaveTurno] = useState('');
  const [demoPanelOpen, setDemoPanelOpen] = useState(true);
  const [selectedRoleGroup, setSelectedRoleGroup] = useState<string>('all');

  const env = useMemo(() => detectIosInAppBrowser(), []);

  useEffect(() => {
    getRedirectResult(auth).catch((err) => {
      if (err instanceof Error && err.message) {
        setError(err.message);
      }
    });
  }, []);

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';

      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment' ||
        code === 'auth/cancelled-popup-request' ||
        (env.isIOS && code === 'auth/popup-closed-by-user')
      ) {
        if (!env.isIframe && !env.isInApp) {
          try {
            await signInWithRedirect(auth, googleProvider);
            return;
          } catch (redirErr) {
            setError(
              redirErr instanceof Error
                ? redirErr.message
                : 'Safari bloqueó la ventana emergente. Permite ventanas emergentes o ábrelo en Safari.'
            );
          }
        } else {
          setShowRedirectFallback(!env.isIframe);
          setError(
            'El navegador bloqueó la ventana de Google. En iPhone, abre el enlace en Safari y vuelve a intentar.'
          );
        }
      } else {
        const msg =
          err instanceof Error ? err.message : 'No se pudo completar el inicio de sesión.';
        setError(msg);
      }
      setLoading(false);
    }
  };

  const handleRedirectSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      await signInWithRedirect(auth, googleProvider);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo iniciar sesión por redirección.'
      );
      setLoading(false);
    }
  };

  const handleCopyForSafari = () => {
    const url = getShareableAppUrl();
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 2500);
  };

  const handleCredentialSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = loginWithDemoCredential(credencial, claveTurno);
    if (!res.ok) {
      setError(res.error || 'No se pudo validar la credencial demo.');
    }
  };

  const visibleRoleOrder = useMemo(
    () =>
      selectedRoleGroup === 'all'
        ? RBAC_ROLE_ORDER
        : RBAC_ROLE_ORDER.filter((r) => r === selectedRoleGroup),
    [selectedRoleGroup]
  );

  return (
    <div className="min-h-[100dvh] bg-[#0B1117] text-[#F1F5F9] flex items-center justify-center p-3.5 sm:p-6 relative overflow-x-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 left-1/2 -translate-x-1/2 w-[560px] h-[260px] rounded-full bg-sky-600/10 blur-3xl"
      />

      <div className="relative max-w-6xl w-full grid grid-cols-1 lg:grid-cols-12 border border-slate-800/90 rounded-2xl overflow-hidden bg-[#111822] shadow-2xl shadow-black/70">
        {/* Mobile Compact Brand Banner */}
        <div className="lg:hidden px-4 pt-5 pb-4 bg-gradient-to-b from-[#131E2C] to-[#0E151E] border-b border-slate-800/80 flex items-center gap-3">
          <img
            src="/assets/escudo-ssc-falcon.png"
            alt="Escudo Secretaría de Seguridad Ciudadana del Estado Falcón"
            className="w-14 h-14 object-contain shrink-0 drop-shadow-lg"
          />
          <div className="min-w-0">
            <p className="text-[11px] font-mono-tabular text-emerald-400 tracking-wide">
              Sala Situacional C2 · Estado Falcón
            </p>
            <h1 className="font-display text-xl font-bold tracking-tight text-white leading-tight">
              Secretaría de Seguridad Ciudadana
            </h1>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Control de Acceso por Roles · Compartimentación OSC
            </p>
          </div>
        </div>

        {/* Left: Institutional Login (Credentials + Google Cloud Auth) */}
        <div className="lg:col-span-5 p-5 sm:p-7 lg:p-8 flex flex-col justify-between bg-[#0E151E] border-b lg:border-b-0 lg:border-r border-slate-800/80 space-y-5">
          <div className="space-y-4">
            <div className="hidden lg:flex items-center gap-3.5">
              <img
                src="/assets/escudo-ssc-falcon.png"
                alt="Escudo Secretaría de Seguridad Ciudadana del Estado Falcón"
                className="w-16 h-16 object-contain shrink-0 drop-shadow-xl"
              />
              <div className="min-w-0">
                <p className="text-[11px] font-mono-tabular text-emerald-400 tracking-wide">
                  Gobernación del Estado Falcón · Ente Rector
                </p>
                <h1 className="font-display text-xl font-bold tracking-tight text-white leading-tight mt-0.5">
                  Secretaría de Seguridad Ciudadana
                </h1>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Centro de Comando, Control y Comunicaciones (C2)
                </p>
              </div>
            </div>

            <div>
              <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                <Lock className="w-4 h-4 text-sky-400" />
                Acceso Institucional al Sistema
              </h2>
              <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                Cada organismo opera exclusivamente sus novedades, flota y guardia bajo trazabilidad automática.
              </p>
            </div>

            {env.isInApp && (
              <div className="p-3 rounded-xl bg-amber-950/60 border border-amber-500/40 text-xs text-amber-100 space-y-2">
                <div className="flex items-center gap-1.5 font-semibold text-amber-300">
                  <Compass className="w-4 h-4 shrink-0" />
                  Abrir en Safari (iPhone)
                </div>
                <p className="leading-relaxed">
                  Google bloquea el inicio de sesión dentro del navegador interno. Abre el enlace en Safari para usar tu cuenta institucional.
                </p>
                <button
                  type="button"
                  onClick={handleCopyForSafari}
                  className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-white rounded-lg cursor-pointer"
                >
                  {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedUrl ? 'Enlace copiado' : 'Copiar enlace para Safari'}
                </button>
              </div>
            )}

            {idleSignedOut && !error && (
              <div className="p-3 rounded-xl bg-amber-950/60 border border-amber-500/45 text-xs text-amber-100 leading-relaxed">
                <strong className="text-amber-300">Sesión cerrada por seguridad:</strong> Tu sesión expiró tras 30 minutos de inactividad.
              </div>
            )}

            {error && (
              <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/45 text-xs text-red-200 leading-relaxed">
                {error}
              </div>
            )}

            {/* Institutional Credential Login Form (maps to Demo / Audit profile for rapid verification) */}
            <form
              onSubmit={handleCredentialSubmit}
              className="rounded-xl bg-[#0B1117] border border-slate-800 p-3.5 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
                  Credencial de Guardia (Modo Auditoría)
                </span>
                <span className="text-[10px] font-mono-tabular text-slate-500">
                  Sin sincronización nube
                </span>
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-slate-300">
                  Usuario / Credencial
                </label>
                <input
                  type="text"
                  value={credencial}
                  onChange={(e) => setCredencial(e.target.value)}
                  placeholder="Ej. ssc.mando, polifalcon.op, gnb.cz13, zodi12.falcon, pc.zoedan"
                  className="w-full bg-[#111822] border border-slate-700 rounded-lg px-3 py-2 text-xs text-white font-mono-tabular placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-slate-300">
                  Contraseña de Turno (Demo ≥ 4 caracteres)
                </label>
                <input
                  type="password"
                  value={claveTurno}
                  onChange={(e) => setClaveTurno(e.target.value)}
                  placeholder="Ingresa clave de prueba del turno"
                  className="w-full bg-[#111822] border border-slate-700 rounded-lg px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                />
              </div>

              <button
                type="submit"
                className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#103D88] hover:bg-sky-700 border border-sky-400/50 text-xs font-bold text-white transition-colors cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5 text-sky-200" />
                Ingresar con Credencial Institucional
              </button>
            </form>

            <div className="relative flex items-center py-0.5">
              <div className="flex-grow border-t border-slate-800" />
              <span className="shrink mx-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                o acceso oficial en la nube
              </span>
              <div className="flex-grow border-t border-slate-800" />
            </div>

            <div className="space-y-2">
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleGoogleSignIn()}
                className="w-full min-h-[46px] inline-flex items-center justify-center gap-2.5 px-4 py-2.5 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white shadow-lg shadow-emerald-950/50 transition-all cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                {loading ? 'Verificando credenciales...' : 'Ingresar con Cuenta Google Autorizada'}
              </button>

              {(showRedirectFallback || (env.isIOS && !env.isIframe && !env.isInApp)) && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void handleRedirectSignIn()}
                  className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-xl bg-[#192332] hover:bg-[#243247] border border-slate-700 text-slate-200 cursor-pointer"
                >
                  <Compass className="w-4 h-4 text-sky-400" />
                  Acceso directo Safari (si no abre ventana)
                </button>
              )}

              <ShareAppButton />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2 text-[11px] text-slate-500">
            <span>Trazabilidad C2 · Turno Activo 12h</span>
            <span className="font-mono-tabular text-slate-400">25 Municipios · Falcón</span>
          </div>
        </div>

        {/* Right: Collapsible Quick Demo Role Selector */}
        <div className="lg:col-span-7 p-5 sm:p-7 lg:p-8 flex flex-col justify-between bg-[#111822] space-y-4">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-amber-300" />
                  <h2 className="font-display text-base sm:text-lg font-bold text-white">
                    Acceso Rápido de Prueba (Demo Roles)
                  </h2>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  Ingresa con un clic en cualquier nivel jerárquico u organismo para auditar permisos y compartimentación en vivo.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setDemoPanelOpen((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#0B1117] hover:bg-slate-800 border border-slate-700 text-[11px] font-semibold text-slate-200 cursor-pointer shrink-0"
              >
                {demoPanelOpen ? 'Ocultar panel' : 'Mostrar roles'}
                {demoPanelOpen ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            </div>

            {demoPanelOpen && (
              <>
                {/* Role Filter Tabs */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedRoleGroup('all')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer ${
                      selectedRoleGroup === 'all'
                        ? 'bg-sky-600/25 border-sky-400/70 text-sky-100'
                        : 'bg-[#0B1117] border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Todos (14 perfiles)
                  </button>
                  {RBAC_ROLE_ORDER.map((roleId) => {
                    const meta = RBAC_ROLE_META[roleId];
                    const active = selectedRoleGroup === roleId;
                    return (
                      <button
                        key={roleId}
                        type="button"
                        onClick={() => setSelectedRoleGroup(roleId)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer ${
                          active
                            ? meta.badgeClass
                            : 'bg-[#0B1117] border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`} />
                        Rol {meta.levelNumber}: {meta.shortLabel}
                      </button>
                    );
                  })}
                </div>

                {/* Grouped Demo Role Cards */}
                <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
                  {visibleRoleOrder.map((roleId) => {
                    const roleMeta = RBAC_ROLE_META[roleId];
                    const presets = DEMO_ROLE_PRESETS.filter((p) => p.role === roleId);
                    const RoleIcon =
                      roleId === 'administrador_mando'
                        ? Shield
                        : roleId === 'articulacion_militar'
                          ? Users
                          : roleId === 'operador_riesgo'
                            ? Flame
                            : UserCheck;

                    return (
                      <div
                        key={roleId}
                        className="rounded-xl bg-[#0B1117] border border-slate-800/90 p-3 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-1.5">
                              <RoleIcon className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                              <span className="text-xs font-bold text-white">
                                Rol {roleMeta.levelNumber} · {roleMeta.label}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-400 leading-snug">
                              {roleMeta.summary}
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {presets.map((preset) => {
                            const oscMeta = getOscAgencyMeta(preset.organismo);
                            return (
                              <button
                                key={preset.id}
                                type="button"
                                onClick={() => loginDemoPreset(preset.id)}
                                className="group text-left rounded-lg bg-[#111822] hover:bg-[#162233] border border-slate-800 hover:border-sky-500/60 p-2.5 transition-all cursor-pointer flex flex-col justify-between gap-1.5"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span
                                    className={`inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded border text-[10px] font-bold ${oscMeta.badgeClass}`}
                                  >
                                    <span className={`w-1.5 h-1.5 rounded-full ${oscMeta.dotClass}`} />
                                    {oscMeta.shortLabel}
                                  </span>
                                  <span className="text-[10px] font-mono-tabular text-slate-400 group-hover:text-sky-300">
                                    {preset.credencial}
                                  </span>
                                </div>
                                <div>
                                  <div className="text-xs font-semibold text-white group-hover:text-sky-100 truncate">
                                    {preset.displayName}
                                  </div>
                                  <div className="text-[10px] text-slate-400 line-clamp-2 leading-snug mt-0.5">
                                    {preset.description}
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          <div className="rounded-lg bg-[#0B1117]/80 border border-slate-800/80 px-3 py-2 text-[11px] text-slate-400 flex flex-wrap items-center justify-between gap-2">
            <span>
              Los accesos Demo operan en memoria para auditar permisos sin modificar datos reales en producción.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
