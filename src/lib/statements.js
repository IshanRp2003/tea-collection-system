import { money } from "./settlements";

export async function downloadStatement({
  supplier,
  month,
  summary,
  corrections,
  requests,
  rate,
}) {
  const [{ jsPDF }, { autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const pdf = new jsPDF();
  pdf.setFontSize(18);
  pdf.text("TeaCollect - Supplier statement", 14, 20);
  pdf.setFontSize(10);
  const lines = [
    `Supplier: ${supplier.id} - ${supplier.name}`,
    `Month: ${month}`,
    `Final weight: ${summary.weightKg.toFixed(3)} kg`,
    `Monthly rate: ${rate ? money(rate.rateMinor) + " / kg" : "Not set"}`,
    `Gross earnings: ${summary.grossMinor === null ? "Awaiting rate" : money(summary.grossMinor)}`,
    `Advances: ${money(summary.advancesMinor)} | Deductions: ${money(summary.deductionsMinor)}`,
    `Payments: ${money(summary.paidMinor)} | Balance: ${summary.balanceMinor === null ? "Awaiting rate" : money(summary.balanceMinor)}`,
    "This is a current statement. Approved corrections can change totals.",
  ];
  lines.forEach((line, i) => pdf.text(line, 14, 30 + i * 7));
  const map = new Map(corrections.map((c) => [c.id, c]));
  autoTable(pdf, {
    startY: 92,
    head: [["Date", "Original kg", "Final kg", "Correction"]],
    body: [...summary.deliveries]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((r) => [
        r.date,
        Number(r.weightKg).toFixed(3),
        Number(map.get(r.id)?.correctedWeightKg ?? r.weightKg).toFixed(3),
        map.has(r.id)
          ? "Approved"
          : requests.find((q) => q.id === r.id)?.status || "None",
      ]),
    headStyles: { fillColor: [34, 101, 70] },
  });
  autoTable(pdf, {
    startY: pdf.lastAutoTable.finalY + 12,
    head: [["Date", "Entry type", "Amount (LKR)", "Reference / reason"]],
    body: summary.ledger.map((e) => [
      e.date,
      e.type,
      (e.amountMinor / 100).toFixed(2),
      e.note,
    ]),
    headStyles: { fillColor: [34, 101, 70] },
  });
  pdf.save(`TeaCollect_Statement_${supplier.id}_${month}.pdf`);
}
