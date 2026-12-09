import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright-core";

const database = new URL(process.env.PACKAGE_TEST_DATABASE_URL);
assert.equal(database.hostname, "127.0.0.1");
assert.equal(database.pathname, "/ezra_package_test");
assert.equal(database.username, "ezra_checkout");
const port = "54167";
const origin = "http://127.0.0.1:" + port;
const key = randomUUID();
const server = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", port],
  {
    env: {
      ...process.env,
      DATABASE_URL: database.href,
      DEMO_APP_ORIGIN: origin,
      DEMO_PRESENTER_KEY: "",
      DEMO_SESSION_SECRET: randomUUID(),
      EZRA_STUDENT_ADMINS: JSON.stringify({ tester: key }),
    },
    stdio: ["ignore", "pipe", "pipe"],
  },
);
server.stdout.resume();
server.stderr.resume();
let browser;
try {
  for (let i = 0; i < 100; i++) {
    if (server.exitCode !== null)
      throw Error("Local test server failed to start");
    try {
      await fetch(origin);
      break;
    } catch {
      await delay(200);
    }
  }
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  async function login(action, form) {
    await context.clearCookies();
    const response = await context.request.post(
      origin + "/api/packages/" + action,
      { headers: { origin }, form },
    );
    assert.equal(response.status(), 200);
  }
  await login("register-student", {
    "first-name": "Directory",
    "last-name": "Student",
    email: randomUUID() + "@example.test",
    password: key,
    "confirm-password": key,
    agreement: "on",
  });
  await page.goto(origin + "/admin/directory/roles");
  await page.waitForURL(origin + "/admin/login");
  await page.goto(origin + "/student/career-roles");
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page
      .getByRole("combobox", { name: /^Department/ })
      .selectOption({ label: "IT" });
    await page.getByRole("searchbox").fill("");
    await page.getByRole("button", { name: /Frontend Developer/ }).waitFor();
    assert.equal(
      await page.getByRole("button", { name: /Financial Analyst/ }).count(),
      0,
    );
    await page.getByRole("searchbox").fill("Frontend");
    const role = page.getByRole("button", { name: /Frontend Developer/ });
    await role.waitFor();
    assert(
      !(await page.getByRole("button", { name: /Backend Developer/ }).count()),
    );
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  await page.getByRole("button", { name: /Frontend Developer/ }).focus();
  await page.keyboard.press("Enter");
  await page.locator('button[aria-pressed="true"]').waitFor();
  await page.reload();
  await page
    .getByRole("button", { name: /Frontend Developer/, pressed: true })
    .waitFor();
  await page.goto(origin + "/student/profile?section=skills");
  await page.getByRole("button", { name: "React", exact: true }).waitFor();
  await page.getByRole("button", { name: "React", exact: true }).click();
  await page.getByRole("button", { name: "Save Changes" }).click();
  await page.getByText("Profile changes saved.").waitFor();
  await page.goto(origin + "/student/career-roles");
  await page.getByRole("combobox", { name: /^Department/ }).selectOption({ label: "IT" });
  await page.getByRole("button", { name: /Backend Developer/ }).click();
  await page.goto(origin + "/student/profile?section=skills");
  await page.getByRole("button", { name: "Node.js", exact: true }).waitFor();
  assert(await page.locator("input").evaluateAll(inputs=>inputs.some(input=>input.value==="React")));
  await page.goto(origin + "/student/career-roles");
  await page.getByRole("combobox", { name: /^Department/ }).selectOption({ label: "AI & Data" });
  await page.getByRole("button", { name: /Data Analyst/ }).click();
  await page.goto(origin + "/student/profile?section=skills");
  await page.getByRole("button", { name: "Power BI", exact: true }).waitFor();
  assert(await page.locator("input").evaluateAll(inputs=>inputs.some(input=>input.value==="React")));
  await page.goto(origin + "/student/learning-plan");
  await page.getByRole("heading", { name: "Learning Plan Locked" }).waitFor();
  await page.goto(origin + "/student/assessment");
  await page.getByRole("button", { name: "Start Assessment" }).click();
  while (await page.getByRole("radio").count()) {
    await page.getByRole("radio").first().check();
    await page.getByRole("button", { name: "Next", exact: true }).click();
  }
  await page.locator("#evidence-title").fill("Reporting project");
  await page
    .locator("#evidence-description")
    .fill("I prepared and tested a reporting dashboard.");
  await page.getByRole("button", { name: "Submit Assessment" }).click();
  await page.locator('[aria-label="Assessment Complete"]').waitFor();
  await page.goto(origin + "/student/learning-plan");
  await page
    .getByText(
      "Explore your required career-readiness courses and optional specialist courses.",
    )
    .waitFor();
  assert.equal(
    await page.getByRole("heading", { name: "Learning Plan Locked" }).count(),
    0,
  );
  for (const image of await page.locator("main img").all()) {
    await image.scrollIntoViewIfNeeded();
    assert(
      await image.evaluate(async (el) => {
        await el.decode();
        return el.naturalWidth > 0 && el.hasAttribute("alt");
      }),
    );
  }
  await context.clearCookies();
  await page.goto(origin + "/demo");
  await page.getByRole("button", { name: "Try the SME demo" }).click();
  await page.waitForURL(origin + "/sme/projects/new");

  await page
    .getByRole("combobox", { name: /^Department/ })
    .selectOption({ label: "Finance" });
  await page.getByRole("button", { name: /Financial Analyst/ }).click();
  await page
    .getByRole("button", { name: /Financial Analyst/, pressed: true })
    .waitFor();
  await page.setViewportSize({ width: 390, height: 844 });
  const request = page.getByRole("button", { name: "Request New Job Role" });
  await request.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await dialog.waitFor();
  await page.keyboard.press("Tab");
  assert(await dialog.evaluate((el) => el.contains(document.activeElement)));
  await page.keyboard.press("Escape");
  assert.equal(await dialog.count(), 0);
  const title = "UI role " + randomUUID();
  await request.click();
  await dialog.getByLabel("Role title").fill(title);
  await dialog
    .getByLabel("Reason for requesting this role")
    .fill("Project reporting");
  await dialog.getByRole("button", { name: "Submit request" }).click();
  await page.getByText("Request submitted for review.").waitFor();
  await page.goto(origin + "/admin/directory/roles");
  await page.waitForURL(origin + "/admin/login");
  await login("admin-login", { administrator: "tester", key });
  await page.goto(origin + "/admin/directory/skills");
  await page.getByRole("heading", { name: "Skills Management", level: 2 }).waitFor();
  await page.getByLabel("Career role").selectOption({ label: "Backend Developer" });
  await page.getByRole("checkbox", { name: "Node.js" }).waitFor();
  await page.goto(origin + "/admin/directory/requests");
  await page.getByRole("searchbox").fill(title);
  await page.getByRole("button", { name: "Approve", exact: true }).click();
  await dialog.getByLabel("Review notes").fill("Approved for reporting");
  await dialog.getByRole("button", { name: "Confirm changes" }).click();
  await page.getByRole("cell", { name: "approved", exact: true }).waitFor();
  await page.goto(origin + "/admin/directory/departments");
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.getByRole("table").waitFor();
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  const department = "Browser QA " + randomUUID();
  await page.getByRole("searchbox").fill(department);
  await page.getByText("No matching entries.").waitFor();
  await page.getByRole("button", { name: "Create department" }).click();
  await dialog.getByLabel("Department name").fill(department);
  await dialog.getByLabel("Description").fill("Browser verification");
  await dialog.getByRole("button", { name: "Confirm changes" }).click();
  await page.getByRole("row").filter({ hasText: department }).waitFor();
  await page.goto(origin + "/admin/directory/roles");
  const createRole = async () => {
    await page.getByRole("button", { name: "Create job role" }).click();
    await dialog.locator("select").selectOption({ label: department });
    await dialog.getByLabel("Role title").fill("Browser specialist");
    await dialog.getByRole("button", { name: "Confirm changes" }).click();
  };
  await createRole();
  await page
    .getByLabel("Department", { exact: true })
    .selectOption({ label: department });
  await page
    .getByRole("row")
    .filter({ hasText: "Browser specialist" })
    .waitFor();
  await createRole();
  await dialog.getByText("A matching entry already exists.").waitFor();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await dialog.getByLabel("Role title").fill("Browser specialist II");
  await dialog.getByLabel("Active", { exact: true }).uncheck();
  await dialog.getByRole("button", { name: "Confirm changes" }).click();
  await page.getByRole("cell", { name: "Inactive", exact: true }).waitFor();
  await page.goto(origin + "/admin/directory/departments");
  await page.getByRole("searchbox").fill(department);
  const deptRow = page.getByRole("row").filter({ hasText: department });
  await deptRow.getByRole("cell", { name: "1", exact: true }).waitFor();
  await deptRow.getByRole("button", { name: "Edit" }).click();
  await dialog.getByLabel("Active", { exact: true }).uncheck();
  await dialog.getByRole("button", { name: "Confirm changes" }).click();
  await deptRow.getByRole("cell", { name: "Inactive", exact: true }).waitFor();
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  await page.route("**/admin/directory/departments", async (route) => {
    if (route.request().method() === "POST") {
      await gate;
      await route.abort();
    } else await route.continue();
  });
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByText("Loading directory…").waitFor();
  release();
  await page.getByRole("button", { name: "Retry" }).waitFor();
  await page.unroute("**/admin/directory/departments");
  await page.getByRole("button", { name: "Retry" }).click();
  await page.getByRole("table").waitFor();
  assert.equal(await page.getByText(/Directory unavailable/).count(), 0);
  console.log(
    "PASS student filters, keyboard role selection and persistence, SME selection and request dialog, admin approval and responsive layouts",
  );
} finally {
  await browser?.close();
  if (server.exitCode === null) {
    const exited = once(server, "exit");
    server.kill();
    await exited;
  }
}
