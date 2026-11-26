import { test } from "node:test";
import assert from "node:assert/strict";
import { settlement, toMinor, isMonth } from "../src/lib/settlements.js";
test("money inputs are integer minor units and reject ambiguous or excessive precision", () => {
  assert.equal(toMinor("250.05"), 25005);
  assert.equal(toMinor("0.01"), 1);
  for (const value of [
    "0",
    "-1",
    "NaN",
    "1.001",
    "1e3",
    "Infinity",
    "1000000001",
  ])
    assert.throws(() => toMinor(value));
  assert.ok(isMonth("2026-12"));
  assert.ok(!isMonth("2026-13"));
});
const base = {
  supplierId: "T001",
  month: "2026-11",
  records: [
    { id: "a", supplierId: "T001", date: "2026-11-01", weightKg: 10 },
    { id: "b", supplierId: "T002", date: "2026-11-01", weightKg: 1000 },
    { id: "c", supplierId: "T001", date: "2026-10-01", weightKg: 999 },
  ],
  corrections: [{ id: "a", correctedWeightKg: 12.345 }],
  rate: { rateMinor: 25005 },
  entries: [
    {
      supplierId: "T001",
      month: "2026-11",
      type: "advance",
      amountMinor: 10000,
    },
    {
      supplierId: "T001",
      month: "2026-11",
      type: "deduction",
      amountMinor: 2000,
    },
    {
      supplierId: "T001",
      month: "2026-11",
      type: "payment",
      amountMinor: 50000,
    },
  ],
};
test("settlement uses approved weights, supplier/month isolation, and integer rounding", () => {
  const s = settlement(base);
  assert.equal(s.weightKg, 12.345);
  assert.equal(s.grossMinor, 308687);
  assert.equal(s.netMinor, 296687);
  assert.equal(s.balanceMinor, 246687);
  assert.equal(s.status, "Part paid");
  assert.equal(s.deliveries.length, 1);
});
test("a missing rate is unknown earnings, never a zero payable", () => {
  const s = settlement({ ...base, rate: null });
  assert.equal(s.grossMinor, null);
  assert.equal(s.balanceMinor, null);
  assert.equal(s.status, "Rate not set");
  assert.equal(s.advancesMinor, 10000);
});
test("overpayments remain visible and balances never silently clamp to zero", () => {
  const s = settlement({ ...base, rate: { rateMinor: 1 } });
  assert.ok(s.balanceMinor < 0);
  assert.equal(s.status, "Credit / overpaid");
});
test("archived deliveries and ledger entries are retained but excluded from active totals", () => {
  const s = settlement({
    ...base,
    records: [
      ...base.records,
      { id: "archived-delivery", supplierId: "T001", date: "2026-11-02", weightKg: 50, archivedAt: { seconds: 1 } },
    ],
    entries: [
      ...base.entries,
      { supplierId: "T001", month: "2026-11", type: "payment", amountMinor: 10000, archivedAt: { seconds: 1 } },
    ],
  });
  assert.equal(s.weightKg, 12.345);
  assert.equal(s.deliveries.length, 1);
  assert.equal(s.paidMinor, 50000);
});
