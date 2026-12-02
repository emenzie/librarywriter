import { Component, type ReactNode } from 'react';
import { setWorld } from '../lib/world';

/**
 * If the apartment can't load (offline before it was ever visited, or a failed
 * update), offer the way back to the library instead of a blank screen.
 */
export class WorldBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    setWorld('library');
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="room">
        <p className="room-hint">That door won’t open just now.</p>
        <a href={import.meta.env.BASE_URL} className="pixel-btn">
          Back to the study
        </a>
      </main>
    );
  }
}
