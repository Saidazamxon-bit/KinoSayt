import { Component } from 'react';
import { EmptyState } from './States';

export default class ErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidUpdate(prev) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null });
  }
  componentDidCatch(error, info) {
    console.error('[kinora]', error, info.componentStack);
  }
  render() {
    if (this.state.error)
      return (
        <div className="page page--padded container">
          <EmptyState mood="sad" title="Sahifani ko‘rsatishda xatolik" text="Sahifani yangilab ko‘ring. Muammo takrorlansa, bizga xabar bering." action="Sahifani yangilash" onAction={() => window.location.reload()} />
        </div>
      );
    return this.props.children;
  }
}
