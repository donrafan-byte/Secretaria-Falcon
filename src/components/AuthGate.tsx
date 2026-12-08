import React, { useEffect, useMemo, useState } from 'react';
import {
  getRedirectResult,
  signInWithPopup,
  signInWithRedirect,
} from 'firebase/auth';
import {
  Anchor,
  Check,
  Compass,
  Copy,
  LogIn,
  MapPin,
  Radio,
  Shield,
} from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { ShareAppButton, getShareableAppUrl } from './ShareModal';

function detectIosInAppBrowser(): { isIOS: boolean; isInApp: boolean; isIframe: boolean } {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return { isIOS: false, isInApp: false, isIframe: false };
  }
  const ua = navigator.userAgent || '';
  const isIOS = /iPad|iPhone|iPod/.test(ua);
  const isIframe = window.self !== window.top;
  const knownInApp = /WhatsApp|FBAN|FBAV|Instagram|Line|MicroMessenger|Twitter|LinkedInApp/i.test(ua);
  // iOS WKWebView inside WhatsApp/other apps often omits "Safari/" while not being standalone PWA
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
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showRedirectFallback, setShowRedirectFallback] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const env = useMemo(() => detectIosInAppBrowser(), []);

  // Complete any redirect-based Google sign-in on iOS Safari
  useEffect(() => {
    getRedirectResult(auth).catch((err) => {
      if (err instanceof Error && err.message) {
        setError(err.message);
      }
    });
  }, []);

  const handleSignIn = async () => {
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
          // On iPhone Safari / standalone PWA, smoothly fall back to redirect sign-in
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

  return (
    <div className="min-h-[100dvh] bg-[#0B1117] text-[#F1F5F9] flex items-center justify-center p-3.5 sm:p-6 relative overflow-hidden">
      {/* Subtle atmospheric emerald horizon glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 left-1/2 -translate-x-1/2 w-[520px] h-[260px] rounded-full bg-emerald-600/12 blur-3xl"
      />

      <div className="relative max-w-4xl w-full grid grid-cols-1 lg:grid-cols-12 border border-slate-800/90 rounded-2xl overflow-hidden bg-[#111822] shadow-2xl shadow-black/60">
        {/* Mobile Compact Brand Banner (visible only on mobile so CTA stays above the fold) */}
        <div className="lg:hidden px-5 pt-6 pb-4 bg-gradient-to-b from-[#131E2C] to-[#0E151E] border-b border-slate-800/80 flex items-center gap-3.5">
          <img
            src="/assets/aistudio/images_84cfc499.jpeg"
            alt="Escudo Secretaría de Seguridad Ciudadana del Estado Falcón"
            className="w-14 h-14 object-contain rounded-lg bg-white/95 p-0.5 shrink-0 drop-shadow"
          />
          <div className="min-w-0">
            <p className="text-[11px] font-mono-tabular text-emerald-400 tracking-wide">
              Ente Rector · Estado Falcón
            </p>
            <h1 className="font-display text-2xl font-bold tracking-tight text-white leading-tight">
              Secretaría de Seguridad Ciudadana
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Polifalcón · Cuadrantes de Paz · OSC
            </p>
          </div>
        </div>

        {/* Desktop Left Institutional Overview (moves below login CTA on phones) */}
        <div className="order-2 lg:order-1 lg:col-span-7 p-5 sm:p-8 lg:p-10 flex flex-col justify-between border-t lg:border-t-0 lg:border-r border-slate-800/80">
          <div className="hidden lg:block space-y-4">
            <div className="flex items-center gap-3.5">
              <img
                src="/assets/aistudio/images_84cfc499.jpeg"
                alt="Escudo Secretaría de Seguridad Ciudadana del Estado Falcón"
                className="w-20 h-20 object-contain rounded-xl bg-white/95 p-1 shrink-0 drop-shadow"
              />
              <div>
                <p className="text-xs font-mono-tabular text-emerald-400 tracking-wide">
                  Gobernación del Estado Falcón · Ente Rector
                </p>
                <h1 className="font-display text-3xl xl:text-4xl font-bold tracking-tight text-white leading-[1.05] mt-1">
                  Secretaría de Seguridad Ciudadana — Estado Falcón
                </h1>
              </div>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed max-w-xl">
              Sala Situacional y Control Operativo Estadal para la supervisión de comisiones de la{' '}
              <strong className="text-white">Policía del Estado Falcón (Polifalcón)</strong>,{' '}
              <strong className="text-white">Cuadrantes de Paz</strong> y articulación en tiempo real de todos los{' '}
              <strong className="text-white">Órganos de Seguridad Ciudadana (OSC)</strong> en los 25 municipios.
            </p>
          </div>

          <div className="lg:mt-8 lg:pt-6 lg:border-t lg:border-slate-800/90 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-slate-300">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-slate-100 font-semibold">
                <MapPin className="w-4 h-4 text-emerald-400 shrink-0" />
                Polifalcón — 5 Regiones
              </div>
              <p className="text-slate-400 leading-relaxed">
                Control de comisiones en Región Central, Paraguaná, Costa Oriental, Sierra, Occidente y Patrullaje Vial.
              </p>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-slate-100 font-semibold">
                <Anchor className="w-4 h-4 text-sky-400 shrink-0" />
                25 Municipios y Costas
              </div>
              <p className="text-slate-400 leading-relaxed">
                Delimitación territorial, Cuadrantes de Paz, Troncal 003/004, Península de Paraguaná y Morrocoy.
              </p>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-slate-100 font-semibold">
                <Radio className="w-4 h-4 text-amber-400 shrink-0" />
                Red OSC Integrada
              </div>
              <p className="text-slate-400 leading-relaxed">
                Alertas SOS, GEDOs y enlace con VEN-911, Polifalcón, PNB, CICPC, GNB CZ-13, Guardacostas y P. Civil.
              </p>
            </div>
          </div>
        </div>

        {/* Sign-In Card (immediately visible above the fold on mobile!) */}
        <div className="order-1 lg:order-2 lg:col-span-5 p-5 sm:p-8 lg:p-10 flex flex-col justify-center bg-[#0E151E] space-y-5">
          <div className="space-y-2">
            <div className="hidden lg:flex w-11 h-11 rounded-xl bg-emerald-600/15 border border-emerald-500/30 items-center justify-center text-emerald-400">
              <Shield className="w-6 h-6" />
            </div>
            <h2 className="font-display text-2xl font-bold text-white">
              Acceso de Puesto de Comando
            </h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              Inicia sesión con tu cuenta autorizada de Google para sincronizar comisiones, mapa táctico y alertas en tiempo real.
            </p>
          </div>

          {env.isInApp && (
            <div className="p-3.5 rounded-xl bg-amber-950/60 border border-amber-500/40 text-xs text-amber-100 space-y-2">
              <div className="flex items-center gap-1.5 font-semibold text-amber-300">
                <Compass className="w-4 h-4 shrink-0" />
                Abrir en Safari (iPhone)
              </div>
              <p className="leading-relaxed">
                Google bloquea el inicio de sesión dentro del navegador de WhatsApp. Toca el ícono de <strong>Safari</strong> abajo a la derecha o copia el enlace y pégalo en Safari.
              </p>
              <button
                type="button"
                onClick={handleCopyForSafari}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-amber-600 hover:bg-amber-500 active:scale-[0.98] text-white rounded-xl transition-transform cursor-pointer"
              >
                {copiedUrl ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    Enlace copiado — Pégalo en Safari
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copiar enlace para abrir en Safari
                  </>
                )}
              </button>
            </div>
          )}

          {idleSignedOut && !error && (
            <div className="p-3.5 rounded-xl bg-amber-950/60 border border-amber-500/45 text-xs text-amber-100 leading-relaxed">
              <strong className="text-amber-300">Sesión cerrada por seguridad:</strong> Tu sesión se cerró automáticamente tras 30 minutos de inactividad. Vuelve a iniciar sesión para continuar.
            </div>
          )}

          {error && (
            <div className="p-3.5 rounded-xl bg-red-950/60 border border-red-500/40 text-xs text-red-200">
              {error}
            </div>
          )}

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={loading}
              onClick={() => void handleSignIn()}
              className="w-full min-h-[50px] inline-flex items-center justify-center gap-2.5 px-4 py-3 text-sm font-semibold rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] disabled:opacity-60 text-white shadow-lg shadow-emerald-950/50 transition-all cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              {loading ? 'Verificando credenciales...' : 'Ingresar con Google'}
            </button>

            {(showRedirectFallback || (env.isIOS && !env.isIframe && !env.isInApp)) && (
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleRedirectSignIn()}
                className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-xl bg-[#192332] hover:bg-[#243247] active:scale-[0.98] border border-slate-700 text-slate-200 transition-all cursor-pointer"
              >
                <Compass className="w-4 h-4 text-sky-400" />
                Acceso directo Safari (si no abre ventana)
              </button>
            )}

            <ShareAppButton />
          </div>

          <p className="text-[11px] text-slate-500 leading-relaxed">
            Tus registros de comisiones, armamento y novedades permanecen protegidos bajo tu sesión institucional verificada.
          </p>
        </div>
      </div>
    </div>
  );
};
