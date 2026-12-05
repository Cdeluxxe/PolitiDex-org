# Issue keys — when to add one, and how

An **issue key** is one entry in `ISSUE_MAP`: a label, a one-line position (the
"chip"), keywords, and a place under exactly one of the 13 core families
(`CORE_NATIONAL_ISSUES.md`). Stances, votes and scores are all tied to a key. A
key may name **one parent** key (`parent:`) when it is a narrower version of a
broader one (for example `great_salt_lake` under `water`). The parent must sit in
the same family and have no parent of its own.

This page says when a new key is justified, when a parent is the better answer, when
to refuse, and what to do to add one. It is the written version of the rules the
earlier key passes used (`db/vr-issue-key-proposals.md`).

## Where the generator's suggestions show up

`/admin` → **Generator suggestions** → **New keys**. While the crawler reads a page
(`netlify/lib/unplaced-topic.mjs`), it notes a sentence where the politician says
"I support / oppose / fight to end …" something that **no key's words touch**. Each
row of the list is one *suggested key*, ranked by how many pages it came from:

- how many pages and how many politicians,
- a suggested family and parent, and the closest existing key,
- one example sentence, up to 3 example links, and a **Draft key** checklist,
- a **Shipped** mark once the key exists in the register.

How far to trust a row:

- It is a **suggestion for a person**. It is log-only: it is never a stance, never a
  score, and it is never written to the Evidence Locker or any live store.
- The key name is just the topic's last few words. Rename it to something plain.
- Person names, procedural vote words, leftover verbs, and fragments are not
  listed. A sentence that already fits an existing key (for example elections,
  education, or aviation) is mapped there or dropped instead of proposing a new
  key. Already-logged junk rows are hidden in this view by the same filter.
- The family says where it came from. "From the closest key" is a fair guess.
  "From the page topic" is weak: the page was filed under a topic and the new
  subject may belong somewhere else. Check it.
- It only reads speech in the politician's own voice, so it finds **stances**. It does
  not yet count **bills** that fit no key (see "Future step" below).

## When a new key is justified

All four must be true.

1. **It keeps coming up.** At least 3 different politicians, on different pages, or a
   bill subject that returns across sessions. One person or one bill is not a key.
   (The New keys list marks 3 or more politicians "Recurring".)
2. **The direction is clear.** People can plainly support or oppose it. Use the key's
   `chip` to say which side "support" is. A topic with no side needs a `noPole` key,
   and that is rare. Say why.
3. **It has an edge.** You can write one sentence that says what is in and what is out,
   and it does not blur into a nearby key. Put that sentence in the `SCOPE` comment above
   the entry, with the `POLARITY` line, like the existing keys.
4. **It fits one family.** If it needs two, it is probably two keys, or it belongs under a
   parent.

The recurrence, polarity and boundary tests are the ones the Utah passes used to turn
down `family_parental_rights`, `disability_rights` and `road_safety_nonmotorized`.

## When to use a parent instead

Use `parent:` when the new topic is a narrower version of an existing key **and
points the same direction**: supporting the new topic would also count as supporting
the parent. A stance on the child with no votes of its own is tested against the
parent's votes (`test-issue-parent-fallback.mjs`). Check:

- same family, one level only (the parent has no parent),
- "support" on the child means "support" on the parent. If it can point the other way,
  it is not a child. Make it a separate key.

## When to refuse

Write it down and leave it out when:

- it is one person, one bill, or one local item (a county ballot item, a one-off bill),
- the direction is unclear, or the bill does both at once (repeals and adds),
- the fit is only a slogan ("America first" on a bill that does not say so),
- it is a bill name or a person's name, not a topic,
- an existing key already covers it. Add keywords to that key instead.

Record the decision in the style of `db/vr-issue-key-proposals.md` (applied or refused, and
why). A refusal is a decision. Re-opening one needs **new bills or pages**, not a new
argument.

## Add-a-key checklist

Work down in order. Each step names the file and the test that catches a miss.

1. **Define it** in `ISSUE_MAP`: `label` (with emoji), `chip`, `cat`, `keywords`, optional
   `parent:`, and a `SCOPE` / `POLARITY` comment. Only add `lean` where the nearby keys do.
2. **Both copies.** `ISSUE_MAP` lives in `alignment-tool.js` **and** `issue-map.js`. They must
   be byte-identical (`test-person-shell.mjs`).
3. **One family.** Add the key to exactly one core's list in `CORE_NATIONAL_ISSUES` (both
   files) and to the table in `CORE_NATIONAL_ISSUES.md`. Its color comes from the family
   (`issue-colors.js`). Tests: `test-issue-family.mjs`, `test-issue-family-door.mjs`,
   `test-issue-colors.mjs`.
4. **Related issues.** Add its related pairs in `related-issues.js` (`test-related-issues.mjs`).
5. **Regenerate the lists.** Run `node scripts/gen-issue-keys.mjs`,
   `node scripts/gen-related-issue-keys.mjs` and `node scripts/gen-issue-core-categories.mjs`.
   They rewrite `db/issue-keys.json`, `netlify/lib/related-issue-keys.mjs` and
   `db/issue-core-categories.json`. Tests: `test-issue-key-integrity.mjs`,
   `test-primary-label-not-gate.mjs`, `test-raw-ingest-suggestions.mjs`.
6. **Give the scorer words.** Add its spec to `ISSUE_TOPIC_VOCAB` in
   `netlify/lib/stance-topic-vocab.mjs` (what counts as a mention, what supports, what
   opposes). Without a spec the scorer cannot see the topic at all. **This changes what a
   page can score, so it needs the owner's OK**, and the existing stance tests must pass
   unchanged.
7. **If it has a parent,** run `test-issue-parent-fallback.mjs` and confirm the direction.
8. **Re-tag old bills.** `vr-mapping-catchup` only offers bills that have **no** key mapping
   at all. A bill already mapped to an older or broader key will **not** pick up the new
   key by itself. In the same PR, find the already-mapped bills that fit and map them, as
   `20261010000000_vr_vocab_wave_v1` did. Review each one's direction (`support_meaning`).
   Say in the PR which bills were re-tagged.
9. **Decide about the Evidence Locker.** New crawls pick up the new key on their own: every
   page the crawler fetches is scored across all topics, so a re-fetched page can add a Locker
   item on the new key. A `RULES_VERSION` bump in `netlify/lib/stance-score-core.mjs` does
   **not** do that. The re-score pass (`netlify/lib/locker-rescore.mjs`, `rescoreItem`) re-reads
   each old item only under **its own topic** and drops every other topic's read, so it adds no
   item on a new key. What a bump does do is rewrite every clear Locker item to the new version,
   retire the ones whose page no longer reads, and recompute every touched politician's promoted
   stances. That is a scoring-rule change: **do it only with the owner's explicit OK, and not as
   a way to fill a new key.**
10. **Log it.** Add the decision to `db/vr-issue-key-proposals.md`. The New keys row shows
    **Shipped** once the key is in the register.

Parent links need none of the backfill: borrowing happens live when a score is figured, so
a new `parent:` works right away.

## What reads a key and what does not

| Thing | New key shows up |
| --- | --- |
| Crawler reads of stance pages | On the next pass (about every 2.5 days for the full roster, faster for focus lists), once step 6 is done |
| Old Evidence Locker items | When the crawler fetches the page again (a `RULES_VERSION` bump does not add new-key items; step 9) |
| Bills already mapped | Only after a re-tag (step 8) |
| Unmapped bills | Automatically, through the proposer and `vr-mapping-catchup` |
| Parent borrowing | Immediately |

## Future step: count bills that fit no key

The suggestions above come from stances. A matching count for bills (the proposer in
`netlify/lib/vr-issue-proposals.ts` finds no key at all) is not built yet. When it is, it
should feed the same New keys list, as log lines only, grouped by suggested key. Until then,
the curators' `_refused` lists (`db/vr-utah-*-bills-*.json`) are the only bill-side signal.
