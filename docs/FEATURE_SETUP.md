# TeaCollect operations and data history

## Single administrator

Only Firebase Authentication UID `iOp6gNmStvXnX7IHCbyBkml74AE2` can enter the business UI or access Firestore. The client checks this UID before mounting the workspace. Firestore Rules independently gate every business collection by the same UID; role profiles do not grant access. Unauthenticated and all other authenticated users are denied reads and writes. Legacy `users` and account-link documents are left untouched in Firestore and are no longer used by the application.

Do not delete or replace the existing administrator account. To grant the authorized administrator access, sign in with that existing account. The access restriction applies even if an old supplier or staff account remains enabled in Firebase Authentication.

## Archive behavior

The **Archive & history** screen supports suppliers, original collection records, and payment/ledger entries. Each archive or restore requires a 3–500 character reason and writes the record change plus an immutable `archiveEvents` document in one Firestore batch. Rules reject an archive state change unless its matching event is present in that same atomic write. Hard deletion is denied.

- Archived collection records are excluded from dashboard totals, monthly and supplier reports, and Excel/PDF exports. Their original data and correction request/approval history remain stored and available to the administrator.
- Archived ledger entries are excluded from settlement balances and active ledger history. The archive screen retains their details and audit history.
- Archiving a supplier prevents new collections and ledger entries for it. It does not archive linked collections or payments; those records remain available to reporting and settlement. Reports continue to include archived suppliers so historic totals remain attributable.
- Correction requests, approved corrections, monthly rates, and payment-month locks are not archivable in this interface. This preserves the correction and payment chain of evidence and avoids silently changing settled amounts.
- No archive action cascades to linked documents.

## Collections, corrections, and settlement conventions

- One factory-wide LKR rate applies per calendar month. The first payment locks that rate. Payments, advances, and deductions remain append-only; use a separate corrective ledger entry when a financial adjustment is required.
- Gross earnings use approved final kilograms and integer minor-unit rates. Weights normalize to the nearest gram and monthly gross rounds once, half up.
- A correction request does not change totals while pending. Approval writes the immutable correction and review decision atomically. Rejection records the review without changing the original collection.
- Archived deliveries and ledger entries are filtered by the shared settlement calculation as well as by the live application queries, so exports and balance views use the same active set.

## Verification and release

```sh
npm run test:rules
npm run test:unit
npm run lint
npm run build
```

Rules tests run against the Firestore emulator using `demo-teacollect`; they do not access production data. After reviewing the updated rules and test results, deploy rules only to the existing project:

```sh
npx firebase deploy --project teacollect-9cd65 --only firestore:rules
```

The production website is on Netlify. Deploy the UI through its existing Netlify workflow; do not deploy Firebase Hosting. Netlify security headers are configured in `netlify.toml`.
