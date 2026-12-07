import { daysBetween } from '../../../core/dates';
import type { ISODate } from './types';

/** Calm, short daily prompts. No emoji. 40 of them: the stride below visits each once every 40 days. */
export const PROMPTS = [
  'What went well today?',
  'One thing you’d do differently?',
  'Who made today better?',
  'What are you grateful for today?',
  'What surprised you today?',
  'What did you learn today?',
  'What gave you energy today?',
  'What drained you today?',
  'One small win from today?',
  'What made you laugh today?',
  'What are you looking forward to?',
  'Where did the time go today?',
  'What would make tomorrow good?',
  'What did you let go of today?',
  'What was the best part of today?',
  'What was hard today, and how did you handle it?',
  'Who did you help today?',
  'What did you notice outside today?',
  'What did your body need today?',
  'What did you finish today?',
  'What is on your mind tonight?',
  'What felt easy today?',
  'One thing you’re proud of today?',
  'What would you tell this morning’s you?',
  'What did you put off today?',
  'Which moment would you keep?',
  'What made today different?',
  'What are you still thinking about?',
  'Who would you like to see more of?',
  'What did you do just for you today?',
  'What did you say yes to today?',
  'What did you say no to today?',
  'How did you rest today?',
  'What was today’s best conversation?',
  'What did you eat that felt good?',
  'What is one thing to remember from today?',
  'What did you make or fix today?',
  'Where did you feel calm today?',
  'What can wait until tomorrow?',
  'Sum up today in one line.',
] as const;

const EPOCH = '2000-01-03';
/** Coprime with 40, so consecutive days walk the whole list without repeats and neighbours aren't adjacent in it. */
const STRIDE = 17;

/** Today's prompt: deterministic by date, the same all day, no repeat within 40 days. */
export function dailyPrompt(date: ISODate): string {
  const n = PROMPTS.length;
  const i = (((daysBetween(EPOCH, date) * STRIDE) % n) + n) % n;
  return PROMPTS[i]!;
}
