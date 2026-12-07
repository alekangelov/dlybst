import type { AddProps } from '../../core/module';
import { BaseContext } from '../../core/router';
import type { MoneyM } from './index';
import { base } from './router';
import { Add } from './screens/Add';
import './ui/money.css';

/** bdgt's keypad flow inside the shared Add sheet. */
export default function AddExpense({ m, onDone }: AddProps & { m: MoneyM }) {
  return (
    <BaseContext.Provider value={base}>
      <Add m={m.full} onDone={onDone} />
    </BaseContext.Provider>
  );
}
