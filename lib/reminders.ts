"use client";

import { useData } from "./store";
import { useUI } from "./ui-store";
import { useAssistant } from "./assistant";
import { withBase } from "./utils";
import { toggleComplete } from "./actions";
import { defaultReminderOf, dueReminders, notificationText } from "./reminder-schedule";

const FIRED_KEY = "tidy-reminders-fired";
export const SNOOZE_MINUTES = 10;

function loadFired(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(FIRED_KEY) || "[]"));
  } catch {
    return new Set();
  }
}
function saveFired(s: Set<string>) {
  try {
    localStorage.setItem(FIRED_KEY, JSON.stringify([...s].slice(-500)));
  } catch {
    /* ignore */
  }
}

export function notificationsSupported() {
  return typeof window !== "undefined" && "Notification" in window;
}

export async function requestNotificationPermission(): Promise<NotificationPermission | "unsupported"> {
  if (!notificationsSupported()) return "unsupported";
  return Notification.requestPermission();
}

/**
 * Shows a system notification. Through the service worker (the installed app and production builds) it gets
 * Done and Snooze buttons where the platform supports them; otherwise it falls back to a plain notification.
 */
async function show(title: string, body: string, tag: string, taskId: string | null): Promise<boolean> {
  if (!notificationsSupported() || Notification.permission !== "granted") return false;
  const icon = withBase("/icons/icon-192.png");
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) {
      const options = {
        body,
        tag,
        icon,
        badge: icon,
        data: { taskId },
        actions: taskId
          ? [
              { action: "done", title: "Done" },
              { action: "snooze", title: `Snooze ${SNOOZE_MINUTES} min` },
            ]
          : [],
      };
      await reg.showNotification(title, options as NotificationOptions);
      return true;
    }
    new Notification(title, { body, tag, icon });
    return true;
  } catch {
    return false;
  }
}

/** Sends a sample notification so you can check that this device shows them. */
export async function sendTestNotification() {
  const ok = await show("Domaxing", "Notifications work on this device.", "domaxing-test", null);
  if (!ok) useUI.getState().toast({ message: "Couldn't show a notification here. Check that notifications are allowed.", tone: "error" });
}

/** Reminds you again in a few minutes. */
export function snoozeReminder(taskId: string, minutes = SNOOZE_MINUTES) {
  const task = useData.getState().tasks[taskId];
  if (!task || task.completed) return;
  useData.getState().updateTask(taskId, { reminderAt: new Date(Date.now() + minutes * 60_000).toISOString() });
  useUI.getState().toast({ message: `Snoozed for ${minutes} minutes` });
}

/** What the Done and Snooze buttons on a notification do once the app gets the message. */
export function handleReminderAction(action: string, taskId: string) {
  if (action === "done") {
    if (!useData.getState().tasks[taskId]?.completed) toggleComplete(taskId);
  } else if (action === "snooze") snoozeReminder(taskId);
}

/**
 * Checks reminders while the app is open: the reminder set on a task, or the default one before a timed task
 * (Settings → Preferences → Remind me). Web push for closed apps needs a server; see README.
 */
export function startReminderLoop() {
  const fired = loadFired();
  const tick = () => {
    const { tasks, settings } = useData.getState();
    const due = dueReminders(Object.values(tasks), Date.now(), fired, defaultReminderOf(settings));
    if (!due.length) return;
    for (const d of due) fired.add(d.key);
    saveFired(fired);

    const list = due.map((d) => d.task);
    const { title, body } = notificationText(list);
    // With server push on, the system notification comes from the server; avoid duplicates.
    if (!useAssistant.getState().pushEnabled) {
      const single = list.length === 1 ? list[0].id : null;
      void show(title, body, single ?? "domaxing-reminders", single);
    }
    const ui = useUI.getState();
    if (list.length === 1)
      ui.toast({ message: `⏰ ${list[0].title}`, actionLabel: "Open", onAction: () => useUI.getState().openDetail(list[0].id) });
    else ui.toast({ message: `⏰ ${title}: ${body}`, actionLabel: "Today", onAction: () => useUI.getState().navigate({ type: "today" }) });
  };
  tick();
  const id = setInterval(tick, 15_000);
  return () => clearInterval(id);
}
