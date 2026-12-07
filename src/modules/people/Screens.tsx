import { BaseContext } from '../../core/router';
import { ModuleNav } from '../../ui/nav';
import type { PeopleModel } from './model';
import { base } from './router';
import { Home } from './screens/Home';
import { NewPerson } from './screens/NewPerson';
import { PeopleList } from './screens/PeopleList';
import { PersonDetail } from './screens/PersonDetail';
import { Settings } from './screens/Settings';
import { Setup } from './screens/Setup';
import { Stats } from './screens/Stats';
import './ui/people.css';

const NAV = [
  { path: '', label: 'Overview' },
  { path: 'people', label: 'People' },
  { path: 'stats', label: 'Stats' },
];

/** Everything under #/life/people. */
export default function PeopleScreens({ path, m }: { path: string[]; m: PeopleModel }) {
  const [top = '', ...rest] = path;
  if (!m.settings.onboarded) return <BaseContext.Provider value={base}><Setup /></BaseContext.Provider>;
  let screen;
  switch (top) {
    case 'people': screen = <PeopleList m={m} />; break;
    case 'person': screen = <PersonDetail m={m} id={rest[0] ?? ''} />; break;
    case 'new': screen = <NewPerson />; break;
    case 'stats': screen = <Stats m={m} />; break;
    case 'settings': screen = <Settings m={m} />; break;
    default: screen = <Home m={m} />;
  }
  const showNav = path.length <= 1 && NAV.some((n) => n.path === top);
  return (
    <BaseContext.Provider value={base}>
      {showNav && <ModuleNav id="people" items={NAV} active={top} />}
      {screen}
    </BaseContext.Provider>
  );
}
