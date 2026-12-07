import { BaseContext } from '../../core/router';
import { ModuleNav } from '../../ui/nav';
import type { HomeM } from './index';
import { base } from './router';
import { Agenda } from './screens/Agenda';
import { All } from './screens/All';
import { ItemEdit } from './screens/ItemEdit';
import { NewItem } from './screens/NewItem';
import { Setup } from './screens/Setup';
import { Stats } from './screens/Stats';
import './ui/home.css';

const NAV = [
  { path: '', label: 'Overview' },
  { path: 'all', label: 'All' },
  { path: 'stats', label: 'Stats' },
];

/** Everything under #/life/home. */
export default function HomeScreens({ path, m }: { path: string[]; m: HomeM }) {
  const [top = '', ...rest] = path;
  if (!m.settings.onboarded) return <BaseContext.Provider value={base}><Setup m={m} /></BaseContext.Provider>;
  let screen;
  switch (top) {
    case 'all': screen = <All m={m} />; break;
    case 'stats': screen = <Stats m={m} />; break;
    case 'new': screen = <NewItem m={m} />; break;
    case 'item': screen = <ItemEdit key={rest[0]} m={m} id={rest[0] ?? ''} />; break;
    default: screen = <Agenda m={m} />;
  }
  const showNav = path.length <= 1 && NAV.some((n) => n.path === top);
  return (
    <BaseContext.Provider value={base}>
      {showNav && <ModuleNav id="home" items={NAV} active={top} />}
      {screen}
    </BaseContext.Provider>
  );
}
