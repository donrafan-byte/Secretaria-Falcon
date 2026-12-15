import React, { useEffect, useMemo, useState } from 'react';
import {
  getRedirectResult,
  signInWithPopup,
  signInWithRedirect,
} from 'firebase/auth';
import {
  Check,
  Compass,
  Copy,
  KeyRound,
  Lock,
  LogIn,
} from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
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
  const { loginWithDemoCredential } = useAuth();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showRedirectFallback, setShowRedirectFallback] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const [credencial, setCredencial] = useState('');
  const [claveTurno, setClaveTurno] = useState('');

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
      setError(res.error || 'No se pudo validar la credencial institucional.');
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#0B1117] text-[#F1F5F9] flex items-center justify-center p-4 relative overflow-x-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 left-1/2 -translate-x-1/2 w-[560px] h-[260px] rounded-full bg-sky-600/10 blur-3xl"
      />

      <div className="relative max-w-md w-full bg-[#0E151E] border border-slate-800/90 rounded-2xl p-6 sm:p-8 shadow-2xl shadow-black/80 space-y-6">
        {/* Header */}
        <div className="flex flex-col items-center text-center space-y-3">
          <img
            src="/assets/escudo-ssc-falcon.png"
            alt="Escudo Secretaría de Seguridad Ciudadana del Estado Falcón"
            className="w-16 h-16 object-contain drop-shadow-xl"
          />
          <div>
            <p className="text-[11px] font-mono-tabular text-emerald-400 tracking-wider">
              Gobernación del Estado Falcón · Ente Rector
            </p>
            <h1 className="font-display text-xl font-bold tracking-tight text-white leading-tight mt-1">
              Secretaría de Seguridad Ciudadana
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Centro de Comando, Control y Comunicaciones (C2)
            </p>
          </div>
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

        {/* Google Cloud Auth Button */}
        <div className="space-y-3">
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleGoogleSignIn()}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2.5 px-4 py-3 text-xs font-bold rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white shadow-lg shadow-emerald-950/50 transition-all cursor-pointer"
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

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-slate-800" />
          <span className="shrink mx-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">
            o credencial de guardia
          </span>
          <div className="flex-grow border-t border-slate-800" />
        </div>

        {/* Institutional Credential Form */}
        <form
          onSubmit={handleCredentialSubmit}
          className="rounded-xl bg-[#0B1117] border border-slate-800 p-4 space-y-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" />
              Acceso Institucional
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
              placeholder="Ej. ssc.mando, polifalcon.op"
              className="w-full bg-[#111822] border border-slate-700 rounded-lg px-3 py-2 text-xs text-white font-mono-tabular placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-slate-300">
              Contraseña de Turno
            </label>
            <input
              type="password"
              value={claveTurno}
              onChange={(e) => setClaveTurno(e.target.value)}
              placeholder="Ingresa clave de turno"
              className="w-full bg-[#111822] border border-slate-700 rounded-lg px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
            />
          </div>

          <button
            type="submit"
            className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#103D88] hover:bg-sky-700 border border-sky-400/50 text-xs font-bold text-white transition-colors cursor-pointer"
          >
            <KeyRound className="w-3.5 h-3.5 text-sky-200" />
            Validar Credencial
          </button>
        </form>

        <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2 text-[11px] text-slate-500">
          <span>Trazabilidad C2 · Turno 12h</span>
          <span className="font-mono-tabular text-slate-400">25 Municipios · Falcón</span>
        </div>
      </div>
    </div>
  );
};
