import { BaseContext } from '../../core/router';
import { ModuleNav } from '../../ui/nav';
import { base } from './router';
import { Add } from './screens/Add';
import { Budget } from './screens/Budget';
import { CsvImport } from './screens/CsvImport';
import type { Gamify } from './screens/gamify';
import { History } from './screens/History';
import type { Model } from './screens/model';
import { Onboarding } from './screens/Onboarding';
import { Settings } from './screens/Settings';
import { Stats } from './screens/Stats';
import { Today } from './screens/Today';
import { TxEdit } from './screens/TxEdit';
import { Wishlist } from './screens/Wishlist';
import './ui/money.css';

const NAV = [
  { path: '', label: 'Overview' },
  { path: 'budget', label: 'Budget' },
  { path: 'stats', label: 'Stats' },
  { path: 'wishlist', label: 'Wishlist' },
  { path: 'history', label: 'History' },
  { path: 'settings', label: 'Settings' },
];

/** Everything under #/life/money (bdgt's screens). */
export default function MoneyScreens({ path, m: { m, g } }: { path: string[]; m: { m: Model; g: Gamify } }) {
  const [top = '', ...rest] = path;
  if (!m.settings.onboarded) return <BaseContext.Provider value={base}><Onboarding /></BaseContext.Provider>;
  let screen;
  switch (top) {
    case 'add': screen = <Add m={m} />; break;
    case 'tx': screen = <TxEdit m={m} id={rest[0] ?? ''} />; break;
    case 'budget': screen = <Budget m={m} path={rest} />; break;
    case 'stats': screen = <Stats m={m} g={g} path={rest} />; break;
    case 'settings': screen = <Settings m={m} path={rest} />; break;
    case 'history': screen = <History m={m} />; break;
    case 'wishlist': screen = <Wishlist m={m} />; break;
    case 'import': screen = <CsvImport m={m} />; break;
    default: screen = <Today m={m} g={g} />;
  }
  const showNav = path.length <= 1 && NAV.some((n) => n.path === top);
  return (
    <BaseContext.Provider value={base}>
      {showNav && <ModuleNav id="money" items={NAV} active={top} />}
      {screen}
    </BaseContext.Provider>
  );
}
