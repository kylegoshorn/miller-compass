import { test, expect, type Page } from "@playwright/test";
import { PNG } from "pngjs";
import jsQR from "jsqr";

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/sign-in");
  await page.getByLabel("School email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}
test("a teacher runs a five-question classroom check and reuses its roster", async ({
  page: teacher,
  browser,
}) => {
  const admin = await browser.newPage();
  const student = await browser.newPage({
    viewport: { width: 390, height: 844 },
  });
  const projector = await browser.newPage();
  const base = "http://127.0.0.1:3198";
  await teacher.goto("/sign-in");
  await teacher.getByText("Register with an invitation").click();
  await teacher.getByLabel("First name").fill("Taylor");
  await teacher.getByLabel("Last name").fill("Practice");
  await teacher.getByLabel("School email").fill("teacher@school.test");
  await teacher.getByLabel(/New password/).fill("Fictional-Practice-2026");
  await teacher.getByLabel("Subject or department").fill("Math");
  await teacher.getByRole("button", { name: "Request account" }).click();
  await teacher.getByText("Open fictional practice email").click();
  await teacher
    .getByRole("button", { name: "Verify email", exact: true })
    .click();
  await expect(teacher.getByRole("status")).toContainText(
    "Your email is verified",
  );
  await admin.goto(base);
  await signIn(admin, "admin@school.test", "Compass-Practice-26!");
  await admin
    .getByRole("button", { name: "Administrator", exact: true })
    .click();
  await admin.getByRole("button", { name: "Approve", exact: true }).click();
  await expect(admin.getByRole("status")).toHaveText("Account updated.");
  await teacher.goto("/");
  await signIn(teacher, "teacher@school.test", "Fictional-Practice-2026");
  await teacher.getByRole("button", { name: "Set up my classes" }).click();
  await teacher.getByLabel("New school year").fill("2026–2027");
  await teacher.getByRole("button", { name: "Create school year" }).click();
  await teacher.getByLabel(/Class names/).fill("Period 2");
  await teacher.getByRole("button", { name: "Create classes" }).click();
  await expect(teacher.getByText("0 rostered")).toBeVisible();
  await teacher.getByRole("button", { name: "My Curriculum" }).click();
  await teacher.getByRole("button", { name: "Create a CFU" }).click();
  await teacher
    .getByRole("button", { name: "Use the five-question example" })
    .click();
  await teacher.getByLabel("Question timer (seconds)").fill("12");
  await teacher.getByRole("button", { name: "Publish CFU" }).click();
  await expect(teacher.getByText(/Published v1/)).toBeVisible();
  async function openRoom() {
    await teacher
      .getByRole("navigation", { name: "Teacher navigation" })
      .getByRole("button", { name: "Launch CFU" })
      .click();
    await teacher
      .getByLabel("Class period")
      .selectOption({ label: "Period 2 · 2026–2027" });
    await teacher
      .getByLabel("Published CFU")
      .selectOption({ label: "The distributive property · v1" });
    await teacher.getByRole("button", { name: "Open live lobby" }).click();
    await expect(
      teacher.getByRole("button", { name: "Launch first question" }),
    ).toBeVisible();
  }
  await openRoom();
  const pngData = await teacher
    .getByRole("img", { name: /QR code/ })
    .getAttribute("src");
  const png = PNG.sync.read(Buffer.from(pngData!.split(",")[1], "base64"));
  const decoded = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
  expect(decoded?.data).toMatch(/\/join\?code=\d{6}$/);
  await student.goto(decoded!.data);
  await student.getByText("New to this class? Register your name").click();
  await student.getByLabel("First name", { exact: true }).fill("Ari");
  await student.getByLabel("Last initial").fill("F");
  await student.getByRole("button", { name: "Request to join" }).click();
  await expect(student.getByText("Waiting for approval.")).toBeVisible();
  await teacher.getByRole("button", { name: "Approve all (1)" }).click();
  await expect(student.getByText("You’re in.")).toBeVisible();
  const screen = await teacher
    .getByRole("link", { name: "Open projector" })
    .getAttribute("href");
  await projector.goto(base + screen);
  await expect(
    projector.getByRole("heading", { name: "Join the session." }),
  ).toBeVisible();
  await expect(projector.getByText("Ari F.")).toHaveCount(0);
  await teacher.getByRole("button", { name: "Launch first question" }).click();
  await Promise.all(
    [student, projector, teacher].map((view) =>
      expect(view.getByRole("timer")).toBeVisible(),
    ),
  );
  await student.getByRole("button", { name: /3x \+ 12/ }).click();
  await student.getByRole("button", { name: "Submit answer" }).click();
  await expect(student.getByText("Answer submitted")).toBeVisible();
  await student.reload();
  await expect(student.getByText("Answer submitted")).toBeVisible();
  await expect(
    teacher.getByRole("button", { name: "Release class results" }),
  ).toBeVisible({ timeout: 20000 });
  await expect(
    student.getByRole("status").filter({ hasText: "Question closed" }),
  ).toBeVisible();
  await expect(projector.getByText("Correct", { exact: true })).toHaveCount(0);
  await teacher.getByRole("button", { name: "Release class results" }).click();
  await expect(projector.getByText("Correct", { exact: true })).toBeVisible();
  await expect(projector.getByText("Ari F.")).toHaveCount(0);
  for (let i = 1; i < 5; i++) {
    await teacher.getByRole("button", { name: "Next question" }).click();
    await teacher.getByRole("button", { name: "Close question" }).click();
  }
  teacher.once("dialog", (dialog) => dialog.accept());
  await teacher.getByRole("button", { name: "Finish session" }).click();
  await expect(
    teacher.getByRole("heading", { name: "Session review" }),
  ).toBeVisible();
  await teacher.getByText(/Attempt 1 ·/).click();
  await expect(teacher.getByRole("cell", { name: "Ari F." })).toBeVisible();
  await expect(
    student.getByRole("alert").filter({ hasText: "Session unavailable" }),
  ).toContainText(/Session unavailable/);
  await teacher.getByRole("link", { name: "Return to dashboard" }).click();
  await openRoom();
  const url = await teacher
    .getByRole("link", { name: "Open student join page" })
    .getAttribute("href");
  await student.goto(url!);
  await student.getByLabel("Search by first name").fill("Ar");
  await student.getByRole("button", { name: "Ari F." }).click();
  await expect(student.getByText("You’re in.")).toBeVisible();
  await admin.close();
  await student.close();
  await projector.close();
});
test("mobile public rehearsal supports all three views, withholding and releasing results", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/demo/simulated");
  await page.getByRole("button", { name: "Approve all 22" }).click();
  await page.getByRole("button", { name: "Launch first question" }).click();
  await page.getByRole("button", { name: "Student view" }).click();
  await page.getByRole("button", { name: /3x \+ 12/ }).click();
  await page.getByRole("button", { name: "Submit sample answer" }).click();
  await page.getByRole("button", { name: "Teacher view" }).click();
  await page.getByRole("button", { name: "Close question" }).click();
  await page.getByRole("button", { name: "Projector view" }).click();
  await expect(
    page.getByText("Waiting for the teacher to release results."),
  ).toBeVisible();
  await page.getByRole("button", { name: "Teacher view" }).click();
  await page.getByRole("button", { name: "Release class results" }).click();
  await page.getByRole("button", { name: "Projector view" }).click();
  await expect(page.getByText("Correct", { exact: true })).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("button", { name: "Teacher view" }).click();
  for (let i = 1; i < 5; i++) {
    await page.getByRole("button", { name: "Next question" }).click();
    await page.getByRole("button", { name: "Close question" }).click();
  }
  await page.getByRole("button", { name: "Finish session" }).click();
  await expect(
    page.getByRole("heading", { name: "Session review" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Open a second practice lobby" })
    .click();
  await expect(
    page.getByText("Returning class", { exact: true }),
  ).toBeVisible();
});
