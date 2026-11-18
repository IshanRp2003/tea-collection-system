import { useState } from "react";
import { toast } from "sonner";
import { reviewCorrection } from "@/lib/correctionRequests";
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
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { FeatureField, FeatureStatus, FeatureTable } from "./shared";

const timestampLabel = (value) =>
  value?.seconds ? new Date(value.seconds * 1000).toLocaleString("en-GB") : "—";

export default function Approvals({
  requests,
  records,
  suppliers,
  isAdmin,
  loading,
  error,
}) {
  const [filter, setFilter] = useState("pending"),
    [review, setReview] = useState(null),
    [note, setNote] = useState(""),
    [saving, setSaving] = useState(false);
  const filtered = requests
    .filter((r) => filter === "all" || r.status === filter)
    .sort(
      (a, b) => (b.requestedAt?.seconds || 0) - (a.requestedAt?.seconds || 0),
    );
  async function decide(event) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await reviewCorrection(review.request.id, review.decision, note);
      setReview(null);
      toast.success(`Request ${review.decision}.`);
    } catch (error) {
      toast.error(error.message);
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="feature-stack">
      <FeatureStatus loading={loading} error={error} />
      <Card>
        <CardHeader className="section-heading">
          <div>
            <CardTitle>
              Correction requests{" "}
              <Badge variant="secondary">
                {requests.filter((r) => r.status === "pending").length} pending
              </Badge>
            </CardTitle>
            <CardDescription>
              {isAdmin
                ? "Review the proposed change before it affects collection and payment totals."
                : "Track submitted requests. Only approved corrections change totals."}{" "}
              Requests and review decisions remain in the history.
            </CardDescription>
          </div>
          <FeatureField label="Request status" id="request-status">
            <select
              id="request-status"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="all">All requests</option>
            </select>
          </FeatureField>
        </CardHeader>
        <CardContent className="table-content">
          {!loading && !error && (
            <>
              <FeatureTable
                headings={[
                  "Delivery",
                  "Supplier",
                  "Original kg",
                  "Requested kg",
                  "Reason",
                  "Status",
                  "Review / action",
                ]}
              >
                {filtered.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>
                      {records.find((record) => record.id === r.id)?.date ||
                        "—"}
                      <span className="table-sub">
                        Requested by {r.requestedBy}
                      </span>
                      <span className="table-sub">
                        {timestampLabel(r.requestedAt)}
                      </span>
                    </TableCell>
                    <TableCell>
                      {suppliers.find((s) => s.id === r.supplierId)?.name ||
                        r.supplierId}
                    </TableCell>
                    <TableCell>
                      {Number(r.originalWeightKg).toFixed(3)}
                    </TableCell>
                    <TableCell>
                      {Number(r.correctedWeightKg).toFixed(3)}
                    </TableCell>
                    <TableCell className="reason-cell">{r.reason}</TableCell>
                    <TableCell>
                      <Badge variant="outline">{r.status}</Badge>
                    </TableCell>
                    <TableCell>
                      {r.status === "pending" && isAdmin ? (
                        <div className="export-actions">
                          <Button
                            size="sm"
                            onClick={() => {
                              setReview({ request: r, decision: "approved" });
                              setNote("");
                            }}
                          >
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setReview({ request: r, decision: "rejected" });
                              setNote("");
                            }}
                          >
                            Reject
                          </Button>
                        </div>
                      ) : (
                        <span className="reason-cell">
                          {r.reviewNote || "Awaiting administrator review"}
                          {r.reviewedBy && (
                            <span className="table-sub">
                              Reviewed by {r.reviewedBy}
                              <span className="table-sub">
                                {timestampLabel(r.reviewedAt)}
                              </span>
                            </span>
                          )}
                        </span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </FeatureTable>
              {!filtered.length && (
                <p className="empty-state">
                  No {filter === "all" ? "" : filter} correction requests.
                </p>
              )}
            </>
          )}
        </CardContent>
      </Card>
      <Dialog
        open={!!review}
        onOpenChange={(open) => {
          if (!open && !saving) setReview(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {review?.decision === "approved"
                ? "Approve correction"
                : "Reject correction"}
            </DialogTitle>
            <DialogDescription>
              {review?.decision === "approved"
                ? "Approval updates the final weight and its collection and payment totals together. The original delivery remains unchanged."
                : "Rejection keeps the original weight and records your explanation."}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={decide} className="form-stack">
            <FeatureField label="Review note" id="review-note">
              <Textarea
                id="review-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                required
                minLength={3}
                maxLength={500}
              />
            </FeatureField>
            <div className="dialog-actions">
              <Button
                type="button"
                variant="outline"
                disabled={saving}
                onClick={() => setReview(null)}
              >
                Cancel
              </Button>
              <Button disabled={saving}>
                {saving
                  ? "Saving decision…"
                  : review?.decision === "approved"
                    ? "Confirm approval"
                    : "Confirm rejection"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
