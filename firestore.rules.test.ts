import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Static verification tests covering the "Dirty Dozen" invariants from security_spec.md
 * against the production firestore.rules file.
 */
const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const rules = fs.readFileSync(rulesPath, 'utf8');

function runTests() {
  // 1. Default-deny safety net
  assert.match(rules, /match \/\{document=\*\*\}[\s\S]*?allow read, write: if false;/);

  // 2. Rules version 2
  assert.match(rules, /^rules_version = '2';/m);

  // 3. Verified identity gate (Google email_verified OR verified SMS phone_number)
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
  assert.match(rules, /request\.auth\.token\.phone_number is string/);

  // 4. PII isolation (private/contact readable only by owner, list denied)
  assert.match(rules, /match \/private\/\{docId\}[\s\S]*?allow get: if isValidId\(userId\) && docId == 'contact' && isOwner\(userId\);/);
  assert.match(rules, /match \/private\/\{docId\}[\s\S]*?allow list: if false;/);

  // 5. Secure list query enforcement on expenses
  assert.match(rules, /match \/expenses\/\{expenseId\}[\s\S]*?allow list: if isOwner\(userId\) && existing\(\)\.userId == request\.auth\.uid;/);

  // 6. Strict key checks & ghost field prevention
  assert.match(rules, /incoming\(\)\.keys\(\)\.hasAll\(\['userId', 'amount', 'category', 'paymentMode', 'dateTime', 'note', 'isSample', 'createdAt', 'updatedAt'\]\)/);
  assert.match(rules, /incoming\(\)\.keys\(\)\.hasOnly\(\['userId', 'amount', 'category', 'paymentMode', 'dateTime', 'note', 'isSample', 'createdAt', 'updatedAt'\]\)/);

  // 7. Numeric bounds (no negative/zero amounts)
  assert.match(rules, /data\.amount > 0/);
  assert.match(rules, /data\.amount <= 10000000/);

  // 8. ID and note size poisoning guards
  assert.match(rules, /id\.size\(\) <= 128/);
  assert.match(rules, /data\.note\.size\(\) <= 120/);

  // 9. Strict category & paymentMode enums
  assert.match(rules, /data\.category in \['Food', 'Travel', 'Shopping', 'Bills', 'Health', 'Entertainment', 'Other'\]/);
  assert.match(rules, /data\.paymentMode in \['UPI', 'Cash', 'Card', 'Bank'\]/);

  // 10. Server timestamp integrity
  assert.match(rules, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rules, /incoming\(\)\.updatedAt == request\.time/);

  // 11. Immutability on updates
  assert.match(rules, /incoming\(\)\.userId == existing\(\)\.userId/);
  assert.match(rules, /incoming\(\)\.createdAt == existing\(\)\.createdAt/);

  // 12. Parent existence gate on expense create/update
  assert.match(rules, /existsAfter\(\/databases\/\$\(database\)\/documents\/users\/\$\(userId\)\)/);

  // 13. Allowed auth providers include Google, Email/Password, and Phone
  assert.match(rules, /data\.authProvider in \['google', 'password', 'phone'\]/);

  console.log('All 13 KharchNiti Firestore security rule invariants verified.');
}

runTests();
