import { test, expect, type Browser } from "@playwright/test";
test("the example workspace includes the term, evidence, exports, PLC and an optional tour", async ({
  page,
}) => {
  await page.goto("/");
  for (const name of [
    "Teacher Login",
    "Create Teacher Account",
    "Try Interactive Demo",
  ])
    await expect(page.getByRole("link", { name, exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Continue with Google" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Try Interactive Demo" }).click();
  await expect(
    page.getByRole("heading", { name: "Seventh-grade mathematics" }),
  ).toBeVisible();
  await expect(page.getByText("24 rostered")).toHaveCount(3);
  await expect(page.getByText("17", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Start guided tour" }).click();
  await expect(page.getByText("Guided tour · 1 of 10")).toBeVisible();
  await page.getByRole("button", { name: "Next step" }).click();
  await expect(
    page.getByRole("button", { name: "Integers and Rational Numbers" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Next step" }).click();
  await expect(page.getByLabel("CFU title")).toBeVisible();
  await page.getByRole("button", { name: "Exit tour" }).click();
  await page.getByRole("button", { name: "Student Analytics" }).click();
  await expect(page.getByText(/matched question pairs/)).toBeVisible();
  await expect(page.getByText("2026-08", { exact: true })).toBeVisible();
  await expect(page.getByText("2026-12", { exact: true })).toBeVisible();
  await page.getByLabel("Other class period").selectOption("period-1");
  await expect(page.getByText(/correct · .* responses/).first()).toBeVisible();
  await page.getByRole("button", { name: "Parent Reports" }).click();
  const reportUrl = await page
    .getByRole("link", { name: "Open report" })
    .first()
    .getAttribute("href");
  await page.goto(reportUrl!);
  await expect(page.getByRole("heading", { name: "Alex A." })).toBeVisible();
  await expect(page.getByText("Blair H.")).toHaveCount(0);
  const getCsv = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download evidence CSV" }).click();
  expect((await getCsv).suggestedFilename()).toMatch(/csv$/);
  await page.goto("/demo#My%20PLCs");
  await expect(
    page.getByRole("heading", { name: "Common CFU results" }),
  ).toBeVisible();
  await expect(page.getByText(/3 teachers · 3 classes/)).toHaveCount(5);
  await expect(page.getByText(/PLC meeting ·/)).toBeVisible();
});
test("independent faculty presenters and devices can run first and returning QR lobbies", async ({
  page: host,
  browser,
}) => {
  const make = async (b: Browser) =>
    b.newPage({ baseURL: "http://127.0.0.1:3198" });
  const other = await make(browser),
    student = await make(browser),
    second = await make(browser);
  await host.goto("/demo/faculty");
  await host
    .getByRole("button", { name: "Open a demonstration lobby" })
    .click();
  const join = await host
    .getByRole("link", { name: "Open student join page" })
    .getAttribute("href");
  expect(join).toMatch(/\/demo\/join\?code=\d{6}$/);
  await other.goto("/demo/faculty");
  await other
    .getByRole("button", { name: "Open a demonstration lobby" })
    .click();
  const otherJoin = await other
    .getByRole("link", { name: "Open student join page" })
    .getAttribute("href");
  expect(otherJoin).not.toEqual(join);
  await student.goto(join!);
  await student.getByRole("button", { name: /Alex A/ }).click();
  await expect(
    student.getByText(/Waiting for presenter approval/),
  ).toBeVisible();
  await host.getByRole("button", { name: "Approve pending students" }).click();
  await expect(student.getByText("Alex A. · Joined")).toBeVisible();
  await second.goto(join!);
  await second.getByRole("button", { name: /Alex A/ }).click();
  await expect(second.getByText(/name is already in use/)).toBeVisible();
  await expect(host.getByText(/Duplicate login attempt/)).toBeVisible();
  await expect(other.getByText("Alex A.")).toHaveCount(0);
  await host.getByRole("button", { name: "Launch first question" }).click();
  await student.getByRole("button", { name: "3x + 12", exact: true }).click();
  await student.getByRole("button", { name: "Submit answer" }).click();
  await expect(student.getByText("Answer submitted")).toBeVisible();
  await expect(student.getByRole("timer")).toBeVisible();
  await expect(host.getByRole("timer")).toBeVisible();
  await student.reload();
  await expect(student.getByText("Answer submitted")).toBeVisible();
  await host.getByRole("button", { name: "Close question" }).click();
  await expect(host.getByText("Move On", { exact: true })).toBeVisible();
  await expect(student.getByText("Correct", { exact: true })).toHaveCount(0);
  await host.getByRole("button", { name: "Release results" }).click();
  await expect(student.getByText("Correct", { exact: true })).toBeVisible();
  await host.getByRole("button", { name: "Finish demonstration" }).click();
  await expect(host.getByText("1/1 correct · 1/1 participation")).toBeVisible();
  await host
    .getByRole("button", { name: "Open returning-student lobby" })
    .click();
  const later = await host
    .getByRole("link", { name: "Open student join page" })
    .getAttribute("href");
  expect(later).not.toEqual(join);
  await student.goto(later!);
  await student.getByRole("button", { name: "Alex A. Returning" }).click();
  await expect(student.getByText("Alex A. · Joined")).toBeVisible();
  host.once("dialog", (d) => d.accept());
  await host
    .getByRole("button", { name: "Reset this demonstration room" })
    .click();
  await expect(host).toHaveURL(/\/demo$/);
  await expect(student.getByText(/demonstration has expired/)).toBeVisible();
  await other.close();
  await student.close();
  await second.close();
});
test("the countdown stays readable on a phone and projector through pause, extension and expiry", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.clock.install({ time: new Date("2026-12-03T15:00:00Z") });
  await page.clock.pauseAt(new Date("2026-12-03T15:00:01Z"));
  await page.goto("/demo/simulated?view=student");
  const timer = page.getByRole("timer");
  const digitSize = () =>
    timer.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  await expect(timer).toHaveText("0:30");
  await expect(timer).toHaveAttribute("aria-live", "off");
  expect(await digitSize()).toBeGreaterThanOrEqual(32);
  await page
    .getByRole("button", { name: "Submit sample answer" })
    .scrollIntoViewIfNeeded();
  await expect(timer).toBeInViewport({ ratio: 1 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);

  await page.getByRole("button", { name: "Teacher view" }).click();
  await page.getByRole("button", { name: "Pause timer" }).click();
  await expect(page.getByRole("status")).toHaveText("Paused");
  await page.clock.fastForward(15000);
  await expect(timer).toHaveText("0:30");
  const extend = page.getByRole("button", { name: "Add 15 seconds" });
  await extend.click();
  await extend.click();
  await expect(timer).toHaveText("1:00");
  await page.getByRole("button", { name: "Resume timer" }).click();

  await page.setViewportSize({ width: 1366, height: 768 });
  await page.getByRole("button", { name: "Projector view" }).click();
  expect(await digitSize()).toBeGreaterThanOrEqual(64);
  await page.clock.fastForward(50000);
  await expect(timer).toHaveText("0:10");
  await expect(page.getByRole("status")).toHaveText("Ending soon");
  await page.getByRole("button", { name: "Use dark mode" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.clock.fastForward(9000);
  await expect(timer).toHaveAccessibleName("1 second remaining");
  await page.clock.fastForward(1000);
  await expect(page.getByRole("status")).toHaveText("Question closed");
  await expect(timer).toHaveCount(0);
});
test("the five simulation scenarios use the same response and participation rules", async ({
  page,
}) => {
  for (const [scenario, decision] of [
    ["High understanding", "Move On"],
    ["Moderate understanding", "Quick Check"],
    ["Low understanding", "Reteach"],
    ["Low participation", "Move On"],
    ["Improvement following reteaching", "Reteach"],
  ]) {
    await page.goto("/demo/simulated");
    await page.getByLabel("Classroom scenario").selectOption(scenario);
    await page.getByRole("button", { name: "Approve all 22" }).click();
    await page.getByRole("button", { name: "Launch first question" }).click();
    const count = scenario === "Low participation" ? 8 : 22;
    await expect(
      page.getByText(count + " of 22 responses · Timed classroom simulation", {
        exact: true,
      }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Close question" }).click();
    await expect(page.getByText(decision, { exact: true })).toBeVisible();
    if (scenario === "Low participation")
      await expect(
        page.getByText(/Low participation. Check who answered/),
      ).toBeVisible();
    if (scenario === "Improvement following reteaching") {
      await page.getByRole("button", { name: "Next question" }).click();
      await expect(
        page.getByText("22 of 22 responses · Timed classroom simulation", {
          exact: true,
        }),
      ).toBeVisible();
      await page.getByRole("button", { name: "Close question" }).click();
      await expect(page.getByText("Move On", { exact: true })).toBeVisible();
    }
  }
});
