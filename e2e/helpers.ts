import { test as base, expect, type Page } from "@playwright/test";

/** Every test starts on a fresh device (empty storage, so the example tasks are there) without the opening phrase. */
export const test = base.extend({
  page: async ({ page }, use) => {
    await page.addInitScript(() => sessionStorage.setItem("domaxing-splash-seen", "1"));
    await use(page);
  },
});
export { expect };

export const isPhone = (page: Page) => (page.viewportSize()?.width ?? 1024) < 768;

/** Opens a view by its address, e.g. "today" or "inbox". */
export async function open(page: Page, view: string) {
  await page.goto(`/#/${view}`);
  await expect(page.locator("main").first()).toBeVisible();
}

/** Adds a task the way you would: the round + button on a phone, the N key on a computer. */
export async function addTask(page: Page, text: string) {
  if (isPhone(page)) await page.locator('button[aria-label="New task"]').click();
  else await page.keyboard.press("n");
  const input = page.getByRole("dialog").getByRole("textbox", { name: "Task title" });
  await input.fill(text);
  await input.press("Enter");
  await expect(page.getByRole("dialog")).toBeHidden();
}

/** A task row in the current view. */
export const taskRow = (page: Page, title: string) => page.locator("main").getByRole("button", { name: title, exact: true });

/** A title unique to this test, so tests never see each other's tasks. */
export const unique = (title: string) => `${title} ${Math.random().toString(36).slice(2, 7)}`;
