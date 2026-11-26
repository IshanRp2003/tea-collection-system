import { useState } from "react";
import { toast } from "sonner";
import { useLiveList } from "@/hooks/useLiveData";
import { changeArchiveState } from "@/lib/archiveRecords";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { TableRow, TableCell } from "@/components/ui/table";
import { FeatureStatus, FeatureTable } from "./shared";

const SOURCES = [
  ["suppliers", "Suppliers"],
  ["teaCollections", "Collection records"],
  ["ledgerEntries", "Payment and ledger entries"],
];
const timestamp = (value) => value?.seconds ? new Date(value.seconds * 1000).toLocaleString() : "—";

export default function ArchiveManager() {
  const suppliers = useLiveList("suppliers");
  const collections = useLiveList("teaCollections");
  const entries = useLiveList("ledgerEntries");
  const events = useLiveList("archiveEvents");
  const lists = { suppliers, teaCollections: collections, ledgerEntries: entries };
  const [selected, setSelected] = useState(null);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const loading = Object.values(lists).some((item) => item.loading) || events.loading;
  const error = Object.values(lists).find((item) => item.error)?.error || events.error;
  const rows = SOURCES.flatMap(([name, label]) =>
    (lists[name].rows || []).map((record) => ({ collectionName: name, label, record })));

  async function submit(event) {
    event.preventDefault();
    if (!selected || saving) return;
    setSaving(true);
    try {
      await changeArchiveState({ ...selected, action: selected.record.archivedAt ? "restore" : "archive", reason });
      toast.success(selected.record.archivedAt ? "Record restored." : "Record archived.");
      setSelected(null);
      setReason("");
    } catch (failure) {
      toast.error(failure.message || "Unable to update archive status.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="feature-stack">
      <Card>
        <CardHeader>
          <CardTitle>Archive business records</CardTitle>
          <CardDescription>
            Archiving hides deliveries and ledger entries from active totals. An archived supplier cannot receive new records; its existing collections and payments stay in reports and are not cascaded. Corrections, rates, payment locks, and their history remain preserved. Every archive or restore requires a reason and creates an immutable audit event.
          </CardDescription>
        </CardHeader>
      </Card>
      <FeatureStatus loading={loading} error={error} />
      {!loading && !error && SOURCES.map(([name, label]) => {
        const sourceRows = rows.filter((row) => row.collectionName === name);
        return (
          <Card key={name}>
            <CardHeader>
              <CardTitle>{label}</CardTitle>
              <CardDescription>
                {sourceRows.filter((row) => row.record.archivedAt).length} archived · {sourceRows.filter((row) => !row.record.archivedAt).length} active
              </CardDescription>
            </CardHeader>
            <CardContent className="table-content">
              <FeatureTable headings={["Record", "Details", "Status", "Archive reason", "Action"]}>
                {sourceRows.map(({ collectionName, label: sourceLabel, record }) => {
                  const title = collectionName === "suppliers"
                    ? `${record.name} (${record.id})`
                    : collectionName === "teaCollections"
                      ? `${record.supplierId} · ${record.date} · ${Number(record.weightKg).toFixed(2)} kg`
                      : `${record.supplierId} · ${record.date} · ${record.type} · LKR ${(record.amountMinor / 100).toFixed(2)}`;
                  return (
                    <TableRow key={`${collectionName}/${record.id}`}>
                      <TableCell>{sourceLabel}<span className="table-sub">{record.id}</span></TableCell>
                      <TableCell>{title}</TableCell>
                      <TableCell>{record.archivedAt ? `Archived ${timestamp(record.archivedAt)}` : "Active"}</TableCell>
                      <TableCell className="reason-cell">{record.archiveReason || "—"}</TableCell>
                      <TableCell>
                        <Button variant="outline" size="sm" onClick={() => { setSelected({ collectionName, record }); setReason(""); }}>
                          {record.archivedAt ? "Restore" : "Archive"}
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </FeatureTable>
            </CardContent>
          </Card>
        );
      })}
      <Card>
        <CardHeader>
          <CardTitle>Archive audit history</CardTitle>
          <CardDescription>Archive and restore events retain the record reference, reason, actor, and timestamp.</CardDescription>
        </CardHeader>
        <CardContent className="table-content">
          <FeatureTable headings={["When", "Action", "Record", "Reason", "Administrator"]}>
            {[...events.rows].sort((a, b) => (b.at?.seconds || 0) - (a.at?.seconds || 0)).map((event) => (
              <TableRow key={event.id}>
                <TableCell>{timestamp(event.at)}</TableCell>
                <TableCell>{event.action}</TableCell>
                <TableCell>{event.collection}/{event.documentId}</TableCell>
                <TableCell className="reason-cell">{event.reason}</TableCell>
                <TableCell className="reason-cell">{event.actor}</TableCell>
              </TableRow>
            ))}
          </FeatureTable>
          {!events.rows.length && <p className="empty-state">No archive actions recorded.</p>}
        </CardContent>
      </Card>
      <Dialog open={!!selected} onOpenChange={(open) => { if (!open && !saving) setSelected(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{selected?.record.archivedAt ? "Restore this record?" : "Archive this record?"}</DialogTitle>
            <DialogDescription>
              {selected?.record.id}. This action will be recorded in the archive audit history. Linked records will not be changed.
            </DialogDescription>
          </DialogHeader>
          <form className="form-stack" onSubmit={submit}>
            <label className="field" htmlFor="archive-reason">Reason (3–500 characters)
              <Textarea id="archive-reason" minLength={3} maxLength={500} required value={reason} onChange={(event) => setReason(event.target.value)} />
            </label>
            <div className="dialog-actions">
              <Button type="button" variant="outline" disabled={saving} onClick={() => setSelected(null)}>Cancel</Button>
              <Button disabled={saving || reason.trim().length < 3}>{saving ? "Saving…" : selected?.record.archivedAt ? "Confirm restore" : "Confirm archive"}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
