export const ADMIN_UID = "iOp6gNmStvXnX7IHCbyBkml74AE2";
export const isMonth = (value) => /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
export function currentMonth() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}
export function toMinor(value) {
  const text = String(value).trim();
  if (!/^\d+(\.\d{1,2})?$/.test(text))
    throw new Error("Enter a positive amount with at most two decimal places.");
  const [whole, fraction = ""] = text.split(".");
  const amount = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(amount) || amount <= 0 || amount > 100000000000)
    throw new Error("Amount must be between LKR 0.01 and LKR 1,000,000,000.");
  return amount;
}
export const money = (minor) =>
  `LKR ${(minor / 100).toLocaleString("en-LK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export function settlement({
  supplierId,
  month,
  records,
  corrections,
  entries,
  rate,
}) {
  const correctionMap = new Map(corrections.map((c) => [c.id, c]));
  const deliveries = records.filter(
    (r) => !r.archivedAt && r.supplierId === supplierId && r.date?.startsWith(`${month}-`),
  );
  // Aggregate grams before multiplying integer minor currency units. Round once,
  // half up, at the monthly gross; never round individual delivery earnings.
  const grams = deliveries.reduce(
    (sum, r) =>
      sum +
      Math.round(
        Number(correctionMap.get(r.id)?.correctedWeightKg ?? r.weightKg) * 1000,
      ),
    0,
  );
  const grossMinor = rate
    ? Number((BigInt(grams) * BigInt(rate.rateMinor) + 500n) / 1000n)
    : null;
  const ledger = entries.filter(
    (e) => !e.archivedAt && e.supplierId === supplierId && e.month === month,
  );
  const total = (type) =>
    ledger
      .filter((e) => e.type === type)
      .reduce((sum, e) => sum + e.amountMinor, 0);
  const advancesMinor = total("advance"),
    deductionsMinor = total("deduction"),
    paidMinor = total("payment");
  const netMinor =
    grossMinor === null ? null : grossMinor - advancesMinor - deductionsMinor;
  const balanceMinor = netMinor === null ? null : netMinor - paidMinor;
  return {
    deliveries,
    weightKg: grams / 1000,
    grossMinor,
    advancesMinor,
    deductionsMinor,
    paidMinor,
    netMinor,
    balanceMinor,
    ledger,
    status: !rate
      ? "Rate not set"
      : balanceMinor < 0
        ? "Credit / overpaid"
        : balanceMinor === 0
          ? "Settled"
          : paidMinor > 0 || advancesMinor > 0
            ? "Part paid"
            : "Unpaid",
  };
}
