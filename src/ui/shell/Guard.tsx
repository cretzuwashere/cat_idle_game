// A broken panel stays a broken panel: it says so in its own place, and everything around it goes on.
import { Component, type ComponentChildren } from 'preact';
import { t } from '../../text/index.ts';
import { saveProblem } from '../bridge.ts';

interface Props { children?: ComponentChildren }

export class Guard extends Component<Props, { error: string | null }> {
  override state = { error: null as string | null };
  static override getDerivedStateFromError(e: unknown) {
    return { error: e instanceof Error ? e.stack ?? e.message : String(e) };
  }
  override componentDidCatch(e: unknown): void { console.error(e); }
  override render() {
    const { error } = this.state;
    if (error === null) return this.props.children;
    return (
      <section class="panel broken" role="alert" data-testid="broken">
        <h2>{t('broken.title')}</h2>
        <p>{t('broken.text')}</p>
        <div class="btn-row">
          <button class="btn btn-main" onClick={() => this.setState({ error: null })}>{t('broken.again')}</button>
          <button class="btn" onClick={() => location.reload()}>{t(saveProblem.value ? 'trouble.reload' : 'broken.reload')}</button>
        </div>
        <details><summary>{t('trouble.detail')}</summary><pre>{error}</pre></details>
      </section>
    );
  }
}
