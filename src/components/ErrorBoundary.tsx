import { Component, type ReactNode } from "react";
import { exportBackup } from "../lib/files";

/** If anything ever crashes, never leave a blank screen, and keep the data reachable. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="grid min-h-dvh place-items-center p-6 text-center">
        <div className="glass max-w-sm rounded-[32px] p-6">
          <h1 className="font-display text-2xl font-extrabold">That screen broke.</h1>
          <p className="mt-2 text-sm text-muted">Your journal and playbook are still saved on this device.</p>
          <button type="button" onClick={() => window.location.reload()} className="btn-glow mt-5 min-h-14 w-full rounded-full font-display text-lg font-bold">
            Reload
          </button>
          <button type="button" onClick={exportBackup} className="mt-2 min-h-12 w-full rounded-full bg-surface-2 text-sm font-semibold">
            Download a backup
          </button>
        </div>
      </main>
    );
  }
}
