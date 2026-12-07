import { Pin, PinOff } from 'lucide-react';
import { useRef, useState } from 'react';
import { appDb } from '../core/appDb';
import { daysSinceBackup, exportAll, importAll, parseAll, shareJson } from '../core/backup';
import type { AnyModule, ModuleId } from '../core/module';
import { href } from '../core/router';
import { toast } from '../core/toast';
import { Card, Header, LinkRow, Toggle } from '../ui/kit';
import { MODULES } from '../modules';
import type { ShellProps } from './App';
import { ensureApp, loadDemo, updateApp } from './state';

export function Settings(props: ShellProps & { path: string[] }) {
  if (props.path[0] === 'data') return <Data {...props} />;
  return <Main {...props} />;
}

function Main({ s }: ShellProps) {
  const on = new Set(s.enabled);
  const toggle = (id: ModuleId, v: boolean) => {
    // Keep the registry order so "default order" stays stable.
    const next = MODULES.map((m) => m.id).filter((x) => (x === id ? v : on.has(x)));
    void updateApp({ enabled: next, pinned: s.pinned.filter((p) => next.includes(p)) });
  };
  const pin = (id: ModuleId) => void updateApp({ pinned: s.pinned.includes(id) ? s.pinned.filter((p) => p !== id) : [...s.pinned, id] });
  const since = daysSinceBackup(s.lastBackupAt);
  return (
    <div className="screen">
      <Header title="Settings" backTo="" backLabel="Today" />
      <div className="eyebrow s-cap">Modules</div>
      <Card flush>
        {MODULES.map((m) => {
          const Icon = m.icon;
          const pinned = s.pinned.includes(m.id);
          return (
            <div key={m.id} className="list-row mod-row">
              <span className="mod-ic" aria-hidden="true"><Icon /></span>
              <span className="grow">
                <span className="mod-name">{m.name}</span>
                <span className="small muted mod-blurb">{m.blurb}</span>
              </span>
              {on.has(m.id) && (
                <button type="button" className="icon-btn plain" aria-pressed={pinned} aria-label={pinned ? `Unpin ${m.name}` : `Pin ${m.name} to the top of Today`} onClick={() => pin(m.id)}>
                  {pinned ? <PinOff /> : <Pin />}
                </button>
              )}
              <Toggle checked={on.has(m.id)} onChange={(v) => toggle(m.id, v)} label={`${m.name} on`} />
            </div>
          );
        })}
      </Card>
      <div className="s-foot">Off modules vanish from Today, Add, Life and Stats. Their data stays. Pinned modules lead Today; the rest sort by what needs you now.</div>

      {s.enabled.length > 0 && (
        <>
          <div className="eyebrow s-cap">Module settings</div>
          <Card flush>
            {MODULES.filter((m) => on.has(m.id)).map((m) => (
              <LinkRow key={m.id} to={`life/${m.id}/${m.settingsPath ?? 'settings'}`} label={m.name} />
            ))}
          </Card>
        </>
      )}

      <div className="eyebrow s-cap">Data</div>
      <Card flush>
        <LinkRow to="settings/data" label="Backup, restore, import" value={since === undefined ? 'Never backed up' : since === 0 ? 'Today' : `${since} d ago`} />
      </Card>
      <div className="s-foot">dlybst keeps everything on this device. No account, no server, no tracking.</div>
    </div>
  );
}

function Data({ s }: ShellProps) {
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const legacyRef = useRef<HTMLInputElement>(null);
  const [legacy, setLegacy] = useState<AnyModule | undefined>();

  const backup = async () => {
    setBusy(true);
    try {
      const ok = await shareJson('dlybst-backup', await exportAll(appDb));
      if (ok) {
        await updateApp({ lastBackupAt: Date.now() });
        toast('Backup saved');
      }
    } catch (e) {
      toast(`Backup failed: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  const restore = async (f: File) => {
    try {
      const file = parseAll(await f.text());
      if (!confirm(`Replace everything on this phone with the backup from ${file.exportedAt.slice(0, 10)}?`)) return;
      await importAll(appDb, file);
      await ensureApp();
      toast('Backup restored');
    } catch (e) {
      toast((e as Error).message);
    }
  };

  const importLegacy = async (m: AnyModule, f: File) => {
    try {
      const text = await f.text();
      const summary = m.importLegacy!.check(text);
      if (!confirm(`Replace all ${m.name} data with this backup (${summary})?`)) return;
      const n = await m.importLegacy!.run(text);
      if (!s.enabled.includes(m.id)) await updateApp({ enabled: MODULES.map((x) => x.id).filter((x) => x === m.id || s.enabled.includes(x)) });
      toast(`Imported ${n} rows into ${m.name}`);
    } catch (e) {
      toast((e as Error).message);
    }
  };

  const erase = async () => {
    if (!confirm('Erase all data on this phone? This cannot be undone.')) return;
    if (!confirm('Really erase everything? Make a backup first if you might want it back.')) return;
    await appDb.transaction('rw', appDb.tables, async () => {
      for (const t of appDb.tables) await t.clear();
    });
    await ensureApp();
    location.hash = '#/';
    location.reload();
  };

  return (
    <div className="screen">
      <Header title="Data" backTo="settings" backLabel="Settings" />
      <div className="eyebrow s-cap">Backup</div>
      <Card flush>
        <button type="button" className="list-row s-btn" disabled={busy} onClick={backup}>
          <span className="grow">Export backup</span>
          <span className="muted small">{s.lastBackupAt ? new Date(s.lastBackupAt).toLocaleDateString('en-GB') : 'Never'}</span>
        </button>
        <button type="button" className="list-row s-btn" onClick={() => fileRef.current?.click()}>
          <span className="grow">Restore from backup</span>
        </button>
      </Card>
      <div className="s-foot">One JSON file with every module. Save it to Files or iCloud Drive.</div>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void restore(f);
        }}
      />

      <div className="eyebrow s-cap">Move in from the old apps</div>
      <Card flush>
        {MODULES.filter((m) => m.importLegacy).map((m) => (
          <button
            key={m.id}
            type="button"
            className="list-row s-btn"
            onClick={() => {
              setLegacy(m);
              legacyRef.current?.click();
            }}
          >
            <span className="grow">{m.importLegacy!.label}</span>
            <span className="muted small">→ {m.name}</span>
          </button>
        ))}
      </Card>
      <div className="s-foot">Export a backup in bdgt or wrk (Settings → Data), then pick the file here. Importing again replaces that module's data.</div>
      <input
        ref={legacyRef}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f && legacy) void importLegacy(legacy, f);
        }}
      />

      <div className="eyebrow s-cap">Try it out</div>
      <Card flush>
        <button
          type="button"
          className="list-row s-btn"
          onClick={async () => {
            if (!confirm('Add sample data to every module that is on? Your own entries stay, but they mix with the samples.')) return;
            await loadDemo(s.enabled);
            toast('Demo data loaded');
          }}
        >
          <span className="grow">Load demo data</span>
        </button>
      </Card>

      <div className="eyebrow s-cap">Danger zone</div>
      <Card flush>
        <button type="button" className="list-row s-btn danger-text" onClick={erase}>
          <span className="grow">Erase all data</span>
        </button>
      </Card>
      <a className="btn ghost block small" href={href('')}>Back to Today</a>
    </div>
  );
}
