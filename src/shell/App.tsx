import { ChartColumn, CalendarDays, LayoutGrid, Plus } from 'lucide-react';
import { Suspense, useEffect, useRef } from 'react';
import { useToday } from '../core/clock';
import type { AppSettings } from '../core/db';
import { ringValue } from '../core/day';
import { clean, href, useRoute } from '../core/router';
import { Toast } from '../core/toast';
import { Add } from './Add';
import { Celebrate } from './Celebrate';
import { Life, ModuleRoute } from './Life';
import { Onboarding } from './Onboarding';
import { Settings } from './Settings';
import { allLoaded, liveModules, updateApp, useAppSettings, useModels, type Live } from './state';
import { Stats } from './Stats';
import { Today } from './Today';

const TABS = [
  { path: '', label: 'Today', Icon: CalendarDays },
  { path: 'add', label: 'Add', Icon: Plus },
  { path: 'life', label: 'Life', Icon: LayoutGrid },
  { path: 'stats', label: 'Stats', Icon: ChartColumn },
] as const;

const TAB_OF: Record<string, string> = { '': '', add: 'add', life: 'life', stats: 'stats', settings: '' };

export function App() {
  const s = useAppSettings();
  const models = useModels();
  if (!s) return null;
  if (!s.onboarded) return <Onboarding s={s} />;
  if (!allLoaded(s, models)) return null;
  return <Shell s={s} live={liveModules(s, models)} />;
}

export interface ShellProps {
  s: AppSettings;
  live: Live[];
  today: string;
}

function Shell({ s, live }: { s: AppSettings; live: Live[] }) {
  const route = clean(useRoute());
  const [top = '', ...rest] = route;
  const today = useToday();
  const props: ShellProps = { s, live, today };

  // Day ring history: keep today's value up to date.
  const ring = ringValue(live.flatMap((l) => l.def.todo?.(l.m) ?? []));
  useEffect(() => {
    if (ring === undefined || s.ringHistory[today] === ring) return;
    void updateApp({ ringHistory: { ...s.ringHistory, [today]: ring } });
  }, [ring, today, s.ringHistory]);

  let screen;
  switch (top) {
    case 'add': screen = <Add {...props} type={rest[0]} />; break;
    case 'life': screen = rest[0] ? <ModuleRoute {...props} id={rest[0]} path={rest.slice(1)} /> : <Life {...props} />; break;
    case 'stats': screen = <Stats {...props} path={rest} />; break;
    case 'settings': screen = <Settings {...props} path={rest} />; break;
    default: screen = <Today {...props} />;
  }

  const activeTab = TAB_OF[top] ?? '';
  const tabIdx = Math.max(0, TABS.findIndex((t) => t.path === activeTab));
  // Full-screen timers hide the tab bar.
  const bare = top === 'life' && rest[0] === 'train' && rest[1] === 'ride';

  // Deeper = push, shallower = pop, sideways = fade. Only within one tab.
  const routeKey = route.join('/');
  const prev = useRef({ key: routeKey, depth: route.length, tab: activeTab });
  let motion = 'fade';
  if (prev.current.key !== routeKey && prev.current.tab === activeTab) {
    motion = route.length > prev.current.depth ? 'push' : route.length < prev.current.depth ? 'pop' : 'fade';
  }
  useEffect(() => {
    prev.current = { key: routeKey, depth: route.length, tab: activeTab };
  }, [routeKey, route.length, activeTab]);

  return (
    <>
      <main key={routeKey} className={`route route-${motion}`}>
        <Suspense fallback={<div className="screen" />}>{screen}</Suspense>
      </main>
      {!bare && (
        <nav className="tabs" aria-label="Main">
          <span className="tab-lens" aria-hidden="true" style={{ transform: `translateX(${tabIdx * 100}%)` }} />
          {TABS.map(({ path, label, Icon }) => (
            <a key={label} className="tab" href={href(path)} aria-current={activeTab === path ? 'page' : undefined}>
              <Icon aria-hidden="true" />
              {label}
            </a>
          ))}
        </nav>
      )}
      <Toast />
      <Celebrate s={s} live={live} />
    </>
  );
}
