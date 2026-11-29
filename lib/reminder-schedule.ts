/** Pure reminder rules: when a task reminds you, which reminders are due now, and what the notification says. */
import type { Settings, Task } from "./types";
import { formatTime } from "./dates";

/** Minutes before a task's due time to remind you; null turns automatic reminders off. */
export type DefaultReminder = number | null;
export const DEFAULT_REMINDER: DefaultReminder = 0;
export const REMINDER_CHOICES: { value: DefaultReminder; label: string }[] = [
  { value: null, label: "Off" },
  { value: 0, label: "At the due time" },
  { value: 5, label: "5 minutes before" },
  { value: 15, label: "15 minutes before" },
  { value: 30, label: "30 minutes before" },
  { value: 60, label: "1 hour before" },
];

/** Settings saved before this option existed have no value: they get the default. */
export const defaultReminderOf = (s: Partial<Settings>): DefaultReminder =>
  s.defaultReminder === undefined ? DEFAULT_REMINDER : s.defaultReminder;

/** How long after its time a missed reminder still fires when the app opens. */
const CATCH_UP_OWN = 6 * 3600_000;
const CATCH_UP_AUTO = 3600_000;

/**
 * When a task reminds you: the reminder set on it, or else `defaultMinutes` before its due date and time.
 * `auto` marks the second kind. Completed, deleted and untimed tasks without a reminder give null.
 */
export function reminderFor(t: Task, defaultMinutes: DefaultReminder): { at: number; auto: boolean } | null {
  if (t.completed || t.deleted) return null;
  if (t.reminderAt) {
    const at = Date.parse(t.reminderAt);
    return Number.isNaN(at) ? null : { at, auto: false };
  }
  if (defaultMinutes === null || !t.dueDate || !t.dueTime) return null;
  const due = new Date(`${t.dueDate}T${t.dueTime}`).getTime(); // local time, like everywhere else in the app
  return Number.isNaN(due) ? null : { at: due - defaultMinutes * 60_000, auto: true };
}

export interface DueReminder {
  task: Task;
  /** Unique per task and reminder time, so editing the time lets it fire again. */
  key: string;
}

/** Reminders whose time has come and that have not fired yet. */
export function dueReminders(tasks: Task[], now: number, fired: Set<string>, defaultMinutes: DefaultReminder): DueReminder[] {
  const out: DueReminder[] = [];
  for (const task of tasks) {
    const r = reminderFor(task, defaultMinutes);
    if (!r || r.at > now || now - r.at >= (r.auto ? CATCH_UP_AUTO : CATCH_UP_OWN)) continue;
    const key = `${task.id}:${new Date(r.at).toISOString()}`;
    if (!fired.has(key)) out.push({ task, key });
  }
  return out;
}

/** Title and body of the notification for one or more reminders that fire together. */
export function notificationText(due: Task[]): { title: string; body: string } {
  if (due.length === 1) {
    const t = due[0];
    return { title: t.title, body: t.dueTime ? `Due at ${formatTime(t.dueTime)}` : "Reminder" };
  }
  const names = due.slice(0, 3).map((t) => t.title);
  const more = due.length - names.length;
  return { title: `${due.length} reminders`, body: names.join(" · ") + (more > 0 ? ` and ${more} more` : "") };
}
