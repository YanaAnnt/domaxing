import { describe, expect, it } from "vitest";
import { defaultReminderOf, dueReminders, notificationText, reminderFor } from "../lib/reminder-schedule.ts";
import type { Task } from "../lib/types.ts";

const task = (id: string, patch: Partial<Task> = {}): Task => ({
  id,
  title: id,
  notes: "",
  categoryId: null,
  listId: null,
  dueDate: null,
  dueTime: null,
  priority: 0,
  subtasks: [],
  recurrence: null,
  reminderAt: null,
  tags: [],
  completed: false,
  completedAt: null,
  order: 0,
  createdAt: "2026-11-01T00:00:00.000Z",
  updatedAt: "2026-11-01T00:00:00.000Z",
  ...patch,
});

// Local times, the way the app builds them from a task's date and time.
const local = (date: string, time: string) => new Date(`${date}T${time}`).getTime();
const MIN = 60_000;

describe("reminderFor", () => {
  it("uses the reminder set on the task first", () => {
    const at = "2026-11-28T08:00:00.000Z";
    expect(reminderFor(task("a", { reminderAt: at, dueDate: "2026-11-28", dueTime: "15:00" }), 15)).toEqual({ at: Date.parse(at), auto: false });
  });

  it("otherwise reminds you the chosen number of minutes before a timed task", () => {
    const t = task("a", { dueDate: "2026-11-28", dueTime: "15:00" });
    expect(reminderFor(t, 0)).toEqual({ at: local("2026-11-28", "15:00"), auto: true });
    expect(reminderFor(t, 15)).toEqual({ at: local("2026-11-28", "15:00") - 15 * MIN, auto: true });
  });

  it("gives no reminder when automatic reminders are off, the task has no time, or it is done", () => {
    expect(reminderFor(task("a", { dueDate: "2026-11-28", dueTime: "15:00" }), null)).toBeNull();
    expect(reminderFor(task("a", { dueDate: "2026-11-28" }), 0)).toBeNull();
    expect(reminderFor(task("a", { dueDate: "2026-11-28", dueTime: "15:00", completed: true }), 0)).toBeNull();
    expect(reminderFor(task("a", { reminderAt: "2026-11-28T08:00:00.000Z", deleted: true }), 0)).toBeNull();
  });
});

describe("dueReminders", () => {
  const at3pm = local("2026-11-28", "15:00");
  const timed = task("call", { dueDate: "2026-11-28", dueTime: "15:00" });

  it("fires once the time has come, and only once", () => {
    expect(dueReminders([timed], at3pm - MIN, new Set(), 0)).toEqual([]);
    const due = dueReminders([timed], at3pm + MIN, new Set(), 0);
    expect(due.map((d) => d.task.id)).toEqual(["call"]);
    expect(dueReminders([timed], at3pm + 2 * MIN, new Set([due[0].key]), 0)).toEqual([]);
  });

  it("fires again after the time changes", () => {
    const due = dueReminders([timed], at3pm + MIN, new Set(), 0);
    const moved = { ...timed, dueTime: "16:00" };
    expect(dueReminders([moved], at3pm + 61 * MIN, new Set([due[0].key]), 0)).toHaveLength(1);
  });

  it("skips an automatic reminder missed by more than an hour, but keeps your own for six", () => {
    expect(dueReminders([timed], at3pm + 2 * 3600_000, new Set(), 0)).toEqual([]);
    const own = task("own", { reminderAt: new Date(at3pm).toISOString() });
    expect(dueReminders([own], at3pm + 2 * 3600_000, new Set(), 0)).toHaveLength(1);
    expect(dueReminders([own], at3pm + 7 * 3600_000, new Set(), 0)).toEqual([]);
  });
});

describe("defaultReminderOf", () => {
  it("treats settings saved before the option existed as 'at the due time'", () => {
    expect(defaultReminderOf({})).toBe(0);
    expect(defaultReminderOf({ defaultReminder: null })).toBeNull();
    expect(defaultReminderOf({ defaultReminder: 30 })).toBe(30);
  });
});

describe("notificationText", () => {
  it("names the task and its time", () => {
    expect(notificationText([task("Call the dentist", { dueDate: "2026-11-28", dueTime: "15:00" })])).toEqual({
      title: "Call the dentist",
      body: "Due at 3 PM",
    });
    expect(notificationText([task("Water the plants")]).body).toBe("Reminder");
  });

  it("groups reminders that fire together", () => {
    const text = notificationText(["A", "B", "C", "D", "E"].map((id) => task(id)));
    expect(text).toEqual({ title: "5 reminders", body: "A · B · C and 2 more" });
  });
});
