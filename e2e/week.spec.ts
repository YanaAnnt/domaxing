import { expect, open, taskRow, test, unique } from "./helpers";

test("adds a task at a time by clicking an empty slot in the week", async ({ page }) => {
  await open(page, "week");
  const slot = page.locator('[data-slot$=" 10:00"]').first();
  await slot.scrollIntoViewIfNeeded();
  const date = (await slot.getAttribute("data-slot"))!.split(" ")[0];
  // The top half of an hour is :00, the bottom half :30.
  await slot.click({ position: { x: 20, y: 8 } });

  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("button", { name: "Time 10 AM, remove" })).toBeVisible();
  const title = unique("Team call");
  await dialog.getByRole("textbox", { name: "Task title" }).fill(title);
  await dialog.getByRole("textbox", { name: "Task title" }).press("Enter");

  const block = page.locator(`[data-slot^="${date}"]`).locator("..").getByText(title);
  await expect(block.or(taskRow(page, title)).first()).toBeVisible();
});
