import { Component } from 'react';
import { useI18n } from '../i18n/index.jsx';
import { Button } from './ui.jsx';

function Fallback({ onRetry }) {
  const { t } = useI18n();
  return (
    <div role="alert" className="rounded-3xl border border-line bg-card p-6 text-center" data-testid="tool-error">
      <p className="text-lg font-semibold">{t('errorBoundary.title')}</p>
      <p className="mt-1 text-sm text-muted">{t('errorBoundary.desc')}</p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <Button onClick={onRetry}>{t('errorBoundary.retry')}</Button>
        <Button variant="ghost" onClick={() => window.location.reload()}>{t('errorBoundary.reload')}</Button>
      </div>
    </div>
  );
}

/** Keeps a bug in the tool from blanking the whole page. */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null, key: 0 };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error) {
    console.error('tool crashed', error);
  }
  render() {
    if (this.state.error) return <Fallback onRetry={() => this.setState((s) => ({ error: null, key: s.key + 1 }))} />;
    return <div key={this.state.key}>{this.props.children}</div>;
  }
}
