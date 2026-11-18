# TeaCollect

A React + Firebase workspace for tea factories, with shadcn/ui controls and React Bits animation.

## Local development

```sh
npm install
npm run dev
```

Keep the existing Firebase environment values in `.env.local`. No deployment is needed to preview the UI.

```sh
npm run build
npm run test:ui
npm run test:unit
npm run test:rules
```

UI tests use your installed Chrome browser and replace Firebase modules with browser-local fixtures. They do not connect to production data. Screenshots are written to the ignored `test-results/` directory. To use a different installed browser, change `channel` in `playwright.config.js`.

## Interfaces

- Sign-in with password visibility, recovery feedback, light/dark mode, and responsive layouts.
- Admin overview with live totals, seven-day collection activity, and recent deliveries.
- Searchable supplier directory with registration and edit dialogs.
- Collection entry, searchable ledger, correction requests, and admin approval/rejection history.
- Monthly and individual supplier reports with Excel/PDF downloads and correction-aware totals.
- Member account screen with profile, workspace access status, and password reset.
- Supplier workspace with personal deliveries, earnings, ledger history, PDF statements, and correction requests.
- Admin monthly rates, advances, deductions, payment tracking, and supplier balances.
- Account linking for existing supplier/staff sign-ins.

The existing factory admin UID is preserved. Admin-controlled `users/{uid}` profiles now grant supplier or staff access, enforced by Firestore rules. Suppliers query their own linked records; staff can record deliveries and request corrections. Finance, approvals, and access management remain admin-only. See [feature setup and accounting conventions](docs/FEATURE_SETUP.md) before live use. Firestore rules were deployed to `teacollect-9cd65` on 16 November 2026 after all nine emulator rules tests passed, to resolve correction-request permission errors. Indexes were not deployed in that release. Existing approved corrections remain effective without migration.

## UI source

- `src/components/ui/`: official shadcn components; configured through `components.json`.
- `src/components/Workspace.jsx`: admin presentation; existing data and export logic remain in `src/App.jsx`.
- `src/components/AccountHome.jsx`: member account interface.
- `src/components/SupplierDashboard.jsx`: linked supplier workspace.
- `src/components/features/`: rates/payments, review, and account linking.
- `src/lib/settlements.js`: shared integer-currency calculations.
- `src/components/react-bits/`: official FadeContent and CountUp sources with the upstream license retained. Both honor reduced motion.
- `src/index.css`: Tailwind integration and theme tokens.
- `src/App.css`: application layout and responsive styles.

The application redesign remains local. The Firestore rules deployment above updates live access permissions; it does not modify delivery or payment records or publish the application build.
