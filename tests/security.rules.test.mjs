import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { before, after, beforeEach, test } from "node:test";
import {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails,
} from "@firebase/rules-unit-testing";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  serverTimestamp,
} from "firebase/firestore";
const ADMIN = "iOp6gNmStvXnX7IHCbyBkml74AE2";
let env;
const db = (uid) => env.authenticatedContext(uid).firestore();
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
    const store = context.firestore(),
      batch = writeBatch(store);
    for (const id of ["T001", "T002"])
      batch.set(doc(store, "suppliers", id), {
        id,
        name: id,
        phone: "",
        address: "",
      });
    batch.set(doc(store, "users", "supplier-1"), {
      role: "supplier",
      supplierId: "T001",
    });
    batch.set(doc(store, "users", "supplier-2"), {
      role: "supplier",
      supplierId: "T002",
    });
    batch.set(doc(store, "users", "staff-1"), {
      role: "staff",
      supplierId: null,
    });
    for (const [id, supplierId] of [
      ["delivery-1", "T001"],
      ["delivery-2", "T002"],
    ])
      batch.set(doc(store, "teaCollections", id), {
        supplierId,
        date: "2026-11-01",
        weightKg: 100,
        createdAt: serverTimestamp(),
      });
    await batch.commit();
  });
});
const pending = (uid = "supplier-1") => ({
  supplierId: "T001",
  originalWeightKg: 100,
  correctedWeightKg: 110,
  reason: "Scale read again",
  status: "pending",
  requestedBy: uid,
  requestedAt: serverTimestamp(),
  reviewedBy: null,
  reviewedAt: null,
  reviewNote: "",
});
const correction = () => ({
  supplierId: "T001",
  originalWeightKg: 100,
  correctedWeightKg: 110,
  reason: "Scale read again",
  correctedBy: ADMIN,
  correctedAt: serverTimestamp(),
});
const rate = () => ({
  month: "2026-11",
  rateMinor: 25000,
  currency: "LKR",
  updatedBy: ADMIN,
  updatedAt: serverTimestamp(),
});
const ledger = (type = "advance") => ({
  supplierId: "T001",
  month: "2026-11",
  type,
  amountMinor: 50000,
  date: "2026-11-13",
  note: "Bank reference 123",
  createdBy: ADMIN,
  createdAt: serverTimestamp(),
});
test("suppliers can read only their own profile, supplier, and constrained delivery query", async () => {
  const store = db("supplier-1");
  await assertSucceeds(getDoc(doc(store, "users", "supplier-1")));
  await assertSucceeds(getDoc(doc(store, "suppliers", "T001")));
  await assertFails(getDoc(doc(store, "suppliers", "T002")));
  await assertFails(getDoc(doc(store, "users", "supplier-2")));
  await assertSucceeds(
    getDocs(
      query(
        collection(store, "teaCollections"),
        where("supplierId", "==", "T001"),
      ),
    ),
  );
  await assertFails(getDocs(collection(store, "teaCollections")));
  await assertFails(getDoc(doc(store, "teaCollections", "delivery-2")));
});
test("users cannot self-link or elevate their role; admin can link and disable accounts", async () => {
  const profile = {
    role: "staff",
    supplierId: null,
    updatedBy: "supplier-1",
    updatedAt: serverTimestamp(),
  };
  await assertFails(
    setDoc(doc(db("supplier-1"), "users", "supplier-1"), profile),
  );
  await assertSucceeds(
    setDoc(doc(db(ADMIN), "users", "new-user"), {
      ...profile,
      role: "supplier",
      supplierId: "T001",
      updatedBy: ADMIN,
    }),
  );
  await assertFails(
    setDoc(doc(db(ADMIN), "users", "bad-user"), {
      ...profile,
      role: "supplier",
      supplierId: "missing",
      updatedBy: ADMIN,
    }),
  );
  await assertSucceeds(
    setDoc(doc(db(ADMIN), "users", "supplier-1"), {
      ...profile,
      role: "disabled",
      updatedBy: ADMIN,
    }),
  );
  await assertFails(getDoc(doc(db("supplier-1"), "suppliers", "T001")));
});
test("supplier can request only an owned unchanged delivery; cannot preapprove or edit the request", async () => {
  const store = db("supplier-1");
  await assertSucceeds(getDoc(doc(store, "correctionRequests", "delivery-1")));
  await assertSucceeds(
    getDoc(doc(store, "collectionCorrections", "delivery-1")),
  );
  await assertFails(
    setDoc(doc(store, "correctionRequests", "delivery-2"), pending()),
  );
  await assertFails(
    setDoc(doc(store, "correctionRequests", "delivery-1"), {
      ...pending(),
      status: "approved",
    }),
  );
  await assertFails(
    setDoc(doc(store, "correctionRequests", "delivery-1"), {
      ...pending(),
      originalWeightKg: 99,
    }),
  );
  await assertSucceeds(
    setDoc(doc(store, "correctionRequests", "delivery-1"), pending()),
  );
  await assertFails(
    updateDoc(doc(store, "correctionRequests", "delivery-1"), {
      reason: "Changed reason",
    }),
  );
  await assertFails(
    setDoc(doc(store, "collectionCorrections", "delivery-1"), correction()),
  );
});
test("staff can record deliveries and request corrections but cannot approve or access finance", async () => {
  const store = db("staff-1");
  await assertSucceeds(getDocs(collection(store, "suppliers")));
  await assertSucceeds(
    setDoc(doc(store, "teaCollections", "new-delivery"), {
      supplierId: "T001",
      date: "2026-11-13",
      weightKg: 42,
      createdAt: serverTimestamp(),
    }),
  );
  await assertSucceeds(
    setDoc(doc(store, "correctionRequests", "delivery-1"), pending("staff-1")),
  );
  await assertFails(
    updateDoc(doc(store, "correctionRequests", "delivery-1"), {
      status: "approved",
      reviewedBy: "staff-1",
      reviewedAt: serverTimestamp(),
      reviewNote: "Approved by staff",
    }),
  );
  await assertFails(setDoc(doc(store, "ledgerEntries", "entry"), ledger()));
  await assertFails(getDocs(collection(store, "ledgerEntries")));
  await assertFails(setDoc(doc(store, "monthlyRates", "2026-11"), rate()));
});
test("approval requires the matching correction in the same atomic write; final decisions are immutable", async () => {
  await setDoc(
    doc(db("supplier-1"), "correctionRequests", "delivery-1"),
    pending(),
  );
  const store = db(ADMIN),
    requestRef = doc(store, "correctionRequests", "delivery-1"),
    correctionRef = doc(store, "collectionCorrections", "delivery-1");
  const decision = {
    status: "approved",
    reviewedBy: ADMIN,
    reviewedAt: serverTimestamp(),
    reviewNote: "Verified with weighbridge",
  };
  await assertFails(updateDoc(requestRef, decision));
  await assertFails(setDoc(correctionRef, correction()));
  const mismatch = writeBatch(store);
  mismatch.update(requestRef, decision);
  mismatch.set(correctionRef, { ...correction(), correctedWeightKg: 120 });
  await assertFails(mismatch.commit());
  const batch = writeBatch(store);
  batch.update(requestRef, decision);
  batch.set(correctionRef, correction());
  await assertSucceeds(batch.commit());
  await assertFails(updateDoc(requestRef, { status: "rejected" }));
  await assertFails(updateDoc(correctionRef, { correctedWeightKg: 999 }));
  await assertSucceeds(
    getDoc(doc(db("supplier-1"), "collectionCorrections", "delivery-1")),
  );
  await assertFails(
    getDoc(doc(db("supplier-2"), "collectionCorrections", "delivery-1")),
  );
});
test("rejection preserves the original delivery and does not permit a correction to be inserted", async () => {
  await setDoc(
    doc(db("supplier-1"), "correctionRequests", "delivery-1"),
    pending(),
  );
  await assertSucceeds(
    updateDoc(doc(db(ADMIN), "correctionRequests", "delivery-1"), {
      status: "rejected",
      reviewedBy: ADMIN,
      reviewedAt: serverTimestamp(),
      reviewNote: "Original scale record verified",
    }),
  );
  await assertFails(
    setDoc(doc(db(ADMIN), "collectionCorrections", "delivery-1"), correction()),
  );
  await assertFails(
    updateDoc(doc(db(ADMIN), "teaCollections", "delivery-1"), {
      weightKg: 110,
    }),
  );
});
test("payments require a rate lock; the first payment locks rate; ledger entries are immutable and supplier-scoped", async () => {
  const store = db(ADMIN);
  await assertSucceeds(
    setDoc(doc(store, "ledgerEntries", "advance"), ledger()),
  );
  await assertFails(
    setDoc(doc(store, "ledgerEntries", "bad-payment"), ledger("payment")),
  );
  await assertSucceeds(setDoc(doc(store, "monthlyRates", "2026-11"), rate()));
  const inconsistentLock=writeBatch(store);
  inconsistentLock.update(doc(store,'monthlyRates','2026-11'),{rateMinor:30000,updatedAt:serverTimestamp()});
  inconsistentLock.set(doc(store,'paymentMonths','2026-11'),{month:'2026-11',rateMinor:25000,lockedBy:ADMIN,lockedAt:serverTimestamp()});
  inconsistentLock.set(doc(store,'ledgerEntries','inconsistent-payment'),ledger('payment'));
  await assertFails(inconsistentLock.commit());
  const batch = writeBatch(store);
  batch.set(doc(store, "paymentMonths", "2026-11"), {
    month: "2026-11",
    rateMinor: 25000,
    lockedBy: ADMIN,
    lockedAt: serverTimestamp(),
  });
  batch.set(doc(store, "ledgerEntries", "payment"), ledger("payment"));
  await assertSucceeds(batch.commit());
  await assertFails(
    updateDoc(doc(store, "monthlyRates", "2026-11"), {
      rateMinor: 99999,
      updatedAt: serverTimestamp(),
    }),
  );
  await assertFails(
    updateDoc(doc(store, "ledgerEntries", "payment"), { amountMinor: 1 }),
  );
  await assertFails(deleteDoc(doc(store, "ledgerEntries", "payment")));
  await assertSucceeds(
    getDocs(
      query(
        collection(db("supplier-1"), "ledgerEntries"),
        where("supplierId", "==", "T001"),
      ),
    ),
  );
  await assertFails(getDocs(collection(db("supplier-1"), "ledgerEntries")));
  const ownMonth=await assertSucceeds(getDocs(query(collection(db('supplier-1'),'ledgerEntries'),where('supplierId','==','T001'),where('month','==','2026-11'))));
  assert.equal(ownMonth.size,2);
  await assertFails(getDoc(doc(db("supplier-2"), "ledgerEntries", "payment")));
});
test("invalid money, month and identity fields are rejected even for admin", async () => {
  const store = db(ADMIN);
  for (const amountMinor of [-1, 0, 1.5, 100000000001])
    await assertFails(
      setDoc(doc(store, "ledgerEntries", "bad"), { ...ledger(), amountMinor }),
    );
  await assertFails(
    setDoc(doc(store, "monthlyRates", "2026-13"), {
      ...rate(),
      month: "2026-13",
    }),
  );
  await assertFails(
    setDoc(doc(store, "ledgerEntries", "bad"), {
      ...ledger(),
      createdBy: "spoofed",
    }),
  );
});
test("unlinked and anonymous users have no factory data access", async () => {
  await assertFails(getDocs(collection(db("unlinked"), "teaCollections")));
  await assertFails(
    getDoc(doc(env.unauthenticatedContext().firestore(), "suppliers", "T001")),
  );
});
