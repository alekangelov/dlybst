import { BaseContext } from '../../core/router';
import { ModuleNav } from '../../ui/nav';
import { base } from './router';
import { IntervalTimer } from './screens/IntervalTimer';
import { Log } from './screens/Log';
import { Onboarding } from './screens/Onboarding';
import { Progress } from './screens/Progress';
import { QuickAdd } from './screens/QuickAdd';
import { Settings } from './screens/Settings';
import { Today } from './screens/Today';
import { Train } from './screens/Train';
import type { TrainM } from './index';

const NAV = [
  { path: '', label: 'Overview' },
  { path: 'train', label: 'Workout' },
  { path: 'progress', label: 'Stats' },
  { path: 'log', label: 'Log' },
  { path: 'settings', label: 'Settings' },
];

/** Everything under #/life/train (wrk's screens). */
export default function TrainScreens({ path, m }: { path: string[]; m: TrainM }) {
  const [top = '', ...rest] = path;
  if (m.o.settings.onboarded === false) return <BaseContext.Provider value={base}><Onboarding /></BaseContext.Provider>;
  let screen;
  switch (top) {
    case 'train': screen = <Train />; break;
    case 'progress': screen = <Progress path={rest} />; break;
    case 'log': screen = <Log path={rest} />; break;
    case 'settings': screen = <Settings path={rest} />; break;
    case 'add': screen = <QuickAdd />; break;
    case 'ride': screen = <IntervalTimer preset={rest[0]} />; break;
    default: screen = <Today />;
  }
  const showNav = path.length <= 1 && NAV.some((n) => n.path === top);
  return (
    <BaseContext.Provider value={base}>
      {showNav && <ModuleNav id="train" items={NAV} active={top} />}
      {screen}
    </BaseContext.Provider>
  );
}
