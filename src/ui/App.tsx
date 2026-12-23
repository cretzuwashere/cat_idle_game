// The shell: what is always on screen. Owner: UI shell package.
import { t } from '../text/index.ts';
import { progress, saveProblem } from './bridge.ts';
import { HouseScreen } from './house/HouseScreen.tsx';

export function App() {
  return (
    <>
      <h1>{t('title')}</h1>
      {saveProblem.value && <p role="alert">{saveProblem.value === 'newer' ? t('newerSave') : t('notSaving', { why: saveProblem.value })}</p>}
      {progress.value !== null ? <p>{t('away')} <progress value={progress.value} /></p> : <HouseScreen />}
    </>
  );
}
