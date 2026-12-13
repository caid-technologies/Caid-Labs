import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";
import { unzipSync, strFromU8 } from "fflate";
import * as fixture from "../tests/hardware-team/case.mjs";

// Only run through verify-change-http. It owns the disposable database, server,
// test accounts and local identity issuer. No live workspace or external IO.
export async function verifyReviewBrowser({
  origin,
  call,
  author,
  people,
  revision,
}) {
  assert.equal(new URL(origin).hostname, "127.0.0.1");
  const browser = await chromium.launch({ headless: true });
  const errors = [];
  async function page(cookie) {
    const context = await browser.newContext({
      baseURL: origin,
      serviceWorkers: "block",
    });
    const [name, value] = cookie.split("=");
    await context.addCookies([
      { name, value, url: origin, httpOnly: true, sameSite: "Strict" },
    ]);
    await context.route("**/*", (route) => {
      const url = new URL(route.request().url());
      return url.origin === origin || ["blob:", "data:"].includes(url.protocol)
        ? route.continue()
        : route.abort();
    });
    const p = await context.newPage();
    p.setDefaultTimeout(7000);
    p.on("pageerror", (error) => errors.push(error.message));
    return p;
  }
  const button = (p, name) => p.getByRole("button", { name, exact: true });
  const field = (p, name) => p.getByRole("textbox", { name, exact: true });
  const select = (p, name) => p.getByRole("combobox", { name, exact: true });
  async function press(p, name, status = 200) {
    const [response] = await Promise.all([
      p.waitForResponse(
        (r) =>
          r.url() === origin + "/api/changes" &&
          r.request().method() === "POST",
      ),
      button(p, name).click(),
    ]);
    assert.equal(response.status(), status, name);
    return (await response.json()).change;
  }
  try {
    const owner = await page(author);
    await owner.goto("/changes?id=" + revision.changeId);
    const inspect = async (row, firmware, errors) => {
      await button(owner, "Inspect CSV row " + row).click();
      const record = owner.getByRole("group", {
        name: "Original CSV row " + row,
      });
      await record.getByText(firmware, { exact: true }).waitFor();
      await record.getByText("1000", { exact: true }).waitFor();
      await record.getByText(errors, { exact: true }).waitFor();
      await button(owner, "Hide CSV row " + row).click();
    };
    // A different build can have the very same numeric result.
    await owner.route(
      "**/api/sources?**",
      async (route) => {
        const response = await route.fetch();
        await route.fulfill({
          response,
          body: (await response.text()).replace("2.1,", "9.9,"),
        });
      },
      { times: 1 },
    );
    await button(owner, "Inspect CSV row 2").click();
    await owner.getByText(/does not match the stored checksum/).waitFor();
    assert.equal(
      await owner.getByRole("group", { name: "Original CSV row 2" }).count(),
      0,
    );
    await inspect(2, "2.1", "0");
    await owner
      .locator("summary")
      .filter({ hasText: "Previous failure" })
      .click();
    await inspect(1, "2.0", "3");
    const [download] = await Promise.all([
      owner.waitForEvent("download"),
      button(owner, "Download review package").click(),
    ]);
    const archive = unzipSync(await readFile(await download.path()));
    assert.deepEqual(JSON.parse(strFromU8(archive["revision.json"])), revision);

    await button(owner, "New change").click();
    const title = field(owner, "Change title");
    await title.fill("Keep this unsaved note");
    const cancel = async () => {
      const dialog = await owner.waitForEvent("dialog");
      assert.equal(dialog.type(), "confirm");
      await dialog.dismiss();
    };
    await Promise.all([cancel(), owner.goBack({ waitUntil: "commit" })]);
    await owner.waitForURL(origin + "/changes");
    await Promise.all([
      cancel(),
      owner.getByRole("link", { name: "Graph", exact: true }).click(),
    ]);
    assert.equal(await title.inputValue(), "Keep this unsaved note");
    await button(owner, "Design").click();
    await button(owner, "+ Add requirement").click();
    assert.equal(
      await owner
        .getByRole("spinbutton", { name: "Target", exact: true })
        .inputValue(),
      "",
    );
    assert.equal(
      await select(owner, "Required verification").inputValue(),
      "unselected",
    );

    const quality = people.get("quality");
    const npi = people.get("npi");
    const content = {
      title: "Dimension the nominal enclosure",
      request:
        "Capture the board-only envelope. Physical fit remains unverified.",
      requirements: [fixture.requirements[1]],
      evidence: [fixture.evidence[1]],
      alternatives: [
        {
          id: "layout",
          title: "Dimension the layout",
          approach: "Add nominal span to drawing A.",
          tradeoffs: "Cable and tolerance checks remain open.",
          artifacts: [
            {
              id: "MECH-01",
              before: "Concept only",
              after: "56 mm nominal span",
            },
          ],
        },
        {
          id: "keep",
          title: "Keep concept",
          approach: "Continue without a dimensioned drawing.",
          tradeoffs: "No shared datum.",
          artifacts: [],
        },
      ],
      selectedAlternative: "layout",
      selectionReason: "Give the team a shared reference.",
      reviewerIds: [quality.id, npi.id],
      reviewScopes: {
        [quality.id]: "Verify the board-only limit.",
        [npi.id]: "Check drawing references.",
      },
    };
    const prepared = await call(
      { action: "create", product: revision.product, baseline: 1, content },
      author,
    );
    assert.equal(prepared.status, 201);
    const { id, version } = prepared.data.change;
    assert.equal(
      (await call({ action: "submit", id, version }, author)).status,
      200,
    );
    const one = await page(quality.session);
    const two = await page(npi.session);
    await Promise.all([one.goto("/changes"), two.goto("/changes?id=" + id)]);
    await one
      .getByText(content.reviewScopes[quality.id], { exact: true })
      .first()
      .waitFor();
    const note = (p) => p.getByRole("textbox", { name: /^Rationale/ });
    const checked = "Reviewed the drawing. The harness is outside this scope.";
    for (const p of [one, two]) {
      await select(p, "Decision").selectOption("approve");
      await note(p).fill(checked);
    }
    await press(one, "Record my review");
    await press(two, "Record my review", 409);
    await button(two, "Reload change").click();
    await two.getByText(/Your note was preserved/).waitFor();
    assert.equal(await note(two).inputValue(), checked);
    assert.equal(await select(two, "Decision").inputValue(), "");
    await select(two, "Decision").selectOption("approve");
    const voted = await press(two, "Record my review");
    assert.equal(voted.reviews.length, 2);
    const saved = await call(
      { action: "save", id, version: voted.version },
      author,
    );
    assert.equal(saved.data.change.revision, 2);
    await two.setViewportSize({ width: 375, height: 812 });
    await two.goto("/graph?product=AM-02&revision=1");
    await select(two, "Inspect an artifact").selectOption("FW-READ");
    await two.getByRole("heading", { name: "FW-READ", exact: true }).waitFor();
    assert.equal(await select(two, "Revision").inputValue(), "1");
    assert.equal(await button(two, "Propose a change").count(), 0);
    await button(two, "Restore graph overview").click();
    await select(two, "Revision").selectOption("2");
    await select(two, "Inspect an artifact").selectOption("MECH-01");
    await button(two, "Propose a change").click();
    await two
      .getByRole("textbox", { name: "What are you trying to achieve?" })
      .waitFor();
    assert.equal(new URL(two.url()).searchParams.get("artifactId"), "MECH-01");
    await two.goto("/graph?product=AM-02&revision=404");
    await two.getByRole("heading", { name: "Graph not found" }).waitFor();
    const viewer = await page(author);
    await viewer.context().clearCookies();
    await viewer.goto("/graph?product=AM-02&revision=1");
    await viewer.getByRole("link", { name: "Sign in", exact: true }).click();
    await button(viewer, "Sign in").click();
    const dialog = viewer.getByRole("dialog");
    await dialog.getByLabel("Email").fill("author@example.test");
    await dialog.getByLabel("Password").fill("author-test-password");
    await button(dialog, "Sign in").click();
    await viewer.waitForURL(origin + "/graph?product=AM-02&revision=1");
    assert.equal(await select(viewer, "Revision").inputValue(), "1");
    assert.ok(
      (
        await viewer
          .getByRole("link", { name: "View approved change" })
          .getAttribute("href")
      ).includes(revision.changeId),
    );
    const lab = await page(author);
    await lab.goto("/workspace");
    await button(lab, "New objective").click();
    const objective = field(lab, "What are you trying to achieve?");
    const savedObjective = "Retain this separate prototype request";
    await objective.fill(savedObjective);
    await button(lab, "Dashboard").click();
    const library = lab.getByRole("region", { name: "Team workflows" });
    const list = library.getByRole("group", { name: "Subcategory" });
    for (const sector of [
      "Construction",
      "Manufacturing",
      "Product design",
      "Robotics",
      "Aerospace",
      "Automotive",
    ]) {
      await button(library, sector).click();
      assert.equal(await list.getByRole("button").count(), 4);
    }
    const search = library.getByRole("searchbox");
    await search.fill("metrology");
    await list.getByRole("button", { name: /Jigs and fixtures/ }).click();
    await library.locator("summary").click();
    await library.getByText(/Metrology —/).waitFor();
    const own = button(library, "Use my own data");
    await own.focus();
    await lab.keyboard.press("Enter");
    const form = lab.getByRole("dialog");
    await form.waitFor();
    const target = form.getByLabel("Planned target");
    assert.equal(await target.inputValue(), "");
    assert.equal(await field(form, "Change objective").inputValue(), "");
    await field(form, "Product").fill("project");
    assert.ok(await button(form, "Review change").isDisabled());
    await field(form, "Change objective").fill("My original drawing");
    await lab.keyboard.press("Escape");
    await form.waitFor({ state: "hidden" });
    assert.ok(await own.evaluate((el) => el === document.activeElement));
    await button(library, "Open example").click();
    assert.equal(await target.inputValue(), "0.1");
    assert.equal(
      await field(form, "Affected artifact ID").inputValue(),
      "JIG-14",
    );
    await target.fill("0.08");
    const edited = "Relieve only the edge under the rib.";
    await field(form, "What changes?").fill(edited);
    await button(form, "Workspace").click();
    await lab.getByText("Saved locally", { exact: true }).waitFor();
    await lab.reload();
    await button(lab, "New objective").click();
    assert.equal(await objective.inputValue(), savedObjective);
    await button(lab, "Dashboard").click();
    await button(lab, "Jigs and fixtures review").click();
    assert.equal(
      await field(form, "Change objective").inputValue(),
      "My original drawing",
    );
    await button(form, "Workspace").click();
    assert.ok(await button(lab, "Open graph").isEnabled());
    await lab.getByRole("button", { name: /Example · Stop a housing/ }).click();
    assert.equal(await target.inputValue(), "0.08");
    assert.ok(await field(form, "Product").isDisabled());
    // Recover from an expired session without leaving the edited proposal.
    await lab.context().clearCookies();
    await button(form, "Review change").click();
    const [login] = await Promise.all([
      lab.waitForEvent("popup"),
      form.getByRole("link", { name: "Sign in to Changes (new tab)" }).click(),
    ]);
    await button(login, "Sign in").click();
    const access = login.getByRole("dialog");
    await access.getByLabel("Email").fill("author@example.test");
    await access.getByLabel("Password").fill("author-test-password");
    await button(access, "Sign in").click();
    await button(login, "New change").waitFor();
    await login.close();
    assert.equal(await field(form, "What changes?").inputValue(), edited);
    const [response] = await Promise.all([
      lab.waitForResponse(
        (r) =>
          r.url() === origin + "/api/changes/proposals" &&
          r.request().method() === "POST",
      ),
      button(form, "Review change").click(),
    ]);
    assert.equal(response.status(), 201);
    const { change } = await response.json();
    assert.match(change.product, /^EXAMPLE-/);
    assert.equal(change.content.requirements[0].target, 0.08);
    assert.equal(change.content.requirements[0].verification, "physical test");
    assert.equal(change.content.alternatives.length, 2);
    assert.equal(change.content.alternatives[0].artifacts[0].after, edited);
    assert.deepEqual(change.content.evidence, []);
    assert.deepEqual(change.content.reviewerIds, []);
    await lab.getByText(/Original artifact · JIG-14 · A/).waitFor();
    await button(lab, "Review").click();
    await lab.getByRole("checkbox", { name: /Quality engineer/ }).check();
    await select(lab, "Team handoff for Quality engineer").selectOption({
      index: 2,
    });
    const focus = field(lab, "Review focus for Quality engineer");
    assert.match(await focus.inputValue(), /^Metrology —/);
    const scope = (await focus.inputValue()) + " Include fixture ID.";
    await focus.fill(scope);
    const assigned = await press(lab, "Save draft");
    assert.equal(assigned.content.reviewScopes[quality.id], scope);
    assert.deepEqual(assigned.reviews, []);
    await lab.setViewportSize({ width: 375, height: 812 });
    await lab.goto("/workspace");
    await button(library, "Construction").click();
    await list.getByRole("button", { name: /Bathroom pods/ }).click();
    await library.locator("summary").click();
    assert.ok(
      await library.evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    );
    await button(library, "Open example").click();
    assert.equal(
      await field(form, "Affected artifact ID").inputValue(),
      "POD-09",
    );
    assert.ok(
      await form
        .locator(".brief-grid")
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    );
    console.log(
      "Workflow browser checks passed. Six industries, role search, separate project, retained objective, persisted proposal edits, shared example draft, reviewer scope and mobile handoff.",
    );
    assert.deepEqual(errors, []);
    console.log(
      "Chromium checks passed. Verified source checksums, failed and passing CSV rows, ZIP, Back and link cancellation, blank targets, reviewer assignment, concurrent feedback, sign-in recovery, historical read-only mode and mobile artifact handoff.",
    );
  } finally {
    await browser.close();
  }
}
