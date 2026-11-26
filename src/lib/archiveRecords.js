import {
  collection,
  doc,
  serverTimestamp,
  writeBatch,
} from "firebase/firestore";
import { auth, db } from "@/firebase";
import { ADMIN_UID } from "@/lib/settlements";

const ARCHIVABLE = new Set(["suppliers", "teaCollections", "ledgerEntries"]);

export async function changeArchiveState({ collectionName, record, action, reason }) {
  const note = reason.trim();
  if (auth.currentUser?.uid !== ADMIN_UID)
    throw new Error("Only the configured administrator can archive records.");
  if (!ARCHIVABLE.has(collectionName) || !record?.id)
    throw new Error("This record cannot be archived.");
  if (!['archive', 'restore'].includes(action) || note.length < 3 || note.length > 500)
    throw new Error("Enter a reason between 3 and 500 characters.");
  if ((action === "archive" && record.archivedAt) || (action === "restore" && !record.archivedAt))
    throw new Error("The record's archive status has changed. Reload and try again.");

  const actor = auth.currentUser.uid;
  const batch = writeBatch(db);
  const eventRef = doc(collection(db, "archiveEvents"));
  const recordRef = doc(db, collectionName, record.id);
  batch.update(recordRef, {
    archivedAt: action === "archive" ? serverTimestamp() : null,
    archivedBy: action === "archive" ? actor : null,
    archiveReason: note,
    archiveLogId: eventRef.id,
  });
  batch.set(eventRef, {
    collection: collectionName,
    documentId: record.id,
    action,
    reason: note,
    actor,
    at: serverTimestamp(),
  });
  await batch.commit();
}
