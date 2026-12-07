import { BaseContext } from '../../core/router';
import { ModuleNav } from '../../ui/nav';
import type { MoneyM } from './index';
import { base } from './router';
import { repo } from './store';
import { Segmented } from './ui/kit';
import { Add } from './screens/Add';
import { Budget } from './screens/Budget';
import { CsvImport } from './screens/CsvImport';
import { History } from './screens/History';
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
export default function MoneyScreens({ path, m: mm }: { path: string[]; m: MoneyM }) {
  const { m, g, view, full, pots } = mm;
  const [top = '', ...rest] = path;
  if (!m.settings.onboarded) return <BaseContext.Provider value={base}><Onboarding /></BaseContext.Provider>;
  let screen;
  switch (top) {
    case 'add': screen = <Add m={full} />; break;
    case 'tx': screen = <TxEdit m={full} id={rest[0] ?? ''} />; break;
    case 'budget': screen = <Budget m={view} path={rest} />; break;
    case 'stats': screen = <Stats m={view} g={g} path={rest} pots={pots} />; break;
    case 'settings': screen = <Settings m={full} path={rest} />; break;
    case 'history': screen = <History m={view} />; break;
    case 'wishlist': screen = <Wishlist m={m} />; break;
    case 'import': screen = <CsvImport m={full} />; break;
    default: screen = <Today m={view} g={g} />;
  }
  const showNav = path.length <= 1 && NAV.some((n) => n.path === top);
  const showPots = pots.length > 1 && path.length <= 1 && ['', 'budget', 'stats', 'history'].includes(top);
  return (
    <BaseContext.Provider value={base}>
      {showNav && <ModuleNav id="money" items={NAV} active={top} />}
      {showPots && (
        <div className="pot-switch">
          <Segmented
            label="Currency"
            value={view.currency}
            onChange={(c) => void repo.updateSettings({ pot: c === m.currency ? undefined : c })}
            options={pots.map((p) => ({ value: p.currency, label: p.currency }))}
          />
        </div>
      )}
      {screen}
    </BaseContext.Provider>
  );
}
