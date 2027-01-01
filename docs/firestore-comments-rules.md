# Firestore rules for the older chat and politician comments

The evidence-room chat and the older politician comments submit through
POST /api/legacy-comments. The server applies the shared content filter and
writes accepted messages to the Firestore collection comments_v2 using
FIREBASE_SERVICE_ACCOUNT. Admin writes bypass Firestore security rules.
Deploy previews, which do not have that production-only credential, store
filtered messages in the Netlify Database table pdx_legacy_comments.

The live Firestore rules are managed in the Firebase Console and are not stored
in this repository. Committing this change does not publish a change to those rules.

After this change is deployed to production:

1. Copy the current rules from Firebase Console > Firestore Database > Rules
   into a local file, for example current.rules.
2. Run:
   node scripts/tighten-firestore-comment-rules.mjs current.rules updated.rules
3. Review updated.rules and publish it in the Firebase Console.

The script keeps the existing read conditions and all other collections.
Browsers can no longer create or delete comments_v2 documents. They can still
change only the numeric likes and dislikes counters, by one at a time, for
existing Firestore messages.

If the current rules grant writes through a broader wildcard, the script stops.
Firestore allows an operation if any matching rule allows it, so that broader
rule must be narrowed before comments_v2 can be protected.
