import { Component, type ErrorInfo, type ReactNode } from "react";
import { Button } from "../../components/ui";

type ErrorBoundaryState = {
  error: Error | null;
};

export class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info);
  }

  override render() {
    if (this.state.error) {
      return (
        <main className="main">
          <section className="page">
            <header className="page-header">
              <h1>Something went wrong</h1>
              <p className="muted">{this.state.error.message}</p>
            </header>
            <Button onClick={() => window.location.reload()}>Reload</Button>
          </section>
        </main>
      );
    }

    return this.props.children;
  }
}
