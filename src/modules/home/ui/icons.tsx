import { AlarmSmoke, Bed, Car, Droplets, House, IdCard, Lightbulb, type LucideIcon, Plane, Receipt, Refrigerator, ShieldCheck, Sparkles, Sprout, WashingMachine, Wrench } from 'lucide-react';
import type { IconKey, Item } from '../domain/types';

export const ICONS: Record<IconKey, { icon: LucideIcon; label: string }> = {
  home: { icon: House, label: 'Home' },
  filter: { icon: Droplets, label: 'Water' },
  fridge: { icon: Refrigerator, label: 'Fridge' },
  plant: { icon: Sprout, label: 'Plants' },
  bed: { icon: Bed, label: 'Bed' },
  car: { icon: Car, label: 'Car' },
  alarm: { icon: AlarmSmoke, label: 'Alarm' },
  shield: { icon: ShieldCheck, label: 'Insurance' },
  passport: { icon: Plane, label: 'Travel' },
  id: { icon: IdCard, label: 'ID' },
  receipt: { icon: Receipt, label: 'Receipt' },
  wrench: { icon: Wrench, label: 'Repair' },
  clean: { icon: Sparkles, label: 'Cleaning' },
  laundry: { icon: WashingMachine, label: 'Laundry' },
  bulb: { icon: Lightbulb, label: 'Bulb' },
};

/** The item's icon in a small rounded tile. */
export function ItemIcon({ item }: { item: Pick<Item, 'icon' | 'kind'> }) {
  const Icon = ICONS[item.icon ?? (item.kind === 'admin' ? 'receipt' : 'home')]?.icon ?? House;
  return (
    <span className="s-ic hm-ic" aria-hidden="true">
      <Icon />
    </span>
  );
}
