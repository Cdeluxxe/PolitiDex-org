# Paste guide: Firestore rules

The rules live in the Firebase Console, not in this repository. Merging or
deploying the site does not change them. Publish `docs/firestore.rules` by hand.

1. Open Firebase Console > Firestore Database > Rules for project `politidex-979bd`.
2. Copy the current rules into a file and keep it, so you can restore them.
3. Replace the editor contents with all of `docs/firestore.rules`.
4. Click Publish.

Publish after the site deploy that adds `/api/shared-votes`, `/api/claims`
and `/api/submit-claim` is live. The new site code does not need the new rules
for shared votes or claims, because those go through the server either way.
The private account data (profile, ballot, favorites, location, teams, notes,
followed money trails) only starts working again after these rules are published.

What changes:

- `users/{uid}`, `users/{uid}/votes`, `users/{uid}/comments`, `userTeams/{uid}`
  and its `teams`, `userNotes/{uid}`, `followMoney/{uid}`: only the signed-in
  owner can read or write their own documents.
- `votes`, `claims`, `comments_v2`: browsers cannot read or write. The server does.
- `politicians`: still readable by everyone. Writes are limited to the signed-in
  curator account `cdeluxxe@gmail.com`. The comparison ignores case. The rule does not require a verified email,
  because that account uses email and password sign-in and its email is not
  verified. Before, any signed-in visitor could
  overwrite or delete any politician profile.

To undo, paste the saved copy back and publish.
