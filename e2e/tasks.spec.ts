import { addTask, expect, isPhone, open, taskRow, test, unique } from "./helpers";

test("opens on Today with the example tasks", async ({ page }) => {
  await open(page, "today");
  await expect(page.getByRole("heading", { name: "Today", exact: true })).toBeVisible();
  await expect(page.locator("main [data-task-id]").first()).toBeVisible();
});

test("adds a task and reads the date and time from the text", async ({ page }) => {
  await open(page, "today");
  const title = unique("Call the dentist");
  await addTask(page, `${title} tomorrow 3pm`);
  await expect(page.getByText("Added to Tomorrow, 3 PM")).toBeVisible();

  await open(page, "upcoming");
  const row = taskRow(page, title);
  await expect(row).toBeVisible();
  await expect(row).toContainText("3 PM");
});

test("keeps tasks after a reload", async ({ page }) => {
  await open(page, "inbox");
  const title = unique("Buy milk");
  await addTask(page, title);
  await expect(taskRow(page, title)).toBeVisible();

  await page.reload();
  await expect(taskRow(page, title)).toBeVisible();
});

test("completes a task and finds it in Completed", async ({ page }) => {
  await open(page, "inbox");
  const title = unique("Water the plants");
  await addTask(page, title);
  await page.getByRole("checkbox", { name: `Complete “${title}”` }).click();
  await expect(page.locator("main").getByRole("checkbox", { name: `Complete “${title}”` })).toBeHidden();

  await open(page, "completed");
  await expect(page.getByRole("checkbox", { name: `Mark “${title}” as not done` })).toBeVisible();
});

test("opens a task, renames it and adds a subtask", async ({ page }) => {
  await open(page, "inbox");
  const title = unique("Plan the trip");
  await addTask(page, title);
  await taskRow(page, title).click();

  const details = page.getByRole("complementary", { name: "Task details" });
  await expect(details).toBeVisible();
  const renamed = `${title} to Rome`;
  await details.getByRole("textbox", { name: "Task title" }).fill(renamed);
  await details.getByRole("textbox", { name: "Add subtask" }).fill("Book flights");
  await details.getByRole("textbox", { name: "Add subtask" }).press("Enter");
  await expect(details.getByRole("textbox", { name: "Subtask", exact: true })).toHaveValue("Book flights");

  await details.getByRole("button", { name: "Close details" }).click();
  const row = taskRow(page, renamed);
  await expect(row).toBeVisible();
  await expect(row).toContainText("0/1");
});

test("deletes a task and brings it back with Undo", async ({ page }) => {
  await open(page, "inbox");
  const title = unique("Old idea");
  await addTask(page, title);
  await taskRow(page, title).click();

  const details = page.getByRole("complementary", { name: "Task details" });
  await details.getByRole("button", { name: "More actions" }).click();
  await page.getByRole("menuitem", { name: "Delete task" }).click();
  await expect(taskRow(page, title)).toBeHidden();

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(taskRow(page, title)).toBeVisible();
});

test("finds a task with search", async ({ page }) => {
  test.skip(isPhone(page), "Search opens with Ctrl+K on a computer");
  await open(page, "today");
  const title = unique("Renew passport");
  await addTask(page, title);

  await page.keyboard.press("Control+k");
  await page.getByPlaceholder("Search tasks, lists, notes… or type a command").fill(title);
  await page.getByRole("option", { name: new RegExp(title) }).first().click();
  await expect(page.getByRole("complementary", { name: "Task details" }).getByRole("textbox", { name: "Task title" })).toHaveValue(title);
});
