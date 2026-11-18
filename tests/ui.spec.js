import { test, expect } from "@playwright/test";

// All Firebase traffic is replaced in the browser. These tests never read or
// write the real factory database and do not require production credentials.
async function workspace(
  page,
  { role = "admin", empty = false, failure = false, requestsFailure = false } = {},
) {
  await page.addInitScript(
    ({ role, empty, failure, requestsFailure }) => {
      const now = new Date();
      const date = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
      window.__user =
        role === "guest"
          ? null
          : {
              uid:
                role === "admin"
                  ? "iOp6gNmStvXnX7IHCbyBkml74AE2"
                  : "member-001",
              email: "review@example.test",
              displayName: "Nimal",
              emailVerified: true,
            };
      window.__failure = failure;
      window.__requestsFailure = requestsFailure;
      window.__data = empty
        ? { suppliers: [], teaCollections: [], collectionCorrections: [] }
        : {
            suppliers: [
              {
                id: "T001",
                name: "Kamal Perera",
                phone: "0771234567",
                address: "Nuwara Eliya",
              },
              {
                id: "T002",
                name: "Nimali Silva",
                phone: "",
                address: "Hatton",
              },
            ],
            teaCollections: [
              { id: "delivery-1", supplierId: "T001", date, weightKg: 100 },
              { id: "delivery-2", supplierId: "T002", date, weightKg: 50 },
            ],
            collectionCorrections: [
              {
                id: "delivery-1",
                supplierId: "T001",
                originalWeightKg: 100,
                correctedWeightKg: 110,
                reason: "Verified scale reading",
              },
            ],
          };
      window.__data = {
        users: [],
        monthlyRates: [
          {
            id: date.slice(0, 7),
            month: date.slice(0, 7),
            rateMinor: 25000,
            currency: "LKR",
          },
        ],
        ledgerEntries: [],
        paymentMonths: [],
        correctionRequests: [],
        ...window.__data,
      };
      if (role === "supplier" || role === "staff")
        window.__data.users = [
          {
            id: "member-001",
            role,
            supplierId: role === "supplier" ? "T001" : null,
          },
        ];
      if (role === "supplier") window.__data.collectionCorrections = [];
    },
    { role, empty, failure, requestsFailure },
  );
  await page.route("**/*googleapis.com/**", (route) => route.abort());
  await page.route("**/src/firebase.js", (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: "export const auth = { get currentUser() { return window.__user; } }; export const db = {};",
    }),
  );
  await page.route(/\/firebase_auth\.js(?:\?|$)/, (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `
    const listeners = [];
    export function onAuthStateChanged(auth, cb) { listeners.push(cb); queueMicrotask(()=>cb(window.__user)); return ()=>{}; }
    export async function signOut() { window.__user=null; listeners.forEach(cb=>cb(null)); }
    export async function signInWithEmailAndPassword(auth,email,password) { if(password==='incorrect') throw {code:'auth/invalid-credential'}; window.__user={uid:'iOp6gNmStvXnX7IHCbyBkml74AE2',email}; listeners.forEach(cb=>cb(window.__user)); }
    export async function sendPasswordResetEmail() {}
  `,
    }),
  );
  await page.route(/\/firebase_firestore\.js(?:\?|$)/, (route) =>
    route.fulfill({
      contentType: "application/javascript",
      body: `
    const listeners = [];
    export const collection = (db,name)=>({name});
    export const doc = (db,name,id)=>({name,id,isDoc:true});
    export const query = (ref,...filters)=>({...ref,filters});
    export const where = (field,op,value)=>({field,op,value});
    export const serverTimestamp = ()=>({seconds:Date.now()/1000});
    const docSnapshot = ref => {const item=(window.__data[ref.name]||[]).find(item=>item.id===ref.id);return {id:ref.id,exists:()=>!!item,data:()=>item};};
    const snapshot = ref => ref.isDoc ? docSnapshot(ref) : ({docs:(window.__data[ref.name]||[]).filter(item=>(ref.filters||[]).every(f=>item[f.field]===f.value)).map(item=>({id:item.id,data:()=>item}))});
    function notify() { listeners.forEach(({ref,cb})=>cb(snapshot(ref))); }
    function write(ref,data,merge=false) { const rows=window.__data[ref.name] ||= [];const existing=rows.find(item=>item.id===ref.id);if(existing)Object.assign(existing,merge?{...existing,...data}:data);else rows.push({...data,id:ref.id}); }
    export function onSnapshot(ref,cb,error) { if(window.__requestsFailure && ref.name==='correctionRequests'){queueMicrotask(()=>error({code:'permission-denied'}));return ()=>{};} if(window.__failure && ref.name!=='users'){queueMicrotask(()=>error({code:'unavailable'}));return ()=>{};} const listener={ref,cb}; listeners.push(listener);queueMicrotask(()=>cb(snapshot(ref)));return ()=>{const i=listeners.indexOf(listener);if(i>=0)listeners.splice(i,1);}; }
    export async function setDoc(ref,data) {write(ref,data);notify();}
    export async function updateDoc(ref,data) {write(ref,data,true);notify();}
    export async function addDoc(ref,data) {write({...ref,id:'new-delivery'},data);notify();}
    export async function runTransaction(db,callback) {const writes=[];const result=await callback({get:async ref=>docSnapshot(ref),set:(ref,data)=>writes.push(()=>write(ref,data)),update:(ref,data)=>writes.push(()=>write(ref,data,true))});writes.forEach(fn=>fn());notify();return result;}
  `,
    }),
  );
  await page.goto("/");
}

test("ledger explains unavailable corrections when request access fails", async ({ page }) => {
  await workspace(page, { requestsFailure: true });
  await page.getByRole("button", { name: "New collection", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("permission-denied");
  await expect(page.getByRole("button", { name: "Reload correction requests" })).toBeVisible();
  const row = page.getByRole("row").filter({ hasText: "Nimali Silva" });
  await expect(row).toContainText("Correction requests could not be loaded");
  await expect(row.getByRole("button", { name: "Request correction", exact: true })).toBeDisabled();
  await expect(row).toContainText("50.00");
});

test("sign-in feedback, password visibility and recovery", async ({ page }) => {
  await workspace(page, { role: "guest" });
  await expect(
    page.getByRole("heading", { name: "Welcome back." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Forgot password?" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Enter your account email",
  );
  await page.getByLabel("Email address").fill("review@example.test");
  await page.getByLabel("Password", { exact: true }).fill("incorrect");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute(
    "type",
    "text",
  );
  await page.getByRole("button", { name: "Sign in to workspace" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Check your email and password",
  );
  await page.getByRole("button", { name: "Forgot password?" }).click();
  await expect(page.getByRole("status")).toContainText("password reset link");
  await page.screenshot({
    path: "test-results/login-desktop.png",
    fullPage: true,
  });
});

test("dashboard totals use corrected weights and theme persists", async ({
  page,
}) => {
  await workspace(page);
  await expect(
    page.getByRole("heading", { name: "Factory overview" }),
  ).toBeVisible();
  await expect(page.locator(".metric").first()).toContainText("160.00");
  await expect(page.locator(".metric").last()).toContainText("2");
  await page.screenshot({
    path: "test-results/dashboard-desktop.png",
    fullPage: true,
  });
  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.screenshot({
    path: "test-results/dashboard-dark.png",
    fullPage: true,
  });
});

test("supplier search, registration and editing", async ({ page }) => {
  await workspace(page);
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Suppliers", exact: true })
    .click();
  await page.getByLabel("Search suppliers by ID or name").fill("not-found");
  await expect(page.getByText("No matching suppliers")).toBeVisible();
  await page.getByLabel("Search suppliers by ID or name").fill("");
  await page.getByRole("button", { name: "Add supplier", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Supplier ID").fill("T003");
  await dialog.getByLabel("Full name").fill("New Grower");
  await dialog
    .getByRole("button", { name: "Add supplier", exact: true })
    .click();
  await expect(dialog).not.toBeVisible();
  await expect(page.getByText("New Grower", { exact: true })).toBeVisible();
  await page
    .getByRole("row")
    .filter({ hasText: "T003" })
    .getByRole("button", { name: "Edit details" })
    .click();
  await dialog.getByLabel("Full name").fill("Updated Grower");
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Updated Grower", { exact: true })).toBeVisible();
});

test("collection entry and one-time correction preserve the original", async ({
  page,
}) => {
  await workspace(page);
  await page
    .getByRole("button", { name: "New collection", exact: true })
    .click();
  await page.getByLabel("Supplier", { exact: true }).selectOption("T001");
  await page.getByLabel("Net weight (kg)").fill("25.50");
  await page
    .getByRole("button", { name: "Save collection", exact: true })
    .click();
  await expect(page.locator("table").first()).toContainText("25.50");
  await page
    .getByRole("row")
    .filter({ hasText: "Nimali Silva" })
    .getByRole("button", { name: "Request correction", exact: true })
    .click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Corrected weight (kg)").fill("55");
  await dialog.getByLabel("Reason for correction").fill("Scale checked again");
  await dialog
    .getByRole("button", { name: "Submit correction request", exact: true })
    .click();
  await expect(dialog).not.toBeVisible();
  const row = page
    .locator("table")
    .first()
    .getByRole("row")
    .filter({ hasText: "Nimali Silva" });
  await expect(row).toContainText("50.00");
  await expect(row).toContainText("Pending review");
  await row.getByRole("button", { name: "Review correction", exact: true }).click();
  await page.getByRole("button", { name: "Approve", exact: true }).click();
  await page.getByLabel("Review note").fill("Verified scale record");
  await page
    .getByRole("button", { name: "Confirm approval", exact: true })
    .click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Collections", exact: true })
    .click();
  await expect(row).toContainText("55.00");
  await expect(
    row.getByRole("button", { name: "Request correction", exact: true }),
  ).toBeDisabled();
  await expect(page.locator("table").last()).toContainText(
    "Scale checked again",
  );
  const original = await page.evaluate(
    () =>
      window.__data.teaCollections.find((r) => r.id === "delivery-2").weightKg,
  );
  expect(original).toBe(50);
});

test("monthly and supplier reports show corrected totals and export downloads", async ({
  page,
}) => {
  await workspace(page);
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Monthly reports", exact: true })
    .click();
  await expect(page.locator(".metric").first()).toContainText("160.00");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export PDF", exact: true }).click();
  expect((await download).suggestedFilename()).toMatch(
    /TeaCollect_Monthly_.*\.pdf/,
  );
  const factoryExcel = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export Excel", exact: true }).click();
  expect((await factoryExcel).suggestedFilename()).toMatch(
    /TeaCollect_Monthly_.*\.xlsx/,
  );
  await page
    .getByRole("row")
    .filter({ hasText: "Kamal Perera" })
    .getByRole("button", { name: "View report" })
    .click();
  await expect(page.locator(".metric").nth(1)).toContainText("110.00");
  const excel = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export Excel", exact: true }).click();
  expect((await excel).suggestedFilename()).toMatch(/TeaCollect_T001_.*\.xlsx/);
  const supplierPdf = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export PDF", exact: true }).click();
  expect((await supplierPdf).suggestedFilename()).toMatch(
    /TeaCollect_T001_.*\.pdf/,
  );
  await page.screenshot({
    path: "test-results/supplier-report-desktop.png",
    fullPage: true,
  });
});

test("React Bits animations settle on the final totals", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await workspace(page);
  const metric = page.locator(".metric").first();
  await expect(metric.locator('strong span[aria-hidden="true"]')).toContainText(
    "160.00",
  );
  await expect(page.locator(".welcome-banner")).toBeVisible();
  expect(errors).toEqual([]);
});

test("mobile sign-in is readable without horizontal scrolling", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await workspace(page, { role: "guest" });
  await expect(
    page.getByRole("button", { name: "Sign in to workspace" }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.screenshot({
    path: "test-results/login-mobile.png",
    fullPage: true,
  });
});

test("member account does not subscribe to admin data", async ({ page }) => {
  await workspace(page, { role: "member", failure: true });
  await expect(
    page.getByRole("heading", { name: "Welcome, Nimal." }),
  ).toBeVisible();
  await expect(
    page.getByText("Workspace access", { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("navigation")).toHaveCount(0);
  await expect(page.getByRole("alert")).toHaveCount(0);
  await page.screenshot({
    path: "test-results/member-desktop.png",
    fullPage: true,
  });
});

test("empty records have clear states and collection entry is disabled without suppliers", async ({
  page,
}) => {
  await workspace(page, { empty: true });
  await expect(page.getByText("Ready for your first delivery")).toBeVisible();
  await page
    .getByRole("button", { name: "New collection", exact: true })
    .first()
    .click();
  await expect(
    page.getByRole("button", { name: "Save collection", exact: true }),
  ).toBeDisabled();
});

test("database failures show a recovery action", async ({ page }) => {
  await workspace(page, { failure: true });
  await expect(page.getByRole("alert")).toContainText(
    "We couldn’t load your workspace",
  );
  await expect(
    page.getByRole("button", { name: "Reload workspace" }),
  ).toBeVisible();
});

test("mobile navigation, dialogs and forms stay within the viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await workspace(page);
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Suppliers", exact: true })
    .click();
  await page.getByRole("button", { name: "Add supplier", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  const bounds = await page.getByRole("dialog").boundingBox();
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(390);
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Cancel", exact: true })
    .click();
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Overview", exact: true })
    .click();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.screenshot({
    path: "test-results/dashboard-mobile.png",
    fullPage: true,
  });
});

test("supplier sees only linked deliveries, downloads statements, and requests a correction without changing totals", async ({
  page,
}) => {
  await workspace(page, { role: "supplier" });
  await expect(
    page.getByRole("heading", { name: "Welcome, Kamal Perera." }),
  ).toBeVisible();
  await expect(page.locator(".finance-metrics")).toContainText("100.000 kg");
  await expect(page.getByText("Nimali Silva", { exact: true })).toHaveCount(0);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download statement PDF" }).click();
  expect((await download).suggestedFilename()).toMatch(
    /TeaCollect_Statement_T001_.*\.pdf/,
  );
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Deliveries", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Request correction", exact: true })
    .click();
  await page.getByLabel("Requested weight (kg)").fill("120");
  await page
    .getByLabel("Reason for correction")
    .fill("Please verify the scale reading");
  await page
    .getByRole("button", { name: "Submit request", exact: true })
    .click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await expect(page.locator("table")).toContainText("100.000");
  await expect(
    page.getByRole("button", { name: "Request correction", exact: true }),
  ).toBeDisabled();
  await page
    .getByRole("navigation")
    .getByRole("button", { name: /^Requests/ })
    .click();
  await expect(page.locator("table")).toContainText(
    "Please verify the scale reading",
  );
  await expect(
    page.getByRole("button", { name: "Approve", exact: true }),
  ).toHaveCount(0);
  await page.screenshot({
    path: "test-results/supplier-workspace.png",
    fullPage: true,
  });
});

test("admin records rates, advances, deductions, and payments with correct balances and a locked rate", async ({
  page,
}) => {
  await workspace(page);
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Rates & payments", exact: true })
    .click();
  await page.getByLabel("Rate per kg (LKR)").fill("300");
  await page
    .getByRole("button", { name: "Update monthly rate", exact: true })
    .click();
  await expect(
    page.getByText("LKR 300.00 / kg", { exact: true }),
  ).toBeVisible();
  for (const [type, amount, note] of [
    ["advance", "1000", "Advance receipt 001"],
    ["deduction", "500", "Transport cost 001"],
    ["payment", "2000", "Bank transfer 001"],
  ]) {
    await page
      .getByRole("button", { name: "Record ledger entry", exact: true })
      .click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Supplier", { exact: true }).selectOption("T001");
    await dialog.getByLabel("Entry type").selectOption(type);
    await dialog.getByLabel("Amount (LKR)").fill(amount);
    await dialog.getByLabel("Reference or reason").fill(note);
    await dialog
      .getByRole("button", { name: "Confirm entry", exact: true })
      .click();
    await expect(dialog).not.toBeVisible();
    await expect(page.locator("table").last()).toContainText(note);
  }
  await expect(
    page.getByText("Rate locked after the first payment:", { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Update monthly rate" }),
  ).toHaveCount(0);
  const row = page
    .locator("table")
    .first()
    .getByRole("row")
    .filter({ hasText: "Kamal Perera" });
  await expect(row).toContainText("LKR 29,500.00");
  await expect(row).toContainText("Part paid");
  expect(await page.evaluate(() => window.__data.ledgerEntries.length)).toBe(3);
  await page.screenshot({
    path: "test-results/payments-desktop.png",
    fullPage: true,
  });
});

test("staff can submit requests but has no approval or finance controls", async ({
  page,
}) => {
  await workspace(page, { role: "staff" });
  const nav = page.getByRole("navigation");
  await expect(
    nav.getByRole("button", { name: "Rates & payments", exact: true }),
  ).toHaveCount(0);
  await expect(
    nav.getByRole("button", { name: "Account access", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "New collection", exact: true })
    .click();
  await page
    .getByRole("row")
    .filter({ hasText: "Nimali Silva" })
    .getByRole("button", { name: "Request correction", exact: true })
    .click();
  await page.getByLabel("Corrected weight (kg)").fill("55");
  await page
    .getByLabel("Reason for correction")
    .fill("Scale check requested by staff");
  await page
    .getByRole("button", { name: "Submit correction request", exact: true })
    .click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await nav
    .getByRole("button", { name: "Correction requests", exact: true })
    .click();
  await expect(page.locator("table")).toContainText(
    "Scale check requested by staff",
  );
  await expect(
    page.getByRole("button", { name: "Approve", exact: true }),
  ).toHaveCount(0);
});

test("admin rejection keeps weights unchanged and saves the review explanation", async ({
  page,
}) => {
  await workspace(page);
  await page
    .getByRole("button", { name: "New collection", exact: true })
    .click();
  await page
    .getByRole("row")
    .filter({ hasText: "Nimali Silva" })
    .getByRole("button", { name: "Request correction", exact: true })
    .click();
  await page.getByLabel("Corrected weight (kg)").fill("55");
  await page.getByLabel("Reason for correction").fill("Please check weight");
  await page
    .getByRole("button", { name: "Submit correction request", exact: true })
    .click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Correction requests", exact: true })
    .click();
  await page.getByRole("button", { name: "Reject", exact: true }).click();
  await page.getByLabel("Review note").fill("Original scale record confirmed");
  await page
    .getByRole("button", { name: "Confirm rejection", exact: true })
    .click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await page.getByLabel("Request status").selectOption("rejected");
  await expect(page.locator("table")).toContainText(
    "Original scale record confirmed",
  );
  expect(
    await page.evaluate(() =>
      window.__data.collectionCorrections.some((c) => c.id === "delivery-2"),
    ),
  ).toBe(false);
});

test("admin can link an existing sign-in account to a supplier", async ({
  page,
}) => {
  await workspace(page);
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Account access", exact: true })
    .click();
  await page.getByLabel("Existing Firebase account UID").fill("member-001");
  await page.getByLabel("Linked supplier").selectOption("T002");
  await page
    .getByRole("button", { name: "Save account access", exact: true })
    .click();
  await expect(page.locator("table")).toContainText("member-001");
  expect(
    await page.evaluate(
      () => window.__data.users.find((u) => u.id === "member-001").supplierId,
    ),
  ).toBe("T002");
});

test("supplier mobile dashboard and correction dialog fit the viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await workspace(page, { role: "supplier" });
  await expect(page.locator(".finance-metrics")).toContainText("100.000 kg");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Deliveries", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Request correction", exact: true })
    .click();
  const bounds = await page.getByRole("dialog").boundingBox();
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(390);
  await page.screenshot({
    path: "test-results/supplier-mobile.png",
    fullPage: true,
  });
});

test("admin mobile payment ledger scrolls inside its table and retains usable controls", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await workspace(page);
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page
    .getByRole("navigation")
    .getByRole("button", { name: "Rates & payments", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Record ledger entry", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page
    .getByRole("button", { name: "Record ledger entry", exact: true })
    .click();
  await expect(page.getByLabel("Amount (LKR)")).toBeVisible();
  const bounds = await page.getByRole("dialog").boundingBox();
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(390);
});
