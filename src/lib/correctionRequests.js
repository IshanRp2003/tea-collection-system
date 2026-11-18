import { doc, runTransaction, serverTimestamp } from "firebase/firestore";
import { auth, db } from "@/firebase";

export async function submitCorrection(record, correctedWeight, reason) {
  const weight = Number(correctedWeight),
    note = reason.trim();
  if (
    !Number.isFinite(weight) ||
    weight <= 0 ||
    weight > 10000 ||
    weight === Number(record.weightKg)
  )
    throw new Error(
      "Enter a different weight greater than 0 and at most 10,000 kg.",
    );
  if (note.length < 3 || note.length > 500)
    throw new Error("Enter a reason between 3 and 500 characters.");
  const requestRef = doc(db, "correctionRequests", record.id);
  await runTransaction(db, async (tx) => {
    const existing = await tx.get(requestRef);
    const correction = await tx.get(
      doc(db, "collectionCorrections", record.id),
    );
    if (existing.exists() || correction.exists())
      throw new Error("This delivery already has a correction or request.");
    tx.set(requestRef, {
      supplierId: record.supplierId,
      originalWeightKg: Number(record.weightKg),
      correctedWeightKg: weight,
      reason: note,
      status: "pending",
      requestedBy: auth.currentUser.uid,
      requestedAt: serverTimestamp(),
      reviewedBy: null,
      reviewedAt: null,
      reviewNote: "",
    });
  });
}
export async function reviewCorrection(id, decision, note) {
  if (!["approved", "rejected"].includes(decision))
    throw new Error("Choose an approval decision.");
  const reviewNote = note.trim();
  if (reviewNote.length < 3 || reviewNote.length > 500)
    throw new Error("Enter a review note between 3 and 500 characters.");
  await runTransaction(db, async (tx) => {
    const requestRef = doc(db, "correctionRequests", id),
      correctionRef = doc(db, "collectionCorrections", id);
    const request = await tx.get(requestRef);
    const correction = await tx.get(correctionRef);
    const original = await tx.get(doc(db, "teaCollections", id));
    if (!request.exists() || request.data().status !== "pending")
      throw new Error("This request has already been reviewed.");
    if (!original.exists())
      throw new Error("The original delivery is unavailable.");
    const data = request.data();
    if (
      decision === "approved" &&
      (correction.exists() ||
        Number(original.data().weightKg) !== data.originalWeightKg)
    )
      throw new Error("This delivery has changed. Reload before reviewing.");
    tx.update(requestRef, {
      status: decision,
      reviewedBy: auth.currentUser.uid,
      reviewedAt: serverTimestamp(),
      reviewNote,
    });
    if (decision === "approved")
      tx.set(correctionRef, {
        supplierId: data.supplierId,
        originalWeightKg: data.originalWeightKg,
        correctedWeightKg: data.correctedWeightKg,
        reason: data.reason,
        correctedBy: auth.currentUser.uid,
        correctedAt: serverTimestamp(),
      });
  });
}
