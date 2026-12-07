import { Card, Chips, Header } from '../../../ui/kit';
import type { PeopleModel } from '../domain/derive';
import { repo } from '../store';

const LEAD = [3, 7, 14, 30].map((d) => ({ value: String(d), label: d === 7 ? '1 week' : d === 14 ? '2 weeks' : d === 30 ? '1 month' : `${d} days` }));

export function Settings({ m }: { m: PeopleModel }) {
  return (
    <div className="screen">
      <Header backTo="" backLabel="People" eyebrow="People" title="Settings" />
      <section className="s-group">
        <div className="eyebrow s-cap">Birthday reminders</div>
        <Card>
          <Chips label="Remind ahead" options={LEAD} value={String(m.settings.birthdayLeadDays)} onChange={(v) => void repo.updateSettings({ birthdayLeadDays: Number(v) })} />
        </Card>
        <div className="s-foot">Birthdays show on Today and in People this far ahead.</div>
      </section>
    </div>
  );
}
