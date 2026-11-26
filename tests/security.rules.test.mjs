import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { before, after, beforeEach, test } from "node:test";
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import {
  collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc,
  writeBatch, serverTimestamp,
} from "firebase/firestore";

const ADMIN = "iOp6gNmStvXnX7IHCbyBkml74AE2";
let env;
const db = (uid) => env.authenticatedContext(uid).firestore();
const anon = () => env.unauthenticatedContext().firestore();

before(async () => {
  env = await initializeTestEnvironment({
    projectId: "demo-teacollect",
    firestore: { rules: await readFile("firestore.rules", "utf8") },
  });
});
after(async () => env?.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (context) => {
    const store = context.firestore();
    const batch = writeBatch(store);
    for (const id of ["T001", "T002"]) batch.set(doc(store, "suppliers", id), {
      id, name: id, phone: "", address: "",
    });
    // Legacy role profiles remain stored but do not grant any access.
    batch.set(doc(store, "users", "staff-user"), { role: "staff", supplierId: null });
    batch.set(doc(store, "users", "supplier-user"), { role: "supplier", supplierId: "T001" });
    batch.set(doc(store, "teaCollections", "delivery-1"), {
      supplierId: "T001", date: "2026-11-01", weightKg: 100, createdAt: serverTimestamp(),
    });
    batch.set(doc(store, "teaCollections", "delivery-2"), {
      supplierId: "T002", date: "2026-11-02", weightKg: 80, createdAt: serverTimestamp(),
    });
    batch.set(doc(store, "monthlyRates", "2026-11"), {
      month: "2026-11", rateMinor: 25000, currency: "LKR", updatedBy: ADMIN, updatedAt: serverTimestamp(),
    });
    batch.set(doc(store, "ledgerEntries", "payment-1"), {
      supplierId: "T001", month: "2026-11", type: "payment", amountMinor: 1000,
      date: "2026-11-13", note: "Bank transfer", createdBy: ADMIN, createdAt: serverTimestamp(),
    });
    await batch.commit();
  });
});

test("only the configured administrator can read any business or legacy access document", async () => {
  const paths = [
    ["suppliers", "T001"], ["teaCollections", "delivery-1"],
    ["correctionRequests", "delivery-1"], ["collectionCorrections", "delivery-1"],
    ["monthlyRates", "2026-11"], ["paymentMonths", "2026-11"],
    ["ledgerEntries", "payment-1"], ["users", "supplier-user"],
    ["accountAccessEvents", "event-1"], ["archiveEvents", "event-1"],
  ];
  const collections = [
    "suppliers", "teaCollections", "correctionRequests", "collectionCorrections",
    "monthlyRates", "paymentMonths", "ledgerEntries", "users",
    "accountAccessEvents", "archiveEvents",
  ];
  for (const uid of [null, "random-user", "staff-user", "supplier-user"]) {
    const store = uid ? db(uid) : anon();
    for (const [name, id] of paths) await assertFails(getDoc(doc(store, name, id)));
    for (const name of collections) await assertFails(getDocs(collection(store, name)));
    await assertFails(setDoc(doc(store, "users", "attacker"), { role: "admin" }));
    await assertFails(setDoc(doc(store, "archiveEvents", "attacker"), {}));
    await assertFails(deleteDoc(doc(store, "suppliers", "T001")));
  }
  await assertSucceeds(getDoc(doc(db(ADMIN), "suppliers", "T001")));
  await assertSucceeds(getDocs(collection(db(ADMIN), "suppliers")));
  await assertSucceeds(getDocs(collection(db(ADMIN), "ledgerEntries")));
});

test("only the administrator can create or edit business data; hard deletes stay denied", async () => {
  const admin = db(ADMIN);
  await assertSucceeds(setDoc(doc(admin, "suppliers", "T003"), {
    id: "T003", name: "New supplier", phone: "", address: "",
  }));
  await assertSucceeds(updateDoc(doc(admin, "suppliers", "T003"), { name: "Updated" }));
  await assertSucceeds(setDoc(doc(admin, "teaCollections", "new-delivery"), {
    supplierId: "T003", date: "2026-11-20", weightKg: 25, createdAt: serverTimestamp(),
  }));
  await assertSucceeds(setDoc(doc(admin, "ledgerEntries", "new-advance"), {
    supplierId: "T003", month: "2026-11", type: "advance", amountMinor: 100,
    date: "2026-11-20", note: "Cash advance", createdBy: ADMIN, createdAt: serverTimestamp(),
  }));
  for (const uid of ["random-user", "staff-user", "supplier-user"]) {
    await assertFails(setDoc(doc(db(uid), "suppliers", "evil"), {
      id: "evil", name: "No", phone: "", address: "",
    }));
    await assertFails(updateDoc(doc(db(uid), "suppliers", "T001"), { name: "No" }));
    await assertFails(deleteDoc(doc(db(uid), "teaCollections", "delivery-1")));
  }
  await assertFails(deleteDoc(doc(admin, "suppliers", "T003")));
  await assertFails(deleteDoc(doc(admin, "teaCollections", "delivery-1")));
  await assertFails(deleteDoc(doc(admin, "ledgerEntries", "payment-1")));
});

test("archive and restore require administrator, a reason, and an atomic immutable audit event", async () => {
  const admin = db(ADMIN);
  const recordRef = doc(admin, "teaCollections", "delivery-1");
  const eventRef = doc(admin, "archiveEvents", "archive-delivery-1");
  const archiveEvent = {
    collection: "teaCollections", documentId: "delivery-1", action: "archive",
    reason: "Duplicate weighbridge entry", actor: ADMIN, at: serverTimestamp(),
  };
  const incomplete = writeBatch(admin);
  incomplete.update(recordRef, {
    archivedAt: serverTimestamp(), archivedBy: ADMIN,
    archiveReason: archiveEvent.reason, archiveLogId: eventRef.id,
  });
  await assertFails(incomplete.commit());

  const archive = writeBatch(admin);
  archive.update(recordRef, {
    archivedAt: serverTimestamp(), archivedBy: ADMIN,
    archiveReason: archiveEvent.reason, archiveLogId: eventRef.id,
  });
  archive.set(eventRef, archiveEvent);
  await assertSucceeds(archive.commit());
  assert.equal((await getDoc(recordRef)).data().archivedBy, ADMIN);
  await assertFails(updateDoc(recordRef, { weightKg: 1 }));
  await assertFails(updateDoc(eventRef, { reason: "Tampered" }));
  await assertFails(deleteDoc(eventRef));
  await assertFails(getDoc(doc(db("staff-user"), "archiveEvents", eventRef.id)));

  const restoreRef = doc(admin, "archiveEvents", "restore-delivery-1");
  const restoreEvent = {
    collection: "teaCollections", documentId: "delivery-1", action: "restore",
    reason: "Verified original entry", actor: ADMIN, at: serverTimestamp(),
  };
  const restore = writeBatch(admin);
  restore.update(recordRef, {
    archivedAt: null, archivedBy: null,
    archiveReason: restoreEvent.reason, archiveLogId: restoreRef.id,
  });
  restore.set(restoreRef, restoreEvent);
  await assertSucceeds(restore.commit());
  assert.equal((await getDoc(recordRef)).data().archivedAt, null);
});

test("archive is non-cascading and archived suppliers cannot receive new entries", async () => {
  const admin = db(ADMIN);
  const supplierRef = doc(admin, "suppliers", "T001");
  const eventRef = doc(admin, "archiveEvents", "archive-supplier");
  const event = {
    collection: "suppliers", documentId: "T001", action: "archive",
    reason: "Supplier account closed", actor: ADMIN, at: serverTimestamp(),
  };
  const batch = writeBatch(admin);
  batch.update(supplierRef, {
    archivedAt: serverTimestamp(), archivedBy: ADMIN,
    archiveReason: event.reason, archiveLogId: eventRef.id,
  });
  batch.set(eventRef, event);
  await assertSucceeds(batch.commit());
  await assertSucceeds(getDoc(doc(admin, "teaCollections", "delivery-1")));
  await assertSucceeds(getDoc(doc(admin, "ledgerEntries", "payment-1")));
  await assertFails(setDoc(doc(admin, "teaCollections", "new-delivery"), {
    supplierId: "T001", date: "2026-11-21", weightKg: 2, createdAt: serverTimestamp(),
  }));
});

test("correction and payment histories remain admin-readable and append-only", async () => {
  const admin = db(ADMIN);
  const requestRef = doc(admin, "correctionRequests", "delivery-1");
  const correctionRef = doc(admin, "collectionCorrections", "delivery-1");
  const request = {
    supplierId: "T001", originalWeightKg: 100, correctedWeightKg: 110,
    reason: "Scale read again", status: "pending", requestedBy: ADMIN,
    requestedAt: serverTimestamp(), reviewedBy: null, reviewedAt: null, reviewNote: "",
  };
  await assertSucceeds(setDoc(requestRef, request));
  const batch = writeBatch(admin);
  batch.update(requestRef, {
    status: "approved", reviewedBy: ADMIN, reviewedAt: serverTimestamp(),
    reviewNote: "Verified with scale ticket",
  });
  batch.set(correctionRef, {
    supplierId: "T001", originalWeightKg: 100, correctedWeightKg: 110,
    reason: request.reason, correctedBy: ADMIN, correctedAt: serverTimestamp(),
  });
  await assertSucceeds(batch.commit());
  await assertFails(updateDoc(correctionRef, { correctedWeightKg: 120 }));
  await assertSucceeds(getDoc(doc(admin, "ledgerEntries", "payment-1")));
  await assertFails(updateDoc(doc(admin, "ledgerEntries", "payment-1"), { amountMinor: 1 }));
});

test("invalid dates, amounts, and malformed audit records are rejected", async () => {
  const admin = db(ADMIN);
  for (const date of ["2026-02-29", "2026-13-01", "2026-04-31"])
    await assertFails(setDoc(doc(admin, "teaCollections", `bad-${date}`), {
      supplierId: "T001", date, weightKg: 10, createdAt: serverTimestamp(),
    }));
  await assertFails(setDoc(doc(admin, "ledgerEntries", "bad-payment"), {
    supplierId: "T001", month: "2026-11", type: "payment", amountMinor: -1,
    date: "2026-11-20", note: "Bad", createdBy: ADMIN, createdAt: serverTimestamp(),
  }));
  await assertFails(setDoc(doc(admin, "archiveEvents", "bad-event"), {
    collection: "suppliers", documentId: "T001", action: "archive",
    reason: "No actor", actor: "spoofed", at: serverTimestamp(),
  }));
});
