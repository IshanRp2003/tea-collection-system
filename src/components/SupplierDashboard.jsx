import { useState } from "react";
import { signOut, sendPasswordResetEmail } from "firebase/auth";
import { auth } from "@/firebase";
import { toast } from "sonner";
import { LogOut, Download } from "lucide-react";
import { useLiveDoc, useLiveList } from "@/hooks/useLiveData";
import { currentMonth, isMonth, money, settlement } from "@/lib/settlements";
import { submitCorrection } from "@/lib/correctionRequests";
import { downloadStatement } from "@/lib/statements";
import { Brand, ThemeButton } from "./Workspace";
import {
  FeatureField,
  FeatureStatus,
  FeatureTable,
  Summary,
} from "./features/shared";
import Approvals from "./features/Approvals";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TableRow, TableCell } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import FadeContent from "@/components/react-bits/FadeContent";

export default function SupplierDashboard({
  user,
  profile,
  theme,
  toggleTheme,
}) {
  const supplier = useLiveDoc("suppliers", profile.supplierId);
  const records = useLiveList("teaCollections", profile.supplierId),
    corrections = useLiveList("collectionCorrections", profile.supplierId),
    requests = useLiveList("correctionRequests", profile.supplierId);
  const [month, setMonth] = useState(currentMonth),
    [tab, setTab] = useState("Overview");
  const rate = useLiveDoc("monthlyRates", month),
    entries = useLiveList("ledgerEntries", profile.supplierId, month);
  const loading = [
      supplier,
      records,
      corrections,
      requests,
      rate,
      entries,
    ].some((s) => s.loading),
    error = [supplier, records, corrections, requests, rate, entries].find(
      (s) => s.error,
    )?.error;
  const summary = settlement({
    supplierId: profile.supplierId,
    month,
    records: records.rows,
    corrections: corrections.rows,
    entries: entries.rows,
    rate: rate.data,
  });
  const [editing, setEditing] = useState(null),
    [weight, setWeight] = useState(""),
    [reason, setReason] = useState(""),
    [saving, setSaving] = useState(false),
    [exporting, setExporting] = useState(false);
  const correctionMap = new Map(corrections.rows.map((c) => [c.id, c]));
  async function request(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await submitCorrection(editing, weight, reason);
      setEditing(null);
      toast.success(
        "Request sent for administrator review. Totals are unchanged until approval.",
      );
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  }
  async function exportStatement() {
    if (exporting) return;
    setExporting(true);
    try {
      await downloadStatement({
        supplier: supplier.data,
        month,
        summary,
        corrections: corrections.rows,
        requests: requests.rows,
        rate: rate.data,
      });
    } catch {
      toast.error("Unable to download the statement. Please try again.");
    } finally {
      setExporting(false);
    }
  }
  async function logout() {
    try {
      await signOut(auth);
    } catch {
      toast.error("Unable to sign out.");
    }
  }
  async function reset() {
    setSaving(true);
    try {
      await sendPasswordResetEmail(auth, user.email);
      toast.success("Password reset email sent.");
    } catch {
      toast.error("Unable to send the reset link.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="user-workspace">
      <header className="user-header">
        <Brand />
        <div>
          <ThemeButton theme={theme} toggleTheme={toggleTheme} />
          <Button
            variant="outline"
            size="icon"
            aria-label="Sign out"
            onClick={logout}
          >
            <LogOut size={17} />
          </Button>
        </div>
      </header>
      <main className="user-content">
        <span className="eyebrow">
          YOUR SUPPLIER WORKSPACE · {profile.supplierId}
        </span>
        <h1>Welcome, {supplier.data?.name || user.displayName || "grower"}.</h1>
        <p>Your deliveries, earnings, and requests — in one place.</p>
        <nav className="supplier-tabs" aria-label="Supplier navigation">
          {["Overview", "Deliveries", "Statements", "Requests", "Account"].map(
            (item) => (
              <Button
                key={item}
                variant={tab === item ? "secondary" : "ghost"}
                aria-current={tab === item ? "page" : undefined}
                onClick={() => setTab(item)}
              >
                {item}
                {item === "Requests" &&
                  requests.rows.some((r) => r.status === "pending") && (
                    <Badge variant="outline">
                      {
                        requests.rows.filter((r) => r.status === "pending")
                          .length
                      }
                    </Badge>
                  )}
              </Button>
            ),
          )}
        </nav>
        <FeatureStatus loading={loading} error={error} />
        {!loading && !error && !supplier.data && (
          <p role="alert" className="error-banner">
            Your linked supplier record could not be found. Contact the factory
            administrator.
          </p>
        )}
        {!loading && !error && supplier.data && (
          <FadeContent key={tab} trigger="mount" duration={0.35}>
            <div className="feature-stack">
              {["Overview", "Deliveries", "Statements"].includes(tab) && (
                <div className="report-toolbar">
                  <FeatureField
                    label="Reporting month"
                    id="supplier-month"
                    type="month"
                    value={month}
                    onChange={(e) => {
                      if (isMonth(e.target.value)) setMonth(e.target.value);
                    }}
                  />
                  <Button
                    variant="outline"
                    onClick={exportStatement}
                    disabled={exporting}
                  >
                    <Download size={16} />
                    {exporting
                      ? "Preparing statement…"
                      : "Download statement PDF"}
                  </Button>
                </div>
              )}
              {tab === "Overview" && (
                <>
                  <Summary
                    items={[
                      ["Final weight", `${summary.weightKg.toFixed(3)} kg`],
                      ["Deliveries", summary.deliveries.length],
                      [
                        "Gross earnings",
                        summary.grossMinor === null
                          ? "Awaiting rate"
                          : money(summary.grossMinor),
                      ],
                      [
                        "Remaining balance",
                        summary.balanceMinor === null
                          ? "Awaiting rate"
                          : money(summary.balanceMinor),
                      ],
                    ]}
                  />
                  <Card>
                    <CardHeader>
                      <CardTitle>
                        Your month at a glance{" "}
                        <Badge variant="secondary">{summary.status}</Badge>
                      </CardTitle>
                      <CardDescription>
                        Final weights include approved corrections only. Pending
                        or rejected requests do not change your totals.
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <p className="inline-notice">
                        {rate.data
                          ? `Monthly rate: ${money(rate.data.rateMinor)} per kg.`
                          : "The factory has not set the rate for this month. Weight totals remain available."}
                      </p>
                      <div className="account-detail">
                        <span>Advances</span>
                        <strong>{money(summary.advancesMinor)}</strong>
                      </div>
                      <div className="account-detail">
                        <span>Deductions</span>
                        <strong>{money(summary.deductionsMinor)}</strong>
                      </div>
                      <div className="account-detail">
                        <span>Payments received</span>
                        <strong>{money(summary.paidMinor)}</strong>
                      </div>
                      <p className="form-hint mt-4">
                        Balance = earnings − advances − deductions − payments. A
                        negative balance means a credit or overpayment. Balances
                        do not carry forward automatically.
                      </p>
                      <Button
                        variant="outline"
                        className="mt-4"
                        onClick={() => setTab("Deliveries")}
                      >
                        View deliveries
                      </Button>
                    </CardContent>
                  </Card>
                </>
              )}
              {tab === "Deliveries" && (
                <Card>
                  <CardHeader>
                    <CardTitle>Your delivery history</CardTitle>
                    <CardDescription>
                      Choose a month above to explore previous deliveries. One
                      correction request is allowed per delivery. Contact your
                      administrator if a rejected request needs further
                      discussion.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="table-content">
                    <FeatureTable
                      headings={[
                        "Date",
                        "Original kg",
                        "Final kg",
                        "Status",
                        "Action",
                      ]}
                    >
                      {[...summary.deliveries]
                        .sort((a, b) => b.date.localeCompare(a.date))
                        .map((r) => {
                          const existing = requests.rows.find(
                            (q) => q.id === r.id,
                          );
                          return (
                            <TableRow key={r.id}>
                              <TableCell>{r.date}</TableCell>
                              <TableCell>
                                {Number(r.weightKg).toFixed(3)}
                              </TableCell>
                              <TableCell>
                                {Number(
                                  correctionMap.get(r.id)?.correctedWeightKg ??
                                    r.weightKg,
                                ).toFixed(3)}
                              </TableCell>
                              <TableCell>
                                <Badge variant="outline">
                                  {correctionMap.has(r.id)
                                    ? "Corrected"
                                    : existing?.status || "Recorded"}
                                </Badge>
                              </TableCell>
                              <TableCell>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  disabled={
                                    !!existing || correctionMap.has(r.id)
                                  }
                                  onClick={() => {
                                    setEditing(r);
                                    setWeight(String(r.weightKg));
                                    setReason("");
                                  }}
                                >
                                  Request correction
                                </Button>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                    </FeatureTable>
                    {!summary.deliveries.length && (
                      <p className="empty-state">
                        No deliveries for this month.
                      </p>
                    )}
                  </CardContent>
                </Card>
              )}
              {tab === "Statements" && (
                <>
                  <Summary
                    items={[
                      [
                        "Gross earnings",
                        summary.grossMinor === null
                          ? "Awaiting rate"
                          : money(summary.grossMinor),
                      ],
                      ["Advances", money(summary.advancesMinor)],
                      ["Deductions", money(summary.deductionsMinor)],
                      ["Payments", money(summary.paidMinor)],
                      [
                        "Remaining balance",
                        summary.balanceMinor === null
                          ? "Awaiting rate"
                          : money(summary.balanceMinor),
                      ],
                    ]}
                  />
                  <Card>
                    <CardHeader>
                      <CardTitle>Payment & adjustment history</CardTitle>
                      <CardDescription>
                        Entries allocated to {month}. The transaction date may
                        be in a different month.
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="table-content">
                      <FeatureTable
                        headings={[
                          "Date",
                          "Type",
                          "Amount",
                          "Reference / reason",
                        ]}
                      >
                        {summary.ledger.map((e) => (
                          <TableRow key={e.id}>
                            <TableCell>{e.date}</TableCell>
                            <TableCell>{e.type}</TableCell>
                            <TableCell>{money(e.amountMinor)}</TableCell>
                            <TableCell className="reason-cell">
                              {e.note}
                            </TableCell>
                          </TableRow>
                        ))}
                      </FeatureTable>
                      {!summary.ledger.length && (
                        <p className="empty-state">
                          No ledger entries for this month.
                        </p>
                      )}
                    </CardContent>
                  </Card>
                </>
              )}
              {tab === "Requests" && (
                <Approvals
                  requests={requests.rows}
                  records={records.rows}
                  suppliers={[supplier.data]}
                  isAdmin={false}
                  loading={false}
                  error={null}
                />
              )}
              {tab === "Account" && (
                <Card>
                  <CardHeader>
                    <CardTitle>Your supplier account</CardTitle>
                    <CardDescription>
                      Contact your factory administrator if your linked supplier
                      details need updating.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="account-detail">
                      <span>Supplier ID</span>
                      <strong>{profile.supplierId}</strong>
                    </div>
                    <div className="account-detail">
                      <span>Email</span>
                      <strong>{user.email}</strong>
                    </div>
                    <div className="account-detail">
                      <span>Phone</span>
                      <strong>{supplier.data.phone || "—"}</strong>
                    </div>
                    <div className="account-detail">
                      <span>Address</span>
                      <strong>{supplier.data.address || "—"}</strong>
                    </div>
                    <Button
                      variant="outline"
                      className="mt-5"
                      disabled={saving || !user.email}
                      onClick={reset}
                    >
                      {saving ? "Sending…" : "Send password reset email"}
                    </Button>
                  </CardContent>
                </Card>
              )}
            </div>
          </FadeContent>
        )}
        <footer className="workspace-footer">
          <span>TeaCollect · Your harvest, clearly recorded.</span>
        </footer>
      </main>
      <Dialog
        open={!!editing}
        onOpenChange={(open) => {
          if (!open && !saving) setEditing(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Request a correction</DialogTitle>
            <DialogDescription>
              Delivery on {editing?.date}. Original weight {editing?.weightKg}{" "}
              kg. An administrator must review your request before totals
              change.
            </DialogDescription>
          </DialogHeader>
          <form className="form-stack" onSubmit={request}>
            <FeatureField
              id="supplier-correct-weight"
              label="Requested weight (kg)"
              type="number"
              min="0.001"
              max="10000"
              step="0.001"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              required
            />
            <FeatureField
              id="supplier-correct-reason"
              label="Reason for correction"
            >
              <Textarea
                id="supplier-correct-reason"
                required
                minLength={3}
                maxLength={500}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </FeatureField>
            <div className="dialog-actions">
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => setEditing(null)}
              >
                Cancel
              </Button>
              <Button disabled={saving}>
                {saving ? "Sending request…" : "Submit request"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
