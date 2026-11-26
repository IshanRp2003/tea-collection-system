# TeaCollect

A React + Firebase application for tea collection, supplier records, monthly reports, and payment history.

## Local development

```sh
npm install
npm run dev
```

Keep the existing Firebase environment values in `.env.local`. The live website is hosted on Netlify. Firebase Hosting is not the web deployment target.

## Access model

Only the configured administrator UID (`iOp6gNmStvXnX7IHCbyBkml74AE2`) can enter the business workspace. Firestore Security Rules independently deny all reads and writes by anonymous and other authenticated accounts. Legacy user-role documents and business records are preserved; roles no longer grant access.

Supplier, original collection, and ledger records can be archived and restored from **Archive & history**. Each action requires a reason and atomically writes an immutable audit event. Archived deliveries and ledger entries are excluded from active totals and exports. Archiving a supplier does not cascade to linked history; linked records remain available to reports and payments, and the archived supplier is unavailable for new transactions. Correction requests, approved corrections, monthly rates, and payment locks remain preserved.

## Checks

```sh
npm run test:rules
npm run test:unit
npm run lint
npm run build
```

Rules tests use the Firestore emulator and `demo-teacollect`. Browser UI tests use local Firebase fixtures. Do not deploy Firebase Hosting. Deploy the updated Firestore Rules to the existing Firebase project separately, and publish the built website through the existing Netlify workflow.

## Source map

- `src/components/Workspace.jsx`: administrator workspace and reports.
- `src/components/features/ArchiveManager.jsx`: archive, restore, and audit history.
- `src/lib/archiveRecords.js`: atomic archive transitions.
- `src/lib/settlements.js`: integer-currency calculations and active record filtering.
- `firestore.rules`: sole-UID access boundary and archive validation.
- `netlify.toml`: production security headers for the live hosting platform.
