import { BaseContext } from '../../core/router';
import { ModuleNav } from '../../ui/nav';
import type { SleepM } from './model';
import { base } from './router';
import { History } from './screens/History';
import { Home } from './screens/Home';
import { Settings } from './screens/Settings';
import { Setup } from './screens/Setup';
import { Stats } from './screens/Stats';
import './ui/sleep.css';

const NAV = [
  { path: '', label: 'Overview' },
  { path: 'history', label: 'History' },
  { path: 'stats', label: 'Stats' },
  { path: 'settings', label: 'Settings' },
];

/** Everything under #/life/sleep. */
export default function SleepScreens({ path, m }: { path: string[]; m: SleepM }) {
  const [top = ''] = path;
  if (!m.settings.onboarded && top !== 'settings') return <BaseContext.Provider value={base}><Setup /></BaseContext.Provider>;
  let screen;
  switch (top) {
    case 'history': screen = <History m={m} />; break;
    case 'stats': screen = <Stats m={m} />; break;
    case 'settings': screen = <Settings m={m} />; break;
    default: screen = <Home m={m} />;
  }
  const showNav = path.length <= 1 && NAV.some((n) => n.path === top);
  return (
    <BaseContext.Provider value={base}>
      {showNav && <ModuleNav id="sleep" items={NAV} active={top} />}
      {screen}
    </BaseContext.Provider>
  );
}
