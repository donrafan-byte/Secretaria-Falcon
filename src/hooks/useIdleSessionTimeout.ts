import { useCallback, useEffect, useRef, useState } from 'react';

const LAST_ACTIVITY_STORAGE_KEY = 'czgnb23_last_activity_ms';
const ACTIVITY_EVENTS: (keyof WindowEventMap)[] = [
  'pointerdown',
  'keydown',
  'touchstart',
  'scroll',
  'mousemove',
];

export interface UseIdleSessionTimeoutOptions {
  enabled: boolean;
  /** Pauses automatic sign-out during active field GPS patrol transmission */
  paused?: boolean;
  /** Total idle duration before automatic sign-out (default: 30 minutes) */
  timeoutMs?: number;
  /** Warning lead time before sign-out (default: 2 minutes) */
  warningMs?: number;
  onTimeout: () => void | Promise<void>;
}

export interface IdleSessionTimeoutState {
  warningVisible: boolean;
  secondsRemaining: number;
  resetActivity: () => void;
}

function readStoredActivity(): number | null {
  try {
    const raw = window.localStorage.getItem(LAST_ACTIVITY_STORAGE_KEY);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

function writeStoredActivity(ts: number): void {
  try {
    window.localStorage.setItem(LAST_ACTIVITY_STORAGE_KEY, String(ts));
  } catch {
    // Ignore storage errors in private browsing modes
  }
}

export function useIdleSessionTimeout({
  enabled,
  paused = false,
  timeoutMs = 30 * 60 * 1000,
  warningMs = 2 * 60 * 1000,
  onTimeout,
}: UseIdleSessionTimeoutOptions): IdleSessionTimeoutState {
  const lastActivityRef = useRef<number>(Date.now());
  const timedOutRef = useRef<boolean>(false);
  const onTimeoutRef = useRef(onTimeout);
  onTimeoutRef.current = onTimeout;

  const [warningVisible, setWarningVisible] = useState(false);
  const [secondsRemaining, setSecondsRemaining] = useState(Math.ceil(warningMs / 1000));

  const resetActivity = useCallback(() => {
    const now = Date.now();
    lastActivityRef.current = now;
    timedOutRef.current = false;
    writeStoredActivity(now);
    setWarningVisible(false);
    setSecondsRemaining(Math.ceil(warningMs / 1000));
  }, [warningMs]);

  useEffect(() => {
    if (!enabled) {
      setWarningVisible(false);
      timedOutRef.current = false;
      return;
    }

    const now = Date.now();
    lastActivityRef.current = now;
    timedOutRef.current = false;
    writeStoredActivity(now);

    let lastThrottleWrite = now;
    const handleUserActivity = () => {
      const current = Date.now();
      lastActivityRef.current = current;
      if (current - lastThrottleWrite >= 5000) {
        lastThrottleWrite = current;
        writeStoredActivity(current);
      }
      setWarningVisible(false);
    };

    const handleStorageSync = (ev: StorageEvent) => {
      if (ev.key !== LAST_ACTIVITY_STORAGE_KEY || !ev.newValue) return;
      const synced = Number(ev.newValue);
      if (Number.isFinite(synced) && synced > lastActivityRef.current) {
        lastActivityRef.current = synced;
        setWarningVisible(false);
      }
    };

    ACTIVITY_EVENTS.forEach((evt) => {
      window.addEventListener(evt, handleUserActivity, { passive: true });
    });
    window.addEventListener('storage', handleStorageSync);

    const intervalId = window.setInterval(() => {
      if (paused) {
        const activeNow = Date.now();
        lastActivityRef.current = activeNow;
        writeStoredActivity(activeNow);
        setWarningVisible(false);
        return;
      }

      const stored = readStoredActivity();
      if (stored && stored > lastActivityRef.current) {
        lastActivityRef.current = stored;
      }

      const elapsed = Date.now() - lastActivityRef.current;
      const remaining = timeoutMs - elapsed;

      if (remaining <= 0) {
        if (!timedOutRef.current) {
          timedOutRef.current = true;
          setWarningVisible(false);
          void onTimeoutRef.current();
        }
        return;
      }

      if (remaining <= warningMs) {
        setWarningVisible(true);
        setSecondsRemaining(Math.max(1, Math.ceil(remaining / 1000)));
      } else {
        setWarningVisible(false);
      }
    }, 1000);

    return () => {
      ACTIVITY_EVENTS.forEach((evt) => {
        window.removeEventListener(evt, handleUserActivity);
      });
      window.removeEventListener('storage', handleStorageSync);
      window.clearInterval(intervalId);
    };
  }, [enabled, paused, timeoutMs, warningMs]);

  return {
    warningVisible,
    secondsRemaining,
    resetActivity,
  };
}
