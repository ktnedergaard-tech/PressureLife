import { Component, type ReactNode } from 'react';

// Fanger uventede fejl, så appen viser en besked i stedet for en hvid skærm.
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error) { console.error(error); }
  render() {
    if (!this.state.error) return this.props.children;
    const da = (navigator.language || 'da').startsWith('da');
    return (
      <div className="min-h-full grid place-items-center p-8 text-center">
        <div>
          <h1 className="text-[22px] font-bold">{da ? 'Noget gik galt' : 'Something went wrong'}</h1>
          <p className="text-muted mt-2 text-[14px]">{da ? 'Dine data er ikke tabt. Genindlæs appen for at fortsætte.' : 'Your data is safe. Reload the app to continue.'}</p>
          <p className="text-muted mt-2 text-[12px] break-words">{this.state.error.message}</p>
          <button className="btn bg-ink text-bg h-12 px-6 mt-5" onClick={() => location.reload()}>{da ? 'Genindlæs' : 'Reload'}</button>
        </div>
      </div>
    );
  }
}
