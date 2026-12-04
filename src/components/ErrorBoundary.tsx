import { Component, type ErrorInfo, type ReactNode } from 'react';

interface State {
  error: Error | null;
}

/**
 * Mostra o erro na tela em vez de deixar o app em branco quando algo quebra ao desenhar a interface.
 * Ajuda a identificar o problema no celular, onde não há console.
 */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Erro na interface:', error, info.componentStack);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <div className="flex min-h-dvh flex-col justify-center gap-4 px-6 py-10">
        <h1 className="text-lg font-bold">O app encontrou um erro</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">Tire um print desta tela para ajudar na correção.</p>
        <pre className="max-h-[50dvh] overflow-auto whitespace-pre-wrap break-words rounded-xl bg-slate-100 p-3 text-[12px] dark:bg-ink-900">
          {error.name}: {error.message}
          {'\n\n'}
          {error.stack}
        </pre>
        <button onClick={() => location.reload()} className="h-11 rounded-xl bg-brand-500 font-semibold text-white">
          Recarregar
        </button>
      </div>
    );
  }
}
