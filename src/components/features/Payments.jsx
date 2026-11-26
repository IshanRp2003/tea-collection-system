import { useRef, useState } from "react";
import {
  doc,
  runTransaction,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import { auth, db } from "@/firebase";
import { toast } from "sonner";
import { useLiveDoc, useLiveList } from "@/hooks/useLiveData";
import {
  currentMonth,
  isMonth,
  money,
  settlement,
  toMinor,
} from "@/lib/settlements";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { TableRow, TableCell } from "@/components/ui/table";
import { FeatureField, FeatureStatus, FeatureTable, Summary } from "./shared";

export default function Payments({ suppliers, records, corrections, ready }) {
  const activeSuppliers = suppliers.filter((supplier) => !supplier.archivedAt);
  const [month, setMonth] = useState(currentMonth),
    [supplierFilter, setSupplierFilter] = useState("");
  const rate = useLiveDoc("monthlyRates", month),
    lock = useLiveDoc("paymentMonths", month),
    entries = useLiveList("ledgerEntries", null, month);
  const activeEntries = entries.rows.filter((entry) => !entry.archivedAt);
  const [rateInput, setRateInput] = useState(""),
    [saving, setSaving] = useState(false),
    [entryOpen, setEntryOpen] = useState(false);
  const [supplierId, setSupplierId] = useState(""),
    [type, setType] = useState("payment"),
    [amount, setAmount] = useState(""),
    [note, setNote] = useState("");
  const [date, setDate] = useState(() =>
    new Date().toLocaleDateString("en-CA"),
  );
  const entryId = useRef(null);
  const loading = !ready || rate.loading || lock.loading || entries.loading,
    error = rate.error || lock.error || entries.error;
  const summaries = suppliers
    .filter((s) => !supplierFilter || s.id === supplierFilter)
    .map((s) => ({
      supplier: s,
      ...settlement({
        supplierId: s.id,
        month,
        records,
        corrections,
        entries: activeEntries,
        rate: rate.data,
      }),
    }));
  const totals = (key) => summaries.reduce((sum, s) => sum + (s[key] || 0), 0);
  async function saveRate(event) {
    event.preventDefault();
    if (saving) return;
    try {
      const rateMinor = toMinor(rateInput);
      if (!isMonth(month)) throw new Error("Choose a valid month.");
      setSaving(true);
      await setDoc(doc(db, "monthlyRates", month), {
        month,
        rateMinor,
        currency: "LKR",
        updatedBy: auth.currentUser.uid,
        updatedAt: serverTimestamp(),
      });
      setRateInput("");
      toast.success("Monthly rate saved.");
    } catch (error) {
      toast.error(error.message || "Unable to save the rate.");
    } finally {
      setSaving(false);
    }
  }
  async function saveEntry(event) {
    event.preventDefault();
    if (saving) return;
    try {
      const amountMinor = toMinor(amount),
        cleanNote = note.trim();
      if (
        !supplierId ||
        !activeSuppliers.some((s) => s.id === supplierId) ||
        !isMonth(month) ||
        !date ||
        cleanNote.length < 3 ||
        cleanNote.length > 500
      )
        throw new Error(
          "Choose a supplier, month, date, and a reference or reason of 3–500 characters.",
        );
      setSaving(true);
      if (!entryId.current) entryId.current = crypto.randomUUID();
      await runTransaction(db, async (tx) => {
        const entryRef = doc(db, "ledgerEntries", entryId.current);
        const existing = await tx.get(entryRef);
        if (existing.exists())
          throw new Error(
            "This entry was already recorded. Close this form and check the ledger.",
          );
        if (type === "payment") {
          const rateSnapshot = await tx.get(doc(db, "monthlyRates", month));
          const monthLock = await tx.get(doc(db, "paymentMonths", month));
          if (!rateSnapshot.exists())
            throw new Error("Set the monthly rate before recording a payment.");
          if (!monthLock.exists())
            tx.set(doc(db, "paymentMonths", month), {
              month,
              rateMinor: rateSnapshot.data().rateMinor,
              lockedBy: auth.currentUser.uid,
              lockedAt: serverTimestamp(),
            });
        }
        tx.set(entryRef, {
          supplierId,
          month,
          type,
          amountMinor,
          date,
          note: cleanNote,
          createdBy: auth.currentUser.uid,
          createdAt: serverTimestamp(),
        });
      });
      setEntryOpen(false);
      setAmount("");
      setNote("");
      entryId.current = null;
      toast.success("Ledger entry recorded.");
    } catch (error) {
      toast.error(error.message || "Unable to record the entry.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="feature-stack">
      <FeatureStatus loading={loading} error={error} />
      <Card>
        <CardHeader>
          <CardTitle>Rates & supplier payments</CardTitle>
          <CardDescription>
            Record actual payments, advances, and deductions. This ledger does
            not transfer money.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="report-toolbar">
            <FeatureField
              id="payment-month"
              label="Settlement month"
              type="month"
              required
              value={month}
              onChange={(e) => {
                if (isMonth(e.target.value)) {
                  setMonth(e.target.value);
                  setRateInput("");
                }
              }}
            />
            <FeatureField id="payment-filter" label="Supplier">
              <select
                id="payment-filter"
                value={supplierFilter}
                onChange={(e) => setSupplierFilter(e.target.value)}
              >
                <option value="">All suppliers</option>
                {suppliers.map((s) => (
                  <option value={s.id} key={s.id}>
                    {s.id} · {s.name}
                  </option>
                ))}
              </select>
            </FeatureField>
            <Button
              disabled={loading || !!error || !activeSuppliers.length}
              onClick={() => {
                setSupplierId(supplierFilter);
                entryId.current = null;
                setEntryOpen(true);
              }}
            >
              Record ledger entry
            </Button>
          </div>
        </CardContent>
      </Card>
      {!loading && !error && (
        <>
          <Card>
            <CardHeader>
              <CardTitle>
                Monthly rate{" "}
                <Badge variant="secondary">
                  {rate.data ? money(rate.data.rateMinor) + " / kg" : "Not set"}
                </Badge>
              </CardTitle>
              <CardDescription>
                One LKR rate applies to all suppliers for this month. The first
                recorded payment locks the rate. Approved weight corrections can
                still change balances.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {lock.data ? (
                <p className="inline-notice">
                  Rate locked after the first payment:{" "}
                  {money(lock.data.rateMinor)} / kg.
                </p>
              ) : (
                <form className="report-toolbar" onSubmit={saveRate}>
                  <FeatureField
                    id="monthly-rate"
                    label="Rate per kg (LKR)"
                    type="number"
                    min="0.01"
                    step="0.01"
                    placeholder={
                      rate.data
                        ? String(rate.data.rateMinor / 100)
                        : "e.g. 250.00"
                    }
                    value={rateInput}
                    onChange={(e) => setRateInput(e.target.value)}
                    required
                  />
                  <Button disabled={saving}>
                    {saving
                      ? "Saving…"
                      : rate.data
                        ? "Update monthly rate"
                        : "Set monthly rate"}
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>
          <Summary
            items={[
              [
                "Gross earnings",
                rate.data ? money(totals("grossMinor")) : "Awaiting rate",
              ],
              ["Advances", money(totals("advancesMinor"))],
              ["Deductions", money(totals("deductionsMinor"))],
              ["Payments recorded", money(totals("paidMinor"))],
              [
                "Remaining balance",
                rate.data ? money(totals("balanceMinor")) : "Awaiting rate",
              ],
            ]}
          />
          <Card>
            <CardHeader>
              <CardTitle>Supplier balances</CardTitle>
              <CardDescription>
                Gross = final kilograms × monthly rate. Balance = gross −
                advances − deductions − payments. A negative balance is a credit
                or overpayment; balances do not carry forward automatically.
              </CardDescription>
            </CardHeader>
            <CardContent className="table-content">
              <FeatureTable
                headings={[
                  "Supplier",
                  "Final kg",
                  "Gross",
                  "Advances",
                  "Deductions",
                  "Paid",
                  "Balance",
                  "Status",
                ]}
              >
                {summaries.map((s) => (
                  <TableRow key={s.supplier.id}>
                    <TableCell>
                      {s.supplier.name}
                      <span className="table-sub">{s.supplier.id}</span>
                    </TableCell>
                    <TableCell>{s.weightKg.toFixed(3)}</TableCell>
                    {[
                      "grossMinor",
                      "advancesMinor",
                      "deductionsMinor",
                      "paidMinor",
                      "balanceMinor",
                    ].map((key) => (
                      <TableCell key={key}>
                        {s[key] === null ? "—" : money(s[key])}
                      </TableCell>
                    ))}
                    <TableCell>
                      <Badge variant="outline">{s.status}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </FeatureTable>
              {!summaries.length && (
                <p className="empty-state">No suppliers found.</p>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Ledger history</CardTitle>
              <CardDescription>
                Entries retain their amount, settlement month, date, reference,
                and recorder.
              </CardDescription>
            </CardHeader>
            <CardContent className="table-content">
              <FeatureTable
                headings={[
                  "Date",
                  "Supplier",
                  "Type",
                  "Amount",
                  "Reference / reason",
                  "Recorded by",
                ]}
              >
                {activeEntries
                  .filter(
                    (e) => !supplierFilter || e.supplierId === supplierFilter,
                  )
                  .sort((a, b) => b.date.localeCompare(a.date))
                  .map((e) => (
                    <TableRow key={e.id}>
                      <TableCell>{e.date}</TableCell>
                      <TableCell>{e.supplierId}</TableCell>
                      <TableCell>
                        <Badge variant="secondary">{e.type}</Badge>
                      </TableCell>
                      <TableCell>{money(e.amountMinor)}</TableCell>
                      <TableCell className="reason-cell">{e.note}</TableCell>
                      <TableCell className="reason-cell">
                        {e.createdBy}
                      </TableCell>
                    </TableRow>
                  ))}
              </FeatureTable>
              {!activeEntries.filter(
                (e) => !supplierFilter || e.supplierId === supplierFilter,
              ).length && (
                <p className="empty-state">
                  No ledger entries for this selection.
                </p>
              )}
            </CardContent>
          </Card>
        </>
      )}
      <Dialog
        open={entryOpen}
        onOpenChange={(open) => {
          if (!saving) setEntryOpen(open);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Record ledger entry</DialogTitle>
            <DialogDescription>
              Applies to {month}. Check the amount carefully; saved entries form
              a permanent history. Payments mean money already paid.
            </DialogDescription>
          </DialogHeader>
          <form className="form-stack" onSubmit={saveEntry}>
            <FeatureField id="entry-supplier" label="Supplier">
              <select
                id="entry-supplier"
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                required
              >
                <option value="">Choose a supplier</option>
                {activeSuppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.id} · {s.name}
                  </option>
                ))}
              </select>
            </FeatureField>
            <FeatureField id="entry-type" label="Entry type">
              <select
                id="entry-type"
                value={type}
                onChange={(e) => setType(e.target.value)}
              >
                <option value="payment">Payment</option>
                <option value="advance">Advance</option>
                <option value="deduction">Deduction</option>
              </select>
            </FeatureField>
            <div className="form-grid">
              <FeatureField
                id="entry-amount"
                label="Amount (LKR)"
                type="number"
                min="0.01"
                step="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
              <FeatureField
                id="entry-date"
                label="Transaction date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
            <FeatureField
              id="entry-note"
              label="Reference or reason"
              minLength={3}
              maxLength={500}
              required
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            {type === "payment" && !rate.data && (
              <p role="alert" className="inline-error">
                Set this month’s rate before recording a payment.
              </p>
            )}
            <div className="dialog-actions">
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => setEntryOpen(false)}
              >
                Cancel
              </Button>
              <Button disabled={saving || (type === "payment" && !rate.data)}>
                {saving ? "Recording…" : "Confirm entry"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
