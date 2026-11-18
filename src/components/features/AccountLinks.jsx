import { useState } from "react";
import { doc, setDoc, serverTimestamp } from "firebase/firestore";
import { auth, db } from "@/firebase";
import { toast } from "sonner";
import { ADMIN_UID } from "@/lib/settlements";
import { useLiveList } from "@/hooks/useLiveData";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { TableRow, TableCell } from "@/components/ui/table";
import { FeatureField, FeatureStatus, FeatureTable } from "./shared";
export default function AccountLinks({ suppliers }) {
  const accounts = useLiveList("users");
  const [uid, setUid] = useState(""),
    [role, setRole] = useState("supplier"),
    [supplierId, setSupplierId] = useState(""),
    [saving, setSaving] = useState(false);
  async function save(event) {
    event.preventDefault();
    const id = uid.trim();
    if (!id || id.includes("/") || id === ADMIN_UID) {
      toast.error(
        "Enter a valid existing account UID other than the factory administrator.",
      );
      return;
    }
    if (role === "supplier" && !suppliers.some((s) => s.id === supplierId)) {
      toast.error("Choose a supplier.");
      return;
    }
    setSaving(true);
    try {
      await setDoc(doc(db, "users", id), {
        role,
        supplierId: role === "supplier" ? supplierId : null,
        updatedBy: auth.currentUser.uid,
        updatedAt: serverTimestamp(),
      });
      toast.success("Account access updated.");
      setUid("");
    } catch {
      toast.error("Unable to update account access.");
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="feature-stack">
      <Card>
        <CardHeader>
          <CardTitle>Connect an existing account</CardTitle>
          <CardDescription>
            Use the UID from Firebase Authentication. Supplier accounts can only
            read their linked supplier records. Staff can record collections and
            request corrections. Only the factory administrator can approve
            corrections or record payments. Saving an existing UID replaces its
            access.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="form-stack" onSubmit={save}>
            <FeatureField
              id="account-uid"
              label="Existing Firebase account UID"
              required
              value={uid}
              onChange={(e) => setUid(e.target.value)}
              placeholder="Paste the account UID"
            />
            <div className="form-grid">
              <FeatureField id="account-role" label="Access">
                <select
                  id="account-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                >
                  <option value="supplier">Supplier</option>
                  <option value="staff">Staff</option>
                  <option value="disabled">Remove workspace access</option>
                </select>
              </FeatureField>
              {role === "supplier" && (
                <FeatureField id="account-supplier" label="Linked supplier">
                  <select
                    id="account-supplier"
                    required
                    value={supplierId}
                    onChange={(e) => setSupplierId(e.target.value)}
                  >
                    <option value="">Choose a supplier</option>
                    {suppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.id} · {s.name}
                      </option>
                    ))}
                  </select>
                </FeatureField>
              )}
            </div>
            <div className="form-footer">
              <p className="form-hint">
                This links an existing sign-in account; it does not create
                accounts or send invitations.
              </p>
              <Button disabled={saving || accounts.loading || !!accounts.error}>
                {saving ? "Saving…" : "Save account access"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
      <FeatureStatus loading={accounts.loading} error={accounts.error} />
      {!accounts.loading && !accounts.error && (
        <Card>
          <CardHeader>
            <CardTitle>Linked accounts</CardTitle>
          </CardHeader>
          <CardContent className="table-content">
            <FeatureTable
              headings={["Account UID", "Access", "Supplier", "Action"]}
            >
              {accounts.rows.map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="reason-cell">{a.id}</TableCell>
                  <TableCell>{a.role}</TableCell>
                  <TableCell>{a.supplierId || "—"}</TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setUid(a.id);
                        setRole(a.role);
                        setSupplierId(a.supplierId || "");
                      }}
                    >
                      Change access
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </FeatureTable>
            {!accounts.rows.length && (
              <p className="empty-state">No linked accounts yet.</p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
