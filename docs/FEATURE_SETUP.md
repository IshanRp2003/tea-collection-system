# Supplier dashboards, payments, and correction approvals

## Enable live use

1. Review `firestore.rules`, `firestore.indexes.json`, and these conventions. The application and rules preserve the existing factory admin UID.
2. Deploy the rules/indexes to the intended project as a separate release step (not performed by this implementation):

   ```sh
   npx firebase deploy --project YOUR_PROJECT_ID --only "firestore:rules,firestore:indexes"
   ```

3. Release the matching application build through your usual hosting workflow. Do not deploy these rules alongside an older app: direct correction creation now requires an approved request in the same atomic write.
4. Create any required sign-in accounts using your existing Firebase Authentication administration process. This app does not create sign-ins or send invitations.
5. In admin **Account access**, enter the existing Firebase Authentication UID and select **Supplier** plus its supplier ID, or **Staff**. **Remove workspace access** revokes access without deleting history or sign-in accounts. Verify the account identity before linking.
6. Set the month's LKR rate in **Rates & payments** before recording the first payment.

## Payment conventions

- One factory-wide LKR rate per calendar month; no supplier-specific or grade-specific pricing.
- Each entry belongs to an explicitly selected settlement month. The actual transaction date may differ, allowing December payments against November deliveries.
- Gross earnings = approved final kilograms for the month × monthly rate.
- Net payable before payments = gross earnings − advances − deductions.
- Remaining balance = net payable − payments already made. Never record the same advance as both an advance and a payment.
- Weights normalize to the nearest gram for settlements. Rates and amounts are integer LKR minor units. Gross earnings round once, half up, to the nearest minor unit after monthly weight aggregation.
- No rate means **Awaiting rate**, not zero earnings. Advances/deductions can precede a rate; payments cannot.
- The first payment locks the factory-wide rate for the month, including other suppliers. Earlier rate changes recalculate the statement. Approved weight corrections after payment can still change balances; the screens and PDF disclose this.
- Balances do not roll forward automatically. Negative balances remain visible as credits/overpayments.
- Entries cannot be edited/deleted. Amount, type, reference/reason, date, month, recorder UID, and timestamp remain in history. Financial reversals, taxes, bank transfers, and automatic payouts are outside this version.
- An entry form retains its generated document ID across retries. A deliberately reopened form is a new entry: check the ledger before re-entering a payment after an uncertain result.

## Correction workflow

1. Supplier (own delivery), staff, or admin submits a proposed weight and reason.
2. While pending, reports and earnings retain the existing effective weight.
3. Admin approves or rejects with a review note. Approval writes the immutable correction and review decision in one transaction. Rejection writes only the decision.
4. Only approved corrections affect totals. Original deliveries and finalized decisions cannot be edited/deleted.

There is one request per delivery. Rejected requests remain visible; further disputes require administrator follow-up. Legacy approved corrections remain effective and cannot receive another request. Requester/reviewer UIDs, server timestamps, and review notes remain in stored history.

## Local verification

```sh
npm run test:unit
npm run test:rules
npm run test:ui
npm run build
```

Rules tests require Java 21+ and download/start Firestore's emulator on first use. They always target `demo-teacollect` and seed only emulated data. Browser tests replace Firebase with local fixtures. No real accounts, rates, payments, corrections, or access profiles are created by these tests.

## Data model

| Collection                             | Purpose                                                                                                                                                   |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `users/{uid}`                          | Admin-controlled role (`supplier`, `staff`, `disabled`), supplier ID, updater and timestamp                                                               |
| `correctionRequests/{collectionId}`    | Original/proposed weight, reason, requester, pending/approved/rejected status, review note, reviewer and timestamps                                       |
| `collectionCorrections/{collectionId}` | Existing immutable approved-correction format, one per delivery                                                                                           |
| `monthlyRates/{YYYY-MM}`               | Rate in minor units, LKR currency, updater and timestamp                                                                                                  |
| `paymentMonths/{YYYY-MM}`              | Immutable first-payment rate lock and recorder/timestamp                                                                                                  |
| `ledgerEntries/{uuid}`                 | Supplier, settlement month, advance/deduction/payment type, positive integer amount in minor units, actual date, reference/reason, recorder and timestamp |
