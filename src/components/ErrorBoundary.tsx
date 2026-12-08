import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  errorMessage: string;
  errorStack: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '', errorStack: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'Error inesperado en el sistema operativo.',
      errorStack: error.stack ? error.stack.split('\n').slice(0, 6).join('\n') : '',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('ErrorBoundary caught error:', error, info);
    const componentLine = info.componentStack
      ? info.componentStack
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean)
          .slice(0, 4)
          .join(' → ')
      : '';
    if (componentLine) {
      this.setState((prev) => ({
        ...prev,
        errorStack: prev.errorStack
          ? `${componentLine}\n${prev.errorStack}`
          : componentLine,
      }));
    }
  }

  handleReload = (): void => {
    this.setState({ hasError: false, errorMessage: '', errorStack: '' });
    const reloadNow = () => {
      try {
        const url = new URL(window.location.href);
        url.searchParams.set('_r', String(Date.now()));
        window.location.replace(url.toString());
      } catch {
        window.location.reload();
      }
    };
    try {
      const cleanupTasks: Promise<unknown>[] = [];
      if (typeof window !== 'undefined' && 'caches' in window) {
        cleanupTasks.push(
          window.caches
            .keys()
            .then((keys) => Promise.all(keys.map((k) => window.caches.delete(k))))
            .catch(() => undefined)
        );
      }
      if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
        cleanupTasks.push(
          navigator.serviceWorker
            .getRegistrations()
            .then((regs) => Promise.all(regs.map((r) => r.unregister().catch(() => undefined))))
            .catch(() => undefined)
        );
      }
      Promise.race([
        Promise.all(cleanupTasks),
        new Promise((resolve) => window.setTimeout(resolve, 1200)),
      ]).finally(reloadNow);
    } catch {
      reloadNow();
    }
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      let friendly = this.state.errorMessage;
      try {
        const parsed = JSON.parse(this.state.errorMessage) as {
          error?: string;
          operationType?: string;
          path?: string;
        };
        if (parsed.error && parsed.operationType) {
          friendly = `Error de sincronización (${parsed.operationType} en ${parsed.path ?? 'base de datos'}): ${parsed.error}`;
        }
      } catch {
        // Keep raw message
      }

      return (
        <div className="min-h-screen bg-[#0B1117] text-[#F1F5F9] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-[#111822] border border-red-500/30 rounded-lg p-6 space-y-4">
            <div className="flex items-center gap-3 text-red-400">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h1 className="font-display text-2xl font-bold tracking-wide">
                Interrupción del Sistema de Control
              </h1>
            </div>
            <p className="text-sm text-slate-300 leading-relaxed break-words">
              {friendly}
            </p>
            {this.state.errorStack && (
              <details className="bg-[#0B1117] border border-slate-800 rounded p-2.5 text-[11px] text-slate-400">
                <summary className="cursor-pointer font-semibold text-slate-300 select-none">
                  Detalle técnico (v2.4)
                </summary>
                <pre className="mt-2 whitespace-pre-wrap break-all font-mono text-[10px] text-slate-400">
                  {this.state.errorStack}
                </pre>
              </details>
            )}
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white rounded-md transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Limpiar caché y recargar
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
