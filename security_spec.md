# KharchNiti Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Default-Deny Baseline:** Every unspecified Firestore path is denied by default (`allow read, write: if false`).
2. **Verified Identity Gate:** Only authenticated users with either a verified Google email (`email_verified == true`) or a verified SMS phone number (`phone_number` present and length >= 8) can read or write their own data.
3. **Owner Isolation & PII Split:**
   - `/users/{userId}` holds only preferences (`displayName`, `monthlyBudget`, `theme`, timestamps) and is strictly accessible only when `request.auth.uid == userId`.
   - `/users/{userId}/private/contact` isolates PII (`email`, `phoneNumber`, `authProvider`) and is strictly accessible only when `request.auth.uid == userId`.
   - `/users/{userId}/expenses/{expenseId}` requires `userId == request.auth.uid` on both the path wildcard and `resource.data.userId` / `request.resource.data.userId`, plus parent `/users/{userId}` existence on writes (`exists` or `existsAfter`).
4. **Immutable Ownership & Timestamps:** `userId` and `createdAt` can never change on update. `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
5. **Strict Schema & Bounds:** Exact allowed keys (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update), positive numeric bounds (`amount` in `(0, 10000000]`, `monthlyBudget` in `[1, 100000000]`), enum checks on `category`, `paymentMode`, `theme`, `authProvider`, and regex/size guards on all IDs and `dateTime`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return `PERMISSION_DENIED`)
1. **Unauthenticated read/write:** Anonymous client reads `/users/alice/expenses/exp-1` or writes `/users/alice`.
2. **Cross-user expense read:** Verified user `bob` reads `/users/alice/expenses/exp-1`.
3. **Cross-user PII leak:** Verified user `bob` reads `/users/alice/private/contact`.
4. **Identity spoofing on create:** Verified user `bob` creates `/users/bob/expenses/exp-1` with `userId: "alice"`.
5. **Ghost / shadow field injection:** User `alice` creates expense with extra field `isAdmin: true`.
6. **Negative / zero amount poisoning:** User `alice` creates expense with `amount: -500` or `amount: 0`.
7. **Oversized note / ID poisoning:** User `alice` creates expense with 1.5KB document ID or 500-char `note`.
8. **Invalid category / paymentMode enum:** User `alice` writes `category: "Crypto"` or `paymentMode: "Gold"`.
9. **Spoofed timestamp:** User `alice` creates expense with client-supplied `createdAt` instead of `request.time`.
10. **Immutable field tampering:** User `alice` updates `userId` or `createdAt` on an existing expense.
11. **Unverified email spoofing:** Signed-in user with `email_verified: false` and no `phone_number` attempts to write `/users/u1`.
12. **Orphaned expense write:** User `alice` creates `/users/alice/expenses/exp-1` before `/users/alice` exists (outside an atomic batch).
