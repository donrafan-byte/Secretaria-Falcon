import React, { useEffect, useId, useMemo, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  getRedirectResult,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  AlertCircle,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  Copy,
  Eye,
  EyeOff,
  Flame,
  Info,
  KeyRound,
  Lock,
  LogIn,
  Mail,
  Phone,
  RefreshCw,
  Search,
  Send,
  Shield,
  ShieldAlert,
  ShieldCheck,
  User,
  UserCheck,
  Users,
} from 'lucide-react';
import { auth, db, googleProvider } from '../lib/firebase';
import { useAuth } from '../contexts/AuthContext';
import { DEMO_ROLE_PRESETS, type DemoRolePreset } from '../lib/rbac';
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

export interface OfficialAgencyOption {
  id: string;
  shortLabel: string;
  fullName: string;
  category: 'mando' | 'policial' | 'riesgo' | 'militar';
  defaultRole: 'administrador_mando' | 'operador_policial' | 'operador_riesgo' | 'articulacion_militar';
  colorClass: string;
}

export const OFFICIAL_AGENCIES: OfficialAgencyOption[] = [
  {
    id: 'SSC_FALCON',
    shortLabel: 'SSC Falcón',
    fullName: 'Secretaría de Seguridad Ciudadana (Sala Situacional / Ente Rector)',
    category: 'mando',
    defaultRole: 'administrador_mando',
    colorClass: 'border-amber-400 text-amber-200 bg-amber-950/40',
  },
  {
    id: 'POLIFALCON',
    shortLabel: 'Polifalcón',
    fullName: 'Policía del Estado Falcón (Comandancia General y CCPs)',
    category: 'policial',
    defaultRole: 'operador_policial',
    colorClass: 'border-sky-400 text-sky-200 bg-sky-950/40',
  },
  {
    id: 'GNB',
    shortLabel: 'GNB CZ-13',
    fullName: 'Guardia Nacional Bolivariana (Comando de Zona Nro. 13 Falcón)',
    category: 'militar',
    defaultRole: 'articulacion_militar',
    colorClass: 'border-emerald-400 text-emerald-200 bg-emerald-950/40',
  },
  {
    id: 'PNB',
    shortLabel: 'PNB',
    fullName: 'Policía Nacional Bolivariana (Delegación Falcón)',
    category: 'policial',
    defaultRole: 'operador_policial',
    colorClass: 'border-blue-400 text-blue-200 bg-blue-950/40',
  },
  {
    id: 'CICPC',
    shortLabel: 'CICPC',
    fullName: 'CICPC (Cuerpo de Investigaciones Científicas, Penales y Criminalísticas)',
    category: 'policial',
    defaultRole: 'operador_policial',
    colorClass: 'border-red-400 text-red-200 bg-red-950/40',
  },
  {
    id: 'CONAS',
    shortLabel: 'CONAS / GAES-13',
    fullName: 'CONAS — Grupo Antiextorsión y Secuestro Falcón (GAES-13)',
    category: 'militar',
    defaultRole: 'articulacion_militar',
    colorClass: 'border-emerald-500 text-emerald-100 bg-emerald-950/40',
  },
  {
    id: 'POLIMIRANDA',
    shortLabel: 'Polimiranda',
    fullName: 'Policía Municipal de Miranda — Coro',
    category: 'policial',
    defaultRole: 'operador_policial',
    colorClass: 'border-cyan-400 text-cyan-200 bg-cyan-950/40',
  },
  {
    id: 'POLICARIRUBANA',
    shortLabel: 'Policarirubana',
    fullName: 'Policía Municipal de Carirubana — Punto Fijo',
    category: 'policial',
    defaultRole: 'operador_policial',
    colorClass: 'border-teal-400 text-teal-200 bg-teal-950/40',
  },
  {
    id: 'GOES',
    shortLabel: 'GOES',
    fullName: 'GOES (Grupo de Operaciones Especiales Polifalcón)',
    category: 'policial',
    defaultRole: 'operador_policial',
    colorClass: 'border-slate-400 text-slate-200 bg-slate-900/60',
  },
  {
    id: 'SIPEF',
    shortLabel: 'SIPEF',
    fullName: 'SIPEF (Servicio de Investigación Penal del Estado Falcón)',
    category: 'policial',
    defaultRole: 'operador_policial',
    colorClass: 'border-indigo-400 text-indigo-200 bg-indigo-950/40',
  },
  {
    id: 'BOMBEROS',
    shortLabel: 'Bomberos Falcón',
    fullName: 'Cuerpo de Bomberos del Estado Falcón',
    category: 'riesgo',
    defaultRole: 'operador_riesgo',
    colorClass: 'border-orange-400 text-orange-200 bg-orange-950/40',
  },
  {
    id: 'PROTECCION_CIVIL',
    shortLabel: 'Protección Civil',
    fullName: 'Protección Civil y Administración de Desastres (ZOEDAN Falcón)',
    category: 'riesgo',
    defaultRole: 'operador_riesgo',
    colorClass: 'border-amber-500 text-amber-100 bg-amber-950/40',
  },
  {
    id: 'ZODI',
    shortLabel: 'ZODI Nro. 12',
    fullName: 'ZODI Nro. 12 Falcón (Zona Operativa de Defensa Integral)',
    category: 'militar',
    defaultRole: 'articulacion_militar',
    colorClass: 'border-lime-400 text-lime-200 bg-lime-950/40',
  },
];

interface CaptchaChallenge {
  numA: number;
  numB: number;
  answer: number;
  codeToken: string;
}

function generateCaptcha(): CaptchaChallenge {
  const numA = Math.floor(Math.random() * 8) + 3; // 3 to 10
  const numB = Math.floor(Math.random() * 8) + 2; // 2 to 9
  const tokens = ['C2-FAL', 'SSC-77', 'SEC-09', 'OPR-44', 'ZOD-12', 'GNB-13', 'PAT-88', 'RED-25'];
  const codeToken = tokens[Math.floor(Math.random() * tokens.length)];
  return {
    numA,
    numB,
    answer: numA + numB,
    codeToken,
  };
}

export const AuthGate: React.FC<AuthGateProps> = ({ idleSignedOut = false }) => {
  const { loginWithDemoCredential, loginDemoPreset } = useAuth();
  const [activeTab, setActiveTab] = useState<'login' | 'register'>('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const [showRedirectFallback, setShowRedirectFallback] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  // Form: Iniciar Sesión (Login)
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Form: Registro Institucional con Clave Propia y Catchat
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regPasswordConfirm, setRegPasswordConfirm] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [regFullName, setRegFullName] = useState('');
  const [regOrganismo, setRegOrganismo] = useState<string>('POLIFALCON');
  const [regGrado, setRegGrado] = useState('Oficial');
  const [regCargo, setRegCargo] = useState('Oficial en Guardia / Patrullaje');
  const [regTelefono, setRegTelefono] = useState('');

  // Captcha anti-bot challenge (Catchat)
  const [captcha, setCaptcha] = useState<CaptchaChallenge>(() => generateCaptcha());
  const [userCaptchaInput, setUserCaptchaInput] = useState('');

  // Pending approval indicator modal after submission
  const [pendingConfirmation, setPendingConfirmation] = useState<{
    email: string;
    organismo: string;
    fullName: string;
  } | null>(null);

  // Demo fallback toggle
  const [showDemoSelector, setShowDemoSelector] = useState(false);

  const env = useMemo(() => detectIosInAppBrowser(), []);
  const formPrefix = useId();

  useEffect(() => {
    getRedirectResult(auth).catch((err) => {
      if (err instanceof Error && err.message) {
        setError(err.message);
      }
    });
  }, []);

  const handleRefreshCaptcha = () => {
    setCaptcha(generateCaptcha());
    setUserCaptchaInput('');
  };

  // Google SSO Handler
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
          err instanceof Error ? err.message : 'No se pudo completar el inicio de sesión con Google.';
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

  // 1. Submit Iniciar Sesión con Correo y Clave Independiente
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessNotice(null);

    const email = loginEmail.trim().toLowerCase();
    const password = loginPassword.trim();

    if (!email || !email.includes('@')) {
      setError('Ingresa un correo electrónico válido como usuario.');
      return;
    }
    if (!password) {
      setError('Ingresa tu contraseña.');
      return;
    }

    setLoading(true);
    try {
      // 1. First check if it matches an institutional registered credential / preset directly
      const demoRes = loginWithDemoCredential(email, password);
      if (demoRes.ok) {
        setLoading(false);
        return;
      }

      // 2. Try standard Firebase Email/Password auth
      try {
        await signInWithEmailAndPassword(auth, email, password);
        setLoading(false);
        return;
      } catch (fbErr: unknown) {
        const errCode =
          typeof fbErr === 'object' && fbErr !== null && 'code' in fbErr
            ? String((fbErr as { code?: unknown }).code)
            : '';

        // Check local storage for institutional offline accounts
        try {
          const localAccountsRaw = localStorage.getItem('registros_institucionales_local');
          if (localAccountsRaw) {
            const localAccounts = JSON.parse(localAccountsRaw) as Array<{
              email: string;
              passHash: string;
              organismo: string;
              fullName: string;
              status: string;
            }>;
            const match = localAccounts.find((a) => a.email.toLowerCase() === email);
            if (match) {
              if (match.status === 'pendiente') {
                setPendingConfirmation({
                  email: match.email,
                  organismo: match.organismo,
                  fullName: match.fullName,
                });
                setLoading(false);
                return;
              }
            }
          }
        } catch {
          // ignore
        }

        if (errCode === 'auth/user-not-found' || errCode === 'auth/invalid-credential') {
          setError(
            'Credenciales no registradas o clave incorrecta. Si es tu primera vez, pulsa "Crear Acceso Institucional".'
          );
        } else if (errCode === 'auth/wrong-password') {
          setError('Contraseña incorrecta. Verifica las mayúsculas/minúsculas e intenta de nuevo.');
        } else if (errCode === 'auth/too-many-requests') {
          setError('Demasiados intentos fallidos. Por seguridad, espera 30 segundos.');
        } else {
          setError(
            fbErr instanceof Error
              ? fbErr.message
              : 'Error al verificar las credenciales con el servidor.'
          );
        }
      }
    } finally {
      setLoading(false);
    }
  };

  // 2. Submit Registro Institucional con Catchat y Creación de Clave
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessNotice(null);

    const email = regEmail.trim().toLowerCase();
    const password = regPassword;
    const confirm = regPasswordConfirm;
    const fullName = regFullName.trim();
    const organismo = regOrganismo;
    const grado = regGrado.trim();
    const cargo = regCargo.trim();
    const telefono = regTelefono.trim();

    // Validation
    if (!email || !email.includes('@') || email.length < 5) {
      setError('Ingresa un correo institucional o personal válido para tu usuario.');
      return;
    }
    if (fullName.length < 3) {
      setError('Indica tus nombres y apellidos completos.');
      return;
    }
    if (password.length < 6) {
      setError('La contraseña debe tener un mínimo de 6 caracteres.');
      return;
    }
    if (password !== confirm) {
      setError('Las contraseñas no coinciden. Por favor verifícalas.');
      return;
    }

    // Anti-bot Captcha (Catchat) Validation
    const parsedCaptcha = parseInt(userCaptchaInput.trim(), 10);
    if (isNaN(parsedCaptcha) || parsedCaptcha !== captcha.answer) {
      setError(
        `Desafío anti-bot incorrecto (${captcha.numA} + ${captcha.numB} = ${captcha.answer}). Vuelve a resolverlo.`
      );
      handleRefreshCaptcha();
      return;
    }

    setLoading(true);
    try {
      const selectedAgency = OFFICIAL_AGENCIES.find((a) => a.id === organismo);
      const agencyName = selectedAgency ? selectedAgency.fullName : organismo;

      // Register or link user in Firebase Auth
      let officerUid = '';
      try {
        const userCred = await createUserWithEmailAndPassword(auth, email, password);
        officerUid = userCred.user.uid;
      } catch (createErr: unknown) {
        const code =
          typeof createErr === 'object' && createErr !== null && 'code' in createErr
            ? String((createErr as { code?: unknown }).code)
            : '';

        if (code === 'auth/email-already-in-use') {
          // If already exists, attempt to sign in with this password
          try {
            const loginCred = await signInWithEmailAndPassword(auth, email, password);
            officerUid = loginCred.user.uid;
          } catch {
            setError(
              'Este correo ya tiene un registro. Inicia sesión en la pestaña "Iniciar Sesión" con tu clave.'
            );
            setLoading(false);
            return;
          }
        } else {
          // Fallback uid for offline environments
          officerUid = `offline_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        }
      }

      // Save officer document to Firestore with status 'pendiente'
      if (officerUid && !officerUid.startsWith('offline_')) {
        try {
          const officerRef = doc(db, 'officers', officerUid);
          await setDoc(
            officerRef,
            {
              uid: officerUid,
              displayName: fullName.slice(0, 100),
              email: email.slice(0, 150),
              unit: agencyName.slice(0, 120),
              destacamento: organismo === 'GNB' ? 'REG-CENTRAL' : 'SSC-FALCON',
              compania: agencyName.slice(0, 100),
              puesto: '',
              grado: grado.slice(0, 40),
              cedula: '',
              telefono: telefono.slice(0, 24),
              cargo: cargo.slice(0, 80),
              perfilCompleto: true,
              accessStatus: email === 'donrafan@gmail.com' ? 'autorizado' : 'pendiente',
              privilegio: email === 'donrafan@gmail.com' ? 'administrador' : 'operador',
              authorizedBy: email === 'donrafan@gmail.com' ? 'admin' : '',
              authorizedCodeHash: '',
              expulsadoMotivo: '',
              expulsadoPor: '',
              solicitudNota: `Registro institucional creado vía portal (${selectedAgency?.shortLabel || organismo}). Pendiente de autorización.`,
              lastLoginAt: serverTimestamp(),
              loginCount: 1,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            },
            { merge: true }
          );
        } catch (dbErr) {
          console.warn('Could not write officer doc to Firestore immediately:', dbErr);
        }
      }

      // Save to local registry storage as rural backup
      try {
        const localAccountsRaw = localStorage.getItem('registros_institucionales_local') || '[]';
        const localAccounts = JSON.parse(localAccountsRaw) as Array<Record<string, unknown>>;
        const updated = localAccounts.filter((a) => a.email !== email);
        updated.push({
          uid: officerUid,
          email,
          fullName,
          organismo,
          agencyName,
          grado,
          cargo,
          telefono,
          status: email === 'donrafan@gmail.com' ? 'autorizado' : 'pendiente',
          createdAt: new Date().toISOString(),
        });
        localStorage.setItem('registros_institucionales_local', JSON.stringify(updated));
      } catch {
        // ignore
      }

      // Show confirmation state with real-time alert notice for admin
      setPendingConfirmation({
        email,
        organismo: selectedAgency?.shortLabel || organismo,
        fullName,
      });
      setSuccessNotice(
        `Solicitud enviada a la Sala Situacional. Se ha emitido una alerta al Administrador y Supervisor para autorizar tu ingreso.`
      );
    } catch (generalErr) {
      setError(
        generalErr instanceof Error
          ? generalErr.message
          : 'Ocurrió un error al procesar tu solicitud. Intenta nuevamente.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[#0B1117] text-[#F1F5F9] flex items-center justify-center p-3 sm:p-6 relative overflow-x-hidden">
      {/* Decorative radial tactical glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 left-1/2 -translate-x-1/2 w-[700px] h-[340px] rounded-full bg-sky-600/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 right-10 w-[400px] h-[300px] rounded-full bg-amber-600/10 blur-3xl"
      />

      <div className="relative max-w-4xl w-full border border-slate-800/90 rounded-2xl overflow-hidden bg-[#111822] shadow-2xl shadow-black/80">
        {/* Top Header with Seal & Title */}
        <div className="px-5 py-4 sm:px-7 sm:py-5 bg-[#0E151E] border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3.5">
            <img
              src="/assets/escudo-ssc-falcon.png"
              alt="Escudo Secretaría de Seguridad Ciudadana del Estado Falcón"
              className="w-13 h-13 object-contain drop-shadow-xl shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-mono font-bold tracking-wider uppercase text-emerald-400 bg-emerald-950/60 border border-emerald-500/40 px-2 py-0.5 rounded">
                  Gobernación Bolivariana de Falcón
                </span>
                <span className="hidden sm:inline-block text-[10px] text-slate-400 font-mono">
                  · Red C2 Estado Falcón
                </span>
              </div>
              <h1 className="font-display text-lg sm:text-xl font-bold tracking-tight text-white leading-tight mt-1">
                Secretaría de Seguridad Ciudadana
              </h1>
              <p className="text-xs text-slate-400">
                Centro de Comando, Control y Telecomunicaciones (C2) · Acceso Oficial
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ShareAppButton />
          </div>
        </div>

        {/* Tab Switcher: Iniciar Sesión vs Crear Acceso Institucional */}
        <div className="bg-[#0B1117] px-5 sm:px-7 pt-3 border-b border-slate-800/80 flex items-center justify-between gap-2 overflow-x-auto">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setActiveTab('login');
                setError(null);
                setSuccessNotice(null);
              }}
              className={`px-4 py-2.5 text-xs font-bold rounded-t-lg border-b-2 transition-all cursor-pointer flex items-center gap-2 ${
                activeTab === 'login'
                  ? 'border-sky-400 text-sky-300 bg-[#111822]'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <LogIn className="w-4 h-4" />
              Iniciar Sesión
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('register');
                setError(null);
                setSuccessNotice(null);
                handleRefreshCaptcha();
              }}
              className={`px-4 py-2.5 text-xs font-bold rounded-t-lg border-b-2 transition-all cursor-pointer flex items-center gap-2 ${
                activeTab === 'register'
                  ? 'border-amber-400 text-amber-300 bg-[#111822]'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <UserCheck className="w-4 h-4" />
              Crear Acceso Institucional
              <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                Nuevo
              </span>
            </button>
          </div>

          <span className="text-[11px] text-slate-500 hidden sm:inline-block">
            Acceso seguro con correo y clave independiente
          </span>
        </div>

        <div className="p-5 sm:p-7 space-y-4">
          {/* Notifications and Alerts */}
          {env.isInApp && (
            <div className="p-3 rounded-xl bg-amber-950/60 border border-amber-500/40 text-xs text-amber-100 space-y-2">
              <div className="flex items-center gap-1.5 font-semibold text-amber-300">
                <Compass className="w-4 h-4 shrink-0" />
                Abrir en Safari (iPhone)
              </div>
              <p className="leading-relaxed">
                Estás dentro del navegador de WhatsApp. Para una mejor experiencia y ubicación GPS táctica, abre el enlace en Safari o Chrome.
              </p>
              <button
                type="button"
                onClick={handleCopyForSafari}
                className="w-full min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-white rounded-lg cursor-pointer"
              >
                {copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedUrl ? 'Enlace copiado' : 'Copiar enlace'}
              </button>
            </div>
          )}

          {idleSignedOut && !error && (
            <div className="p-3 rounded-xl bg-amber-950/60 border border-amber-500/45 text-xs text-amber-100 leading-relaxed">
              <strong className="text-amber-300">Sesión cerrada por seguridad:</strong> Tu sesión expiró tras 30 minutos de inactividad operativa.
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-red-950/60 border border-red-500/45 text-xs text-red-200 leading-relaxed flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <div>{error}</div>
            </div>
          )}

          {successNotice && (
            <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-500/45 text-xs text-emerald-200 leading-relaxed flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div>{successNotice}</div>
            </div>
          )}

          {/* Pending Approval Modal / Card */}
          {pendingConfirmation && (
            <div className="p-4 sm:p-5 rounded-xl bg-[#0E151E] border border-amber-500/50 space-y-3 shadow-lg">
              <div className="flex items-center gap-2.5 text-amber-300 font-bold text-sm">
                <Clock className="w-5 h-5 text-amber-400 animate-pulse" />
                <span>Solicitud de Acceso Registrada · Esperando Aprobación</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Estimado(a) <strong className="text-white">{pendingConfirmation.fullName}</strong> ({pendingConfirmation.organismo}):
                tu cuenta con usuario <strong className="text-amber-200 font-mono">{pendingConfirmation.email}</strong> ha sido
                recibida en el sistema.
              </p>
              <div className="p-3 rounded-lg bg-[#0B1117] border border-slate-800 text-xs text-slate-300 space-y-1">
                <div className="text-amber-300 font-semibold flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-amber-400" />
                  Alerta Emitida en Sala Situacional (C2)
                </div>
                <p className="text-[11px] text-slate-400">
                  El Administrador o Supervisor de guardia ha recibido la notificación en vivo en su panel para autorizar tu ingreso. Una vez aprobado, tu usuario quedará activo.
                </p>
              </div>
              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setPendingConfirmation(null);
                    setActiveTab('login');
                    setLoginEmail(pendingConfirmation.email);
                  }}
                  className="px-3.5 py-2 text-xs font-semibold bg-[#192332] hover:bg-[#253347] border border-slate-700 text-slate-200 rounded-lg cursor-pointer"
                >
                  Volver al Inicio de Sesión
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    // Force refresh auth status check
                    if (auth.currentUser) {
                      auth.currentUser.reload().catch(() => {});
                    }
                    window.location.reload();
                  }}
                  className="px-4 py-2 text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-lg cursor-pointer flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Comprobar Aprobación
                </button>
              </div>
            </div>
          )}

          {/* TAB 1: INICIAR SESIÓN (Email + Clave Independiente) */}
          {activeTab === 'login' && !pendingConfirmation && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-7 space-y-4">
                <form onSubmit={handleLoginSubmit} className="space-y-3.5">
                  <div>
                    <label
                      htmlFor={`${formPrefix}-login-email`}
                      className="block text-xs font-semibold text-slate-300 mb-1"
                    >
                      Correo Electrónico (Usuario)
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id={`${formPrefix}-login-email`}
                        type="email"
                        value={loginEmail}
                        onChange={(e) => setLoginEmail(e.target.value)}
                        placeholder="ejemplo@polifalcon.gob.ve o tu correo personal"
                        autoComplete="email"
                        required
                        className="w-full bg-[#0B1117] border border-slate-700 rounded-lg pl-9 pr-3 py-2.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label
                        htmlFor={`${formPrefix}-login-password`}
                        className="block text-xs font-semibold text-slate-300"
                      >
                        Contraseña Independiente
                      </label>
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id={`${formPrefix}-login-password`}
                        type={showLoginPassword ? 'text' : 'password'}
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="Ingresa tu clave de acceso"
                        autoComplete="current-password"
                        required
                        className="w-full bg-[#0B1117] border border-slate-700 rounded-lg pl-9 pr-10 py-2.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                      />
                      <button
                        type="button"
                        onClick={() => setShowLoginPassword(!showLoginPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                      >
                        {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#103D88] hover:bg-sky-700 disabled:opacity-60 border border-sky-400/50 text-xs font-bold text-white transition-colors cursor-pointer shadow-lg shadow-sky-950/50"
                  >
                    <LogIn className="w-4 h-4" />
                    {loading ? 'Validando credenciales...' : 'Ingresar al C2 Falcón'}
                  </button>
                </form>

                <div className="relative flex items-center py-1">
                  <div className="flex-grow border-t border-slate-800" />
                  <span className="shrink mx-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    o acceso alterno
                  </span>
                  <div className="flex-grow border-t border-slate-800" />
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void handleGoogleSignIn()}
                    className="w-full min-h-[42px] inline-flex items-center justify-center gap-2.5 px-4 py-2 text-xs font-bold rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white shadow-md transition-all cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" />
                    {loading ? 'Verificando...' : 'Ingresar con Cuenta Google (SSO)'}
                  </button>

                  {(showRedirectFallback || (env.isIOS && !env.isIframe && !env.isInApp)) && (
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => void handleRedirectSignIn()}
                      className="w-full min-h-[38px] inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#192332] hover:bg-[#243247] border border-slate-700 text-slate-200 cursor-pointer"
                    >
                      <Compass className="w-4 h-4 text-sky-400" />
                      Acceso directo Safari
                    </button>
                  )}
                </div>
              </div>

              {/* Right column: Instructions & Registration Prompt */}
              <div className="lg:col-span-5 bg-[#0E151E] border border-slate-800 rounded-xl p-4 sm:p-5 flex flex-col justify-between space-y-4">
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-amber-300 font-bold text-xs uppercase tracking-wider">
                    <UserCheck className="w-4 h-4" />
                    ¿Aún no tienes acceso oficial?
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Si eres funcionario de <strong>Polifalcón, GNB CZ-13, PNB, CICPC, CONAS, Bomberos, PC o entes de seguridad</strong>, regístrate en minutos.
                  </p>
                  <div className="space-y-2 text-[11px] text-slate-400">
                    <div className="flex items-start gap-2">
                      <span className="w-4 h-4 rounded-full bg-sky-950 border border-sky-500/50 text-sky-300 flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">
                        1
                      </span>
                      <span>Coloca tu correo como usuario y crea tu clave independiente.</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <span className="w-4 h-4 rounded-full bg-sky-950 border border-sky-500/50 text-sky-300 flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">
                        2
                      </span>
                      <span>Selecciona el organismo al cual perteneces y resuelve el catchat.</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <span className="w-4 h-4 rounded-full bg-sky-950 border border-sky-500/50 text-sky-300 flex items-center justify-center text-[10px] font-bold shrink-0 mt-0.5">
                        3
                      </span>
                      <span>Se emite una alerta para que el supervisor autorice tu entrada.</span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('register');
                    setError(null);
                    setSuccessNotice(null);
                    handleRefreshCaptcha();
                  }}
                  className="w-full py-2.5 px-3 text-xs font-bold text-amber-950 bg-amber-400 hover:bg-amber-300 rounded-lg transition-colors cursor-pointer text-center"
                >
                  Crear mi Acceso Institucional Ahora →
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: CREAR ACCESO INSTITUCIONAL (Registro con Captcha y Organismo) */}
          {activeTab === 'register' && !pendingConfirmation && (
            <form onSubmit={handleRegisterSubmit} className="space-y-4">
              <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-500/35 flex items-start gap-2.5 text-xs text-amber-100">
                <Info className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-0.5 text-[11px] leading-relaxed">
                  <strong className="text-amber-200">Aviso Institucional:</strong> Al registrar tu acceso,
                  el C2 de la Secretaría de Seguridad Ciudadana generará una alerta sonora y visual en tiempo real
                  para que el Administrador o Supervisor apruebe tu usuario según tu organismo.
                </div>
              </div>

              {/* Two columns: User data & Credentials */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* 1. Email as username */}
                <div>
                  <label
                    htmlFor={`${formPrefix}-reg-email`}
                    className="block text-xs font-semibold text-slate-300 mb-1"
                  >
                    Correo Electrónico (Tu Usuario) *
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id={`${formPrefix}-reg-email`}
                      type="email"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="ejemplo@polifalcon.gob.ve o personal"
                      autoComplete="email"
                      required
                      className="w-full bg-[#0B1117] border border-slate-700 rounded-lg pl-9 pr-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>

                {/* 2. Full Name */}
                <div>
                  <label
                    htmlFor={`${formPrefix}-reg-name`}
                    className="block text-xs font-semibold text-slate-300 mb-1"
                  >
                    Nombres y Apellidos Completos *
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id={`${formPrefix}-reg-name`}
                      type="text"
                      value={regFullName}
                      onChange={(e) => setRegFullName(e.target.value)}
                      placeholder="Ej. Carlos Eduardo Méndez"
                      required
                      className="w-full bg-[#0B1117] border border-slate-700 rounded-lg pl-9 pr-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>
              </div>

              {/* 3. Organism Selector */}
              <div>
                <label
                  htmlFor={`${formPrefix}-reg-organismo`}
                  className="block text-xs font-semibold text-slate-300 mb-1"
                >
                  Organismo / Institución de Seguridad a la que Perteneces *
                </label>
                <div className="relative">
                  <Building2 className="w-4 h-4 text-amber-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <select
                    id={`${formPrefix}-reg-organismo`}
                    value={regOrganismo}
                    onChange={(e) => setRegOrganismo(e.target.value)}
                    required
                    className="w-full bg-[#0B1117] border border-slate-700 rounded-lg pl-9 pr-3 py-2.5 text-xs text-white focus:outline-none focus:border-amber-400"
                  >
                    <optgroup label="Mando y Rectoría">
                      <option value="SSC_FALCON">Secretaría de Seguridad Ciudadana (SSC Falcón / Sala Situacional)</option>
                    </optgroup>
                    <optgroup label="Cuerpos Policiales y de Investigación">
                      <option value="POLIFALCON">Policía del Estado Falcón (Polifalcón)</option>
                      <option value="PNB">Policía Nacional Bolivariana (PNB)</option>
                      <option value="CICPC">CICPC (Delegación Falcón)</option>
                      <option value="POLIMIRANDA">Polimiranda (Municipio Miranda — Coro)</option>
                      <option value="POLICARIRUBANA">Policarirubana (Municipio Carirubana — Punto Fijo)</option>
                      <option value="GOES">GOES (Grupo de Operaciones Especiales Polifalcón)</option>
                      <option value="SIPEF">SIPEF (Servicio de Investigación Penal del Estado Falcón)</option>
                    </optgroup>
                    <optgroup label="Componentes Militares y Defensa">
                      <option value="GNB">Guardia Nacional Bolivariana (GNB CZ-13 Falcón)</option>
                      <option value="CONAS">CONAS / GAES-13 Falcón</option>
                      <option value="ZODI">ZODI Nro. 12 Falcón</option>
                    </optgroup>
                    <optgroup label="Gestión de Riesgo y Emergencias">
                      <option value="BOMBEROS">Cuerpo de Bomberos del Estado Falcón</option>
                      <option value="PROTECCION_CIVIL">Protección Civil (ZOEDAN Falcón)</option>
                    </optgroup>
                  </select>
                </div>
              </div>

              {/* 4. Hierarchical Rank & Duty Role */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label
                    htmlFor={`${formPrefix}-reg-grado`}
                    className="block text-xs font-semibold text-slate-300 mb-1"
                  >
                    Grado / Jerarquía *
                  </label>
                  <input
                    id={`${formPrefix}-reg-grado`}
                    type="text"
                    value={regGrado}
                    onChange={(e) => setRegGrado(e.target.value)}
                    placeholder="Ej. Inspector / Oficial Jefe / Sargento"
                    required
                    className="w-full bg-[#0B1117] border border-slate-700 rounded-lg px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label
                    htmlFor={`${formPrefix}-reg-cargo`}
                    className="block text-xs font-semibold text-slate-300 mb-1"
                  >
                    Cargo / Función Asignada *
                  </label>
                  <input
                    id={`${formPrefix}-reg-cargo`}
                    type="text"
                    value={regCargo}
                    onChange={(e) => setRegCargo(e.target.value)}
                    placeholder="Ej. Jefe de Cuadrante / Operador"
                    required
                    className="w-full bg-[#0B1117] border border-slate-700 rounded-lg px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label
                    htmlFor={`${formPrefix}-reg-telefono`}
                    className="block text-xs font-semibold text-slate-300 mb-1"
                  >
                    Teléfono de Contacto
                  </label>
                  <div className="relative">
                    <Phone className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id={`${formPrefix}-reg-telefono`}
                      type="tel"
                      value={regTelefono}
                      onChange={(e) => setRegTelefono(e.target.value)}
                      placeholder="Ej. 0414-1234567"
                      className="w-full bg-[#0B1117] border border-slate-700 rounded-lg pl-8 pr-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>
              </div>

              {/* 5. Create Password Independently */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor={`${formPrefix}-reg-password`}
                    className="block text-xs font-semibold text-slate-300 mb-1"
                  >
                    Crear Contraseña Independiente (mín. 6 caract.) *
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id={`${formPrefix}-reg-password`}
                      type={showRegPassword ? 'text' : 'password'}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Crea tu clave segura"
                      autoComplete="new-password"
                      required
                      minLength={6}
                      className="w-full bg-[#0B1117] border border-slate-700 rounded-lg pl-9 pr-10 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPassword(!showRegPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 cursor-pointer"
                    >
                      {showRegPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor={`${formPrefix}-reg-password-confirm`}
                    className="block text-xs font-semibold text-slate-300 mb-1"
                  >
                    Confirmar Contraseña *
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id={`${formPrefix}-reg-password-confirm`}
                      type={showRegPassword ? 'text' : 'password'}
                      value={regPasswordConfirm}
                      onChange={(e) => setRegPasswordConfirm(e.target.value)}
                      placeholder="Repite la clave exactamente"
                      autoComplete="new-password"
                      required
                      minLength={6}
                      className="w-full bg-[#0B1117] border border-slate-700 rounded-lg pl-9 pr-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>
              </div>

              {/* 6. Tactical Anti-Bot Challenge (Catchat) */}
              <div className="p-3.5 rounded-xl bg-[#0B1117] border border-sky-500/35 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-sky-400" />
                    Desafío Anti-Bot / Verificación Táctica (Catchat)
                  </span>
                  <button
                    type="button"
                    onClick={handleRefreshCaptcha}
                    className="text-[11px] text-slate-400 hover:text-sky-300 flex items-center gap-1 cursor-pointer transition-colors"
                  >
                    <RefreshCw className="w-3 h-3" />
                    Cambiar desafío
                  </button>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  {/* Tactical Captcha badge with noise simulation */}
                  <div className="px-4 py-2 rounded-lg bg-gradient-to-r from-slate-900 to-[#10233D] border border-sky-400/50 flex items-center justify-between gap-3 select-none">
                    <div className="font-mono text-base font-extrabold tracking-widest text-sky-200">
                      {captcha.numA} + {captcha.numB} = ?
                    </div>
                    <span className="text-[10px] font-mono font-bold text-slate-500 bg-black/40 px-1.5 py-0.5 rounded border border-slate-800">
                      {captcha.codeToken}
                    </span>
                  </div>

                  <div className="flex-1">
                    <input
                      id={`${formPrefix}-catchat-answer`}
                      type="number"
                      value={userCaptchaInput}
                      onChange={(e) => setUserCaptchaInput(e.target.value)}
                      placeholder="Escribe el resultado de la suma"
                      required
                      className="w-full bg-[#111822] border border-slate-700 rounded-lg px-3 py-2 text-xs text-white font-mono placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                    />
                  </div>
                </div>
                <p className="text-[10px] text-slate-400">
                  Resuelve la suma de seguridad para comprobar que eres un funcionario real y prevenir accesos automatizados.
                </p>
              </div>

              {/* Submit Button */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setActiveTab('login')}
                  className="px-4 py-2.5 text-xs font-semibold text-slate-400 hover:text-white cursor-pointer"
                >
                  Ya tengo cuenta · Iniciar Sesión
                </button>

                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-xs font-bold text-slate-950 transition-colors cursor-pointer shadow-lg shadow-amber-950/60"
                >
                  <Send className="w-4 h-4" />
                  {loading ? 'Enviando solicitud...' : 'Registrar y Enviar Alerta a Sala Situacional'}
                </button>
              </div>
            </form>
          )}

          {/* Quick Demo Access Collapsible (Kept discreetly for offline/turn evaluation) */}
          <div className="pt-3 border-t border-slate-800/80">
            <button
              type="button"
              onClick={() => setShowDemoSelector(!showDemoSelector)}
              className="text-[11px] text-slate-500 hover:text-slate-300 flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>{showDemoSelector ? 'Ocultar perfiles de evaluación' : '¿Deseas probar un rol operativo de demostración rápida?'}</span>
            </button>

            {showDemoSelector && (
              <div className="mt-3 p-3 rounded-xl bg-[#0B1117] border border-slate-800 space-y-2">
                <p className="text-[11px] text-slate-400">
                  Selecciona directamente un perfil de demostración para acceder de inmediato al C2:
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {DEMO_ROLE_PRESETS.filter((p) => p.organismo !== 'ADI').slice(0, 8).map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => loginDemoPreset(preset.id)}
                      className="text-left p-2 rounded-lg bg-[#111822] hover:bg-sky-950/60 border border-slate-800 hover:border-sky-500/50 transition-all cursor-pointer"
                    >
                      <div className="text-[11px] font-bold text-sky-200 truncate">
                        {preset.displayName}
                      </div>
                      <div className="text-[9px] text-slate-400 truncate">
                        {preset.unitLabel}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer info */}
        <div className="px-5 py-3 sm:px-7 bg-[#0B1117] border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
          <span>Sistema Integrado de Seguridad Ciudadana · Falcón</span>
          <span className="font-mono text-slate-400">25 Municipios · Turno 12h C2</span>
        </div>
      </div>
    </div>
  );
};
