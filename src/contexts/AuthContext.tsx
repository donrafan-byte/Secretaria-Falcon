import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { auth } from '../lib/firebase';
import type { OfficerProfile, RbacRole } from '../types/operations';
import {
  DEMO_ROLE_PRESETS,
  getRbacPermissions,
  resolveRbacRoleFromOfficer,
  type ActiveSession,
  type DemoRolePreset,
  type RbacPermissions,
} from '../lib/rbac';

export type AuthMode = 'firebase' | 'demo' | 'unauthenticated';

interface AuthContextValue {
  authMode: AuthMode;
  authLoading: boolean;
  firebaseUser: User | null;
  demoPreset: DemoRolePreset | null;
  auditSwitchPresetId: string | null;
  activeSession: ActiveSession | null;
  permissions: RbacPermissions;
  isDemoMode: boolean;
  isPrimaryAdmin: boolean;
  idleSignedOut: boolean;
  setIdleSignedOut: (value: boolean) => void;
  setResolvedOfficerContext: (
    profile: OfficerProfile | null,
    accessStatus: 'loading' | 'autorizado' | 'pendiente' | 'expulsado'
  ) => void;
  loginDemoPreset: (presetId: string) => void;
  loginWithDemoCredential: (
    credencialInput: string,
    passphraseInput: string
  ) => { ok: boolean; error?: string };
  switchRoleAudit: (presetId: string | null) => void;
  signOutSession: () => Promise<void>;
}

const DEFAULT_FALLBACK_PERMISSIONS = getRbacPermissions(
  'operador_policial',
  'POLIFALCON',
  undefined,
  { isRealAdmin: false, accessStatus: 'pendiente' }
);

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [demoPresetId, setDemoPresetId] = useState<string | null>(null);
  const [auditSwitchPresetId, setAuditSwitchPresetId] = useState<string | null>(null);
  const [idleSignedOut, setIdleSignedOut] = useState(false);

  const [officerProfile, setOfficerProfile] = useState<OfficerProfile | null>(null);
  const [accessStatus, setAccessStatus] = useState<
    'loading' | 'autorizado' | 'pendiente' | 'expulsado'
  >('loading');

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setFirebaseUser(nextUser);
      if (nextUser) {
        setDemoPresetId(null);
        setIdleSignedOut(false);
      } else {
        setOfficerProfile(null);
        setAccessStatus('loading');
      }
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  const setResolvedOfficerContext = useCallback(
    (
      profile: OfficerProfile | null,
      nextAccessStatus: 'loading' | 'autorizado' | 'pendiente' | 'expulsado'
    ) => {
      setOfficerProfile(profile);
      setAccessStatus(nextAccessStatus);
    },
    []
  );

  const isPrimaryAdmin = Boolean(
    firebaseUser &&
      firebaseUser.email &&
      firebaseUser.email.toLowerCase() === 'donrafan@gmail.com'
  );

  const authMode: AuthMode = firebaseUser
    ? 'firebase'
    : demoPresetId
      ? 'demo'
      : 'unauthenticated';

  const isDemoMode = authMode === 'demo';

  const demoPreset = useMemo<DemoRolePreset | null>(() => {
    if (!demoPresetId) return null;
    return DEMO_ROLE_PRESETS.find((p) => p.id === demoPresetId) ?? DEMO_ROLE_PRESETS[0];
  }, [demoPresetId]);

  const auditSwitchPreset = useMemo<DemoRolePreset | null>(() => {
    if (!auditSwitchPresetId) return null;
    return DEMO_ROLE_PRESETS.find((p) => p.id === auditSwitchPresetId) ?? null;
  }, [auditSwitchPresetId]);

  const isRealFirebaseAdmin = Boolean(
    firebaseUser &&
      (isPrimaryAdmin ||
        (accessStatus === 'autorizado' &&
          (officerProfile?.rbacRole === 'administrador_mando' ||
            officerProfile?.privilegio === 'administrador')))
  );

  const activeSession = useMemo<ActiveSession | null>(() => {
    if (authMode === 'demo' && demoPreset) {
      const effectivePreset = auditSwitchPreset ?? demoPreset;
      const canAuditDemo = demoPreset.role === 'administrador_mando';
      const chosen = canAuditDemo ? effectivePreset : demoPreset;
      return {
        uid: chosen.id,
        email: `${chosen.credencial}@sscfalcon.gob.ve`,
        displayName: chosen.displayName,
        rank: chosen.rank,
        cargo: chosen.cargo,
        role: chosen.role,
        organismo: chosen.organismo,
        adiDetalle: chosen.adiDetalle,
        isDemo: true,
        isRealAdmin: demoPreset.role === 'administrador_mando',
        isAuditingAsRole: Boolean(canAuditDemo && auditSwitchPreset && auditSwitchPreset.id !== demoPreset.id),
        auditPresetId: canAuditDemo && auditSwitchPreset ? auditSwitchPreset.id : null,
      };
    }

    if (authMode === 'firebase' && firebaseUser) {
      if (isRealFirebaseAdmin && auditSwitchPreset) {
        return {
          uid: firebaseUser.uid,
          email: firebaseUser.email || '',
          displayName: auditSwitchPreset.displayName,
          rank: auditSwitchPreset.rank,
          cargo: auditSwitchPreset.cargo,
          role: auditSwitchPreset.role,
          organismo: auditSwitchPreset.organismo,
          adiDetalle: auditSwitchPreset.adiDetalle,
          isDemo: false,
          isRealAdmin: true,
          isAuditingAsRole: true,
          auditPresetId: auditSwitchPreset.id,
        };
      }

      const resolved = resolveRbacRoleFromOfficer(officerProfile, isPrimaryAdmin);
      return {
        uid: firebaseUser.uid,
        email: firebaseUser.email || '',
        displayName:
          officerProfile?.displayName ||
          firebaseUser.displayName ||
          firebaseUser.email ||
          'Oficial SSC Falcón',
        rank: officerProfile?.grado || (isPrimaryAdmin ? 'Secretario / Director SSC' : 'Oficial'),
        cargo: officerProfile?.cargo || 'Sala Situacional SSC Falcón',
        role: resolved.role,
        organismo: resolved.organismo,
        adiDetalle: officerProfile?.compania?.includes('ADI') ? officerProfile.compania : undefined,
        isDemo: false,
        isRealAdmin: isRealFirebaseAdmin,
        isAuditingAsRole: false,
        auditPresetId: null,
      };
    }

    return null;
  }, [
    authMode,
    demoPreset,
    auditSwitchPreset,
    firebaseUser,
    officerProfile,
    isPrimaryAdmin,
    isRealFirebaseAdmin,
  ]);

  const permissions = useMemo<RbacPermissions>(() => {
    if (!activeSession) return DEFAULT_FALLBACK_PERMISSIONS;
    return getRbacPermissions(
      activeSession.role as RbacRole,
      activeSession.organismo,
      activeSession.adiDetalle,
      {
        isRealAdmin: activeSession.isRealAdmin && !activeSession.isDemo,
        accessStatus: activeSession.isDemo ? 'autorizado' : accessStatus,
      }
    );
  }, [activeSession, accessStatus]);

  const loginDemoPreset = useCallback((presetId: string) => {
    const found = DEMO_ROLE_PRESETS.find((p) => p.id === presetId);
    if (!found) return;
    setIdleSignedOut(false);
    setAuditSwitchPresetId(null);
    setDemoPresetId(found.id);
  }, []);

  const loginWithDemoCredential = useCallback(
    (credencialInput: string, passphraseInput: string): { ok: boolean; error?: string } => {
      const normalized = credencialInput.trim().toLowerCase();
      if (!normalized) {
        return {
          ok: false,
          error: 'Ingresa el usuario o credencial institucional (ej. polifalcon.op, gnb.cz13, ssc.mando).',
        };
      }
      if (passphraseInput.trim().length < 4) {
        return {
          ok: false,
          error: 'Ingresa una clave de acceso de al menos 4 caracteres para iniciar el turno de prueba.',
        };
      }
      const matched = DEMO_ROLE_PRESETS.find(
        (preset) =>
          preset.credencial.toLowerCase() === normalized ||
          preset.organismo.toLowerCase() === normalized ||
          `${preset.credencial}@sscfalcon.gob.ve`.toLowerCase() === normalized
      );
      if (!matched) {
        return {
          ok: false,
          error:
            'Credencial institucional no reconocida en el directorio demo. Usa uno de los perfiles del panel Acceso Rápido (ej. ssc.mando, polifalcon.op, zodi12.falcon, pc.zoedan).',
        };
      }
      setIdleSignedOut(false);
      setAuditSwitchPresetId(null);
      setDemoPresetId(matched.id);
      return { ok: true };
    },
    []
  );

  const switchRoleAudit = useCallback(
    (presetId: string | null) => {
      if (!presetId) {
        setAuditSwitchPresetId(null);
        return;
      }
      if (authMode === 'demo') {
        const found = DEMO_ROLE_PRESETS.find((p) => p.id === presetId);
        if (found) {
          setAuditSwitchPresetId(null);
          setDemoPresetId(found.id);
        }
        return;
      }
      if (isRealFirebaseAdmin) {
        setAuditSwitchPresetId(presetId);
      }
    },
    [authMode, isRealFirebaseAdmin]
  );

  const signOutSession = useCallback(async () => {
    setAuditSwitchPresetId(null);
    setDemoPresetId(null);
    if (firebaseUser) {
      await signOut(auth);
    }
  }, [firebaseUser]);

  const value = useMemo<AuthContextValue>(
    () => ({
      authMode,
      authLoading,
      firebaseUser,
      demoPreset,
      auditSwitchPresetId,
      activeSession,
      permissions,
      isDemoMode,
      isPrimaryAdmin,
      idleSignedOut,
      setIdleSignedOut,
      setResolvedOfficerContext,
      loginDemoPreset,
      loginWithDemoCredential,
      switchRoleAudit,
      signOutSession,
    }),
    [
      authMode,
      authLoading,
      firebaseUser,
      demoPreset,
      auditSwitchPresetId,
      activeSession,
      permissions,
      isDemoMode,
      isPrimaryAdmin,
      idleSignedOut,
      setResolvedOfficerContext,
      loginDemoPreset,
      loginWithDemoCredential,
      switchRoleAudit,
      signOutSession,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth debe utilizarse dentro de <AuthProvider>');
  }
  return ctx;
}
