import { BaseContext } from '../../core/router';
import { ModuleNav } from '../../ui/nav';
import type { JournalM } from './model';
import { base } from './router';
import { Entries, EntryEdit } from './screens/Entries';
import { Home } from './screens/Home';
import { Mood } from './screens/Mood';
import { Settings } from './screens/Settings';
import './ui/journal.css';

const NAV = [
  { path: '', label: 'Overview' },
  { path: 'entries', label: 'Entries' },
  { path: 'mood', label: 'Mood' },
  { path: 'settings', label: 'Settings' },
];

/** Everything under #/life/journal. No setup flow: the first line is the onboarding. */
export default function JournalScreens({ path, m }: { path: string[]; m: JournalM }) {
  const [top = '', ...rest] = path;
  let screen;
  switch (top) {
    case 'entries': screen = <Entries m={m} />; break;
    case 'entry': screen = <EntryEdit key={rest[0]} m={m} date={rest[0] ?? ''} />; break;
    case 'mood': screen = <Mood m={m} />; break;
    case 'settings': screen = <Settings m={m} />; break;
    default: screen = <Home m={m} />;
  }
  const showNav = path.length <= 1 && NAV.some((n) => n.path === top);
  return (
    <BaseContext.Provider value={base}>
      {showNav && <ModuleNav id="journal" items={NAV} active={top} />}
      {screen}
    </BaseContext.Provider>
  );
}
