/* ═══════════════════════════════════════════════════════════════════════
   PolitiDex Service Worker
   ────────────────────────────────────────────────────────────────────────
   Makes PolitiDex installable and offline-capable without changing any
   existing behaviour. The site is a single index.html plus a handful of
   static JS/CSS assets, so the strategy is deliberately simple:

     • APP SHELL  — index.html + the static JS/CSS/icons are precached on
                    install so the app boots with no network at all.
     • NAVIGATION — stale-while-revalidate: serve the cached shell INSTANTLY when
                    we have it (repeat visits skip re-downloading the large HTML
                    document) and refresh it in the background so the next load is
                    fresh; fall back to the network on first visit, then to a tiny
                    inline "you're offline" page. A shipped shell update reaches
                    users either on their next navigation (this cache was already
                    refreshed in the background) or via the registration's
                    reload-when-idle path in index.html — which, by design, never
                    fires on a first install and never interrupts an open modal or
                    a half-typed form.
     • STATIC     — stale-while-revalidate: serve instantly from cache and
                    refresh in the background, so repeat loads are fast and
                    self-healing.
     • API        — every /api/* (Netlify Functions) and /.netlify/* request
                    is NEVER intercepted or cached. Dynamic data stays live;
                    when offline these simply fail and the app's existing
                    offline handling (dirty-sync, cached catalog) takes over.

   Saved personal data (My Team, saved receipts/evidence) already lives in
   localStorage via PDXStore, so it is available offline the moment the shell
   loads — this worker just guarantees the shell itself loads offline.

   Bump CACHE_VERSION to ship a new shell; old SHELL caches are pruned on
   activate. The RUNTIME bucket is unversioned and survives every bump — it
   holds the offline packs, the person documents and the runtime assets.
   ═══════════════════════════════════════════════════════════════════════ */

'use strict';

// v57 — the mobile hero BRAND LOCKUP fix (the PX/LIVE badge no longer being
// display:none on any phone, plus the runtime audit that tops the hero's padding
// up from the measured bottom of .pdx-eye-row). Same reason as every bump in this
// comment's history, restated because it keeps being the reason the fix is
// reported as not shipped. This bump is part of the fix, not
// bookkeeping: navigations are stale-while-revalidate (handleNavigate below), so a
// phone with a warm shell cache is served the PREVIOUS index.html on a hard
// refresh and only gets the new one on the load after that. There is no
// shift-reload on a handset, so "hard refresh and the hero is still under the
// bar" is exactly what a shipped-but-not-yet-swapped shell looks like. Renaming
// the cache makes the shell cache empty on activate, so the first navigation
// after this worker takes control goes to the network and the fix is visible on
// the refresh that was supposed to show it.
// v59 — ONE BROWSE PATH. 🧭 Stances & Connections is unmounted (it was a second
// full issue browser over the same rows 🌳 All Issues by Topic lists), the tree
// gained an Order control, and the tree now answers to #pdxsec-stances. Bumped for
// the reason stated above: a phone holding the v58 shell is served the previous
// profiles-full.js and stance-tree.js on a hard refresh, which looks exactly like
// the second section never having been removed.
// v60 — WORD VS ACTION FOLDS ITS APPARATUS. The score argument stays open (the
// figure, the tally, what it measures, the term slice, the shape graph and the
// sentence that reads it); the score's own tabbed issue index and the whole of the
// machinery behind the number — basis table, sample rows, coverage ask, feed map,
// method note — sit behind two closed controls, so 🌳 All Issues by Topic is the
// next thing after the shape. Bumped because word-action.js, gaps.js and
// word-action.css all changed together: a phone holding v59 that picks up only one
// of the three gets a method block styled as a <details> that is no longer one.
// v61 — THE LETTERHEAD TALLY GETS A PUBLIC LINE AND A LANDING. The four formal
// counts beside Direction Match now route their tap through the page's own
// chrome-aware jump, so a bucket opened from the letterhead lands below the sticky
// section rail rather than under it; a counts-only public line sits under them,
// tagged Not in Direction Match. Bumped because consistency.js, word-action.js and
// word-action.css all changed together: a phone holding v60 that picks up only
// word-action.js calls a publicShape() its consistency.js does not export, and one
// that picks up only the CSS reserves space under a line that never renders.
// v62 — PROFILE IA MERGE. The topic tree became the gateway: it holds a stage of
// its own between the record summary and Word vs Action, and the flat "every issue
// on the formal record" list stopped being a wall above it and became a collapsed
// control under it. Bumped because profiles-full.js, profile-spine.js,
// profile-spine.css, word-action.js and consistency.js all changed together: a
// phone holding v61 that picks up only profiles-full.js emits an <!--PDXSP:explore-->
// sentinel its profile-spine.js has no stage for, and one that picks up only the
// markup renders the new disclosure with no .pdxfpi-flat rules to style it.
// v63 — THE TOPIC TREE ROOTS AT THE 13 CORE NATIONAL ISSUES. The tree now paints
// fully collapsed: the first screen is the core-issue map — one row per core the
// person has a tracked issue under, plus Other — and no issue row appears until a
// reader opens the core it is filed under. The auto-open branch is gone. Only
// stance-tree.js changed, so this bump is about the served file rather than a
// cross-file contract: a phone holding v62 keeps serving the cached tree and would
// go on expanding a branch nobody asked it to.
// v64 — THE EXECUTIVE LANE GETS A FORMAL SUMMARY OF ITS OWN. The slot above the
// topic tree is filled on the one profile that casts no votes: an inventory line
// (orders · signed laws · vetoes, only the classes on file), at most two standout
// issue chips, and one control into the tree. Four files moved together —
// exec-record.js now publishes the per-issue rows its own counting pass already
// made, exec-record-ui.js reads the class nouns from there instead of keeping a
// copy, consistency.js renders the block, and profiles-full.js mounts it ahead of
// the member strip and feeds the rail pill. A shell holding v63 would pair a new
// consistency.js with an exec-record.js that publishes no rows, so the summary
// would silently decline to mount.
// v69 — HONESTY PACK. Two surfaces stopped claiming more than the data carries.
// my-stances.js and alignment-tool.js no longer promise a record-backed reading
// for "every politician … wherever they appear" — 181 of 756 profiles publish a
// Direction Match and the rest fail closed, so the promise now names the floor.
// consistency.js grew one shared definition of "thin" (_stThinNote) that the
// composition line and the dossier door's accessible name both read, and one
// scope-comparison helper (_stExecScopeSplit) that names the current-term read on
// an exec row whose two scopes disagree. Presentation only — no score moved. The
// three files ship together: a shell holding v68 would pair the new consistency.js
// with the old copy, which is the exact inconsistency this pass exists to remove.
// v70 — THE RACE SHEET. A voter can now open one office on their ballot and see
// every candidate the roster knows for that seat side by side, ordered BY DEFAULT
// on how each one's formal record fits the positions the voter set — Direction
// Match stays on the sheet as an integrity read and never as the sort key. Two new
// files (race-sheet.js / race-sheet.css) plus four wired hosts: alignment-tool.js
// exports its vote-pack warmer and repaints an open sheet from _alignRefreshAll,
// and who-represents-me.js, voter-hub-location.js and ballot-breakdown.js each
// render the one "Compare field for this seat" entry. Nothing was scored twice:
// the sheet calls the shipped _calcAlignmentScore / _calcAlignmentBreakdown with a
// mode flag and adds no arithmetic. The bump matters because a shell holding v69
// would serve the new hosts (their entry helper returns '' with no sheet loaded,
// so the button silently never appears) or the new alignment-tool.js against no
// race-sheet.js at all — a feature that half-exists reads as a broken one.
// v71 — THE STAR IS A REAL CONTROL. My Stances' priority moved out of a <select>
// nobody found and into a visible one-tap High / Normal / Low group, and a star now
// actually propagates: setPriority calls the newly-exported window._alignRefreshAll,
// which repaints every alignment surface and, at its tail, an already-open race
// sheet. The bump matters because the halves ship in different files — a shell
// holding v70 would pair the new my-stances.js with an alignment-tool.js that never
// exported _alignRefreshAll (stars would set a weight nothing re-read, which is the
// exact bug this pass fixes) or the new race-sheet.js rank line with an old
// my-stances.js that cannot produce a star to justify it. my-stances.js and
// my-stances.css are not shell assets, so they arrive fresh on their own; the two
// that ARE precached, alignment-tool.js and race-sheet.js, both changed.
// v72 — THE SEAT SPINE. Every surface that lists a voter's seats now paints the
// same three-part strip under each one — team state, "Compare field for this seat",
// and (only for a visitor with no positions) one line saying how to rank the race —
// from a single new helper, window.pdxSeatStrip in race-sheet.js. The Voter Hub's
// seat block also stopped hiding itself when no location is set: it holds its place
// and asks for one, naming no officeholder, because with no location there is no
// honest answer to "who is my House member". The bump matters because the halves
// are split across the precache boundary: race-sheet.js and race-sheet.css (which
// own the helper and its styles) ARE shell assets, while who-represents-me.js,
// voter-hub-location.js and ballot-breakdown.js are not — a shell holding v71 would
// serve fresh hosts calling a pdxSeatStrip that does not exist yet (they fall back
// to the bare compare button, so the team chip and the stance line would silently
// never appear) or the new race-sheet.js styles against hosts that never render the
// strip. index.html and app.css also changed — the Door-2 spine line and the
// research-list handoff — and both are precached.
// v73 — SHARE THIS RACE / SHARE MY TEAM. A compared seat and a filled slate can
// now leave the device as a link that opens the same thing on arrival. The new
// ?race= address is parsed in share-links.js (PARAMS, hashFor, cleanedSearch) and
// opened in race-sheet.js (openFromHash, pinned candidate ids, the "opened from a
// shared link" note); the existing ?team= address kept its wire format and lost
// its location.pathname anchor. The bump matters because the halves are split
// across the precache boundary AGAIN, and this time in the direction that fails
// loudest: share-links.js and race-sheet.js ARE shell assets, ballot-breakdown.js
// and who-represents-me.js are not. A shell holding v72 would serve a fresh
// ballot-breakdown.js calling PDXShareLinks.team() against a share-links.js that
// has no team() — it falls back, so links still build, but the ?race= param would
// be neither stripped nor converted, and a shared race link would land on the
// front page with a stale query hanging off it. index.html and app.css also
// changed (import-banner seat rows, the shared-race landing mark) and both are
// precached.
// v74 — BALLOT SEAT PACK. Two shell assets moved for it. cmp-data.js gained the
// roster record for SD-24's officeholder, who held the seat in the ballot
// resolver with no record behind the id, so that field painted "no candidates on
// file" — a claim about the world, and a false one. race-sheet.js narrowed its
// officeholder-only line to fields whose one candidate actually IS the
// incumbent, so a lone challenger is no longer described as the sitting member.
// The bump matters because these two are the SAME fact seen from two sides: a
// shell holding v73 would serve the old cmp-data.js, SD-24 would resolve to a pid
// the roster still cannot find, and the field would read empty — or, with a fresh
// cmp-data.js against a stale race-sheet.js, the one person now on file would be
// announced as the officeholder without the check that says so. Both are
// precached, so neither half arrives alone. The mapping half of this pass is
// database-side (S. 2's border_security relation becomes primary) and ships
// through the migration, not the shell.
// v77 — THE COVERAGE INVENTORY AND THE CITABLE GAPS SECTION. A new shell asset,
// inventory.js, prints one line of counts beside the headline findings (formal acts
// and issues held, stated positions held and tested, gaps still open, when the file
// last grew) and gaps.js grew a named, linkable "What the record can't test yet"
// section at /p/<pid>#gaps. Bumped because eight files move together and every
// partial pickup is a visible half-feature: a phone holding v76 that takes only
// consistency.js loses the depth chip from the record strip and gets no inventory
// line in its place (the module it calls is not on the device); one that takes only
// profiles-full.js emits a gaps section whose gaps.js has no sectionHtml to render;
// one that takes only person-file.js maps a #gaps hash to an anchor no profile
// emits. Six of the eight are precached below (inventory.js, gaps.js,
// consistency.js, word-action.js, profile-card.js, profile-spine.js); the other two
// — person-file.js and profiles-full.js — are stale-while-revalidate RUNTIME_CACHE
// entries. Both cache names carry CACHE_VERSION, so this rename empties the shell
// AND the runtime cache on activate and neither half of the feature can arrive
// alone on the load after it.
// v78 — THE RECORD CARD, THE FOLLOW CATEGORIES AND THE BALLOT BOUNDARY. Phase 5
// added record-card.js and record-card.css (the shareable person-issue card) and
// moved four files that already shipped: share-links.js gained the personRecord()
// address every share path now builds, self-defection.js mounts a per-item share
// control that calls the new module, ballot-workspace.js renders the
// official-ballot boundary sentence it borrows from your-ballot.js, and
// index.html registers the card plus the four follow-category switches. Bumped
// because a partial pickup is a broken share rather than a missing one: a phone
// holding v77 that takes only self-defection.js paints share buttons whose
// PDXRecordCard is not on the device, so the tap does nothing; one that takes
// only record-card.js has a card builder and a share-links.js with no
// personRecord(), so the card falls back to the origin and the link a reader
// sends lands on the homepage instead of the person file. record-card.js,
// record-card.css, share-links.js and ballot-workspace.js are precached below;
// self-defection.js and your-ballot.js are stale-while-revalidate runtime
// entries. Both cache names carry CACHE_VERSION, so this rename empties the
// shell AND the runtime cache on activate and no half of the share path can
// arrive alone. The follow-category half is database-side (four columns on
// pdx_notification_prefs) and ships through the migration, not the shell.
// v79 — THE FORMAL DOOR ON THE PUBLICATION FLOOR. formal-index.js is a new,
// generated shell asset (scripts/gen-formal-index.mjs): a per-person count of
// sourced formal acts on file, plus the reviewed one-line reason a file is empty.
// publication-floor.js reads it as a third source and person-file.js reads it to
// choose which of three things the file kicker says. Bumped because a partial
// pickup is a file that lies in the old way: a phone holding v78 that takes the
// new publication-floor.js and person-file.js but not formal-index.js finds no
// PDXFormalIndex on the device, reads zero formal measures for everybody, and
// goes back to printing "record still being built" over the deepest records in
// the Utah lane — which is the exact defect this pass exists to remove, arriving
// silently. It is ~7 KB and both of its readers are runtime-cache entries rather
// than shell assets, so it is left with them; the version rename empties the
// runtime cache on activate, and the three then arrive together on the load
// after. Nothing about this half is database-side.
// v80 — PERF PASS 1: THE COLD /p/<pid> RECORD REQUEST MOVED INTO THE HEAD.
// index.html changed above the fold (an inline script that starts
// GET /api/voting-record/member/<pid> before any module executes, and publishes
// the promise for voting-record.js to adopt), and '/' is precached — so a repeat
// visitor served the old shell would keep the old waterfall no matter how many
// times they reloaded. The rename empties both caches on activate, which is also
// what carries the four changed modules (voting-record.js, person-file.js,
// word-action.js) and the new pdx-perf.js as one set: a phone that took the new
// index.html but kept the old voting-record.js would issue the head prefetch and
// then a SECOND request from fetchMember, which is worse than either version.
// pdx-perf.js is deliberately NOT added to SHELL_ASSETS — it is a deferred
// reporting module, nothing a first paint depends on, and the shell budget for
// this pass is unchanged by design.
// v81 — THE FORMAL BRIEF'S ROWS BECAME DOORS, AND THE ISSUE KEYS EXPLAIN
// THEMSELVES. issue-scope.js is a new shell asset: the scope prose from the
// comments over ISSUE_MAP, plus the ⓘ control that opens it. index.html changed to
// load it, and word-action.js now renders every row of the formal-record brief as
// a dossier door with the issue's two-sided tally and that control beside it.
// Bumped because a partial pickup is the one failure worth avoiding here: a phone
// holding v80 that takes the new word-action.js but not issue-scope.js renders a
// row whose ⓘ never appears, while one that takes the new index.html but keeps the
// old word-action.js loads a glossary nothing calls. The rename empties both
// caches on activate so index.html, word-action.js, word-action.css,
// consistency.js, stance-helpers.js and issue-scope.js arrive as one set.
// issue-scope.js IS precached rather than left to the runtime cache, unlike
// pdx-perf.js: it is the only way to read what an issue key covers, and an offline
// repeat visit that renders the ⓘ and then has nothing behind it is a control that
// eats taps. Nothing about this pass is database-side, and no floor, tier, count
// or score moved.
// v82 — PRESENT AND DID NOT VOTE STOPPED BEING INVISIBLE. The formal brief's
// two-integer tally was always judged sides only — _recordDirectionIndex drops a
// Present, a Did Not Vote and any act with no mapped direction in pass 1, before a
// floor, a tier or a lead is computed — but nothing said so, and the dossier under
// the same chip enumerates everything on file, so a reader who subtracted five
// listed from four advanced got a Yea that does not exist. stance-helpers.js now
// counts those acts as `noSide` and publishes the phrase ("1 no side"),
// word-action.js prints it beside the tally and never inside it, and consistency.js
// gives the row itself a dashed, dimmed frame with a first-line "Did not vote" /
// "Present" / "No side" label and drops the polarity paragraph that used to explain
// what a Yea here would have counted as. Bumped because the one bad pickup is the
// reported bug wearing a fix: a phone holding v81 that takes the new
// word-action.js but keeps the old stance-helpers.js reads a `noSide` nothing
// publishes, so the chip prints the same unexplained tally it printed before while
// the dossier beside it has already changed. All three files are precached below,
// so the rename delivers them as one set. No floor, mapping, weight or Direction
// Match input moved, and nothing here is database-side.
//   AND THE MEASURE LIST UNDER IT NOW LISTS EVERY MAPPED ACT. Same bump, same
// deploy, because it is the same reader's same complaint one section further down:
// the dossier's list was built through _orProofPicks — the function that picks the
// one or two representative votes a profile row quotes — and its fallback dedupe
// key was seven optional identifier fields, so two distinct acts that agreed on all
// seven collapsed to one card while every count around them went on counting two.
// consistency.js now dedupes that pick by object identity alone, measures the list
// against the record's own inventory and says on the face when it comes up short,
// carries the leftover into the closed face's integers ("5 votes listed here · 4
// advancing · 1 no side") and prints each measure's title and sitting on its card.
// One version covers both halves; a phone that takes one file and not the other is
// the case this bump exists to prevent either way.
// v83 — THE NO-SIDE CARD STOPPED BEING A FAINTER YEA. v82 gave the dossier's
// absences a dashed grey frame at 0.74 opacity, on the theory that "solid means
// counted"; on a live sheet that made the one card in the list which is NOT a vote
// read as the least important vote in it, which is the opposite of what an absence
// is. consistency.js now distinguishes it by hue instead of by weight — a violet
// rail, a banner that fades across the card, a filled "Did not vote" / "Present"
// pill, and the bill number and title back at full contrast — and groups the
// no-side rows after the judged sides behind one divider line ("1 recorded
// absence") so they arrive as a category rather than as a surprise at the bottom.
// Presentation only, and one file: the sort lives in the renderer, `_dosItems`
// returns what it always returned in the order it always returned it, every row
// keeps its original index so its body and the roll-up's door still open onto the
// right card, and the header integers, the coverage check and the enumeration count
// the same acts as before. Bumped for delivery rather than for consistency — there
// is no half-pickup to prevent here, the CSS and the markup are in the same file —
// so a repeat visitor gets the corrected card on the next load instead of the one
// after. No floor, mapping, weight or Direction Match input moved, and nothing here
// is database-side.
// v84 — THE LETTERHEAD STOPPED CALLING A LOADING FILE EMPTY. On a cold
// /p/chew_h68 the identity strip printed "📋 LIMITED RECORD" and "◷ NO VOTING
// RECORD YET" two lines under the name, and the brief directly below it then
// painted 44 issues, 83 acts and 8 characterised. Neither chip was reading the
// formal record: the depth badge is computed from the pledge columns and a score,
// the monitoring pill from the pledge state, so a member with an empty ledger and
// one of the deepest roll calls in the product was introduced as a person with
// nothing on file. profiles-full.js now mounts both chips through one gate that
// asks the two questions the rest of the app already asks — PDXWordAction's
// formalKnown() (newly exported from word-action.js, the same three-valued read
// the brief uses) and PDXConsistency.recordSettled() — and prints the absence
// wording only for a file that is knowably empty and settled. app.css carries the
// host and the "Record loading" state it shows while a request is genuinely
// outstanding. compare-hub.js rides along with the Utah HD-68 headshot, keyed to
// the canonical pid rather than the retired stub it was stranded on.
// Bumped because this one IS a half-pickup risk in both directions: a phone
// holding v83 that takes the new profiles-full.js but not app.css mounts a
// display:contents host that is still an ordinary flex item, which bunches the
// status pills into one another; one that takes it but not word-action.js finds no
// formalKnown() to ask, falls to the "cannot tell" branch, and goes back to
// printing the absence wording over a deep file for as long as the fetch is open —
// the exact defect this pass removes, arriving silently. app.css and
// word-action.js are precached below; profiles-full.js and compare-hub.js are
// stale-while-revalidate runtime entries. Both cache names carry CACHE_VERSION, so
// the rename empties the shell AND the runtime cache on activate and the four
// arrive together on the load after. Presentation and load-state
// only: no floor, mapping, weight, Direction Match input or dossier arithmetic
// moved, no key or ingest was added, and nothing here is database-side.
// v85 — FEDERAL WAVE F3 SHIPPED THREE JUDGED MAPPINGS, SO THE CURATED MECHANISM
// PROSE HAS TO ARRIVE WITH THEM. The wave's substance is database-side: migration
// 20261017000000 admits three Senate/House roll calls, creates S.J.Res. 7 and
// H.J.Res. 140, and files three issue mappings (broadband w100 PRIMARY,
// lands_preserve w90 PRIMARY, lands_energy w75 secondary). The only shipped
// browser file it touches is consistency.js, which gained the three matching
// _DOS_MECH entries runbook rule 33 requires — the curated did/why pair the
// mechanism pane prints instead of the derived sentence.
// Bumped for delivery rather than to prevent a half-pickup: one file changed, so
// there is no pair that can arrive out of step. What a phone still holding v84
// would show is worth stating exactly, because it is a degradation and not a
// breakage — the three new rows appear as soon as the migration lands (they come
// from the API, not from the bundle), and their mechanism pane falls back to the
// derived voice, which on a one-sentence joint resolution reads "counted on the
// broadband chip because that is the primary subject of this measure" over a
// document whose subject a reader cannot infer from its number. Correct, useless,
// and the reason the entries were written. The rename empties the shell and the
// runtime cache on activate so the curated prose arrives on the load after.
// No floor moved (_RD_MIN_PRIMARY, _RD_MIN_JUDGED, _RD_SPLIT_*, _PDX_RD_MEMBER_FLOOR
// are byte-identical), no issue key was added, no Direction Match or Word-vs-Action
// input changed, and every issue row in the product is byte-identical to HEAD on a
// twin boot — pinned by scripts/test-vr-federal-wave-f3.mjs.
// v86 — THE MONEY DOOR MOVED TO THE LETTERHEAD, AT CHIP SCALE. The person file's
// only compact money surface is now one pill in the identity block beside the ⚖️
// badge: the itemized total, the small-dollar share, the top pile and the coverage
// counts, and a jump down to 💰 Money & Funding (#pdxsec-funding) on the same
// file. finance-lane.js owns it (letterheadChipMount / chipRead / openSection), a
// new finance-lane.css styles it, profiles-full.js mounts it, and index.html links
// the sheet. It renders in all three states — on file, partial file, and nothing
// on file — because filings exist for 13 of the 757 people the site carries, and a
// chip that appeared only where one exists would leave "no chip" to be read as
// "clean".
// Bumped because this is a half-pickup risk of exactly the v84 kind: a phone
// holding v85 that takes the new profiles-full.js but not the new index.html has
// no <link> to finance-lane.css, so .pdx-mchip-host loses `display: contents` and
// becomes an ordinary flex item wrapping an unstyled default-chrome <button> — the
// same bunching of the letterhead's status pills v84 was bumped to prevent, with a
// browser-default button in the middle of it. index.html is precached as '/';
// profiles-full.js and finance-lane.js are stale-while-revalidate runtime entries.
// Both cache names carry CACHE_VERSION, so the rename empties the shell AND the
// runtime cache on activate and the four arrive together on the load after.
// Presentation and reachability only. No finance figure is new, no arithmetic was
// added (every number on the chip comes off the lane's one composition read), and
// the wall is untouched: finance still feeds no Direction Match input, no formal
// tier, no publication floor and no ordering of one person against another —
// pinned by scripts/test-finance-lane.mjs.
// v87 — THE EVIDENCE LOCKER LEFT THE HOMEPAGE STACK. The front page carried the
// whole locker workspace — a sticky quick-jump map, a filter toolbar, a discovery
// showcase and a grid of every receipt on file — mounted and open on every visit,
// which is a workspace nobody asked for and thousands of pixels everybody paid
// for. What ships on '/' now is a closed door and one honest line ("N receipts on
// file"); the workspace markup sits inert inside <template id="el-workspace-tpl">
// and evidence-locker.js clones it in on request. Three addresses open it and all
// three land in the same place: the door's control, the #evidence-locker hash
// every existing nav entry and deep-link already sets, and the new /locker path
// (netlify.toml rewrites it to index.html, 200). The workspace gained a
// bill-number filter, and a receipt that names a measure now shows a door to that
// measure's own profile — handed to PDXBillDetail, the same panel every other bill
// door in the app uses, so no roll call and no bill record is copied in here.
// Bumped because this is a half-pickup risk of the v84/v86 kind, and a total one:
// a phone holding v86 that takes the new index.html but keeps the old
// evidence-locker.js gets a door with nothing behind it — the old file has no
// mount step, so the template is never cloned and the locker cannot be opened at
// all. The reverse split is just as bad: the new evidence-locker.js against the
// old index.html looks for a template that isn't there. index.html is precached as
// '/'; evidence-locker.js and app-2.css are stale-while-revalidate runtime
// entries. Both cache names carry CACHE_VERSION, so the rename empties the shell
// AND the runtime cache on activate and the three arrive together on the load
// after.
// Reachability and presentation only. No evidence item, count, strength grade or
// issue mapping changed — the same index is still built from the same spotlight
// data, and the data-only consumers of it (the People's Mandate on-record counts,
// the profile depth pills, My Team's evidence tallies) still warm in the
// background on '/' with no workspace mounted.
// ─────────────────────────────────────────────────────────────────────────────
// THE OFFLINE PACK URL NOW CARRIES THE MAPPING VERSION, and CACHE_VERSION is
// DELIBERATELY NOT BUMPED FOR IT. Read the next paragraph before bumping it.
//
// The pack is a per-member blob built from the measure→issue mapping table. The
// live /member/:id read is a query and reflects that table instantly; the pack was
// a blob on a six-hour TTL, so after a mapping wave landed the two disagreed for
// up to six hours — and they disagreed about `isPrimary`, among other fields.
// Federal wave F4's housing PRIMARY flip was live in Postgres while the pack still
// served isPrimary: false. (That flag no longer decides whether a row may be read —
// since August 2026 it words the package disclosure only — but a stale snapshot is
// stale about acts, mappings and counts too, and those do move a published read.) The
// server now puts a fingerprint of the mapping table in the blob key AND in the
// pack URL (302 from /pack to /pack/m<n>-<hash>), so a mapping change makes the
// URL different and the copy cached here is bypassed rather than served.
//
// WHY NOT BUMP. Renaming the caches empties the runtime cache on activate, and the
// runtime cache is where every previously-viewed member's offline pack lives.
// Bumping would delete all of them on upgrade, taking offline record coverage with
// it — to fix a staleness bug whose whole point is that offline coverage should
// survive. Nothing in the shell changed (no precached asset moved, and the browser
// installs a new worker on byte difference, not on cache name), so there is nothing
// a rename would deliver. Instead the pack handler below treats the pre-upgrade
// unversioned entries as valid offline fallbacks, which is exactly what they are:
// the version that existed when the device last built its cache.
//   So: bump CACHE_VERSION when a SHELL ASSET changes, as before. Not for this.
// v88 - the issue overlay learned to close and the Eye's bill row learned to
// wrap. Bumped because the Eye's fix is split across two files: index.html
// carries the wrapping rules and all-seeing-eye.js emits the classes they
// select. A device that took one and kept the other gets a bill row that is
// merely unstyled rather than broken, but there is no reason to ship that
// state to anyone when a version bump lands both together.
// v89 - the executive letterhead. /p/trump's top block lists its formal patterns
// itself now (the rows, the two group headings, the route out, the demoted match
// block) instead of pointing a rung down at the standouts strip, and its census is
// one line rather than two. Bumped because that block is assembled from four files
// that have to land together: consistency.js publishes the exec shape, word-action.js
// draws the brief from it, profiles-full.js stands the mid-page strip down when the
// brief named the patterns, and word-action.css sizes the one-line census. A device
// that took some and kept others gets the worst version of this change — the strip
// suppressed with no rows above it, or two copies of the same list at two heights.
// The source for it shipped without a bump, so warm devices kept serving the
// pre-brief bundle and the letterhead read as unchanged; this is the bump that
// delivers it.
// v90 - the executive letterhead's rows, which v89 shipped and production never
// showed. The brief was reading the MEMBER-lane row model and keeping the rows it
// had marked exec; that model is memoised per politician and its exec lane is built
// from the action pool, which arrives in a later script than consistency.js. One
// read inside that window pinned an exec-blind row model for the life of the page,
// so /p/trump published a shape with zero issues, printed its census-and-a-door
// fallback, and let the mid-page standouts strip mount with the very rows the
// letterhead had failed to find. The brief now selects from PDXExecRecord's own row
// list — the same list the strip selects its chips from — and the row cache heals
// when the pool lands. Bumped because the change is in consistency.js alone but the
// surface it repairs is assembled with word-action.js and profiles-full.js, and a
// device holding v89's consistency.js keeps the empty letterhead no matter how many
// times it reloads: there is no repaint event on an executive file to recover on.
// v91 - the formal-record brief's pattern rows take their issue's colour. The
// letterhead and the below-gate brief were the last rows in the product that named
// an issue and then painted it house grey, so a stack of seven read as seven
// identical steel lines and the only way to navigate it was to read it. Each row
// now carries `[data-ic]` and issue-colors.js's inline properties — the spelling a
// bill letterhead chip uses — so Border is the same teal as /issue/border_security
// and the Library's Immigration filter, and Energy the same green. Bumped because
// the change is a renderer/stylesheet pair: word-action.js emits the attribute and
// word-action.css draws the rail, and a device holding v90's stylesheet against a
// v91 script would carry the properties with nothing to consume them.
// v92 - the offline pack refuses to store a pack of no known mapping. The Function
// answers /pack/m0-unknown when it cannot read vr_measure_issues, and it neither
// reads nor writes a blob in that state; the Cache API ignores the `no-store` it
// sends, so handleVrPack now skips both the put and the prune for that version.
// Without the bump a warm device keeps the v91 handler, which would cache such a
// response and then delete this member's good versioned entry in favour of it.
// v93 - every surface that names a politician paints a real /p/<canonicalPid>
// link. person-link.js is a NEW SHELL ASSET, which is the whole reason for the
// bump: index.html now carries a parser-blocking <script src="/person-link.js">,
// and a device holding v92's precached '/' would either take the new document
// against a shell that has never heard of that file or keep the old document
// while the file sits uncached. Every consumer guards on window.PDXPersonLink and
// falls back to the markup it emitted before, so a half-pickup costs the href and
// nothing else — but a shell asset changed, so the rule above applies.
// v94 - THE SHELL CACHE ITSELF WAS HOLDING THE WRONG DOCUMENT, so the bump is not
// about a changed asset this time: it is about DISCARDING WHAT IS ALREADY STORED.
// Through v93 handleNavigate wrote every navigation's document to the single '/'
// key, so any device that ever opened a /p/<pid> link has a '/' entry that is not
// the homepage — it is the last person file it fetched, crawl header and all — and
// served it for the homepage and for every other person address. That is the
// /p/khanna-paints-Mike-Lee defect. handleNavigate now keys a document by the
// address it was generated at (see the note over it), and index.html carries an
// inline guard that neutralises a crawl header whose stamp is not the address in
// the bar. Neither of those can clean up a poisoned entry that is already on the
// device, and the entry lives in a cache named after this constant: renaming it
// means activate() deletes politidex-shell-v93 outright and install() refetches
// '/' from the network, so the first thing the new worker does is throw the wrong
// document away. index.html changed too (the guard is in it) and '/' is precached,
// which is the ordinary reason for a bump as well.
// v101 - FEDERAL ROSTER WAVE R1, and the reason is compare-hub.js again — this time
// 315 faces, not two. R1 admits every sitting voting member of the 119th House the
// roster did not already carry. It has to, because the House corpus already on disk
// held 7,298 recorded positions with nowhere to go: present in the Clerk's XML, read
// by the ingest, and dropped, because attribution is fail-closed through
// db/vr-member-map.json and the map carried 116 of the House's 431 sitting members.
// Roughly 315 rows on every one of 23 rolls. Widening the roster recovers 7,138 of
// them; re-reading the documents recovers nothing.
//   TWO SHIPPED FILES MOVE, AND BOTH ARE RUNTIME ENTRIES RATHER THAN PRECACHED ONES,
// which is exactly why this bump exists rather than being skippable. compare-hub.js
// carries BROWSE_PHOTOS and gained 315 portrait URLs. cmp-data.js carries CMP_DATA and
// gained 308 identity rows — name, office, state with district, party chip, empty issues
// list, and nothing else. The runtime cache NAME carries CACHE_VERSION, so without a
// move a warm device keeps serving a photo map with no face for any of them AND a roster
// with no row for any of them.
//   The consequence on a warm device is specific and it is worse than a missing face.
// A pid the app has no CMP_DATA row for is not a member with a blank card; it is a
// member the browse and compare surfaces cannot name at all, while the database is
// serving that same pid 7,138 freshly attributed roll-call cells. So a reader following
// a vote row to a page would land on a formal record attached to nothing — the exact
// shape of the "record still being built" state, but arrived at by staleness rather
// than by the publication floor, which is a bug wearing the floor's clothes. With the
// row present and no portrait, the card falls back to the monogram, which is honest but
// wrong 315 times over on the two surfaces where faces are how people find anybody.
//   WHAT THIS BUMP DOES NOT SHIP. No score, no package percentage, no stance, no floor
// change, no new issue key and no new _DOS_MECH pair: no judged act newly became
// readable in this wave, so there is no mechanism copy to write. consistency.js is
// untouched. Direction Match is untouched. Every one of the 308 new files carries score
// null rather than 0 — a 0 is a claim and null is the absence of one — and sits BELOW
// the publication floor, so it reads "record still being built" until cited content
// lands on it. Nothing was marked publishable by hand.
//   Party is on the bio chip because it is identity: it is what the Clerk's roster and
// the congress-legislators dataset both print next to the name. It is never a sort and
// never a score, and no reader copy is generated from it.
//   db/share-index.json and sitemap.xml are regenerated for the same arithmetic and are
// neither precached nor versioned here — a formal row may now appear on a newly admitted
// pid, which is the wave working. /p/lee is byte-identical: a senator cannot move on a
// House-only wave. The per-person admission ledger, and the written refusals — four
// vacant seats, six delegates, seven former members the rolls name — are in
// db/vr-federal-roster-r1-census.json.
// v100 - THE F9 MECHANISM LINES, and the one row that must never print a
// direction. Federal wave F9 reads the pool F7 bridged and deliberately left
// unread: the contested House amendment rolls of the 119th. The census was
// rebuilt rather than inherited and came back at 51 rather than F7's 54; of
// those, 38 are refused in writing because a FAILED House amendment's operative
// text is published nowhere this corpus can reach, and seven are admitted on
// text read out of the parent bill's engrossed copy section by section. The
// ingest, the seven measures and the seven issue rows are database-side and bump
// nothing on their own. What is client-side is consistency.js: _DOS_MECH gained
// seven curated pairs, keyed 'H.Amdt. NN|119|<key>'.
//   The warm-device combination worth avoiding is specific. Six of the seven
// pairs sit on keys that print a direction (lgbtq_rights, climate_action,
// tough_on_crime), and every one of those six reads AGAINST the key on a yea
// while its parent bill is the annual defense authorization or the farm bill. On
// a device holding v99's consistency.js those rows arrive with the derived
// restatement beside them — "counted on this chip because that is the primary
// subject of this measure" — on a face whose only other text is "On Agreeing to
// the Amendment" and a number. A reader seeing an NDAA amendment counted against
// a civil rights chip with no words explaining the reading has been handed the
// restuffing question and no answer to it. The curated pairs answer it: each
// 'did' names the vehicle, each 'why' argues from the amendment's own section,
// and each 'more' records the engrossed section it was read at and the keys that
// were considered and declined.
//   The seventh is the reason a bump and not a note: H.Amdt. 196 is filed on
// states_federal_power, which sits in _RD_NO_POLE, so the row is inventory and
// renders no direction at all. Its curated pair is the only text on the face
// saying so. A 280-142 vote showing up with no stance and no explanation reads
// as a bug, and it is the widest margin in the wave — the row most likely to be
// looked at.
//   THE SECOND SHIPPED FILE IS NOT A SCRIPT, and no version here reaches it.
// db/share-index.json is regenerated in this wave: it carries personRecord, the
// up-to-six formal-record lines the share-preview edge injects as the crawl block
// on /p/<pid> before any JavaScript boots, and gen-crawl-record.mjs builds it by
// booting the real consistency.js over the migrations on disk. So seven new judged
// acts re-rank that window whether or not anyone regenerates the file. They move
// 100 of the 332 people who have a block, every one of them a House member, and
// the lines gained carry only the three chips this wave argues a direction on —
// /p/bmoore's block gains "Strongly supports · Tough on Crime · 9 advanced · 0
// against" and drops Expand Voting Access out of the six, while /p/lee's six lines
// are byte-identical because a senator cannot move on a House-only wave.
// states_federal_power gains no line at all, which is _RD_NO_POLE working. It is
// not a precached shell asset and no service worker version can invalidate it; it
// is named here because this bump is the only place the two shipped artifacts are
// listed together, and the mapping seed's theOfflineSnapshotThisWaveAlsoMoves says
// what a stale copy would serve. sitemap.xml is regenerated for the same
// arithmetic — seven openable /b/119/H.Amdt. addresses — and is neither cached nor
// versioned here.
//   No floor, tier, weight, score or verdict moved, and no existing cell was
// rewritten. consistency.js and db/share-index.json are the shipped files:
// everything else in the wave is a migration, a census script, two seeds, a
// sitemap and a harness. The append is append-only and nothing above the
// _DOS_MECH literal changed, which the wave harness asserts by diffing the file's
// two halves separately.
// v99 - FEDERAL WAVE F8, and the reason is compare-hub.js. It carries
// BROWSE_PHOTOS and gained two portraits — Cindy Hyde-Smith and Alan Armstrong,
// the senators the wave admitted so their Senate votes could be attributed at all.
// compare-hub.js is a RUNTIME entry rather than a precached one, which is exactly why
// it needs this bump rather than being exempt from it: the runtime cache NAME carries
// CACHE_VERSION, so without a move a warm device keeps serving the copy of the map
// that has no face for either of them. That is not cosmetic here. A member who
// attributes a roll call is a member an Official Record share card can be drawn for,
// and the card renders the portrait — so the same person would appear with a photo on
// the card and as a party-tinted monogram on the page it came from. Wave F6 bumped
// this constant for this file for this reason; F8 is the same change and gets the
// same treatment.
// v98 - THE F7 MECHANISM LINES, and the eight rows that must never print a
// direction. Federal wave F7 opens the pool F6 left unread: fourteen privileged
// war-powers joint resolutions that only ever reached the Senate floor as a motion
// to discharge the Foreign Relations Committee, four District of Columbia bills
// keyed to an existing SUBJECT (border security, removals, criminal exposure) rather
// than to the venue they happened in, and one NDAA amendment repealing the 2002 and
// 1991 authorizations. Twelve of the nineteen measures carry mappings; twenty-eight
// issue rows in all. The ingest and the mapping are database-side and bump nothing.
// What is client-side is consistency.js: _DOS_MECH gained twenty-eight curated pairs,
// so a member row reading Contradicted or Mixed on restraint, war_powers,
// strong_defense, border_security, deportations or tough_on_crime says what the
// instrument commanded and which way the ballot cut, instead of "counted on this chip
// because that is the primary subject of this measure" on a face whose only other text
// is "On the Motion to Discharge" and a number.
//   The warm-device combination worth avoiding is sharper than usual here. Eight of
// the twenty-eight rows are war_powers rows, and war_powers sits in _RD_NO_POLE: the
// row is inventory and renders no direction at all. On a device holding v97's
// consistency.js those rows arrive from the database with the derived restatement
// beside them and nothing on the face explaining why no stance is shown — a reader
// looking at a run of identical procedural questions with no direction and no
// explanation would reasonably read it as a bug (and the eight sit beside eight
// restraint rows on the same instruments, which do print one). The new pairs say it in words: this
// chip records that the member voted on a war-powers instrument and prints no stance
// either way. Every one of the twenty-eight carries a `more` as well, which the
// appended-entry wall in scripts/test-person-crawl-block.mjs requires and which is not
// a restatement: a curated `more` DISPLACES the mapping rationale in the L4 fold, so
// these hold the roll and the tally, the theatre, whether the discharge carried and
// what followed it, and what the instrument does not reach.
//   THE SECOND SHIPPED FILE IS NOT A SCRIPT. db/share-index.json is regenerated in this
// wave: it carries personRecord, the up-to-six formal-record lines the share-preview
// edge function injects as the crawl block on /p/<pid> before any JavaScript boots. The
// wave's Senate rolls move 35 of those rows a tier and re-rank the six-line window for
// 172 of the 332 people who have one, so a device or an edge cache holding the old copy
// serves a person's old six lines — Mike Lee leading on Peace Through Strength at 0
// advanced and 7 against, where the regenerated snapshot reads Split at 7 and 7. It is
// not a precached shell asset and no service worker version can invalidate it; it is
// named here because the bump is the only place the two shipped artifacts are listed
// together, and the mapping seed's theOfflineSnapshotThisWaveAlsoMoves says why that
// lane moves further than the live one does.
//   No floor, tier, weight, score or verdict moved. The three mechanism harnesses
// re-derive every verdict and every Direction Match reading with the prose in and with
// _DOS_MECH emptied and require them identical, and the wave harness boots HEAD and
// this tree side by side and requires the same rows out of both except the keys this
// wave writes. consistency.js and db/share-index.json are the shipped files;
// everything else is a migration, two seeds, a sitemap and a harness.
//
// v97 - ELEVEN NEW JUDGED BILLS ARRIVED WITH THEIR MECHANISM LINES, and the lines
// live in a precached asset. Federal wave F6 ingests eleven contested House passage
// votes and maps eleven PRIMARY issue rows on four keys that were already live, all
// of it database-side — which on its own bumps nothing. What is client-side is the
// curated pair each of those judged acts needs: _DOS_MECH in consistency.js gained
// eleven entries so that a row reading Contradicted or Mixed on the energy,
// permitting, lands or climate chip says what the bill did and which way the ballot
// cut, instead of "counted on this chip because that is the primary subject of this
// measure" on a face whose only other text is a long title. A warm device holding
// v96's consistency.js takes the new rows from the database and renders every one of
// them in the derived voice, which is the one combination worth avoiding: the mapping
// is live, the explanation is not, and the reader sees the restatement on eleven
// bills nobody can identify from a number. No floor, tier, weight, score or verdict
// moved — the three mechanism harnesses re-derive every verdict and every Direction
// Match reading with the prose in and out and require them identical, and the wave
// harness boots HEAD and this tree side by side and requires the same.
//   The second shipped file is compare-hub.js, which carries BROWSE_PHOTOS and gained
// eight official congressional portraits: the eight thin House files this wave finally
// attributes votes to. Any member who attributes a roll call can be the subject of an
// Official Record share card, and that card is an image with a face on it whose
// #record= link paints before — or entirely without — a Firestore round trip. Without a
// bundled portrait the card showed a face and the page it opened showed a party-tinted
// monogram of the same person. compare-hub.js is a stale-while-revalidate runtime entry
// rather than a precached one, but the runtime cache name carries CACHE_VERSION too, so
// the rename drops the copy holding the old map and the portraits arrive with the rows
// they belong to. Same public-domain source and same allowlisted host as every other
// federal portrait in that map; no roster, no address and no photo tier order changed.
//
// v96 - voting-record.js learned which mapping generation a payload is of, and
// refuses to file a cached pack built from a superseded one over a live read this
// device has already been shown. That is the last shape of the F4 bug the
// versioned pack key cannot reach: on the section's offline fallback the pack is
// answered from THIS cache, so no request is made, no redirect happens and no
// header is read — the only thing standing between an old mapping and the reader
// is the comparison inside the shipped file. Which means a warm device running the
// v95 copy of voting-record.js still has the hole, out of politidex-shell-v95,
// until the shell is renamed. Hence this bump: the fix is entirely in a precached
// asset. (The packs themselves need no sweep — prunePacks already drops superseded
// versions, and handleVrPack has always tried the network first.)
//
// v95 - THE BUMP THAT THREE SHIPPED FIXES DID NOT GET, and the reason the empty
// letterhead was still on screen after every one of them. /word-action.js is a
// precached SHELL ASSET on stale-while-revalidate: a warm device is served the
// copy in politidex-shell-<version> INSTANTLY and the network copy only replaces
// it in the background, for the NEXT load. Three consecutive passes rewrote that
// file — the seed-yields-to-record fix, the first-paint honesty fix and the
// cold-arrival fix, all of which added the readers that forbid the contradiction —
// and not one of them renamed this cache. So every device that had opened
// PolitiDex since v94 landed kept running a word-action.js from before the first
// of those fixes, and reproduced the exact defect the source had already made
// impossible: "No formal pattern on file yet" beside a chip reading VOTES · 68.
// The source was right and the bytes in the browser were three fixes old.
//
// THE STANDING RULE, RESTATED BECAUSE IT WAS THE THING THAT FAILED: a change to
// any file in SHELL_ASSETS is not shipped until this constant moves. The list
// below is a precache manifest, not a hint — an unbumped edit to anything on it
// reaches nobody who has already visited.
//
// AND THE BRIEF'S OWN DEPENDENCIES JOIN THE LIST. word-action.js decides which
// true sentence the letterhead gets by asking three modules, and only one of them
// was precached: PDXVotingRecord (voting-record.js, on the list) for the payload
// and the chip count, PDXFormalIndex (formal-index.js) for the shipped act counts
// and the reviewed empty notes, and PDXPerson.crawlRecord (person-file.js) for the
// rows the edge printed into this document's own header. On a cached boot the two
// unlisted ones arrived from the network or not at all, so the brief lost two of
// its four "is there a record here" readers on exactly the slow connection where
// it needed them — and a reader that cannot speak looks identical to a reader
// saying there is nothing on file. person-file.css ships with its script for the
// usual reason: the header and kicker it styles are hidden-by-default blocks, and
// unstyled they are loose text above the fold.
// v102 - FEDERAL ROSTER WAVE R2, and the reason is cmp-data.js. It is on the precache
// manifest below and this wave adds twelve members to it: the nine House members and
// three senators whose votes have been resolving through db/vr-member-map.json for waves
// while the roster had no row to name them. On a warm device the shell copy is served
// instantly and the network copy only lands for the NEXT load, so without this bump every
// returning reader would keep a cmp-data.js with no row for /p/hyde_smith, /p/jon_husted,
// /p/alan_armstrong or the nine House files — the person page would render the
// unknown-pid state for people the source now names, and search would not find them.
// It also carries the mullin office correction: an unbumped device would keep showing
// "U.S. Senator · Oklahoma" for a seat Alan Armstrong now holds, i.e. three sitting
// senators in one state, which is precisely the contradiction the wave fixed.
// v103 - PERSON-FILE CHROME, and the reason is four shell modules at once. All
// four are cached copies on a returning device:
// person-file.js (the unknown-pid notice now waits for the roster wait it was
// outrunning, and the tab + trail follow the person a file was opened for),
// profiles-full.js and stance-helpers.js (the mid-page record CTA no longer
// says "still being built" over a formal record it had not finished reading),
// and consistency.js (an empty Official Record roll-up says "No stated position
// to test" instead of borrowing the wording of missing votes). Without the bump
// a warm device keeps serving the old copies from the shell cache for the whole
// of the next load, so the returning reader — the reader most likely to hit the
// cold /p/ path from a bookmark — would still be told we do not carry a person
// whose row is sitting in the very same cached cmp-data.js.
// v104 - THE BRIEF'S SLICE LINE, and the reason is a renderer and its stylesheet
// that have to land together. word-action.js prints one new sentence under the
// pattern list on a file whose whole readable formal lane is a small set of House
// rolls from one Congress — "Pattern from 23 House rolls on file — not a career
// score." — and word-action.css sizes it as the muted note it is. Both are on the
// precache list below. A device that takes the new renderer against v103's
// stylesheet has an unstyled paragraph at body size sitting between the chips and
// the route out, which is the one shape this sentence must not have: a full-size
// line reading "not a career score" beside three one-sided chips reads as a
// verdict on the record rather than a description of the file. A device that takes
// the new stylesheet against the old renderer has a rule for a node nothing emits.
// Nothing else moved — no count, no chip, no tier, no Direction Match figure — so
// the bump exists purely so the pair arrives as a pair.
// v105 - THE DOOR 1 WORKSPACE, and the reason is a new pair plus the four
// surfaces it relabels. door1-workspace.js and door1-workspace.css are both new
// entries on the manifest below, and they are the same kind of pair as v104's:
// the script paints a two-region desk — a mode rail beside one open mode — and
// the stylesheet is what makes it two regions. A device that takes the script
// without the sheet gets the rail, the desk, the shelves and the four view
// strips as one undifferentiated column of buttons and paragraphs, which is
// precisely the stacked-surfaces shape the feature exists to replace: the
// reader would meet MORE stacked prose than before the change, not less.
//
// The bump also matters for the surfaces the script does not own. It writes a
// one-line "a view of the Door 1 workspace" strip into #hero-receipt,
// #say-vs-do, #issue-front-door and #hr1-showcase. On a warm device serving a
// v104 index.html there is no #pdx-door1-workspace mount, so the script's own
// gate keeps it silent and those four strips are never painted — correct, but it
// means the whole feature is invisible until index.html itself refreshes, and
// index.html is on this manifest too. One bump ships the mount, the script, the
// stylesheet and the relabelling together, which is the only combination in
// which a surface calling itself "a view" has a desk to be a view of.
//
// Nothing else moved: no floor, no count, no mapping, no roster row and no
// figure of any kind. The desk reads the modules already on this list.
// v106 - THE FOUR VIEWS COLLAPSE, and the reason is that the pair from v105 has
// to move together a second time. v105 shipped the desk and left the four old
// Door 1 chapters standing at full height underneath it, each wearing a label
// saying it was a view. A cold homepage was therefore the proof band, then the
// whole loop on one desk, then the same four products again — more stacked prose
// than before, which is the shape the desk exists to remove.
//
// door1-workspace.js now sets one attribute on each of those four sections once
// sync() has actually painted a desk, and door1-workspace.css is what turns that
// attribute into a one-line stub: title, "A VIEW of the Door 1 workspace", one
// control back to the desk. THE TWO FILES ARE USELESS APART IN OPPOSITE
// DIRECTIONS. A device with the new script and the v105 sheet sets an attribute
// no rule matches: nothing collapses, and the homepage is the stack again. A
// device with the new sheet and the v105 script has a rule nothing triggers:
// also the stack, harmlessly. Neither is wrong, but neither is the feature, and
// the pairing is the only way a reader gets it. Both entries are already on the
// manifest below under the same names, so this bump is the whole delivery
// mechanism — there is no new file to add.
//
// The same bump carries a third file, issue-view.js, and a fix that needs all
// three. An issue key that no curated bundle happens to list — public lands is
// the live example, a real key with a label, a chip and formal acts filed against
// it — used to resolve to nothing on this desk, and the desk then printed the
// record lane's own no-vehicle sentence over what was actually a failed lookup.
// A failure wearing the floor's words is the worst version of that bug, because
// it reads as a finding. A shipped key now opens as itself.
//
// Making it open was only half of it. PDXIssueView.warmVotes took a key and
// resolved the bundle behind it internally — and that resolve is exactly what
// returns nothing for an unbundled key, so the roll-call record was never
// requested for the one case the desk had resolved by hand, and the issue ranked
// on receipts and stated positions alone. The export now also accepts an
// already-resolved target, the desk hands over the one it built, and the repaint
// rides the 'pdx-issue-votes' event the ledger already fires once per batch.
// Every other caller still passes a bare key and still gets the old behaviour.
// issue-view.js is on the manifest below already, under the same name.
//
// Nothing else moved. No floor, no mapping, no weight, no roster row, no slice
// sentence and no figure of any kind; index.html is untouched by this pass.
//
// v107 - Door 1's arrival: the hash and the stub now open the mode they name.
// A cold #say-vs-do scrolled to the SECTION named say-vs-do — which, once the
// desk has painted, is a one line stub sitting directly above Door 2's "There's
// an election coming". So a reader who asked for the receipts library got a
// label and somebody else's door. Tapping "Open in Door 1" on that same stub
// did reach the desk and left it on "Open a measure / vehicle", so the URL read
// #say-vs-do while the rail highlighted measure.
//
// One cause under both: the mode and the landing were decided in two places
// that did not have to agree. index.html's fromHash opened the work layer and
// scrolled to the section; the desk mode was set only as a side effect of a
// wrapper on that same call, so on a cold boot the rail kept whatever
// sessionStorage was last left on; and each stub carried a mode literal baked
// into its own markup rather than reading the shared table. door1-workspace.js
// now holds ONE arrival table (modeForWorkId) and ONE landing (scrollDesk, with
// an explicit wall against Door 2's surfaces and against the four stubs), and
// exports arrive(id) for the hash. index.html routes every WORK_ID entrance —
// fromHash, hashchange and pdxOpenSurface — through one land() helper, and
// openWork() honours an opts.noScroll so the desk can take the landing without
// the router scrolling to the section first.
//
// THE TWO FILES HAVE TO MOVE TOGETHER, which is the whole reason for this bump.
// The fix is a handshake: index.html supplies land() and the noScroll contract,
// door1-workspace.js supplies arrive() and the desk-only landing. Both are in
// the precache list below ('/' and '/door1-workspace.js'), so a device holding
// one half from the old version and the other half from the new one gets a
// broken arrival either way: an old index.html with a new desk never calls
// arrive() and lands on the stub again, and a new index.html with an old desk
// finds no arrive(), falls back to openWork(), and lands on the stub as well —
// while pdxOpenSurface's noScroll path would go unanswered. door1-workspace.css
// did NOT change in this pass — the stub's layout and the collapse rule are
// exactly as v106 shipped them — but it is precached under the same key, so this
// bump refetches it too, which is the honest cost of versioning a shell rather
// than a file. Nothing else changed: no floor, no mapping, no weight, no figure,
// and the collapse attribute is exactly as it shipped.
// v108 - The issue desk became a record ledger. Picking a key now prints what
// the formal record on it DID — advanced it / cut against it / ran both ways /
// thin / no side read — off the formal-pattern index's own published row, plus
// the measures that map to the key. Four files move as one change and a stale
// copy of any of them is a broken pane:
//   · consistency.js       — one row of the formal-pattern index is now reachable
//                            on its own (rowFor / band / LEDGER_BANDS / TAIL_MIN).
//                            Extraction only: the row the ledger asks for is the
//                            row the person file's list already contained.
//   · door1-workspace.js   — the ledger itself, plus "Open any tracked key", the
//                            typeahead over every shipped ISSUE_MAP key, so
//                            lands_preserve opens as itself rather than being
//                            unreachable behind a shelf of thirteen bundles.
//   · door1-workspace.css  — the bands, the census, the seek control, the folded
//                            tail. New classes; nothing existing restyled.
//   · all-seeing-eye.js    — a query that resolves to a tracked key now leads with
//                            that key's formal record and a door into the ledger,
//                            and the consistency ranking does not run on that path.
//                            NOT on the precache list: it is a RUNTIME entry, and
//                            the runtime cache name carries CACHE_VERSION, so this
//                            bump is what drops the stale copy. Without the bump a
//                            warm device would serve the old Eye against the new
//                            desk — the resolver it now calls (PDXDoor1.issueKeyFor)
//                            would simply be absent and the key hit would silently
//                            not appear.
//   · index.html           — styling for that one Eye block (and it is precached
//                            as the shell's own entry, '/', so it travels here).
// No floor, no mapping, no weight, no roster row, no slice sentence and no figure
// of any kind moved. Direction Match is untouched and reads byte-identically with
// this pane loaded and without it.
//
// v140 - ONE TESTED SET, PRINTED TWICE OR NOT AT ALL. The letterhead chip and the
// mid-page Word vs Action section report the same finding about the same person, a
// screen apart, and they were reporting two different sizes of it: on /p/lee the
// chip read "84% - 5 of 14 tested" beside the name while the section below read 72%
// over 15 of 26. Neither figure was invented. Each was a faithful print of a read
// taken at a different moment - this ledger grows during a page's life as the
// roll-call record and the lazy data bundles land - and that is exactly what made
// the pair a lie, because a reader cannot see which tick a number came from. Two
// "tested" counts on one page is a worse defect than the missing denominator the
// chip was given one for.
//
// So the figure is a thing now and not a habit repeated at each surface. One
// function answers, for one pid: the percentage, the tested count, the eligible
// count, the outcome token, and the one fraction sentence those two integers make.
// The chip and the section both print THAT object, in the visible text and in the
// accessible name, which is the same sentence and not a shortened one. Where both
// halves cannot be said the chip is absent - never a smaller, secret set with a
// percentage still sitting on top of it. And both surfaces now share the repaint
// contract the consistency ring already had (every arrival event, an alias-tolerant
// pid match, one reconciling paint), because two surfaces printing one object still
// drift if they hear about the arrival at different times.
//   · word-action.js       - the shared figure and the shared repaint, the chip, and
//                            three narrow spans in the section that read and stamp
//                            them. Both files' new spans are declared seams, so
//                            everything outside them is still compared byte for byte.
//   · word-action.css      - unchanged this pass; the chip's own skin already had a
//                            slot for the denominator.
// No floor moved. read(), scopedRead(), Direction Match, the tier weights, the
// publication floor and the pair rules are all outside the seams and read
// byte-identically: a twin boot over the whole corpus returns the same ledger and
// the same DM figure for every member. The public lane, finance, the Eye, Door 2
// and the corpus sweep were not touched.
//
// v139 - THE EYE FOUND THE RIGHT PERSON TWICE. A reader who typed "chew" got two
// rows for one representative, and the pass that collapsed them landed in the two
// lanes that mint rows: the people lane and the receipt lane both resolve through
// PDXCanonIds. But the panel has six other emitters that carry a person's id, and
// none of them asked whose id it was - the related chips under a row, the
// Connections map's teammate nodes and its "people near your saved work" siblings,
// the ranked rows of an issue answer, and the polId stored inside a saved receipt.
// Eighteen retired ids are ISSUE_STANCE_DATA keys, so the panel could still print
// `scott_chew` beside the one Chew row it had just kept - and the collapse had
// quietly taken that row's only chip with it, because his curated stance block is
// filed under the stub's name slug and the chip builder read the table by raw key.
//   So the panel now asks the same question at every edge, and asks it of the
// modules that already own the answer.
//   . canonPid()        - PDXPersonLink.pid, then PDXProfilePid: the id a row
//                         PRINTS is the id its handler OPENS, at every emitter,
//                         and it fails open on a page where neither module ran.
//   . stanceListFor()   - _resolveStanceList (stance-helpers.js), the app's own
//                         owner of "whose curated block is this", rather than a
//                         second copy of the alias walk living here.
//   . personDoor()      - ONE person door for the whole panel: PDXPersonLink.open
//                         then PDXPerson.open then showProfile, with the id
//                         resolved BEFORE the hop. A people row, a judge row, a
//                         related chip, a ranked row and a saved receipt all go
//                         through it, so a click and an Enter can no longer
//                         disagree about who they meant.
//   A PERSON HIT OPENS THE PERSON FILE. Not a medium card, not a summary that has
// to be tapped again: /p/<pid>, through the same funnel the row's own href hands
// its clicks to. Issue and bill hits keep the doors they already had - /i/<key>
// and /b/<sitting>/<number> - and no third address shape was invented. The
// overlay's chrome is unchanged: query, results, one clear close. It still paints
// no scrim and takes no scroll lock, so it stays a finder rather than a second
// Door 1 stack behind itself.
//   THE VISITOR'S OWN LISTS ARE READ, NOT REWRITTEN. My Team and the saved-people
// list hold whatever id the surface that made the pick happened to spell,
// including a retired one, and they are resolved on the way out instead of
// migrated in place - so the map is of people while the store stays the reader's,
// and the "on your team" badge and the "Add to My Team" label cannot start
// disagreeing. Canonicalisation happens where this panel prints or opens an id.
// Bumped because all-seeing-eye.js is a RUNTIME cache entry rather than a
// precached one, and the runtime cache NAME carries CACHE_VERSION: without a move
// a returning reader keeps the copy of the eye that prints the retired id, and
// every sentence above is true only of a first-time visit. The eye is the only
// shipped file this pass moves, so a warm device that has not taken the new one
// simply behaves as it did before - there is no half-landed state to ship. No new score, no
// party sort, no floor, mapping, weight, verdict or pack TTL moved, nothing
// interactive is nested, and the twin boot is byte-identical on Direction Match
// and on every formal-record tier.
//
// v138 - THE BILL TITLE IS A DOOR TO THE BILL FILE. Four surfaces printed a
// measure identity as text and only as text: the issue dossier's Official Record
// cards, its "which measures this came from" roll-up, the Official Record proof
// line on a person file, and the ledger's measure cards on /i/<key>. A reader who
// had just been told what H.B. 400 did on school absenteeism could see "H.B. 400"
// and had no way to open it — the whole instrument, all of its members, all of its
// mappings, the vehicle and the stowaway, the roll calls. The education path ended
// at the person-issue pair.
//   So every one of those identities is now the door, and the door is the SHIPPED
// one: data-pdxbill-open → PDXBillDetail.open(number, sitting) on the person file,
// window.pdxDoor1Bill(number, sitting) on the issue desk. No new address shape, no
// new nav item, no new score and no new fetch on the person-file critical path —
// the panel these open is the same panel #bill/<sitting>/<number> and /b/<sitting>/
// <number> have always resolved to.
//   THE SITTING NOW TRAVELS WITH THE NUMBER, which was a real defect on the state
// half of the record rather than a tidiness point: "H.B. 208" names a different
// bill in every Utah general session and "H.R. 22" names a different one in every
// congress, and the issue desk was handing the panel a bare number. Two readers
// own the two shapes the sitting arrives in — window.pdxBillSit for a voting-record
// item (consistency.js), PDXBillDetail.sittingOf for an index card — and the desk
// asks them rather than copying either.
//   THE ROW AROUND THE IDENTITY STILL MEANS WHAT IT MEANT. Tapping a dossier card
// face opens the measure explainer; tapping a roll-up line opens the same
// explainer; tapping a proof line opens that one roll call. Only the number and
// the title changed destination. The delegated gateway therefore tests the bill
// door FIRST — closest() walks outward, so the innermost control has to be checked
// first or the row would keep winning every tap on its own title.
//   AND NOTHING INTERACTIVE IS NESTED. Where a real <button> is legal it is one
// (the dossier card's <summary>, which already held "See all N readings"; the
// ledger card's <li>, which already held "Who voted on it"). The roll-up row could
// not hold one — an interactive element inside another makes the parser close the
// outer one early and drops every following span out of the row — so that row
// follows the shape the stance rows already use: the <li> keeps the door attribute
// and stays a pointer target, while role, tabindex and the accessible name move
// onto the two spans that are the actual controls, the identity and the ↗.
//   A MISSING BILL FILE IS SAID, NOT SUBSTITUTED. The old issue-desk fallback
// opened the bills INDEX when the panel was absent, so a reader who asked for one
// measure got a list of all of them. Both openers now mark the control itself —
// "No bill page on file", once, in place — and navigate nowhere.
// Bumped because the doors are in precached shell files (consistency.js,
// door1-workspace.js, door1-workspace.css) and a warm device would otherwise keep
// serving identities that are not doors. No floor, mapping, weight, verdict,
// Direction Match read or Door 2 holder moved; the twin boot is byte-identical.
//
// v137 - DOOR 2 NAMES THE RIGHT HUMANS. A Layton / Davis County reader resolved
// three of six seats: both "U.S. Senate · Utah" rows and "Governor · Utah"
// printed "No record on file yet — we'd rather leave this blank than name the
// wrong person" over Mike Lee, John Curtis and Spencer Cox, three people with
// full files one tap away at /p/lee, /p/curtis and /p/cox. That sentence is an
// admission about OUR coverage, and printing it over somebody we hold a file for
// is a false statement about the app. Cause: voter-hub-location.js is a SYNC
// script and cmp-data.js is DEFERRED, so the first pdxRepsForMe() of a page ran
// with no roster in the window — and the statewide memo then cached that
// emptiness for the life of the page. The memo is now keyed on the roster it was
// computed against and refuses to store an answer the roster was absent to give.
//   Two more disagreements, both of them the same shape — three surfaces each
// deriving "who holds this seat" for themselves. "Work this seat" on the U.S.
// House tagged Celeste Maloy (UT-2) as HOLDS THIS SEAT for a reader pinned to
// UT-1, because the sheet unioned the resolver with the 2026 ballot's office row
// and Davis County's 2026 district is the one Maloy runs in. And the Senate
// workspace header said "No record on file for the current holder" directly
// above a field listing Curtis and Lee. There is now ONE owner —
// window.pdxSeatHolders(seat) in voter-hub-location.js — and the band, the sheet
// and the workspace all read its pid list. The workspace's three cases are now
// distinct: a resolved pid with a record is named, a resolved pid with no record
// is the only thing "no record on file for the current holder" describes, and no
// pid at all says so instead of asserting a holder whose file is empty.
//   NOTHING MOVED THAT RANKS. The formal record is still the ruler, Direction
// Match is still printed and still orders nothing, no party field is read on any
// of the three surfaces (the owner reads none), no challenger was invented — the
// House field kept every candidate and lost only a false incumbency tag — and a
// non-Utah reader still blanks their House and statehouse seats rather than
// borrowing Utah's district map, while their statewide seats resolve from their
// own state's roster.
//   The bump matters because the halves sit on opposite sides of the precache
// boundary. race-sheet.js and ballot-workspace.js ARE shell assets;
// voter-hub-location.js and who-represents-me.js are not and arrive fresh. A
// shell holding v136 would serve the fresh resolver — which now publishes
// pdxSeatHolders — beside a cached sheet and workspace that never call it. Both
// fall back rather than break, so nothing would throw: the desk would simply go
// on tagging the wrong member as this reader's House seat and the Senate header
// would go on contradicting the pane under it, which is the whole defect.
// scripts/test-door2-holders.mjs pins all three surfaces against the Layton
// fixture.

// v136 - THE WORD-VS-ACTION CHIP CARRIES ITS DENOMINATOR, AND THE ISSUE DESK
// STATES ITS PENDING COUNT ONCE. Three defects, all of them a figure printed
// without the thing that sizes it or printed more times than it is true.
//   THE CHIP. The identity-block Word vs Action badge said "100% · Backs it up"
// beside a person's name, on a page that also carries a hundred formal acts, and
// most of the time it was standing on three statements: of the 187 chips this
// corpus can paint, 102 sit on exactly MIN_TESTED_ITEMS tested items — the
// publication floor and not one item more. The two integers that size the
// percentage were printed only in the section a screen below, which is the
// section the chip is a door to. It now says them in the same words the
// apparatus lid and the Official Record feed row already use for the same
// fraction: "84% · 5 of 14 tested · Backs it up", and the aria-label carries
// the fraction too. ANNOTATED, NOT SUPPRESSED: no new floor was invented, the
// fail-closed gate below MIN_TESTED_ITEMS is untouched, a three-of-three read is
// labelled rather than hidden, and two integers do not make the chip sortable —
// nothing reads them back, nothing orders on them, and it does not stand in for
// the formal record brief.
//   THE PENDING COUNT. A cold /i/rural_ag printed the same outstanding-rows
// integer four times in one frame: on the headline, in the people-rows sentence,
// in the partial note under it, and in the announced status line at the foot.
// One fact, four numerals, and a reader either reads a page anxious about its own
// fetch or hunts for the difference between four figures that are the same. The
// count is now stated once, in the sentence whose whole subject is the fetch;
// the other three still say a read is out, in the countless branch each of them
// already shipped, so no new copy was written. The v134 rule holds: the measure
// lede still leads with a mapped measure where there is one, and no pane says
// "nothing readable" over a card that lists H.R. 7567.
//   ONE MEASURE COUNT. The Eye's key card read measures off the static index
// while the pane's badge and /i/<key>'s letterhead both read the ledger's union
// of index-mapped and act-discovered measures. They disagreed out loud: warm
// on 29 of the 119 tracked keys the two readers gave different answers, and by
// a lot: climate_action 3 from the Eye against 10 from the ledger,
// border_security 2 against 6, broadband 0 against 2. There is now one
// reader, and it is the union.
//   AND A CLIPPED READ NO LONGER LOOKS COMPLETE. A truncated roll-call batch is
// the one failure of that fetch that arrives looking like a success: nothing is
// pending, nobody is cold, and both surfaces switch to the settled grammar over
// a record the data layer cut off at a row cap. The ranking's existing sentence
// about that cap is now a named constant, readable through the module that made
// the request, and both the desk pane and the file's letterhead print THAT
// sentence rather than a second wording of the same limit.
// FILES IN THIS BUMP:
//   · word-action.js        — compactBadgeHtml prints and announces the
//                              fraction; read(), the floors and the fail-closed
//                              gate are byte-identical.
//   · word-action.css       — .pdxwa-cbadge-den, quieter than the verdict word.
//   · door1-workspace.js    — the pending integer in one sentence; ledgerTrunc()
//                              and `trunc` on the ledger and the census; the
//                              issueMeasures export switched to the ledger union.
//   · door1-workspace.css   — .d1-led-trunc.
//   · issue-file.js         — clipped() and the letterhead's qualifying line,
//                              outside the busy gate that cannot express it.
//   · issue-file.css        — .pdxif-clip.
//   · issue-view.js         — TRUNC_NOTE hoisted to one const; votesTruncated()
//                              and truncNote() exported. The ranking's own markup
//                              is unchanged, character for character.
// ALL OF THESE ARE PRECACHED SHELL ENTRIES, so a warm device keeps serving the
// old chip and the old four-integer pane until CACHE_VERSION moves — which is
// what this line is. No floor, no mapping, no weight, no stance, no party score
// and no roster row moved, and PRIMARY is still a label (see
// test-primary-label-not-gate.mjs).
//
// v135 - PRIMARY IS A LABEL, AND NOW THERE IS A WALL SAYING SO. The engine had
// already been changed: a mapped act that reached an issue as a provision inside
// a larger measure is characterised in full, on the same depth, strength and
// dominance floors a flagged one is held to, and how it arrived is disclosed in a
// sentence beside the finding instead of subtracted from it. What was missing was
// anything stopping that from being undone. The one existing guard proves the
// rule by setting _RD_MIN_PRIMARY to 99 and watching nothing move, which catches
// a gate spelled with the constant and cannot see one spelled `(idx.primary || 0)
// < 1` - and there is a line shaped exactly like that live in consistency.js
// today, wording a sentence, legitimately.
//   So scripts/test-primary-label-not-gate.mjs now names every reference to the
// flag across the sixteen files of the record stack with what each one is for -
// thirty-six of them, of which exactly three ask a question of the primary count
// and all three answer it with a sentence - audits all 5,321 provision-only rows
// that hold a judged act on every surface that prints them, and then puts the
// gate back four times, in the four shapes it historically had, requiring the
// file to fail on each - and it forbids any file in the stack from describing the
// constant as refusing a read unless the sentence around the mention says so in
// the past tense, because a stale comment is a specification to the next author.
// One shipped comment that still described the retired gate as current was
// corrected. A second, in netlify/lib/vr-pack.ts, is knowingly left standing and
// named in the test: three guards freeze that file byte for byte, and the
// reader-facing copy of the same explanation in voting-record.js is correct.
//   · bill-detail.js       — the Big Picture note no longer credits
//                            _recordDirectionIndex with a not-incidental floor
//                            it has not had since August 2026, and says what the
//                            flag buys on that face instead: a printed label.
// NOTHING EXECUTABLE CHANGED: the only edit to a shipped file is the comment
// above. No floor, no mapping, no weight and no roster row moved, and
// the Direction Match ledger is byte-identical across all four mutated boots as
// well as this one - the record lane is not a Direction Match input and none of
// this may make it one.
//
// v134 - EMPTY WHILE LOADING IS A LIE, AND THE ISSUE DESK WAS TELLING IT. On a
// cold /i/rural_ag the page painted H.R. 7567 as the PRIMARY measure on the key
// and, three inches above the card, said "Nothing readable yet" and printed the
// menu's blank-calendar sentence. Both halves came from the same builder. They
// disagreed because they read different things: the measure list comes off the
// static index and is there at the first frame, while the census counts people
// whose formal rows are still in flight, and the busy census had been written as
// if a zero it had not finished earning were a finding about the issue.
//   The rule now is that the desk may not deny what is already on the page. The
// partial census leads with the mapped-measure count whenever no person row has
// landed yet ("1 measure on file maps here"), never with a word for nothing; the
// unfetched rows get their own sentence in their own voice — "People rows still
// loading — N not fetched yet. That is a fact about this read, not a finding
// about this issue." — so the pending read is described as a property of the
// request instead of a property of the key. The busy measure line no longer
// credits index-sourced measures to "the rows back so far", and a SETTLED key
// that holds mapped measures but no readable act says that in those words rather
// than reprinting the empty-calendar floor over a visible card.
//   TWO FILES MUST TRAVEL TOGETHER, which is what this bump is for:
//   · door1-workspace.js   — the census head, the pending-rows sentence and the
//                            measure-aware settled floor. A warm device holding
//                            v133 would keep printing the denial.
//   · door1-workspace.css  — the one new block that sets the pending sentence in
//                            the same weight as the disclosure above it, so it
//                            reads as the same kind of claim. Nothing restyled.
// No band, no floor, no mapping, no weight and no figure moved. The settled
// census HEADLINE is byte-identical to v133's — the only settled string that
// moved is the empty-lane sentence, and only over a key that holds mapped
// measures, where the calendar sentence was false. The bands still come from
// PDXConsistency.formalPatternIndex and nowhere else, the letterhead still
// publishes no integer while a read is out, a key with no mapped instrument at
// all still gets the menu's own blank-calendar sentence verbatim, and every
// person brief and every Direction Match read is byte-identical across a twin
// boot.
//
// v133 - THE ISSUE NAME WAS THE ONE WORD ON THE ROW THAT LED NOWHERE. A reader
// who opened Celeste Maloy on Farmers & Rural Communities got her thin read and
// the number of the bill behind it, H.R. 7567, and no way from there to either
// of the two things they would ask next: what does this key actually cover, and
// what did that measure do. Both answers already existed - the issue file at
// /i/<key> and the measure explainer inside the dossier row - and neither had a
// door on the surface where the question gets asked.
//   Three doors, no new product. The issue title on the dossier header is now a
// link to /i/<key>; the brief's pattern rows and the topic tree's leaves get the
// same file as a small named sibling, because on those two the name IS the
// button that opens the person's own record and an anchor inside a button drops
// the rest of the row on the floor. Every one of them asks pdx-issue-family.js
// for the address rather than spelling a path.
//   The ⓘ glossary now rides the tree leaf and the dossier header as well as the
// brief row, and rural_ag finally has a boundary behind it: two federal waves
// refused to map amendments to that key IN WRITING because it had none, so the
// scope was argued out in alignment-tool.js from the six instruments and three
// refusals on file, then transcribed into issue-scope.js. Not generated - a key
// with no argued boundary still says "No definition on file yet."
//   And the one-measure roll-up. A lane whose whole formal basis is a single
// vote used to render no roll-up at all, on the reasoning that the card below
// already names the bill; naming a bill is not teaching it, and that was the
// exact depth of record where the explainer door did not exist. It now renders
// at one, with a singular heading, the side said in words instead of counted as
// "1 advanced", and one clipped sentence of the curator's own mapping rationale.
// Clipping it required fixing the sentence splitter, which read the stop inside
// "H.R." as the end of a sentence and would have printed the string "R.".
//   sitemap.xml now lists /i/<key> for every key with a locked boundary or a
// formal mapping. No new score, no percentage anywhere new, no party framing, and
// the public lane still stays out of the formal figure.
//
// v132 - THE OUTLINE OFFERED TWO WAYS TO GO TO THE SAME PLACE. The file outline
// shipped with "Letterhead" and "Formal record" as separate rows, which is how
// the spine names those two stages - and on a member file they are one screen.
// The record brief renders immediately under the photo and the office, so the
// two rows scrolled a reader to positions a thumb-width apart, and a reader who
// wanted the top of the file had to guess which of two rows meant it. Two rows
// that go to the same place are not a finer-grained outline; they are a choice
// nobody can win.
//
// They are now ONE row, "Top of file", and it goes to the identity stage: the
// first paint of the file, the photo and the office, with the brief the next
// thing under it. On the phone chip row it is likewise one chip, because the
// chip row and the desktop rail have always been the same node in two skins and
// there is no way for them to disagree.
//
// It resolves to the STAGE and never to the hub inside it. The sticky pill rail
// sits between the letterhead and the status banners and carries figures; the
// share sheet can be over it. Both are chrome, and a jump that answered "take me
// to the top of this file" by parking a reader on a toolbar would be a worse
// answer than no row at all. The hub keeps its place in the scroll and keeps its
// own scroll-spy - the outline simply does not point at it, and headingOf() now
// skips any heading inside it rather than handing it focus. The top row names
// the heading it wants instead of taking the first one in source order: the
// person's name, which is what a reader sees first.
//
// The merged row is lit while EITHER the letterhead or the brief is the section
// on screen, and it releases the moment "All issues by topic" is the heading at
// the reading line. That took the spy from one watched element per row to one
// per stage, each tagged with the row it lights, so a folded stage keeps its
// watch even though it lost its line. The rule that picks the active row is
// unchanged and is still read off rects the IntersectionObserver already
// measured; nothing sweeps layout.
//
// The fold is conditional, not hardcoded. "Formal record" is dropped only when
// the top row actually resolved. A file that somehow mounted a brief with no
// letterhead keeps one "Formal record" row, on the brief heading, because then
// the brief IS the top of the file and no other row reaches it. Judge files are
// untouched: the judicial rows are byte-identical, they never had a letterhead
// row, and their formal section is a section rather than a fold.
//
// person-outline.js, scripts/test-person-outline.mjs. No section was added or
// removed, no score, percentage, party or Direction Match reached the outline
// copy, no stage order changed, the gutter scrollbar is untouched and formal
// tiers and Direction Match read byte-identically.
//
// v131 - THE FILE GOT LONG AND NOTHING NAMED ITS PARTS. A person file now runs
// letterhead, brief, strongest patterns, the whole topic tree, Word vs Action,
// money, the public lane and the evidence locker, and the only thing that told a
// reader where they were in it was the gutter ticks on the modal scroller. A
// scrollbar reports a fraction. It has no vocabulary, so it cannot say that a
// topic tree exists three screens down, and the thin rows that only live in the
// tree - Maloy - Farmers & Rural Communities sits under Economy, not in
// Strongest Patterns - were reachable only by scrolling until you recognised
// them. Long files bury thin rows, and the indicator that was supposed to help
// could not name a single one.
//
// So the sections got named. One control, two skins, built once per open from
// the DOM the spine assembler already left behind: at 1024 and up a sticky list
// in the person-file panel's own left column, below that the same rows as a
// wrapping chip row under the letterhead, beneath the status banners and above
// the first claim. The list is DERIVED, never declared twice - it probes for the
// .pdxsp-stage-<key> containers and the #pdxsec-<name> anchors that mounted, so
// a stage the file does not have has no row. Every row goes somewhere; there are
// no dead jumps. The member public lane is listed under the name it ships with -
// nothing has mounted #pdxsec-saydo since the gap sheet moved inside Word vs
// Action, so the row that exists says Flashpoints and lands on the Flashpoints
// heading. A judge file gets the judicial stages off the ids judge-file.js
// now puts on its own blocks - retention, JPEC, how the seat was filled, the
// honest empty formal record, prior retention, about the court - and gets no Word
// vs Action row and no money row, because a retention seat has neither and an
// empty row is a question the file cannot answer. Asking for the formal record
// lands on the brief, where it is stated in a sentence, not on the tree.
//
//   · person-outline.js    — new. The resolver, the two placements, the jump, and
//                            an IntersectionObserver scroll-spy rooted on
//                            #modal-body. Reuses window._pdxNavJump so a
//                            destination inside a deferred drawer is mounted and
//                            every closed lid above it opened before the scroll,
//                            then focuses the section's heading.
//   · person-outline.css   — new. Chip row and rail. The desktop panel grows by
//                            exactly the rail's width, gated with :has() on the
//                            rail being in the DOM, so the reading column keeps
//                            its 48rem and a file with no outline is unchanged.
//                            No position:fixed in the phone rules: the bottom of
//                            that viewport belongs to #modal-footer and the
//                            Add-to-team button in it.
//   · judge-file.js        — block() takes an optional id, the court strip carries
//                            one, and render() arms the outline. Judge files never
//                            called _pdxInitProfileNav, so they needed their own
//                            call. No copy, no gate and no status read changed.
//   · profiles-full.js     — one mount call in openModal's tail, after the pill
//                            rail. The outline rides that rail's existing re-arm
//                            signal, so a drawer mounting late gains its row.
//   · index.html           — the stylesheet on the same non-blocking path as the
//                            rest of the modal chrome, and the one new
//                            <script defer>. Precached as the shell's '/'.
//
// The gutter scrollbar is untouched - the ::-webkit-scrollbar rules on
// #modal-body are exactly what they were, and the outline is additive next to
// them. The pill rail above the hero, which is allowed to carry figures, also
// stays. The outline carries none: its copy is section names and the words "in
// this file", and the current row changes weight and gains an underline rather
// than a colour, because colour on this site means a rating. No score, no
// percentage, no party, no Direction Match promotion, no new site-wide nav
// destination, no stage reordered and no floor, mapping, weight or roster row
// moved. Every formal-record tier and every Direction Match read is
// byte-identical with this outline and without it.
//
// v130 - A DEPARTED JUSTICE'S FILE STILL WORE A LIVE BALLOT. v129 put judges in
// the All-Seeing Eye, and the search row for Diana Hagen said the right thing
// from the first day it shipped: no longer on the court. Tap it and the file
// that opened read UTAH - SUPREME COURT - RETENTION ELECTION across the top,
// over a justice who left the court in May 2026 and does not stand. Two
// surfaces, one fact, two answers - and the wrong one was the louder, in caps,
// above the name. A departed file wearing a live-ballot hero is the same class
// of lie as a partial census wearing a finished heading.
//
// The cause was that the two surfaces asked different questions. The search row
// asked the Lieutenant Governor's filed list whether it named this seat. The
// letterhead asked what court the judge sits on - and every judge on this
// roster sits on a Utah court, so every letterhead said retention election.
// That was wrong for ninety-four of the hundred and twenty-six: the one who
// left, and the ninety-three who sit and are simply not on this year's list.
// Thirty-two stand. Ninety-three do not. One is gone. The letterhead knew none
// of it.
//
// v130 makes the status a single reader. judicial-retention.js now publishes
// standing(pid), which returns exactly one of three locked sentences computed
// once from the filed slate - retention election, not on the 2026 slate, no
// longer on the court - and searchRows() was rewritten to call it rather than
// re-derive the same thing. There is no fourth status and a caller cannot mint
// one: a surface that wants to say anything about a retention seat has to ask
// which of the three it is looking at.
//
// judge-file.js reads that one call and branches the whole hero on it. A seat on
// the filed list is unchanged in every particular - Utah - Supreme Court -
// retention election, "stands for retention", November 3 2026, and the state's
// own filed question verbatim. A sitting judge who is not on the list gets the
// court and the seat and nothing else: no election line, no "stands for
// retention", no "Shall ... be retained?" printed as though a voter will see it
// this November, and a paragraph saying plainly that Utah does not put every
// judge on the same ballot and this seat is not among the names filed. A judge
// who has left gets "Utah Supreme Court - former justice", the roster's own
// leaving sentence, and no ballot chrome at all - the modal's top bar says
// former too, because "Utah Supreme Court - Justice" is a present-tense
// sentence about someone who no longer holds the seat. Her file, her seat
// history and her prior retention results all stay. What she loses is a hero
// that was never hers.
//
// The three states are visibly different rather than only textually different:
// the live eyebrow keeps the brighter ink and its rule, the other two are held
// at the muted weight the rest of the file already uses. Nothing in that colour
// scores a judge - brightness is about whether a ballot is live, and there is no
// direction in which it could read as approval.
//
// One more thing went out with it. Typing "Rawson" into the Eye ranked Brad
// Wilson above Judge Rawson, because "rawson" is a subsequence of "brad wilson"
// - b-R-A-d W-il-SON - and the fuzzy fallback let a name in on that alone.
// "Hagen" reached Hoang Nguyen the same way. Neither legislator's own fields
// hold the query anywhere: not the name, not the office, not the district, not
// the bio. The letters were scavenged across a space. A typo is a property of
// one word being mistyped, so the fallback is now measured one token at a time
// and the best token wins; a match that only exists by crossing from one word
// into the next scores nothing. No name is special-cased - the rule is the word
// boundary. "Massie" still finds Thomas Massie and "healthcre" still finds
// Healthcare.
//
// Judges are still not in CMP_DATA. Nothing here feeds Direction Match, Word vs
// Action, a formal-record tier, the publication floor or any score, no JPEC
// figure was invented, no legislative profile moved, and Hagen is still off the
// Door 2 band. Touched: judicial-retention.js, judge-file.js,
// judicial-retention.css, all-seeing-eye.js.
//
// v129 - THE EYE FOUND A JUDGE'S FILE ONLY IF YOU ALREADY KNEW HER NAME. v128
// built 126 complete judge files and gave them real addresses - /p/jill_pohlman
// renders a letterhead, a retention question, a JPEC line, a seat, an honest
// empty formal record and a prior-retention history - and then left exactly one
// door to them: the Door 2 ballot band, on a ballot page, for a voter whose
// county the map could place. Type "Pohlman" into the All-Seeing Eye and it said
// the eye finds nothing. That is because the Eye's people haystack is the union
// of CMP_DATA and PROFILES, and judges are deliberately in neither - which is
// the right call for the arithmetic and the wrong outcome for a search box. So
// the Eye now has a fourth kind, and it is a lane rather than a tenant.
//   · judicial-retention.js  the retention FACT for a search row, from the one
//                            module that owns it: SEARCH (three locked strings)
//                            and searchRows(), which walks all() and reports
//                            name, court, seat, district, unit, pid and one
//                            status - "retention election" if the Lieutenant
//                            Governor's filed slate carries the question, "not
//                            on the 2026 slate" if it does not, and "no longer
//                            on the court" for the one former justice on file,
//                            because "not on the slate" is true of her and
//                            still leaves a reader thinking she sits. The Eye
//                            asks; it does not infer.
//   · all-seeing-eye.js      kind: 'judge'. That one word is most of the safety:
//                            a judge row is not a 'pol', so it never reaches the
//                            saved/team badge, the cross-link chips, the Add to
//                            My Team / Compare / Share strip, or the formal
//                            partition, and judgeItem() additionally never asks
//                            Word-vs-Action, Receipts or Coverage for a badge.
//                            No party chip, no ring, no score, no photo, no
//                            "thin voting record". The count is a FOURTH slot in
//                            laneCounts that no denominator reads, so Formal,
//                            Public and Mandate genuinely print 0 on a
//                            judge-only search - a judge is not a legislator
//                            miss - while the group still answers the query, so
//                            the panel no longer says nothing was found. The
//                            group prints in the formal and public lanes alike
//                            with a note saying it is counted in neither. The
//                            index memo key gained the registry's row count,
//                            because the Eye is a sync script and the judicial
//                            files are deferred, so the first index is always
//                            built before they exist.
//   · firebase-boot.js       the roster pill stops promising a record that is
//                            not coming. A judge file is served from data that
//                            ships with the page, so "Loading the latest
//                            roster…" over one reads as a half-built file whose
//                            missing half is a voting history. Suppressed while
//                            a judicial pid is open, decided from the pid rather
//                            than a flag, and the error pill is untouched -
//                            "couldn't load the roster" is a true report about
//                            the rest of the app.
//   · judge-file.js          the public lane is hoisted into a court strip.
//                            publicLane() is keyed on courtKey, so every judge
//                            on a court sees the same rows; a section under her
//                            letterhead read as hers whatever the note said.
//                            The strip names the court in its heading and states
//                            the rule above the quotes instead of below them.
//                            Still data-gated, which today means Supreme Court
//                            files only.
//   · judicial-retention.css the court strip's frame.
//   · index.html             the judge row's neutral spine and the group note.
// Judges are still absent from CMP_DATA, from the sitemap publication floor and
// from compare-the-field. No floor, no mapping, no weight, no Direction Match
// input, no Mandate term and no formal tier moved. Legislative search and every
// Direction Match read are byte-identical with this lane and without it.
//
// v128 - ONE JUDGE NAMED, AND FOUR COURTS TOLD TO CHECK ELSEWHERE. v127 added
// judicial retention as an office class and shipped it half-blind: it could name
// one Supreme Court question and then tell a Davis County voter that the Court of
// Appeals had no certified list and that district, juvenile and justice courts had
// no map at all. Honest, and unfinished - a real Utah ballot carries a statewide
// Court of Appeals question and trial-court judges drawn by county, so "your
// actual ballot" was still missing most of the third branch. Two official sources
// the last pass could not reach are now reachable, and this is what they say.
//   · judicial-data.js         the whole roster, generated from official sources
//                              rather than typed: 124 judges from the state courts
//                              directory's own biography pages (6 Supreme Court, 7
//                              Court of Appeals, 78 district, 33 juvenile; court
//                              commissioners deliberately absent, because a
//                              commissioner is not a judge and does not stand for
//                              retention), plus the two rows no reachable source
//                              lists, both flagged and neither on a ballot. New
//                              DISTRICTS: the eight geographical divisions of Utah
//                              Code 78A-1-102, all 29 counties, each once - one map
//                              for the district AND juvenile courts, because that
//                              is how the statute writes it. SLATES[2026] is now
//                              certified: 32 retention questions read verbatim off
//                              the Lieutenant Governor's 2026 candidate filings
//                              (asOf 8/31/2026), each with the office it was filed
//                              under and its filing status. The uncertified caveat
//                              is retired for the courts that list names. Still no
//                              score, no party, no ruling, no holding, no PAC
//                              money, and every jpec is null because the
//                              commission's own site answers 401 on every report
//                              path - "no report on file" is the true answer, not a
//                              placeholder for an invented one.
//   · judicial-retention.js    owns the reading of that map and nothing else owns a
//                              copy: countyIndex() is built from DISTRICTS on first
//                              use, districtForCounty() returns null for anything
//                              the statute does not list, and ballot() now resolves
//                              the voter's district from the county the location
//                              owner publishes. A Utah voter gets the two statewide
//                              courts plus the trial-court judges of THEIR OWN
//                              division and no other. A county the map cannot place
//                              gets the missing-map sentence naming the county; the
//                              justice courts get a missing-ROSTER sentence naming
//                              the county, because that is the different thing that
//                              is missing there. slateQuestion() hands a surface the
//                              state's own wording; filedFor() lets a court with no
//                              rows say that a question WAS filed under it and that
//                              the courts directory places that judge elsewhere.
//                              Both fail-closed drops from v127 are unchanged: an
//                              ambiguous name is dropped and reported, and a judge
//                              with no retention date is not on any ballot.
//   · judicial-ballot.js       each row now says which unit put it there -
//                              "Statewide" or the named judicial district - and the
//                              band names the county and district the trial rows
//                              were resolved from, above them. A source conflict
//                              prints on the row it affects.
//   · judge-file.js            prints the retention question as the state filed it
//                              rather than a composed paraphrase, links the official
//                              biography every identity fact was read off, and
//                              carries the source-conflict and source-typo notes.
//   · judicial-retention.css   four new classes for those labels. Nothing restyled.
//   · voter-hub-location.js    pdxRepsForMe() publishes `county` off the curated
//                              area it already resolved, gated on matched && Utah.
//                              THE HANDSHAKE, and the whole reason for this bump:
//                              the band reads the county from the location owner and
//                              resolves nothing itself, so a device holding one half
//                              of this pair from the old version gets no county and
//                              every trial court reports its map as missing. Wrong
//                              in the safe direction, and still wrong.
//                              NOT on the precache list: it is a RUNTIME entry, and
//                              the runtime cache name carries CACHE_VERSION, so this
//                              bump is what drops the stale copy. Without it a warm
//                              device would serve the old resolver - which publishes
//                              no county at all - against the new band, and every
//                              trial court would report its map as missing on a
//                              ballot the map can actually place.
// The four judicial files and the stylesheet ARE precached ('/judicial-data.js',
// '/judicial-retention.js', '/judge-file.js', '/judicial-ballot.js',
// '/judicial-retention.css'), so the rename is what replaces them together rather
// than one at a time.
// The band is still a SIBLING of #bw-body, still absent from seats(), and still
// not in "N of 6 decided": a yes/no on one name is not a field of candidates and
// has no pick to save. No floor, no mapping, no weight, no Direction Match input,
// no Mandate term and no formal tier moved. The legislative read is byte-identical
// with these files loaded and without them.
//
// v127 - A BALLOT THAT NAMED SIX SEATS AND SKIPPED A BRANCH. A Utah ballot in an
// even year carries yes/no judicial retention - "Shall Justice X be retained?",
// unopposed, no party on the line - and November 3, 2026 is live. Door 2
// resolved two Senate seats, a House seat, a governor and two state chambers,
// called that "your ballot workspace", and said nothing at all about the third
// branch. That is not a missing feature; it is a completeness claim over a hole.
// This version adds retention as a new OFFICE CLASS and adds no scoring engine
// whatsoever.
//   · judicial-data.js         the Utah judicial roster as identity rows only:
//                              name, court, appointing governor, appointment and
//                              confirmation dates, next retention date, pid. No
//                              party, because party is not on the judicial
//                              ballot. No score, because a judge has no promise
//                              ledger to weigh an action against. No judge
//                              written into CMP_DATA, because a record in that
//                              roster inherits a party chip, a score ring, a
//                              promise count and the publication floor's "record
//                              still being built" notice, and every one of those
//                              would say something false about a court. The 2026
//                              slates are marked certified:false and every
//                              surface says the official list is not on file -
//                              one row is verifiable as standing for retention on
//                              that date and only that row claims it. Court of
//                              Appeals, District, Juvenile and Justice courts
//                              carry no rows at all rather than guessed ones.
//   · judicial-retention.js    the one owner of "what does retention say": six
//                              locked phrases (retained / not retained / stands
//                              for retention / JPEC recommends retain / JPEC does
//                              not recommend / no JPEC report on file), the
//                              banned list, the wall, and ballot(reps). No DOM.
//                              Outside Utah it returns before any row is built,
//                              so there is no code path that can put a Utah judge
//                              on an Ohio ballot; inside Utah the district,
//                              juvenile and justice courts report WHICH MAP IS
//                              MISSING instead of offering the nearest judge.
//                              Fails closed on a name collision: both records are
//                              dropped from the ballot and the drop is reported.
//   · judge-file.js            /p/<pid> for a retention seat. Intercepts the one
//                              openModal funnel so a judge never reaches the
//                              roster renderer - the letterhead is the court and
//                              the retention election, not Word vs Action, and
//                              there is nowhere on the surface for a figure. The
//                              formal lane says in words that this office does
//                              not vote bills; the JPEC block either quotes the
//                              commission with its source URL or says no report
//                              on file and points at judges.utah.gov. The address
//                              stays PDXPerson's, which owns it.
//   · judicial-ballot.js       the Door 2 retention band and the Utah-courts
//                              archive listing. The band is a SIBLING of #bw-body
//                              because sync() assigns that element's innerHTML in
//                              one write, and it never joins seats(): a retention
//                              question is a yes/no on one name, not a field to
//                              pick a winner from, so putting it in the "N of 6
//                              decided" denominator would make one counter measure
//                              two different acts.
//   · judicial-retention.css   both surfaces. Flat rules, no fill, no status
//                              colour, no ring and no chip that could read as a
//                              party badge; Retain / Do not retain is drawn as two
//                              inert ballot boxes, because the answer is the
//                              reader's to give at the polls.
//   · person-file.js           two guarded lines. record() consults the judicial
//                              registry LAST, after both rosters, so /p/<judge>
//                              resolves instead of answering a real address with
//                              "isn't someone we currently carry a record for";
//                              and the kicker branches on the file class first, so
//                              a floor built to ask "two cited positions or two
//                              sourced formal acts" cannot stamp "record still
//                              being built" across a record that is complete for
//                              what this office does.
//   · index.html               the four new <script defer> tags, the non-blocking
//                              stylesheet link, and precached as '/'.
// No Direction Match input, no baseline from opinions, no finance figure, no
// Mandate arithmetic and no summary of a holding. No ruling is read as a kept or
// broken promise. The publication floor did not move, the legislative DM and
// formal tiers read byte-identically with these files loaded and without them,
// and the appointing governor stays a fact about the appointment rather than a
// description of the appointee.
//
// v126 - A THIRD OF A REQUEST, WEARING THE GRAMMAR OF A FINISHED CENSUS. On a
// cold /i/climate_action the ledger opened with "3 people have a readable formal
// row on Climate action - 3 cut against", one band on the page, and slice chips
// that matched those same three rows. Every figure was true and the whole page
// was false: the reader had been taught that this issue IS three senators who
// cut against it, while five hundred and sixty records were still on the wire.
// The letterhead already refused to publish an integer under a live read; the
// people line underneath it did not, and a finished heading over a partial
// inventory is the same lie as a thin file wearing a finished one.
//   The gate is now the read, on every block of the pane at once. While any row
// is cold or any batch is in flight the headline names the settled count AND
// says what it is - "3 readable so far - still reading 560", followed by one
// sentence that it is not the count for this key - the split is marked as being
// of the rows back so far, the bands nobody has come back for are NAMED as
// closed rather than dropped as zeroes, and the chip row says its counts are of
// the rows on screen and that a direction with no chip is not a finding that
// nobody advanced it. When the rest lands, warmLedger's one settle repaint
// rebuilds the whole string from the settled ledger, so there is no order of
// arrival in which bands appear under a heading that still says three. Once cold
// and pending are both 0 the settled wording returns unhedged: a key that really
// does hold one band keeps that heading, because an empty band after a finished
// read is a finding and findings are printed straight.
//   · door1-workspace.js   - one ledgerBusy() predicate for the whole pane (the
//                            same cold-or-pending test the file panel's gate is
//                            written on), the partial headline and its
//                            disclosure line, the bands-still-closed sentence,
//                            the measure line's partial wording, the chip row's
//                            "counts the rows on screen" note, and the
//                            data-pdx-slice-part flag the DOM caption reads so
//                            "3 of 3 rows" says "on screen". Stale here means a
//                            warm device paints the old finished-inventory
//                            headline over a partial read.
//   · door1-workspace.css  - the partial census in amber, its two disclosure
//                            lines, and the chip row's matching note. Stale here
//                            means the disclosure paints as body text and the
//                            partial box looks exactly like a settled one, which
//                            is the whole defect back again.
// Nothing else moved: pdx-issue-profile.js, issue-file.js, issue-file.css and
// netlify.toml are unchanged this pass and travel behind the same version, the
// letterhead's busy gate and the measure banding are exactly as v125 shipped,
// and no second census, party token, floor, percentage or Direction Match read
// was added anywhere. Direction Match and the formal tiers read byte-identically
// with this pane loaded and without it.
//
// v125 - ONE LONG COLUMN OF MEASURES, AND THE SAME BILL TWICE IN IT. v124 gave
// the PEOPLE on an issue a filter row and left the MEASURES as they were: on
// /i/climate_action, thirteen cards down one column, H.R. 1 appearing twice
// because the bills index and the roll-call record each contributed a row for
// it, PRIMARY disapproval resolutions and floor amendments interleaved with no
// order a reader could see. Nothing was wrong on any single card; the SHAPE was
// unreadable, which on this pane is the same problem as a wrong figure.
//   The list is now filed into the bands its own cards were already labelled
// with - PRIMARY, provision, and machinery-only - each band showing its first
// four cards over its own "N more measures - same label" fold, and one row per
// instrument, because one row opens one measure. No new reading: the bands are a
// partition of the measures the census had already mapped, and the body the desk
// builds is byte-identical whether or not a fold is open, because a fold is a
// <details> and not a rebuild.
//   · door1-workspace.js   - the fold on the face (one card per instrument, keyed
//                            on the number the card's own door takes, with the
//                            better of the titles the two sources published), the
//                            three bands and their per-band cap, the machinery
//                            pill on a card that had a motion as well as a vote,
//                            and the band anchors published on
//                            PDXDoor1.issueCensus(key).proc.measures.bands. The
//                            procedural TALLY got stricter with them: it counts
//                            measures whose every act on file was machinery,
//                            where it used to count measures carrying any
//                            procedural act at all. Stale here means the file
//                            panel asks for `bands` that are not there and the
//                            measures row on the letterhead prints nothing.
//   · door1-workspace.css  - the measure bands and their folds. Deliberately
//                            quieter than a people band and under their own
//                            class names, which is also what keeps the people
//                            slice's walk from ever reaching a measure card.
//                            Stale here means the fold summary paints as an
//                            unstyled list marker.
//   · issue-file.js        - the measures row on the letterhead is now three
//                            doors rather than three words: each figure jumps to
//                            the band that holds exactly that many cards, using
//                            the anchors the desk published. Same busy gate - no
//                            integer while the record is still being read - and
//                            the note under it now says the three figures SUM to
//                            the total, because they do.
//   · issue-file.css       - those figures, inked and underlined like the "see
//                            the measures" control beside them, because they do
//                            the same job. No hex, same as before.
//   · netlify.toml         - UNCHANGED. Same /i/* → /index.html 200 rewrite.
//   · index.html           - UNCHANGED. No new module and no new script tag.
// No floor, no mapping, no weight, no roster row and no percentage of any kind
// appeared, and no share of a package is printed anywhere. A provision's vote
// still counts and still says so on the card. The slice chips above the people
// do not touch the measure list, because a slice of the people is not a slice of
// the bills. One consequence worth naming: the stricter procedural tally means
// the consistency module's locked "procedural gate" sentence now prints on no
// key at all - it used to print on stock_trading_ban, whose one measure carries
// 37 procedural acts and 179 substantive ones. The phrase stays wired and
// quotable; the record simply no longer meets it.
//
// v124 - A PHONE BOOK, AND NO WORD ON HOW THE ISSUE MOVED. A settled key files
// hundreds of people across five direction bands, and /i/climate_action handed a
// reader all of them in one column with no way to open a slice of it. The file
// also never said how the issue was TESTED - which measures were PRIMARY, which
// were a provision folded inside something larger, which act on file was floor
// machinery - so a reader could count the record without ever learning its shape.
// Both are views of the census the desk already computed. No new score, no second
// ledger, and the body the desk builds is byte-identical when no chip is pressed.
//   · door1-workspace.js   - the filter row above the bands (direction, vehicle,
//                            chamber, name) and the process figures published on
//                            PDXDoor1.issueCensus(key).proc. The slice is a DOM
//                            decoration, not a filtered build: the builder always
//                            emits the same string and the chips always paint
//                            unpressed, which is what keeps the desk and the file
//                            one paint. Stale here means the file panel asks for
//                            a .proc that is not there and prints no process
//                            block at all - the refusal it is written around, but
//                            also the whole point of this bump.
//   · door1-workspace.css  - that row: the chip groups, the pressed state, the
//                            name box, and the [hidden] rules the slice hides
//                            rows with. Stale here is the loud failure of this
//                            pass: v123's stylesheet has no rule for [hidden] on
//                            a person row, so a warm device would paint the chips,
//                            accept a press, and then show every row the slice
//                            had just excluded - a filter that visibly does
//                            nothing.
//   · issue-file.js        - the "how this issue was tested" block on the
//                            letterhead, under the inventory and behind the same
//                            busy gate: measures, people, acts by class, the
//                            consistency module's own locked sentence where it
//                            applies, and a jump to the measure cards rather than
//                            a second copy of them.
//   · issue-file.css       - that block. No hex, same as before.
//   · index.html           - UNCHANGED. No new module and no new script tag; the
//                            filter row and the process block are both built by
//                            files the page already loads.
// No floor, no mapping, no weight, no roster row and no percentage of any kind
// appeared. The slice offers no party chip and no sort - not by consistency, not
// by Direction Match, not by donations and not by likes - and it re-reads no
// record: every axis is a field somebody else already published on the row. A
// sponsorship is never called a vote. While the roll-call read is still out the
// process block prints nothing at all, exactly as the inventory above it does.
//
// v123 - THE ISSUE FILE GREW A LETTERHEAD. /i/climate_action printed the key's
// NAME and then went straight into the census: a reader who followed a citation
// to that address was never told what the key MEANS, how much is filed under it,
// or how to get back to the shelf it came off - and the family half of the crumb
// on the bar was a caption, so the one control that would have answered the last
// question was not a control. The record below it is unchanged and is still the
// desk's own builder, byte for byte.
//   · door1-workspace.js   - publishes the census it already computed as integers
//                            (PDXDoor1.issueCensus) so the file's inventory line
//                            is the same read as the prose two inches below it.
//                            Stale here means the letterhead finds no census and
//                            prints no figures at all, which is the refusal it is
//                            written around - but the new file panel would then
//                            be shipping without the one line this pass is for.
//   · issue-file.js        - the letterhead itself: key chip, the locked scope
//                            prose (or issue-scope.js's own "no definition on
//                            file yet"), the inventory, and two jumps. Plus the
//                            family crumb, which is now a button onto the desk.
//   · issue-file.css       - those blocks, and the crumb's core half restyled
//                            from caption to control. No hex, same as before.
// No floor, no mapping, no weight, no roster row and no percentage of any kind
// appeared. Every integer on the new line arrived from the desk's census as an
// integer, and while the roll-call read is still out the line prints no figure at
// all - it says it is reading, exactly as the ledger under it does.
//
// v122 - TWO DOORS THAT DID NOT OPEN, AND A FILE WITH NO WAY IN. The Eye's
// answer to "climate" paints a family row and its leaf rows, and on a page with
// the desk already mounted neither one did what it said. The family row called
// pdxDoor1Issue(core), which re-syncs the desk in place and does NOT scroll when
// the desk is already in issue mode - so the panel closed, the desk repainted
// below the fold, and the reader saw nothing change. The leaf row called that
// same desk door FIRST, so it never reached its own file: the desk scoped itself
// to the key while the row's own href said /i/<key>. And a reader already scoped
// to a leaf on the desk was looking at the file's body with no control anywhere
// that said it had an address.
//   · pdx-issue-profile.js - the sequence adopt() runs was reachable only from
//                            the path, so every surface that wanted to send a
//                            reader to a file had to reassemble it. It is one
//                            named door now, PDXIssueProfile.open(key): resolve,
//                            refuse a family (a core has no single ledger), raise
//                            an already-open file rather than swallowing the tap,
//                            else commit the pick quietly, mount the panel, stamp
//                            the address and title the tab. It answers false and
//                            never writes location - this module hands the
//                            address out, it does not take the document over -
//                            so a caller whose page has no stage still owns its
//                            own <a href>.
//   · issue-file.js        - focus(), for a tap on a file that is already open:
//                            re-assert hidden/display, re-take the body lock and
//                            focus the panel. Nothing repainted, nothing scrolled
//                            back to the top, no census built here as ever.
//   · all-seeing-eye.js    - issueDoorTry() splits by shape properly. A family
//                            picks AND lands: pdxDoor1Issue(core) then the desk's
//                            own lander, PDXDoor1.toDesk('issue'), with the Eye
//                            panel lowered on the way past so the desk it opened
//                            is the thing on screen. A leaf goes to the file's
//                            door first and to its /i/ address second, which is
//                            the string the row already carried. The bounded cold
//                            ladder is unchanged.
//   · door1-workspace.js   - one control on the lede of a LEAF scope, "Open issue
//                            file", a real anchor on the path asked of the module
//                            that owns /i/ (never spelled here), answered in place
//                            by the same opener the Eye's leaf row uses and handed
//                            back to the browser on a modified or middle click.
//                            A family scope gets none: the child shelf is the way
//                            in, and a control promising a file for a core would
//                            be the same broken promise this pass came to fix.
//                            The control sits ABOVE the shared body, so what the
//                            desk paints below it is still byte-for-byte what
//                            /i/<key> serves.
//   · door1-workspace.css  - .d1-filedoor, that control: a quiet link with the
//                            address printed beside the label, deliberately not a
//                            chip - the chips change the scope, this one opens the
//                            scope already chosen.
// netlify.toml's /i/* rewrite and issue-file.css are unchanged by this pass and
// still carry that address; they are named here because the address, its stage
// and its stylesheet ship together or not at all. No percentage, no Direction
// Match change, no new key, no roster row, no party control anywhere, and no
// PDXIssueView for a family. 8245 warming and the Mandate lane were not touched.
//
// v121 - A FAMILY IS A DOOR, NOT A LEAGUE TABLE OF PEOPLE. "open the full Climate,
// Energy & Land ledger" and the topic chip on a person's file both mounted the
// consistency overlay: politicians ranked head to head, with Any party / R / D /
// Ind pills over the list. A family holds seventeen tracked keys and is not a leaf
// file, so the ranking was person-vs-record on a question nobody asked, and the
// party pills sorted the people answering it by caucus.
//   · issue-view.js      - ONE GATE, in open(): a key that resolves to a family
//                          (empty focusKey) never paints a ranking. It hands the
//                          key to window.pdxDoor1Issue() and the desk reads out
//                          that family's keys; a deferred desk is waited for on
//                          the same ladder the Eye uses, and the last resort is
//                          the family's own address, never a substitute ranking.
//                          renderChrome() carries the same wall, so a view that
//                          got there another way still leaves. The old fallback
//                          that re-parented an unclaimed key into coreIssues()[0]
//                          is gone — a stranger's family is not an answer. The
//                          overlay's own switcher chips and its widen control now
//                          open the desk instead of clearing focusKey in place.
//                          Every party control is deleted: the four pills, their
//                          handler, and the party clause in applyFilter(). The
//                          front door names what it opens — families of tracked
//                          keys, with each card's key count and documented count.
//   · issue-view.css     - the three caucus-tinted pill rules removed; nothing in
//                          this file paints a party any more.
//   · door1-workspace.js - the bundle footer's ledger link calls pdxDoor1Issue()
//                          with the family key and says what is behind it ("open
//                          its 17 keys"), counted off the same childKeys() the
//                          family note reads. window.pdxDoor1IssueFace, whose
//                          middle branch was the ranked overlay, had no caller
//                          left and is gone: this desk has one issue door.
//   · stance-helpers.js  - the topic chip on a person's file printed the FAMILY
//                          label and handed the LEAF key to the overlay. It now
//                          reads out the key's own label and opens the desk on it.
//   · index.html         - the front door's label, the quick-jump chip and the
//                          three nav entries said "Issues Ranked"; they name the
//                          record now. Precached as the shell's own '/'.
// Consistency ranking still exists and still computes the same way — Door 1 reads
// buildRanking(core, '') for its family inventory, unchanged — it is simply no
// longer a destination a formal bundle footer or a person's chip can open. No
// percentage, no Direction Match change, no new key, no roster row and no figure
// moved, and Eye Formal still paints no 882 block.
//
// v120 - THE MEASURES SLICE IS NOT GOVERNED BY A CLOCK. 8245 was still denied in
// preview: typing it painted "Formal 0" and "The eye finds nothing for 8245", and
// then the same query painted Legislation & Bills · Emergency price relief
// memorandum. The first frame was a denial of a record already on the wire.
//   · all-seeing-eye.js — v119 moved the warming ceiling's clock to
//                         DOMContentLoaded, which was right and not enough. The
//                         memo lives ONLY in the paged /measures list, a hundred
//                         rows a request, and on a cold function that walk runs
//                         well past eight seconds — so the deadline expired while
//                         the pages were still landing and the panel reported an
//                         index it had not finished reading. The measures lane is
//                         off the clock now: it is warm when its own request has
//                         ENDED (rows, none, or a failure) and cold until then,
//                         and a cold slice gets a loading line in the measures
//                         group instead of a zero. Two facts about the request can
//                         still end the wait — it went quiet for thirty seconds,
//                         or bills.js never executed at all — and neither is a
//                         parse clock: the window is stamped when the request goes
//                         out and re-stamped by every page that lands, so a long
//                         walk that is still delivering never trips it. The ceiling
//                         is unchanged for the three lanes that need it (the
//                         roster, the register, the issue library wait on passive
//                         globals that never announce their own absence). Also:
//                         PDXBills.list() swallows a failed request and hands back
//                         the INLINE marquee index, which the eye stored as the
//                         live measures list and then reported on — a silent
//                         permanent denial of every measure that lives only in the
//                         database. A fallback is no longer mistaken for a
//                         response; it is asked once more, then settled. And the
//                         lane control's count reads "…" rather than 0 while a
//                         lane feeding it is still loading, because "Formal 0" is
//                         the denial sentence printed as a number.
//   · index.html        — one class for that count's waiting state. Nothing else
//                         restyled, and it is precached as the shell's own '/'.
// No floor, no mapping, no weight, no roster row and no figure moved. Readiness
// governs WHEN a zero may be published, never what ranks: the same query against a
// loaded index returns the same rows in the same order as before this bump.
//
// v119 - THE EYE DOES NOT DENY A RECORD THAT HAS NOT ARRIVED, AND AN ISSUE ROW
// WAITS FOR ITS DOOR. Three files travel together, and the bump is the only way a
// warm device gets any of it:
//   · all-seeing-eye.js — the warming ceiling was measured from a mid-parse boot
//                         while every source it waits on is deferred, so on a slow
//                         load it expired before any lane had a turn and the panel
//                         printed "The eye finds nothing" for a measure the record
//                         holds (8245 was denied that way). The clock now starts at
//                         DOMContentLoaded; the deadline itself is unchanged. The
//                         issue REGISTER became its own lane — every issue FILE row
//                         is built from ISSUE_MAP, which no other lane's readiness
//                         spoke for — so a cold register gets its own loading line
//                         in the group the answer will appear in, and the all-empty
//                         panel now prints one such line per warming category
//                         instead of a bare sentence. And the family/leaf rows wait
//                         for the deferred desk and address book on the same
//                         cold-arrival schedule door1-workspace.js already uses,
//                         because a tap that reached for a module the page had not
//                         executed yet did nothing at all.
//   · bill-detail.js    — the topic and provision chips on an EXECUTIVE measure
//                         said "A Yea advances this". Nobody voted on an executive
//                         order; the sheet's own letterhead says so an inch above.
//                         The direction is unchanged and so are the classes every
//                         count and colour reads — only the actor: "As issued,
//                         advances this".
// No floor, no mapping, no weight, no roster row and no figure moved. Nothing that
// ranks, scores or counts was touched: the eye's readiness governs WHEN a zero may
// be published, never what ranks, and the chips restate a direction the curators
// already recorded.
// v118 - THE TITLE STOPS DOING THE TALKING. A measure sheet opened on a number,
// a title, a date and a link, and on a presidential memorandum the title is
// "Delivering Emergency Price Relief for American Families and Defeating the
// Cost-of-Living Crisis" — a name that lists no lever at all: no rule, no
// deadline, no dollar, nothing a reader could check. The archive's own
// description was on the page the whole time, printed only inside a closed
// disclosure BELOW the census, which is where a reader looks last. A reader who
// took the title as the description was handed a slogan and told it was a
// finding.
//   · bill-detail.js       - the description now leads the identity block, above
//                            the topic chips, printed verbatim with the official
//                            URL repeated beside the prose ("Read from Federal
//                            Register ↗") — because a plain-language summary is a
//                            reading of a document and a reading with no document
//                            next to it is an assertion in a nicer font. ONE
//                            FIELD, ONE PRINTING: the identity row and the prose
//                            fold read the same vr_measures.summary column and
//                            exactly one of them renders it. A description short
//                            enough to read as a list of levers goes up; the
//                            ingested section-by-section wall of an omnibus stays
//                            folded, verbatim, because promoting two thousand
//                            characters into an identity row would bury the five
//                            facts that block exists to state. NOTHING IS
//                            GENERATED: no summary is ever derived from a title,
//                            and a description column holding nothing but the
//                            measure's own name is read as EMPTY, so the locked
//                            line "No plain-language summary on file yet" prints
//                            instead of a title wearing a summary's label. That
//                            line, the executive-act copy, the disapproval-measure
//                            clarifier and "Standing describes the instrument, not
//                            its effect." are all untouched, and a floor bill with
//                            an empty chamber file still says no vote is on file.
//   · index.html           — UNCHANGED, and precached as '/', so a warm shell
//                            pairs the new sheet with the same page it always did.
//   · door1-workspace.js  — UNCHANGED. The desk did not move for this pass, but
//                            it is named here because it is re-fetched anyway:
//                            the bump renames both cache buckets, so every
//                            precached shell asset travels together whether or
//                            not its bytes changed.
//   · door1-workspace.css — UNCHANGED, and travels for the same reason. A desk
//                            served from the old bucket beside a sheet served
//                            from the new one is the one mismatch a version
//                            bump exists to prevent.
// The prose itself is data, not code: one migration
// (20261027000000_vr_instrument_lever_summaries_w1) fills vr_measures.summary for
// exactly two already-mapped executive instruments — Presidential Memorandum,
// 90 FR 8245 and Executive Order 14162 — written from the Federal Register text
// each sheet already cites, levers only, with the document URL recorded beside
// the prose in the migration. A stale shell here would show the new summaries in
// the old place (folded) rather than show anything false, which is why the bump
// is small; it is still a bump because bill-detail.js is a precached shell asset
// and the reader who benefits from the fix is the one who never re-fetches it.
// No floor, no mapping, no weight, no roster row, no issue key and no figure of
// any kind moved. No percentage, no party and no effect claim entered any copy:
// standing describes the writing, not its effect. Every person brief and every
// Direction Match read is byte-identical across a twin boot.
//
// v117 - A FAMILY IS A DOOR, NOT AN ADDRESS; AND A RANKING IS NOT A FORMAL
// ANSWER. Two defects with one shape: a surface promising a document that does
// not exist. (1) The All-Seeing Eye painted a core issue row — "Climate, Energy
// & Land" — as <a href="/i/climate_energy">. A core is a FAMILY of keys, not a
// key: resolveIssue() gives a core an empty focusKey and issueProfileHtml()
// scopes a census to ONE key, so there is no file at that path to mount. Tapping
// the row navigated, the panel refused the empty body, and the reader was left on
// the front page having been told a file was there. (2) In the FORMAL lane the
// Eye led with the Word-vs-Action ranking — "Climate, Energy & Land · Ranked by
// consistency · who backs up their words first", party letters down the rows and
// "See all 882 people ranked" beneath it — which is a characterisation of 882
// people and not the formal file the query asked for.
//   · all-seeing-eye.js    - a family row is a <button> now, not an anchor: same
//                            body, same family tint, same tap, no citation. The
//                            new issueFileHref() answers "is there a file at this
//                            address" — published ISSUE_MAP leaf AND not one of
//                            the thirteen cores — and a row only becomes an <a>
//                            when it says yes, so a leaf row (Protect Public
//                            Lands) still carries href="/i/lands_preserve"
//                            exactly as before. Activating a family row calls the
//                            desk's one issue entry point, window.pdxDoor1Issue
//                            (core), which is the same pick the desk's own chip
//                            makes — the family shelf with its child keys visible
//                            — and never PDXIssueView. The consistency ranking
//                            block does not render in FORMAL at all now (it was
//                            already absent from MANDATE); PUBLIC still holds it,
//                            unchanged, because that lane is where a reading of
//                            who backs up their words belongs. Formal's order is
//                            untouched otherwise: issue files, then families,
//                            then people with a formal row, then measures. The
//                            key card keeps its address for copy and new-tab —
//                            see pdx-issue-profile.js, which is what makes that
//                            address honest for a core.
//   · pdx-issue-profile.js - the cold arrival at /i/<coreKey> stops pretending.
//                            Before the stamp, before the title and before the
//                            canonical, a core id opens the desk on that family
//                            and raises the app's own honest notice: "<label> is
//                            a family of N keys, not a single file — its records
//                            are the keys filed under it." Nothing about that
//                            address claims a file exists at it: no replaceState,
//                            no canonical rewrite, no document title, no empty
//                            panel. A leaf address is completely unchanged and
//                            still stamps, titles and mounts the one census.
//   · door1-workspace.js   - the desk says the same sentence the notice does,
//                            above the bundle inventory, so a reader who arrived
//                            by tap and a reader who arrived by link are told the
//                            same thing. issueProfileHtml(key) is UNTOUCHED and
//                            is still the one leaf census; no key was minted.
//   · door1-workspace.css  - one small note style for that sentence.
//   · sw.js                - this note and the bump. The desk, the address module
//                            and the desk's stylesheet are precached and the Eye
//                            is a runtime entry, so the bump renames both buckets
//                            and a warm device cannot pair the new arrival with
//                            the old rows or the reverse.
// NOTHING ELSE MOVED. No score, no percentage, no tier, no party sort, no new
// ISSUE_MAP key and no Direction Match change: every person brief and every DM
// read is byte-identical across a twin boot. The Mandate lane is exactly as v116
// left it, the executive-act copy is untouched, and /i/<leaf> files render the
// same markup they did before this pass.
//
// v116 - A MANDATE IS A THIRD LANE, NOT PUBLIC AND NOT FORMAL. v115 gave the
// All-Seeing Eye two lanes, and that left the site's third kind of document with
// nowhere honest to sit. A People's Mandate item is a PROPOSED VEHICLE. In the
// public lane it reads as a quote — a thing somebody SAID — when a reform nobody
// has spoken about yet is not that. In the formal lane it reads as a measure — a
// thing that was VOTED ON — when a proposed vehicle has no tally at all, not even
// a failed one. Both readings lend the document a standing it has not got, and
// both are the same error in opposite directions, so the reform gets a lane of
// its own with its own label and its own empty sentence.
//   · all-seeing-eye.js    - the control is three-state now: Formal record
//                            (default) | Public & spotlights | Mandate. FORMAL
//                            and PUBLIC are unchanged in what they hold and how
//                            they rank, and now hold ZERO mandate rows; MANDATE
//                            holds People's Mandate reforms and nothing else — no
//                            /i/ file row, no family row, no spotlight, no person.
//                            The index gained a FOURTH category, read from the one
//                            registry the bridge already publishes
//                            (window._pdxMandateItems in index.html); no second
//                            copy of the list and no key minted here. A mandate
//                            row carries the reform, the word "proposed vehicle"
//                            and the tracked issues it is filed against — and by
//                            construction no formal pattern chip, no Word-vs-
//                            Action figure, no percentage, no party letter, no
//                            action strip and no "See who backs it up", because
//                            relBlock(), actionsFor() and savedKeyFor() all
//                            decline a kind they do not know. The row's door is
//                            the mandate surface that ALREADY EXISTS —
//                            _pdxMandateFocusReform(agendaId), then
//                            _pdxMandateFocus(issueKey), then #agenda — so no new
//                            workshop was invented this pass. The count under the
//                            control now names the OTHER TWO lanes and how many
//                            hits sit in each; the mandate count lives in its own
//                            slot and is added to neither of the others, so no
//                            formal denominator grew by one because a reform was
//                            filed. Switching lanes still does not touch the query
//                            string: input.value and curQ are untouched, and an
//                            expanded group survives the switch.
//   · index.html           — the third control's styling (a dashed violet spine,
//                            the visual form of "proposed", against the solid
//                            spine an issue file gets for a record that exists),
//                            plus the empty state's own block. The mandate bridge
//                            itself is UNCHANGED: MANDATE_ITEMS, _pdxMandateItems,
//                            _pdxMandateFocus and _pdxMandateFocusReform are all
//                            exactly as they were, and this pass only reads them.
//                            Precached as '/', so it travels here.
//   · sw.js                — this note and the bump. The Eye is a runtime entry
//                            rather than a precached one, which is this file's own
//                            long-standing choice for it; the bump renames both
//                            buckets so a warm device cannot pair the new page
//                            styling with the two-lane script or the reverse.
// THE EMPTY LANE IS SHIPPED, NOT HIDDEN. A search no reform answers prints "No
// mandate on file for this search. A mandate is a proposed vehicle — not a vote
// and not a quote." and the lane stays in the control, because empty is the
// honest state and a missing lane is not an answer. Sentence or cards; never both.
// NOTHING ELSE MOVED. No score, no percentage, no tier and no pattern was added
// or changed. A mandate cannot enter formalPatternIndex, Direction Match or Word
// vs Action, and none of the three was touched: every person brief and every
// Direction Match read is byte-identical across a twin boot. issueProfileHtml(key)
// is still the one issue census. Finance is untouched, the DM floors did not move,
// and linking a mandate to a later roll call is deliberately NOT in this pass.
// v115 - ONE BOX, TWO LANES; AND AN EXECUTIVE ACT STOPS PRETENDING IT NEEDED A
// VOTE. Two defects, one cause: a surface answering two different questions into
// one shape. (1) The All-Seeing Eye ranked issue files, core bundles, spotlights
// and name hits into a single list called "Issues & Hot Topics", where a sourced
// investigation and a formal issue file competed on the same score for the same
// slot — so "land pres" could put a wildfire spotlight above Protect Public Lands,
// and a reader looking for the record got a story. (2) A presidential memorandum
// was greeted with "No recorded roll-call votes for this measure yet", which tells
// a reader a vote was due and that this archive is missing it. Both are false, and
// the "yet" promises a tally that will never arrive.
//   · all-seeing-eye.js    - the results carry a two-state control: Formal record
//                            (default) | Public & spotlights. FORMAL holds issue
//                            files and the families they sit in, then people with
//                            a formal row first, then measures; PUBLIC holds
//                            spotlights, quotes and stated positions. Neither lane
//                            can paint the other's rows, cross-link chips
//                            included, and every group is labelled. The index
//                            gained a THIRD category over the issue library where
//                            it had one: every published ISSUE_MAP key is now a
//                            file row addressed at /i/<key>, a core is a FAMILY
//                            row that opens the child shelf, and a spotlight is
//                            neither. NO NEW SCORE: rank(), the comparator and the
//                            personal boost are byte-for-byte v114's, the toggle
//                            re-ranks what was already indexed, and switching lanes
//                            does not touch the query string. NO PARTY SORT: the
//                            party letter is a haystack term and an avatar chip and
//                            is asserted inert by rotating every letter in the
//                            roster and comparing the painted order. A runtime
//                            entry rather than a precached one, and the runtime
//                            cache is keyed to this version, so the bump is what
//                            retires the old copy.
//   · bill-detail.js       - a measure-level isExecutiveAct(m) (measure type
//                            executive_order | proclamation | memorandum, or
//                            chamber executive, mirroring
//                            db/exec-action-types.json and held to it by
//                            scripts/test-exec-vocab.mjs). On such an act the
//                            letterhead's teaching line and the vote section print
//                            the process instead of the absence: one official
//                            issued it, it does not go to a House or Senate roll
//                            call, the formal record is the issuance and any later
//                            revoke/supersede rather than a yea/nay, a later vote
//                            on a related disapproval resolution belongs to that
//                            measure, and standing describes the instrument and not
//                            its effect. The section heading changes with the copy,
//                            because "Roll-call votes" over a paragraph saying
//                            there are none is a promise it cannot keep. A BILL IS
//                            STILL A BILL: a chamber measure whose roll-call file
//                            is genuinely empty goes on saying so, which is the
//                            guard that stops the fix becoming a blanket excuse for
//                            every missing tally in the archive. And where no
//                            plain-language description is on file, the identity
//                            block says "No plain-language summary on file yet"
//                            beside the official source link — nothing is
//                            generated from the title, because a title is what an
//                            act is called and not what its text does.
//   · index.html           - the lane control's stylesheet: the two-button group,
//                            the per-lane count, the sentence saying where the
//                            other half went, and the [data-ic] rail on a file or
//                            family row. Precached as the shell's '/', so it
//                            travels here. STALE HERE IS THE WHOLE REASON FOR THE
//                            BUMP: v114's stylesheet has no rule for
//                            .pdx-eye-lane, so a warm device would receive two
//                            unstyled buttons above the results with no indication
//                            which lane is on — the one-list panel again, with a
//                            control the reader cannot read.
//   · issue-colors.js      - UNCHANGED, and named because the formal lane's file
//                            and family rows now ask it for their tint through the
//                            same styleFor(key, familyLookup) call Door 1's chips
//                            already make. Stale here and the Eye's family row and
//                            the desk's core chip would be answered by two
//                            different tables.
//   · pdx-issue-family.js  - UNCHANGED, and still the single reader of the single
//                            parent table. coreOf(key) is what names a file row's
//                            family, childrenOf(core) is what a family row counts,
//                            and profileUrl(key) is still the one place /i/<key>
//                            is spelled.
//   · alignment-tool.js    - UNCHANGED. No key was added, moved, reparented or
//                            relabelled; ISSUE_MAP is simply now enumerated by the
//                            Eye as well as by the desk.
//   · pdx-issue-profile.js - UNCHANGED. A file row is an address, and this is the
//                            module that answers it.
//   · issue-file.js        - UNCHANGED. The stage a file row opens onto.
//   · issue-file.css       - UNCHANGED. That stage's chrome.
//   · door1-workspace.js   - UNCHANGED, and still the ONE builder.
//                            issueProfileHtml(key) is the one issue census; the
//                            Eye gained no second one, and a family row opens the
//                            child shelf through pdxDoor1Issue exactly as a chip
//                            tap does.
//   · door1-workspace.css  - UNCHANGED. No desk markup moved.
//   · stance-tree.js       - UNCHANGED. The person file's topic tree still groups
//                            by the same coreOf() the new family rows read.
//   · netlify.toml         - UNCHANGED. The /i/* → /index.html 200 rewrite is what
//                            makes a file row's address resolve, and is named here
//                            so a reader of this note can see the whole path.
// No key, no reparent, no mapping, no floor, no weight and no figure of any kind
// moved. No percentage entered either lane, no party string is a sort key in
// either, no new research was written for the summary hole, and Finance, Mandate
// and Direction Match are untouched. issueProfileHtml(key) is still the one issue
// census, and every person brief reads byte-identically with these modules loaded
// and without them.
//
// v114 - THE ISSUE FILE WEARS THE FAMILY'S COLOUR, AND TWO LABELS STOP OVERCLAIMING.
// Three defects in one pass, and they share a cause: a surface printing something
// it had not asked the owning module for. (1) v113 gave /i/<key> a stage, and the
// stage's identity bar was the panel's own grey — so a reader who tapped a green
// child chip on the desk arrived at a file that looked like a different subject.
// (2) lands_preserve is an issue-file-first key whose boundary has been argued in
// writing for a while — in the mapping rationales in consistency.js — while its ⓘ
// still printed "No definition on file yet." (3) The issue overlay's "who the
// record reads" block listed every published position under that heading, including
// rows the formal-pattern index cannot read at all, which is the heading claiming a
// formal read for a member who has none.
//   · issue-file.js        - the identity bar now asks PDXIssueColors.skin(key)
//                            with the family table as its lookup and emits the
//                            shared [data-ic] gate plus the four inline custom
//                            properties — the SAME call and the same string Door 1
//                            already emits on a child chip, so the two surfaces
//                            cannot become two different greens. It still computes
//                            nothing and still holds no palette: a key that lands
//                            on no Core National Issue gets no attribute and the
//                            bar is exactly the bar v113 shipped.
//   · issue-file.css       - spends those properties on three things and no more:
//                            a 4px rail down the left of the block, the title's
//                            ink, and the crumb's arrow and child half (the split
//                            the live crumb under the census already uses). Every
//                            rule is [data-ic]-gated, so the fallback is the
//                            absence of the attribute rather than an "unthemed"
//                            hue. NO HEX IS AUTHORED IN EITHER FILE — the chrome
//                            greys are written in this sheet's own rgb() notation,
//                            which makes a `#` here a palette colour re-typed by
//                            hand. Stale in either file and the reader gets a bar
//                            with a rail and no colour to paint it, or a colour
//                            token nothing spends.
//   · issue-scope.js       - three keys gained a locked entry, each TRANSCRIBED
//                            from the mapping rationales that already argue its
//                            boundary and from nowhere else. lands_preserve: what
//                            a protection kept in place is, why the same acres
//                            read on the resource-development key when they are
//                            opened up instead, and why wildlife and wilderness
//                            measures file here. lands_energy: the other half of
//                            that mirror, and what separates it from Expand
//                            Domestic Energy Production, which takes no view on
//                            who owns the ground. restraint: an order removing
//                            forces from an unauthorised engagement against an
//                            appropriation that sustains one, and why the
//                            who-decides half is war_powers and not this key.
//                            The wall gained the clause that admits a
//                            mapping-site rationale as a source — only where it
//                            argues a boundary, and only with the rows it came
//                            from named in a comment. Nothing else was filled in:
//                            every scope comment over ISSUE_MAP was already
//                            transcribed, and the keys still blank have only
//                            single-measure rationales or nothing argued at all.
//                            Inventing a scope for those is the thing this module
//                            exists to refuse.
//   · issue-page.js        - the "who the record reads" block now lists only rows
//                            PDXConsistency.formalPatternIndex.rowFor(pid, key)
//                            can actually read — one function, the same one the
//                            bands above it are built from, asked directly. A row
//                            still checking (the warm lane has not settled) stays,
//                            because "still looking" is not a claim; a row with
//                            nothing formal on file leaves, and the count of rows
//                            held back is printed under the block in plain words
//                            pointing at each member's own file. The inventory it
//                            counts is unchanged and the warm repaint now repaints
//                            the tally with the block, so the figure cannot go
//                            stale a second behind the rows. Runtime-cached rather
//                            than precached, and the runtime cache is keyed to this
//                            version, so the bump is what retires the old copy.
//   · issue-colors.js      - UNCHANGED, and named because it is the ONE palette
//                            both surfaces now ask. Stale here and the file's bar
//                            and the desk's chip would be answered by two
//                            different tables.
//   · consistency.js       - UNCHANGED, and named twice over: it is where the
//                            transcribed boundary was argued, and formalPatternIndex
//                            is the reader the overlay's heading now defers to.
//   · door1-workspace.js   - UNCHANGED. Still the one builder of the census the
//                            panel mounts, and still the surface the new bar is
//                            asserted to MATCH byte-for-byte on colour.
//   · pdx-issue-family.js  - UNCHANGED. coreOf(key) is the lookup the bar hands the
//                            palette, so the file and the chip resolve one family.
// No key, no reparent, no mapping, no floor, no weight and no figure of any kind
// moved. No percentage, no party and no Direction Match entered any of these
// surfaces. issueProfileHtml(key) is still the one census, and every person brief
// reads byte-identically with these modules loaded and without them.
//
// v113 - /i/<key> OPENS A FILE, NOT THE HOMEPAGE DESK. v112 gave the child ledger
// an address and it resolved correctly — /i/lands_preserve found the key, committed
// the same pick a chip tap commits and painted the same census. What it had no
// destination for: the arrival went through window.pdxDoor1Issue and stopped, and
// that function's job is to paint THE DESK. So a reader who followed a citation
// landed on the homepage — the hero ("Live from the record"), the whole of Door 1's
// chrome ("One desk…", the four ways in, the core shelf), the ledger they were sent
// to below the fold, and a "Next in Door 1" footer under it. /p/<pid> hides that
// shell and opens a file. This bump is the pass that makes /i/ do the same job.
//   · issue-file.js        - NEW SHELL ASSET, and the reason the bump is not
//                            optional. A warm device holding v112 would be served
//                            the new document (index.html is precached as '/', and
//                            the /i/* rewrite is server-side and cannot be stale)
//                            with no panel module on the page — which is v112's
//                            behaviour exactly: the homepage, silently. It is the
//                            stage only: one overlay in the person modal's family
//                            at z-index 50, inserted before #modal-overlay — the
//                            number clears the homepage's own fixed z-50 nav, and
//                            the position keeps the profile modal (also 50) above
//                            it, so a person opened from a ledger row lands on top
//                            and reveals the file again on close. One chrome bar
//                            of identity, one body. It computes nothing.
//   · issue-file.css       - that panel and that chrome bar. It styles NO ledger
//                            markup: every .d1-* rule the body needs is
//                            door1-workspace.css's, already precached, because the
//                            body of the panel is byte-for-byte the string the desk
//                            paints.
//   · pdx-issue-profile.js - the arrival now selects the desk's mode QUIETLY (so
//                            the desk's own open() cannot scroll the homepage into
//                            view), commits the identical pick through
//                            pdxDoor1Issue, and mounts the result in the panel. It
//                            also gained the other half of the address it takes:
//                            restore(), which puts back the surface the reader was
//                            on — the front door for a cold arrival — exactly as
//                            person-file.js answers for /p/. Stale here means the
//                            panel ships with nothing that opens it.
//   · door1-workspace.js   - UNCHANGED, and named because it is still the ONE
//                            builder. issueProfileHtml(key) is what the panel
//                            mounts; there is no second census, no issue-shaped
//                            skin and no fork to drift. Stale here means the panel
//                            finds no builder, answers false, and the arrival falls
//                            back to the desk.
//   · issue-scope.js       - UNCHANGED. The file's chrome carries its ⓘ, and only
//                            where controlHtml() already holds prose for the key.
//   · pdx-issue-family.js  - UNCHANGED. crumb(key) is where the chrome's core →
//                            child caption comes from, and profileUrl(key) is still
//                            the one place the address is spelled.
//   · netlify.toml         - UNCHANGED. The /i/* → /index.html 200 rewrite is what
//                            makes any of this reachable and is named here so a
//                            reader of this note can see the whole path.
//   · index.html           - the one new <script defer>, the one new stylesheet,
//                            and precached as '/'.
// A Door 1 chip tap on / is untouched and still opens the desk in place: that is a
// VIEW of the file, and the desk is where views live. No key, no reparent, no
// floor, no mapping, no weight and no figure moved. The panel's body is asserted
// byte-equal to PDXIssueProfile.html(key), the census contract is asserted equal to
// the desk's, and every person brief and Direction Match read is byte-identical
// with this module loaded and without it.
//
// v112 - /i/<key> IS THE ISSUE FILE. Door 1's issue mode has painted the child
// ledger for a while — the Core → Child crumb, the census, the five formal-pattern
// bands, the measures on file, the honesty lines — and seek, OPEN and a chip tap
// all mount it. None of them produced a citation. There was no /i/lands_preserve,
// so the Eye's own issue hit, the person file's topic tree and every share control
// could point at a person, a bill or a roll call and never at THE ISSUE. This pass
// gives that reading an address, and it does it by EXTRACTING the paint rather
// than building a second one: one function, two doors.
//   · pdx-issue-profile.js — NEW SHELL ASSET, and the reason the bump is not
//                            optional. A warm device holding v111 would be served
//                            /i/lands_preserve by the new rewrite (netlify.toml is
//                            server-side and cannot be stale) with no module on
//                            the page that reads the path — a 200 that shows the
//                            homepage, which is the exact defect the /vote/*
//                            rewrite shipped with and the one this closes.
//   · door1-workspace.js   — issueProfileHtml(key) is the extraction: the scope
//                            sentence, crumb, census, bands, tail, measures and
//                            the formal lane's wall, lifted out of issueDeskHtml
//                            unchanged and exported as PDXDoor1.issueProfile.
//                            Stale here means the new module finds no builder and
//                            mounts nothing at all.
//   · pdx-issue-family.js   — profileUrl(key) stopped being a naming hook that
//                            returned '#issue=' and became the child's address,
//                            /i/<key>. It is now the one place that string is
//                            spelled, and the tree's link is built from it.
//   · stance-tree.js       — the person file's topic tree carries the new door.
//                            The leaf's own tap still opens that person's issue
//                            dossier; the issue file is a SEPARATE control beside
//                            it, so nothing was stolen from the row.
//   · stance-tree.css      — that one control. Nothing restyled.
//   · all-seeing-eye.js    — the issue hit's primary button is now an anchor on
//                            /i/<key>. The tap still opens in place through
//                            pdxDoor1Issue (no reload); what changed is that the
//                            address is now real, copyable and middle-clickable.
//   · index.html           — the one new <script defer>, precached as '/'.
// No new key, no reparent, no floor, no mapping, no weight and no figure moved.
// The extraction is display-only and provably neutral: the desk's painted HTML
// for a key is byte-identical to v111's, and every person brief and Direction
// Match read is byte-identical with this module loaded and without it.
//
// v111 - THE HOMEPAGE RECORD CARD WEARS THE PERSON FILE'S FACE. Card N of 6 in
// the carousel is the first person-file a stranger sees, and it was the last
// surface still painting the old card language: three untyped issue rows and a
// loud Word-vs-Action percent as the hero. The person file had long since moved
// on — coloured issue rows, a 🏛 RECORD badge per characterised row, split counts
// spelled out — so a reader who learned that face on /p/lee arrived at the front
// door and found an earlier version of the same claim, with the percent shouting
// over the record it was derived from. The card now prints THAT face, and prints
// it from the same tokens rather than a second copy of them. FOUR FILES CHANGED
// AND MUST TRAVEL TOGETHER, which is what this bump is for:
//   · hero-showcase.js     — the carousel renderer. Each "what the record points
//                            to" row now carries the shared [data-ic] gate and
//                            the four inline custom properties for its key, and
//                            the badge under it prints the label, the lane word
//                            and the tally the engine already published. It still
//                            owns no judgement: it renders what profile-card.js
//                            hands it and computes nothing.
//   · profile-card.js      — the card's only judgement source. It now passes the
//                            badge payload through beside the side word it always
//                            passed. No pick, no cap and no order changed.
//   · consistency.js       — five declared spans (see scripts/v103-chrome-seams.mjs).
//                            The badge's lane word and its fill rule stopped being
//                            inline at the person file's chip and became named
//                            beside the tone table, and two row builders publish
//                            the fields a caller needs to paint the badge — the
//                            tier's weight, and the two-sided phrase a Split row
//                            was withholding while both numbers sat one field
//                            away. Nothing characterises anything twice.
//   · index.html           — the card's own CSS: the coloured left rail and dot
//                            per row, the badge block (mirroring .pdxst-pat), and
//                            the Word-vs-Action figure demoted to footer type at
//                            every width. Precached as the shell's '/', so it
//                            travels here. STALE HERE IS THE WHOLE REASON FOR THE
//                            BUMP: v110's stylesheet has no rule for the card's
//                            [data-ic] rail or its badge, so a warm device would
//                            receive rows carrying a correct hue that nothing
//                            spends and a badge with no pill — the untyped row
//                            again, silently, and the percent still shouting.
//   · issue-colors.js      — one declared span. styleFor() + isCore() in the one
//                            shape a renderer wants, because three surfaces had
//                            already written that composition privately and the
//                            card needed the SAME token the topic tree prints for
//                            the same key, byte for byte. No fourteenth hue, no
//                            hex, no key: every colour still comes from
//                            CORE_ISSUE_COLORS through getIssueColor().
// DISPLAY ONLY, and the walls are the reason: word-action.js's arithmetic and the
// formal-pattern index are untouched, no new score exists, the carousel is not
// sorted by party, the party letter stays identity on the avatar and colours
// nothing, and a card with nothing to test still prints the honest empty sentence
// instead of a percent. The six showcase cards' issues, side words and
// Word-vs-Action figures are byte-identical across a twin boot.
// v110 - DOOR 1'S ISSUE CHIPS WEAR THE ISSUE'S OWN HUE. v109 gave the issue desk
// a chip for every child key; it painted them as untyped dark pills. Every other
// surface that names an issue — the person file's topic tree, the formal brief
// rows, the compare table, the Eye's issue hits — had been colouring by
// issue-colors.js for a long time, so a reader who had learned Climate, Energy &
// Land as green on /p/lee arrived at Door 1 and found its children in no family
// at all, and an empty child like Keep Public Lands Public read as a failed tap
// rather than as an honest "nothing on file yet". The desk now asks the same
// module they all ask and paints what it is handed. TWO FILES CHANGED AND MUST
// TRAVEL TOGETHER, and three more are named because they are what the new hue is
// asserted to MATCH:
//   · door1-workspace.js   — asks PDXIssueColors.styleFor(key, familyLookup) for
//                            the core chips, the child chips and the crumb, and
//                            emits the shared [data-ic] gate with the four inline
//                            custom properties. No palette, no hex, no per-issue
//                            branch: the module never learns which issue it got.
//   · door1-workspace.css  — spends var(--pdx-ic) / -soft / -wash / -ink. Unlit
//                            is the quiet fill of that hue, lit is the loud one,
//                            and the chips gained a visible keyboard focus ring
//                            (hue-tinted where a hue is present). Stale here
//                            against the new markup is the whole reason for the
//                            bump: v109's stylesheet has no [data-ic] rule, so a
//                            warm device would receive chips carrying a correct
//                            hue that nothing spends — the untyped pill again,
//                            silently.
//   · issue-colors.js      — UNCHANGED. It already resolved a leaf key to its
//                            core's colour, so there is no fourteenth hue and no
//                            core-id lookup was added. Named here because it is
//                            precached and it is now what Door 1's chips depend
//                            on for their colour.
//   · pdx-issue-family.js  — UNCHANGED, and still the single reader of the single
//                            parent table. It is the lookup handed to styleFor(),
//                            which is what guarantees a chip's hue and its place
//                            on the shelf come off one read.
//   · alignment-tool.js    — UNCHANGED. No key moved, no core was added or
//                            merged, no label changed.
//   · stance-tree.js       — UNCHANGED, and the surface the new chips are measured
//                            against: the desk's chip for lands_preserve carries
//                            the identical token the tree's leaf for that key
//                            emits on /p/lee.
//   · index.html           — UNCHANGED; precached as '/' and still loads both.
// Copy is untouched. An empty child still says "0 people have a readable formal
// row on <that key>" and "No measure on file is mapped to this key yet.", still
// carries the menu's own blank-calendar sentence, and is still a themed, tappable
// chip rather than a hidden one. No ledger was repointed: rowFor(pid, key) is
// still the exact key. No percentage, no grade and no party colour reached a chip
// or a crumb, and every person brief and every Direction Match read is
// byte-identical across a twin boot.
// v109 - ONE ISSUE FAMILY: CORES BROWSE, CHILDREN ARE THE PROFILE. The site had
// three groupings of the same issue vocabulary and only one of them read the
// parent table, so twenty-four published keys — the whole public-lands cluster
// among them — had a record ledger you could open by typing its name and no chip
// on any branch. The table in alignment-tool.js is now the whole register (every
// published ISSUE_MAP key has exactly one core), and one new module is the single
// reader of it. FIVE FILES MUST TRAVEL TOGETHER, which is what this bump is for:
//   · pdx-issue-family.js  — NEW SHELL ASSET, and the reason the bump is not
//                            optional: a warm device holding v108 would pair the
//                            new desk and the new tree with no family module at
//                            all. Both are guarded and would fall back, so the
//                            failure would be silent — the lands_* chips simply
//                            absent again — which is the exact bug this pass
//                            closes.
//   · alignment-tool.js    — the parent table itself: 24 keys given a parent,
//                            three core LABELS widened in copy so a core cannot
//                            deny what is filed under it (Climate now says Land).
//                            Precached, and stale here means the new desk asks for
//                            children the old table does not list.
//   · door1-workspace.js   — the issue desk paints its child chips from the table
//                            and prints the core → child crumb under the census.
//   · door1-workspace.css  — that crumb. One new block; nothing restyled.
//   · stance-tree.js       — the person file's topic tree groups by the same
//                            coreOf() the desk uses, instead of reaching the
//                            answer its own way.
//   · index.html           — the one new <script defer>, and precached as '/'.
// No floor, no mapping, no weight, no roster row and no figure of any kind moved.
// Every person brief and every Direction Match read is byte-identical with this
// table and without it — the table names families, it does not read records.
// v141 - ONE FRACTION BUILDER ON EVERY WORD-VS-ACTION FACE. The letterhead chip
// and the ⚖️ section already printed their "N of M tested" from one owner; three
// other faces of the same reading still spelled it out by hand — the apparatus
// lid label, the Official Record row in the feeds panel, and the hero sub-line.
// Three hand-built spellings of one number are three chances to disagree, and on
// a phone all five sit within a screen of each other. All three now print the
// owner's string and nothing else, under the same rule the chip follows: no
// percentage without the set that sizes it. TWO FILES ARE THE PRECACHED PAIR
// BEHIND THIS BUMP:
//   · word-action.js  — the changed file. figureOf(pid, r) is the owner for a
//                       surface that already holds a read, so the lid, the feed
//                       row and the hero print the section's fraction without
//                       paying for a second scoring pass. No arithmetic, no
//                       floor, no mapping and no weight moved; the hero's
//                       below-floor sentence still names the floor, not the set.
//   · word-action.css — unchanged by this pass, and named here because it is the
//                       other half of the precached pair: the fraction's skin
//                       (the quietened denominator) already shipped, and a warm
//                       device must not hold one of these two files at v140 and
//                       the other at v141.
// Every person brief, every Direction Match read and every formal tier is
// byte-identical across a twin boot — the same number, said once.
// v142 - DOOR 2 ON A PHONE: ONE OWNER, ONE FIGURE, AND A RAIL THAT STAYS PUT.
// Four surfaces were each answering a question they do not own, on one screen.
// WHO REPRESENTS ME said "3 of 6" with "No record on file yet — we'd rather leave
// this blank than name the wrong person" printed over Mike Lee, John Curtis and
// Spencer Cox; the WORKSPACE HEADER said "No current officeholder resolved" above
// a pane listing those same people. Both were right about the roster they could
// see: cmp-data.js is deferred, the first paint of a cold phone happens before it
// lands, and the only thing standing between that paint and the truth was a
// stopwatch (600/1800/4000 ms in the band, 400/1200/3000 ms in the workspace). The
// resolver now announces its own input — window.pdxRosterReady(cb), one owner, one
// moment, immediate when the roster is already there — and both surfaces listen to
// that instead of guessing about somebody's network. The workspace header also
// lost its third branch entirely: every pid the owner returns is NAMED and linked,
// and a display row that has not merged yet is a loading state of one tab, never a
// claim about this app's coverage.
//   THE SEAT RAIL stopped jumping back left. sync() replaces the whole of #bw-body
// and a replaced scroller starts at scrollLeft 0, so the seat the reader had just
// tapped scrolled off the side of the phone. The reader's position is now carried
// across the repaint and the selected chip is revealed only when it is genuinely
// off screen — by scrollLeft arithmetic, not scrollIntoView, which would drag the
// page's vertical scroll with it. A desktop seat column is not a scroller and is
// left completely alone.
//   THE HOMEPAGE RECORD CARD stopped printing two figures for one person. It
// painted 88% over 5 tested and then settled to 72% over 15, because the
// publication floor clears while the roll-call record is still landing and the card
// was composing that pair itself. It now prints PDXWordAction.figure() — the same
// object the letterhead chip and the ⚖️ section print — and withholds the
// percentage until that object says the ledger under it stopped growing. The
// inventory line still says what is on file, so withholding the figure is not
// going blank. FOUR PRECACHED SHELL FILES CHANGED, AND ONE UNCHANGED FILE
// TRAVELS WITH THEM:
//   · word-action.js      — figureOf() gained `warming` and `ready`. Additive: the
//                           chip and the section still gate on `shows`, and their
//                           contract is untouched. figure() also resolves the
//                           person for a pid-only caller, which is all the home
//                           card has, so the two cannot answer differently.
//   · word-action.css     — unchanged by this pass, and named here for the reason
//                           v141 named it: it is the other half of a precached
//                           pair. The chip's skin (the quietened denominator)
//                           already shipped, and a warm device must not hold one
//                           of these two files at v141 and the other at v142.
//   · hero-showcase.js    — the ⚖️ block on the record card prints that figure and
//                           composes nothing: the percentage, the denominator
//                           beside it and the coverage line's tested set are one
//                           object, cached on the same derivation epoch as the
//                           card's read and armed on the engine's own published
//                           repaint list.
//   · ballot-workspace.js — the header reads the owner's pid list only; the rail
//                           keeps its scroll and reveals the selected chip.
//   · ballot-workspace.css— .bw-seats is position:relative so the offsetLeft
//                           fallback measures inside the rail. Named here because
//                           it is the other half of a precached pair: a warm device
//                           must not hold one of these two at v141.
// Two changed files are NOT shell assets and arrive fresh: voter-hub-location.js
// (which now publishes pdxRosterReady) and who-represents-me.js. That split is why
// the bump matters — a shell holding v141 would serve the fresh resolver beside a
// cached workspace that never subscribes to it, which fails back to exactly the
// defect: a header contradicting the pane under it.
// No floor, mapping, weight, verdict, roster row or Direction Match read moved.
// Every person brief, every DM ledger entry and every formal tier is byte-identical
// across a twin boot; what changed is who prints a number and when.
// v143 - A SEAT THAT HAS BEEN NAMED IS NEVER UN-NAMED. Layton / Davis County, on a
// phone: Who Represents Me painted six of six, with John Curtis and Mike Lee on the
// two U.S. Senate rows and Spencer Cox on the Governor row — photos, "See their
// record" — and then the "Loading the latest roster..." pill fired and those same
// three rows became "No record on file yet - we'd rather leave this blank than name
// the wrong person", with the count down to three of six. The blank sentence is an
// admission about OUR coverage, and printing it over three people who each have a
// file is the app calling its own true answer a mistake. It is strictly worse than
// never having answered: the reader had their senators and watched the site take
// them away.
//   THE CAUSE WAS A MERGE, and it is in the precached document. The light Firestore
// index carries only the fields its documents have; the bulk merge in index.html
// defaults the essentials before assigning, so a document with no office and no
// state arrived as office:'' state:'' and Object.assign wrote those two empty
// strings over the bundled roster's "U.S. Senator" and "Utah". Statewide seats
// resolve from exactly those two strings, which is how one merge deleted three
// officeholders. A blank is not an answer and no longer overwrites one: both roster
// merges now go through _pdxMergeRosterRecord, which drops '', null, undefined and
// [] onto a field that is already empty and nowhere else. An arriving VALUE still
// wins, including one that moves somebody out of a seat.
//   AND THE RESOLVER NOW REMEMBERS WHAT IT HAS ANSWERED, so no future payload can
// find another way to do this. pdxRepsForMe() keeps a ledger, per reader location,
// of the seats it has already named; a seat loses its holder only to a DIFFERENT
// pid or to that person leaving the roster outright. An empty window.CMP_DATA is a
// page mid-load, not a page whose officeholders resigned, so it takes nothing away.
// Because the rule lives in the resolver, the band, the workspace header, the race
// sheet's incumbent tag and pdxSeatHolders() all inherit it: the Senate header
// cannot say "no officeholder" over holders the band named a moment earlier.
// Moving to a new address still forgets everything, which is the one way remembering
// could name the wrong human.
//   ONE PRECACHED SHELL FILE CHANGED, AND TWO CHANGED FILES ARRIVE FRESH:
//   · '/' (index.html)      - the bulk roster merge stopped defaulting a field into
//                             existence and then writing it over a curated one.
//                             This is the precached half, and the reason for the
//                             bump: a warm device holding v142's document would
//                             keep the merge that un-named the senators.
//   · voter-hub-location.js - the statewide walk and pdxRepsForMe() carry a named
//                             seat forward; pdxSeatHolders() publishes `sticky` for
//                             diagnostics. Not a shell asset; arrives fresh.
//   · firebase-boot.js      - the full-profile merge follows the same rule. Not a
//                             shell asset; arrives fresh. The retired-pid guard on
//                             the other branch is untouched.
// No floor, mapping, weight, verdict, roster row or Direction Match read moved. No
// score is computed here and no name is guessed: the only pid a seat can carry is
// one this resolver already produced for this reader. A twin boot leaves every
// formal tier and every DM ledger entry byte-identical; what changed is that a row
// which has named somebody keeps them.
// v144 - THE FORMAL FILE OUTRANKS A NAME STUB, AND A CITATION IS A DESTINATION.
// The All-Seeing Eye's formal lane put a lightweight row — a PROFILES stub with a
// photo and a paragraph of bio, a thin roster row, a name a query merely brushed
// — above the person holding the voting file. The lane used to partition people
// on one boolean (does the pattern index hold a row) and that boolean reads "no"
// for both a stub and a member whose lane has not landed, so the two tied and
// relevance broke the tie. The people group now orders on the record: is there a
// formal record at all, then the name the query actually named, then the office it
// named, then the record's own depth (acts on file, then characterised issues).
// score() and rank() are byte-identical — relevance did not move, the tie-break
// did — and nothing in the ordering reads a party letter, a Word-vs-Action
// percentage or a dollar.
//   THE ROW SAYS WHAT IS ON FILE. Office + "N acts · M issues", or "record still
// landing" while the lane is still answering — which is a different sentence from
// "nothing on file" and is now spelled differently. The row's badge chain (an
// outcome word, else a Say-vs-Do verdict, else a coverage chip) is gone: at most
// ONE figure is printed and only when PDXWordAction.figure() reports ready, so the
// row cannot flash a thin percentage and then settle to the live one — the same
// rule the homepage card took in v143.
//   AND A BILL NUMBER OPENS THE BILL. "S. 129" ranked as prose: the digits landed
// in eight legislators' haystacks and the measures group renders last in the lane,
// so the measure sat ninth and Enter opened a person nobody asked about. A query
// that IS a citation — H.R. 6644, H.B. 400, S. 129, H.J.Res. 88, with or without
// the dots, plus a bare number that reaches exactly one measure — now leads the
// lane with that measure's own row. Every other query is unchanged.
//   ONE PRECACHED SHELL FILE CHANGED, AND ONE CHANGED FILE ARRIVES FRESH:
//   · '/' (index.html)     - the person row's one figure chip (.pdx-eye-wva) has
//                            styles, and it carries its tested set beside it. This
//                            is the precached half and the reason for the bump.
//   · all-seeing-eye.js    - the ordering, the row copy and the citation lead. A
//                            runtime cache entry, so a warm device would keep
//                            serving v143's panel without this bump.
// No floor, mapping, weight, verdict, roster row, seat holder or Direction Match
// read moved, and no new score was computed: every number the row prints is a
// count some other module already published. A twin boot leaves every formal tier
// and every Direction Match read byte-identical.
// v145 - ONE DOOR 2, ONE PERSON DOOR, AND THE PICKS ARE NOT A "TEAM". Three
// surfaces disagreed for a Layton reader: Compare Field on the U.S. House seat
// named the UT-2 candidate over the UT-1 member who actually holds it, the state
// seats painted only the holder while Where they stand already listed the rest
// of the field, and a tap on a person in Relevant to Me opened a compact
// Kept/Broken card instead of that person's file. One new function now answers
// "who is on this seat" (seat-field.js) and every field surface reads it; every
// list row, peek and search hit opens /p/<pid>; the picks counter and the
// workspace read one store; and the user-visible "team" vocabulary is gone from
// Door 2's faces in favour of ballot/picks.
//   PRECACHED SHELL FILES CHANGED — ALL OF THEM ARE THE REASON FOR THE BUMP:
//   · '/' (index.html)     - the renamed Door 2 chrome (nav pills, builder
//                            header, dock, saved-slate UI, tour, onboarding) and
//                            the new <script src="/seat-field.js">. A warm shell
//                            keeps the old markup AND never requests the new
//                            file, so the field fix would look unshipped.
//   · seat-field.js        - NEW. Added to the precache list above.
//   · compare-hub.js       - the field handover for Relevant to Me, the person
//                            door, one CTA per seat, the renamed copy.
//   · ballot-breakdown.js  - the field delegation and the per-local-seat field.
//   · race-sheet.js        - the district-named scope label and local seat meta.
//   · ballot-workspace.js  - seats and the decided count read the one store; the
//                            redistricting note; the honest one-pid line.
//   · door2-spine.js       - the picks view's label.
//   · ballot-workspace.css - the status tags and the quiet lines note.
//   · alignment-tool.js    - label only: the match rail's pick button, its
//                            aria-labels and the "where your picks split" rows.
//                            A warm shell would print "Add to my team" beside a
//                            page that everywhere else says ballot.
// ALSO CHANGED BUT RUNTIME-CACHED, SO THEY ARRIVE FRESH WITHOUT THIS BUMP:
// all-seeing-eye.js, compare-table.js, evidence-locker.js, hr1-showcase.js,
// impact-tracker.js, issue-compare.js, my-profile.js, my-stances.js,
// voter-hub-location.js, who-represents-me.js - each carried reader-facing
// "team" copy and now says pick/ballot. Label only; no logic moved in any of
// them.
// No new score, no party sort, no ranking by Direction Match, and no news-scraped
// challengers: every pid the field prints is a roster row that was already on
// file. A twin boot leaves every formal tier and every Direction Match read
// byte-identical.
// v146 - RELEVANT TO ME IS THE READER'S BALLOT, NOT THE NATIONAL DIRECTORY. A
// Layton reader opened Door 2 and found, above the ballot workspace, a CABINET /
// APPOINTED accordion mounted as a race - "Compare the field · 38 in this race" -
// whose members included the secretaries of state of California, Colorado,
// Washington and Texas. Nobody in Layton asked for Jena Griswold. Beneath it sat
// a five-way "race" between Trump, Vance, Biden, Obama and G.W. Bush, and beneath
// THAT a long list of Utah judges wedged between the reader's seat list and the
// workspace where they choose candidates.
//   Three separate causes, one shape: a surface that sits above the picks was
// making seat claims about the reader that no resolver had answered. The cabinet
// bucket is whatever Door 1's classifier files under secretary/director/
// ambassador, which is the federal cabinet AND 34 state officers drawn from 26
// states, and it was added to the reader's slate BEFORE the state check.
//   The fix is scope, not deletion. Relevant to Me now keeps only the seat kinds
// the reader's own slate can name - window.TEAM_POSITIONS, the same per-state
// ballot definition the workspace and the seat counts read - and inside those,
// only their own state's people, with the seat field's answer exempt so it stays
// authoritative about who fills a seat. Utah's slate is six seats, so cabinet and
// president fall away there; Colorado's slate names a Secretary of State, so a
// Colorado reader keeps that group, filtered to Colorado. Every cabinet and
// appointed record is still on file and still readable - it now lives in archive
// browse, under two new chambers, where the kicker says "Archive · not a ballot"
// and a chamber-and-state listing makes no claim about the reader. And judicial
// retention moved out of the pick flow into #judicial-lane, a section of its own
// below the workspace and below the picks; Door 2 keeps one line about it and a
// jump.
//   PRECACHED SHELL FILES CHANGED — ALL OF THEM ARE THE REASON FOR THE BUMP:
//   · '/' (index.html)         - the new #judicial-lane section. Its POSITION is
//                                static markup on purpose, so no module can
//                                decide at runtime to put judges back above the
//                                workspace. A warm shell has no lane, and the
//                                module would fall back to creating one - the
//                                markup, the heading and the copy would all be
//                                missing.
//   · judicial-ballot.js       - both mounts moved into the lane and the Door 2
//                                footprint became one line (#jr-line) plus a
//                                jump. A warm shell keeps the old file, which
//                                appends the courts archive into
//                                #who-represents-me .wrm-inner: the exact wall of
//                                judges between the seat list and the picks that
//                                this pass removed.
//   · judicial-retention.css   - the .jr-line rule and the .jl-* lane header.
//                                Without them the new line and section render
//                                unstyled.
// ALSO CHANGED BUT RUNTIME-CACHED, SO THEY ARRIVE FRESH WITHOUT THIS BUMP:
// compare-hub.js (the ballot-scope gate on all three render paths and the honest
// cabinet subtitle), archive-browse.js + archive-browse.css (the two new
// chambers and the reader-initiated widen-out for an empty slice).
// No cabinet record deleted, no party sort, no ranking by Direction Match, no
// nested interactives, no store renamed, and the local seat count is untouched -
// the rail and the grid stay one expanded ballot. A twin boot leaves every
// Direction Match read and every formal tier byte-identical.
// v150 - TWO FILINGS WERE FILED UNDER A KEY THE PERSON FILE DOES NOT USE. The
// money seed stores thirteen itemized filings, and two of them are keyed to a
// short id the rest of the product retired: `bking` for the person file
// `brian_king` (Brian S. King, former UT House District 23) and `gleich` for
// `caroline_gleich`. Every pid-keyed finance reader dipped straight into the
// `_FTM_BY_ID` index, so BOTH surfaces on those two files - the letterhead 💰
// chip and the 💰 Money & Funding section below it - reported "No money file on
// hand" while the dollars sat one alias away. That is the worst of the three
// possible states: the site holding a filing and telling the reader it does not
// have one, on the surface whose entire job is to say which gaps are real.
//   ONE TABLE, ONE RESOLVER, BOTH READERS. index.html now carries FTM_ID_ALIAS
// beside the index it aliases (profile id on the left, the id the filing is
// stored under on the right) and one `_ftmRecord(pid)` resolver that every
// pid-keyed accessor calls - `_pdxFinanceFiling` (the chip's door),
// `_pdxFinanceSignal` (the section's door), `_pdxFinanceRecord` and
// `_pdxFunding`. The chip and the section therefore cannot answer differently
// for the same person, which is the failure this lane already shipped once.
//   NOT A CHIP-ONLY REMAP, and not a new claim about anybody: the table says two
// ids reach one filing, the same shape as the bridges the product already keeps
// (PDX_PROFILE_ALIAS, db/vr-pid-aliases.json). PDX_PROFILE_ALIAS itself is NOT
// the door, because test-identity-integrity §11 holds every value in it to a
// live cmp-data record and `caroline_gleich` has none.
//   COUNTS DID NOT MOVE. Aliases resolve at lookup time and are never written
// into the index, so `_pdxFinanceIds()` still returns 13 keys and the coverage
// sentence still counts 13 filings out of the roster - 13 people, not 15 keys.
// No dollar figure is new, no percentage was added, and no second Money block or
// second profile exists for either short key.
//   PRECACHED SHELL FILES CHANGED - THEY ARE THE REASON FOR THE BUMP:
//   · '/' (index.html)         - the finance index itself gained FTM_ID_ALIAS,
//                                the `_ftmRecord` resolver and the published
//                                `PDX_FINANCE_ID_ALIAS` mirror. A warm shell
//                                serving the old document keeps the two files
//                                empty no matter how fresh the lane is, because
//                                the index and the accessors both live here.
// ALSO CHANGED BUT RUNTIME-CACHED, SO IT ARRIVES FRESH WITHOUT THIS BUMP:
// finance-lane.js - its second lookup seam (the raw-index fallback used by a
// harness or a future ingest) now reads the same published alias table, so the
// two seams cannot resolve one pid differently.
// A BUMP RENAMES BOTH CACHE BUCKETS, so it invalidates the whole precached shell
// whether or not this pass touched it, and the shell's paired assets therefore
// travel together on this bump as they must. Unchanged here and byte-identical -
// re-fetched only because the bucket was renamed: app.css, word-action.js,
// word-action.css, profiles-full.js, door1-workspace.js, door1-workspace.css,
// pdx-issue-family.js, alignment-tool.js, stance-tree.js and issue-colors.js.
// The retired 0-100 Constituents-First score stays deleted and no finance figure
// feeds Direction Match, the formal pattern tiers, the Word vs Action read, the
// publication floor, any alignment read or any Door 2 pick. No Utah citation,
// pack key, Peterson or WRM surface was touched. A twin boot leaves every
// Direction Match read and every formal tier byte-identical.
//
// v149 - A SEAT IS AN OFFICE PLUS A DISTRICT, AND THE ⚖️ CHIP SAYS THE FIGURE
// OR SAYS NO NUMBER. Two things on the Relevant-to-Me section, both of them a
// surface saying more than it could show.
//   THE SEAT KEY. "Currently holds this seat" for the U.S. House on a Layton
// ballot was reported to name a Utah HOUSE member - Box Elder / Cache County -
// beside Blake Moore, because the two records share the numeral 1: Moore holds
// Utah's 1st congressional district and the other holds Utah House District 1.
// Every link in the chain that answers who fills a seat - pdxSeatField, the
// seat's holder list, the browse group, the curated ballot - was audited end to
// end and every one of them already keys on office AND state AND district, and
// the reported symptom does not reproduce on this tree. What the audit did find
// was one latent path: the relevance test that decides which district number a
// record is measured against let a GUESS taken off the office string override the
// chamber classifier that had already placed the record. No shipped record trips
// it today - all 393 records that guess fires on are genuine U.S. House records -
// but a Utah House record whose office read "Utah State House Candidate" would
// have been measured against the reader's congressional district and worn the
// 📍 Local badge four hours from home. The classifier is now decisive and the
// office string survives only as a fallback for a record nothing else could
// place. No classification changed, no district math moved, and the archive
// still files that member under the chamber they actually sit in.
//   THE ⚖️ CHIP. Under the record line, the Word vs Action chip printed the
// verdict's own word - "Backs it up" - on a card in a list, with neither integer
// that sizes it. Mike Lee's read is 84% standing on five tested statements out of
// fourteen on offer, and the card published the grade and withheld the set. The
// chip now prints PDXWordAction.figure()'s own percentage and its own
// "K of M tested", the same object the person file's letterhead chip prints, and
// carries that figure's stamp so the two surfaces cannot drift into two
// arithmetics. It publishes ONLY once figure() reports the tested set has stopped
// growing: a list card has no ledger beside it for a reader to check a figure
// against, so a read that is still warming prints no number at all - a quiet
// "Reading the record…" or "Not tested yet" - and the section's existing warm
// repaint brings the figure in when it is real. Every coverage sentence the
// shared ledger slot already owned prints unchanged, in its own words. The formal
// record line stays ABOVE the chip as the card's claim; nothing sorts, filters or
// thresholds on the two integers, and the chip is still one door to the
// explainer.
//   PRECACHED SHELL FILES CHANGED - THEY ARE THE REASON FOR THE BUMP:
//   · '/app.css'               - the new .rel-sig-den rule, the quieter sibling
//                                span that carries "5 of 14 tested" beside the
//                                percentage. A warm shell has no rule for it, so
//                                the denominator paints at the value span's
//                                weight and colour and reads as a second figure
//                                rather than as what sizes the first.
// ALSO CHANGED BUT RUNTIME-CACHED, SO IT ARRIVES FRESH WITHOUT THIS BUMP:
// compare-hub.js (the office-key ordering in the relevance test, and the ⚖️ chip
// now printing the shared figure behind its settled gate).
// A BUMP RENAMES BOTH CACHE BUCKETS, so it invalidates the whole precached shell
// whether or not this pass touched it. Unchanged here and last moved at v146:
// index.html, door1-workspace.js and door1-workspace.css - the Door 1 desk and
// its stylesheet are re-fetched by this bump and are byte-identical. word-action.js
// is unchanged too: this pass reads figure() and consistency.js behind it, and
// wrote neither.
// No scope gate moved, no cabinet split changed, no record-line prose reworded,
// no TEAM store renamed, no Direction Match floor touched, no party sort, no
// ranking by Direction Match, no nested interactives, and no seat-field district
// math changed. A twin boot leaves every Direction Match read and every formal
// tier byte-identical.
//
// v148 - THE RECORD LINE ON A CARD IS PROSE, NOT MARKUP. v147 gave every
// Relevant-to-Me card the same one-line finding the person file's brief prints,
// and on a live Layton ballot five of them - Lee, Curtis, Moore, Trump, Rubio -
// read one good sentence and then the source of an HTML tag underneath it. The
// two record lanes publish their rows with a `chip` field, and that field is not
// a token: it is the characterisation engine's already-rendered .pdxst-pat span,
// tone variable, role and aria-label included. recordLine() passed it out with
// the sentence, the card escaped everything it printed - correctly, because a
// sentence about "Strong Border & Enforcement" has to survive the ampersand -
// and the escaping painted the tag as text.
//   The fix is not to stop escaping. recordLine() no longer carries the chip at
// all: every field on the object it returns is now documented and asserted to be
// a plain sentence or a token, so a caller cannot get markup out of it by
// accident, and the card's record block is prose end to end. If that tier's
// visual bar is ever wanted on a card it mounts as a SIBLING node from the
// engine's own helper, with its own innerHTML - not inside the sentence.
//   Two smaller corrections travel with it. A U.S. Senator, the President and the
// federal executive no longer wear the 📍 Local pin: that badge means one of the
// reader's OWN local seats, and a statewide or national office is the opposite of
// local - _pdxIsLocalToUser already refused it to the presidency on exactly that
// ground, and the ballot page's own federal grouping now decides it for the rest.
// And "Formal record still loading…" is bounded. It was gated on the brief's
// briefWaitOver alone, which only ends when a record is filed or when the brief's
// own 6s deadline fires - and a list card arms no deadline, so on a request that
// was started and never filed the sentence was permanent: a spinner for the whole
// life of the page about a person whose record was simply empty. It now ends on
// any of three answers - the brief's, consistency.js's published settled answer
// with its own deadline, or a wall clock this line owns - and then prints the real
// pre-office or empty-record sentence instead.
//   PRECACHED SHELL FILE CHANGED - IT IS THE REASON FOR THE BUMP:
//   · '/word-action.js'        - recordLine() returns text only (no `chip`), and
//                                recordLineWaiting() bounds the loading sentence.
//                                A warm shell has the old export, so the chip
//                                comes back out and the card paints the tag
//                                source again, and its spinner never resolves.
// ALSO CHANGED BUT RUNTIME-CACHED, SO IT ARRIVES FRESH WITHOUT THIS BUMP:
// compare-hub.js (the prose-only record block, and the statewide-federal gate on
// the 📍 Local badge).
// A BUMP RENAMES BOTH CACHE BUCKETS, so it invalidates the whole precached shell
// whether or not this pass touched it. Unchanged here and last moved at v146:
// index.html, door1-workspace.js and door1-workspace.css - the Door 1 desk and
// its stylesheet are re-fetched by this bump and are byte-identical. app.css is
// unchanged since v147, which is where the .rel-rec* rules landed.
// No scope gate moved, no seat-field math, no TEAM store, no Word vs Action
// arithmetic and no change to the cabinet split. A twin boot leaves every
// Direction Match read and every formal tier byte-identical.
// v147 - RELEVANT TO ME IS THE CIVIC STACK, AND A CARD READS RECORD-FIRST. The
// v146 scope gate above was too tight in one direction and the cards inside it
// led with the wrong thing. A Layton reader IS governed by the President and by
// the federal executive; they are simply not governed by another state's
// Secretary of State. So the section now answers two questions instead of one:
// what this reader votes on - the seat kinds their own slate names, and inside
// those only their own state's people, with the seat field's answer exempt - and
// what governs every reader: the presidency, held to its current occupant and
// anyone on file running this cycle, and the federal executive, split out of
// Door 1's secretary/director/ambassador bucket into its own group with the
// sixteen state secretaries left behind in the state one. Neither federal group
// is ever a race, ever state-filtered, or ever a pick slot: the ballot is still
// 0 of 11 with fourteen local seats. Judges stay below the workspace, where v146
// put them.
//   And the cards in that section now lead with the formal record. They used to
// open with a headed two-cell scorecard - a reading of the record - above the
// record itself. Each card now prints the same one-line finding the person file's
// brief prints, from the same two lanes in the same precedence, in the row's own
// published words; Word vs Action and the reader's-issues read are demoted to
// two small chips beneath it. A candidate with nothing in office reads "Record
// begins in office", never a voting pattern, and the ⚖️ chip is suppressed there
// rather than repeating that sentence. Nothing on a card claims an empty file:
// the default is "still loading", and the line repaints when the record warms.
//   PRECACHED SHELL FILES CHANGED - THEY ARE THE REASON FOR THE BUMP:
//   · '/app.css'               - the .rel-rec* record line and the .rel-sig*
//                                chip row that replace the retired .rel-dual*
//                                scorecard. A warm shell has the old rules and
//                                none of the new ones, so the record line paints
//                                unstyled under a stylesheet still reserving
//                                space for a two-cell grid.
//   · '/word-action.js'        - recordLine(), the one-line form of the brief's
//                                finding, and shapeRowSay(), the row sentence
//                                extracted so the card and the profile row have
//                                one author. A warm shell has neither export and
//                                the card falls back to no record line at all.
// ALSO CHANGED BUT RUNTIME-CACHED, SO IT ARRIVES FRESH WITHOUT THIS BUMP:
// compare-hub.js (the federal stack, the two new groups, the record-first card
// and the warm repaint).
// A BUMP RENAMES BOTH CACHE BUCKETS, so it invalidates the whole precached shell
// whether or not this pass touched it. Unchanged here and last moved at v146:
// index.html, door1-workspace.js and door1-workspace.css - the Door 1 desk and
// its stylesheet are re-fetched by this bump and are byte-identical.
// No cabinet record deleted, no state officer re-merged into the federal group,
// no party sort, no ranking by Direction Match, no nested interactives, no store
// renamed, and no seat-field district math touched. A twin boot leaves every
// Direction Match read and every formal tier byte-identical.
// ─────────────────────────────────────────────────────────────────────────────
// v151 - THE FIND-THE-RECORD RESULTS PANE HOLDS STILL
// ─────────────────────────────────────────────────────────────────────────────
// The All-Seeing Eye's result list bounced while a query ran. Not one bug: five
// uncoordinated painters (the 60ms keystroke debounce, the immediate focus paint,
// the 420ms warming recheck, refreshOpenPanel on every measures page / lazy
// bundle / retry, and the saved-collection and issue-vote listeners), each one
// doing a full innerHTML replacement of the scroll container - so each paint
// snapped scrollTop to 0 - over a sort (recordFirst, then personalBoost) whose
// inputs were still arriving, so the SAME query ordered its rows differently on
// paint 1, 2 and 3. Rows swapped under the reader's thumb and the pane collapsed
// and re-inflated around them.
//   PRECACHED SHELL FILES CHANGED - THEY ARE THE REASON FOR THE BUMP:
//   · '/index.html'            - the results pane honours a reserved height
//                                (min-height set by the panel's one writer) and
//                                turns off scroll anchoring so the restored
//                                scrollTop is authoritative; .pdx-eye-item gets
//                                a min-height and contain:layout so a late sub
//                                line, a late Word-vs-Action chip or a late
//                                headshot cannot change a row's height; the
//                                avatar box is flex:none with a declared
//                                min-width. Also the Find the Record copy - the
//                                placeholder, the field's aria-label and both
//                                nav tooltips now describe a search over the
//                                archive rather than a roster of politicians. A
//                                warm shell has the old stylesheet, so the
//                                reserved height is ignored and the rows are
//                                free to reflow again.
// ALSO CHANGED BUT RUNTIME-CACHED, SO IT ARRIVES FRESH WITHOUT THIS BUMP:
// all-seeing-eye.js - commit() is now the panel's ONE DOM write and it may
// neither shrink the pane nor lose the reader's scroll position on a refresh;
// holdOrder() freezes the row order a question has already painted so a late
// source can only append; quietRepaint() collapses every non-keystroke painter
// into a single frame and stands down while the reader's own paint is pending;
// setActive() no longer scrolls a row that is already on screen; the measures
// retry asks for data directly instead of by side effect of a paint; the group
// order follows the SHAPE of the question, so the roster leads only a
// name-shaped query and a topic, an office, a state or a county is answered by
// files, families and measures first.
// NOTHING IN THE RECORD MOVED. score(), rank(), recordFirst(), citeFirst() and
// every lane count are untouched - holdOrder reads only the ids a group printed
// last time and no record, party, score or depth. Judges stay in their own lane
// and enter no legislative count. Direction Match, the formal floors, finance,
// the Mandate lane, Door 2 and the Utah ingest are untouched, and a twin boot
// leaves every Direction Match read and every formal tier byte-identical.
// TRAVELS WITH THIS BUMP, UNCHANGED AND BYTE-IDENTICAL. Renaming the buckets
// re-fetches every precached file whether or not this pass touched it, so the
// log owes a reader the list rather than a surprise: door1-workspace.js and
// door1-workspace.css (the Door 1 desk and the stylesheet its slice hides rows
// with), pdx-issue-family.js, stance-tree.js, alignment-tool.js and
// issue-colors.js (the family table, the topic tree, the alignment reader and
// the palette the desk's chips take their hue from), issue-file.js,
// issue-file.css, issue-view.js and pdx-issue-profile.js (the issue file panel,
// its stylesheet, the stage that mounts it and the /i/<key> address that
// resolves it), word-action.js and word-action.css (the Word-vs-Action chip and
// its stylesheet), consistency.js (the Direction Match arithmetic), and
// netlify.toml (the rewrites that serve index.html 200 for /i/*, /b/* and /p/*).
// Not one of them changed here. The only precached file this pass edited is
// index.html; the only other file it edited at all is all-seeing-eye.js, which
// sw.js has always treated as a runtime entry rather than part of the shell.
// A BUMP RENAMES BOTH CACHE BUCKETS, so it invalidates the whole precached shell
// whether or not this pass touched it.
// ─────────────────────────────────────────────────────────────────────────────
// v152 - THE DISTRICT ROOM EXISTS, AND IT IS READ-ONLY UNTIL RESIDENCY IS REAL
// ─────────────────────────────────────────────────────────────────────────────
// New surface: the District Room at /d/<districtKey>/<issueKey> - verified-
// residency neighbours in ONE district talking about ONE issue. Reading is
// public; writing goes through /api/district-room into the phase 0 dd_* tables
// and is refused on no district, an unknown district, an unknown issue, an
// unverified session, a session verified for a DIFFERENT district, and an empty
// body. RESIDENCY IS A LABELLED STUB IN THIS PASS: this repo has identity
// (Firebase) but no residency verifier anywhere in it, so residencyClaim()
// returns verified:false for every caller, the composer renders for NOBODY, and
// the closed note says so out loud instead of implying a check happened.
//   PRECACHED SHELL FILES CHANGED - THEY ARE THE REASON FOR THE BUMP:
//   · '/'  (index.html)        - the non-blocking district-room.css pair and the
//                                deferred district-room.js tag. A warm shell has
//                                neither, so a /d/<district>/<issue> arrival on
//                                an old shell resolves the rewrite and then finds
//                                no module to open the room - the reader lands on
//                                the homepage after following a citation.
//   · '/issue-file.js'         - headHtml() now prints mount (b), the entry block
//                                on the letterhead. A warm shell paints the
//                                letterhead without it, so the issue file offers
//                                no way into the room for the reader's own
//                                district. The LEDGER HOST IS UNTOUCHED and still
//                                byte-identical to PDXDoor1.issueProfile(key).
//   · '/district-room.js'      - NEW on this list, and its stylesheet with it.
//   · '/district-room.css'       The pair is precached for the reason issue-file's
//                                pair is: an unstyled room is a full-bleed block
//                                of loose text on top of the page, and a device
//                                holding the address rewrite but not the module
//                                is a device that resolves /d/* and shows the
//                                homepage.
// ALSO CHANGED BUT NOT PRECACHED, SO IT ARRIVES FRESH WITHOUT THIS BUMP:
// who-represents-me.js (mount (a), a SIBLING of each district seat row for the
// same nesting reason the compare control is one - it degrades to nothing when
// district-room.js is missing), netlify.toml (the /d/* 200 rewrite that fixes the
// URL shape), netlify/functions/district-room.mts and
// netlify/lib/district-room-core.mjs (the write gate and the pure decision it is
// a wrapper over), scripts/test-district-room.mjs (the suite entry that pins the
// four refusals, the one allow and the empty-room copy).
// NOTHING IN THE RECORD MOVED, AND THE ROOM CANNOT REACH IT. The dd_* tables
// carry no score, no party, no ranking and no count column, and no room read
// touches vr_*, cee_*, pdx_forum_*, Direction Match, Word vs Action, the formal
// floors, finance, the Mandate lane, the Eye, the Utah ingest or pack TTL. A room
// is keyed on (district, issue) and never on a pid, so it is not a comment thread
// on whoever holds the seat; posts from another district are not readable in it;
// there is no like, no sort control and nothing that could order it; and no party,
// caucus or team language appears anywhere in the surface. No migration: every
// column the UI writes already existed at phase 0. A twin boot leaves every
// Direction Match read and every formal tier byte-identical.
// TRAVELS WITH THIS BUMP, UNCHANGED AND BYTE-IDENTICAL. Renaming the buckets
// re-fetches every precached file whether or not this pass touched it, so the log
// owes a reader the list rather than a surprise: door1-workspace.js and
// door1-workspace.css (the Door 1 desk and its stylesheet), pdx-issue-family.js,
// stance-tree.js, alignment-tool.js and issue-colors.js (the family table, the
// topic tree, the alignment reader and the palette), issue-file.css,
// issue-view.js and pdx-issue-profile.js (the issue file's stylesheet, the stage
// that mounts it and the /i/<key> address that resolves it - issue-file.js itself
// DID change, and is listed above), word-action.js and word-action.css (the
// Word-vs-Action chip and its stylesheet), consistency.js (the Direction Match
// arithmetic), and all-seeing-eye.js (Find the Record's panel, which sw.js has
// always treated as a runtime entry rather than part of the shell). Not one of
// them changed here. netlify.toml changed - it carries the new /d/* rewrite - but
// it is served at the edge and is not a precached file, so it arrives with the
// deploy rather than with this rename.
// A BUMP RENAMES BOTH CACHE BUCKETS, so it invalidates the whole precached shell
// whether or not this pass touched it.
// ──────────────────────────────────────────────────────────────────────────────
// v169 - ONE UNREAD CRUMB OUTRANKED SEVEN SOURCED SENTENCES
// ──────────────────────────────────────────────────────────────────────────────
// v168 gave a person with no term a word-first letterhead, and then handed the
// whole class back to the record on a technicality. The SAID brief only mounted
// when the formal pattern index held zero readable acts, so a single mapped row -
// unread, no side taken, nothing on it read as a direction - was enough to keep
// the record-first hero. /p/lyman still opened with "1 issue on the formal record
// - 0 votes and formal actions read - 0 deep enough to characterise": three
// counts, two of them zero, the third a crumb, printed as the headline over seven
// cited stance cards that were pushed below the fold. A reader met an apology for
// an empty record instead of the material the file actually holds.
//   WHAT CHANGED IS THE GATE: /word-action.js now decides the letterhead on acts
// rather than on rows. saidNoTerm(pid) asks the index for characterised acts and
// for acts read with a side, and calls the lane empty when both are zero and
// every row on it is inert - no side taken, nothing pending. It deliberately does
// not ask whether a row was READ, because a read quoted from the member's own
// stated positions is a characterisation of the word lane, not evidence of a
// formal term, and that third rung is exactly what was holding the old veto open.
// The rest of the gate is unchanged: the payload must have landed as an array, at
// least one CITED card must exist, and the empty-brief legality check still
// stands, which is why chew_h68 - a record in the shipped formal index with no
// rows in this reader - keeps its record-first brief.
//   AND ONE MAPPING GHOST IS GONE: /consistency.js no longer backfills an issue
// for lyman's "carried his public lands fight from protest into the statehouse"
// spotlight item. That item is a pattern summary with no measure, no ballot, no
// date and a biography for a source - the kind of item this map's own rule
// excludes - and it was the whole of the "1 issue on the formal record" count.
// Nothing was deleted: the spotlight item itself is untouched and still reads in
// its own lane. No act was invented for anybody, and lyman's formal index now
// honestly reports zero rows.
//   THE EVIDENCE SURFACE SAYS IT ONCE: /gaps.js stops listing every mapped issue
// as an OPEN GAP or a SUGGEST A LEAD for this class, which read as though a
// candidate had ducked votes they were never eligible to cast. One band, one
// sentence - "No formal term to test yet - N documented positions, 0 acts on
// file." - and the askable count drops those rows, so the inventory stops
// advertising fourteen gaps nobody can close. /profile-spine.js runs the two-jobs
// explainer off the same predicate: on this class the word is the main view, and
// the record paragraph now says there is nothing on it to test yet rather than
// implying a missing one.
//   A BUMP RENAMES BOTH CACHE BUCKETS, so the whole precached shell arrives fresh
// whether or not this pass touched it, and the log owes a reader the list rather
// than a surprise: /word-action.css (the side word and the brief's rail),
// /stance-tree.js, /alignment-tool.js, /issue-colors.js and /pdx-issue-family.js
// (the topic tree, the alignment reader, the palette and the family table),
// /issue-file.js, /issue-file.css, /issue-view.js and /pdx-issue-profile.js
// (the issue dossier the brief's doors open, its stylesheet, the stage that
// mounts it and the /i/<key> address that resolves it), /door1-workspace.js and
// /door1-workspace.css (the Door 1 desk and its stylesheet), /index.html (the
// shell itself) and /all-seeing-eye.js (Find the Record's panel, which sw.js
// treats as a runtime entry rather than shell). Not one of them changed here.
// netlify.toml did not change either, and it is served at the edge rather than
// precached, so no rewrite travels with this rename.
//   WHAT IT REFUSES: no percentage, because one half of Word vs Action still
// publishes no figure for a file with no acts; no row labelled RECORD or PATTERN;
// no formal direction invented to fill the lane; and no record-first file moved -
// cox reads on the executive lane, lee's roll calls carry sides, and chew_h68 and
// grant_pace read exactly the brief they read before. NO WEIGHT, MAPPING OR LANE
// MOVED, and a twin boot leaves every formal tier and every Direction Match read
// byte-identical.
// A BUMP RENAMES BOTH CACHE BUCKETS, so it invalidates the whole precached shell
// whether or not this pass touched it.
// ──────────────────────────────────────────────────────────────────────────────
// v168 - A PERSON WITH NO TERM WAS INTRODUCED BY THREE THINGS HE DOES NOT HAVE
// ──────────────────────────────────────────────────────────────────────────────
// /p/lyman opened like a sitting member whose file had gone missing. The kicker
// said "record still being built". The brief under it headlined THE FORMAL RECORD
// and counted one issue on it, zero votes read. Word vs Action, a screen later,
// said "not enough on file". Three absences in a row, and a two-jobs explainer
// underneath still calling the record the main view - for a man who has never
// held the office and therefore has no roll call to be missing. Seven sourced
// stance cards sat on the same page, below the fold, each with a citation. The
// material a reader came for was already there; the letterhead was reporting its
// absence instead.
//   WHAT CHANGED: when the formal pattern index holds zero READABLE acts and at
// least one CITED stance card, the identity zone now leads with a SAID brief -
// the same rows, rail and doors as the strongest-pattern brief, carrying the word
// instead of the record. Issue chip, the card's own side word, the tag SAID, four
// to six of them, a door each into that issue's dossier, one line saying "No roll
// call or signed act on file. These are documented positions, not a voting
// pattern.", and a door to all stated positions. Four precached shell assets
// carry it: /word-action.js (the gate and the brief), /word-action.css (the side
// word, in house grey), /stance-tree.js (showFilter, so the overflow door can put
// the topic tree in its stated view) and /profile-spine.js (the two-jobs note,
// word-first for this class). /cmp-data.js changed too - Phil Lyman's office row
// said Governor Candidate and he is running for UT-3.
//   AND ONE FILE THAT IS NOT PRECACHED: /publication-floor.js now resolves stance
// keys through the same alias chain stance-helpers uses, because lyman's seven
// citations are filed under phil_lyman and the floor was reading zero cited
// positions for a file that renders seven cards. It is a runtime entry rather
// than a shell asset, and that bucket is named after this constant, so the bump
// is what carries it to a warm device.
//   WHAT IT REFUSES, AND WHY THE BUMP IS NOT OPTIONAL: no percentage, because one
// half of Word vs Action publishes no figure; no row labelled RECORD or PATTERN
// and no record chip borrowed, because a stated side is not a verdict; no side
// inferred from party, every word read off the card's own resolved stance; and no
// record-first file moved - cox, lee and chew_h68 read exactly the brief they read
// before. A device holding v167 would take the new cmp-data.js and the new floor
// while still painting the old letterhead, which is the same three absences over
// a file the rest of the shell has already agreed to publish. NO WEIGHT, MAPPING
// OR LANE MOVED, no formal direction was invented for anybody, and a twin boot
// leaves every formal tier and every Direction Match read byte-identical.
// A BUMP RENAMES BOTH CACHE BUCKETS, so it invalidates the whole precached shell
// whether or not this pass touched it.
// ──────────────────────────────────────────────────────────────────────────────
// v167 - A CANDIDATE WITH NO VOTES HAD A PLATFORM NOBODY WROTE DOWN
// ──────────────────────────────────────────────────────────────────────────────
// The word lane is the whole file for a challenger, a statewide hopeful and a
// first-term member whose roll calls have not been ingested. Fifteen Utah records
// on a 2026 ballot field hold zero formal rows between them, and the stance cards
// standing in for that record were carrying sentences with no citation under them
// - a few of them sentences no source says at all. "A constitutional conservative
// who opposes new firearm restrictions" is a party read printed as a person's
// position, which is the one inference this file's doctrine refuses.
//   WHAT CHANGED IS ONE DATA FILE: /politician-stances-ext.js, the lazily-loaded
// half of the stance table. Seven people in it - phil_lyman, rob_bishop,
// jackie_larson, grant_pace, emily_buss, john_arthur and leah_hansen - now carry a
// campaign issues page, a dated on-the-record interview or their own nomination
// statement on every card that makes a claim, and eight cards that rested on
// nothing were removed rather than dressed. politician-stances-core.js is
// byte-identical: none of the seven lives in it.
//   THE EXT CHUNK IS NOT IN SHELL_ASSETS, so it is not precached - but it is a
// same-origin GET, so a warm device holds it in the stale-while-revalidate
// RUNTIME_CACHE, whose bucket name is keyed to this constant. Without the bump a
// reader on an old device keeps being served the uncited sentences this pass
// removed, on people for whom the word lane is the only lane there is.
//   NO FORMAL ROW WAS READ, ADDED OR INFERRED. Not one card here is authored from
// a roll call, a scorecard or a party platform, so nothing enters the record-
// derived holdout and no Direction Match denominator moves. All fifteen worklist
// records still report zero formal rows, and their formal lane stays empty on
// purpose: these people have not served. A twin boot leaves every formal tier and
// every Direction Match read byte-identical.
// A BUMP RENAMES BOTH CACHE BUCKETS, so it invalidates the whole precached shell
// whether or not this pass touched it.
// ──────────────────────────────────────────────────────────────────────────────
// v166 - A GOVERNOR DID NOT VOTE, AND THE SENTENCES AROUND THE CARDS SAID HE DID
// ──────────────────────────────────────────────────────────────────────────────
// v165 put a governor's signed and vetoed bills on the formal record and labelled
// the cards Signed and Vetoed. It left the prose between them written for a floor.
// A reader on /p/cox with 'Tough on Crime' open met eleven correctly labelled acts
// wrapped in three roll-call sentences: "On 🚔 Tough on Crime A YEA counts as
// support for the issue's direction, and they signed" - a polarity lesson about a
// ballot that is not in the record, attributed to someone who was never on a
// floor; a door reading "See all 11 mapped VOTES on 🚔 Tough on Crime" over a list
// of signatures; and a note explaining that "A ROLL CALL carries its question, its
// ballot and its source" printed above a list holding no roll call, no question
// and no ballot.
//   ONE PRECACHED SHELL FILE CHANGED: '/consistency.js'. The polarity line now
// reads "this measure passing counts as support for the issue's direction, and
// they signed it", the door counts "mapped acts" (and offers "Open this act in the
// full record" where the issue holds one), and the roll-call note is not printed
// where there is no roll call to explain. What it did already read "Signed." and
// was not touched - a position item never picks up a floor question, so that line
// could not have been wrong.
//   WHY THE BUMP IS NOT SKIPPABLE. The copy and the cards it surrounds ship in the
// same file, so a device holding v165 renders the old wording against the same
// rows - which is exactly the mismatch that was reported.
//   TWO PREDICATES CARRY IT, BOTH FAILING CLOSED to the congressional wording:
// _isExecAct() reads the act key off the shared act table in stance-helpers.js
// (unchanged), and _anyRollCall() asks _anyBallot() about the issue's own items.
// _isExecAct is an explicit pair rather than "anything that is not a floor vote"
// on purpose: a COMMITTEE VOTE is a ballot the member cast, where "a Yea counts
// as" is the correct lesson, so widening it would have rewritten legislators'
// committee and co-sponsorship rows too. The row-level gate and the list-level
// gate stay separate, which is what makes a mixed list behave - one roll call and
// one signature keeps the note and the "votes" noun, and the signature beside it
// still refuses the ballot vocabulary.
//   NO WEIGHT, MAPPING, SUPPORT MEANING OR DIRECTION MATCH MEMBERSHIP MOVED, and
// no act changed lane, order or direction. The ✒️ federal executive lane is not in
// this pass at all: both doors return '' on lane === 'exec' by design and still
// do, and it never carried the roll-call note. Every one of trump's 37 exec-lane
// dossiers is asserted unchanged in scripts/test-vr-utah-exec.mjs section 12,
// alongside cox's eleven act rows, three injected roll-call rows on a legislator
// and the mixed list.
// ALSO CHANGED BUT NOT PRECACHED, SO IT ARRIVES FRESH WITHOUT THIS BUMP:
// scripts/test-vr-utah-exec.mjs (section 12, which reads the rendered dossier
// rather than the source), scripts/test-eye-find-the-record.mjs (its pin on this
// file, re-declared over the lane router and the panel's entry point rather than
// the whole file) and db/vr-ingest-runbook.md (what each of the three sentences
// said before and after, and why the act test is an explicit pair).
// A BUMP RENAMES BOTH CACHE BUCKETS, so it invalidates the whole precached shell
// whether or not this pass touched it. Nothing else changed here, and the log owes
// a reader the list rather than a surprise: index.html, all-seeing-eye.js,
// door1-workspace.js, door1-workspace.css, pdx-issue-family.js, stance-tree.js,
// alignment-tool.js, issue-colors.js, issue-file.js, issue-file.css, issue-view.js,
// pdx-issue-profile.js, word-action.js, word-action.css, stance-helpers.js and
// formal-index.js are all re-fetched here without having changed.
// ──────────────────────────────────────────────────────────────────────────────
// v164 - A NAME IS MATCHED AT ITS EDGE, AND ONE FACE ON FILE WAS SOMEBODY ELSE
// ──────────────────────────────────────────────────────────────────────────────
// Two readings of a person that were not readings of that person at all, and one
// menu row that was already there.
//   TYPING "cox" LED WITH WILCOX. A name hit in the All-Seeing Eye was a raw
// substring test, so "cox" matched Ryan D. Wilcox exactly as strongly as it
// matched Governor Spencer Cox - and the formal lane then broke the tie the way it
// is supposed to, on whether a formal record is on file. Wilcox holds a seeded
// state record and a governor casts no roll calls, so recordFirst() hoisted the
// person whose name merely CONTAINS the query above the person whose name IS it.
// Nothing was mis-ranked by its own rule; the rule was being handed a match that
// should not have been one.
//   The fix is a lane, not a score. nameEdge()/nameLane()/nameEdgeSplit() in
// all-seeing-eye.js partition the roster answer AFTER ranking into the people
// whose name starts a word with what you typed and the people who only carry it
// inside a longer word, and the second group prints under its own heading, "Also
// in the name", with a sentence saying plainly that these are not who you typed.
// score() and rank() are BYTE-IDENTICAL to the previous revision, recordFirst()
// is unedited and now simply runs inside each group instead of across both, and no
// party string entered a sort key anywhere. THE SPLIT ONLY HAPPENS WHEN THERE IS
// SOMETHING TO LEAD WITH: if nobody matches at a word edge - "man", "ell", any
// fragment query - the list is returned exactly as it was ranked, because a
// secondary group above an empty primary one would be a worse answer than the
// substring match it replaced.
//   AND /p/kennedy WORE THE WRONG PERSON'S FACE. Mike Kennedy, UT-03, is Bioguide
// K000403. The live roster document filed him with K000404 - Kimberlyn King-Hinds,
// the delegate for the Northern Mariana Islands - one digit away, and an image
// that LOADS, so no onerror fired, no monogram appeared, the share card proxied it
// happily, and her portrait printed over his record. PROFILES[pid].photo outranks
// every bundled tier in _getPhotoUrl(), which is the right order and the reason
// BROWSE_PHOTOS could not repair it: the curated map already held the correct
// K000403 url and was losing to the roster. firebase-boot.js now carries
// PDX_PHOTO_FIX and applies it to every document as it lands - the light index,
// the full-collection fallback and the lazy full fetch - so the letterhead, the
// quick-view, the cards, the Eye's rows and the share proxy are all corrected from
// one place. NO SECOND PID, no alias, no new image host: the value is the official
// congressional portrait on a host already in the trusted set, and
// scripts/test-photo-coverage.mjs pins the correction to BROWSE_PHOTOS, to the
// ALLOWED host set and to every PROFILES write site, so the three copies cannot
// drift and a future ingest path cannot quietly skip the corrector. Nothing else
// on the document is touched - name, office, party, district, tenure and every
// formal-record field arrive as the roster sent them, and no gender was inferred
// from the file that was wrong.
//   THE ACCOUNT MENU ALREADY OPENED YOUR FILE, and this pass left it that way.
// The signed-in dropdown in compare-hub.js prints a real <a href="#your-file">
// with data-pdxyf-open in both the desktop rows and the mobile account block, and
// your-file.js owns that address, so the avatar reaches the SAME eight-issue
// overlay Who Represents Me opens. No second form was built, no ninth row was
// added and no nav pill appeared.
//   FILES CHANGED, AND WHY THE RENAME IS PART OF THE FIX. None of the three is a
// precached shell asset - they are stale-while-revalidate RUNTIME entries, and the
// runtime cache name carries CACHE_VERSION, which is exactly why this bump is not
// bookkeeping: a warm device would keep serving the old copies beside a fresh
// document and the pass would read as not shipped.
//   · all-seeing-eye.js       - the name-edge lane, the "Also in the name" group
//                              and its note, and the paint-order hold for it. The
//                              stale copy is the panel that led with Wilcox.
//   · firebase-boot.js        - PDX_PHOTO_FIX and _pdxFixPhoto(), applied at the
//                              three PROFILES ingest sites. The stale copy is the
//                              one that decides which face the person file paints.
//   · compare-hub.js          - the kennedy BROWSE_PHOTOS entry now carries the
//                              K000403-vs-K000404 collision in writing, so the
//                              value is never re-derived from a neighbouring id.
//                              The account-menu rows are unchanged.
// index.html itself did not change in this pass - it is precached as '/' and is
// named here because the panel and the roster boot it loads did move, and a
// navigation is stale-while-revalidate, so the document and its scripts have to
// come out of the same generation of cache or the fix reads as not shipped.
// DIRECTION MATCH DID NOT MOVE, and neither did anything it is computed from: no
// stance, weight, issue key or alignment read was touched, the formal-record
// ranking and the party filters are exactly as they shipped, and Forum, the
// District Room, the floors, the offline pack and DM were not opened.
// A BUMP RENAMES BOTH CACHE BUCKETS, so it invalidates the whole precached shell
// whether or not this pass touched it.
// ──────────────────────────────────────────────────────────────────────────────
// v165 - A GOVERNOR'S FORMAL RECORD IS SIGNED BILLS AND VETOED BILLS
// ──────────────────────────────────────────────────────────────────────────────
// v163 stopped /p/cox printing a Word-vs-Action percentage over a formal lane that
// was empty. It was the right silence and it was still a silence: the 🏛 brief said
// "No formal pattern on file yet" about a governor who had signed 1,104 bills and
// vetoed 13 across two Utah general sessions. The lane was empty because the
// pattern engine only ate floor votes, committee votes and sponsorships, and a
// governor casts none of those. THE FILE FOR THAT OFFICE IS SIGNATURES AND VETOES,
// and this pass ingests them: 140 recorded gubernatorial acts - 138 signed, 2
// vetoed - each one a bill number, a date and a le.utah.gov citation, on the 140
// Utah measures that already carry a human-reviewed issue mapping.
//   TWO NEW ACT TYPES, DELIBERATELY NOT THE PRESIDENT'S. gov_signed and gov_vetoed
// enter the stance-helpers act table at 0.70, labelled "Signed" and "Vetoed",
// ranked below a floor roll call (1.00) and above a committee vote (0.60). The
// pre-existing federal 'signed' / 'vetoed' / 'issued' types are UNTOUCHED and stay
// out of that table, which is what keeps a president routing to the separate ✒️
// Executive Enactment Record: reusing them would have double-counted 12 federal
// enactment measures into the 🏛 lane and relabelled the ✒️ one. /p/trump reads
// byte-identically - the lane, the ratio and the 71% are the same objects.
//   NEITHER ACT IS A VOTE, AND NO SURFACE MAY CALL IT ONE. They are vr_positions
// rows: no roll call, no member vote, no seat in Direction Match, no ballot verb in
// any of the three phrasings a row can print ("Signed", "signed bill", "signed
// bills" / "Vetoed", "veto", "vetoes"). Depth only, in the record lane only - the
// same wall committee votes and sponsorships already stand behind.
//   THE SECOND SILENCE, WHICH IS NEW. A lane that is ON FILE is not a lane that
// TESTS SOMETHING. All 140 acts are recorded and not one of them yet lines up with
// a documented Cox position, so publishing a ratio off the pledge ledger alone
// would have reproduced v163's 56% with a full lane as its alibi. read() now holds
// a second veto beside the first: `laneUntested` fires when the lane is positively
// readable and nothing in the tested set rests on a formal act, and the ⚖️ block
// prints NO_TESTED_FORMAL_COPY instead of a number. It asks the three indexes
// DIRECTLY rather than through formalLaneReadable(), which fails OPEN by design -
// a fetch in flight must never be read as "tests nothing". Same scope as the first
// veto (castsNoFloorVotes), so no legislator is reachable by either.
//   NOBODY WAS GUESSED. le.utah.gov never prints the governor's name on a bill
// action - it prints "Governor Signed" and a code - so the identification is
// (session, office) → roster id in db/vr-utah-exec-map.json, accepted by a human
// and failing closed. The Lieutenant Governor, the Attorney General and the other
// statewide execs are on the roster with NO key, on purpose: those offices neither
// sign nor veto, their lanes stay empty, and v163's empty-office sentence is still
// the correct thing on those pages. Line-item vetoes (GVETOLI, the bill became law)
// and "Became Law w/o Governor Signature" (GNOSIGN, the absence of an act) are
// refused by design; 977 signed and vetoed acts on bills with no reviewed mapping
// are refused as unmapped and characterise nothing.
//   NO FLOOR MOVED. MIN_TESTED_ITEMS is still 3, MIN_TESTED_WEIGHT still 4, and
// _RD_MIN_STRENGTH / _RD_THIN_MIN_STRENGTH / _RD_LEAN_MIN_STRENGTH / _RD_FLOOR_LED
// are where waves 1-3 left them. A twin boot against HEAD leaves lee, chew_h68,
// defay_h15 and trump identical on the Word-vs-Action read, the record verdict,
// the lane routing and every per-issue formal tier.
//   PRECACHED SHELL FILES CHANGED - THEY ARE THE REASON FOR THE BUMP:
//   · '/stance-helpers.js'     - the two act-table rows, their place in
//                                _ACT_ORDER and their nouns. A warm shell has an
//                                act table with no gov_signed in it, so every
//                                gubernatorial row it is handed reads as
//                                unclassified and the brief stays mute.
//   · '/word-action.js'        - the second veto (formalActsTestNothing,
//                                untestedFormalLane), NO_TESTED_FORMAL_COPY and
//                                the hero sub-line. Without it a warm device
//                                paints a pledge-ledger percentage over the newly
//                                full lane, which is the v163 bug with a better
//                                disguise.
//   · '/consistency.js'        - the row wording for the two acts and the
//                                doctrine note on _anyWeighedAct that keeps the
//                                federal three out of the act table.
//   · '/formal-index.js'       - cox gains 'cox': [140, 140]. This is the file the
//                                lane gates ask, so an old copy of it is exactly
//                                the state where the acts exist and no surface
//                                will open them.
// ALSO CHANGED BUT NOT PRECACHED, SO IT ARRIVES FRESH WITHOUT THIS BUMP:
// compare-hub.js (the ledger slot's untested-lane sub-line) - a
// stale-while-revalidate runtime entry - netlify/functions/voting-record.mts (the
// two POS_LABEL entries, server-side), the 20261102000000_vr_utah_exec_e1 migration
// and its three db/ JSON files, db/vr-ingest-runbook.md, the harnesses
// (scripts/test-vr-utah-exec.mjs, scripts/test-wva-empty-formal-lane.mjs), and
// sitemap.xml, which gains exactly one <url>: H.B. 306 becomes an openable bill
// address the moment its measure row exists, and the committed sitemap is checked
// against the data rather than regenerated at deploy time.
// NOTHING ELSE MOVED. No party score, no package percentage, no invented stance,
// no House or Senate roll attached to a governor, and no pledge-ledger item turned
// into a formal act. Your file, Forum, the District Room, District Voice, pack
// TTL, the Kennedy photo and search rank were not opened.
// A BUMP RENAMES BOTH CACHE BUCKETS, so it invalidates the whole precached shell
// whether or not this pass touched it.
// ─────────────────────────────────────────────────────────────────────────────
// v163 - AN EMPTY FORMAL LANE CANNOT CARRY A WORD VS ACTION PERCENTAGE
// ─────────────────────────────────────────────────────────────────────────────
// /p/cox printed two facts about one record, a screen apart. The 🏛 brief said,
// correctly, "No formal pattern on file yet." The letterhead and the ⚖️ block said
// "56% Word vs Action · 9 of 25 tested" with a MIXED RECORD chip beside it. A
// governor casts no roll calls, and until Utah signed/vetoed ingest lands there
// are no ✒️ executive acts on file for one either - so the percentage was not a
// reading of a formal record at all. All nine tested items came from the PLEDGE
// LEDGER, where testOf() resolves a tracked promise from its own kept/broken
// verdict and never consults officialRecord(). Five kept over nine resolved is
// 55.6%, which is the number that shipped. The arithmetic was right; the record it
// claimed to be over was not there.
//   THE FIX IS ONE VETO AT THE ONE OWNER. read() now asks whether a formal lane
// exists for the pid at all before it publishes anything, and every downstream
// face - the letterhead chip, the hero ring, the ⚖️ number, the search row, the
// compare slot, the record card - goes quiet through the `publishable` gate it
// already reads. FOUR OWNERS ARE ASKED AND ANY OF THEM SAYING YES IS ENOUGH: the
// formal-pattern index (any row, not just a `read` one), the executive lane's own
// index, the generated PDXFormalIndex act counts, and the read's own tested set.
// /p/trump carries 37 pattern rows, none of them `read`, over 34 readable
// executive acts - gating on `read` alone would have deleted a president's
// legitimate 71%, which is floor-lowering pointing the other way.
//   AND THE OFFICE HAS TO CAST NO FLOOR VOTES, or the gate does not apply. An
// empty index is two different facts depending on the office: for a governor it is
// the standing state of the world, for a senator it is a fetch still in flight,
// because roll calls are fetched per member and any page that renders before that
// resolves reads zero rows. Firing there would have printed "this office's formal
// acts are not on file yet" onto a member of Congress whose votes were in the air.
// The scope is requirement 2's own - "any statewide exec" - and legislative and
// local titles take themselves out of it first, so "State Senate President" and a
// school-board seat are never read as executive.
// NO FLOOR MOVED, IN EITHER DIRECTION. MIN_TESTED_ITEMS is still 3 and
// MIN_TESTED_WEIGHT is still 4. No House or Senate vote was invented for a
// governor, no stance was mapped into a formal act, and the pledge ledger is still
// counted as coverage - it just cannot be the whole test any more. Swept over the
// shipped roster of 1120 profiles, not one published percentage moved.
//   PRECACHED SHELL FILES CHANGED - THEY ARE THE REASON FOR THE BUMP:
//   · '/word-action.js'        - formalLaneReadable() and its four readers,
//                                castsNoFloorVotes() and the scope it holds, the
//                                `laneEmpty` veto in front of the two floors, the
//                                reviewed sentence (NO_FORMAL_LANE_COPY) in
//                                thinCopy() and the ring's own sub-line.
//                                Precached, which is how a warm device would
//                                otherwise keep painting 56%.
// ALSO CHANGED BUT NOT PRECACHED, SO IT ARRIVES FRESH WITHOUT THIS BUMP:
// compare-hub.js (window._pdxLedgerSlot now says "No formal record on file" before
// it counts tested items, so nine resolved pledges no longer read as "Not enough
// record yet") - a stale-while-revalidate runtime entry - and
// scripts/test-wva-empty-formal-lane.mjs, which pins all of it.
//   FIVE EXISTING HARNESSES HELD PINS THAT ONLY EVER STOOD IN FOR A CLAIM, and
// the pins are re-declared rather than loosened. scripts/v103-chrome-seams.mjs
// carries the six spans this pass adds to word-action.js as named WA_SEAMS, so
// every wave suite still compares the whole rest of that file byte for byte
// against HEAD and each span is ARGUED - both floors are asserted inside the veto
// span character for character, and the only shape the new term may take is a
// negated conjunction, which can subtract a percentage and never add one.
// test-stance-worklist pinned the publication line whole and now pins both floor
// comparisons and both constants with the same allowance. test-eye-find-the-record
// held word-action.js on a whole-file do-not-touch list and now freezes the three
// entry points the All-Seeing Eye panel actually calls. The two roster-wave
// suites that keep a declared-file list name the two harness files this pass
// touched.
// A BUMP RENAMES BOTH CACHE BUCKETS, so it invalidates the whole precached shell
// whether or not this pass touched it.
// ─────────────────────────────────────────────────────────────────────────────
// v162 - YOUR FILE OPENS FROM ITS ADDRESS
// ─────────────────────────────────────────────────────────────────────────────
// v161 shipped the overlay and one control, and #your-file still painted the
// homepage. The address was REACHABLE and it did not OPEN. The module's arrival
// was a setTimeout(0) plus a 'load' listener, and a macrotask runs after every
// DOMContentLoaded handler on a 2 MB document - so a pasted /#your-file resolved
// its hash long before your-file.js looked at one. There was also no visible way
// in for most readers: the only "Your file" control lived in .wrm-cold, and
// `.wrm[data-located] .wrm-cold{display:none}` hides that band for everyone whose
// location the app already knows, which is every returning visitor.
// The panel now opens SYNCHRONOUSLY the moment the deferred module parses,
// through the same arrive() that hashchange and popstate call, and it waits on
// nothing: not the roster, not auth, not the alignment engine. A close restores
// whatever address the reader came from, read off the hashchange's oldURL rather
// than only off a click the module saw, so an ordinary anchor is enough.
//   PRECACHED SHELL FILE CHANGED - IT IS THE REASON FOR THE BUMP:
//   · '/' (index.html)         - the .wrm-next-btn rule is anchor-safe now, so
//                                the new link matches its sibling buttons.
//   ALSO CHANGED, RUNTIME-CACHED UNDER THE VERSIONED NAME RATHER THAN PRECACHED:
//   · '/who-represents-me.js'  - prints "Your file" in the RESOLVED action row,
//                                beside Compare them on an issue / Work your
//                                ballot / My local officials. This is the fix for
//                                the band having no control at all.
//   · '/compare-hub.js'        - the same href in the signed-in account menu,
//                                desktop dropdown and mobile strip.
//   · '/your-file.js'          - the arrival, and nothing else about the file.
// The RUNTIME cache name carries CACHE_VERSION too, so this bump is what stops a
// warm device serving those three modules from the v161 shell while it reads the
// new page. ALSO CHANGED AND NOT A SERVED FILE: scripts/test-your-file.mjs.
// EIGHT LOCKED ISSUES, COPY UNCHANGED, AND NOTHING ELSE MOVED. The overlay still
// says "Your positions. Used to compare formal records. Not a vote. Not a
// district poll.", still offers Support / Oppose / Mixed / Not sure on the same
// eight hard-coded keys, and signed out still shows all eight disabled. Nothing
// here touches Direction Match, Word vs Action, consistency.js, the formal
// floors, the record, the Forum, the District Room, the Utah ingest or pack TTL.
// Not one of the other precached files changed: door1-workspace.js,
// door1-workspace.css, pdx-issue-family.js, stance-tree.js, alignment-tool.js,
// issue-colors.js, issue-file.js, issue-file.css, issue-view.js,
// pdx-issue-profile.js, word-action.js, word-action.css and all-seeing-eye.js are
// byte-identical here, and netlify.toml did not move either - a bump renames both
// cache buckets, so the log owes a reader that list rather than a surprise.
// A BUMP RENAMES BOTH CACHE BUCKETS, so it invalidates the whole precached shell
// whether or not this pass touched it.
// ─────────────────────────────────────────────────────────────────────────────
// v161 - YOUR FILE: THE READER'S OWN EIGHT, AND THE MATCH READS THEM FIRST
// ─────────────────────────────────────────────────────────────────────────────
// Alignment and every ballot comparison in this app need one fact the app had
// nowhere honest to hold: WHERE THE READER STANDS. Two surfaces looked like they
// were asking and neither was. A Forum chip is a thread's topic - what a
// conversation is about, not a position anybody holds. The District Room poll is
// (district x issue), tallied, behind residency - a neighbourhood's answer to one
// question, not a personal file and not portable to a candidate comparison. So
// the reader's own side was either absent or inferred, and the Alignment
// Signature - a bare set of picked issues - was the closest thing to it.
// Your file is the third thing, at #your-file, and it is deliberately the small
// one: EIGHT issues, one answer each (Support / Oppose / Mixed / Not sure), saved
// to the signed-in uid. Not a survey, not a quiz, not a score. ISSUE_MAP carries
// 100-odd keys and the list here is eight of them, hard-coded - the file does not
// read the vocabulary, so it cannot grow a ninth row, and a snapshot pulled from
// another device carrying one has it dropped on the way in.
//   PRECACHED SHELL FILES CHANGED - THEY ARE THE REASON FOR THE BUMP:
//   · '/' (index.html)         - the your-file.css link, the deferred
//                                /your-file.js tag (after alignment-tool.js,
//                                because the projection calls into it), the one
//                                "Your file" control added to the EXISTING Who
//                                Represents Me action row, and 'yourFile' added
//                                to both account-sync collection lists. A warm
//                                shell loads neither file, so the overlay does
//                                not exist and the control opens nothing; it
//                                also would not sync the collection.
//   · '/alignment-tool.js'     - one 10-line insertion, and no scoring lane was
//                                touched: a Signature pulled from Firestore is a
//                                full REPLACEMENT of the picked set, so after it
//                                is applied the file re-projects its eight and a
//                                cross-device replacement cannot drop them. The
//                                match consumes the file by projection through
//                                the tool's existing public entry points, not by
//                                a second resolver. A warm shell has the old
//                                engine, which never re-projects - so the reader
//                                answers eight questions and the match ignores
//                                every one of them. That mismatch is the whole
//                                reason this bump is load-bearing.
// NEW AND DELIBERATELY NOT PRECACHED, SO THEY ARRIVE FRESH WITHOUT THIS BUMP:
// your-file.js and your-file.css. Keeping them out of SHELL_ASSETS means a stale
// shell can never serve an old copy of the file's own logic.
// ALSO CHANGED BUT NOT A PRECACHED FILE: netlify/functions/pdx-sync.mts (one
// collection name added to ALLOWED_COLLECTIONS - no schema change and no
// migration, since a snapshot is one more opaque JSON row in pdx_snapshots keyed
// by (user_id, collection)) and scripts/test-your-file.mjs.
// NOTHING IN THE RECORD MOVED, AND THE FILE ASKS FOR NOTHING. There is no POST in
// your-file.js at all: the only network it can cause is PDXStore's own snapshot
// push for its own collection. It does not write dd_poll_answers, dd_threads, a
// district room, the forum, a public profile or a share link, and it never
// navigates to #open-forum. Nothing here touches vr_*, cee_*, pdx_forum_*,
// Direction Match, Word vs Action, the formal floors, finance, the Mandate lane,
// the Eye, the Utah ingest, residency or pack TTL. No party prior, no 0-100 "my
// match" redesign, no grade, no ranking and none of the verdict palette - a
// reader's own position cannot come out right or wrong, so Support gets no green
// and Oppose gets no red.
// LOCALLY THE KEY IS NAMESPACED PER ACCOUNT, like 'saved': two people sharing one
// browser can neither see nor merge each other's file, which also stops the pull
// reconciler from pushing one person's answers up under the other's name.
// A BUMP RENAMES BOTH CACHE BUCKETS, so it invalidates the whole precached shell
// whether or not this pass touched it.
// ─────────────────────────────────────────────────────────────────────────────
// v160 - HD-68 HAS A SEATED MEMBER, AND THE ADDRESS IS ENOUGH TO NAME HIM
// ─────────────────────────────────────────────────────────────────────────────
// v159 shipped the District File and it printed "We have not resolved who holds
// this seat." over Utah State House District 68 - a seat the curated incumbent
// map has held all along (68 -> chew_h68, whose person file at /p/chew_h68 works
// and is unchanged by this pass). Nothing was missing from the data. The LOOKUP
// was asked in one argument shape only: the page handed
// window.pdxSeatedMemberFor the payload's ('statehouse', 68) pair and threw the
// answer away when that pair was not the shape to hand, so a fact about the
// district was printed as an admission about it.
//   THE FIX IS THE LOOKUP, NOT THE DISTRICT. The resolver now reads every shape
// this one seat is spelled in - the pair, the composed district key
// 'ut-statehouse-68' on its own (the key carries the chamber and the number), the
// key with the pair, and a number written 'HD-68' - and the page falls back to
// the address it arrived on. No district is hardcoded and no second Chew was
// invented: one entry in one map, read through one resolver. The seat vocabulary
// stays honest, so 'statehouse' is the Utah chamber and 'house' is the U.S.
// House, and neither borrows the other's map: pdxSeatedMemberFor('house', 68) is
// still nobody, because there is no 68th U.S. House district in Utah.
//   AND AN UNMAPPED DISTRICT STILL SAYS SO. The unresolved sentence is not
// removed - it is what a district whose officeholder is not curated gets, which
// is the honest answer for that district and was never the honest answer for
// HD-68.
//   PRECACHED SHELL FILES CHANGED - THEY ARE THE REASON FOR THE BUMP:
//   · '/district-file.js'      - the seated member resolves from the district key
//                                as well as from the payload, and it moved from
//                                the scrolling body onto the LETTERHEAD, under
//                                the district's own title. It is painted from the
//                                address on arrival, so the name is there before
//                                either GET returns and a read that never lands
//                                cannot cost a neighbour the officeholder. A warm
//                                shell keeps the old module and keeps the wrong
//                                sentence, which is the whole reason for the
//                                rename.
//   · '/district-file.css'     - the seat block's margin (it has a header's
//                                spacing now, not a body's) and the room list's
//                                heading, which is the first thing in the body.
//                                No new rule, no colour, no chip: there is still
//                                nowhere in this stylesheet for a party letter or
//                                a number to go.
// ALSO CHANGED BUT NOT PRECACHED, SO IT ARRIVES FRESH WITHOUT THIS BUMP:
// ballot-breakdown.js (window.pdxSeatedMemberFor reads the composed district key
// and a loosely written number; the three incumbent maps themselves are
// byte-identical) and scripts/test-district-file.mjs (which now boots the REAL
// resolver instead of a stub written to match one argument shape - the suite had
// agreed with the caller, and neither agreed with the resolver, which is how this
// shipped).
// NOTHING ELSE MOVED. No room, no thread, no post, no poll, no residency, no
// grant and no migration: the lands_preserve row and the open room are exactly
// as they were, and this pass writes nothing anywhere. It does not touch the
// forum, the floors, the offline pack, Stripe, DMs, party framing, finance, the
// Mandate lane, the Eye or the Utah ingest, and it prints no party letter, no
// score, no grade and no percentage - the percent sign still does not occur in
// district-file.js at all. A twin boot leaves every Direction Match read and
// every formal tier byte-identical.
// A BUMP RENAMES BOTH CACHE BUCKETS, so it invalidates the whole precached shell
// whether or not this pass touched it.
// ─────────────────────────────────────────────────────────────────────────────
// v159 - THE DISTRICT FILE: ONE PAGE PER DISTRICT, AND IT IS A LIST OF DOORS
// ─────────────────────────────────────────────────────────────────────────────
// New surface: the District File at /d/<districtKey> - one page per Utah
// district, and every row on it is a door into a room. Until this pass the only
// way into District Voice was a pasted /d/<district>/<issue> URL somebody had
// already been sent, or the open forum, which is not a district and not an
// issue. A neighbour who knew their district existed had nowhere to find out
// which rooms were in it. ONE DISTRICT SHIPS: ut-statehouse-68. Every other
// well-shaped Utah key resolves the rewrite and is told there is no district
// file yet, out loud, rather than being shown an empty page that looks broken.
// THE PAGE ASKS FOR NOTHING. Two GETs, no Authorization header on either, no
// account, no residency read and no write path at all - no post, no Ask, no
// Grant, no poll answer. A signed-out visitor reads the whole list. Residency is
// untouched: the same pending/verified/revoked rows, the same admin_grant as the
// only verifying method, the same Utah-only gate.
//   PRECACHED SHELL FILES CHANGED - THEY ARE THE REASON FOR THE BUMP:
//   · '/'  (index.html)        - the non-blocking district-file.css pair and the
//                                deferred district-file.js tag, both root-
//                                absolute and both AFTER the district-room pair.
//                                A warm shell has neither, so a cold arrival at
//                                /d/ut-statehouse-68 resolves the existing /d/*
//                                rewrite and then finds no module that owns a
//                                one-segment /d/ address - the reader follows a
//                                link to their own district and lands on the
//                                homepage.
//   · '/district-file.js'      - NEW on this list, and its stylesheet with it.
//   · '/district-file.css'       The pair is precached for the reason the room's
//                                pair is: an unstyled file is a full-bleed column
//                                of loose text over the page, and a device
//                                holding the rewrite but not the module resolves
//                                /d/* and shows the homepage.
//   · '/district-room.js'      - the seat mount gained ONE control, "District
//                                rooms →", pointing at /d/<districtKey>. It is
//                                built through PDXDistrictFile.path(), so it
//                                returns the empty string - and paints nothing -
//                                when the file module is absent or the district
//                                has no file. A warm shell keeps a seat row with
//                                the room chips and no way to the file. The
//                                control does NOT go to the open forum, and
//                                neither module names one. Its two style rules
//                                are in district-file.css rather than
//                                district-room.css, because the control only
//                                exists when this pair is loaded - so a device
//                                holding the room's stylesheet but not the pair
//                                has no unstyled control on the seat row, it has
//                                no control. district-room.css is unchanged.
// ALSO CHANGED BUT NOT PRECACHED, SO IT ARRIVES FRESH WITHOUT THIS BUMP:
// ballot-breakdown.js (window.pdxSeatedMemberFor - the seat's officeholder
// resolved from a seat key and a district number, WITHOUT a reader location, so
// a visitor with no address still reads who holds HD-68),
// netlify/functions/district-room.mts (GET /district - one district's rooms,
// their poll counts as integers and the shipped issue vocabulary; it verifies
// nobody and writes nothing), netlify/functions/voting-record.mts
// (GET /member/:pid/issue-keys - the issue keys this member has at least three
// formal acts on, roll-call votes and positions both, every key checked against
// the shipped allow-list), the new data-only migration
// 20261101000000_seed_dd_hd68_district_file_room.sql (ONE dd_threads row,
// ut-statehouse-68 × lands_preserve, guarded on both parents and ON CONFLICT DO
// NOTHING - a fresh branch database is seeded by migrations alone, so the room
// the file must list cannot depend on somebody having posted), and
// scripts/test-district-file.mjs.
// NOT A SCORECARD, AND NO ROOM PER ISSUE KEY. The seated member is a name and a
// /p/<pid> link and nothing else - no party letter, no score, no grade, no
// composite percentage; the percent sign does not occur in district-file.js at
// all. The list is the rooms that EXIST plus the issues the seat has a readable
// formal pattern on, and nothing else: the issue vocabulary comes back so a
// record key can be CHECKED against it, never so a row can be painted for each
// of its keys. Counts are three integers from the room's own shared tally, the
// list is ordered by the issue's printed label, and neither the server's order
// nor how busy a room is can move a row. Nothing here touches Stripe, DMs, the
// forum, the floors, the offline pack, party framing, finance, the Mandate lane,
// the Eye or the Utah ingest. A twin boot leaves every Direction Match read and
// every formal tier byte-identical.
// TRAVELS WITH THIS BUMP, UNCHANGED AND BYTE-IDENTICAL. Renaming the buckets
// re-fetches every precached file whether or not this pass touched it, so the log
// owes a reader the list rather than a surprise: door1-workspace.js and
// door1-workspace.css (the Door 1 desk and its stylesheet), pdx-issue-family.js,
// stance-tree.js, alignment-tool.js and issue-colors.js (the family table, the
// topic tree, the alignment reader and the palette), issue-file.js,
// issue-file.css, issue-view.js and pdx-issue-profile.js (the issue file, its
// stylesheet, the stage that mounts it and the /i/<key> address that resolves
// it), word-action.js and word-action.css (the Word-vs-Action chip and its
// stylesheet), consistency.js (the Direction Match arithmetic), and
// all-seeing-eye.js (Find the Record's panel, which sw.js has always treated as
// a runtime entry rather than part of the shell). Not one of them changed here.
// netlify.toml did not change either: the /d/* 200 rewrite this address rides was
// already in it from the room's pass, which is why the district file needed no
// redirect of its own. index.html DID change and is listed above.
// A BUMP RENAMES BOTH CACHE BUCKETS, so it invalidates the whole precached shell
// whether or not this pass touched it.
// ─────────────────────────────────────────────────────────────────────────────
// v158 - THE ONE READER WHO COULD APPROVE A NEIGHBOUR WAS THE ONE SHOWN NO GRANT
// ─────────────────────────────────────────────────────────────────────────────
// Two precached shell files changed, so the bucket is renamed.
//
// district-room.js:
//   THE FOOTER WAS HIDDEN FROM THE PERSON IT IS FOR. On production
//   /d/ut-statehouse-68/lands_preserve, a reviewer who is ALSO verified in
//   ut-statehouse-68 read the room with an open composer and no reviewer footer
//   anywhere in it, so the pending neighbour sitting in dd_residency had nobody
//   who could see the control that approves them. The server was offering the
//   grant the whole time: /api/district-room returns residency.canGrant for a
//   moderator in a state this pass verifies, and it was true for this reader.
//   reviewerHtml() then ANDed it with a test of its own - canPost !== true - on
//   the phase 3 reasoning that somebody who can already post has nothing to
//   grant themselves.
//
//   WHICH WAS TRUE ONLY BECAUSE THE GRANT USED TO MEAN 'ME'. The subject
//   defaulted to the caller's own uid, so in a room whose composer was open the
//   control really did have nothing left to do. A grant is a decision about
//   SOMEBODY ELSE, and a reviewer verified in the district they review is
//   precisely the reviewer with neighbours to approve - so being able to post is
//   not an opinion about anybody's residency and it decides nothing here now.
//   canGrant is the whole condition.
//
//   SO THE SUBJECT IS TYPED OUT, AND IT IS NEVER THE REVIEWER. The footer
//   carries a required one-line field for the uid being verified. An empty field
//   is refused before the request and the reviewer's own uid is refused too -
//   both again at the Function, which no longer defaults the subject to whoever
//   is asking and returns 400 for either. Without that, the room's last button
//   would have been a silent self-verification.
//
//   WHAT IS NOW TRUE, AND IS PINNED. Reviewer bit plus a verified row: composer
//   AND the grant, the footer still last in the room under the thread and under
//   its own 'Reviewer tools' heading. Pressing it POSTs the district and the
//   typed uid to the existing /residency/grant route and nothing else. A
//   neighbour with a pending row and no reviewer bit gets no footer, no field
//   and no label - unchanged, and asserted in both directions. The neighbour's
//   ask, the composer and the poll are untouched.
//
// district-room.css:
//   The field and its label, quiet like the rest of the footer - it is a tool
//   for one person, not the room's call to action, and it wears no accent fill.
//
// ALSO CHANGED BUT NOT PRECACHED, SO IT ARRIVES FRESH WITHOUT THIS BUMP:
// netlify/lib/district-room-core.mjs (three copy strings: the field's label and
// the two refusals), netlify/functions/district-room.mts (canGrant is documented
// as carrying nothing about canPost, the read sends the field's label, and the
// grant route requires a subject that is not the caller) and
// scripts/test-district-room.mjs.
// NOTHING IN THE RECORD MOVED. No schema change and no migration: the grant
// writes the same dd_residency row through the same statement it always did. No
// uid leaves the Function in any response. Nothing here touches vr_*, cee_*,
// pdx_forum_*, Direction Match, Word vs Action, the formal floors, finance, the
// Mandate lane, the Eye, the Utah ingest or pack TTL.
// A BUMP RENAMES BOTH CACHE BUCKETS, so it invalidates the whole precached shell
// whether or not this pass touched it.
// ─────────────────────────────────────────────────────────────────────────────
// v157 - THE ROOM TOLD A NEIGHBOUR THEY WERE NOT VERIFIED AND GAVE THEM NO WAY TO ASK
// ─────────────────────────────────────────────────────────────────────────────
// One precached shell file changed, so the bucket is renamed.
//
// district-room.js:
//   v156 GOT THE STANDING RIGHT AND THE CONTROL WRONG. On production
//   /d/ut-statehouse-68/lands_preserve, a Google reader signed in on the account
//   chip read exactly the true sentence - "Verify you live in this district to
//   post. We have not established that you live in this district." - with no
//   control of any kind under it. The composer was correctly shut and the poll
//   correctly offered no Support/Oppose/Mixed, because nothing about them had
//   been established. What was missing was the ONE thing that reader can do:
//   ask.
//
//   WHY. The server was already offering it. /api/district-room returns
//   residency.canAttest, true for a signed-in caller with no dd_residency row
//   for this district in a state this pass verifies, and it was true for this
//   reader. The client then ANDed that flag with a test of its own - was the
//   room's district one myDistricts() placed the reader in - and myDistricts()
//   reads window.pdxRepsForMe(), which answers "not located" until somebody
//   types a zip into Who Represents Me. Most readers never type one. So the ask
//   was hidden from precisely the people it exists for, and hidden silently:
//   there was no note explaining the absence, because the absence was not
//   supposed to be a state.
//
//   THE CHECK WAS NEVER THE SAFEGUARD, which is why removing it costs nothing.
//   Asking writes status 'pending', method 'self_attest' - both literals in the
//   Function, neither readable off a request body - and residencyClaim() honours
//   a verified status only from a verifying method, of which 'self_attest' is
//   not one. A pending row cannot post and cannot vote whatever district it
//   names. The only path to verified is still a reviewer's grant.
//
//   WHAT IS NOW TRUE, AND IS PINNED. Signed in with no row: the ask is the
//   primary control, full width and 46px, directly under the note that said why
//   the composer is shut, with no location consulted on either side. Pressing it
//   POSTs the district and nothing else to /residency/attest, and the room the
//   reader is left looking at says pending, offers no second ask, has no
//   composer and has no poll button. Pending: the pending sentence alone.
//   Verified for THIS district: composer and the three poll buttons, and no ask.
//   The reviewer's grant is unmoved - still below the conversation under its own
//   "Reviewer tools" heading, still gone entirely once the composer is open.
//   Google is still a way of signing in and not a residency, and no ID vendor is
//   called.
//
//   NO COPY WAS ADDED OR CHANGED. Every sentence in play is the gate's, already
//   shipped in netlify/lib/district-room-core.mjs.
//
// TRAVELS WITH THIS BUMP, UNCHANGED AND BYTE-IDENTICAL. district-room.css (the
// ask's full-width 46px rule was already there, waiting for a button to paint),
// the two mounts (who-represents-me.js and issue-file.js) and every other
// precached file are untouched by this pass; renaming the buckets re-fetches
// them anyway.
// ─────────────────────────────────────────────────────────────────────────────
// v156 - AND A GOOGLE SESSION IS ONE OF THE ACCOUNTS IT FOLLOWS
// ─────────────────────────────────────────────────────────────────────────────
// One precached shell file changed, so the bucket is renamed.
//
// district-room.js:
//   v155 MADE THE ROOM FOLLOW THE CHIP, AND IT ONLY FOLLOWED HALF OF IT. On
//   production /d/ut-statehouse-68/lands_preserve opened correctly for an
//   email/password member - the poll and the composer painted - and still said
//   "Sign in first, then ask to be verified for this district" to a reader who
//   had signed in with Google, while the account chip in the top-right was
//   painting that same Google user. One question, two answers, again.
//
//   WHY, AND IT IS THREE THINGS A GOOGLE SESSION DOES THAT A PASSWORD SIGN-IN
//   DOES NOT.
//     1. THE TOKEN ARRIVES AFTER THE USER DOES. The popup (or the redirect)
//        hands the SDK a user a beat before it can mint an ID token for them.
//        v155 resolved auth on the state callback alone, so a standing read
//        could go out in that beat with no Authorization header - and a request
//        the server cannot name is answered, correctly, "we cannot name you".
//     2. THE POPUP CAN RESOLVE WHILE THE READ IS IN FLIGHT. The room resolved
//        "signed out", sent the unauthenticated read, and the account existed by
//        the time the answer came back - with no state change in between that
//        the room could have heard.
//     3. THE BOOT'S ANONYMOUS SIGN-IN CAN LAND AFTER THE POPUP. That leaves the
//        SDK presenting the per-browser anonymous session while the reader is
//        signed in to a real account. v155 read that as a sign-out and painted
//        the signed-out sentence over the Google chip.
//
//   WHAT CHANGED, ALL OF IT IN THE ONE "who is this request" HELPER.
//     · AUTH IS NOT RESOLVED UNTIL THERE IS A TOKEN. The room now waits for the
//       state callback AND a real getIdToken() for that uid before the standing
//       read goes out. A cold Google arrival holds on "Opening the room..." for
//       that beat instead of printing a sentence it does not yet know to be
//       true.
//     · AN UNATTRIBUTED ANSWER IS CHECKED AGAINST THE SDK BEFORE IT IS PAINTED.
//       If the read came back unattributed and the SDK now has an account the
//       room never heard about, that account is adopted, its token is minted
//       fresh, and the standing is asked exactly once more as that reader.
//     · AN ANONYMOUS LEFTOVER IS SWITCHED AWAY FROM, NOT OBEYED. An anonymous
//       session arriving under a resolved account is the leftover rather than a
//       sign-out - a real sign-out reports null first - so the room switches the
//       SDK back to the account (updateCurrentUser, which signs nothing out) and
//       keeps its standing. There is now no path by which an anonymous ID token
//       becomes this room's Authorization header.
//     · AND THE PROVIDER IS NOT PART OF THE TEST. The chip's test is
//       `user && !user.isAnonymous`; the room required a uid AND an email, which
//       is a second notion of "signed in" the chip does not have. The email
//       requirement is gone and no provider id is read anywhere on this surface,
//       so Google and email/password are one case here rather than two.
//   If all of that still disagrees with the server, the room says "You're
//   signed in, but we could not confirm it for this room" - the sentence
//   netlify/lib/district-room-core.mjs already owned. It never leaves "sign in
//   first" up in front of an account that is signed in.
//
//   WHAT DID NOT CHANGE. Nothing was granted to anybody. Residency is still a
//   row a reviewer writes and an admin grant is still the only method that
//   reaches verified, so knowing WHO somebody is still says nothing about WHERE
//   they live: a Google reader with no row gets the Ask, a pending row still
//   says pending, and the composer still opens on canPost === true and nothing
//   else. A self-typed location is still not an identity and is not read by the
//   helper, and no ID vendor is called. No copy was added - the four sentences
//   in play are the gate's.
//
// TRAVELS WITH THIS BUMP, UNCHANGED AND BYTE-IDENTICAL. district-room.css, the
// two mounts (who-represents-me.js and issue-file.js) and every other precached
// file are untouched by this pass; renaming the buckets re-fetches them anyway.
// ─────────────────────────────────────────────────────────────────────────────
// v155 - THE ROOM'S AUTH FOLLOWS THE NAV CHIP
// ─────────────────────────────────────────────────────────────────────────────
// One precached shell file changed, so the bucket is renamed.
//
// district-room.js:
//   THE ROOM SAID "SIGN IN FIRST" TO A SIGNED-IN READER. On production,
//   /d/ut-statehouse-68/lands_preserve painted "Sign in first, then ask to be
//   verified for this district" while the account chip in the top-right already
//   showed a signed-in member, and the poll block underneath it printed the same
//   sentence. The Ask, the reviewer's grant and the composer never appeared,
//   because the room's signed-in bit was false.
//
//   WHY. The room asked Firebase for auth.currentUser at the instant of each
//   call. That is a different question from "who is signed in": on a cold
//   arrival at /d/<district>/<issue> the SDK has not restored the session yet,
//   so currentUser is null, the standing read went out with no Authorization
//   header, the Function correctly answered "we cannot name this caller", and
//   the room printed the signed-out sentence over a signed-in account - and then
//   never asked again, because nothing was listening for the auth state to
//   arrive a beat later. The nav chip, which does listen, painted the member.
//   Two answers to one question, and the room had the wrong one.
//
//   WHAT CHANGED. One "who is this request" helper, and every call in the module
//   goes through it: the standing read, the residency request, the reviewer's
//   grant, the poll answer and the post. It RESOLVES auth rather than sampling
//   it - it answers only once Firebase has said something either way - and it
//   calls a reader signed in on the same test the account chip uses, a uid and
//   an email that are not the per-browser anonymous session. A cold open now
//   holds on "Opening the room..." until that answer arrives instead of
//   printing a sentence it does not yet know to be true, and a sign-in or
//   sign-out under an open room re-reads the standing rather than leaving the
//   last answer up.
//
//   AND A DISAGREEMENT IS NOT DRESSED AS A SIGN-OUT. If the chip has somebody
//   signed in and the standing read still comes back unattributed, the room
//   mints a fresh token and asks exactly once more; if the second answer is the
//   same it says what is actually wrong. It never leaves "sign in first" up in
//   front of an account that is already signed in.
//
//   WHAT DID NOT CHANGE. Residency is still a row a reviewer writes, and the
//   only path to verified is still the admin grant: knowing who somebody is has
//   never been the same as knowing where they live. A self-typed location is
//   still not an identity and is not read by the helper. No ID vendor is called.
//   The composer still opens on canPost === true and nothing else, the copy
//   still has one owner in netlify/lib/district-room-core.mjs (which gains the
//   one sentence for the disagreement above), and the room still carries no
//   score, no party, no ranking and no pid.
//
// TRAVELS WITH THIS BUMP, UNCHANGED AND BYTE-IDENTICAL. district-room.css, the
// two mounts (who-represents-me.js and issue-file.js) and every other precached
// file are untouched by this pass; renaming the buckets re-fetches them anyway.
// ─────────────────────────────────────────────────────────────────────────────
// v154 - THE ROOM HAS ONE POLL, AND THE WAY IN IS THE LOUD CONTROL
// ─────────────────────────────────────────────────────────────────────────────
// Two precached shell files changed, so the bucket is renamed.
//
// district-room.js and district-room.css:
//   1. THE WAY IN IS NOW THE PRIMARY CONTROL. v153 painted the reviewer's
//      "Grant residency" as the filled button and the neighbour's request as a
//      thin outline beside it - which put the loudest thing on the way into the
//      room behind a permission almost nobody has. The request is now "Ask to be
//      verified for this district", full width, directly under the closed note,
//      and the grant moved to a "Reviewer tools" footer under the posts where a
//      neighbour looking for the way in will not read it as one. It renders for a
//      reviewer only, and never at all once the composer is already open.
//   2. ONE POLL PER ROOM, above the composer. Fixed question, three fixed poles
//      (support / oppose / mixed - the same poles as My Stances), and results
//      printed as counts: "N support - N oppose - N mixed". No percentage, no
//      bar, no meter: there is no element in the poll whose length is set from a
//      result, because a proportion drawn as a length reads as a grade. Only a
//      neighbour verified for THIS district can answer; everybody else, signed
//      out included, still reads the numbers. Voting again replaces the answer
//      rather than adding one, and nothing in the room is ordered by it - the
//      posts are still newest first, and a post is never read as a vote.
//
// The two precached shell files are the only ones that changed. dd_poll_votes is
// a new table and the vote route is a new Function path; neither is a precached
// asset, so both arrive with the deploy.
// ─────────────────────────────────────────────────────────────────────────────
// v153 - RESIDENCY IS A FACT NOW, SO A VERIFIED NEIGHBOUR CAN POST
// ─────────────────────────────────────────────────────────────────────────────
// v152 shipped the District Room read-only: residencyClaim() returned
// verified:false for every caller on purpose, so the composer rendered for
// nobody. This pass replaces that stub with a read of a new table, dd_residency
// - one row per (person, district) carrying a status (pending | verified |
// revoked) and the method it was reached by. The gate now honours a claim only
// when BOTH are true: status 'verified' AND a method allowed to verify, which in
// this pass is an admin grant alone.
//   TWO HONEST PATHS, LABELLED DIFFERENTLY. A site reviewer can mark one person
// verified (or revoked) for ONE Utah district - the only route to 'verified'. A
// signed-in reader can submit "I live in this district" for a seat their OWN
// resolver already places them in, which records a PENDING row: the composer
// stays shut, the copy says pending, and the badge is not printed. Utah only,
// refused elsewhere with a sentence rather than an absent control.
//   A SELF-TYPED LOCATION IS STILL NOT VERIFICATION. window._currentVoterLocation
// never reaches the Function, and a location_pin row could not publish even if
// something marked it verified - that is a property of the gate, not a promise
// about which routes exist. No ID vendor is called: verifyVendor() is a seam
// nothing references, and there is no Stripe or Veriff call in this repo.
//   PRECACHED SHELL FILES CHANGED - THEY ARE THE REASON FOR THE BUMP:
//   · '/district-room.js'      - the two residency controls (the request and the
//                                reviewer's grant) and the pending copy. A warm
//                                shell has neither, so a verified neighbour on an
//                                old shell sees a closed room with the phase 1
//                                sentence that nothing can open it - which is no
//                                longer true.
//   · '/district-room.css'     - the styles for that pair, deliberately unalike
//                                so a pending request cannot look like a granted
//                                one, and neither wears the verdict palette.
// ALSO CHANGED BUT NOT PRECACHED, SO IT ARRIVES FRESH WITHOUT THIS BUMP:
// netlify/lib/district-room-core.mjs (residencyClaim now reads a row; the copy
// for pending, revoked and out-of-scope), netlify/functions/district-room.mts
// (the row read plus the attest and grant routes), db/schema.ts and the
// 20261030000000_create_dd_residency migration (the table itself), and
// scripts/test-district-room.mjs (pending, revoked, wrong-district, location-pin
// and admin-grant, all pinned).
// NOTHING IN THE RECORD MOVED. dd_residency is a uid, a district key the app
// already maps, a status, a method and two timestamps - no name, no address, no
// zip, no coordinate and no document. No room or residency read touches vr_*,
// cee_*, pdx_forum_*, Direction Match, Word vs Action, the formal floors,
// finance, the Mandate lane, the Eye, the Utah ingest or pack TTL, and no count
// from it reaches a person file. A twin boot leaves every Direction Match read
// and every formal tier byte-identical.
// A BUMP RENAMES BOTH CACHE BUCKETS, so it invalidates the whole precached shell
// whether or not this pass touched it.
// v161 — Your file (#your-file). Two precached shell assets changed: `/` carries
// the new stylesheet link, the deferred /your-file.js tag and the "Your file"
// control in the Who Represents Me action row, and /alignment-tool.js now reads
// that file first on its eight issue keys. /your-file.js and /your-file.css are
// deliberately NOT in SHELL_ASSETS, so they arrive from the network on first use
// and cannot be served stale from an older shell.
// v165 — The Utah executive formal lane. Four precached shell assets changed:
// /stance-helpers.js (the gov_signed / gov_vetoed act rows), /word-action.js (the
// untested-lane veto and its sentence), /consistency.js (the row wording) and
// /formal-index.js (cox's 140 acts on 140 measures). A shell holding v164 that
// takes the new formal-index.js but not the new word-action.js would print a
// pledge-ledger percentage over a lane it can now see, which is the one thing
// this pass exists to prevent — so the four travel together or not at all.
// v166 — Exec-act copy on a governor's dossier. ONE precached shell asset
// changed: /consistency.js, which now asks whether a row is a signature and
// whether the issue holds a roll call before it teaches a ballot. The sentences
// around the cards were still floor sentences — "a Yea counts as support" over an
// act nobody cast, "A roll call carries its question" over a list with no roll
// call in it, and "See all 11 mapped votes" on a door that opens onto signed
// bills. Bumped rather than left to arrive on its own because the copy and the
// cards it surrounds ship in the same file: a device holding v165 renders the old
// wording against the same rows, which is exactly the mismatch a reader reported.
// NO WEIGHT, MAPPING OR LANE MOVED, and the ✒️ lane is not in this pass at all —
// both doors return '' there by design and still do. A twin boot leaves every
// formal tier and every Direction Match read byte-identical.
// v167 — Sourced word for people with no formal lane. NO precached shell asset
// changed: the one file in this pass is /politician-stances-ext.js, the lazily-
// loaded half of the stance table, which now carries a citation on every claim
// made for seven Utah candidates and first-term members whose roll-call file is
// empty. It is not in SHELL_ASSETS, but a warm device keeps it in the
// stale-while-revalidate RUNTIME_CACHE, and that bucket is named after this
// constant — so without the bump a reader is still served the uncited sentences
// this pass removed, on people for whom the word lane is the only lane. NO
// WEIGHT, MAPPING OR LANE MOVED, and no formal row was read, added or inferred.
// v168 — The word-first letterhead. FOUR precached shell assets changed:
// /word-action.js (the SAID brief and the gate that only opens on an empty formal
// lane with a cited card behind it), /word-action.css (the side word's chip),
// /stance-tree.js (showFilter, the stated view the overflow door asks for) and
// /profile-spine.js (the word-first two-jobs note), plus /cmp-data.js for one
// corrected office row. /publication-floor.js changed as well and is a runtime
// entry, not a shell asset — its alias fix is what lets lyman's citations count
// at all, and this constant names the bucket that would otherwise keep serving
// the old copy. A device holding v167 would read the new floor and the new office
// through the old letterhead, printing an absent record over a file the rest of
// the shell already publishes, so the six travel together. NO WEIGHT, MAPPING OR
// LANE MOVED and no formal direction was inferred for anyone.
// v169 - An unread crumb is not a formal term. FOUR precached shell assets
// changed: /word-action.js (the gate now reads saidNoTerm — no characterised
// read, no judged act, every index row inert — instead of refusing on any read
// at all), /consistency.js (one official-action backfill entry removed: a
// Ballotpedia biography line was being carried into the formal pattern index as
// an act on public lands), /gaps.js (the N "No action on file — <issue>" cards
// on a file with no term collapse into one sentence, and stop soliciting leads
// for votes that cannot exist) and /profile-spine.js (the two-jobs note no
// longer calls the record "empty on this file" now that the class admits a file
// holding one unread row). A device holding v168 would take the new gate through
// the old gaps list, printing a word-first letterhead over seven Open gap cards
// that read as ducked votes on the same page — so the four travel together. NO
// WEIGHT, MAPPING OR LANE MOVED, no formal direction was inferred for anyone,
// and no act was invented: the spotlight item behind the removed mapping is
// untouched and still reads on the profile.
//   AND WHAT THE BUMP CARRIES WITH IT, unchanged. Renaming the buckets refetches
// every shell asset, so /door1-workspace.js, /door1-workspace.css and /index.html
// arrive fresh in this pass as well without a line of them having moved — the
// issue desk, its stylesheet and the page it paints on are byte-identical here.
// Direction Match is byte-identical too: no floor, weight, mapping or lane read
// changed, and the one thing that did change about a percentage is that a file
// with no formal term now prints none at all, because it never had two halves to
// compute one from.
// v170 - ONE UTAH SEAT GETS A PLACE, AND THE PLACE IS NOT A SECOND RECORD
// EIGHT precached shell assets changed and two of them are new. /district-voice.js
// and /district-voice.css are the seat's one live question, its verified
// neighbours' takes and the composer that gates on residency. /district-file.js
// and /district-file.css moved with them: the file's scroller is two containers
// now, District Voice first and the issue rooms under it, which is the order the
// brief asked for. /district-room.js moved because the one link into that file is
// named for what is at the top of it — "Neighbors in this seat" where Voice has
// opened, "District rooms" everywhere else, asked of PDXVoice so the room holds
// no second copy of the allow-list. /person-file.js and /person-file.css carry the
// same quiet link on the sitting member's file, one line, no chip and no count.
// /index.html is where the new pair is registered — a deferred script tag and a
// non-blocking stylesheet — and it is why this bump is load-bearing rather than
// tidy: a warm device holding v169 serves the CACHED index.html, which has no tag
// for either new file, so District Voice would never load on the devices most
// likely to have saved a /d/<seatKey> address. The eight travel together because a
// device that took the new district file without the Voice module opens a saved
// seat and paints a page whose first block is missing. The module fails soft when
// it is absent, so the rooms still paint — that is the honest fallback, not the
// shipped page.
//   AND WHAT THE BUMP CARRIES WITH IT, unchanged. Renaming SHELL_CACHE refetches
// every precached asset and renaming RUNTIME_CACHE drops every runtime one, so
// the whole shell arrives fresh in this pass whether or not a line of it moved.
// The log owes a reader the version each file is holding, so they are named here
// with what did NOT happen to them:
//     · the issue desk and every pane it opens — /door1-workspace.js,
//       /door1-workspace.css, /issue-file.js, /issue-file.css, /issue-view.js,
//       /pdx-issue-profile.js, /pdx-issue-family.js, /issue-colors.js,
//       /stance-tree.js and /alignment-tool.js — are byte-identical here. No
//       count, order, boundary or measure read on the desk moved, and Voice
//       added no row to any of them;
//     · the Word vs Action chip and its skin, /word-action.js and
//       /word-action.css, with /consistency.js behind them, are byte-identical
//       here: the same index rows, the same denominator, the same refusal on a
//       file with no formal term;
//     · /all-seeing-eye.js is a RUNTIME entry rather than a precached one, so it
//       is dropped by the runtime bucket's rename rather than by SHELL_ASSETS —
//       and it is byte-identical too. Voice publishes no searchable person, so
//       the panel has nothing new to rank;
//     · /netlify.toml did not change at all. The /d/* 200 rewrite that serves
//       index.html for a district address was already there for the district
//       file, and District Voice lives inside that address rather than claiming
//       a route, a top-nav destination or a Voice URL per person.
//   That is measured rather than asserted: the district-voice suite twin-boots
// cox, lee and chew_h68 through Direction Match, Word vs Action and the finance
// lane with district-voice.js loaded and without it, and every read matches byte
// for byte.
//   NO WEIGHT, MAPPING, FLOOR OR LANE MOVED. Direction Match is byte-identical —
// no floor, weight, mapping or lane read changed, and no formal direction was
// inferred for anyone. District Voice writes no formal act, stance, Direction
// Match figure, finance row or baseline; it holds no pid and no party field; and
// it publishes one integer per poll option rather than any percentage, so nothing
// on this bump can change what a record reads.
// v171 - ONE INERT ROW MUST NOT TAKE A FILE'S LETTERHEAD AWAY FROM IT
// ONE precached shell asset changed: /word-action.js. /p/lyman first-painted the
// word-first letterhead — seven sourced positions, the honest line about the
// formal record under them — and then the roster warmed, noteMember landed a
// single curated narrative row the official-actions feeder had mapped to public
// lands, and the file re-rendered as record-first EMPTY: courthouse art, CURRENT
// CANDIDATE, "No formal pattern on file yet", the position chips gone. Nothing
// about the person had changed. Three things in that one file moved, and nothing
// else in the repo did.
//   FIRST, THE GATE'S OWN EMPTY-FILE DOOR. The letterhead was asking
// briefEmptyLegal, which is the empty-file PARAGRAPH's door, and inheriting that
// paragraph's four vetoes. Two of the four are payload COUNTS — the raw
// memberRecords length and the nav chip's mapped total — and they are correct
// about the paragraph, which says "nothing we hold for them is a vote or a
// formal action" and must never say it beside a chip reading VOTES · 68. They
// are the wrong test for this letterhead, which claims one thing only: no roll
// call or signed act on file. So the lane now asks its own door. It keeps the
// two vetoes that see what the acts test cannot — the formal-record rows the
// edge printed into the served document, and the shipped static index — keeps
// the bounded wait, and replaces the two counts with the payload's own
// predicate: is there a ballot on any row, or an act the act layer can weigh.
// That is the record lane's test, asked of the whole payload instead of one
// issue at a time, so a roll call the issue mapping never reached still refuses
// the block rather than passing unseen under a sentence that denies it. A
// recorded absence counts as a ballot: they were at the roll call.
//   SECOND, ONE PERSON'S TWO KEYS. The curated stance cards are filed under
// phil_lyman and the file's address is lyman, so the gate — which resolved cards
// through the roster's own display name and nothing else — could be handed a
// warm person object whose name field had not landed yet and count zero cited
// positions for a file that has seven. It now walks the same hop chain the
// publication floor walks (direct id, alias table, slug of the display name,
// alias of that slug), and it walks it ONLY when the direct read comes back
// empty, so no file that resolves today resolves differently.
//   THIRD, THE FACE. /ballot-breakdown.js's photo reader resolves the same two
// keys now, for the reason the letterhead does: a headshot filed under one key
// must not be replaced by the eagle placeholder because the file was addressed
// by the other. It is NOT a precached shell asset — it never has been — so it
// does not need this bump to reach a warm device, and it is named here anyway
// because the two halves of the identity fix are one change.
//   NO WEIGHT, MAPPING, FLOOR OR LANE MOVED, and no act was invented.
// /consistency.js is byte-identical: no arithmetic, no floor, no band, no
// mechanism entry and no export of the formal pattern index changed, and the
// ballot vocabulary the gate now reads is asserted equal to that engine's own
// table at source rather than allowed to drift from it. Direction Match is
// byte-identical, and the word-first block still prints no percentage at all,
// because a file with no formal term never had two halves to compute one from.
// No second roster row was created for either key, no stance was mapped to a
// formal act, and nothing about /p/pace, /p/larson, /p/chew_h68 or /p/lee moved.
//   AND WHAT THE BUMP CARRIES WITH IT, UNCHANGED. Renaming both buckets
// refetches every shell asset, so a warm device takes fresh copies of files that
// did not move a line in this pass: /word-action.css (the chip's skin — the
// figure it sizes is not printed on this class of file), /door1-workspace.js and
// /door1-workspace.css (the issue desk and its stylesheet), /issue-file.js,
// /issue-file.css and /issue-view.js (the issue file's panel, its skin and the
// view behind it), /pdx-issue-profile.js (the /i/* address module) with the /i/*
// 200 rewrite in /netlify.toml behind it, /pdx-issue-family.js,
// /alignment-tool.js, /stance-tree.js and /issue-colors.js (the family table,
// the issue vocabulary, the stance tree and the one hue per key),
// /all-seeing-eye.js (a runtime entry rather than a precached one, dropped by the
// runtime bucket's rename) and /index.html, which registers all of them and is
// byte-identical here: this pass adds no script tag, no stylesheet and no route.
// v172 - ONE LEDE, ONE ADDRESS, AND A RECORD STRIP THAT SAYS WHICH IT MEANS
// TWO precached shell assets changed: /district-file.js and /district-voice.js.
// Nothing new shipped in this pass — no replies, no likes, no events, no vendor,
// no nav item, and not one seat was added to either allow-list. Four leftovers
// from v170/v171 on the one seat that has a Voice, /d/ut-statehouse-68.
//   FIRST, ONE LEDE. /district-file.js printed the rooms sentence — "Neighbors,
// issue by issue. Reading is open. Posting takes a reviewer grant." — and then
// District Voice printed its own required frame sentence under it, so the top of
// a Voice seat's file was two ledes and the reader had to arbitrate between them.
// NEITHER SENTENCE WAS REWRITTEN. The rooms lede simply stops leading a page it
// does not describe: where Voice is mounted, Voice's frame is the frame, and the
// rooms sentence stays exactly where it belongs on a rooms-only file. Which
// answer applies is asked of PDXVoice rather than kept as a second copy of the
// allow-list, and it FAILS SOFT TO FALSE — so a device that took this file and
// not the Voice module, or any seat Voice has not opened, is a rooms-only file
// that prints the rooms lede byte-identically to before Voice existed. That is
// the whole twin-boot guarantee for this change, and it is the case the
// district-file suite boots.
//   SECOND, THE SHORT SPELLING OF ONE SEAT. /d/ut-hd-68 and /d/ut-statehouse-68
// are one place, and both modules already normalized every spelling before
// anything looked at it. What they could not do is save a COLD visit: the client
// only gets to settle the address if the client loads, and a pasted short link
// with only the /d/* wildcard rewrite in front of it is served index.html at 200
// — leaving a second permanent address for one seat in somebody's history and in
// a search index. So /netlify.toml gained an exact 301 from the alias to the
// canonical seat (and one for the alias form of a room address, keeping its issue
// segment), ordered AHEAD of the wildcard because Netlify takes the first match.
// The client's own normalization is unchanged and still moves the bar for a
// reader who arrived by a route the rule never saw, so the two agree rather than
// one covering for the other. /netlify.toml is NOT a precached shell asset and
// does not need this bump to take effect — it is named here because the two
// halves of one address rule should be read together.
//   THIRD, "THIS WEEK" NOW SAYS WHICH OF THREE THINGS IT MEANS. The strip had
// one sentence for three different facts about the formal record — the read is
// still out, the read landed and the record is empty, the read never landed — and
// printed it the instant the block painted, before anything had been asked. Its
// wording made that read like a fetch still on its way. It is now a three-state
// strip and EVERY branch repaints: checking (said only while a read is genuinely
// in flight), an act (printed as a link to the record's own source), a final
// one-sentence empty that names the issue, and its own sentence for a read that
// could not be made or did not come back. For HD-68 today the honest answer is
// the empty one, and it is final rather than hedged: the seated member has no
// formal act on the poll's issue, and every measure in the index on that key is a
// U.S. House measure a state representative cannot vote on. NO FALLBACK KEY, no
// nearest neighbour and no invented mapping — the strip is keyed to the poll's
// issue and an act that comes back on any other key is dropped rather than
// printed under a heading the poll owns. THE POLL WAS NOT RETARGETED and no
// percentage appears on the strip in any of its four states.
//   FOURTH, THE ONE QUIET LINK ON A PERSON FILE IS NOW A WORKING CONTROL.
// "Neighbors in this seat" was already a real anchor with a real address; what it
// was not was a control, and the reason was stacking rather than markup. The
// person modal and the district file share z-index 50 — the number both need to
// clear the site's fixed nav — so document order decides which covers which, and
// the file is deliberately inserted BEFORE #modal-overlay so that a ROOM opened
// from a FILE lands on top of the file. The same order put the file UNDER the
// person modal the link was tapped in. Rather than reorder the overlays and trade
// this defect for that one, the file now hands the person file off on the way in,
// which is what the reader asked for: the homepage's Spotlight settled the same
// question the same way years earlier. closeModal() is NOT edited and is called
// once, only when the overlay is actually displayed — it rewrites the address on
// its way out through /person-file.js, so calling it for a reader who never
// opened a person file would move a bar that is nobody's to move — and it is
// called BEFORE this file takes the address, so a close and then an open happen
// in the order a reader would describe them. The link itself is untouched: one
// line, no chip, no count, no activity dot, and absent from every file but the
// sitting member's.
//   AND WHAT THE BUMP CARRIES WITH IT, UNCHANGED. Renaming SHELL_CACHE refetches
// every precached asset and renaming RUNTIME_CACHE drops every runtime one, so a
// warm device takes fresh copies of files that did not move a line in this pass.
// The log owes a reader the version each file is holding, so the ones a reader
// might expect to have moved here are named with what did NOT happen to them:
//     · /district-voice.css did not change. The strip's four states reuse the
//       classes that were already there — the empty sentence and the act link —
//       so no rule, hue, size or spacing moved, and there is no new element for
//       one to style;
//     · /index.html did not change. This pass registers no script, no stylesheet
//       and no route, adds no nav item and mounts nothing itself: both mounts are
//       still inside Door 2's own modules;
//     · /person-file.js and /person-file.css did not change. The link they render
//       was already a real anchor pointing at the canonical seat; the defect was
//       never in its markup, and /person-file.css keeps the one quiet class it
//       had — dimmer than the address beside it, no pill and no count;
//     · /district-room.js did not change. Its seat mount lives in Who Represents
//       Me rather than in an overlay, it still asks PDXVoice which label to print,
//       and nothing about the room's own two-segment address moved;
//     · the issue desk and every pane it opens — /door1-workspace.js,
//       /door1-workspace.css, /issue-file.js, /issue-file.css, /issue-view.js,
//       /pdx-issue-profile.js (the /i/* address module), /pdx-issue-family.js,
//       /issue-colors.js, /stance-tree.js and /alignment-tool.js — are
//       byte-identical here. No count, order, band, boundary or measure read on
//       the desk moved, this pass mapped no issue and added no row to any of
//       them, and a provision's vote still counts and still says so;
//     · the Word vs Action chip and its skin, /word-action.js and
//       /word-action.css, are byte-identical here: the same index rows, the same
//       denominator, the same refusal on a file with no formal term. Nothing in
//       this pass reads a formal term, and the strip's empty is a fact about one
//       issue rather than a figure about a career;
//     · /all-seeing-eye.js is a RUNTIME entry rather than a precached one, so it
//       is dropped by the runtime bucket's rename rather than by SHELL_ASSETS —
//       and it is byte-identical too. District Voice publishes no searchable
//       person, so the panel has nothing new to find and nothing new to rank;
//     · /netlify/lib/district-voice-core.mjs and
//       /netlify/functions/district-voice.mts are neither of them precached shell
//       assets and do not need this bump. The core lib is where the strip's three
//       sentences are owned — one owner, so the page and the server cannot drift —
//       and the Function now ships all three with the payload so the client never
//       has to invent the two it was not sent. No table, column, gate, refusal or
//       claim field changed in either.
//   NO WEIGHT, MAPPING, FLOOR OR LANE MOVED, and no act was invented. Nothing in
// this pass writes a formal act, stance, Direction Match figure, finance row or
// baseline; nothing here holds a pid or a party field; the record is read through
// the same public GET a signed-out reader can make, and it is read-only. Direction
// Match, Word vs Action and the finance lane are byte-identical, which is measured
// rather than asserted: the district-voice suite twin-boots cox, lee and chew_h68
// through all three with district-voice.js loaded and without it, and every read
// matches byte for byte.
// v173 - THE LETTERHEAD MUST NOT NEED A DISPLAY NAME TO KNOW WHOSE FILE IT IS
// TWO precached shell assets changed: /word-action.js and /gaps.js. /p/lyman was
// reported flipping again — the SAID brief on first paint, then "Loading the
// latest roster…" resolves and the same address re-renders record-first empty:
// courthouse/eagle art, CURRENT CANDIDATE, "No formal pattern on file yet", the
// position chips gone. Pace, Larson, Chew and Lee did not flip. v171 fixed the
// NAMED frame of this: the cards are filed under phil_lyman, the address is
// lyman, and the gate learned the publication floor's hop chain — direct id,
// alias table, slug of the display name, alias of that slug. What v171 left is
// the frame with NO DISPLAY NAME IN IT, and the warm path produces it three ways.
// The hero repaints with the person object captured at MOUNT, which on a cold
// arrival is a bare { id } assembled before the roster answered; firebase-boot.js
// will not let a blank document field overwrite a curated one, so a roster row
// can legitimately sit in memory with `name` empty; and the merged Firestore
// document reaches PROFILES before CMP_DATA has a row at all. In each of those
// the slug hop had nothing to slug, the cited count fell to zero, and the brief
// was refused for a file whose seven sourced positions never moved.
//   SO THE HOP NO LONGER DEPENDS ON A NAME. Two readers were added to it, both of
// tables this repo already writes. The merged profile's name is read AHEAD of the
// roster's, because the warm path puts the name there first — the headshot
// resolver has read it in exactly that order since v171, for exactly this reason.
// And then the alias tables are read BACKWARDS: they are written pointing AT the
// roster id (PDX_PROFILE_ALIAS maps phil_lyman → lyman), the id in hand IS the
// roster id, so the useful direction is the reverse one, found by scanning for
// entries that point here. That hop needs no display name at all, which is what
// makes the nameless frame safe. STANCE_ALIASES and PDX_PID_ALIASES are read the
// same way, because a curated card block can be filed under any key one of those
// three tables has already declared to be this person.
//   IT STILL CANNOT INVENT ANYBODY. Every candidate key must carry a non-empty
// stance list of its own before it is returned; the direct read is taken first and
// kept; an id with no list, no alias and no matching name resolves to itself and
// reads nothing. That is measured rather than asserted: the lyman suite sweeps all
// 673 roster ids whose cards are filed under their own id and every one of them
// still resolves to itself with no person object in hand, and it sweeps all 70
// bridged keys in the three shipped alias tables and requires each hop to land on
// a key this repo both holds cards under and declares to be the same person.
//   /gaps.js IS THE SECOND FILE, AND FOR THE SAME SENTENCE. The evidence locker's
// absent-term band prints the letterhead's own cited total — "No formal term to
// test yet — 7 documented positions, 0 acts on file." — and it was asking for that
// total without passing the person object it already holds. On the nameless frame
// the band and the brief would have printed two different counts for one file, so
// the object now travels with the pid. One predicate, one answer; no new source of
// fact and no new sentence.
//   NOTHING ELSE MOVED, AND NOTHING WAS LOOSENED. The four refusals in the gate
// are untouched: saidNoTerm still refuses the moment the pattern index weighs an
// act, this lane's own door still refuses on a ballot or a weighable act anywhere
// in the payload, on the rows the edge printed into the served document, and on
// the shipped static index — so an empty payload stays SAID, an unread or deferred
// or backfill row stays SAID, and a roll call or signed act still takes the file
// back to its record. chew_h68 keeps its record-first letterhead through a
// noteMember on the strength of the shipped index, lee's roll calls still refuse
// the word lane, and Pace, Larson and Bishop still lead with their words. The
// photo hop shipped in v171 is byte-identical and its 715-headshot regression
// sweep still moves nothing, so the eagle is still never painted over a loaded
// face. No second roster row is created for either spelling, no act is invented,
// and no percentage reaches a letterhead with one half of Word vs Action.
//   AND WHAT THE BUMP CARRIES WITH IT, UNCHANGED. Renaming SHELL_CACHE refetches
// every precached asset and renaming RUNTIME_CACHE drops every runtime one, so a
// warm device takes fresh copies of files that did not move a line in this pass:
//     · /word-action.css did not change. No element, class, hue or spacing on the
//       brief moved — the fix is which cards the gate can SEE, not what the block
//       looks like once it prints;
//     · /consistency.js is byte-identical. No arithmetic, no floor, no band, no
//       mapping, no mechanism entry and no export of the formal pattern index
//       moved, and the ballot vocabulary the gate reads is still asserted equal to
//       that engine's own private table at source;
//     · /stance-helpers.js and /publication-floor.js are byte-identical. The floor
//       hops the same four hops it always did and the sitemap's decision about
//       either spelling is unchanged; this pass ADDS a hop at the letterhead
//       rather than editing the floor;
//     · /profile-evidence.js and /cmp-data.js did not change. PDX_PROFILE_ALIAS
//       already said phil_lyman is lyman and the roster still holds exactly one
//       row for them, which is why the correct amount of new data here is none;
//     · /ballot-breakdown.js did not change. Its photo hop is v171's and is not a
//       precached shell asset in any case;
//     · /index.html did not change. This pass registers no script, no stylesheet
//       and no route, adds no nav item and mounts nothing itself: both readers are
//       new lines inside a module the page already loads, and /netlify.toml is
//       untouched too — neither spelling of this file's address moved, and the one
//       that redirects is still the one that redirected before;
//     · the issue desk and every pane it opens — /door1-workspace.js,
//       /door1-workspace.css, /issue-file.js, /issue-file.css, /issue-view.js,
//       /pdx-issue-profile.js (the /i/* address module), /pdx-issue-family.js,
//       /issue-colors.js, /stance-tree.js and /alignment-tool.js — are
//       byte-identical here. No count, order, band, boundary or measure read on
//       the desk moved, this pass mapped no issue and added no row to any of them,
//       and the desk never asked the SAID gate anything in the first place;
//     · /district-voice.js, /district-file.js, /district-room.js and every Voice
//       surface are byte-identical: no poll, option, tally, claim field or seat
//       allow-list was touched, and Voice adds no person and no formal act;
//     · /all-seeing-eye.js is a RUNTIME entry rather than a precached one, so it
//       is dropped by the runtime bucket's rename rather than by SHELL_ASSETS —
//       and it is byte-identical too: this pass publishes no searchable person and
//       changes nothing about how one is ranked.
//   NO WEIGHT, MAPPING, FLOOR OR LANE MOVED, no nav item, route, score or Voice
// row changed, and Direction Match is byte-identical — it still publishes no
// figure at all on a file with no formal term, because a file with one half of the
// test never had two halves to compute one from.
// v174 - AN EMPTY ANSWER IS STILL AN ANSWER, AND A LANDED RECORD IS NEVER A
// LOADING FAILURE
// TWO precached shell assets changed: /word-action.js and /voting-record.js. A
// HARD REFRESH ON /p/lyman settled empty — eagle placeholder, "No formal pattern
// on file yet", the seven sourced position chips gone — while the SAME SESSION,
// homepage first and then Lyman opened in-app, painted the word-first letterhead
// with its chips. Nothing about the person differed between those two readings.
// v171 and v173 fixed WHICH CARDS THE GATE CAN SEE, and that work is intact and
// byte-identical in its reasoning: the hop from the address lyman to the cards
// filed under phil_lyman still needs no display name and still cannot invent
// anybody. This pass is about something else entirely — not what the gate answers
// when asked, but WHETHER ANYTHING EVER ASKED IT AGAIN. The cold page is not one
// render. It is a mount and then a sequence of repaints driven by events, and two
// links in that sequence were broken for exactly one class of member: the one
// whose roll-call record is genuinely empty.
//   THE ARRIVAL WAS FILED IN SILENCE. memberRecords() answers null until
// noteMember has run and an array — POSSIBLY EMPTY — forever after, and that flip
// is the whole difference between "the answer is not here" and "the answer is
// none". The letterhead's saidLanded asks for precisely it, because a lane nobody
// has heard from is not an empty lane and a file must not be called wordless
// while its record is still in flight. But noteMember's arrival event was guarded
// on `items.length`, so the single member class whose answer IS empty announced
// that flip to nobody. On a cold /p/ arrival the hero mounts on an honest wait
// ("Still loading the roll-call record"), the answer lands 120ms later with
// totalRecords 0, and no surface in the tab was told. The wait stayed on screen
// over a payload already in memory. NOW A FIRST ARRIVAL ANNOUNCES ITSELF WHATEVER
// ITS LENGTH, and a later empty call over rows already held still does not — the
// event remains a transition rather than a per-call broadcast, and no caller that
// was already hearing it hears it a second time.
//   THEN THE 6s DEADLINE CALLED IT A LOADING FAILURE. armBriefDeadline exists so
// that a request which never comes back cannot leave "still loading" on a page
// forever, and that honesty is not negotiable. But it fired here over a record
// that had been filed five and a half seconds earlier, set the give-up flag, and
// the give-up is a hard veto on the word-first lane. From that moment the brief
// was unreachable for the life of the document and the record-first lane printed
// its empty-file paragraph over seven sourced positions — the settled frame in
// the report. A GIVE-UP IS A STATEMENT ABOUT A REQUEST, NOT ABOUT A PERSON: it
// now yields to the payload's own answer, because once the rows are filed — rows
// or none — there is nothing left to have given up on. The deadline still
// dispatches its repaint either way, since whatever is on screen is a wait that
// is over and the frame is owed regardless of which lane wins it.
//   A REQUEST THAT GENUINELY NEVER ANSWERS STILL SAYS SO. That is the reason the
// deadline exists and the one thing this pass could have quietly destroyed. It is
// measured rather than asserted: the new suite boots the identical cold document
// with the member answer WITHHELD, lets the real 6s timer come due, and requires
// the settled frame to read "The roll-call record did not load" and not an empty
// file. A network failure and an empty record are two different sentences and
// both are still sayable.
//   THE HOMEPAGE-FIRST PATH NEVER MET EITHER BUG, which is the whole asymmetry in
// the report: something else in the tab had already noted lyman, so the lane's
// answer was in hand at the FIRST paint, no wait was ever armed, and no deadline
// had anything to fire over. Both boots are now held side by side in one file —
// warm-then-open, and a fresh document on /p/lyman with no roster row, no
// Firestore document and no display name anywhere, mounted from a bare { id } —
// and every frame from the answer onward must be the word-first letterhead, with
// the empty-file paragraph appearing in no frame the reader ever held.
//   NOTHING WAS LOOSENED AND NOTHING WAS INVENTED. The four refusals in the gate
// are untouched: saidNoTerm still refuses the moment the pattern index weighs an
// act, and the lane's own door still refuses on a ballot or weighable act anywhere
// in the payload, on the rows the edge printed into the served document, and on
// the shipped static index. chew_h68 and lee keep their record-first letterhead
// through the identical cold boot. No act was added to any index, the roster still
// holds exactly ONE row for this person — phil_lyman is a card key and is not
// minted as a second roster id — and no rows are filed under the second spelling.
// The photo resolver is byte-identical and the key list a cold /p/ arrival asks is
// asserted equal to the list an in-app open asks, so a headshot under either
// spelling resolves in both states and the eagle is still only ever the honest
// answer for a person the bundle carries no face for.
//   AND WHAT THE BUMP CARRIES WITH IT, UNCHANGED. Renaming SHELL_CACHE refetches
// every precached asset and renaming RUNTIME_CACHE drops every runtime one, so a
// warm device takes fresh copies of files that did not move a line in this pass:
//     · /ballot-breakdown.js did not change. Its photo hop is v171's, and this
//       pass reads that hop in a harness rather than editing it;
//     · /word-action.css did not change. No element, class, hue or spacing on the
//       brief moved — the fix is WHEN the block is recomputed, not what it looks
//       like once it prints, and it adds no sentence to the letterhead;
//     · /consistency.js is byte-identical, including the deliberate choice not to
//       note a zero-row member from the matrix warm: that caller holds no answer
//       for such a member and must not claim one. No arithmetic, floor, band,
//       mapping or mechanism entry moved;
//     · /profile-evidence.js and /cmp-data.js did not change. PDX_PROFILE_ALIAS
//       already said phil_lyman is lyman, so the correct amount of new data in
//       this pass is none;
//     · /index.html did not change. No script, stylesheet or route is registered,
//       nothing new is mounted, and /netlify.toml is untouched — the head's
//       prefetch box this pass depends on is the one that already shipped;
//     · /stance-helpers.js, /publication-floor.js, /formal-index.js and
//       /gaps.js are byte-identical. The floor hops the same hops, the static
//       index judges exactly the people it judged before — it holds no reviewed
//       empty note for this person and none was added — and the evidence locker's
//       absent-term band still prints the letterhead's own cited total;
//     · the issue desk and every pane it opens — /door1-workspace.js,
//       /door1-workspace.css, /issue-file.js, /issue-file.css, /issue-view.js,
//       /pdx-issue-profile.js, /pdx-issue-family.js, /issue-colors.js,
//       /stance-tree.js and /alignment-tool.js — are byte-identical. This pass
//       mapped no issue, added no row and changed no count, and the desk never
//       asked the SAID gate anything in the first place;
//     · /district-voice.js, /district-file.js and /district-room.js are
//       byte-identical: no poll, option, tally, claim field or seat allow-list was
//       touched, and Voice adds no person and no formal act;
//     · /all-seeing-eye.js is a RUNTIME entry, dropped by the runtime bucket's
//       rename rather than by SHELL_ASSETS, and it is byte-identical too: this
//       pass publishes no searchable person and changes nothing about ranking.
//   NO WEIGHT, MAPPING, FLOOR OR LANE MOVED, no nav item, route, score or Voice
// row changed, and Direction Match is byte-identical — it still publishes no
// figure on a file with no formal term, because a file with one half of the test
// never had two halves to compute one from.
// ─────────────────────────────────────────────────────────────────────────────
// v175 - "THIS SEAT'S BALLOT": WHAT A NEIGHBOUR ON /d/ut-statehouse-68 CAN POINT
// AT. Who talks does not change. District Voice is still the only Voice file, it
// is still keyed on the SEAT and never on a pid, reading is still open to
// everybody and writing is still the same verified-neighbour grant checked in the
// same place — netlify/lib/district-voice-core.mjs, which did not change a line.
// What the page gained is one short strip between Voice's question and the issue
// rooms, naming the officials who actually touch this district as LINKS TO PERSON
// FILES THAT ALREADY EXIST: the member sitting in the seat, the U.S. House names
// the roster files for this geography, both U.S. Senators and the Governor.
//   FIVE PRECACHED SHELL ASSETS CHANGED AND TWO OF THEM ARE NEW.
//     · /district-ballot.js and /district-ballot.css are the new pair. The module
//       holds one district in one table, renders '' for every other one, sends NO
//       request — there is no fetch, no API address, no POST, no form and no
//       control that writes anything in the file — and mints no person, office or
//       district: a pid the roster has no row for is dropped rather than printed.
//     · /district-file.js emits a third scroller container between its two and
//       mounts the strip into it once per open. Both checks fail soft, so a device
//       that takes this file and not the new pair paints exactly yesterday's file.
//     · /district-file.css turns its one separator into three, every one of them
//       keyed on :not(:empty), so an empty container spends no rule, no border and
//       no gap and a rooms-only file stays what it was.
//     · /index.html registers the new pair and nothing else: one deferred script
//       after /district-file.js, and the stylesheet on the same non-blocking
//       media="print" + onload swap the three district sheets already use. No nav
//       item, no route, no second district and no other tag moved — the served
//       document is precached as '/' rather than as '/index.html', which is why
//       the bump is what refreshes it.
//   NO SCORE, NO PERCENTAGE, NO PARTY AND NO RANKING WAS ADDED. There is no
// percentage in the strip: none is computed, none is rendered, and any line that
// arrives from an engine upstream with a '%' in it is DROPPED rather than trimmed.
// No party letter, colour, caucus or sort — there is no party field in the sort,
// which is alphabetical on the displayed name and on nothing else. No new score,
// grade, composite, tier hue, bar, fill or ring, and nothing in the sheet scales
// with anything about the person in the row. No "district vs the member" tile and
// no "neighbours agree with X" tile: the strip compares nobody to anybody, and a
// district's answers are still not evidence about a member.
//   THE ONE-LINER IS THE PERSON FILE'S OWN OR THERE IS NONE. Record first —
// PDXConsistency.recordStandout.pick, in the engine's own words through
// window._PDX_RD_SAYS_LEAD, at the pattern engine's own floor — then the SAID
// cards labelled `Said:` exactly as every other surface labels them, then
// nothing. A thin file prints one line or no line instead of a placeholder, and no
// act is invented for anybody: lyman has stance cards and no formal acts on file,
// and that is what his row shows.
//   AND WHAT THE BUMP CARRIES WITH IT, UNCHANGED. Renaming SHELL_CACHE refetches
// every precached asset and renaming RUNTIME_CACHE drops every runtime one, so a
// warm device takes fresh copies of files that did not move a line in this pass:
//     · /district-voice.js and /district-voice.css are byte-identical. No poll,
//       option, tally, claim field, composer state or seat allow-list was touched,
//       the strip lives OUTSIDE the .pdxv section, and Voice still carries no
//       politician id in any request it sends or row it writes. The person file's
//       one quiet neighbour link is unchanged and still answers '' for everybody
//       who does not sit in a Voice seat — lee and cox included;
//     · /district-room.js and /district-room.css did not change. A room row still
//       opens the room and never a person, and no take was rekeyed: a take is
//       still keyed to an ISSUE and is never required to name the seat's member;
//     · /consistency.js, /stance-helpers.js, /say-vs-do.js, /word-action.js and
//       /word-action.css are byte-identical. The new strip READS the pattern
//       engine and the stance resolver and writes to neither; no tier, floor,
//       mapping, weight, denominator or lead phrase moved, no element or hue on
//       the brief changed, and Direction Match is untouched;
//     · /cmp-data.js, /profiles-full.js and /ballot-breakdown.js did not change.
//       The correct amount of new roster data in a pass whose whole point is
//       pointing at files that already exist is none — the strip resolves the
//       seat's own member through pdxSeatedMemberFor and keeps no second copy of
//       the incumbent table;
//     · /finance-lane.js and every finance surface are byte-identical. No lane,
//       coverage read or Mandate figure was touched;
//     · the issue desk and every pane it opens — /door1-workspace.js,
//       /door1-workspace.css, /issue-file.js, /issue-file.css, /issue-view.js,
//       /pdx-issue-profile.js, /pdx-issue-family.js, /issue-colors.js,
//       /stance-tree.js and /alignment-tool.js — are byte-identical. This pass
//       mapped no issue, added no row, moved no count and changed no hue: the
//       strip sits on a DISTRICT file, the issue rooms under it still open rooms
//       rather than people, and the desk was never asked about a district;
//     · /netlify.toml is untouched: no route, rewrite or redirect was added, and
//       /d/ut-hd-68 still 301s to /d/ut-statehouse-68 exactly as it did;
//     · /all-seeing-eye.js is byte-identical, and it is a RUNTIME entry dropped by
//       that bucket's rename rather than by SHELL_ASSETS. This pass publishes no
//       searchable person, no new query key and nothing about ranking: the strip
//       names six people the roster already carried and mints none;
//     · no nav item was added, no second district was opened, and slice 2 —
//       replies, likes, digest events, the identity vendor — is still unshipped.
// v176 - THE FORMAL BRIEF'S OWN CLOCK. pdx-perf.js has documented two stages
// since the first perf pass — 'brief-loading' ("formal brief painted a loading
// state") and 'brief' ("formal brief swapped off loading") — and NOTHING EVER
// TOOK THEM. Both printed an em dash on every waterfall, the headline "time to
// brief off-loading" printed one with them, and pdx-perf.js reads a missing
// 'brief' beside a present 'vr-data' as a FINDING, so the instrument was not
// merely silent about the last stage of a person file, it was permanently wrong
// about it. word-action.js now takes both marks at the two paints that mean
// them: 'brief' at the census with real counts (the roll-call lane's, the
// executive lane's, or a SETTLED absence — reviewed empty file, mapped gap,
// failed load), 'brief-loading' at a wait sentence, on /p/<pid> only and first
// write wins, so a cold open that waited and then painted carries the pair and
// the gap between them is the wait the reader actually sat through.
//   ONE PRECACHED SHELL ASSET CHANGED, WHICH IS THE WHOLE REASON FOR THE BUMP.
//     · /word-action.js gained ONE contiguous region at heroInner — a perfBrief
//       helper and the two marked returns of the lane order that was already
//       there. Taken off the FRAME, not off the branch: heroInner is the
//       letterhead's single choke point, so the shape lane, the brief lane and the
//       exec lane are all marked by the string that is actually painted, and the
//       ring fallback takes neither mark because it is not a brief. The region is
//       declared as a seam in scripts/v103-chrome-seams.mjs (WA_SEAMS, "the
//       brief's two stages, on the clock") and argued there, so every wave's
//       byte-freeze on this letterhead still holds everywhere else in the file.
//       Nothing else in it moved: no count, no copy, no gate, no branch and no
//       threshold. PDXPerf.mark is idempotent and its absence is a no-op, so a
//       device that takes this file against any older shell renders exactly what
//       it rendered before and simply lays two more marks; a device that keeps
//       the old file lays none. Neither half is broken by the other — but a
//       precached shell asset changed, so the rule at the top applies.
//     · /pdx-perf.js is BYTE-IDENTICAL. The stage list, the headline list, the
//       waterfall and the one-line cold report already named both stages; the
//       marks were the missing half, not the map.
//   EVERYTHING ELSE IN THE SHELL IS BYTE-IDENTICAL, and the list is spelled out
//   because a perf pass is exactly the kind of pass that quietly moves a figure:
//     · /index.html is unchanged: the head clock, the cold-open prefetch, its two
//       alias mirrors (PDX_PROFILE_ALIAS and PDX_PID_ALIASES), the '?pageSize=100'
//       query, the sessionStorage key and the 12s deadline are all where they
//       were. The prefetch still fires from the head at the CANONICAL pid, so
//       /p/scott_chew still asks for chew_h68 and the retired identity stays
//       retired;
//     · /consistency.js, /formal-index.js, /voting-record.js, /person-file.js and
//       /profiles-full.js are unchanged. No page size moved, no all-pages wait was
//       added or removed (there never was one — the brief has always painted the
//       first page's inventory the moment noteMember accepts it), issues[].rationale
//       is still shipped, and noteMember's generation gate and the offline pack's
//       claim logic are untouched;
//     · /word-action.css is unchanged: the two marks emit no markup, so there is
//       no class, no rule and no layout for a half-pickup to disagree about. This
//       is the one bump in recent memory that is a SCRIPT ALONE, and it is safe as
//       one precisely because nothing it added is visible;
//     · Direction Match and every formal tier are untouched — /say-vs-do.js,
//       /stance-helpers.js, /publication-floor.js and /exec-record.js did not
//       change a line, no floor moved, no score, percentage or party read moved,
//       and the census figures a person file prints are identical warm and cold
//       (pinned by scripts/test-person-file-ttt.mjs);
//     · the issue desk and every pane it opens — /door1-workspace.js,
//       /door1-workspace.css, /issue-file.js, /issue-file.css, /issue-view.js,
//       /pdx-issue-profile.js, /pdx-issue-family.js, /issue-colors.js,
//       /stance-tree.js and /alignment-tool.js — are byte-identical. This pass
//       mapped no issue, added no row, moved no count and changed no hue: it marks
//       two paints on a PERSON file, and the desk was never asked about a clock;
//     · the district surfaces — /district-file.js, /district-file.css,
//       /district-room.js, /district-room.css, /district-voice.js,
//       /district-voice.css, /district-ballot.js and /district-ballot.css — are
//       byte-identical, and Voice was not touched in any sense: same core in
//       netlify/lib/district-voice-core.mjs, same seat key, same verified-neighbour
//       grant checked in the same place;
//     · /all-seeing-eye.js, /ballot-breakdown.js, /finance-lane.js, /cmp-data.js
//       and /person-link.js are byte-identical. This pass publishes no searchable
//       person, mints no roster record, moves no finance figure and adds no query
//       key; /all-seeing-eye.js is a RUNTIME entry dropped by that bucket's rename
//       rather than by SHELL_ASSETS, and it answers exactly as it did;
//     · /netlify.toml is untouched: no route, rewrite, redirect or header moved.
//       The server half is untouched too — netlify/functions/voting-record.mts is
//       byte-identical, so /api/voting-record/member/:id answers the same payload
//       from the same PAGE_SIZE_DEFAULT (50) and PAGE_SIZE_MAX (100) declared
//       there, and issues[].rationale is still selected and still returned. No
//       published figure shifts;
//     · no pack key, pack-generation token or issue mapping was touched, and no
//       nav item was added.
//
// v178 - THE PHONE GOT ITS SCROLL BACK, SUPPORT GOT A BUTTON, AND THE OFFLINE
//     BANNER STOPPED LYING. Reported from a 390x844 screen: the Support card and
//     the eight-issue "Your positions" panel were jumpy, lagged, and stopped
//     scrolling partway; Support was a QR code and nothing tappable; the homepage
//     still read as several ballot products; and a 'You're offline' banner sat at
//     the bottom of the page while the device was on working cell data. Four
//     causes, none of them the same bug, all of them on this shell.
//
//     · THE LARGE VIEWPORT IS NOT THE SCREEN, again. your-file.css sized the
//       eight-issue panel with `max-height: calc(100vh - 48px)` INSIDE a
//       `position:fixed; inset:0` box. A fixed box lays out against the LARGE
//       viewport; `100vh` is that same large viewport; so while the browser
//       toolbar was showing, the panel was taller than the glass and its last
//       rows lived behind the toolbar — "stops scrolling". The box is now
//       `height: 100dvh` with a `100vh` line above it for engines without
//       dynamic units, the panel is `max-height: 100%` of that box, and
//       .pdxyf-body is the single scroller with `overscroll-behavior-y: contain`
//       and `touch-action: pan-y`, so a flick that runs out of range ends rather
//       than handing the gesture to the document and the toolbar. Safe area is
//       paid ONCE, as `max(gap, env(inset))` — never `calc(gap + env(inset))`,
//       which is the doctrine scripts/test-mobile-bottom-chrome.mjs pins.
//     · A PICK NO LONGER REMOUNTS THE LIST. your-file.js answered every tap by
//       rewriting all eight rows through innerHTML. Three consequences, all
//       reported: replacing a scroller's children empties it for one layout and
//       the engine clamps scrollTop to 0 (the scroll jumped); the node under the
//       finger was destroyed mid-gesture, so the next scroll went nowhere (the
//       tap "stole" it); and one tap did thirty-two controls of work. The new
//       patchRow() touches the row that changed — its four aria-pressed states
//       and its class — and updates "2 answers of 8" on its own node, which is
//       why the count node now carries an id. render() also restores scrollTop
//       in the same task for the wholesale paths that remain.
//     · THE SCROLL LOCK DID NOT KNOW ABOUT YOUR FILE. pdx-stability.js refuses
//       to release the reference-counted lock while any overlay it KNOWS about
//       is open, and #pdx-your-file was not on that list — so any other module's
//       `overflow = ''` unlocked the document while the panel was up, and the
//       page drifted behind the eight rows the reader was answering. It now
//       reads the same `hidden` attribute your-file.js already maintains. No
//       getComputedStyle: the check is polled and has to stay cheap.
//     · A QR CODE IS NOT A TAP TARGET. #support-politidex offered a QR and a
//       handle, which is a donate path that works on every device except the one
//       the page is being read on. It now leads with a real <a href> to
//       https://venmo.com/u/PolitiDex — the universal link, which the installed
//       app claims and which otherwise lands on the web profile, so one href
//       covers both outcomes with no interception script — labelled "Donate with
//       Venmo". The venmo:// app-scheme deep link is offered second, because a
//       bare custom scheme fails silently without the app and a control that
//       sometimes does nothing must not be offered first, and the handle stays
//       visible and selectable for the reader who will type it. The QR stays; it
//       is the right affordance for a laptop screen somebody points a phone at,
//       and its payload was re-pointed from venmo.com/PolitiDex to the same
//       venmo.com/u/PolitiDex the buttons use, so the scan, the tap and the
//       typed handle cannot land in three different places. NO new payment
//       processor, and no total, goal, count or progress bar: a donation is not
//       a score and this card publishes no number.
//     · THE LAG WAS AN ANIMATION NOBODY WAS LOOKING AT. .venmo-qr-frame ran
//       `venmoGlow 6s infinite` over a 300%x300% five-stop gradient on a
//       shadowed rounded box, forever, on or off screen, behind two 256px
//       circles under `blur(64px)`. mobile-polish.css §7g stands the sweep down
//       at phone widths (the gradient stays, pinned), flattens the two blur
//       circles to the same tint with no filter, and gives the card's inner
//       wrapper the same scroll contract the panel above got — `overflow-y:auto`
//       bounded by `calc(100dvh - var(--pdx-chrome) - 40px)`, contained
//       overscroll, `touch-action: pan-y` — so the CARD scrolls under the finger
//       and the document behind it is not asked to move at the same time. A
//       `prefers-reduced-motion` rule stills the sweep at every width, since §6
//       had never covered it: its animation is a background-position sweep, not
//       one of the named decorative keyframes that block hushes.
//     · THE BANNER WAS A FALSE OFFLINE, AND THE BUG WAS EDGE-TRIGGERED STATE.
//       index.html's PWA block drove the banner entirely from the
//       `online`/`offline` event pair, consulting navigator.onLine exactly once
//       at boot, and showBanner() itself never checked anything. On a phone the
//       edges get dropped: a carrier handover fires `offline`, the matching
//       `online` arrives while the tab is frozen in the background, a frozen
//       page runs no listeners, and the event is not replayed on resume — so the
//       page wakes holding a state that stopped being true minutes ago, and
//       nothing in the block would ever take the banner down again. A
//       back/forward-cache restore brought the banner back with the DOM. Two
//       fixes, both of the "cannot be wrong" kind rather than the "detects
//       better" kind: showBanner() now refuses outright while
//       navigator.onLine === true (re-checked inside its own rAF, because the
//       radio can return between the call and the paint), and the state is
//       RE-READ on visibilitychange, pageshow and focus — the three moments a
//       page may have missed an edge while it was not running. Refusals are
//       counted and readable as window.PDXNet.falseOfflineRefusals(). NO
//       connectivity probe was added: a background fetch to second-guess a flag
//       that is already correct in this case spends the reader's cell data, and
//       keeps spending it on exactly the slow connection where a timeout looks
//       like an outage. The service worker was NOT serving a stale shell here —
//       the shell was current and the detector was wrong — but this pass touches
//       SHELL files, so the version moves regardless, which is what that rule is
//       for.
//     · THE MID-PAGE GHOSTS WERE RELABELLED, NOT DELETED. #evidence-for-my-vote
//       and #my-saved sit under the fold inside the same Door 2 section as
//       #ballot-workspace, each under its own full-width heading, neither saying
//       it was showing the same ballot as the tool three screens above.
//       door2-spine.js now carries both in its VIEWS list, so paint() gives each
//       the strip the other three already had: "View of your ballot workspace",
//       the job it does that the workspace does not, and one "↑ Work the ballot"
//       jump. No workspace was deleted, no section moved or was re-parented, and
//       NO sixth destination was added — the strip's control points at the
//       workspace that already exists. door2-spine.js computes nothing: its
//       count still comes from PDXBallotWorkspace._decided()/_seats() or is not
//       printed at all.
//
//     FOUR SHELL ASSETS CHANGED, which is what this bump is for: / (index.html
//     — the donate card and the PWA block), /app.css (the donate button's own
//     rules, added beside the QR frame they sit above), /mobile-polish.css (§7g
//     and the reduced-motion rule) and /pdx-stability.js (the Your File entry in
//     anyOverlayOpen). your-file.js, your-file.css and door2-spine.js also
//     changed and are deliberately NOT shell assets — the note above SHELL_ASSETS
//     explains why the Your File pair is kept out — so they arrive from the
//     network and cannot be served stale beside a new shell.
//
//     WHAT TRAVELS TOGETHER, AND DID NOT MOVE. Named so a later reader can see
//     the coupled sets were considered rather than forgotten:
//     · your-file.js + your-file.css moved AS A PAIR. The new patchRow() reads
//       [data-pdxyf-row] and [data-pdxyf-set], which the same file writes, and
//       the panel's dvh box and its .pdxyf-body scroller are one contract across
//       the two files. Neither is precached, so a device cannot hold one half;
//     · mobile-polish.css + index.html — §7g spends var(--pdx-chrome), which the
//       inline measurer in index.html publishes. Both moved in this pass and the
//       rule carries a 56px fallback, so a warm device with one and not the
//       other still bounds the card;
//     · app.css + index.html — .pdx-donate-btn, .pdx-donate-alt and
//       .pdx-donate-scroll are defined in one and used in the other, and both
//       moved here. An unstyled fallback is still a working link, which is why
//       the tap target is an <a href> and not a scripted button;
//     · support-lane.js and support-lane.css are BYTE-IDENTICAL and were the
//       first thing checked. That lane is the MOMENTUM/backing-count lane and has
//       nothing to do with donations; its pdxsup- prefix isolation is asserted by
//       scripts/test-support-lane.mjs, and putting a donate rule in that sheet
//       would have broken it. Different meaning of the word "support", different
//       file;
//     · ballot-workspace.js and ballot-workspace.css are byte-identical.
//       door2-spine.js gained two VIEWS entries; the workspace itself was not
//       asked for anything new and still owns the only count;
//     · door1-workspace.js + door1-workspace.css, issue-file.js +
//       issue-file.css + issue-view.js, word-action.js + word-action.css,
//       pdx-issue-family.js + issue-colors.js — all byte-identical. This pass
//       mapped no issue, moved no hue and added no row.
//
//     THREE FROZEN-SET GUARDS WERE TRADED, NOT DELETED, and they are named here
//     because the next reader of this entry is the one who will want to know that
//     door2-spine.js used to be pinned. test-door2-authority.mjs's view-count
//     tripwire moved 3 → 5 with the reason recorded inline; its per-view
//     assertions are what hold the contract and both new views satisfy them.
//     test-eye-find-the-record.mjs listed door2-spine.js as byte-identical with
//     HEAD, and the pin came off on the terms that file already documents for
//     cmp-data.js: the claim it was a proxy for — the spine may not become a
//     second opinion about the ballot — is now asserted directly, over
//     progress(), strip(), toWorkspace() and the declared authority, plus the
//     whole file minus comments against HEAD's plus exactly the two new entries.
//     test-vr-federal-wave-f8.mjs and -f9.mjs each gained one more "later-wave
//     terms" block declaring this pass's files, like every pass since them.
//
//     And nothing on the do-not list moved: district-voice-core.mjs, the HD-68
//     rooms, the pack keys and the DM floors are byte-identical; no district,
//     Voice reply, score, party metric or issue mapping was added anywhere; the
//     spotlights and the stance library were not ranked or compacted and neither
//     was judicial (all three are the next pass); Direction Match is not read,
//     computed or printed by any surface in this pass; and none of the 75
//     parser-blocking tags were converted.
//
// v177 - THE SEAT FILE BECAME A PLACE. /d/ut-statehouse-68 was a stack of
//     equal-weight labelled paragraphs: the live question, the empty takes, the
//     record strip, the ballot strip and eight issue rooms were all set at the
//     same size, under the same accent-blue uppercase kicker, so nothing on the
//     page was the page. Everything on it was true and none of it was legible as
//     a hierarchy. This is a VISUAL pass over the six files that mount that seat
//     and nothing else — no new copy doctrine, no new request, no new field.
//
//     What a reader sees now:
//     · THE LETTERHEAD names the ground, not just the box. The district's own
//       label is set in the app's display face, and under it sits the
//       parenthetical the roster already carries on the seated member's own row
//       ("Vernal, Uintah / Duchesne County"). No geography was invented and no
//       county table was added: a seat whose roster row has no parenthetical
//       prints no line. The seated member became a 40px identity row — portrait
//       from window._getPhotoUrl, name, office — which still carries no party
//       letter, no score and no percentage;
//     · THE QUESTION IS THE LOUDEST THING ON THE PAGE, in the display face at
//       display size, and the three choices are cards rather than three form
//       pills indistinguishable from the composer's own controls. Every card is
//       the same card: one grid track, one min-height, one padding. A count
//       prints as a fixed integer chip and ONLY when it is above zero — a nought
//       beside a choice is the absence of a fact, not a fact, and three of them
//       made an unanswered question look like a flat result;
//     · ZERO IS ONE SENTENCE NOW, NOT THREE. A fresh seat printed three zeroes,
//       then "No answers yet.", then "No verified neighbors in this seat yet." —
//       three ways of saying one nothing, stacked, which reads as broken rather
//       than as unreached. "No answers yet." survives; the headcount sentence
//       returns the moment there is a headcount. The empty rule is applied once,
//       not softened: still no placeholder row, skeleton or sample feed;
//     · A NEIGHBOUR'S TAKE CARRIES ITS ISSUE'S COLOUR on a 3px left rail, from
//       PDXIssueColors through inline --pdx-ic* properties, so no sheet holds a
//       per-issue rule and none can disagree about what colour an issue is. An
//       unmapped key keeps the neutral rail. Zero takes is a dashed well holding
//       one sentence — and, for a reader who cannot post, the server's own
//       sentence about why, folded into the same outline rather than stacked
//       under it as a second empty state;
//     · THE RECORD STRIP SAYS WHICH IT MEANS BY ITS SHAPE. A landed act is a
//       block with the bill NUMBER, its title, a formatted date and the door to
//       the public record it already linked to. No act is one quiet demoted line
//       under the question — an aside, not a peer section with its own heading.
//       The issue-key guard that was written but unreachable is now live, so the
//       strip can only ever print an act on the question's own issue;
//     · THE BALLOT STRIP'S FOUR OFFICES became cards with portraits: face, name,
//       the roster's own office string, one already-published line. Same four
//       offices, same six people, same zero requests, and the portrait is
//       FAIL-SOFT in both directions — no resolver and no photo for that person
//       both come out as a card with no image element, never a silhouette or a
//       set of initials;
//     · THE ISSUE ROOMS group by issue family, in the order the rows already
//       arrived in — rows() is untouched and nothing sorts, weights or promotes
//       anything. Rooms with answers stay open at full size; rooms whose whole
//       content is "No answers yet." fold behind one <details> control, "More
//       issues this seat touches", which works with no JavaScript. NOT A
//       RANKING: the split is the same yes/no the row's own line already prints.
//
//     What did not change: district-voice-core.mjs is byte-identical, the write
//     path's request set and grants are untouched, no politician id entered the
//     Voice write path, the Voice container still paints no pid, /d/ut-hd-68
//     still 301s to the canonical key, no district was added, no nav item was
//     added, and no module gained a fetch, an /api/ address or a percent sign.
//     Six SHELL assets changed — district-voice.js, district-voice.css,
//     district-file.js, district-file.css, district-ballot.js and
//     district-ballot.css — which is what this bump is for.
//
//     WHAT TRAVELS TOGETHER, AND DID NOT MOVE IN THIS PASS. The shell's other
//     coupled sets are named here so a later reader can see they were considered
//     and left alone rather than forgotten — a warm device that took one half of
//     a pair and not the other is the failure this log exists to prevent, and a
//     pass that changes nothing in a set still has to say so. NONE of the
//     following changed:
//     · index.html — no script tag, link tag, stylesheet or nav item was added,
//       removed or reordered. All six files above were already registered on it;
//     · netlify.toml — no route, rewrite or redirect moved. /d/ut-hd-68 still
//       301s to /d/ut-statehouse-68 and its rooms splat still 301s beside it;
//     · pdx-issue-family.js and issue-colors.js — these two matter most to this
//       pass, because it is the first time the district surfaces spend
//       var(--pdx-ic*). The mapping table and the palette are READ through
//       PDXIssueFamily.coreOf/label and PDXIssueColors.skin and neither was
//       edited, so a device holding this shell beside an older colour module
//       gets the neutral rail both new sheets fall back to rather than a chip
//       with a gate and no hue;
//     · door1-workspace.js and door1-workspace.css — Door 1's desk and its
//       stylesheet still travel as one pair;
//     · issue-file.js, issue-file.css and issue-view.js — the issue file panel,
//       its stylesheet and its stage;
//     · word-action.js and word-action.css — the say-vs-do lane and its sheet;
//     · pdx-issue-profile.js — the /i/<key> address module;
//     · all-seeing-eye.js, consistency.js, alignment-tool.js and stance-tree.js.
//
//     And nothing on the do-not list moved: Direction Match is untouched — no
//     surface in this pass reads it, computes it or prints it — and neither are
//     the formal tiers, the act floors, the finance lane, the Mandate math,
//     person-file performance, the pack keys or any issue mapping.
// v181 - YOUR FILE PICKS AND THE SUPPORT CARD FEEL INSTANT. This pass changed
//     your-file.js, alignment-tool.js, support-route.js, journey.js, app.css
//     and mobile-polish.css, and extended three suites.
//     · A PICK WAS REBUILDING THE HOMEPAGE. projectOne() routed every answer
//       through alignSetIntensity, whose eager tail is _alignSave() +
//       _alignRefreshAll() + _alignPulse() — and _alignRefreshAll is sixteen
//       document-wide repaints. Eight taps were eight homepage rebuilds, and
//       the render paths it runs are also what kick _alignQueueConsistWarm, so
//       a pick was opening a vote-pack request too. The engine now carries a
//       PAINT HOLD: alignRefreshHold() counts holders, alignRefreshSoon()
//       collapses everything asked for while one was up into a single pass on
//       release, and two guards — one at the top of _alignRefreshAll, one in
//       front of _alignPulse's forced layout — are the whole of it. None of the
//       engine's entry points changed, so no caller gained a way to opt out of
//       a refresh. Your File holds the paint while its full-screen panel covers
//       those sixteen surfaces and around each write, so eight picks cost one
//       refresh, after the panel closes; cold-boot adoption of eight saved
//       answers costs one too, instead of eight before the first frame.
//     · THE ROSTER WARM WAS REMOUNTING THE OPEN PANEL. firebase-boot's
//       directory read calls signInAnonymously(), which fires
//       onAuthStateChanged, and your-file.js repainted all eight rows on every
//       one of those events. An anonymous session is not a member, so the
//       repaint changed nothing observable. The listener now compares the uid
//       signature first. The roster toast also stopped taking taps
//       (pointer-events) and stopped re-blurring the page behind it.
//     · THE DONATE ARRIVAL STOPPED FIGHTING THE LAYOUT. park() no longer
//       issues a smooth scroll, a stability intent mark and two retries at a
//       card that is already within 1px of the park target; closeCoverings()
//       reads #modal-overlay's own display instead of the stale
//       _pdxCurrentProfileId, so arriving after having looked at anybody no
//       longer runs a full closeModal() over a page with no modal on it; the
//       QR frame's background-position sweep and the two blur(64px) circles
//       stand down at every width; and journey.js stops writing the trail — and
//       stops reserving body.pj-has-bar's 3.5rem — while the donate hash is up.
//     · FOUR MARKS, so the phone is measurable: yf-open, yf-rows-painted, and
//       per-key yf-set-<key>-in / -out around every set().
//
//     Nothing on the do-not list moved: no score, party read, Direction Match
//     or issue mapping changed; patchRow is still the only tap path; there is
//     still one Venmo URL, no new processor and no donation total; and the 75
//     parser-blocking tags were NOT converted in this pass — they are not the
//     Your File ceiling, _alignRefreshAll was.
// v180 - /api/votes IS RETIRED. This pass changed index.html, like-dislike.js
//     and sw.js, and added scripts/test-no-legacy-votes-api.mjs.
//     · THE LOUDEST DEAD PATH ON THE SITE. Netlify's top-not-found report for
//       Aug 12 – Sep 11 put /api/votes at 169,076 requests. It was never a
//       politician page and never a Function: nothing in netlify/functions has
//       ever been routed there. Four client emitters were calling it — the
//       agenda card's up/down handler in index.html, handleLike and
//       handleDislike in like-dislike.js, and a read fallback in
//       _startVotesListener that fanned out ONE GET PER POLITICIAN in the roster
//       whenever a per-document Firestore listener errored. That fan-out is the
//       shape of the number: a single bad session emitted hundreds of 404s.
//     · REMOVED, NOT REPOINTED. The three writes were mirrors of a Firestore
//       write that already succeeded, so deleting them loses nothing — the
//       "votes" collection is and was the only store for a like. The read
//       fallback now logs and leaves the chips at the zeroes they hold, because
//       when Firestore cannot be read there is no second source to ask and a
//       manufactured count is worse than an honest blank.
//     · NO COMPATIBILITY SHIM. The formal record stays on /api/voting-record and
//       stays reachable only through PDXVotingRecord — no /api/votes Function was
//       created, nothing was retargeted at the record helper (a like is an
//       opinion about a person, not a roll call), and no endpoint returns empty
//       JSON pretending to be a roll-call list. The member and pack URLs are
//       byte-identical, and scripts/test-no-legacy-votes-api.mjs now fails the
//       build if the string comes back in shipped code or if a Function claims
//       the path.
//     · NO EDGE RULE, DELIBERATELY. A 410 was preferred over a rewrite and then
//       skipped: @netlify/redirect-parser requires a `to` on any non-forward
//       rule, so a 410 needs a body file alongside the config edit, and the only
//       body already on disk big enough to name is the 2 MB shell — which is the
//       exact mistake this repo made once at /p/person-file.js. The path keeps
//       Netlify's own 404, which is already the honest answer.
//     · WHY THIS NEEDS A BUMP, AND WHICH FILES. index.html is precached as '/',
//       so a warm device holding v179's copy keeps the agenda handler with the
//       mirror POST in it. like-dislike.js is a stale-while-revalidate runtime
//       entry rather than a precached asset — but the runtime cache NAME carries
//       CACHE_VERSION too, so only a rename evicts the v179 copy that still
//       carries the per-politician GET fan-out. Both files are the reason for the
//       bump; a warm phone on v179 would otherwise keep calling the retired path
//       from cached code no matter what ships.
//     · Nothing on the do-not list moved: no party metric, blended score, DM
//       floor, mapping, Voice or Support/Venmo change; no parser-blocking tag was
//       converted; spotlights, the stance library and judicial were not
//       compacted; every emitted API path stays relative, so the apex/www origin
//       question is untouched. District voice, the HD-68 rooms, the donate card
//       and Your File were not opened.
//
// v179 - SUPPORT ROUTING, AND /p/null. This pass changed index.html,
//     person-file.js, my-profile.js, sw.js and the shipped share/sitemap
//     emitters, and added support-route.js and support-route.css.
//     · ONE DESTINATION FOR "SUPPORT POLITIDEX". Four surfaces claimed the
//       label and none of them reliably reached the donate card on a phone. The
//       hamburger item, the desktop overflow "Donate", a new footer link and a
//       new control on the reader's own profile rail now all resolve to
//       #support-politidex, and support-route.js owns the arrival: it closes an
//       open person file, re-issues a settling scroll while the ground above the
//       card is still moving, and parks the card under the measured nav. A tap
//       on a hash already in the bar fires no hashchange, which is why the same
//       arrival is re-issued from a delegated click as well.
//     · THE TRAIL STOPPED COVERING THE QR. .pj-bar is fixed to the bottom of the
//       viewport at z-index 45, which on a 390-wide phone is exactly where the
//       Venmo button and the QR frame are. support-route.css lifts the card to
//       46 AND tucks the bar while that hash is live — the trail is untouched
//       everywhere else, and nothing is dismissed or cleared.
//     · /p/null IS NOT A PERSON. encodeURIComponent(null) === 'null', so every
//       `if (!pid)` guard in the app passed the word a missing value turns into
//       and /p/null became the second most visited path on the site. person-file
//       owns the predicate (PDXPerson.realPid) and takes the address off the bar
//       without a redirect; the share URLs, the record card, the head prefetch,
//       the crawl stamp, the person links, the sitemap, the edge's target parser
//       and this file's own person-document cache key all refuse it now. A real
//       unknown id still gets the honest "we don't carry that person" answer.
//     · Nothing on the do-not list moved: no new payment processor, no donation
//       total, goal or progress bar, and the Mandate, the forum, Join the People
//       and support-lane.js (the backing counts) keep their own ids and are not
//       pointed at Venmo. No score, party metric, Direction Match floor or
//       finance surface was touched.
//
//     AND THE REST OF THE SHELL IS BYTE-IDENTICAL, named here because a bump
//     renames both cache buckets and so re-issues every one of these files to a
//     warm device whether or not this pass touched them — what the log owes the
//     next reader is which of them actually changed under it. These did not:
//     app.css, mobile-polish.css and pdx-stability.js (the donate card's own
//     appearance and its phone scroll contract are still owned by app.css and
//     mobile-polish.css §7d, and the scroll lock is still pdx-stability.js's —
//     support-route.js asks it whether the document is held rather than holding
//     it); all-seeing-eye.js (its rows reach a file through person-link.js,
//     which gained a refusal and no opinion); door1-workspace.js and
//     door1-workspace.css (Door 1's desk was not rewritten, and it still claims
//     no hash this pass uses); issue-file.js, issue-file.css and issue-view.js;
//     word-action.js and word-action.css; pdx-issue-profile.js, the /i/<key>
//     address module, and netlify.toml, which rewrites it — this pass added no
//     route and no redirect, and /p/null is corrected in the client rather than
//     at the edge; pdx-issue-family.js, alignment-tool.js, stance-tree.js,
//     issue-colors.js and consistency.js — no issue was mapped, no hue moved and
//     no arithmetic was read; and journey.js, journey.css with support-lane.js /
//     support-lane.css — the trail is tucked by a class on <html>, not by
//     editing journey.js, and the backing lane is a different product that was
//     not opened.
// v187 - AND SO IS /issue/<slug>. THE THIRD SPLIT, and the one that finally
//     takes 1.2 MB off the front page. This pass changed index.html, netlify.toml,
//     pdx-lazy-data.js, spotlight-hub.js and share-preview.ts, and added four
//     files: spotlight.html, spotlight-engine.js, spotlight-overlay.css and the
//     generated spotlight-index.js.
//
//     WHAT WAS WRONG. /issue/<slug> is an Issue Spotlight: one long curated
//     writeup, and the sixty of them live in spotlights-data.js — 1.2 MB. That
//     file was on index.html, so EVERY HOMEPAGE VISIT paid to fetch and parse
//     sixty articles the reader had not opened (lazily, since v-something, which
//     moved the cost off first paint but never removed it — a scroll or the first
//     tap still bought the whole corpus). And a reader who did open one got the
//     writeup wrapped in the entire app: Compare Hub, the alignment tool, Door 2,
//     the ballot workspace, the person-file spine.
//
//     WHAT MOVED. netlify.toml now rewrites /issue/* to /spotlight.html, declared
//     AFTER /p/* and /i/* so first-match-wins cannot let a Spotlight rule swallow
//     a person file or an Issue File. /spotlight.html is 26 KB with 5 script tags
//     against index.html's 2.2 MB and ~114, and it loads four things: the corpus,
//     spotlight-engine.js (index.html's inline engine, moved out verbatim bar
//     seven seams), spotlight-overlay.css (its inline stylesheet, verbatim) and
//     person-link.js so a name still opens that person's file. index.html lost
//     the .pdxis-* stylesheet, the #issue-spotlight mount and the engine outright
//     — 1,741 lines — keeping only the shared stance pill (profiles-full.js paints
//     it there) and window.PDXStance (Compare, My Priorities, Hot Topics and the
//     Locker all read it). What backs Local Issues, the Spotlight Hub, the profile
//     callouts and search on the front page now is spotlight-index.js: ~86 KB of
//     slug, title, place, blurb, issue keys and documentation badge, generated
//     from the corpus and pinned against it by a test. Every Spotlight door kept
//     its /issue/<slug> address; what changed is that they are ordinary links to
//     another document instead of buttons that opened an overlay.
//
//     WHY A BUMP. A warm device holding v186 has an index.html that still expects
//     the engine and the corpus on the page, and it has no /spotlight.html at all
//     — a /issue/<slug> navigation offline would fall through to '/', which is
//     exactly the document that no longer carries the Spotlight surface. The
//     precache list gains one entry, '/spotlight.html', and that is the only
//     addition.
//
//     NO PER-SLUG DOCUMENT IS CACHED, and this is a decision rather than an
//     omission. navDocKey still returns '' for a /issue/ path, so nothing is
//     stored per address; SPOTLIGHT_NAV_RE decides a FALLBACK only, and it is
//     tested after the /p/ and /i/ branches so neither can be intercepted. The
//     sixty documents are byte-identical chrome — the writeup is in the corpus,
//     one static asset the runtime bucket already keeps once. Sixty copies of the
//     same 26 KB would buy nothing and spend a phone's quota.
//
//     DID NOT MOVE. /i/* still serves /issue.html and /p/* still serves
//     /person.html, byte for byte: no Issue File door, no person-file door and no
//     part of the v185/v186 back-path was opened. ISSUE_NAV_RE, PERSON_NAV_RE,
//     navDocKey and PERSON_DOC_LIMIT are exactly as v186 left them. No floor, no
//     mapping, no score, no Voice, no idle-callback policy and no doctrine.
// v186 - THE WAY BACK. This pass changed issue.html, pdx-issue-profile.js,
//     pdx-issue-family.js and the six Issue File doors (consistency.js,
//     stance-tree.js, word-action.js, stance-helpers.js, profile-spine.js,
//     controversies.js). No module was added to SHELL_ASSETS and no route moved.
//
//     WHAT LIVE SMOKE FOUND. v185's split worked — /i/gun_safety is ~27 KB
//     gzipped and neither compare-hub.js nor alignment-tool.js loads on it — and
//     then the way OUT of it was still the homepage. The doors on a person file
//     advertised the bare /i/<key>, so the issue shell had no idea whose record
//     the reader had come from and its bar could only offer "/". The panel's own
//     X was worse: close() hands the address back through
//     PDXIssueProfile.restore(), which on index.html reveals the homepage
//     underneath and is correct there, but on issue.html there is nothing
//     underneath — it left a reader on an empty shell whose URL said "/", one
//     tap from paying 2.3 MB to get anywhere. Both halves of the split were
//     fast and the seam between them sent every reader through the front door.
//
//     SO THE DOOR CARRIES THE PERSON. Every Issue File control on a person
//     record now advertises /i/<key>?pid=<canonical-pid>, built by
//     PDXIssueFamily.profileUrl(key, pid) — the one place an issue address is
//     spelled, which now also owns the query, and which asks
//     PDXPersonLink.pid() what a canonical pid is rather than deciding for
//     itself. issue.html's bar reads that parameter and offers "← Person file"
//     beside, never instead of, "← All politicians"; restore() asks the same
//     answer where to land, preferring history.back() when the referrer says
//     this document was opened from that same person's file.
//
//     WHY A BUMP. A warm device holding v185 has the OLD issue.html and the OLD
//     pdx-issue-profile.js precached. Served against the new doors it would
//     receive an address carrying ?pid= and still close onto "/" — the exact
//     defect this pass fixes, invisible to anyone who had already visited. The
//     document, its close behaviour and the doors that feed it have to arrive as
//     one set, which is the same argument v184 and v185 made for their own.
//
//     NOTHING NEW IS PRECACHED. /issue.html was already on the list (v185) and
//     every module named above was already on it. This bump re-issues the same
//     manifest with new bytes behind two of its entries.
//
//     DID NOT MOVE: no mapping, floor, score, Direction Match or party read; no
//     module added to or removed from either shell; no navigation fallback
//     changed — ISSUE_NAV_RE and navDocKey are exactly as v185 left them, and an
//     /i/ address still returns NO KEY, so no per-key issue document is cached;
//     /issue/* is still the Spotlight's address on index.html; and the in-page
//     overlays (the homepage's issue file, the gap sheet on a person file) still
//     close onto the page underneath — window.PDXIssueBack exists only on the
//     issue shell, and its absence is what keeps that true.
// v185 - AND SO IS /i/<key>. The second split gave the person file its own
//     document and the very next tap gave it straight back: every "Issue file"
//     control on a person record is an <a href="/i/<key>"> — the gap sheet's
//     title, the stance tree's leaf row, the Word-vs-Action shape row, the
//     mandate chip's fallback — and netlify.toml rewrote /i/* to index.html. A
//     reader on /p/lee who tapped Issue File left a 234 KB document and landed
//     on the 2.3 MB homepage OS to read one issue's formal record. /i/* now
//     serves /issue.html: 83 KB of markup, 46 script tags against index.html's
//     ~114, and no homepage grid, Compare Hub, account graph, Door 2, Archive,
//     Locker or spotlight data on it at all.
//
//     WHY A BUMP AND NOT A QUIET ADD, same answer v184 gave for /person.html: a
//     phone holding v184 has '/' and /person.html precached and nothing under
//     /issue.html, so the moment the rewrite lands its offline issue navigation
//     falls back to a document the address no longer serves. The document and
//     its fallback have to arrive as one set.
//
//     WHAT IS NEW ON SHELL_ASSETS: '/issue.html', and ONLY that. This is the
//     cheapest bump in this log and the reason is worth writing down — the issue
//     lane was already precached in full. Every one of the 42 modules and 8
//     stylesheets on the new document is an entry v184 or earlier already put on
//     this list: the stance data and its sixteen state-senate chunks,
//     stance-helpers.js, issue-map.js, pdx-issue-family.js, issue-colors.js,
//     issue-scope.js, formal-index.js, publication-floor.js, voting-record.js,
//     say-vs-do.js, consistency.js, issue-view.js, door1-workspace.js,
//     issue-file.js, pdx-issue-profile.js, share-anywhere.js, person-link.js,
//     profile-evidence.js, data-hygiene.js, firebase-boot.js, pdx-perf.js,
//     pdx-lazy-data.js, share-links.js, cmp-data.js, pdx-stability.js, and
//     tailwind/app/app-2/issue-file/door1-workspace/issue-view/say-vs-do/
//     mobile-polish. A shell that carries strictly less than person.html needs
//     strictly nothing added for it. TWO FILES IT REFERENCES STAY OFF, both for
//     reasons already on this list: /politician-stances-ext.js is 1.1 MB of
//     long-tail local officials and ships fetchpriority="low" precisely so a
//     mandatory install does not swallow it, and /firebase-config.js has never
//     been precached because it is written at request time — a precached copy is
//     a stale one by definition.
//
//     AND handleNavigate NOW FALLS BACK TO THE RIGHT SHELL FOR /i/, via the same
//     shape v184 gave /p/: offline on an issue address with no network, it
//     reaches for /issue.html before '/'. /issue.html names no issue until
//     pdx-issue-profile.js reads the address, which is the property that makes it
//     an honest stand-in, and it is the document the network would have
//     returned.
//
//     DID NOT MOVE, and this is the important half of the entry. navDocKey is
//     untouched: an /i/ address still returns NO KEY, so an issue document is
//     still never written to either bucket. That is deliberate rather than
//     unfinished — a person document is keyed because share-preview.ts rewrites
//     its head per pid and a cached one would otherwise claim the wrong person;
//     no edge function serves /i/*, so every issue document is byte-identical
//     and one precached /issue.html is the whole win. It also means /i/ cannot
//     touch PERSON_DOC_LIMIT's four slots or prunePersonDocs. Also unmoved:
//     PERSON_NAV_RE and the /p/ policy in full, the runtime/shell split,
//     handleStatic, and the '/' fallback for everything else — /issue/*, the
//     Spotlight address, still boots from '/' because netlify.toml still sends
//     it to index.html and this pass routed only /i/*. No score, mapping, floor,
//     party read or formal-record path was touched; no denylisted module was
//     added to the install.
//     CHANGED UNDER THIS PASS: sw.js; netlify.toml (the /i/* rewrite's target
//     and its comment; no other route, redirect or header moved); issue.html
//     (new); profile-spine.js and controversies.js (each gains one LAST-resort
//     navigation branch on a control whose in-page openers do not exist on
//     person.html, so a tap that was being swallowed now lands — the in-page
//     open still wins wherever it exists); pdx-issue-family.js (keyIsReal, the
//     one vocabulary gate both of those branches ask before a string is allowed
//     to become an address). scripts/test-issue-shell.mjs is new and ships no
//     runtime byte.
// v184 - /p/<pid> IS ITS OWN DOCUMENT NOW, SO THE SHELL LEARNS ITS NAME. The
//     first split gave the person file a second shell: netlify.toml rewrites
//     /p/* to /person.html instead of /index.html, and person.html is 234 KB of
//     markup and 59 modules against index.html's 2.3 MB and ~114. Every person
//     address on this site used to download the homepage civic OS, the account
//     graph, Compare, the Archive, the Evidence Locker and both Doors in order
//     to read one record, and run all of it on the main thread underneath the
//     record. That is what this bump is for.
//
//     WHY A BUMP AND NOT A QUIET ADD. A phone holding v183 has '/' precached and
//     nothing under /person.html, so the moment the rewrite lands its offline
//     person navigation falls back to a document the address no longer serves.
//     The new shell and its module list have to arrive as one set.
//
//     WHAT IS NEW ON SHELL_ASSETS: /person.html, plus the person-lane modules
//     index.html had never needed precached because its own runtime path reached
//     them — profiles-full.js (the record itself), profile-evidence.js (the
//     alias table behind the mike_lee → lee hop), data-hygiene.js, firebase-boot
//     .js, pdx-perf.js, issue-map.js, publication-floor.js, finance-lane.js +
//     .css, the executive lane (exec-action-data.js, exec-record.js,
//     exec-record-ui.js, controversies.js + .css), the sixteen state-senate
//     stance chunks, and pdx-learn.css. /politician-stances-ext.js is the one
//     file on person.html deliberately LEFT OFF: it is 1.1 MB of long-tail local
//     officials, it already ships with fetchpriority="low" for that reason, and
//     putting it in a mandatory install would undo the thing this split is for.
//     It stays a stale-while-revalidate runtime entry, as it was.
//
//     AND handleNavigate NOW FALLS BACK TO THE RIGHT SHELL. Offline on a person
//     address with no document of its own, it reaches for /person.html before
//     '/'. Both name nobody, which is the property that made '/' the honest
//     stand-in — but /person.html is the document the network would have
//     returned, and its inline crawl guard already prints the generic "Person
//     file · record still loading" header for an address it cannot resolve.
//     DID NOT MOVE: the runtime/shell split, navDocKey's keying (a person
//     document is still keyed to its own address and still a runtime entry),
//     PERSON_DOC_LIMIT's four slots, the sentinel-pid rule, prunePersonDocs, or
//     handleStatic. No Door 2 or account-graph module was added to the install —
//     none of them is on person.html. No score, mapping, floor or
//     formal-record path was touched.
// v183 - THE DEFERRAL GETS TUNED, NOT REVERTED. v182's pass moved the account
//     chip's freeze off the reader's frame and was then reported as the whole
//     site being ~10x slower: the bulk data warm took a fresh idle slice PER
//     bundle (~2 MB fetched and executed head-to-tail over several seconds), the
//     account pull held the alignment engine's paint for all four Firestore
//     reads whether or not anything covered the page, and every landing waited
//     on requestIdleCallback with a second-plus timeout. Nothing froze; the visit
//     just arrived in slow motion. So the unit changes, not the shape: the warm
//     injects its three tags in ONE deferred task (still never in the gesture's
//     own task, and the browser fetches them in parallel), the pull's repaints
//     land on the next animation frame instead of an idle callback, the paint
//     hold is taken only while Your File, the My Views overlay or a profile
//     modal is actually up, a changed location is one fan-out rather than a
//     deferred fan-out plus a flushed sixteen-wide refresh, and the pull being
//     in flight now skips a DUPLICATE relevant-grid rebuild rather than its first
//     paint. DID NOT MOVE: the four parallel reads and their ordering, the
//     updateNavAuth signature guard, the Your File / My Views holds, the
//     hamburger toggle, the runtime cache split above, and the rule that the
//     account click never calls renderRelevantToMe in its own turn. No score, no
//     mapping, no formal-record path was touched.
// v182 - THE BUMP STOPS COSTING 9 MB. Every previous entry in this log is
//     honest about a cost it should not have had: both cache buckets carried
//     CACHE_VERSION, so a rename emptied the runtime bucket as well as the shell
//     one and activate's prune deleted it outright — the offline VR packs, the
//     four cached person documents and every runtime asset, gone on a deploy that
//     may have changed one line. install then refetched all ~9 MB of the precache
//     with { cache: 'reload' }, which bypasses the HTTP cache, so byte-identical
//     files crossed the network again too. Three changes, no behaviour moved:
//     RUNTIME_CACHE is unversioned and is never in activate's delete list (the
//     prune is scoped to SHELL_PREFIX); install revalidates instead of reloading,
//     so an unchanged asset answers 304 with no body; and a person document is a
//     runtime entry now rather than a shell one, since it is keyed to one address
//     and nothing on SHELL_ASSETS depends on it. A shell-asset change still gets a
//     new SHELL_CACHE name and still re-issues the precache, which is what the
//     bump is for; a runtime asset stays current through handleStatic's
//     stale-while-revalidate write, and a pack built from a retired mapping is
//     still refused by version at its own URL. Activate carries the entries out of
//     politidex-runtime-v* once so this deploy is not itself the last wipe. No
//     route, rewrite, record path, mapping, score or floor was touched.
//     CHANGED UNDER THIS PASS: sw.js; index.html (the mobile drawer's inline
//     backdrop-filter is deleted, not overridden); app.css (that blur, given
//     back as a min-width: 641px rule the cascade can reach); mobile-polish.css
//     (§7d also drops #modal-overlay's blur on phones — bg-black/85 already
//     hides the page); pdx-lazy-data.js (the ~2 MB first-tap injection now lands
//     in a later task than the gesture); like-dislike.js and profiles-full.js
//     (close is one chip pass, the closed file leaves the document, and the
//     alignment paint hold your-file.js proved is taken around an open file).
//     BYTE-IDENTICAL, named because the bump re-issues them anyway:
//     pdx-stability.js (the scroll lock and --pdx-chrome are untouched),
//     alignment-tool.js (the hold and the coalescer are used, not changed),
//     voting-record.js, consistency.js, compare-hub.js, your-file.js,
//     support-route.js, person-file.js; the issue lane in full — word-action.js,
//     word-action.css, door1-workspace.js, door1-workspace.css, issue-file.js,
//     issue-file.css, issue-view.js, pdx-issue-family.js, stance-tree.js and
//     issue-colors.js, no issue read, no stance tree and no hue was opened; and
//     all-seeing-eye.js, still a runtime entry rather than a precached one, which
//     is now a bucket that survives the bump instead of one the bump empties; plus
//     pdx-issue-profile.js with netlify.toml — no address, redirect, header or
//     rewrite was edited, and /p/* still answers index.html with a 200.
//     DID NOT MOVE: Direction Match. No score, no floor, no party read, no
//     mapping and no formal-record path was touched by any of the above — this
//     pass is cache policy, one deleted inline filter, one deferred injection and
//     one cheaper close.
//
// v188 - THE CLOSE THAT NEVER LEFT. A production defect on the person shell, and
//     one invariant in this file that was true only by accident.
//
//     THE SYMPTOM. Closing a file at /p/<pid> put '/' in the address bar and left
//     person.html on the screen. The reader was looking at the person shell with
//     its modal shut — an empty document whose <body> still carries
//     person.html's own `padding-top: calc(var(--pdx-chrome) + 0.75rem)`, at the
//     homepage's address. Nothing was broken about that CSS; it was the tell.
//     The close was a history.replaceState, which changes the address WITHOUT
//     fetching a document, and since the person split there is no homepage
//     underneath a person file to be revealed — person.html IS the page. The
//     issue and Spotlight shells already navigate on close (PDXIssueBack.leave,
//     spotlight-engine's leave); the person shell was the one that never got it.
//     person-file.js's restore() now does, which is the fix. This file's part is
//     to make sure the navigation it performs actually lands on the homepage.
//
//     WHAT MOVED HERE, and it is a guard rather than a behaviour change. The '/'
//     navigation could be answered from cache with a SUB-SHELL body, which would
//     make the new location.assign('/') look exactly as broken as the
//     replaceState did. Since v187 no code path writes one there — a document is
//     keyed by the address it was generated at, and only '/' and /index.html
//     write the '/' key — so the invariant held, but only because no writer
//     violated it. The pre-v187 policy DID violate it (`cache.put('/', res)` for
//     every navigation, the /p/khanna-printing-Lee's-record defect), and a phone
//     that has not had a shell bump since then still holds that entry.
//
//     So two things, neither of which changes a correct request's answer:
//       · subShellIdOf() reads the identity banner person.html, issue.html and
//         spotlight.html each already open with ("person.html — THE SECOND
//         SHELL", and its two siblings), off a bounded prefix of a CLONED body.
//         It never consumes the response it is checking and never decodes more
//         than the prefix, so identifying a 2.2 MB index.html costs a few
//         hundred bytes. handleNavigate now refuses a cached '/' entry whose
//         body names a sub-shell — and DELETES it, so the next homepage
//         navigation is clean rather than paying the check forever — and refuses
//         to write one under '/' in the first place.
//       · isHome is now a factor in isPerson/isIssue/isSpotlight, so the three
//         offline sub-shell fallbacks cannot be reached by a homepage navigation
//         even if a later edit to one of those regexes made it match '/'.
//     A body with NO banner is accepted, deliberately: fail-open means a
//     document from before this pass is served rather than refused, and the only
//     thing ever refused is one that positively names itself as another shell.
//
//     NO HTML MOVED FOR THIS. A dedicated marker meta was tried first and
//     withdrawn: the sub-shells copy numbered LINE RANGES out of index.html and
//     out of each other, and the shell-contract suites assert those regions
//     byte-identical BY LINE NUMBER, so a single inserted line dislocates every
//     range beneath it. The banners were already there and are already each
//     document's self-declaration.
//
//     WHY THE BUMP. app.css is precached and changed this pass (one CSS comment
//     whose opening delimiter was missing, which cost .chub-home-badge its whole
//     rule), and person-file.js is precached and changed too. The bump also
//     evicts, once, any poisoned '/' entry still sitting in a pre-v187 shell
//     bucket — the guard above is what stops one coming back.
//     NOTHING NEW IS PRECACHED. SHELL_ASSETS is unchanged.
//     DID NOT MOVE. No score, floor, mapping, party read or formal-record path.
//     No route, redirect, header or rewrite in netlify.toml. Person documents are
//     still keyed per address by navDocKey, and the /p/, /i/ and /issue/ offline
//     fallbacks still answer their own addresses with their own shells.
// v189 - A RESULT OPENS A DOCUMENT, NOT A MODAL. The reader-visible half of the
//     person split, finished. Opening a person from a search result, from the
//     Eye or from a directory row used to render the profile into index.html and
//     then call history.replaceState to put /p/<pid> in the address bar. That is
//     the homepage document sitting at a person's address, and because
//     replaceState CONSUMES the entry it lands on rather than stacking on it,
//     Back from a result skipped the list the reader had just been searching.
//     PDXPerson.open now compares the resolved pid against the address the
//     document was served for and, when they differ, calls
//     location.assign('/p/<pid>') — so person.html is actually fetched and the
//     page left behind stays in the history. Asked of the ADDRESS and not of the
//     DOM on purpose: adopt() on a cold arrival and the popstate handler both
//     call open() with the address already naming the person, and those two have
//     to render in place or person.html reloads itself forever.
//
//     WHY THE BUMP. Four precached files changed: the homepage document itself
//     (listed as '/'), person-file.js, profiles-full.js and index.html. Without
//     a rename, a warm device keeps serving the old person-file.js out of
//     politidex-shell-v188 and the navigation reaches nobody. compare-table.js
//     changed too and is a runtime entry, refreshed by handleStatic's
//     revalidating write.
//
//     WHAT THE BUMP CARRIES, WHICH IS NOT THE SAME AS WHAT THIS PASS CHANGED.
//     Renaming SHELL_CACHE re-issues the WHOLE precache on activate, so every
//     entry in SHELL_ASSETS travels with v189 whether or not this pass touched
//     it: app.css, mobile-polish.css, pdx-stability.js, alignment-tool.js,
//     door1-workspace.js, door1-workspace.css, pdx-issue-family.js,
//     pdx-issue-profile.js, stance-tree.js, issue-colors.js, word-action.js,
//     word-action.css, issue-file.js, issue-file.css and issue-view.js among
//     them, beside the four above. Said here because a reader auditing a warm
//     device needs to know what a v189 device holds and not only what this diff
//     was — and because the paired ones, a script and the stylesheet for what it
//     emits, are only safe to reason about if they demonstrably ship together.
//     THE RUNTIME HALF IS NOT IN THAT LIST and is not thrown away by the rename
//     either (v182): all-seeing-eye.js and compare-table.js among them are
//     stale-while-revalidate RUNTIME_CACHE entries, kept current by
//     handleStatic's revalidating write rather than by this constant.
//
//     NOTHING NEW IS PRECACHED. SHELL_ASSETS is unchanged.
//     NOTHING IN THIS FILE'S BEHAVIOUR MOVED. The v188 guards below are
//     untouched: '/' still refuses and heals a cached sub-shell body, person
//     documents are still keyed per address by navDocKey, and the /p/, /i/ and
//     /issue/ offline fallbacks still answer their own addresses with their own
//     shells. No route, redirect, header or rewrite in netlify.toml moved.
//     DID NOT MOVE. No Direction Match read, tier, score, floor, mapping, party
//     read or formal-record path.
// v190 - DOOR 2 IS ITS OWN DOCUMENT. The ballot workspace — resolve this voter's
//     seats, open one seat, compare the field on the formal record, pick, move on
//     to the next undecided seat — used to be a section of index.html, so a voter
//     who arrived to decide downloaded the whole front page and scrolled past it
//     to reach the desk, and met a SECOND ballot surface beside it with its own
//     count badge and its own progress bar. netlify.toml now rewrites /ballot and
//     /ballot/ to /ballot.html at 200: 23 KB of document carrying the record lane
//     and nothing else. The homepage keeps the door and loses the desk.
//
//     WHAT THIS FILE LEARNED. '/ballot.html' joins SHELL_ASSETS — one entry
//     answers every seat, because the seat is a QUERY (?seat=<key>) and not a path
//     segment, so navDocKey gives /ballot no key of its own, exactly as it gives
//     /i/ and /issue/ none. BALLOT_NAV_RE is the tightest of the four shell
//     regexes: two exact paths, no capture group, matching the two exact rewrites
//     rather than a prefix, so /ballots and /ballot/senate are not this address.
//     The new isBallot fallback in handleNavigate is ordered AFTER the /p/, /i/
//     and /issue/ branches and BEFORE the generic '/' one, and it carries !isHome
//     like its three siblings, so no homepage navigation can reach it. Path '/' is
//     still answered by index.html and by nothing else.
//
//     THE v188 POISON GUARD IS KEPT AND WIDENED, not weakened:
//     SUB_SHELL_BANNER_RE now recognises a FIFTH shell alongside the second,
//     third and fourth, so a cached '/' whose body is ballot.html is refused and
//     healed the same way a cached '/' whose body is person.html has been since
//     v188, and ballot.html declares itself inside the first 4096 characters.
//
//     WHY THE BUMP. index.html changed (the desk's script, stylesheet and mount
//     came out; two door cards, the pdxBallotWorkspaceOpen navigation shim and ten
//     /ballot links went in), and so did ballot-workspace.js, compare-hub.js and
//     door2-spine.js. Without a rename a warm device keeps serving the v189
//     homepage, where the desk's script is still requested and the doors do not
//     exist. No route, header or redirect in netlify.toml moved except the two
//     added /ballot rewrites.
//
//     WHAT THE BUMP CARRIES, WHICH IS NOT WHAT THIS PASS CHANGED. Renaming
//     SHELL_CACHE re-issues the WHOLE precache on activate, so every SHELL_ASSETS
//     entry travels with v190 whether or not this pass opened it: person.html,
//     issue.html, spotlight.html, app.css, mobile-polish.css, pdx-stability.js,
//     alignment-tool.js, pdx-issue-profile.js, issue-file.js, issue-file.css,
//     door1-workspace.js, door1-workspace.css, pdx-issue-family.js, stance-tree.js,
//     issue-colors.js, word-action.js, word-action.css, issue-view.js,
//     person-file.js, profiles-full.js, ballot-workspace.js and
//     ballot-workspace.css among them. THE RUNTIME HALF IS NOT IN THAT LIST and is
//     not thrown away by the rename either (v182).
//
//     DID NOT MOVE. No Direction Match read, tier, score, floor, issue mapping,
//     party read, formal-record path or Voice surface.
//
// v191 - /BALLOT CLEANUP: ONE DESK, ONE DISTRICT, ONE DENOMINATOR, THREE FACES.
//
//     No new shell — /ballot is still the fifth document and nothing in
//     netlify.toml moved. What changed is what that document PAINTED.
//
//     · ONE BALLOT. your-ballot.js appended its homepage mount to document.body
//       when #voter-hub was absent, so /ballot — which loads it for one caveat
//       helper — grew a second, unstyled ballot under the desk. ensureMounted()
//       returns null with no anchor, and the caveat export left the mount gate.
//     · STATEWIDE SEATS SURVIVE A LOCATION WRITE. voter-hub-location.js keeps a
//       statewide seat book keyed by state beside the districted one keyed by the
//       whole location, so a Detect inside the same state can no longer wipe U.S.
//       Senate or Governor back to "NO RECORD ON FILE YET".
//     · THE BALLOT MAP GOVERNS THE HOUSE SEAT. The redistricting bridge only
//       FILLS a gap now; it never overwrites a district the 2026 ballot row has
//       answered. Davis County reads UT-2 on the location line AND on the seat.
//     · NO PRINTED SEAT COUNT. The desk's meter is its own seat list filtered
//       through the gate it paints each seat from ("N of M seats we can resolve"),
//       no literal on either side, and omitted entirely when M is zero.
//     · THREE READS, THREE FACES. The record tiles read "your match · record" in
//       their own hue; Direction Match keeps the ring, the scale and "tested"; the
//       divergence lines print counts, not a percentage. The retired score ramp is
//       gone, so no surface prints one lane's label over another lane's number.
//     · A PERSON IS A PUSH. ballot.html claims window.showProfile — a global out
//       of non-IIFE profiles-full.js — and makes it location.assign('/p/<pid>'),
//       because the modal it used to call has no host here.
//
//     WHY THE BUMP. ballot.html, ballot-workspace.js and ballot-workspace.css are
//     precached and all three changed; your-ballot.js, voter-hub-location.js and
//     ballot-breakdown.js changed under them. Without a rename a warm device keeps
//     serving the v190 ballot: two ballots, 0/6, a modal that cannot open.
//
//     WHAT THE BUMP CARRIES, WHICH IS NOT WHAT THIS PASS CHANGED. Renaming
//     SHELL_CACHE re-issues the WHOLE precache on activate, so every SHELL_ASSETS
//     entry travels with v191 whether or not this pass opened it: index.html,
//     person.html, issue.html, spotlight.html, app.css, mobile-polish.css,
//     pdx-stability.js, alignment-tool.js, pdx-issue-profile.js, issue-file.js,
//     issue-file.css, door1-workspace.js, door1-workspace.css, stance-tree.js,
//     pdx-issue-family.js, issue-colors.js, word-action.js, word-action.css,
//     issue-view.js, person-file.js, profiles-full.js, ballot-workspace.js and
//     ballot-workspace.css. THE RUNTIME HALF IS NOT IN THAT LIST and is not thrown
//     away by the rename either (v182).
//
//     DID NOT MOVE. No Direction Match read, tier, score, floor, issue mapping,
//     party read, formal-record path or Voice surface. Local offices on /ballot
//     are still empty and still say so; no field was invented to fill them.
// v192 - THE BALLOT DESK GETS FACES, AND THE PORTRAIT MAP GETS A HOME.
//
//     A desk row on /ballot was a name, a lane label and a button, while the
//     record it opens has a headshot at the top — so a reader met a candidate
//     as a string on the desk and as a person one tap later. Every row now
//     carries the SAME portrait the person file paints, resolved by the same
//     window._getPhotoUrl, inside the same <a href="/p/<pid>"> as the name.
//
//     · BROWSE_PHOTOS MOVED. The curated map — 715 portrait URLs, no DOM, no
//       listeners — left compare-hub.js for /browse-photos.js. index.html loads
//       it one tag ahead of the hub's old position, so nothing about the home
//       page's order or globals changed; /ballot loads it deferred. The hub
//       reads it off window like every other consumer. /BALLOT STILL DOES NOT
//       LOAD COMPARE-HUB.JS, which is the whole reason the map had to move: the
//       desk may not drag ten thousand lines of collection manager onto the
//       document to find out what a candidate looks like.
//     · A MISSING PORTRAIT IS A BOX, NOT A HOLE. The courthouse the rest of the
//       app uses, in the <img>'s own 38px square, so a field where two of five
//       have faces still reads as one column of rows. width/height on the tag,
//       loading="lazy", and an onerror that rewrites the wrapper — never the
//       anchor, which is where the name lives.
//     · NO PARTY RING, NO SECOND OPINION. The only colour on the frame is the
//       hairline every card on that surface uses, and the row carries no alias
//       walk and no tier order of its own — _getPhotoUrl owns both. netlify.toml
//       did not change and did not need to: every URL in the map that moved is
//       already on a host its [images] remote_images allowlist names.
//
//     WHY THE BUMP. ballot.html, ballot-workspace.js and ballot-workspace.css
//     are precached and all three changed, and index.html ('/') changed with
//     them. Without a rename a warm device keeps serving the v191 desk: names
//     with no faces, and a document that never asks for /browse-photos.js.
//
//     WHAT THE BUMP CARRIES, WHICH IS NOT WHAT THIS PASS CHANGED. Renaming
//     SHELL_CACHE re-issues the WHOLE precache on activate, so every SHELL_ASSETS
//     entry travels with v192 whether or not this pass opened it: index.html,
//     person.html, issue.html, spotlight.html, ballot.html, app.css,
//     mobile-polish.css, pdx-stability.js, alignment-tool.js, issue-file.js,
//     issue-file.css, pdx-issue-profile.js, door1-workspace.js, stance-tree.js,
//     door1-workspace.css, pdx-issue-family.js, issue-colors.js, word-action.js,
//     word-action.css, issue-view.js, person-file.js, profiles-full.js,
//     ballot-workspace.js and ballot-workspace.css. browse-photos.js is NOT in
//     that list: like the hub it came out of, it is a runtime-cached asset, and
//     the runtime half is not thrown away by a rename either (v182).
//
//     DID NOT MOVE. No floor, score, tier, mapping, Direction Match read or
//     meter copy. No local-office field was invented, no hash overlay returned,
//     and no surface gained a second way to open a person.
// v193 - THE PERSON FILE IS ITS OWN DOCUMENT, AND SO IS THE CARD ON IT.
//
//     /p/<pid> already rewrote to person.html, but a person OPENED from anywhere
//     else still painted a modal on whatever page the reader was on: openModal is
//     the renderer, a dozen surfaces call it directly, and it never asked which
//     document it was painting into. And the dossier had no document at all — a
//     HASH on the front page, no history entry, so Back took the page and left
//     the sheet on screen.
//
//     · ONE FLAG, ONE OWNER. person.html declares window.__PDX_PERSON_DOC in its
//       first inline block; PDXPerson.isPersonDoc() is the one reader (a non-empty
//       ARRIVAL also counts: only the person-path rewrite serves a /p/ path).
//     · openModal NAVIGATES INSTEAD OF PAINTING off that document — one guard at
//       the one renderer, latched so PDXPerson.open's own openModal fallback
//       cannot recurse into it.
//     · THE DOSSIER HAS AN ADDRESS: /p/<pid>?issue=<key>, plus the shared card's
//       /p/<pid>?record=<pid>~<key> with its pid checked against the path.
//       person-file.js wraps PDXConsistency.openGap/closeGap once here, so every
//       existing tap pushes and pops that address for free.
//     · THE OLD SPELLINGS REDIRECT ONCE: #record= (receipt-cards.js) and the
//       legacy /?p=<pid> (person-file.js) location.replace onto the canonical
//       address — replace, not assign, so neither becomes a forward trap.
//     · AND THE CLOSE LEAVES THE WAY THE READER CAME: restore() prefers history.go
//       back to a same-origin referrer over assign('/'), so the × and Back agree.
//
//     WHY THE BUMP. person.html, person-file.js, profiles-full.js and index.html
//     are precached and all four changed; a warm v192 device would otherwise pair
//     a person.html with no flag against a person-file.js that reads it, the one
//     combination where every card address silently does nothing. netlify.toml
//     travels as a DEPLOY, not a precache entry — the rewrite resolves at the
//     edge, before this worker — and touching it forces that clean deploy.
//
//     WHAT THE BUMP CARRIES, WHICH IS NOT WHAT THIS PASS CHANGED. Renaming
//     SHELL_CACHE re-issues the WHOLE precache, so every SHELL_ASSETS entry
//     travels with v193: index.html, person.html, issue.html, spotlight.html,
//     ballot.html, app.css, mobile-polish.css, pdx-stability.js,
//     alignment-tool.js, issue-file.js, issue-file.css, pdx-issue-profile.js,
//     door1-workspace.js, stance-tree.js, door1-workspace.css,
//     pdx-issue-family.js, issue-colors.js, word-action.js, word-action.css,
//     issue-view.js, person-file.js, profiles-full.js, ballot-workspace.js and
//     ballot-workspace.css. share-links.js, receipt-cards.js, consistency.js and
//     hero-showcase.js are runtime-cached, and a rename does not throw the
//     runtime half away either (v182).
//
//     DID NOT MOVE. No floor, score, tier, mapping or Direction Match read. No
//     new key, no second score, no party metric, no new module on this shell.

// v194 - THE VOTER'S OWN FILE IS ITS OWN DOCUMENT.
//
//     Four addresses, none of them theirs: "Your File" was the hash #your-file,
//     an overlay on whatever page they stood on; "My Views" scrolled elsewhere
//     on that page; picks were /ballot; stars a third region. Two names, one
//     person — and TWO EDITORS of the same eight answers, over two stores that
//     both project into one alignment engine and could therefore disagree.
//
//     · ONE DOCUMENT, ONE FLAG. /me and /me/ rewrite to me.html, which declares
//       window.__PDX_ME_DOC first; me-desk.js returns at once without it, and
//       nothing sniffs location.pathname (three spellings, one document).
//     · SIX REGIONS, NOT FIVE PRODUCTS: identity, positions, stars, ballot
//       snapshot, saved evidence, jumps — each a QUERY (?tab=), not a segment.
//     · ONE EDITOR, TWO PRESENTATIONS. your-file.js grew inline(host): same
//       render(), same store, same two ids, mounted into the desk's Positions
//       region, with the click delegate extracted so there is one write path.
//     · EVERY DOOR POINTS AT THE ADDRESS — both account-menu controls, the Who
//       Represents Me row, the compare guide. #your-file still works as one
//       latched location.replace('/me') that returns false rather than opening.
//     · THE HOMEPAGE WALL IS A CARD over an inert <template>, the way the
//       Evidence Locker's workspace already was.
//
//     NO SCORE ON THE VOTER: no percentage, no grade, no party chip. Every
//     region states a COUNT, and the snapshot's denominator is the length of
//     the slate /ballot itself projects, not a literal.
//
//     WHY THE BUMP. index.html changed and is precached as '/'. Without a
//     rename a warm v193 device pairs a new index.html whose My Stances band is
//     a door against a cached my-stances.js with no mount for it, and a /me
//     address with no document. netlify.toml travels as a DEPLOY, not an entry.
//
//     WHAT THE BUMP CARRIES, WHICH IS NOT WHAT THIS PASS CHANGED. Renaming
//     SHELL_CACHE re-issues the WHOLE precache, so every SHELL_ASSETS entry
//     travels with v194: index.html, me.html, me-desk.js, me-desk.css,
//     person.html, issue.html, spotlight.html, ballot.html, app.css,
//     mobile-polish.css, pdx-stability.js, alignment-tool.js, issue-file.js,
//     issue-file.css, pdx-issue-profile.js, door1-workspace.js, stance-tree.js,
//     door1-workspace.css, pdx-issue-family.js, issue-colors.js, word-action.js,
//     word-action.css, issue-view.js, person-file.js, profiles-full.js,
//     ballot-workspace.js and ballot-workspace.css. your-file.js and
//     your-file.css stay OUT, pinned there by test-mobile-body-lock.mjs and
//     test-your-file.mjs; compare-hub.js, who-represents-me.js and my-stances.js
//     are runtime-cached, and a rename does not throw that half away (v182).
//
//     DID NOT MOVE. No roll, mapping, tier, floor or Direction Match figure; no
//     finance, Mandate, issue key, Utah ingest, sitemap entry or second ballot.

// v195 - THE DISTRICT VOICE SLOT ON /me.
//
//     District Voice — the residency-gated district board, the PUBLIC lane —
//     had no door on the voter's own desk. A reader's standing with it was
//     discoverable only by arriving at a seat file and reading the composer's
//     closed note, which is to say: only by being told "no" somewhere else.
//
//     · ONE REGION, THREE STANDINGS, AND THE DEFAULT IS THE WEAKEST. Signed out
//       says District Voice is for verified residents and offers the document's
//       existing sign-in. Signed in with no district we hold says so and offers
//       a LINK to where the saved ballot district is set — badge off, and no
//       language implying a board already exists for them. Verified names the
//       district out of the two fields already stored for that reader, turns the
//       badge on, and links to the board — or, where Voice has not opened in
//       their seat, says exactly that in a plain unlinked sentence rather than
//       promising an address that is not there.
//     · ONE OWNER, ASKED FOUR TIMES. district-voice.js is now on /me's critical
//       path because it holds the seat allow-list, the seat a saved location
//       names (its new seatForMe()), the board's address and the sentence that
//       frames what the board is. Region g asks it and decides nothing; the
//       alternative was a second copy of that allow-list on the desk.
//       district-voice.css is NOT loaded — the board's shapes stay on the board.
//     · THE SLOT IS NOT THE BOARD. No thread, no take, no poll, no count, no
//       composer, no feed of bills. It reads no formal-record module — /me
//       reaches no network at all — enters neither Direction Match, the formal
//       pattern, Your Match nor the ballot order, party-gates nothing, scores no
//       participation, and merges no store: pdx_your_file and pdx_my_stances are
//       still two stores and this region touches neither.
//
//     WHY THE BUMP. me.html, me-desk.js, me-desk.css and district-voice.js all
//     changed and all four are precached SHELL_ASSETS. Without a rename a warm
//     v194 device pairs a cached me-desk.js that paints six regions against a
//     cached me.html that does not load district-voice.js, so the region either
//     never appears or appears permanently unverified for a reader whose seat is
//     open. Nothing here is a new store, a new endpoint or a new migration.
//
//     WHAT THE BUMP CARRIES, WHICH IS NOT WHAT THIS PASS CHANGED. Renaming
//     SHELL_CACHE re-issues the WHOLE precache, so every SHELL_ASSETS entry
//     travels with v195 — index.html, person.html, issue.html, spotlight.html,
//     ballot.html, app.css and the rest of the list unchanged from v194.
//
//     DID NOT MOVE. No roll, mapping, tier, floor or Direction Match figure; no
//     finance, Mandate or issue key; no party metric; no second editor of the
//     eight answers and no second ballot.

// v196 - THE HOMEPAGE STOPS BEING A SECOND BALLOT BUILDER.
//
//     / was running a full ballot workspace of its own — a wall of contest
//     cards with "Add to my ballot", "Compare full race", party chips and a
//     "Review My Voting Team" door — and an eighty-card grid of every Issue
//     Spotlight underneath it. /ballot is the ballot workspace and the Spotlight
//     hub is the issue library, so the front page was a duplicate of both: two
//     places to pick contests, two grids of the same topics, and the reader had
//     to guess which one was the real one.
//
//     · THE WALL IS ONE BAND. #pdx-ballot-band is a title, the saved place (or
//       "Set where you vote"), and ONE primary anchor to /ballot. No candidate
//       card, no add-to-ballot, no party chip, no money tile, no Word vs Action,
//       no voting-team CTA. The old in-hub door card was removed rather than
//       left beside it, so #pdx-ballot-door still appears exactly once.
//     · THE GRID IS ONE STRIP. #pdx-issue-strip is six chips — four Utah this
//       cycle, two national — and an "All issues" link to the hub that already
//       exists at #all-spotlights. No new route, and the library is not deleted:
//       the sixty-card host ships hidden behind data-shub-ondemand and
//       spotlight-hub.js reveals it when asked, so it is not in the first paint.
//     · THE BAND DOES NOT WAIT ON THE ROSTER. Both bands are shell markup and
//       paint without any fetch, so the fixed "Loading the latest roster…"
//       spinner is no longer explaining a wait the reader is in: it retires
//       itself after a grace period. The ERROR pill is untouched — it is a true
//       report and carries Retry.
//
//     WHY THE BUMP. index.html, your-ballot.js, spotlight-hub.js,
//     door2-spine.js, firebase-boot.js and voter-hub-location.js all changed and
//     all six are precached SHELL_ASSETS. Without a rename a warm v195 device
//     pairs a cached index.html that ships no #your-ballot host against a cached
//     your-ballot.js that still builds one, or a new index.html whose
//     #all-spotlights is hidden against an old spotlight-hub.js that never
//     un-hides it — either way the reader gets a blank region or a second ballot
//     builder back. Nothing here is a new store, endpoint or migration.
//
//     WHAT THE BUMP CARRIES, WHICH IS NOT WHAT THIS PASS CHANGED. Renaming
//     SHELL_CACHE re-issues the WHOLE precache, so every SHELL_ASSETS entry
//     travels with v196 — ballot.html, me.html, person.html, issue.html,
//     spotlight.html, app.css, mobile-polish.css, pdx-stability.js,
//     door1-workspace.js, door1-workspace.css and the rest of the list, every
//     one of them unchanged from v195 and re-issued only because the bucket's
//     name moved.
//
//     DID NOT MOVE. /me, District Voice, the /ballot workspace internals, Who
//     Represents Me, the map; no scoring, Direction Match, finance or Mandate
//     figure; no issue key, no party metric and no second ballot.

// v197 - THE RAIL OUTRANKS THE ADDRESS IT ARRIVED ON.
//
//     Who Represents Me's "Work this seat" opens /ballot?seat=<key>, and the desk
//     honoured that key on EVERY paint rather than on arrival. A reader who came
//     in on ?seat=house got House, and then the whole left rail was dead: tapping
//     U.S. Senate, Governor or State House wrote the new seat and asked for a
//     repaint, and the repaint re-read the query and put House back. Arriving
//     with no query worked perfectly, which is the tell — the rail was never
//     broken, the address was outranking it on every paint.
//
//     · THE QUERY IS AN ARRIVAL KEY, NOT A STANDING INSTRUCTION. It chooses the
//       first seat and nothing after it. The seat the reader opens is held in
//       module state and read FIRST, so none of the five things that repaint this
//       desk — a pick, a location change, the roster landing, three settle
//       timers — can re-derive the open seat and throw their tap away.
//     · THE ADDRESS FOLLOWS THE OPEN SEAT. A seat change rewrites ?seat= to the
//       seat actually on screen, so the bar is right to read, share and reload.
//       With replaceState, never push: six seats of tapping leaves one history
//       entry and Back still means "the page I came from". A bare /ballot stays
//       bare — a wrong key is corrected, a missing one is not invented.
//     · ONE OPENER. The rail chips, "Next seat", door2-spine.js's in-page branch
//       and compare-hub.js's guided step all call pdxBallotWorkspaceOpen, so a
//       future arrival key cannot route around the fix. A sweep for the others
//       named in this bug found none: location.hash is read on this desk only for
//       the #my-stances jump, and no data-seat attribute reaches it.
//
//     WHY THE BUMP. ballot-workspace.js is a precached SHELL_ASSETS entry, so on
//     a warm v196 device the cached copy serves /ballot and the seat rail would
//     stay dead until that cache turned over — last on the devices that use the
//     app most. ballot.html is unchanged: it only mounts the desk.
//
//     WHAT THE BUMP CARRIES, WHICH IS NOT WHAT THIS PASS CHANGED. Renaming
//     SHELL_CACHE re-issues the WHOLE precache, so every SHELL_ASSETS entry
//     travels with v197 — index.html, ballot.html, me.html, person.html,
//     issue.html, spotlight.html, app.css, mobile-polish.css, pdx-stability.js,
//     ballot-workspace.css, door1-workspace.js, door1-workspace.css,
//     word-action.js, word-action.css, issue-file.js, issue-file.css,
//     issue-view.js, pdx-issue-family.js, alignment-tool.js, stance-tree.js,
//     issue-colors.js, race-sheet.js and the rest of the list, every one of them
//     unchanged from v196 and re-issued only because the bucket's name moved.
//
//     DID NOT MOVE. The pick store, the scores, party, Direction Match, the
//     official-ballot note, the honest "No other person on file" empty, and Who
//     Represents Me — whose "Work this seat" still lands on the seat it names,
//     because the arrival key still wins the first seat.

// v198 - THE HOMEPAGE STOPS REHEARSING, AND THE STANCE LIBRARY OPENS AS A DESK.
//
//     Two leftovers and a wall. A "This Cycle in Utah" card carried ＋ Add to
//     ballot, a second MY PROFILE band painted a loading line and rebuilt the
//     reader's file on a page that is not it, and two modules sold a tool one
//     tap away with an eyebrow, a title and a lede. The library's browse view
//     was every ISSUE_MAP key with a stance in one scroll: 117 cards, 3 rails.
//
//     · THE TOPIC CARDS LINK, THEY DO NOT MUTATE. Both ＋ Add to ballot buttons
//       are gone from #hot-topics; View Candidates, Work My Ballot and Key Dates
//       are untouched, already anchors to #voter-hub, /ballot and #key-dates.
//     · ONE PROFILE, AT ITS ADDRESS. The #my-profile region, its stylesheets, its
//       script tag and the drawer row that pointed at it are off /. my-profile.js
//       still ships and still publishes window.PDXProfile; nothing on / mounts
//       it, so nothing on / loads a profile. The file is /me.
//     · THE BILLBOARDS ARE ONE LINE EACH. #my-stances is "Your file → /me" over
//       its <template>, #stance-library is "Browse issues →" over the body the
//       module paints, #issue-compare is its mount and takes padding only once
//       #ic-body fills. Every opener and both hashes still work.
//     · THE LIBRARY IS SHELVES. First paint: the search box, ONE chip row
//       (Shelves · All issues · the thirteen Core National Issues · Hot), a Hot
//       shelf open over thirteen folded <details> — heading, count, four preview
//       cards, "Show all N in this bundle" — so 54 cards, not 117. The flat list
//       stays behind "All issues"; a query answers flat. Chips and rails read
//       issue-colors.js as a bill letterhead does; counts stay "N on record".
//
//     WHY THE BUMP. index.html and stance-library.js are both precached, so a
//     warm v197 device would pair a cached homepage that still ships the
//     #my-profile band with a page that no longer loads my-profile.js, or the new
//     header with a module that paints the old wall into it.
//
//     WHAT THE BUMP CARRIES, WHICH IS NOT WHAT THIS PASS CHANGED. Renaming
//     SHELL_CACHE re-issues the WHOLE precache, so every SHELL_ASSETS entry
//     travels with v198 — ballot.html, me.html, person.html, issue.html,
//     spotlight.html, app.css, mobile-polish.css, pdx-stability.js,
//     door1-workspace.js, door1-workspace.css, word-action.js, word-action.css,
//     issue-file.js, issue-file.css, issue-view.js, pdx-issue-profile.js,
//     pdx-issue-family.js, stance-tree.js, alignment-tool.js, issue-colors.js,
//     race-sheet.js and the rest — unchanged, re-issued only because the bucket's
//     name moved. netlify.toml is not cached and did not change.
//
//     DID NOT MOVE. No score, party rank, Direction Match, WVA change, new issue
//     key or second issue index URL; my-profile.js and my-profile.css stay in the
//     tree, My Stances stays behind its template, no person file entered the grid.

// v199 - THE HOMEPAGE STOPS HOSTING THE LIBRARY AND THE LOCKER. TWO ADDRESSES.
//
//     / was the venue for two full workspaces: the Stance Library's whole desk
//     and the Evidence Locker's 388-line template, in one scroll, with no
//     address for either — every "browse issues" was a hash on the front page.
//
//     · TWO ROOMS, TWO DOCUMENTS. /stances and /stances/ rewrite to
//       stances.html, THE SEVENTH SHELL; /evidence and /evidence/ to
//       evidence.html, THE EIGHTH. Four exact rules, no wildcard: inside either
//       room the view is a query (?issue, ?pols, ?search, ?bill), never a
//       segment. /locker is a 301 to /evidence — an alias, not a second 200.
//     · THE HOMEPAGE IS DOORS. #stance-library is a heading over a link and
//       #evidence-locker a count over a link; the locker's <template>, the
//       library's body host, the #all-spotlights shelf, stance-library.js,
//       spotlight-hub.js, stance-library.css and app-2.css are all off /. First
//       paint there is zero stance cards and zero receipt cards.
//     · THE ENGINES ARE SHARED, NOT COPIED. stance-library.js, spotlight-hub.js
//       and evidence-locker.js are the files the homepage used, loaded the way
//       ballot.html loads ballot-workspace.js. evidence-locker.js still ships on
//       '/' because four surfaces read its counts; with no template to mount it
//       navigates to /evidence with the filters asked for. PDXStanceLibrary.open()
//       and PDXSpotlightHub.focus() survive as shims resolving to
//       /stances?issue=<key>. Back works: location.assign, never replaceState.
//
//     WHY THE BUMP. index.html shrank ~1,100 lines, evidence-locker.js learned
//     to navigate, stances.html and evidence.html are new — and index.html,
//     stance-library.js, stance-library.css and app-2.css are precached. Without
//     a rename a warm v198 device pairs a cached homepage that still ships the
//     locker template against engines that expect neither, and the reader taps a
//     door and lands nowhere. SUB_SHELL_BANNER_RE learned the two new banners.
//
//     WHAT THE BUMP CARRIES, WHICH IS NOT WHAT THIS PASS CHANGED. Renaming
//     SHELL_CACHE re-issues the WHOLE precache, so every SHELL_ASSETS entry
//     travels with v199 — index.html, person.html, issue.html, spotlight.html,
//     ballot.html, me.html, me-desk.js, me-desk.css, app.css, mobile-polish.css,
//     pdx-stability.js, door1-workspace.js, door1-workspace.css, word-action.js,
//     word-action.css, issue-file.js, issue-file.css, issue-view.js,
//     pdx-issue-profile.js, pdx-issue-family.js, stance-tree.js,
//     alignment-tool.js, issue-colors.js, race-sheet.js and the rest — re-issued
//     only because the bucket's name moved. Each module is named beside its
//     stylesheet because the pairs travel or they do not. netlify.toml is not
//     cached; it changed, and the edge reads it directly.
//
//     DID NOT MOVE. No score, party sort, Direction Match or Word-vs-Action
//     change, no new issue key, no third issue page, no receipt merged into a
//     stance card, and /me and /ballot stay out of the sitemap.

// v200 - /evidence PAINTS ITS RECEIPTS. THE BOOT STOPS ASSUMING THE HOMEPAGE.
//
//     v199 gave the locker its own address and the room came up empty: chrome,
//     filters, "Loading evidence… 88/88" and six skeleton cards that never became
//     receipts. Two faults of one shape — code lifted onto a new shell still
//     reaching for what only '/' defines.
//     · firebase-boot.js READ A HOMEPAGE VARIABLE BY NAME. The deferred-
//       DOMContentLoaded block index.html, person.html, issue.html and me.html
//       each carry declares `_originalAddEventListener` and `_checkAndTrigger`.
//       evidence.html does not carry it and these were BARE reads, so the first
//       threw a ReferenceError at top level, above auth.onAuthStateChanged: the
//       document never signed in anonymously and never fetched the roster.
//       Both now resolve at CALL time and fall back: to document's own
//       addEventListener (on an unpatched shell that IS the undeferred one) and
//       to nothing when there is no queue. A patched shell is unchanged.
//     · THE SPINNER CAME DOWN AFTER THE TWO WIDEST RENDER CALLS. stance-
//       helpers.js's People's Mandate chip calls window._pdxMandateForIssue
//       unguarded and only index.html defines it, so it threw inside
//       _cardHtml, inside _renderDiscovery, inside the locker's finish() —
//       after the _build() try/catch and before the line hiding the status. The
//       receipts were built and in memory while the page said they were still
//       coming. evidence.html now stubs that read the way person.html and
//       issue.html already do, and finish() hides the spinner FIRST, wraps
//       every surface after it, and states the count it could not draw. A
//       finished load shows receipts or says "0 receipts on file" and cannot
//       sit on skeletons. _mount() also adopts a workspace already open in its
//       own section instead of demanding a <template>.
//     · NO SCORING EXPLAINER IN THE ROOM. The control offering to explain how
//       the three strength badges are graded came off /evidence: it opened a
//       homepage modal that is not there, and the dots are a coverage label,
//       not a number. The dots stay; nothing on the page calls them a score.
//
//     WHY THE BUMP. firebase-boot.js, evidence.html and evidence-locker.js are
//     precached and the first loads on six shells: a warm v199 device would go
//     on serving the boot that throws.
//
//     WHAT THE BUMP CARRIES, NOT WHAT THIS PASS CHANGED. Renaming SHELL_CACHE re-issues
//     the WHOLE precache, so every SHELL_ASSETS entry travels with v200 — index.html,
//     stances.html, app.css, mobile-polish.css, pdx-stability.js, door1-workspace.js,
//     door1-workspace.css, word-action.js, word-action.css, issue-file.js, issue-file.css,
//     issue-view.js, pdx-issue-profile.js, pdx-issue-family.js, alignment-tool.js,
//     stance-tree.js and issue-colors.js among them — only because the bucket's name
//     moved. No address moved with it, so netlify.toml is exactly as v199 left it.
//
//     DID NOT MOVE. No locker data, no score, no party sort, no Direction Match
//     or Word-vs-Action change, and /stances is untouched.

// v201 - THE EVIDENCE LOCKER ADMITS RECEIPTS, NOT HORSERACE CLIPS.
//
//     /evidence was carrying cards that are not evidence: Ed Gallrein ·
//     "Gallrein Leads in KY-04 Polling Ahead of General Election" · tagged 💰
//     Taxes & Economy / Protect American Jobs · RealClearPolling horserace copy
//     for a body · "No public source link recorded for this item." Campaign
//     coverage: no formal act, no cited stance, an issue off the politician's file.
//     · ONE ADMISSION GATE, ONE FUNCTION. evidence-locker.js decides what counts
//       as a receipt in _evAdmit(), published as window.PDXEvidenceAdmit for any
//       ingest that feeds the drawer. Grid, featured and recent lanes, filters,
//       counts and modal all go through it: the gate runs inside _build(), so a
//       refused item never enters the index. ADMIT needs all three: an admitted
//       KIND (floor video, committee video, official statement, bill / roll call,
//       signed letter, amicus, sponsorship, FEC / state finance filing, or a
//       quote with a working citation URL); an ISSUE the item's OWN TEXT
//       addresses, read through the same ISSUE_MAP vocabulary the app already
//       uses; and a public http(s) SOURCE URL. REFUSED: polling / horserace /
//       fundraising totals as the body, a recap that neither quotes the person
//       nor points at an official record, an empty source URL, and an issue tag
//       the item's own text cannot justify.
//     · A REFUSAL IS NOT A DELETE. No row is removed from any database here; the
//       gate keeps a refused item off the face and leaves the ledger — who, what,
//       which rule — on window._pdxEvidenceRefused, so dropping or recategorizing
//       the Gallrein row stays a curator's call, not a side effect of a render.
//     · "NO PUBLIC SOURCE LINK RECORDED" LEFT THE FACE: a card that would say it
//       is refused, and the line came out of the modal. Rule 3 asks whether a
//       citation was RECORDED, not which field it landed in — most of the curated
//       news layer wrote its citation as a link inside the body, so the gate
//       reads media.url, source.url and the body link, and opens what it found.
//
//     WHY THE BUMP. evidence-locker.js is precached, so a warm v200 device would
//     go on rendering the refused cards from its own cache.
//
//     WHAT THE BUMP CARRIES, NOT WHAT THIS PASS CHANGED. Renaming SHELL_CACHE
//     re-issues the WHOLE precache, so every SHELL_ASSETS entry travels with
//     v201 — index.html, evidence.html, stances.html, firebase-boot.js, app.css,
//     mobile-polish.css, pdx-stability.js, door1-workspace.js,
//     door1-workspace.css, word-action.js, word-action.css, issue-file.js,
//     issue-file.css, issue-view.js, pdx-issue-profile.js, pdx-issue-family.js,
//     alignment-tool.js, stance-tree.js and issue-colors.js among them — only
//     because the bucket's name moved, so netlify.toml is as v200 left it.
//
//     DID NOT MOVE. No new score, no strength grade rewritten (grading still
//     reads the same `url` field it always did), no Direction Match or
//     Word-vs-Action change, no party sort, and /stances and its shelves are
//     untouched.

// v202 - THE ISSUE FILE OPENS ON THE PROVISIONS, AND EVERY ROW SAYS WHY.
//
//     /i/<key> on a phone opened on its own letterhead — chip, scope sentence,
//     inventory, clip note, "How this issue was tested" with its four rows, the
//     two jumps, the district room — and the mapped-measure list, which is what
//     the address is for, began past the second swipe. The rows themselves
//     printed a number, a title and a label and said nothing at all about why
//     the bill sits on this issue.
//     · THE FIRST SCREEN IS THE RECORD. issue-file.js's letterhead is now two
//       sibling wrappers — .pdxif-hid (identity: chip, scope, counts, clip) and
//       .pdxif-htail (elaboration: the process block, the jumps, the district
//       room) — in the same order, with the same markup, and `display: contents`
//       above the phone breakpoint so nothing changes there. issue-file.css's
//       new max-width:480 block makes the scroller a column and orders it
//       identity → record → elaboration, and orders the ledger's own children so
//       the measures follow the scope line. Nothing is hidden: the member
//       patterns, the slice chips and the census move BELOW the bills, which is
//       the work order's rule about what folds.
//     · EVERY MAPPED MEASURE ROW CARRIES A WHY. door1-workspace.js carries the
//       curator's rationale for THIS key onto the folded measure face and prints
//       it under the lane badge, cleaned by receipt-cards.js's one reader
//       sentence (window._pdxReaderRationale, the same function the bill file
//       takes) and cut on a sentence boundary at two sentences. It is a prefix of
//       what the curator wrote, never a summary. An empty or wholly-internal
//       rationale prints "Mapped to this issue; rationale not written yet".
//     · THE ROW IS THE DOOR. A tap on the row's own space opens the bill file
//       through the number's existing opener; a tap on one of the row's three
//       controls is still that control's tap. The why-line is a <span> and the
//       <li> takes no role, no tabindex and no accessible name, so nothing
//       interactive is nested inside anything interactive.
//
//     WHY THE BUMP. issue-file.js, issue-file.css, door1-workspace.js and
//     door1-workspace.css are all precached, so a warm v201 device would go on
//     serving the letterhead-first panel and the why-less rows from its own
//     cache.
//
//     WHAT THE BUMP CARRIES, NOT WHAT THIS PASS CHANGED. Renaming SHELL_CACHE
//     re-issues the WHOLE precache, so every SHELL_ASSETS entry travels with
//     v202 — index.html, evidence.html, stances.html, firebase-boot.js, app.css,
//     mobile-polish.css, pdx-stability.js, door1-workspace.js,
//     door1-workspace.css, word-action.js, word-action.css, issue-file.js,
//     issue-file.css, issue-view.js, pdx-issue-profile.js, pdx-issue-family.js,
//     alignment-tool.js, stance-tree.js and issue-colors.js among them — only
//     because the bucket's name moved, so netlify.toml is as v201 left it.
//
//     DID NOT MOVE. No new score, no WVA or Direction Match change, no party
//     sort, no new issue key, no rationale invented — the why-line prints the
//     mapping's own field or says it is not written — and desktop /i/<key> is
//     byte-identical apart from the two wrappers the phone rules need.

// v203 - THE COURTS AND THE READER'S OWN DESK LEAVE THE HOMEPAGE.
//
//     The front page was hosting two rooms that were not its job. The whole
//     third branch sat in #judicial-lane — a page head, the retention questions
//     resolved for the reader's location, and beneath them the complete Utah
//     courts archive, every judge on file by court under an
//     "ARCHIVE · UTAH COURTS · NOT A BALLOT" banner — and the reader's research
//     desk sat in two places at once, #evidence-for-my-vote and #my-saved, both
//     reading one store, together about 1,700 lines of four-tab workspace and
//     ballot cross-reference that were tallest for a visitor who had saved
//     nothing.
//     · THE COURTS ARE A DOCUMENT NOW. courts.html is THE NINTH SHELL, 22 KB,
//       served at /courts and /courts/ by two new exact 200 rewrites, and it
//       prints two labelled regions so they cannot be read as one list:
//       A · On your ballot (only what the resolver can defend for the location
//       saved in this browser) and B · Archive (every record on file, stating
//       that a listing is not a claim about anybody's ballot). The fail-closed
//       geography is unchanged — the district, juvenile and justice courts have
//       no map, so the archive names every judge on them while region A names
//       nobody as the reader's, and the honest "no judicial district map"
//       sentence is still the resolver's own.
//     · THE HOMEPAGE KEEPS A DOOR. judicial-ballot.js gained a courts mode and
//       a card: #judicial-lane now holds #jr-card, which prints the COUNT of
//       resolved retention questions for this location and "Open courts →", or
//       says a location is not set. No name list is in the first paint.
//     · THE DESK IS ONE REGION OF /me. me-desk.js region e now groups receipts,
//       issues & spotlights and the politicians a reader follows, with counts,
//       and honours the ?tag= the Eye's gesture arrives with. #my-saved kept its
//       id on the homepage and holds one card — a count and "Open my workspace
//       →". A zero count says so in one sentence.
//
//     WHY THE BUMP, AND THE FILES THAT MOVED. index.html, judicial-ballot.js,
//     judicial-retention.css, me-desk.js and me-desk.css are all precached, and
//     courts.html is NEW ON SHELL_ASSETS. A warm v202 device would otherwise go
//     on serving the homepage that still carries the judge list and the
//     four-tab workspace, and would have no copy of the ninth shell at all.
//     COURTS_NAV_RE (/^\/courts\/?$/) and a seventh offline fallback branch are
//     added on exactly the terms the other six are written on, LAST so none of
//     /p/, /i/, /issue/, /ballot, /stances or /evidence can be intercepted;
//     SUB_SHELL_BANNER_RE gained `courts` and NINTH so no other address can be
//     served the courts body and /courts cannot be served a homepage.
//
//     DID NOT MOVE. No new score, no WVA or Direction Match change, no party
//     sort. Nothing became a grade on a judge and PolitiDex still takes no
//     position on retention; "no JPEC report on file" and the Hagen-class "no
//     longer on the court" line are the same sentences in the same words. No
//     store was touched: every saved receipt, note, tag and followed politician
//     is where it was, and no per-judge address was minted — /courts is in the
//     sitemap, the judges on it are not, because a judge is a person and a
//     person's address is /p/<pid> behind the same publication floor.

// v204 - THE DESK BECOMES A SNAPSHOT, THE ARCHIVE BECOMES A LIST WITH A MAP,
//     AND THE ACCOUNT CHIP BECOMES ONE CONTROL. v203 moved two rooms off the
//     homepage; this is the polish on those two, and all of it is subtraction.
//     · /me's POSITIONS REGION WAS AN EIGHT-WIDE FORM — a fixed octet of
//       Support / Oppose / Mixed / Not sure, painted whether the reader had
//       answered anything or not, so the desk read as a survey they owed. It is
//       a SNAPSHOT now: the keys they have set, as chips carrying the side they
//       chose, six on the face with "N more" behind one door; or, at zero,
//       three starter chips from the alignment tool's own quick picks and a
//       line pointing at My Stances. The editor is not duplicated — "Set all
//       issues →" mounts your-file.js's own eight-row editor into the host it
//       always used. Positions stay compare-input only.
//     · EVERY ISSUE CHIP ON /me READS PDXIssueColors the way a bill letterhead
//       does (data-ic + --pdx-ic), which is why me.html gained issue-colors.js
//       after issue-map.js, where the core-issue fallback lives; a key with no
//       colour on file stays unthemed steel.
//     · THE ACCOUNT CHIP IS ONE LINK. The nav carried four controls onto /me —
//       two widths times two labels, "Your file" and "My Views" — behind a CSS
//       hover panel. Four doors to one room is three too many, so the panel is
//       gone: the avatar, the name and "My Account" are one <a href="/me"> at
//       each width, and Log Out moved onto the desk. The mobile sheet keeps its
//       Logout row.
//     · REGION B AT /courts IS FILTERABLE. A hundred and twenty-six names in
//       one scroll became a chip row — All courts, Supreme, Appeals, District,
//       Juvenile, Justice, each with its count — plus the eight judicial
//       district numbers, printed only for the two trial courts the divisions
//       apply to and only where judges sit. It opens on whichever court
//       outnumbers all the others together (District, 78 of 126) by a
//       comparison rather than a hard-coded choice, and the hiding is CSS
//       against one attribute on the region root, so the pressed state and the
//       list agree before a script runs.
//
//     WHY THE BUMP. me.html is precached and gained a script tag; me-desk.js,
//     me-desk.css, judicial-ballot.js, judicial-retention.css and index.html
//     are precached and all changed, so a warm v203 device would keep painting
//     the eight-issue form from a stylesheet with no rules for it, and an
//     unfilterable archive from a shell holding the chips' CSS. compare-hub.js
//     is a runtime entry: its chip change lands a visit later, not a 741 KB
//     install.
//
//     DID NOT MOVE. No new address, no per-judge URL, /me still out of the
//     sitemap as an account surface; no new score, no WVA or Direction Match
//     change, no party sort, no new issue key. A region B chip filters the LIST
//     and resolves nothing: region A is still the only surface here that says
//     anything about this reader, the trial courts still name nobody as their
//     judge, and no store was touched.

// v205 - THE DENOMINATOR BECOMES THE VOCABULARY, THE DISTRICT BECOMES EVERY
//     DISTRICT, AND THE BALLOT ROW LEADS WITH WHOEVER HOLDS THE SEAT. Three
//     things /me taught wrong — a number and two names it had no right to — all
//     three fixed by reading a list somebody else already owns.
//     · "2 OF 8 ON FILE" IS GONE, AND SO IS THE OCTET BEHIND IT. Positions are
//       held against the issue register, not a starter set, so your-file.js
//       derives its rows from ISSUE_MAP grouped by the CORE_NATIONAL_ISSUES
//       families — 121 keys in 13 groups — memoized only once ISSUE_MAP has
//       actually parsed, with the eight slugs it shipped with kept as a floor
//       for a shell where it never does. A hundred-odd rows is a form nobody
//       finishes if you paint it flat, so each family is one collapsed
//       <details> carrying its own "n of m set", opened when it holds an
//       answer. /me's caption is "N of <vocabulary> set", the denominator read
//       off PDXYourFile.KEYS and never written down. Storage stopped gating on
//       membership at the same time and gates on slug SHAPE instead, with the
//       pull reconciler unioning both sides' keys — so a laptop deriving a
//       shorter list can no longer delete an answer a phone really recorded.
//     · REGION A LISTS EVERY DISTRICT THIS LOCATION RESOLVES. It printed
//       "Davis County, Utah · District 2" — one unlabelled number for a voter
//       who sits in a U.S. House district AND a State Senate district AND a
//       State House district AND a county AND a municipality at once, without
//       saying which of them that number was. It is a labelled list now, from
//       pdxRepsForMe()'s own levels plus the reader's saved fields, fail-closed
//       row by row: a row with nothing behind it says "not on file", borrows no
//       number from the row above and invents none. The judicial row appears
//       only where PDXJudicial is on the document, which on /me it is not.
//     · THE BALLOT SNAPSHOT NAMES THE INCUMBENT FIRST. Six rows reading "No
//       pick" was a to-do list from a desk that already knew who is in most of
//       those chairs. Each row leads with pdxSeatHolders(seat)'s own answer now
//       — linked to /p/<pid>, both senators where a seat has two — or with "No
//       officeholder on file", never a guess. The reader's pick sits under it
//       behind a "Your pick:" label, printed even when it names the incumbent.
//
//     WHY THE BUMP. me.html, me-desk.js, me-desk.css and index.html are
//     precached and all four changed. A warm v204 device would otherwise paint
//     an unlabelled "District 2", "No pick" over an incumbent it could have
//     named, and an eight-key caption under a setter offering 121.
//     your-file.js, your-file.css and who-represents-me.js are runtime entries
//     and land a visit later.
//
//     DID NOT MOVE. No new room, address, issue key, score or party sort; WVA
//     and Direction Match untouched. No challenger is pulled onto /me — the
//     field is still Door 2's — region d still cannot make a pick, and no store
//     schema changed: the same answers under the same per-account key, now
//     readable against a wider list.

// v206 - /me NAMES THE OFFICEHOLDERS IT ALREADY HELD, AND A BLANK SAYS WHICH
//     THING IS MISSING. A Davis County reader read "No officeholder on file" on
//     all six ballot rows while Who Represents Me named their senators and
//     governor from the same saved location. One resolver, one location, two
//     answers.
//     · THE ROSTER IS WHICHEVER INDEX THE DOCUMENT CARRIES. voter-hub-location
//       read window.CMP_DATA, and only that global, for every roster question it
//       asks. cmp-data.js is not on /me and me.html gates its whole
//       PROFILES-into-CMP_DATA merge on `typeof CMP_DATA !== 'undefined'`, so
//       the global is never created there: roster size zero, no statewide walk,
//       no pid on any level, six blanks over three people with full files at
//       /p/curtis, /p/lee and /p/cox. The file now asks once, in one place,
//       which people index is here — the bundle where a shell loads it, the live
//       Firestore roster in window.PROFILES where none does — and walks that.
//       Same walk, same records, same single owner of "who holds this seat".
//     · A COLD ROSTER IS A WAIT, NOT AN ABSENCE. /me's roster is a Firestore
//       round trip, so every first paint was the empty state. pdxSeatHolders
//       carries rosterCold on every reply, region d prints "Still loading
//       seats…" until it lands, and it subscribes to pdxRosterReady so the
//       arrival repaints instead of leaving the cold read up for the visit.
//       Three states, three sentences: loading, nobody on file, the names.
//     · "NEEDS A DISTRICT MAP" IS NOT "NOT ON FILE". State Senate and State
//       House read "not on file" directly under a U.S. House district that had
//       resolved, which reads as the app losing a district it never drew. Those
//       rows name the missing map now, and none of the three shares a string
//       with region d's "No officeholder on file".
//
//     WHY THE BUMP. me-desk.js, me-desk.css and me.html are precached and the
//     first two changed. A warm v205 device pairs the old desk with the new
//     resolver: six "No officeholder on file" rows, no loading state, and no
//     rule for the .me-holds--wait span. voter-hub-location.js is a runtime
//     entry and lands a visit later.
//
//     DID NOT MOVE. No shapefile, no district geometry and no invented district
//     number — an unresolved state legislative line still resolves nobody. No
//     second seat table: the desk asks pdxSeatHolders and classifies no office
//     itself. The 121 denominator, the chip cap, "Set all issues", the account
//     chip and the /courts filters are untouched. No new score: WVA and
//     Direction Match are exactly as they were, no consistency ranking runs and
//     no party sort moved, and no store schema changed.

// v208 - AN AUTH RESTORE STOPS LOOKING LIKE A LOGOUT, AND STOPS FREEZING THE TAB
//
//     REPORTED. Signing in with Google, or returning to / with a live session,
//     put "Page Unresponsive" on screen; after /me → Home the bar showed JOIN
//     THE PEOPLE for a long beat before the chip; a second Google tap printed
//     "auth/cancelled-popup-request" in the modal. One shape behind all three:
//     the app treated not-knowing-yet as an answer. Firebase calls every
//     onAuthStateChanged subscriber synchronously and this app has about a
//     dozen, so one sign-in ran the roster warm, the account pull, the local
//     rehydrate, the streams and the gates back to back with no chance to paint
//     — firebase-boot.js now owns ONE real listener and fans out to subscribers
//     a task each. "Unknown" and "signed out" were both null, and the pre-SDK
//     stub in each shell handed cb(null) to every registration during parse, so
//     the chrome painted the CTA over a live member on every load — the stub
//     queues now, window.PDXAuth publishes a third state, and the bar paints a
//     quiet "Checking account…", the reader's own chip disabled, or the CTA once
//     Firebase has said nobody is signed in. And signInWithPopup kills any popup
//     already open and rejects the first call, so one in-flight promise is the
//     lock, the button is disabled until it settles, and no auth/* code reaches
//     a reader.
//
//     WHY THE BUMP. Five precached shells changed — index.html ('/'), me.html,
//     person.html, issue.html and evidence.html — each carrying the stub that
//     was answering "signed out" during parse, and index.html also carrying the
//     nav slot markup that was the CTA in the page's first frame and is now the
//     'unknown' pill. firebase-boot.js and compare-hub.js are stale-while-
//     revalidate RUNTIME entries, not precached, so a warm device can pair the
//     new shells with the previous copy of either for one navigation. That is
//     why the stub self-heals instead of trusting the boot file to drain its
//     queue: whatever is still queued after five seconds is flushed with null,
//     which is the behaviour the reader had before this pass, and the refresh
//     after it has the whole fix.
//
//     DID NOT MOVE. No new provider, no password-reset change, no CD shapefile.
//     Scores, /me geography, the district maps, the 121 denominator and /courts
//     are untouched; no score, party read, issue key or store schema changed,
//     and no Direction Match read, formal-record brief or record-ledger figure
//     is touched — the record is painted from the same data by the same
//     functions, and every Firestore read is the same read with the same guards.
//     Only WHEN it runs is different.
// v209 - NO DEFAULT STATE, AND /me PRINTS THE DISTRICTS THE HOME CARD RESOLVED
//
//     REPORTED. A signed-out visitor was told "You are set to Utah" over a band
//     reading "3 of 6 seats resolved" — a place nobody had chosen. And a reader
//     whose home card already named U.S. House District 2, State Senate
//     District 6 and State House District 15 opened /me to find District 2 on
//     the account block, "needs a district map" on both state chambers, and no
//     names on either. Two causes, one shape: the app answered a question the
//     reader had not answered. detectVoterLocation() ran at module load in
//     voter-hub-location.js and wrote an IP-derived state straight through
//     saveVoterLocation(), which is the flag every surface reads as "this reader
//     told us where they vote"; and the curated ballot resolves its area through
//     _krCurrentLocationId(), which ends `_krInferLocation() || 'davis'`, so a
//     state-only record was handed Davis County's three districts as its own.
//     Load-time detection is gone, the Detect button stays because a tap is
//     consent, a saved record is read back only when it carries the provenance
//     stamp saveVoterLocation() now writes, and the resolver's curated reads are
//     gated on a real area match. The asymmetry was the second half:
//     ballot-breakdown.js is not on /me, so the numbers the home card computes
//     existed nowhere /me could read them. The walk that holds those tables now
//     persists what it resolved — district and officeholder per chamber, keyed
//     to the place it resolved them for — into the same location record, and the
//     resolver reads it back as a fallback. /me asks the same pdxRepsForMe() and
//     gets the same three numbers and the same three pids, without 407 KB.
//
//     WHY THE BUMP. Two precached shells changed, index.html and me.html, and
//     two precached scripts with them: voter-hub-location.js (the store, the
//     resolver, the removed detector) and me-desk.js (the district rows and the
//     location control). A warm device pairs a cached shell with a revalidated
//     script, so the halves must be able to disagree for one navigation without
//     lying: an old me-desk.js reads `resolved` as a field it does not know and
//     falls through to the behaviour it has today, and a new me-desk.js against
//     a record with no `resolved` key prints the same "needs a district map".
//
//     MIGRATION COST, STATED PLAINLY. Provenance is new, so records already in
//     browsers carry no stamp and are read by shape. A record holding a
//     district, a map selection, or a city differing from its county was a
//     reader's own gesture and is still honoured. A record holding nothing but a
//     state — or a city equal to its county, which is what the reverse geocoder
//     wrote — is what the detector left behind and is no longer read. Those
//     readers are asked to set their location once.
//
//     DID NOT MOVE. No new shapefile and no new district geometry. The auth
//     unknown state from v208, every score, the 121 denominator and /courts are
//     untouched; no score, party read, issue key or roster field changed, and no
//     Direction Match read, formal-record brief or record-ledger figure is
//     touched.
// v210 - ONE LOCATION SETTER, AT THE TOP OF WHO REPRESENTS ME, AND A SIGN-IN
//        THAT STOPS PAYING FOR SESSIONS THAT ARE ALREADY OVER
//
//     REPORTED. The homepage had stopped inventing Utah, but the Detect /
//     Change-on-map card still sat two sections below the band that asks who
//     represents you. And a sign-in was still slow: a hitch, or a long beat.
//
//     THE CARD. There were three location setters on '/', not two: the band's
//     cold CTAs, the Voter Hub's .pm-location-bar, and the one ballot-breakdown
//     painted in the Relevant-to-Me empty state, each with its own Detect and
//     map button. There is one, #wrm-locbar atop #who-represents-me, two faces:
//     three doors (Detect, Change on map, Set my location) until there is
//     something to change, one (Change location) after. Which face is
//     voter-hub-location.js's call, because whether a location is stamped is
//     that file's question and two owners would be two answers. The six
//     controls that used to open their own pickers — four in the districts
//     strip, one on the ballot band, one in the empty state — route through
//     window._pdxGoSetLocation; pdxFindMyReps lands on the setter with no
//     location and on the seats with one.
//
//     THE SIGN-IN. The v208 bus is unchanged in shape — one job per task, idle
//     callback with a timer backstop — and the chip was never the delay: it
//     paints on the auth event's own task, measured at 0 ms. The cost was
//     count. A cold visit ending in one Google tap is THREE announcements
//     (Firebase says nobody, our own anonymous session lands, the account
//     arrives), each queuing a full fan-out into one FIFO: 29 jobs, 14 handing
//     a subscriber a user a later announcement had replaced, the member's own
//     data job #20 at ~2520 ms. Jobs now carry the announcement that queued
//     them, a new one retires the old queue, and the pump drops stale jobs in
//     one pass instead of a task each. Same sequence: 10 jobs, 20 dropped, 0
//     deliveries of a retired session, the member's data first at 120 ms.
//
//     WHY THE BUMP. index.html and me.html both ship precached, and three
//     precached scripts changed under them: who-represents-me.js,
//     voter-hub-location.js and firebase-boot.js, which me.html loads too. The
//     halves degrade rather than lie: an old script finds #wrm-locbar and
//     leaves it on its static empty face, a new one falls back to the section.
//
//     MIGRATION COST. None to any stored record: no location, provenance stamp
//     or resolved district is rewritten or re-asked, and a reader who had set
//     Davis still opens to Davis.
//
//     DID NOT MOVE. No default state, the provenance stamp, /me's 2/6/15
//     memory, every score, the 121 denominator, /courts and the archive-by-
//     chamber list are untouched; no new persistence and no new auth provider.
//     No score, party read, issue key or roster field changed, and no
//     Direction Match read or record-ledger figure moved.
// v211 - MANDATE, DISTRICT VOICE AND FOLLOW THE MONEY EACH GET A DOCUMENT
//
//     THE THREE NEW SHELLS. /mandate (mandate.html, the tenth), /voice (voice.html,
//     the eleventh) and /money (money.html, the twelfth), each an inner shell in the
//     shape /me and /courts already established: its own HTML, its own scoped sheet,
//     the same PDXAuth queue stub, the same top bar, the same account chip — and
//     none of the homepage's 2 MB of hero, Door 1 work layer, Evidence Locker
//     template, Who-Represents-Me card, ballot workspace or ballot-breakdown.js.
//
//     WHY THE BUMP. Nothing precached changed its meaning, but three documents and
//     seven assets are new to the shell list — mandate.html, voice.html, money.html,
//     shell-chrome.css, shell-account-chip.js, mandate-lane.js, mandate-lane.css,
//     voice-room.js, money-room.js, money-lane.css — and a v210 shell cache has no
//     copy of any of them, so it would have answered /mandate cold and offline not
//     at all. index.html changed too: the mandate lane's markup and its five inline
//     script blocks left it for mandate-lane.js, and the nav, footer and in-page
//     doors that said #agenda or #follow-the-money now say /mandate and /money.
//     MIGRATION COST: none. No stored record migrates, and old fragments keep
//     working — index.html forwards an inbound #agenda or #follow-the-money to the
//     new document in one replaceState hop, so a bookmark does not land on a retired
//     layer.
//
//     DID NOT MOVE. No default location, no score, no party sort, no second grade
//     and no Direction Match on any of the three; the money lane prints amounts,
//     composition and coverage and no 0-100. voter-hub-location.js is untouched —
//     still the one store that says where the reader is, read by all three and
//     written by none, which is why /voice says it cannot place you rather than
//     inventing a place. Sitemap, robots.txt and canonicals untouched, /me stays
//     /me, no issue key, mapping or ingest moved.
// v212 - ONE ORIGIN, AND THE THREE NEW ROOMS GET ADVERTISED
//
//     THE PASS v211 DEFERRED. That entry closes by noting sitemap, robots.txt and
//     canonicals were left untouched; the three shells' own harnesses say the same
//     in their own words ("advertising the three new addresses is its own pass").
//     This is that pass. /mandate, /voice and /money are now three <loc> lines in
//     sitemap.xml — one flat address each, no trailing-slash twin, no query form —
//     which takes the file from 1,396 to 1,399 addresses and removes none.
//
//     THE CANONICAL BUG UNDER IT, which is the half that was actually costing
//     indexing. share-preview.ts built every record's canonical and og:url as
//     `url.origin + canonicalPath(target)` — the host that answered the request.
//     Every address it touches answers 200 on www, on the apex (which 301s), and on
//     politidex-org.netlify.app plus a per-deploy preview subdomain, so one person
//     file declared itself canonical separately on each: the same record telling a
//     crawler it lives in several places, each copy vouching for wherever it was
//     fetched from. It is now pinned to the one published origin, the same literal
//     scripts/gen-sitemap.mjs writes every <loc> with.
//
//     AND THE DEAD DOMAIN. ballot.html and spotlight.html canonicalised onto
//     politidex.us — a retired spelling that no longer resolves at all — and those
//     two plus me.html pointed og:image at a /og-image.png that 404s besides. All
//     three now name the www host and the same rasterised card index.html uses.
//
//     WHY THE BUMP. Three precached documents changed: spotlight.html, ballot.html
//     and me.html, all in SHELL_ASSETS. Only <head> metadata moved in each, so a
//     v211 shell does not break — it just keeps serving a canonical naming a domain
//     that does not resolve, which is the whole thing this pass is fixing.
//
//     MIGRATION COST: none. No stored record migrates and no cached document
//     changes meaning; a warm device picks up corrected <head> tags.
//
//     DID NOT MOVE. No mapping, no score, no location, no auth. voter-hub-location.js
//     is untouched — still the one store that says where the reader is, which is why
//     /voice keeps saying it cannot place you rather than inventing a place — and
//     me-desk.js, who-represents-me.js and me.html's body are untouched beside it;
//     only me.html's <head> card URLs changed. No roster field, issue key, ingest or
//     Direction Match read moved, and no record-ledger figure did. og:image stays on
//     the REQUEST origin on purpose so a preview still renders the preview's own card
//     — an image URL is not an identity claim. /me and /ballot are still not
//     advertised, and still noindex: a workspace over the reader's own saved state
//     gets a canonical, not a crawl.
// v213 - HOME MONEY IS A DOOR. WEALTH LIVES ON /money.
//
//     WHAT CHANGED. The front page stopped painting the money lane and became a
//     door to it. Three blocks left index.html: the Follow the Money card grid
//     with its sector filter, the Wealth Transparency Leaderboard, and the
//     five-card "#1 by funding" board. The first two MOVED to /money, which is
//     now one page with two blocks — campaign filings (what a campaign raised,
//     from /ftm-data.js) then wealth disclosures (what a person owns, from the
//     new /wealth-lane.js). The third was DELETED rather than moved: it ranked
//     people by a hand-set 0-100 integrity grade, which is exactly what this
//     lane publishes `scored: false` to refuse.
//
//     WHY THE BUMP. Two precached documents changed and they changed each
//     other's meaning: index.html no longer contains the sections, money.html
//     now contains both. A warm v212 device would serve an old front page with
//     the boards still on it AND an old /money without the wealth block —
//     the reader would see the lane twice on the page it left and not at all
//     at its own address. /wealth-lane.js needs no entry of its own: a
//     non-precached same-origin static is runtime stale-while-revalidate and
//     arrives fresh on first request.
//
//     MIGRATION COST: none. No stored record migrates. A reader whose bookmark
//     is /#follow-the-money, /#wealth-leaderboard or /#ftm-leaderboard is
//     forwarded to /money by the LANE table in index.html's head; the nav item,
//     the hero chip and the footer links already pointed there.
//
//     DID NOT MOVE. The 💰 letterhead chip on a person file is finance-lane.js's,
//     computed off /ftm-data.js, and it was never part of the deleted sections —
//     index.html still loads both modules for it, in that order. No filing
//     figure, no roster field, no issue key, no auth and no mapping changed.
//     Nothing here is scored: Direction Match, Word vs Action, the formal
//     pattern tiers, the publication floor, the ballot sort and every
//     cross-person ordering are untouched, and the new wealth block is an input
//     to none of them — finance-lane.js's NEVER_FEEDS wall is unchanged and
//     wealth-lane.js cannot see a filing. No record-ledger figure moved.
//     voter-hub-location.js is untouched — still the one store that says where
//     the reader is, so /voice keeps saying it cannot place you rather than
//     inventing a place, and no money surface asks it anything. /community is
//     untouched too, and still answers 200 from its own shell.
// v214 - THE DIGITAL LIBRARY IS A DOCUMENT. /library.
//
//     WHAT CHANGED. The archive room left index.html. The section
//     #digital-library — the cross-source search box, the Explore / Legislation
//     tab rail, the collection tiles, the type chips and issue select, the
//     Legislation facet bar and the browse grid — is now the whole of
//     library.html, served at /library and /library/ by two exact 200 rewrites,
//     the same pair shape /money and /community use. The front page keeps the
//     door: Explore & Discover's two entries point at /library and
//     /library?mode=legislation, which is the fix for the entrance that never
//     really worked — the bill catalog is a MODE of the one library controller,
//     so asking for it used to mean selecting a tab inside a section the page
//     kept re-rendering underneath the reader.
//
//     WHY THE BUMP. Two precached documents changed each other's meaning:
//     index.html no longer contains the room OR the module that paints it, and
//     library.html is new on SHELL_ASSETS. A warm v213 device would serve an old
//     front page whose two Explore entries still call an in-page library that
//     the new deploy does not ship — a tap that appears to work and does
//     nothing, which is exactly the entrance this pass repairs.
//
//     WHAT /library COSTS OFFLINE: the document and its controller, for the
//     reason evidence-locker.js and me-desk.js are on this list — together they
//     ARE the room, and one arriving without the other paints nothing at all.
//     digital-library.js MOVES onto the list rather than being added to it:
//     index.html used to load it on every visit, so a warm device has always
//     been paying for it. spotlight-index.js, gov-contracts.js and bills.js
//     stay runtime-cached, unchanged — they are shared with front-page surfaces
//     (Local Issues, the search suggestions, Major Contracts, the bill panel).
//
//     MIGRATION COST: none. No stored record migrates. A bookmark on
//     /#digital-library is forwarded to /library by the LANE table in
//     index.html's head, and every in-page caller that survived the move
//     (bill-detail.js's issue chips, gov-contracts.js's render() ping,
//     pdxDoor('bills')) reaches it through window.PDXDigitalLibrary and
//     window.pdxOpenBills, navigation shims on the front page now.
//
//     DID NOT MOVE. The H.R.1 / Omnibus Showcase is still #hr1-showcase on
//     index.html, still opened by pdxDoor('bill') — one measure read across
//     every issue it touches is a different room from the catalog of every
//     measure. No roster field, issue key, mapping, auth path or ingest
//     changed, and voter-hub-location.js is untouched: the archive never asks
//     where the reader is. Nothing here is scored — Direction Match, Word vs
//     Action, the formal pattern tiers, the publication floor and every
//     cross-person ordering are untouched. /money and /community still answer
//     200 from their own shells; the 💰 chip and /p/<pid> are untouched.
// v215 - HOME HYGIENE. THREE DEFECTS ON THE FRONT PAGE, NO NEW ROOM.
//
//     WHAT CHANGED, ALL OF IT ON index.html. (1) The footer leak: when Follow
//     the Money left for /money, the deleted leaderboard IIFE took the opening
//     <script> tag of the block it shared with window.toggleFollowMoney, so the
//     browser painted that function's SOURCE as text under the footer and the
//     name was never defined — the 💰 button in the profile modal threw on
//     click. The tag is restored; the function is unchanged, because
//     profiles-full.js still calls it by name. (2) The admin tools fail closed:
//     DATABASE EXPANSION / Bulk Import / AI-Assisted Database Expansion and the
//     Politician Manager now ship inert inside <template id="pdx-admin-tools">
//     and are CLONED into the document only when the admin account is
//     recognized, behind a positive html.pdx-admin CSS lock in the head. An
//     anonymous or non-admin reader no longer has that markup in the DOM, the
//     accessibility tree, find-in-page or reader mode. Nothing was deleted, and
//     the 451 KB of admin JS stays gated as before. (3) The H.R.1 lesson is
//     visible: one compact card above Door 1 — kicker, title, one sentence of
//     civics, four issue chips, one control to the bill's own address — outside
//     #pdx-door-work, so no door has to be opened to read it.
//
//     WHY THE BUMP. index.html is precached. A warm v214 device would keep
//     serving the front page that paints raw JavaScript under the footer and
//     carries the curator sections in its DOM for every visitor — the two
//     defects this deploy exists to fix. No file joins or leaves SHELL_ASSETS:
//     no module was added, none moved, library.html and digital-library.js stay
//     exactly where v214 put them, and the runtime bucket is untouched.
//
//     MIGRATION COST: none. No stored record, key or mapping migrates, and the
//     admin allow-list is the same one address it was. #hr1-showcase is still
//     the deep read at its own anchor, still opened by the 🏛️ Door 1 chip and
//     the nav item through pdxOpenSurface(); the card is a summary beside it,
//     not a second copy, and it is not folded into /library this pass.
//
//     DID NOT CHANGE. The card prints no percentage, no party and no verdict:
//     nothing on it is computed. No roster field, issue key, stance, mapping,
//     auth path or ingest changed, and voter-hub-location.js is untouched — the
//     lesson is the same measure wherever the reader is. Nothing here is scored:
//     Direction Match, Word vs Action, the formal pattern tiers, the publication
//     floor and every cross-person ordering are as they were. /library,
//     /library?mode=legislation, /money, /community, the 💰 chip and /p/<pid>
//     all still answer from their own shells.
// v216 - THE CURATOR'S TOOLS LEFT THE FRONT PAGE. HOME NO LONGER HOSTS THEM.
//
//     Home no longer hosts curator tools: the DATABASE EXPANSION / Bulk Import
//     tool, its AI-Assisted Database Expansion panel and the Politician Manager
//     were 650 lines of markup on index.html, and v215 wrapped them in an inert
//     <template> behind a positive html.pdx-admin lock so no anonymous reader
//     could see them — three locks that worked, on a room still built in the
//     lobby. This pass moves the room: the markup, the <template>, the
//     ADMIN_EMAILS allow-list, the gate, the four gated nav rows and the head
//     lock are all gone from index.html, which now contains none of the strings
//     DATABASE EXPANSION, BULK IMPORT MODE, AI-ASSISTED DATABASE or Ready for
//     Discovery Scan in any case, in markup or comment, and mountAdminTools()
//     no longer exists on that document to inject them. They live at /admin
//     (admin.html, a new 1,207-line shell served by an exact rewrite pair with
//     no splat), carrying the same three locks and the same one-address
//     allow-list, noindex in its own head and by X-Robots-Tag, linked from
//     nothing and absent from SHELL_ASSETS on purpose — nobody's phone should
//     precache the curator's door, and index.html shrank 783 lines, which IS the
//     gate. WHY THE BUMP: index.html is precached, so a warm v215 device would
//     keep serving a front page whose DOM is one cleared style away from the
//     expansion wall. No file joins or leaves SHELL_ASSETS; the 451 KB of admin
//     JS is still injected on demand and is now named by no shell.
//     MIGRATION COST: none — no stored record, key or mapping migrates, the
//     allow-list is the same single address, and a curator who bookmarked
//     /#database-expansion lands on the front page instead of a section, which
//     is the one visible loss and is the point. DID NOT CHANGE: the file
//     voter-hub-location.js is untouched (the tools never asked where the
//     reader is), and nothing here is scored —
//     Direction Match, Word vs Action, the formal pattern tiers, the publication
//     floor and every cross-person ordering are as they were. /library,
//     /library?mode=legislation, /money, /community, me.html, the H.R.1 teaching
//     card, the restored footer script and /p/<pid> all answer exactly as in
//     v215.
// v217 - DOOR 2 FIRST RUN: SET ONE STANCE, THEN USE THE DESK.
//
//     The ballot workspace could already read a voter's own positions against
//     the formal record of whoever holds their seats, and an ordinary voter
//     never found that out: the match has an input they had not given, and the
//     only place to give it was a 121-key dropdown. So /ballot now carries a
//     coach — door2-first-run.js and door2-first-run.css, both added to
//     SHELL_ASSETS below, alongside the desk they mount inside.
//
//     Three beats, one at a time. Twelve starter issue chips off real ISSUE_MAP
//     keys, a typeahead over label and scope sentence capped at five hits, and a
//     visible "Skip for now"; then that ONE issue with its LOCKED scope sentence
//     from issue-scope.js and Support / Oppose / Not sure; then the holder of
//     the open seat with their formal pattern ON THAT ISSUE from
//     PDXConsistency.formalPatternIndex.rowFor and their stated word under it.
//     Where no ballot seat resolves it falls back to the resolver's own list.
//
//     THE STORE IS THE EXISTING STORE. An answer goes through PDXStances.set()
//     where that module is loaded and window.alignSetIntensity() where it is
//     not — two ends of one lineage, since my-stances.js projects into the
//     alignment signature and adopts back out of it. One issue answered is one
//     key in the store the Team Builder already reads.
//
//     NOTHING HERE IS SCORED. No Direction Match number, no Word vs Action
//     verdict, no blend, no party, no completion percentage — three issues is
//     where a button changes, never a grade. "Not sure" and "Skip for now"
//     write no key at all: the store speaks support / oppose / mixed and
//     `mixed` is a real mixed position, not "I do not know".
//
//     MIGRATION COST: NONE, AND NOTHING IS REWRITTEN. The coach reads the keys
//     already in the reader's own store and adds to them only when asked, so a
//     reader who arrives holding positions keeps every one of them, sees neither
//     of the first two screens, and is never re-asked a question they answered.
//     No stored shape changed: no key is renamed, re-scoped, deleted or
//     re-weighted, and the coach's own flags (dismissed, collapsed, location
//     skipped, and which issue is in hand) live in a bucket nothing else reads. A
//     reader with storage switched off loses only the memory of which beat they
//     were on, never a position.
//
//     DID NOT CHANGE. ballot-workspace.js gained one pure read (_open, the seat
//     it had already chosen) so the coach keeps no second copy of that
//     precedence; the pick control is still the desk's. No roster field, issue
//     key, mapping, stance corpus, auth path or ingest changed, and
//     voter-hub-location.js is untouched. Door 1 was not redesigned, finance is
//     not scored, and /library, /library?mode=legislation, /money, /community,
//     me.html, the H.R.1 teaching card and /p/<pid> answer as in v216.
// v218 - /my-stances IS THE STANCE STUDIO, AND IT IS A DOCUMENT.
//
//     Three defects, one address. '#my-stances' was a FRAGMENT on the homepage,
//     so every "go set a position" door resolved to a scroll position:
//     /#my-stances landed readers in Relevant-to-me, /ballot's "Set your
//     positions" could not open an editor at all (it was a <template> on a
//     document the reader was not on), and /me painted three dashed chips over
//     "Nothing on file yet." — a row meaning "a side you hold", holding none.
//
//     So the editor is a document. '/my-stances.html' joins SHELL_ASSETS with
//     '/stance-studio.js' and '/stance-studio.css'; netlify.toml rewrites
//     /my-stances and /my-stances/ to it. Two modes on one page: a reader with
//     nothing on file gets a self-tutorial — twelve starter chips off real
//     ISSUE_MAP keys, a typeahead over label AND locked scope sentence so
//     "turf" reaches water conservation, then that ONE issue with its scope
//     and Support / Oppose / Not sure — and a reader with sides gets the
//     library they hold, search always visible, starters folded away.
//     ?issue=<key> and ?add=1 are the deep links every door above uses.
//
//     OUT, IN THE SAME BREATH: door2-first-run.js and door2-first-run.css, the
//     12-chip coach that did half this job inside the ballot desk. Two
//     first-runs for one task is how two empty states drift. /ballot now READS
//     positions and, having none, prints one line and one link.
//
//     NOTHING HERE IS SCORED. No politician percentage on this page, no party,
//     no Direction Match, no completion meter — three saved positions changes a
//     button's label, never a grade. "Not sure", "Skip" and "clear" write no
//     key at all; `mixed` remains a real mixed position, not "I do not know".
//     The studio reads NO record engine: consistency.js, the stance corpus and
//     voter-hub-location.js are all absent from this document's critical path,
//     which is why the whole of /my-stances is precacheable and a reader can
//     take a side on a train.
//
//     MIGRATION COST: NONE. One store, the existing one — pdx_my_stances_v1
//     through PDXStances, projecting into the alignment signature exactly as
//     before. No third key, no new bucket: the studio's own state is memory
//     plus the URL, so the only thing a reload forgets is which beat was on
//     screen, never a position. Nothing stored is renamed, re-scoped, deleted
//     or re-weighted, and a reader arriving with forty positions sees the
//     library on first paint and is never re-asked an answered one.
//
//     DID NOT CHANGE. /me still reads its positions off the same store and now
//     links out instead of mounting a second editor; me.html, ballot.html and
//     index.html ship the same chrome minus the markup named above. No roster
//     field, issue key, mapping, stance corpus, auth path or ingest changed;
//     voter-hub-location.js is untouched, and /library, /money, /courts,
//     /evidence and /p/<pid> answer exactly as in v217.
// v219 - ONE STORE, ONE STUDIO FACE, ISSUE COLOUR ON THE CATALOG.
//
//     THREE READERS ANSWERED ONE QUESTION AND ONE OF THEM ANSWERED BLANK. The
//     studio read PDXStances.all() (an ARRAY, pdx_my_stances_v1), /me read
//     PDXYourFile.answered() (a map, under the setter's OWN second key), and
//     /ballot's rank axis walked window._alignIssues. So three saved positions
//     were three sides in the studio, three on the ballot — and NONE on /me,
//     which printed "Nothing on file yet." under "Your positions". Nothing
//     threw; all three modules were internally correct. There were three.
//
//     stance-sides.js IS THE ONE READER, and it stores nothing and adds no key.
//     It walks the stance array with the trap written down beside the loop
//     (Object.keys over an array yields "0","1","2", so the list comes back
//     empty in silence), then asks PDXYourFile's own answered()/position() —
//     directly, because that editor reaches the alignment signature through
//     alignment-tool.js and there is no engine on /me — then merges what is
//     left of the signature, taking direction from the engine's declared
//     ALIGN_DEFAULT_LEVEL rather than a guess. First source wins per issue.
//     Local-first through PDXStore, so a signed-in reader never meets the empty
//     sentence while local holds sides.
//
//     "EVERY ISSUE ON FILE" NO LONGER OPENS A MANIFESTO. The door is a CLOSED
//     <details> "Browse every issue": Mode B stays under the reader, the
//     catalog mounts inside the fold instead of hiding the studio, and the
//     Alignment Tool / Your Match / Say-vs-Do / Direction Match copy that sold
//     a match score on the one page not allowed to show one is gone outright,
//     stylesheet included. A star stays a star on a row.
//
//     ISSUE COLOUR REACHES THE CATALOG. Summary chips, bundle filters, group
//     heads and issue rows take PDXIssueColors.skin() — the road a bill
//     letterhead takes, ROLLUP_PARENT included — so the gold "active filter"
//     paint is gone and each chip wears its own issue's colour.
//
//     SHELL FILES THIS PASS TOUCHED: /stance-sides.js (NEW, precached below),
//     /my-stances.html, /my-stances.js, /my-stances.css, /stance-studio.js,
//     /stance-studio.css, /me.html, /me-desk.js, /ballot.html, /race-sheet.js,
//     /index.html. DID NOT CHANGE: /app.css, /mobile-polish.css, /issue-map.js,
//     /issue-colors.js, /issue-scope.js, /your-file.js, /alignment-tool.js,
//     /consistency.js, /voter-hub-location.js, /cmp-data.js, the stance corpus,
//     /library, /money, /courts, /evidence, /mandate, /voice and /p/<pid>.
//
//     MIGRATION COST: NONE. Both position stores keep their keys, their shapes
//     and their contents; the new file only reads them, so a reader arriving
//     with forty positions and a record already cached sees the same forty, and
//     nothing stored is renamed, re-scoped, re-weighted or dropped.
//
//     NO new store key, no DM number, no party, twin-boot DM unchanged.
// v220 - TWO MONEY CHIPS ON THE LETTERHEAD: RECEIPTS, AND DISCLOSED WHILE SERVING.
//
//     ONE 💰 PILL WAS ANSWERING TWO QUESTIONS AND ONLY EVER SHOWED ONE. The
//     letterhead chip reported campaign receipts — "$8.6M itemized 2024 cycle" —
//     and a reader cannot tell from a pill whether a dollar figure beside a name
//     is money a campaign raised under contribution limits or money the person
//     owns. Two archives, two filers, two spans; and no per-person read of the
//     second existed, because /money's wealth board is a ten-row leaderboard of
//     net-worth estimates with a percentage change — not a disclosure.
//
//     TWO PILLS NOW, AND THEY NEVER MAKE A THIRD NUMBER. 💰 $774M itemized
//     receipts · 2024 · FEC opens the campaign-filings block; 💰 $1–5M disclosed
//     · 10 yrs in office · 2024 FD opens the disclosures block. Same row, same
//     green-and-gold pair, same glyph, two jump targets. No sum, no ratio, no
//     shared segment: pdx-finance.js — new, precached, loaded between ftm-data.js
//     and finance-lane.js on index.html and person.html, deliberately absent from
//     money.html — owns the disclosure table and the two named helpers
//     PDXFinance.filing / .wealth, and cannot add the pills together because it
//     never sees a receipts figure. A disclosed RANGE stays a string end to end,
//     no midpoint and no parse, so a band never prints as one dollar figure.
//     Tenure comes through voter-hub-location.js's _pdxTenure over the person
//     file's sworn date, never stored again beside a disclosure; a first-year
//     member reads "under 1 yr in office", never "0 yrs".
//
//     THE DISCLOSURE TABLE SHIPS EMPTY, VISIBLY. Transcribing personal financial
//     disclosures is a later wave, so wealth() answers null for everybody and the
//     second pill reads "No in-office wealth file on hand" on every profile, in
//     words, beside a section block that says the same and names the form. Never
//     $0, never an absent pill: to a reader who has learned this site puts a money
//     chip on people with money, a missing chip says "clean". Nothing is invented.
//
//     The receipts pill gave up "top source:" and its coverage counts to make
//     room; both moved into the aria-label and into BOTH section blocks, now
//     labelled Campaign filings and Disclosures while serving. The money section
//     gained the pdxsec-wealth anchor (money stage), coverage counts in its
//     on-file branch, and two block rules in finance-lane.css.
//
//     NO new score, no %, no grade, no tier, no ballot path; PDXFinance declares
//     scored:false and the same NEVER_FEEDS wall. Twin-boot byte-identical:
//     Direction Match, the formal pattern index, the publication floor and the
//     mapped counts read the same with both pills mounted and with neither.
//
//     MIGRATION COST. None to any stored record: nothing in this pass reads,
//     writes or re-asks a saved location, provenance stamp, resolved district,
//     team or stance, and no key changes shape. A warm device pairs the new shell
//     with pdx-finance.js on first load; a device that misses the file sees the
//     second pill's empty state, which is what every profile shows today anyway.
// v221 - TENURE ON THE DISCLOSURE PILL HAS ONE OWNER, AND IT IS NOT THIS FILE.
//
//     v220 SHIPPED THE PILL WITH A SPARE CLOCK IN IT. pdx-finance.js asked
//     voter-hub-location.js's _pdxTenure first and, where that owner was not on
//     the document, parsed the person file's sworn date itself and subtracted
//     years. Two code paths for one derived fact is how two profiles come to
//     disagree about how long the same person has served: the owner counts whole
//     months from a term table, the spare counted calendar years off a string,
//     and nothing forced them to round the same way.
//
//     THE SPARE IS DELETED. tenureYears now comes through _pdxTenure and through
//     nothing else — no local date parse, no new Date(), no year arithmetic
//     anywhere in pdx-finance.js, which a test now fences by source. A member
//     sworn this year still reads "under 1 yr in office" because that is the
//     owner's own answer; a person with no sworn date on file answers null, and
//     the pill prints its figure, form and year with no tenure segment rather
//     than a span computed from a guess.
//
//     THE VISIBLE COST, STATED. voter-hub-location.js is wired into index.html
//     but not person.html, so on the person document the disclosure pill carries
//     no tenure segment — exactly what every other tenure consumer on that page
//     already does when the owner is absent. A quietly divergent second copy was
//     the alternative, and one owner per derived fact is the older rule.
//
//     No copy changed on either pill, no new asset, no route, no store, and the
//     disclosure table still ships empty: the second pill reads "No in-office
//     wealth file on hand" on all 1,120 rostered profiles, which the suite now
//     sweeps whole rather than sampling — no digit, no dollar sign, same words,
//     same "missing data, not a disclosure of zero" in every accessible name.
//     Direction Match, the formal pattern index and the publication floor are
//     byte-identical across the twin boot, as in v220.
//
//     MIGRATION COST. None to any stored record: this pass reads, writes and
//     re-asks nothing saved — location, provenance stamp, resolved district, team
//     and stance are untouched and no key changes shape. The bump exists because
//     pdx-finance.js changed and a warm device would otherwise pair the new
//     letterhead with the old shell copy of it.
// v222 - THE PERSON FILE'S MONEY SECTION IS TWO DOORS AND NOTHING ELSE.
//
//     WHAT LEFT THE PROFILE. The money drawer carried a fabricated card:
//     a "FINANCIAL TRANSPARENCY REPORT" with a 0-100 funding-integrity number
//     and a HIGH / MODERATE / LOW badge over it, three net-worth tiles with a
//     percent change, a "Wealth Over Time" line chart drawn from a hardcoded
//     table of five sitting members, and a donor list that was not the lines of
//     any filing on the page. All of it is deleted - both drawer chunks, the
//     chart instances, the hardcoded table, the donor rows, the corporate-versus-
//     small-donor bars, the follow control and its index.html function, and the
//     app.css block whose .ftm-integrity-high / -mid / -low classes were a
//     green-amber-red ramp over a per-person score. The retired 0-100 grade does
//     not get to come back wearing a money-coloured badge.
//
//     WHAT THE SECTION IS NOW. Exactly the two letterhead pills and the two
//     blocks they open: campaign filings, composition as filed, no grade and no
//     cross-person compare; and disclosures while serving, which with an empty
//     disclosure table is a heading plus the "no in-office wealth file on hand"
//     sentence and the paragraph saying blank means missing data, not zero. No
//     chart, no dollar axis, no before-and-after, no percent. A suite now greps
//     the rendered person-file money DOM for LOW, MED, HIGH, "transparency
//     report", "net worth over time" and a percent change and requires zero
//     matches on every one.
//
//     /money KEEPS ITS ESTIMATE BOARD, WITH A LINE SAYING SO. The net-worth
//     leaderboard there is an estimate board, and its disclaimer box now opens
//     with one sentence: it is not the person file's disclosure pill and no
//     figure on it is a filed FD figure. A reader who meets both surfaces is
//     told which one is the filing. pdx-finance.js is still not on that page.
//
//     STORES AND SHELL. Location, resolved district, team and stance are
//     untouched: no key read, written, renamed or re-asked, and voter-hub-location.js
//     is unchanged on disk and still the only owner of tenure. This pass only
//     deletes rendered markup. Direction Match, the formal pattern index and the
//     publication floor are byte-identical across the twin boot, and no global
//     leaked.
//
//     MIGRATION COST. None to any stored record. The bump exists because
//     profiles-full.js, index.html, app.css and money.html all changed, and a
//     warm device would otherwise open the new letterhead pills onto the old
//     shell's transparency card.
// v223 - THE FIRST FD CURATION WAVE RAN UTAH-FIRST AND FILED NOTHING.
//
//     WHAT THE TABLE GAINED. Zero rows. PDX_FD_DISCLOSURES is still {}, and
//     that is now a curated zero rather than an untouched stub. The wave went
//     looking for filed in-office figures for the Utah slice the site carries -
//     the governor, both senators, the four US House members who represent
//     Utah, and the Legislature's District 3 people - and found that no form in
//     that slice prints one. Utah's own in-office disclosure (Utah Code
//     20A-11-1603) reports employers, entities, income sources and holdings over
//     thresholds: what, never how much. A House or Senate FD reports a category
//     of value per asset with no aggregate line. One figure out of a page of
//     ticked boxes is ranges added together, and Forbes / OpenSecrets / the
//     /money board each publish somebody's estimate instead. So every pill in
//     the slice still says "No in-office wealth file on hand", which for these
//     people is the true sentence.
//
//     WHAT SHIPPED INSTEAD. The machinery the next wave needs, both halves
//     tested. PDXFinance.bandLabel() shortens a ticked federal category to pill
//     width - "$1,000,001 - $5,000,000" to "$1-5M" - out of a hand-written table
//     of literal keys, pinned pair by pair in the suite, with no digit read
//     anywhere: no split on the dash, no parse of the bounds, no rounding, and
//     anything that is not a printed category prints verbatim. finance-lane.js
//     applies it once per read, so the pill, its accessible name and the
//     disclosures block quote one string, and the block prints the ticked box
//     word for word underneath it. PDXFinance.curationDefects() is the gate a
//     hand-written row has to pass: a figure as filed and never $0, a four-digit
//     form year, an https .gov link to the document, no stored years of service
//     in any spelling, three fields and no fourth. It reports, never repairs,
//     and never echoes the figure.
//
//     STORES AND SHELL. No stored record is read, written or migrated. The
//     saved location, the district, the team and the stance stores are
//     untouched, and voter-hub-location.js is unchanged - it is still the one
//     owner of tenure, which is exactly why the gate refuses a row that carries
//     years of service of its own. Direction Match, the formal pattern index,
//     the publication floor and the mapped counts are byte-identical across the
//     twin boot with the compression path inside it, and no global leaked.
//
//     MIGRATION COST. None. The bump exists because pdx-finance.js and
//     finance-lane.js both changed, and a warm device would otherwise run the
//     new lane against the old archive.
// v224 - THE SECOND MONEY PILL BECAME A DOCUMENT CHIP, AND FOUR ROWS FILLED IT.
//
//     WHAT THE INDEX GAINED. Four rows, in a NEW table - PDX_FD_DOCUMENTS -
//     holding three fields each and not one figure: kind ("FD" or "COI"), the
//     form's own four-digit year, and an https .gov URL to the member's own
//     document. bmoore, maloy, kennedy and owens, each a 2025 House annual
//     financial disclosure, each PDF fetched from the clerk's own host before
//     the row was written. ZERO DOLLAR ROWS ADDED: PDX_FD_DISCLOSURES is still
//     {}, and stays {} on purpose - v223's wave established there is no filed
//     total to quote, so the pill's claim moved from how much to which form.
//     Pill 2 now reads "FD on file - 2025 - House Clerk", or "COI on file -
//     [year] - Utah" for a Utah conflict-of-interest statement, with the archive
//     read off the URL's host and never typed by hand. Where there is no row it
//     still reads "No in-office wealth file on hand", which is missing data on
//     our side and not a report that somebody failed to file.
//
//     WHO WAS LOOKED FOR AND NOT WRITTEN. Cox, Johnson SD-3 and Thompson HD-3:
//     disclosures.utah.gov answers a browser challenge rather than a document.
//     Lee and Curtis: the Senate archive needs an accepted-terms session, and
//     Curtis's only 2025 clerk row is an extension rather than an annual.
//     Trump: no OGE URL in hand this pass. Empty stayed the true sentence.
//     PDXFinance.documentDefects() is the new gate - kind is FD or COI, a
//     four-digit year, an https .gov host, no figure field, no tenure field,
//     three fields and no fourth - and its messages name the pid, the rule and
//     the host and path, never a query string that could carry a session token.
//
//     STORES AND SHELL. No stored record is read, written or migrated. The
//     saved location, the district, the team and the stance stores are
//     untouched, and voter-hub-location.js is unchanged - still the one owner of
//     tenure, which is why the tenure segment appears on this pill only where
//     that module is already loaded and no years are stored beside a row.
//     Direction Match, the formal pattern index, the publication floor and the
//     mapped counts are byte-identical across the twin boot with both tables
//     filled, and no global leaked.
//
//     MIGRATION COST. None. The bump exists because pdx-finance.js and
//     finance-lane.js both changed, and a warm device would otherwise render the
//     old dollar-shaped pill against the new archive.
// v225 - JOHNSON SD-3 IS THE LOCAL PERSON FILE, AND IT STAYED EMPTY.
//     Trump is the fixture the money lane is written against: a filing, a figure
//     with a unit, and one of the four House FD rows behind pill 2. This bump
//     pins the other end - Utah Sen. John Johnson, SD-3, North Ogden - as the
//     local full-spine fixture: a real legislative record in the archive with an
//     honestly empty money side beside it, which is the state 1,116 of the 1,120
//     rostered profiles are in.
//
//     NO ROW WAS ADDED, WHICH IS THE POINT. No document row: PDX_FD_DOCUMENTS is
//     still exactly bmoore, maloy, kennedy and owens, four 2025 House annuals
//     from the clerk's own host. No dollar row: PDX_FD_DISCLOSURES is still {},
//     zero dollar rows, on purpose. disclosures.utah.gov answers a browser
//     challenge rather than a member document, so his form was looked for and
//     not chipped - and neither the challenge page nor the statewide search
//     index was written into a row as if it were his filing. Pill 2 reads "No
//     in-office wealth file on hand" with no dollar sign and no digit on it, and
//     pill 1 reads "No money file on hand" over a source-gap line naming the
//     archive nobody has opened for this seat. Missing data on our side, not a
//     report that anybody failed to file.
//
//     TWO THINGS ACTUALLY CHANGED, AND BOTH ARE SHARED COMPONENTS.
//     finance-lane.js: the empty "Disclosures while serving" block now carries
//     the sentence the on-file branch already prints - a Utah conflict-of-
//     interest statement reports sources and holdings, not a dollar total, and a
//     federal FD reports per-asset categories, not a net worth - because a
//     reader told only "no document on hand" waits for a FIGURE to arrive when
//     the hand work is done, and none is coming. profiles-full.js: the zero-
//     positions "Set Up Match" control was a <button> whose every branch was a
//     no-op on /p/<pid> except closeModal(), which closed the file the reader
//     came to read; it is an <a href="/my-stances?add=1"> now, the same move and
//     the same destination as the ballot desk's unranked line.
//
//     STORES AND SHELL. No stored record is read, written or migrated. The saved
//     location, the district, the team and the stance stores are untouched -
//     pdx_my_stances_v1 is still the one stance store - and voter-hub-location.js
//     is unchanged and still absent from person.html, so no tenure segment was
//     added to a letterhead to make the file look busier. Direction Match, the
//     formal pattern index, the publication floor, the mapped counts and the
//     formal index are byte-identical across a twin boot with his money surfaces
//     rendered and with none of them, for his file and for a 120-roll-call
//     federal member, and no global leaked. 75 sourced acts over 67 distinct
//     measures across three Utah general sessions: the archive's own counts,
//     pinned by scripts/test-johnson-file.mjs rather than invented.
//
//     MIGRATION COST. None. The bump exists because finance-lane.js and
//     profiles-full.js both changed, and a warm device would otherwise serve the
//     old empty-disclosure copy under the old dead button.
// v226 - DISTRICT 3 VOICE READER SHIPPED; NO EQUITY COPY; STORES FOR
//     LOCATION/DISTRICT/TEAM/STANCE NOT MIGRATED.
//     /district/ut-sd-3 is the first district board with an address of its own:
//     Utah Senate District 3, North Ogden and Weber County, in three bands - the
//     seat (the john_johnson roster row and a link to /p/john_johnson), who is in
//     the room (counts only, from /api/district-board), and what is on the table
//     (the measures already in this archive for the seat). One new document,
//     district-ut-sd-3.html, plus district-board.js, added to the precache list
//     below for the same reason every other shell is on it: it is bootable.
//
//     WHAT IT DOES NOT SAY. No equity copy anywhere in the UI: no offer, no
//     instrument, no percentage, no membership price and no identity vendor.
//     scripts/test-district-voice-sd3.mjs sweeps the served document for that
//     vocabulary and fails the build on a single match, because the one thing a
//     public district board cannot afford to look like is a place to buy into.
//
//     WHAT IT DOES NOT COUNT. Every number in band 2 comes off the wire or is
//     zero - no integer literal in the render path - and a store that does not
//     exist prints 0 beside the money lane's absence grammar ("on hand", never
//     "yet"). A read that FAILED says so and never prints a zero. The suite
//     mounts the page against a fixture returning nothing and asserts every
//     figure is 0, then against one holding seven, so a hardcoded headcount
//     fails one or the other.
//
//     STORES NOT MIGRATED, AND THAT IS THE HONEST STATE. Nothing was added to
//     dd_districts, so no location, district, team or stance store was moved,
//     seeded or backfilled for this seat: the counts are structurally zero and
//     the page says so in three grammars depending on which zero is true. It
//     writes none of those keys - it reads the reader's own position COUNT
//     through stance-sides.js and nothing else off the device.
//     voter-hub-location.js, the owner of where a reader votes, is unchanged and
//     deliberately absent from the new document: rather than copy its arithmetic
//     the board prints no personal "you are in SD-3" line at all.
//
//     AND IT READS NO MONEY. No document row and no dollar row was added by this
//     pass. PDX_FD_DOCUMENTS still holds its four (bmoore, maloy, kennedy,
//     owens), PDX_FD_DISCLOSURES still ships zero dollar rows - both pinned by
//     row count in three suites - and neither new file carries an identifier
//     naming PDXFinance, WEALTH_DATA or either table.
//
//     NEVER_FEEDS. district-board.js publishes `scored: false` and a NEVER_FEEDS
//     list, and the suite twin-boots the engines: Direction Match, the formal
//     pattern index and the publication floor are byte-identical with and without
//     it, no global leaked, and person.html still denylists alignment-tool.js.
//     MIGRATION COST: none. The bump exists because person.html, person-file.js
//     and person-file.css all changed - a warm device would otherwise paint the
//     old kicker with no door to the board.
// v227 - ONE STANCE READER ON THE BOARD AND IN THE STUDIO; UNIQUE MEASURES WITH
//     ISSUE COLOUR; NO EQUITY COPY; LOCATION/DISTRICT/TEAM/STANCE STORES STILL
//     NOT MIGRATED.
//     THE BUG. /me listed three sides (water, housing, public lands) while the
//     SD-3 board said "You have no positions on file" and the studio said "1
//     position on file" after a save - same morning, same account. stance-sides.js
//     was already the one reader and was already correct: it walks TWO stores,
//     my-stances.js's device key and your-file.js's per-account key, and only /me
//     shipped both owners. my-stances.html and district-ut-sd-3.html shipped one,
//     so the reader read an empty device key and reported zero over a logged-in
//     desk. Both documents now carry your-file.js, ordered BEFORE stance-studio.js
//     because the studio's mode is decided on its first paint. No store was added,
//     no pdx_my_stances_v2 exists, no key was migrated and nothing copies one
//     store's records into the other: the fix is two tags and one read.
//     /my-stances' door summary now asks that same reader (and its countLine) too,
//     so the sentence above the fold and the sentence below it cannot disagree.
//
//     THE BOARD'S STANCE BLOCK HAS THREE STATES, NOT TWO. A count, an honest
//     zero, and SILENCE when the reader cannot run - the old code printed the
//     zero sentence on a -1, which is how "no positions" became a guess. Zero
//     gets /my-stances?add=1; one or more gets the visitor's own sides filtered to
//     the issues the table actually printed, and the plain /my-stances door.
//
//     BAND 3 IS UNIQUE BY MEASURE ID. The archive returns one row per ACT, so a
//     bill with a committee, floor and concurrence vote printed three times -
//     S.B. 336, S.B. 102 and S.B. 272 each sat on the table repeatedly beside
//     three copies of one room's count. Rows are now deduped by item.measureId,
//     else sitting + number, NEVER by title, and the issue under each row is a
//     PDXIssueColors chip carrying the same token /my-stances prints for that key.
//     issue-colors.js is now on john_johnson's board for that and nothing else.
//
//     AND IT READS NO MONEY. No document row and no dollar row was added by this
//     pass. PDX_FD_DOCUMENTS still holds its four (bmoore, maloy, kennedy, owens),
//     PDX_FD_DISCLOSURES still ships zero dollar rows - both pinned by row count
//     in three suites - and no file touched here names PDXFinance, WEALTH_DATA or
//     either table. No equity copy anywhere: no shares, units, dues, 20% or
//     freeze, swept by scripts/test-district-voice-sd3.mjs. Nothing was added to
//     dd_districts, so the location, district, team and stance stores are
//     untouched and band 2 stays aggregate and structurally zero - no visitor side
//     is PUT into the counts endpoint. voter-hub-location.js, the owner of where a
//     reader votes, is still unchanged and still absent from the board, which
//     prints no personal "you are in SD-3" line. Direction Match, the formal
//     pattern index and the publication floor twin-boot byte-identical.
//     MIGRATION COST: none. The bump exists because my-stances.html, my-stances.js,
//     district-ut-sd-3.html and district-board.js all changed - a warm device would
//     otherwise serve the coach over a full file and a table with three of one bill.
// v228 - /voice IS A MULTI-SEAT HUB; LOCATION RETURNS TO VOICE; ONE ALLOW-LISTED
//     BOARD; NO EQUITY COPY; NO LOCATION KEY MIGRATED.
//     THE BUG, IN TWO HALVES. /voice called itself "your district's board" and
//     showed ONE seat - the State House one, the seat the /d/ lane is keyed on.
//     A reader does not have A district: the location resolves a state House,
//     state Senate and U.S. House seat, both U.S. Senate seats and a governor,
//     and the page printed a sixth of that as the whole of it.
//     And every "set your location so you can use District Voice" door pointed
//     at /#who-represents-me, which SETS one and then leaves you standing there.
//
//     /voice IS A HALLWAY NOW. One card per seat pdxRepsForMe() resolves, in the
//     resolver's own order: chamber, district and county, the sitting member
//     linked to /p/<pid>, and either a door to that seat's board or two
//     sentences saying there is not one. NOTHING MOUNTS THERE, so
//     district-voice.css is off the document (18 KB per visit) - the board is a
//     document of its own. No district search, no state picker, no national
//     index: the page lists only the seats this location resolved.
//     ONE ALLOW-LIST, ONE ROW. district-voice.js now owns BOARD_ROUTES, a
//     seatKey -> boardPath table holding exactly ut-statesenate-3 ->
//     /district/ut-sd-3, plus STATE_CODE mirrored from district-room.js and
//     seatKeyForLevel() / seatsForMe(). Adding HD-15 later is one row, and NO
//     /district/* splat: netlify.toml still rewrites one board address. A
//     location resolving Davis HD-15 gets an HD-15 card with NO door - SD-3's
//     board is Weber County's room, so "board not on hand for this seat", never
//     "not yet", and never a 0/0 table dressed as a room.
//
//     THE INTENT NOW TRAVELS. voter-hub-location.js owns window.PDXReturn: one
//     `next` parameter, one allow-list (/voice, /me, /ballot, /district/<slug>;
//     a scheme, a backslash or a leading // is rejected before the pattern is
//     asked, so an open redirect cannot reach location.assign), and consume()
//     wired into closeLocationModal() and index.html's pdxMapConfirm. It cannot
//     navigate without a real gesture (_pdxLocSaved) AND a location, and no
//     parameter means no jump. Every Voice door is a real anchor from
//     finderHref() - no href="#", no closeModal(). /me is a SNAPSHOT: seats on
//     file, one line each with "board on hand" / "board not on hand", one
//     control to /voice. The person file's generic Voice link goes to /voice
//     (28 KB) instead of /d/<seat-key> (rewritten to index.html, 1.9 MB);
//     Johnson's District 3 control is UNCHANGED at /district/ut-sd-3. No equity
//     copy: no shares, stock, units, Reg CF, dues, 20% or freeze. No store added
//     and NO KEY MIGRATED - the location key politidex_voter_location is
//     unchanged and `next` lives only in a URL. SD-3's reader guts, money pills,
//     FD tables, stance store, composer and Veriff untouched; the record engines
//     still twin-boot byte-identical.
//     MIGRATION COST: none. voice.html, voice-room.js, district-voice.js,
//     voter-hub-location.js, index.html, me-desk.js, me-desk.css and
//     person-file.js changed; a warm device would otherwise serve the one-seat
//     page and the doors that drop the intent.
// v229 - HOMEPAGE DISTRICT VOICE GATE -> /voice; NO EQUITY COPY; AND NO
//     LOCATION KEY MIGRATED.
//     THE BUG. /voice has been its own document for a while and the front page
//     named it in exactly two places, both of them nav rows: the desktop nav
//     menu and the mobile sheet. A stranger who never opens a nav menu had no
//     way to learn that the rooms for their own seats exist, so the lane with
//     the narrowest audience had the most hidden door on the site.
//
//     ONE CARD IN THE HERO, UNDER THE TWO RANKED DOORS. Eyebrow "District
//     Voice", one line - the rooms for your seats, anyone can read, only
//     verified residents of that seat get a voice that counts - one anchor, and
//     one true sentence about the current allow-list: one seat has a board on
//     file today, the others list the member and say the room is not open. No
//     second nav row; the chrome's two District Voice entries are unchanged and
//     still point at /voice.
//     THE HREF IS /voice AT EVERY STANDING. Not /#who-represents-me - the
//     finder with ?next=/voice is already /voice's own empty state, so pointing
//     the card at the finder would place a reader and then leave them standing
//     there. And not /district/ut-sd-3 - that is Weber County SD-3's board, and
//     offering it to a stranger claims they live there. Johnson's District 3
//     control on the person file is UNCHANGED at /district/ut-sd-3, and
//     BOARD_ROUTES is still one row.
//     JAVASCRIPT CHANGES THE VERB AND NOTHING ELSE. Served markup reads "Find
//     your rooms"; a reader with a location on file reads "See your rooms". The
//     card is a real anchor in the document, so it works with scripting off and
//     survives a middle-click, and the href is never rewritten. The standing is
//     read off window._hasUserLocation - voter-hub-location.js's own flag, the
//     one district-voice.js already asks - so the card parses no location
//     record of its own and pdxRepsForMe() is NOT called on the homepage:
//     resolving five seats to preview them is how the fat resolver gets pulled
//     onto index.html's critical path. The re-sync is one guarded wrap of
//     _pdxRefreshMapIndicators, which loadVoterLocation() and
//     _triggerLocationReaction() already call.
//     NOTHING IS WRITTEN AND NOTHING IS ADDED. No store and no location key
//     migrated: politidex_voter_location, the stance store and the team slate
//     are all untouched by this card, which reads one boolean and writes
//     nothing. No Carto/Leaflet, no finder map, no composer, no
//     Veriff, no seeded counts, no /district/* splat, no "coming soon" and no
//     "yet". No equity copy: no shares, stock, units, dues, 20%, 15%, freeze or
//     Reg CF. Money pills, FD tables and SD-3's reader guts untouched; the
//     record engines still twin-boot byte-identical.
//     MIGRATION COST: none. index.html and scripts/test-home-voice-gate.mjs
//     changed; a warm device would otherwise serve a front page with no door
//     into the lane.
// v230 - ISSUE DRAWER LEADS WITH BILLS/ACTS TABLE; SCORES UNCHANGED.
//     THE BUG. The issue drawer opened on three verdicts at once - a percent
//     hero, a bucket line and a stance chip - and then a wall of method: how
//     Direction Match weights the issue, the depth caveat, the wall between the
//     public and formal records, suggest-a-lead. A reader could not find out
//     how many BILLS and how many ACTS were behind any of it. Massie x
//     voter_id is the fixture; H.R. 8595 is one statute that a member votes on
//     twice, once to send it back and once to pass it, and nothing on the
//     screen said so.
//     THE INVENTORY COMES FIRST. One finding line, then always the same two
//     lines - on this issue N bills / M formal acts, then acts X for / Y
//     against, read off the engine's own for-and-against - then, when one
//     measure carries every act, the sentence that says which measure. Then a
//     table with one row per ACT, not per essay: date, bill number linking to
//     the same bill file the rest of the site links to, the kind of act in the
//     clerk's words, Yea or Nay spelled out, and the issue chips that already
//     existed. Grouped: tried to change it (amendments) above voted on the
//     result (passage, recommit). The same bill number appearing twice is the
//     lesson, not a bug.
//     NO KIND IS GUESSED. Amendment comes off actionType/isAmendment;
//     recommit and commit off the clerk's own action text, because actionType
//     reads 'passage' for one member's recommit and 'motion' for another's; an
//     unrecognised kind prints the act verbatim rather than a label. The why
//     line is the stored rationale or title, clipped at a real sentence end -
//     never at 'Division B Secs.' - and printed once per measure. No scrape.
//     ROW DIRECTION IS THE CANONICAL READ. The per-row for/against counts call
//     _voteEffectiveSupport, which applies advanceInverted: a nay on a motion
//     to recommit ADVANCES the measure. Maloy x gov_services used to print
//     'Acts: 1 for / 1 against' directly above the sheet's own 'both advanced
//     it'. 2136 of 46702 record-lane items are affected by that inversion and
//     the dossier's older _dosItemDir still omits it; that helper is untouched
//     here, so published direction figures elsewhere do not move.
//     THE METHOD IS FOLDED, NOT DELETED. The percent hero, bucket line, stance
//     chip, depth note and both lane panels move together and IN ORDER into one
//     disclosure, 'How this is scored'. Every sentence survives. _gapFocusSel
//     now opens any closed details above its target, so the tally jump and the
//     lane-disagreement jump still land on visible content. A drawer with no
//     roll call - exec lane, curated formal action, public record only -
//     renders exactly as it did before.
//     NOTHING SCORED MOVED. No match percentage, publication floor or
//     NEVER_FEEDS change; the profile's pooled figure stays behind the fold. No
//     equity copy. Homepage gate, /voice, SD-3's board, money pills and FD
//     tables untouched; the engines still twin-boot byte-identical. No store is
//     written and no location key is migrated: politidex_voter_location is not
//     read, not renamed and not migrated by a drawer that renders a table.
//     MIGRATION COST: none. consistency.js and one new suite changed; a warm
//     device would otherwise serve the old drawer shell against the new table.
// v231 - FINDER MAP: KEYLESS BASEMAP, AND NO 75-POLYGON PAINT ON OPEN.
//     THE BASEMAP HAS NO KEY BECAUSE IT NEEDS NONE. basemaps.cartocdn.com's
//     dark_all style is keyed now and answers an unkeyed request with a 200 PNG
//     whose pixels say a key is required - not a 404 Leaflet could skip - so
//     every pan re-requested a stamped tile forever. The district finder's
//     one tile template is now OpenStreetMap's keyless standard raster, made
//     dark in CSS, attributed to OSM contributors alongside UGRC. No key is
//     committed, no key is read from env, and there is no keyed tile URL left
//     in the tree. If tiles fail 14 times the layer is removed and the
//     attribution says so, rather than retrying behind the districts.
//     AND THE FINDER OPENS EMPTY. Opening the modal used to fetch and draw the
//     75-polygon State House layer immediately, and a city search then ran the
//     whole front-page rebuild twice (house, then senate) behind the modal -
//     Key Races, the Relevant-to-Me slate, the team grid, the H.R.1 grid, the
//     ballot, and who-represents-me's pdxRepsForMe() band. That was the 'Page
//     Unresponsive'. Now: nothing is drawn until a RESULT or a TAP exists, the
//     rebuild is deferred until the modal closes and then runs ONCE, and the
//     ~2 MB lazy data warm waits out an open finder instead of parsing under
//     it. Geocodes carry a 12 s deadline, an 8-20 s per-request ceiling and
//     abort in flight when the reader closes or searches again.
//     LOCATION KEYS UNTOUCHED. politidex_voter_location and _pdxLocWasChosen
//     keep their owner and their meaning: no location key is renamed, copied or
//     migrated, and no location key is read by a module that was not already
//     reading it. This pass changes WHEN the page repaints, never what is
//     stored, and the city-centroid warning copy is unchanged.
//     No new boards, no /district/* splat, no equity copy. /voice and
//     /district/ut-sd-3 stay map-free; BOARD_ROUTES is still one row; the
//     engines still twin-boot byte-identical.
//     MIGRATION COST: none. A warm device would otherwise keep serving the
//     stamped-tile finder and the on-open paint from the old shell.
// v232 - VOICE HALLWAY: THE STATE HOUSE SEAT KEEPS ITS SITTING MEMBER.
//     ONE SEAT LIST, ONE ROSTER READ, TWO PAGES THAT NOW AGREE. /voice printed
//     'No sitting member on hand for this seat' on the Utah State House card
//     for readers whose Who Represents Me band named the member on the front
//     page in the same session - HD-68 from Lapoint, HD-29 from Fillmore -
//     while the State Senate and both U.S. seats on the same card list
//     resolved. pdxRepsForMe() is still the only seat list and both surfaces
//     still read it; what differed was the roster its own gate could KEY.
//     THE JOIN, NOT A SECOND LOOKUP. voice.html carries no cmp-data.js, so the
//     only people index there is the live Firestore one, and for a handful of
//     officeholders the live document is filed under the slug of their display
//     name while the roster record sits under the legislative id the seat
//     resolves to: scott_chew holds the document, chew_h68 holds the record and
//     the 90-act formal file. _pdxRosterKeeps() asked window.PROFILES for
//     chew_h68, got nothing, and read that as the member having left the
//     roster - so the resolver dropped a pid it had correctly resolved. The
//     gate now joins the raw miss through PDX_PROFILE_ALIAS read in reverse,
//     this repo's existing ruling that the two ids are one officeholder, and
//     the same read is published as window.pdxRosterRec so the card that
//     prints the name and the gate that keeps the seat are one answer rather
//     than two. No second seat-holder table, no second sitting-member lookup,
//     and no person is named in the resolver.
//     NEW SHELL ASSET: /profile-alias.js, 7 KB. profile-evidence.js still owns
//     PDX_PROFILE_ALIAS and is still where entries are added; that file is
//     68 KB of Evidence Locker machinery /voice does not load, so the table
//     alone is copied verbatim onto the lean document and pinned byte for byte
//     to its source by scripts/test-voice-house-member.mjs - the discipline
//     index.html's head prefetch already keeps for its own mirror. Both
//     assignments are ||-guarded, so a document carrying both has one table.
//     THE ROSTER HOLE WE FOUND, AND DID NOT FILL. Where the live index holds
//     NEITHER spelling of a member, the seat still prints empty, because that
//     is the roster genuinely not holding the person and not a bug to paper
//     over. HD-15's defay_h15 is bridged only in ACCT_ALIAS, not in
//     PDX_PROFILE_ALIAS, so nothing here reaches it and HD-15 stays as it was.
//     No person was invented, no bridge was added, and no roster row was
//     written: the fix is a read, and the missing rows remain missing.
//     COPY UNCHANGED. 'No sitting member on hand for this seat' is still the
//     sentence, still with no 'yet', and it is now printed only when the roster
//     is actually empty of that member.
//     No new boards, no /district/* splat, no map change, no equity copy, no
//     score change. BOARD_ROUTES is still one row, /district/ut-sd-3 is
//     untouched, and no location key is renamed, copied or migrated.
//     MIGRATION COST: none. A warm device would otherwise serve a voice.html
//     that never requests the bridge and keep un-naming the seat.
// v233 - THE SITTING MEMBER'S NAME COMES FROM THE SAME ROW THE GATE KEPT.
//     v232 gave the State House seat back its member and left the card able to
//     keep a seat it still could not NAME. Two lanes did it, and both are
//     order defects rather than missing data.
//     THE WALK RETURNED THE FIRST ROW, NOT THE ROW WITH A NAME ON IT. A bulk
//     Firestore load writes a __lite row for every document it lists, and the
//     retired spelling is the one holding the full document: for Utah House
//     District 68 the named record is filed under scott_chew while the
//     canonical key can be holding a thin row with no 'name' at all.
//     _pdxRosterRec() stopped on the first row it found, which answered the
//     GATE correctly - there is a row, the member is here - and the CARD
//     wrongly, because the row it handed back named nobody, so /voice printed
//     'The member who holds this seat is on file' over a person whose name was
//     one key away. The walk now prefers a row carrying a display name and
//     remembers the thin ones, so it still returns non-null for exactly the
//     pids it did before: the gate's existence answer is the same question it
//     always asked, and only WHICH of two rows for one officeholder comes back
//     has changed.
//     AND personOf() ASKED THE WRONG READER FIRST. voice-room.js opened with
//     'return window._pdxPersonById(pid) || null' - compare-table.js's reader,
//     which keys the bundled roster only - and returned its NULL as the final
//     answer. On any document carrying that reader, a pid whose row is filed
//     under a retired spelling ended the walk before the join was ever
//     consulted. window.pdxRosterRec is lane 1 now, no lane can end the walk
//     by answering nobody, and a row that cannot name the person is handed on
//     to the next lane instead of printed as an answer. The last lane returns
//     whatever row was seen, which is the honest 'we hold a row and it names
//     nobody' - and seatHtml already had a sentence for exactly that.
//     STILL ONE OWNER AND ONE READ. No second alias table: voice-room.js reads
//     no ids, no spellings and no rulings about who is whom, and the
//     canonical-to-slug walk is the resolver's single one, asked once. No
//     second seat-holder table, no new lookup, nobody named in the resolver,
//     and PDX_PROFILE_ALIAS gained no entries - HD-15's defay_h15 is still
//     bridged only in ACCT_ALIAS, so HD-15 is still the roster hole v232
//     recorded and still prints empty. Nobody was invented here either.
//     COPY UNCHANGED: 'No sitting member on hand for this seat', no 'yet',
//     still printed only when the roster holds neither spelling of a member.
//     /me is NOT in this pass. It has the same Firestore-only roster shape and
//     does not carry the bridge; that is a known gap, not a fix hiding here.
//     No new boards, no /district/* splat, no map change, no equity copy, no
//     score change, no new shell asset. BOARD_ROUTES is still one row,
//     /district/ut-sd-3 untouched, no location key renamed, copied or migrated.
//     MIGRATION COST: none. A warm device would otherwise serve the v232 pair
//     and keep describing a member both pages can name.
// v234 - ONE PUBLIC ORIGIN: APEX HTTPS ONLY. www AND http 301. NO PRELOAD.
//     THE BUMP IS FOR THE PRECACHED SHELLS, AND ONLY FOR THEM. A tap from the
//     Facebook in-app browser opened the www host over plain http with an
//     ?fbclid= on it, and Xfinity Advanced Security painted 'This site could be
//     risky' over the result. Desktop Chrome and incognito were clean, which is
//     the tell: nothing is wrong with the content. What got scored was the shape
//     of the first hop - cleartext, to the longer of two live hostnames, on a
//     young .fyi, from a webview. So the site stopped having two spellings.
//     https://politidex.fyi is the only public origin now; the apex over http,
//     and www over either scheme, each 301 onto it in ONE hop by three forced
//     rules at the top of netlify.toml. No chain: www does not route via the
//     apex-on-http or via www-on-https first. netlify.toml also gained
//     Strict-Transport-Security on /*, one year, includeSubDomains - which is
//     what upgrades a stale www link before it ever leaves a warm device.
//     NO preload, deliberately: it is a one-way door and this pass does not
//     open it. scripts/test-canonical-and-origin.mjs pins its absence so a later
//     pass cannot add it while believing it is finishing this one.
//     WHY A CACHE_VERSION MOVE IS REQUIRED. netlify.toml and the HSTS header are
//     config and are never cached by this worker, so on their own they would not
//     justify a bump. The shell DOCUMENTS are the reason: every precached HTML
//     entry - '/', '/person.html', '/issue.html', '/spotlight.html',
//     '/ballot.html', '/me.html', '/my-stances.html', '/stances.html',
//     '/evidence.html', '/courts.html', '/mandate.html', '/voice.html',
//     '/money.html', '/library.html', '/district-ut-sd-3.html' - carries a
//     rel=canonical and an og:url in its head, and all of them moved to the
//     apex. Without this rename a warm device would keep serving heads that
//     name the retired host, so a reader's own 'copy link' and every scraper
//     reading the cached DOM would go on publishing the spelling this pass
//     retired. The sitemap's 1,399 entries and the robots Sitemap line moved
//     with them, regenerated from the single ORIGIN in scripts/gen-sitemap.mjs
//     rather than hand-edited.
//     NOTHING ELSE MOVED, AND THAT IS ASSERTED RATHER THAN CLAIMED. Every one
//     of the 114 swept files differs from HEAD by the hostname alone. No new
//     boards, no /district/* splat, no map change, no equity copy, no score
//     change, no new shell asset, no 302 anywhere. BOARD_ROUTES is still one
//     row, /district/ut-sd-3 untouched, /voice keeps both spellings and its
//     personOf, the homepage Voice card is where it was, and no location key,
//     alias or twin-boot engine file was edited - so the twin-boot drift
//     harnesses stay byte-identical by construction.
//     MIGRATION COST: none. A warm device would otherwise keep a shell whose
//     head advertises a hostname that now answers only a redirect.
// v235 - THE FINDER IS /find. THE HOMEPAGE DOES NOT MOUNT THE MAP.
//     v231 fixed two of the three things that froze a phone on 'Who Represents
//     Me': the basemap stopped asking a keyed host for tiles, and the House
//     layer stopped painting 75 polygons on open. The third cause was never the
//     map - it was the HOST. index.html is a 1.5 MB document and every byte of
//     it had to parse before #who-represents-me could move, because the picker,
//     the modal and the 1,200-line map controller were all inside it. A
//     location tap booted the archive homepage to draw a search box.
//     /find IS THE FOURTEENTH SHELL, and it is the same tool: the same search
//     box, the same chamber tabs, the same keyless OSM tiles with the same
//     attribution and no key committed, the same empty-on-open rule, still one
//     layer only after a pin lands, and the geojson still lazy. It opens the
//     modal on arrival, so a reader who taps 'Who Represents Me' gets the map
//     rather than a landing page about one. It does NOT carry the archive: no
//     app.css, no ballot-breakdown.js, no cmp-data.js, no compare-hub.js -
//     tailwind plus shell-chrome plus the picker, a twelfth of what it left.
//     index.html LOST THE MAP CHUNK, which is the other half of the bump. The
//     Leaflet arm is gone from its PDXLazy, the picker and modal markup are
//     gone, the controller is gone, and #pdx-district-map-styles holds only the
//     three families the front page still paints. The three indicator functions
//     did NOT move: they paint homepage DOM and have live external callers, so
//     they are re-homed in their own IIFE on the page that owns that DOM.
//     #who-represents-me still prints the reader's seats from the saved
//     location; it just has no map in it. person.html lost the same dead
//     Leaflet arm from its own copy of the loader, so the copy stays a copy.
//     NO LOCATION KEY WAS RENAMED, COPIED OR MIGRATED, and the location keys
//     are untouched. voter-hub-location.js is still the single owner of the
//     record, the modal gate, the geocode ceiling and pdxRepsForMe(); there is
//     no second resolver, PDX_LOC_KEY is spelled the way it was and
//     _pdxLocWasChosen is the same flag. The trip back is the existing
//     PDXReturn owner, one 'next' param against the same allow-list:
//     /find?next=/voice saves and lands on /voice with the seats it resolved.
//     The ONE addition is a one-shot sessionStorage fact, 'pdx_finder_confirm',
//     spent on read - it carries no location, and it exists only so the Home
//     Team onboarding that used to fire inside the confirm handler still fires
//     when the reader arrives back on the front page.
//     WHY A CACHE_VERSION MOVE IS REQUIRED. Two precached shell documents
//     changed: '/' no longer requests Leaflet and no longer holds the
//     controller, and '/find.html' is new to the list. A warm device would
//     otherwise keep the fat homepage that mounts the map and have no offline
//     copy of the address every location tap now goes to.
//     No new boards, no /district/* splat, no equity copy, no score change, no
//     alias entry, no money pill. BOARD_ROUTES is still one row and
//     /district/ut-sd-3 is untouched.
//     MIGRATION COST: none. A warm device would otherwise keep a homepage whose
//     location tap loads a map chunk that is no longer part of it.
// v236 - SEARCH ON /find NO LONGER RELOADS /find.
//     v235 moved the finder onto its own document and the search box stopped
//     working the moment it got there. Tapping Search made the modal blink out
//     and reopen empty: the typed address was gone, no geocode was ever issued,
//     and 'Show boundaries' could sit on 'Loading...' forever with no fail line.
//     ONE ROOT CAUSE, THREE SYMPTOMS. The controller read the location owner
//     once, while it was being PARSED - 'var PDXF = window.PDXFinder'. On
//     index.html that was safe, because voter-hub-location.js was a plain sync
//     tag above it. On /find that file is deferred and the controller is an
//     inline tag, so the read ran first and came back undefined. Opening the
//     finder touches no PDXF, so nothing looked wrong until the first tap that
//     used the network: PDXF.abort() threw on line one of the search, ahead of
//     the busy state and the note, which is why the query was dropped and no
//     lookup left the phone. The throw then escaped a <form onsubmit='...;
//     return false'> before its 'return false' could be reached, so the browser
//     ran the form's DEFAULT action and navigated to this same page - the blink
//     was a real page load, and the 'blank picker' was the arrival boot doing
//     its job over a fresh document. The same undefined read threw out of
//     fetchGeo before loadAndShow had attached its .catch, which is the
//     spinner that never cleared.
//     THE OWNER IS NOW RESOLVED PER CALL, so parse order cannot matter again,
//     and it is still the same owner: every arm delegates to the PDXFinder that
//     voter-hub-location.js publishes. A SEARCH IS ALSO NO LONGER A
//     SUBMISSION - the form is gone and the control is a type='button', with
//     Enter wired explicitly - so no future throw in the search path can turn a
//     keystroke into a navigation. What the form was carrying for free, a
//     phone keyboard that shows an action key and a search landmark, is
//     declared on the field instead of quietly lost with it. Both boundary call sites route a synchronous
//     throw to the same fail line, which carries Try again, and the request is
//     still issued in the same tick so the canvas in-flight guard still sees
//     it. The arrival open is owed once per page load and takes a flag to
//     prove it; the typed query survives a legitimate remount; a failed
//     geocode keeps the modal up and says 'Couldn't find that address - try a
//     street number', with the city/county selector still under it.
//     WHY A CACHE_VERSION MOVE IS REQUIRED. '/find.html' is a precached shell
//     document and it changed. A warm device would otherwise keep serving the
//     copy whose Search button reloads the page.
//     NO LOCATION KEY WAS RENAMED, COPIED OR MIGRATED. The record, PDX_LOC_KEY,
//     _pdxLocWasChosen and pdxRepsForMe() are untouched, there is still exactly
//     one resolver, and the layer URLs are the same absolute UGRC endpoints
//     over the same keyless OSM basemap. No new boards, no /district/* splat,
//     no equity copy, no score change, no alias entry, no money pill.
//     BOARD_ROUTES is still one row and /district/ut-sd-3 is untouched.
//     MIGRATION COST: none. Nothing stored changed shape or name.
// v237 - ON /find, A TAP ON A DISTRICT NOW VISIBLY SELECTS IT.
//     The finder would resolve a district and the reader could not tell. The
//     gold info bar said 'State House District 15', the chamber chip filled in
//     and the confirm button armed itself correctly - all of it below the fold,
//     with no way to reach it. The modal box is a fixed-height column with
//     overflow:hidden and NOTHING INSIDE IT COULD SCROLL, so on any short
//     viewport the foot of the panel was not scrolled past, it was CUT OFF, and
//     the foot of the panel is where the commit button lives. Head, search box,
//     result banner, chamber toggle, map, hint, info bar, chips and actions is
//     about a thousand pixels of content; a 667px phone, once the result banner
//     appears, has roughly six hundred to put it in. That is the whole of
//     'confirm is off-screen', and most of 'taps aren't landing' with it: the
//     taps were landing, into a part of the panel the reader could not see.
//     THE PANEL SCROLLS NOW and the commit row is sticky to the foot of that
//     scrollport, so 'Use State House District 15' is on screen the instant a
//     tap or a search resolves one. The box is sized in dvh rather than vh,
//     because vh on a phone is the height WITHOUT the collapsing toolbar and can
//     be taller than the screen actually is, and the map is given a height of
//     its own instead of flex:1 - taking 'whatever is left' is how a 300px floor
//     under the map became a clipped foot on the panel. The close button and the
//     flag stripe stay pinned to the box, outside the scroll.
//     THE STATUS PANEL IS A MESSAGE, NOT A LID. It covers the whole canvas at
//     z-index 600 and it took the taps aimed at the polygons underneath. That is
//     not only a loading-time annoyance: the fail line and the retry prompt are
//     shown over a map that may ALREADY be painted - switch chamber, the new
//     layer fails, the old polygons are still drawn - and there the curtain
//     silently swallowed every pick until the reader found 'Try again'. It
//     passes taps through now; its own buttons opt back in, and the canvas
//     handler's in-flight guard is what stops a tap during a load stacking a
//     second request.
//     AND A PICK IS RECORDED BEFORE ANYTHING THAT CAN FAIL. A tap owes the
//     reader two visible things - the chip and the armed confirm bar - and the
//     restyling, the area lookup and the record write are bookkeeping that has
//     more ways to fail on this document than it had on the homepage, because
//     /find does not carry ballot-breakdown.js. The restyle used to run first,
//     so a Leaflet throw on a rebuilt path took the chip and the button with it.
//     State and UI first; nothing downstream can take them back. The confirm bar
//     also names what it would commit now, because when it is the only
//     acknowledgement a tap gets, 'Use this location' names nothing.
//     THERE IS STILL ONE PICKER: the per-feature onEachFeature binding is the
//     homepage's, unedited, and the canvas-level handler still stands down the
//     moment polygons are drawn. No second listener races the first. A
//     CACHE_VERSION MOVE IS REQUIRED because '/find.html' is a precached shell.
//     NO LOCATION KEY WAS RENAMED, COPIED OR MIGRATED. No new state, no new
//     board, no PDXFinder rewrite: PDX_LOC_KEY, _pdxLocWasChosen and
//     pdxRepsForMe() are untouched, BOARD_ROUTES is still one row, and the
//     city/county door is still at the foot of the panel. MIGRATION COST: none.
// v238 - /find NOW OWES THE RECORD ALL THREE SEATS BEFORE IT LETS YOU LEAVE.
//     Confirm with one chamber picked wrote that one district and handed off to
//     PDXReturn, which dumped the reader on '/' with a third of an answer. The
//     front page then read 3 of 6: Governor and both Senators, a State House
//     number sitting in the record with nobody on file for it, and the Senate
//     and U.S. House rows blank. Two separate faults about the same partial.
//     THE CONGRESSIONAL DISTRICT WAS A DIFFERENT KIND OF THING. It lived in a
//     private _searchCongress that only an address search could set, and every
//     legislative polygon tap set it back to null - so a reader who searched
//     their address and then tapped their House district DELETED the U.S. House
//     seat the search had just resolved. It is a slot in _selected now, next to
//     the other two, written by the one writer (selectDistrict) and shown on a
//     chip of its own in the chamber row.
//     A POINT ANSWERS ALL THREE LAYERS, NOT ONE. A geocode already did; a tap
//     resolved only the chamber whose toggle happened to be active. resolveAllAt
//     runs point-in-polygon against House, Senate and U.S. House at the tapped
//     latlng - the same point, three answers - and a Leaflet path click carries
//     latlng exactly as a canvas click does, so the polygon handler and the
//     tap-to-load path share it rather than having two ideas of how many seats a
//     tap is worth. Each boundary fetch is caught on its own: a congress layer
//     that 500s can no longer take House and Senate down with it, and a layer
//     whose polygons do not contain the point never un-sets a seat.
//     CONFIRM IS A GATE. On House + Senate + U.S. House it commits and leaves
//     exactly as before. On anything less it does NOT navigate: it advances the
//     toggle to the missing chamber and says which one. A House-only pick moves
//     the reader to Senate, then to U.S. House, and the sticky action row names
//     what is still missing the whole time - 'Still missing: State Senate and
//     U.S. House' - inside the pinned element, above the button it explains.
//     A GATE THAT CANNOT BE OPENED DELIBERATELY IS A WALL, so there is a second,
//     plainly labelled way out: 'Save these 2 seats only' / 'Save this one seat
//     only', which commits the partial answer and states its own count.
//     AND ON THE HOMEPAGE, A LOCATED DISTRICT IS NOT AN UNRESOLVED AREA. The
//     reps band printed 'State House . District 4' as a row label and 'Not
//     resolved for your area yet' as that same row's headline - two statements
//     about one seat, the louder one false, telling a reader whose district was
//     located perfectly well to go and fix their location. There are three kinds
//     of gap: a statewide seat with no record ('No record on file yet'), a
//     district located with no member ('District 4 - no member on file yet',
//     'nothing to fix on your end'), and a district that could not be placed at
//     all, which keeps the old wording because there it is true. The seat count
//     still reports 5 of 6 and now says '1 district located, member not on file'.
//     WHY A CACHE_VERSION MOVE IS REQUIRED. '/find.html' and '/index.html' are
//     both precached shells and both changed, as did who-represents-me.js.
//     NO LOCATION KEY WAS RENAMED, COPIED OR MIGRATED. PDX_LOC_KEY,
//     _pdxLocWasChosen and pdxRepsForMe() are untouched, there is still one
//     resolver and one writer, no new state, no new board, no new route.
//     MIGRATION COST: none. Nothing stored changed shape or name.
// v239 - ONE ROSTER ON THE FRONT PAGE, AND /find DRAWS ALL THREE CHAMBERS.
//     The homepage shipped 'Who Represents You Now' TWICE. #wrm-reps near the
//     top and #vh-district-strip down in the Voter Hub printed the same six
//     seats, the same Compare / Work-this-seat strip under each one, and two
//     different spellings of every empty state - and the lower one was the
//     stale spelling. It still said 'NOT RESOLVED YET' on a House seat the map
//     had already placed, because its wording predates who-represents-me.js
//     learning to tell 'we have no district for you' apart from 'we have your
//     district and nobody on file for the seat'. Two owners for one question is
//     two answers the moment they disagree, and they disagreed.
//     THE DUPLICATE IS DELETED, NOT REWORDED. window._vhSyncDistrictStrip is
//     768 lines lighter: it empties the host it used to paint and forwards to
//     PDXWhoRepresentsMe.sync(), so its five guarded callers all still work and
//     there is one renderer at the end of every one of them. What stands in that
//     position now is the one thing it actually needed - a link back to the band
//     that answers the question. A link, not a roster. who-represents-me.js did
//     not need a byte for this: it was already the owner, which is the point.
//     THE LOCATION HEADER NOW NAMES EVERY DISTRICT IT HAS. 'YOUR DISTRICTS' read
//     one chamber out of three, because only the U.S. House lookup fell back to
//     the location record when the curated ballot had no row for it; the two
//     legislative lookups ended at null. It reads pdxRepsForMe() now - the one
//     resolver, with its whole precedence chain - and prints a segment per
//     located chamber. Statewide seats are excluded: a statewide seat has no
//     district and must never be printed as one.
//     ON /find, THE OTHER TWO CHAMBERS STAY ON THE MAP. The active layer is full
//     colour, in front and clickable; the other two are drawn at 25% opacity,
//     sent to the back and given pointer-events:none, so a tap can only ever
//     reach the hot layer. A tap still runs resolveAllAt and still writes all
//     three seats - the faint layers are context, not a second picker. Switching
//     chamber repaints the roles instead of removing and re-adding layers, which
//     is why the ghosts survive the switch. Tooltips stay bound on every path so
//     they work the moment a layer goes hot; a ghost is unreachable by a pointer,
//     so in practice it never shows one.
//     A CACHE_VERSION MOVE IS REQUIRED because '/' and '/find.html' are both
//     precached shell entries and both changed. voter-hub-location.js changed
//     too and is runtime-cached by design, so it arrives fresh on its own. Those
//     three files are the whole change: no new state, no new board, BOARD_ROUTES
//     is still one row, and there is still one resolver and one writer.
//     NO LOCATION KEY WAS RENAMED, COPIED OR MIGRATED. PDX_LOC_KEY,
//     _pdxLocWasChosen and pdxRepsForMe() are untouched, and a reader already
//     holding a record sees the same record - with one roster under it instead
//     of two. MIGRATION COST: none. Nothing stored changed shape or name.
// v240 - THE U.S. HOUSE RESOLVES IN EVERY STATE, ONE STATE'S LINES AT A TIME.
//     A reader in Columbus opened 'Who Represents You Now' and read three
//     blanks. Two were honest - PolitiDex draws no state legislative lines
//     outside Utah - but the third was not: the roster held a district-keyed
//     file for the member of that reader's U.S. House seat, and the only thing
//     in the way was that the only congressional geometry here was Utah's.
//     /find NOW LOADS ONE STATE'S CONGRESSIONAL LINES, AFTER IT HAS A STATE.
//     find.html carries a 51-row table (name, FIPS, USPS) and one query against
//     Census TIGERweb layer 4 - the 119th Congress, the vintage the roster's
//     district keys are; layer 0 is the 120th and would hand a reader whoever
//     holds the same-numbered seat on a different map. The geocode stages its
//     state first, so the request is built for the state actually searched, and
//     outside Utah the fetch set narrows to congress alone - an Ohio address
//     never pulls Utah's legislative FeatureServers, and no national layer is
//     ever fetched or painted. Utah keeps UGRC, which is the NEWER map: the
//     court-ordered 2026 lines the Census does not serve yet.
//     A SEAM MISS IS ASKED ONCE AND THEN LEFT BLANK. A point the simplified
//     lines miss goes to the unsimplified service as a point-intersect query;
//     no answer there means an empty seat. There is deliberately no
//     nearest-centroid fallback for congress, because the nearest centroid
//     across a whole state is a coin toss between two sitting members.
//     ONE PIN, AND A TAP MOVES IT. A tap drops the same marker a geocode drops,
//     at that latlng, and resolveAllAt runs at the pin rather than somewhere
//     inside the polygon. Re-tapping moves it instead of adding a second.
//     ONE LOOKUP TURNS A DISTRICT INTO A PERSON. _pdxUsHouseSeat(state,
//     district) matches the roster's district-qualified states. A row
//     that does not say which district it holds is never placed in one, so a
//     bare-state leadership record is not somebody's representative; a district
//     claimed twice resolves to NOBODY rather than to whichever row indexed
//     first; district 1 may answer an at-large seat but an at-large row never
//     answers district 2.
//     THREE BLANKS, THREE SENTENCES, STILL NO GUESSED NUMBER.
//     districtsResolvable did NOT widen - it gates the state legislative
//     geometry, which did not move. Two narrower flags sit beside it so the
//     broad one stayed true: congressMapped, and a per-level 'mapped'. A
//     located district with nobody on file still says so; a seat we can map but
//     have not placed says so and points at the finder; a seat we do not map
//     keeps the flatter admission. The homepage, the band's scope note and Door
//     2's chrome stop grouping the U.S. House with the two seats we cannot
//     resolve. BOARD_ROUTES is still one row, no /district/* splat, /find still
//     one-shots boot, ghosts only among layers actually loaded.
//     A CACHE_VERSION MOVE IS REQUIRED because '/' and '/find.html' are both
//     precached shells and both changed; voter-hub-location.js,
//     who-represents-me.js and scope-chrome.js are runtime-cached by design.
//     NO LOCATION KEY WAS RENAMED, COPIED OR MIGRATED. A saved record now
//     carries the state the reader resolved in rather than a stamped 'Utah'.
//     MIGRATION COST: none. Nothing stored changed shape or name.
// v241 - THE FINDER RETURNS YOU TO THE DOOR YOU CAME IN BY, AND UTAH'S STORY
//     STAYS UTAH'S. Three loose ends from taking the U.S. House national.
//     THE DOOR. Who-Represents-Me is a band on the front page; its picker
//     lives on /find. The band's map and address buttons called the shared
//     openers, which compose the trip as finderHref(here()) - and here() on
//     the homepage is '/'. So a reader who pressed 'Change on map' inside the
//     band set a district and came back to the top of the hero, thousands of
//     pixels from the six rows they had just resolved, with the arrival chrome
//     running over them. PDXReturn already answered this: settled() falls back
//     to '/#who-represents-me' when a confirm carries no intent. So the band
//     now walks to the finder itself and sends NO next, and finderArrival
//     leaves an arrival that named the band alone rather than opening the team
//     builder or scrolling down to the ballot. Fixed at the kickoff, not inside
//     PDXReturn: the welcome flow and Start Here also send next=/ and do want
//     the homepage's onboarding back.
//     THE 2026 STORY IS ONE STATE'S. The court-map banner, the layer hint and
//     the info panel all named a 2025 ruling and a 2026 remap because they
//     were hung on 'the congressional layer is showing' - true while that
//     layer was Utah's only. A reader in Flagstaff was shown a Utah court
//     ruling as the reason their own lines look the way they do. All three are
//     gated on utahScope() now; every other state is named with its own name
//     over TIGERweb's 119th lines, with no ruling behind them and no sentence
//     about one.
//     AND THE STATUS LINE COUNTS THE SEATS THAT EXIST. 'all three of your
//     districts' is a miscount in 49 states and DC, and it sent readers
//     hunting for two toggles that are hidden because their state has no
//     legislative map here. seatsPhrase() and allSetPhrase() read SEATS, the
//     same list missingSeats() and confirmState() walk, so Utah's wording is
//     unchanged and a one-seat state is told about one seat. The confirm
//     button says 'Use this district:' over a single number.
//     THE TAP ASKS BEFORE IT READS. It used to resolve against whatever lines
//     were loaded and reverse-geocode the state in parallel, so a press across
//     a state line ran point-in-polygon over the wrong state's polygons,
//     painted them, printed the wrong banner, and only then re-scoped.
//     Containment in geometry we hold is proof of state and still answers
//     instantly; every other tap is geocode, then setScopeState (which drops
//     all three chambers and the picks made on them), then that state's lines,
//     then the district. A point in no state we can name says so and selects
//     nothing - there is no nearest state. loadAndShow only draws now, which
//     retired the 'outside X's State House map' sentence for good.
//     NO NEW STATES, BOARDS OR KEYS, AND NO LOCATION KEY MOVED. The same
//     record, the same owner, the same politidex_voter_location it has
//     always been written to - not renamed, not copied, not migrated.
//     BOARD_ROUTES still one row, and no equity copy anywhere near it.
//     MIGRATION COST: none - two precached shells revalidate on the bump.
// v242 - THE BADGE DRAWS YOUR STATE, DETECT SURVIVES THE SAVE, AND THE HOUSE
//     SEAT COMES FROM THE DISTRICT. Three corrections to the located face of
//     Who-Represents-Me, all of them the same defect: a surface answering a
//     question it had not actually been asked.
//     THE SILHOUETTE. The location card's map badge was a hardcoded Utah
//     rectangle with the Wyoming notch cut out of it, drawn under the words
//     YOUR VOTING LOCATION for every reader in the country. Once the finder
//     could place all fifty-one, that was a picture of the wrong state beside
//     the right city. index.html now carries one generalized outline per state
//     and the District, fitted into the badge's own viewBox with the aspect
//     ratio kept, and _vhPositionLocPin paints the saved state's. A place we
//     hold no outline for draws an EMPTY frame rather than a guess, and the
//     Utah county pin is refitted to the same projection its outline was
//     generated with, so the pin lands inside the shape.
//     DETECT STAYS. It was empty-state only, so a reader whose saved record
//     was a coarse state-and-nothing guess - or who had moved - could only
//     correct it through the map picker on /find. It now stands in both faces
//     of the card, same element, same id, same handler, one Detect in the
//     document, and still nothing detects without a tap.
//     THE HOUSE PID IS DISTRICT-QUALIFIED IN UTAH TOO. The resolver took it
//     from the curated ballot of the reader's AREA first, which is a different
//     question from who holds the district the record names; a congressional
//     district the 2026 map places and the 119th roster does not key was
//     answered with a real member of a district the reader is not in.
//     _pdxUsHouseSeat answers it everywhere now, with the district-qualified
//     memo behind it and the curated ballot only on a cold roster. An unkeyed
//     seat reads 'District N - no member on file yet', which is true.
//     AND THE BAND JOINS THE ROSTER THE WAY /voice DOES. Its rows asked
//     _pdxPersonById alone - CMP_DATA, keyed by canonical pid - so a seat
//     resolved under a retired spelling printed the id where the name goes.
//     pdxRosterRec is the alias-aware join and it is asked first, so HD-68
//     names Scott Chew on both surfaces or on neither.
//     NO NEW BOARDS, AND NO LOCATION KEY MOVED. The same record, the same
//     owner, the same politidex_voter_location - not renamed, not copied, not
//     migrated - and no new key for the outlines, which are static data in the
//     one document that has a badge.
//     MIGRATION COST: none - the precached shell revalidates on the bump.
// v243 - THREE MORE DISTRICT BOARDS, AND THE SHELL LEARNED WHICH ONE IT IS.
//     /district/ut-hd-16, /district/ut-sd-7 and /district/ut-cd-2 opened beside
//     /district/ut-sd-3: the same three bands, the same module, the same
//     allow-list discipline. district-board.js is parameterised by seat and was
//     NOT forked; each document declares its own seat twice and the module
//     never infers one from the path.
//     THE PRECACHE GREW BY THREE DOCUMENTS, NOT BY A PATTERN. SD-3's document
//     was already a shell asset, so its three siblings are too - a board that
//     is instant offline on one address and a network round trip on the next
//     three is the same page behaving three ways.
//     AND THE OFFLINE BRANCH STOPPED ANSWERING WITH SD-3. It matched one
//     document for one address, which was correct while there was one. With
//     four it had to become a MAP from path to that path's own document, or an
//     offline reader at /district/ut-cd-2 would have been handed Utah Senate
//     District 3's heading over UT-2's URL - a cached page confidently naming
//     the wrong member of the wrong chamber, which is the exact failure the
//     district lane exists to prevent. DISTRICT_BOARD_DOCS is that map, keyed
//     by the twelve exact paths netlify.toml actually rewrites; a path with no
//     entry falls through to '/' and names nobody.
//     NO SPLAT ANYWHERE. Not in the nav regex, not in netlify.toml, not in
//     BOARD_ROUTES, not in the Function's BOARD_SEATS. Four boards means four
//     named rows in each of them, and a seat that is not on the list still
//     prints 'Board not on hand for this seat' on /voice.
//     NO NEW KEY, NO NEW STORE, AND NO COUNT THAT IS NOT READ. The counts on
//     the three new boards are structurally zero until something is filed, and
//     all three say so in words rather than dressing a 0 as data.
//     AND NO LOCATION KEY MOVED. The congressional board loads
//     voter-hub-location.js because that module owns the one answer to 'who
//     holds this congressional district' and band 1 refuses to write a name
//     down. It is the same record, the same owner, the same
//     politidex_voter_location - not renamed, not copied, not migrated - and
//     nothing on that page asks it where the reader lives: there is no 'you are
//     in UT-2' line, no personal residency, no saved-location read of our own.
//     MIGRATION COST: none - four precached shells revalidate on the bump.
// v244 - THE SEATS CARD: ONE OBJECT A READER CAN ACTUALLY SEND SOMEBODY.
//     Who-Represents-Me answered the most useful question on the site and
//     produced nothing that survived leaving the page - every control in the
//     band is a destination, and a reader who had just learned the six people
//     with power over them had one move: screenshot it. A screenshot carries no
//     address back and no way for the recipient to ask the same question.
//     So the band mints ONE card. Its own place, the seats that record actually
//     resolved, the sitting names on hand, and two addresses: the finder, so the
//     recipient can ask the same question, and the district room, so the sender
//     can go back to theirs. A text block, a copy control, a link copy, and a
//     native share sheet where the browser has one.
//     IT LISTS ONLY WHAT RESOLVED, AND SAYS THE REST IN WORDS. A Missouri card
//     carries two Senate seats and a Governor - no State House line, no State
//     Senate line, no district - and then one sentence per KIND of gap: we draw
//     state legislative lines in Utah only; a congressional seat that is drawn
//     but not pinned is one tap from filled; a statewide seat with no file on
//     hand is our coverage rather than their geometry. A blank line in a text
//     block somebody forwards reads as a formatting bug, never as an admission.
//     THE SEAT LINES ARE THE BAND'S OWN. Every line is lv.distLabel - the same
//     string the row above it printed - off the same window.pdxRepsForMe() walk,
//     threaded in rather than re-read. The card and the rows cannot name
//     different people, which is the rule this band was reorganised around once
//     already.
//     THE ADDRESSES ARE APEX, HTTPS AND LITERAL, unlike every other share
//     builder in the app: those anchor on location.origin because they open a
//     record on whatever host the reader is standing on. This one is pasted into
//     a message with no referrer, so a card minted on a preview deploy that
//     carried that host would send its recipient somewhere they cannot reach.
//     NO PRECACHED FILE CHANGED. who-represents-me.js is a RUNTIME entry and the
//     runtime bucket is unversioned, so this bump swaps nothing the card needs -
//     it moves because the suite holds every pass to a version ahead of HEAD.
//     The panel's stylesheet is injected by the module rather than added to
//     index.html, whose <style> sits above every COPIED VERBATIM byte range in
//     the repo; that document is untouched by this pass.
//     NO NEW LOCATION KEY, NO WRITE, NO COUNTER. The saved location stays the
//     one politidex_voter_location the resolver owns - not renamed, not copied,
//     not migrated - and the card reads it only by asking pdxRepsForMe().
//     Minting is the event: one pdx:seats:card CustomEvent per card, deduped on
//     the card's own text, carrying counts and a state and never a pid or a
//     name. Copying twice and sending once is still one card.
//     NOT A COMPOSER, NOT A FIFTH BOARD. No per-network buttons, no mailto, no
//     draft to an official; BOARD_ROUTES is still four named rows and there is
//     still no /district/* splat. Detect, the locbar map badge and the four
//     district boards are untouched.
//     MIGRATION COST: none. Nothing stored changed shape or name.
// v245 - THE HALLWAY NAMES WHO SITS IN THE SEAT.
//     /voice listed a Layton reader's six seats and named nobody in three of
//     them. The State House card read "No sitting member on hand for this seat"
//     for HD-16 and the State Senate card read it for SD-7 - and BOTH of those
//     seats have a board, so the hallway printed "Open board" directly under a
//     sentence saying nobody holds the seat the door belongs to. One tap away,
//     the board itself named Trevor Lee and Stuart Adams.
//     IT WAS NOT THE SEAT LIST AND IT WAS NOT THE GATE. pdxRepsForMe() is the
//     one seat list and it already asks the right joins: _pdxUsHouseSeat() for
//     the congressional seat, pdxSeatedMemberFor() for the two legislative ones.
//     The second is declared inside ballot-breakdown.js, 407 KB voice.html
//     deliberately does not load, so the call site was on the page and the
//     function was not - the resolver failed soft to null exactly as written,
//     and the card printed the sentence that means "nobody holds this".
//     NEW SHELL ASSET: /seated-member.js, 9 KB. The three district->pid tables
//     and the one lookup over them, copied VERBATIM out of ballot-breakdown.js
//     and byte-pinned to it by scripts/test-voice-sitting-member.mjs.
//     ballot-breakdown.js stays the owner and stays untouched; this is the same
//     lifting /profile-alias.js already is on the same document, against the
//     same page, and it is precached beside it: together they are what let a
//     cold, offline hallway name a member instead of reporting a vacancy.
//     THE FILL IS IN THE SEAT LIST'S OWNER, ASKED ONLY WHERE THE RESOLVER CAME
//     BACK BLANK. district-voice.js's seatsForMe() takes lv.pid first, always,
//     and consults the joins only for a level with no pid on it; voice-room.js
//     is unchanged and stays a printer with no seat key, chamber or state in it.
//     TWO LANES AND THEY DO NOT SWAP. U.S. House goes to _pdxUsHouseSeat() with
//     the roster's own state STRING ('Utah', never 'UT' - _pdxStateName reduces
//     'UT' to "ut", which matches no roster record ever written), so a Missouri
//     reader's CD is named too, and the curated congressional table is NOT read
//     for it: a written-down pid is a second answer to a question a
//     court-ordered map can change. State House and State Senate go to
//     pdxSeatedMemberFor() gated on the composed seat key - that table is keyed
//     on a district NUMBER with no state of its own, so asked bare it answers
//     'tlee' for House District 16 anywhere on earth.
//     THE EMPTY SENTENCE IS STILL REACHABLE AND STILL UNWORDED. An absent
//     module, a join that answers nothing and a seat outside the one state that
//     table covers all hand down '', and the card says "No sitting member on
//     hand for this seat" - no "yet", no promise. A pid that resolves with no
//     roster row to name it keeps the printer's OTHER sentence, "The member who
//     holds this seat is on file", plus a working door - unchanged by this pass.
//     NOT A FIFTH BOARD. BOARD_ROUTES is still four named rows, there is still
//     no /district/* splat, no composer, no score and no equity copy; the four
//     board documents and district-board.js are untouched by this pass.
//     MIGRATION COST: none, and no location key is migrated, renamed or copied.
//     Nothing stored changed shape or name, no store was added, and the saved
//     location is still read only through the resolver - seated-member.js is
//     keyed on a SEAT, never on a reader, and touches no localStorage at all.
// v246 - A PID FROM ANOTHER DISTRICT CANNOT SIT ON THIS CARD.
//     A district card is keyed by CHAMBER + NUMBER, and both /voice and the
//     Voter Hub's represents-me rows took the resolver's pid on sight. Inside
//     Utah that pid's first source is the CURATED COUNTY SLATE, which is a file
//     about an election in a county rather than a map of a district. Layton is
//     HD-16 / SD-7; the Davis slate carries Jerry Stevenson (SD-6) and Ariel
//     Defay (HD-15). So the State Senate District 7 card read "Sitting member:
//     Jerry Stevenson" above a board door into Stuart Adams's room, with
//     Stevenson's own file one tap away saying District 6, and the District 16
//     card read "The member who holds this seat is on file" over Defay's
//     nameless row while the board beside it was Trevor Lee's.
//     ONE NEW READ, PUBLISHED BY THE RESOLVER: window.pdxSeatClaim(pid, seatKey,
//     district) answers 'match' | 'mismatch' | 'unknown' from the record's own
//     `office` and `state` fields, beside the congressional join that already
//     reads them. It resolves nobody and returns no pid, so it cannot become a
//     second answer to who holds a seat. The chamber comes from `office` because
//     it cannot come from the number: both state chambers write "UT District 7".
//     ONE WALK, TWO CALLERS: district-voice.js seatPidFor() drops a mismatched
//     pid and never restores it, prefers the chamber-and-number-keyed district
//     table where the resolver's pid is unverified or too thin to print as a
//     name, and keeps the resolver's own answer everywhere else. /voice's seat
//     list and who-represents-me.js's rows both go through it, so the two pages
//     cannot disagree about the reader's senator in one visit. A statewide row
//     has no number to disagree with and is untouched.
//     'unknown' IS NOT A VACANCY. A cold roster, a flattened payload and a thin
//     row all land there, and a pid the page cannot name yet still prints the
//     "on file" sentence with a working door to the person file. The empty
//     sentence is reached only where nothing resolves at all.
//     STILL NOT READING THE LEGISLATIVE TABLE FOR A NON-UTAH READER: that lane
//     is gated on the composed seat key, which only Utah composes, so a Missouri
//     card asks nothing and names nobody. ballot-breakdown.js is still not on
//     /voice; seated-member.js still owns the tables there, byte-pinned.
//     voice-room.js is still a printer. BOARD_ROUTES is still four named rows -
//     no /district/* splat, no fifth board, no composer, no score, no equity.
//     MIGRATION COST: none, and no location key is migrated, renamed or copied.
//     Nothing stored changed shape or name and no store was added; this pass
//     only decides which already-resolved pid a card is allowed to print.
// v247 - UTAH HOUSE DISTRICT 15 HAS AN ADDRESS, AND IT IS THE FIFTH.
//     /district/ut-hd-15 is a document now, on the contract district-ut-sd-3.html
//     wrote: the same shell, the same three bands, the same district-board.js
//     parameterised by a seat the document declares twice, and one more row in
//     each of the four allow-lists that decide whether a board exists -
//     BOARD_ROUTES, BOARDS, the Function's BOARD_SEATS, and three exact
//     rewrites in netlify.toml. STILL NO /district/* SPLAT. The list went from
//     four named rows to five and the reason it is a list did not change: the
//     pattern form would publish a board for all 75 Utah House seats, 72 of
//     which have no document, no reader and no room.
//     THE NEIGHBOUR EXAMPLE MOVED TO HD-14. HD-15 was this codebase's canonical
//     "seat with a member, a person file and no board", cited in netlify.toml,
//     in district-voice.js and in HD-16's own head. Opening it meant moving
//     that role to a seat that really has no document rather than quietly
//     deleting the counter-example, so HD-14 (lisonbee_h14) carries it. HD-16
//     already had a document and keeps it; HD-14 does not and stays off.
//     BAND 1 IS THE ROSTER AND NOTHING ELSE: defay_h15, "Utah State
//     Representative", "UT District 15 (Layton, Davis County)" - the office
//     string as cmp-data.js spells it, printed verbatim, no bio and no score.
//     /voice AND THE HUB NOW NAME HER. The one thing missing was a reverse
//     read: PDX_PROFILE_ALIAS had no ariel_defay -> defay_h15 row, so a lean
//     document whose people index files the full record under the name slug
//     asked for the canonical key, got nothing, and printed "The member who
//     holds this seat is on file" over a person one key away. v232 and v233
//     both recorded that hole rather than filling it. It is filled: same walk
//     as Chew, the named row wins over a nameless __lite under the canonical
//     key. ACCT_ALIAS has held the same pair since July 2026, so this is not a
//     new claim about who is one person.
//     THE COUNTS ARE STRUCTURALLY ZERO, as they are on every other board:
//     bands 2 and 3 read /api/district-board and the archive, nothing in the
//     markup is an integer, and offline they say they could not READ.
//     OFFLINE, THIS PATH IS THIS DOCUMENT: '/district-ut-hd-15.html' joins the
//     precache list, ut-hd-15 joins DISTRICT_BOARD_NAV_RE's literal alternation
//     and DISTRICT_BOARD_DOCS, so a cold /district/ut-hd-15 is never answered
//     with SD-3's heading or HD-16's member. Fifteen exact spellings now - five
//     aliases by three forms.
//     NOT IN THIS PASS: no composer, no Stripe, no equity copy, no new scrape
//     (every fact above was already in cmp-data.js and the applied migration),
//     and SD-6 was left closed.
//     MIGRATION COST: none, and no location key is migrated, renamed or copied.
//     No store changed shape or name; a warm device re-downloads the shell once
//     because the version string moved, and one new document joins it.
// v248 - THE ISSUE DRAWER PRINTS THE VOTE, NOT HOW WE CODED IT.
//     Under each roll-call row the ledger printed the mapping rationale -
//     "follows the H.J.Res. 78 precedent", "filed as the primary row rather
//     than as the mirror", "the discriminator is one the record already wrote
//     down". That is curation, not record. It is gone from under the votes and
//     from the one-sentence line above the table; the same notes now sit at
//     the foot of the existing How this is scored disclosure, once per
//     measure, under "Method notes - how these rows were coded, not what the
//     vote was". The first screen is the inventory and nothing else: finding,
//     bills/acts, for/against, the same-measure line, the table.
//     VOTE AND DIRECTION STAY TWO COLUMNS. Yea/Nay is the clerk's word; for/
//     against is the issue. Lee on Protect Public Lands still reads 2 measures
//     - 2 acts - 0 for - 2 against with both rows Yea on passage.
//     NO NON-ROLL-CALL EVENTS. The archive has no sourced place to hang a
//     withdrawn rider, so none is drawn and no fake act row is added.
//     Scores, Direction Match, NEVER_FEEDS and the publication floor are
//     untouched. MIGRATION COST: none, and no location key is migrated,
//     renamed or copied; consistency.js is precached, so the shell moves one
//     version.
// v249 - A MEASURE WITH NO BILL PAGE HERE LINKS TO CONGRESS.GOV.
//     Lee's Protect Public Lands drawer names H.J.Res. 131 and H.J.Res. 140, and
//     on the person file - where the bill panel is not loaded - tapping either
//     said "No bill page on file". The vote is in the archive; the bill is on
//     Congress.gov. So the one door helper in consistency.js (the drawer's
//     ledger table and the dossier card's number and title) now asks first
//     whether the panel is on the page. If it is, nothing changed: a button onto
//     the in-site bill file. If it is not and the identity is federal - a
//     numeric congress and one of the ten clerk prefixes - the number is an
//     outbound link to congress.gov/bill/<n>th-congress/<type>/<num> (or
//     /amendment/...), new tab, rel noopener noreferrer, a drawn arrow and
//     "leaves PolitiDex" in its label. A Utah bill or an unparseable number
//     keeps the door it had. No /bill/ address, no stub page, no scrape.
//     Scores, Direction Match, NEVER_FEEDS, the method-note fold, money and the
//     district boards are untouched.
//     MIGRATION COST: none, and no location key is migrated, renamed or copied;
//     consistency.js is precached, so the shell moves one version.
// v250 - ONE EFFECT LINE UNDER EACH VOTE ROW, SCOPED TO THE ISSUE.
//     A Yea on H.J.Res. 131 counts against Protect Public Lands and the row
//     could not say why without leaving the site: the chips beside it name
//     neighbouring issues, not the acreage. Each roll-call row in the issue
//     drawer can now carry one sentence under it - what the act did to THIS
//     issue - off the curated what-it-did entry for that measure on that issue:
//     a short line where one is stored, else its `did` when that is already one
//     sentence of 140 characters or fewer. Anything else prints nothing: no bill
//     title, no clipped `did`, no mapping rationale, never a sibling issue's
//     line. Two short lines were written, each from its own `did`, for Lee's
//     two Protect Public Lands rows; the append-only map is untouched, and the
//     new field rides the one existing lookup. Method vocabulary stays in
//     How this is scored. Yea/Nay, the for/against tally, scores, Direction
//     Match, the Congress.gov doors, money and the district boards are untouched.
//     MIGRATION COST: none, and no location key is migrated, renamed or copied;
//     consistency.js is precached, so the shell moves one version.
// v251 - CUT FEDERAL RED TAPE GETS ITS EFFECT LINES.
//     Lee's six Cut Federal Red Tape acts (H.J.Res. 44, 25, 88, 89, 131 and
//     S.J.Res. 18) printed no line under their rows, so what each one struck
//     was only in How this is scored. Six short lines were added to the effect
//     table, one per measure on this issue: which rule or waiver the act struck
//     and that it barred a like one. H.J.Res. 44 failed in the Senate and says
//     "would have". H.J.Res. 131's red-tape line is its own, not the ANWR lands
//     line. A short line now stands on a mapped pair with no curated `did`
//     (H.J.Res. 88 and 89 have none); the `did` fallback is unchanged. The
//     append-only map, scores, Direction Match, NEVER_FEEDS and the fold are
//     untouched; any row without a short line still prints nothing extra.
//     MIGRATION COST: none, and no location key is migrated, renamed or copied;
//     consistency.js is precached, so the shell moves one version.
// v252 - LEAF PRIMARY RETIRED; DOMINANT CATEGORY + OFF-AXIS.
//     The leaf isPrimary flag is read by nothing on the client. What a bill is
//     mostly about is now the topic category holding the most of its mapped
//     issues (window._pdxMeasureAxis in stance-helpers.js). Chips in that
//     category carry an on-axis badge and chips outside it an off-axis badge
//     (the rider read), on also-on and drawer chips, the bill page's topic
//     panel and letterhead, the issue page list and the desk ledger. A tie has
//     no winner and the copy says the bill is split across those categories.
//     Off-axis is a badge, not a delete: every measure-issue pair still lists
//     on its own drawer, in All topics and in also-on. H.J.Res. 131 keeps
//     Lands, Energy and Red Tape (Red Tape off-axis) and both effect lines.
//     Scores, Direction Match, NEVER_FEEDS and the publication floor are
//     untouched.
//     MIGRATION COST: none, and no location key is migrated, renamed or copied;
//     stance-helpers.js, consistency.js, issue-file.js, district-board.js and
//     door1-workspace.js/.css are precached and changed, so the shell moves one
//     version. bill-detail.js, issue-page.js, exec-record.js and
//     receipt-cards.js also changed; they are runtime assets and refresh by
//     stale-while-revalidate.
// v253 - CRA EFFECT LINES ON THEIR OTHER ISSUES.
//     Eleven Congressional Review Act disapprovals, on issues whose own `did`
//     was too long to stand under a row or absent, gained one short line each
//     in the effect table: "Struck the [agency] [rule] and barred a substantially
//     similar rule." for one that became law, "Would have struck …; it failed
//     [chamber] [vote]." for one that did not. The rule is named from the pair's
//     own `did`, or with none the measure's stored title. The eight shipped
//     lines are byte-identical; Lee × Water stays mute; S.J.Res. 7 and H.J.Res.
//     78, whose outcome the archive does not settle, get no line. No mapping,
//     score, Direction Match or the append-only map moved.
//     MIGRATION COST: none, and no location key is migrated, renamed or copied;
//     consistency.js is precached, so the shell moves one version.
// v254 - UTAH SENATE DISTRICT 6 HAS AN ADDRESS, AND IT IS THE SIXTH.
//     /district/ut-sd-6 is a document now, on the contract HD-15 and SD-3
//     shipped: the same shell, the same three bands, the same district-board.js
//     parameterised by a seat the document declares twice, and one more row in
//     each allow-list - BOARDS, BOARD_ROUTES, the Function's BOARD_SEATS and
//     three exact rewrites. STILL NO /district/* SPLAT.
//     BAND 1 IS THE ROSTER: jstevenson, "Utah State Senator", "UT District 6",
//     printed as cmp-data.js spells it. No new pid, no alias row: the
//     jerry_stevenson -> jstevenson bridge was already in PDX_PROFILE_ALIAS.
//     /voice AND THE FRONT-PAGE BAND: a Davis reader whose seat resolves SD-6
//     reads "Sitting member: Jerry Stevenson" beside an Open board door rather
//     than "this room is not open". pdxSeatClaim still keeps Stevenson off the
//     SD-7 card, which still names Stuart Adams.
//     OFFLINE, THIS PATH IS THIS DOCUMENT: '/district-ut-sd-6.html' joins the
//     precache list, ut-sd-6 joins DISTRICT_BOARD_NAV_RE's literal alternation
//     and DISTRICT_BOARD_DOCS. Eighteen exact spellings - six aliases by three
//     forms. HD-15, HD-16, SD-3, SD-7 and UT-2 are untouched.
//     NOT IN THIS PASS: no composer, no Stripe, no identity vendor, no seeded
//     comments, no money, no scores, no effect lines, no equity copy.
//     MIGRATION COST: none, and no location key is migrated, renamed or copied;
//     district-board.js and district-voice.js are precached and changed, and
//     one new document joins the shell, so it moves one version.
// v255 - EVERY OTHER UTAH SEAT THE ROSTER CAN NAME HAS A BOARD.
//     scripts/gen-district-boards.mjs reads the roster and, from one template
//     (scripts/district-board.template.html, the HD-15 contract), writes one
//     document per Utah State House, State Senate and U.S. House seat that has
//     a sitting pid: 79 of them (50 House, 26 Senate, 3 U.S. House). Each one
//     declares its seat twice, is canonical on its bare /district/<alias>
//     address, and has band 1 = that seat's pid with the roster's own office
//     string. Each seat gets one row in BOARDS, BOARD_ROUTES and the Function's
//     BOARD_SEATS and three exact 200 rewrites. STILL NO /district/* SPLAT.
//     SKIPPED, NOT INVENTED: 23 House seats the roster names no sitting member
//     for get no row, no document and no rewrite, and /voice keeps saying their
//     room is not open. pdxSeatClaim still gates every row, so a pid never
//     lands on a seat when the roster puts that pid on a different one.
//     OFFLINE: the 79 documents join the precache list, the literal alternation
//     in DISTRICT_BOARD_NAV_RE and DISTRICT_BOARD_DOCS, each between generated
//     markers. The six hand boards (SD-3, SD-6, SD-7, HD-15, HD-16, UT-2) are
//     byte-identical.
//     NOT IN THIS PASS: no composer, no verification, no equity copy, no other
//     state, no governor or U.S. Senate room, no money, no scores.
//     MIGRATION COST: none, and no location key is migrated, renamed or copied;
//     district-board.js and district-voice.js are precached and changed, and
//     79 new documents join the shell, so it moves one version.
// v256 - SD-3 TAKES A VOICE, AND ONLY FROM A VERIFIED RESIDENT OF SD-3.
//     /district/ut-sd-3 is the one board with a composer. Its host
//     (#pdx-district-composer) is in that document only, and district-composer.js
//     is loaded there and nowhere else; every other board - HD-15, SD-6, the 79
//     generated ones - stays a reader with district-board.js's disabled seam.
//     BOARD_ROUTES, BOARDS, BOARD_SEATS and the rewrites are unchanged. STILL NO
//     /district/* SPLAT and no new board.
//     THE GATE FAILS CLOSED. POST /api/district-board-voice writes only when the
//     caller is signed in AND their account holds a voice_residency row for
//     ut-statesenate-3 with status 'verified' and method 'vendor' - the ID
//     check. A 'location_match' row does not count: a typed location or zip is
//     not proof. No identity vendor is connected in this environment and nothing
//     writes method 'vendor', so today every POST is 403 and writes nothing, and
//     the box is served disabled with the hub's own locked line: "Only verified
//     residents of this seat get a voice that counts." Nothing fakes verified.
//     THE STORE IS voice_takes, per seat, the table /api/district-board already
//     counts - so a post moves band 2 from the same rows, and district-board.mts
//     did not change. The composer re-reads band 2 (no-store) after a post.
//     Posts go out as { id, issueKey, body, createdAt, mine }: no name, email,
//     address, uid or author hash. No poll, no replies, no score, no money, no
//     equity copy.
//     MIGRATION COST: none. No table was added and no location key is migrated,
//     renamed or copied. district-board.js and district-ut-sd-3.html changed and
//     district-composer.js joins the shell, so it moves one version.
// v257 - SIGN-IN FROM A DISTRICT BOARD RETURNS TO THAT BOARD.
//     A board has no sign-in UI of its own, so its chrome's "Join the People"
//     and SD-3's composer line "Sign in to start" were a bare trip to '/': no
//     account sheet, and no way back to the board that asked. Both now carry
//     the board as PDXReturn's `next` - the same owner and allow-list /find
//     uses - plus a join marker (/?join=1&next=/district/ut-sd-3). The front
//     page opens the account sheet on that arrival, and closing it (sign-in or
//     dismiss) calls PDXReturn.authSettled(), which spends the intent and lands
//     the reader back on the board. No marker, no jump: the front page's own
//     Join and /voice, /mandate and /money keep today's '/'.
//     PDXReturn is still written once, in voter-hub-location.js. Boards do not
//     load that file, so scripts/gen-pdx-return.mjs copies the one IIFE byte
//     for byte into /pdx-return.js, which joins the shell; congressional boards
//     already load the owner and do not take the copy.
//     MIGRATION COST: none, and no location key is migrated, renamed or
//     copied. shell-account-chip.js, district-composer.js,
//     compare-hub.js, voter-hub-location.js, index.html and every board
//     document changed and /pdx-return.js joins the shell, so it moves one
//     version.
// v258 - ON THE TABLE: CATEGORIES FIRST, THEN MEASURES.
//     Band 3 of every district board (SD-3 and every generated board) was one
//     flat scroll. district-board.js now groups the rows under the issue chips
//     they already wear - header label and colour are the chip's own, with a
//     count of that category's measures on the seat - and a measure with two
//     chips sits in both groups. A chip row (All, then one per non-empty
//     category) filters to one group, and one search field matches a measure's
//     title or bill number inside the visible groups. Groups start closed
//     except one the visitor already holds a side on. No new issue key, no
//     second taxonomy, no board added, no composer enabled, no equity copy.
//     MIGRATION COST: none, and no location key is migrated, renamed or
//     copied. district-board.js changed and /district-board.css joins the
//     shell, so it moves one version.
// v259 - STATEWIDE UTAH ROOMS: THE GOVERNOR AND BOTH U.S. SENATE SEATS.
//     /voice named Spencer Cox, Mike Lee and John Curtis on three cards that
//     said the room is not open. Three board addresses now exist on the same
//     three-band contract as every district board: /district/ut-gov,
//     /district/ut-us-senate-lee and /district/ut-us-senate-curtis. They are
//     three generated rows in each allow-list (BOARDS, BOARD_ROUTES, the
//     Function's BOARD_SEATS, three exact rewrites each) gated on the
//     resolver's own _pdxStatewideSeats('Utah') and the roster row - no
//     /district/* splat, no fork of district-board.js. A Senate seat is keyed
//     by its holder's roster pid because the two seats are the same office
//     twice. Band 1 is the roster row, band 2 counts only, band 3 is whatever
//     the archive already maps to the pid. Posting ships next on all three;
//     only SD-3 has a composer. The homepage count reads BOARD_ROUTES (88).
//     MIGRATION COST: none, and no location key is migrated, renamed or
//     copied. district-board.js, district-voice.js, index.html and three new
//     board documents changed or joined the shell, so it moves one version.
// v260 - THE HOMEPAGE DISTRICT VOICE CARD READS AS A DOOR.
//     The hero card that links /voice was a caption under the search box. It
//     is now a featured rail in the palette's own gold on a forest ground,
//     with a larger eyebrow, a title-scale line ("The voice of your
//     district.") and a short body saying what the rooms are for: neighbors
//     reading the same record and speaking to the seat, anyone reading, only
//     verified residents counting. Same markers, same single anchor to /voice
//     with the Find/See verb split, never /#who-represents-me. The count still
//     reads BOARD_ROUTES (88) and the hub's not-open copy. No composer
//     promised, no animation, no equity copy, no board added.
//     MIGRATION COST: none, and no location key is migrated, renamed or
//     copied. index.html changed, so it moves one version.
// v261 - FIND A TOPIC ON THE PERSON FILE.
//     🌳 All Issues by Topic carries one "Find a topic" field above the tree,
//     live as the reader types. It matches the issue label the leaf already
//     prints, case-insensitive, with & and + read as "and" and every other mark
//     as a space. Branches and mids with no match are not built; an empty query
//     restores the tree and the branches the reader had open. No match prints
//     one line and adds no issue. Leaves still open the same dossier. Scores,
//     Direction Match and the drawer are untouched.
//     MIGRATION COST: none, and no location key is migrated, renamed or
//     copied. stance-tree.js and stance-tree.css are precached shell assets
//     and changed, so it moves one version.
// v262 - FIND A TOPIC READS ALIASES AND THE MEASURES ON FILE.
//     The field on 🌳 All Issues by Topic still filters only the leaves already
//     on that person file, but a leaf now answers on three things: its label
//     (unchanged), a shared static alias table on its issue key ("iran" → War
//     Powers, Diplomacy & Restraint, Support for Israel; "ukraine" → Peace
//     Through Strength, Diplomacy & Restraint), and the names and titles of the
//     formal measures the dossier drawer already lists for that person × issue.
//     No new issue, no invented row, no archive search; the miss line, the
//     restore-on-empty and the dossier door are unchanged. Scores untouched.
//     MIGRATION COST: none — the aliases are a static table and no location key
//     is migrated, renamed or copied. stance-tree.js is a precached shell asset
//     and changed, so it moves one version.
// v263 - 🇮🇷 IRAN IS A LEAF UNDER FOREIGN POLICY, NOT AN ALIAS.
//     "iran" in Find a topic opened Diplomacy & Restraint, War Powers and
//     Support for Israel on any file that had them. One new issue key,
//     iran_policy (label Iran, core Foreign Policy & National Security, no
//     pole), now carries only acts whose own subject is Iran: the five mapped
//     Senate discharge rolls on the Iran withdrawal resolution, H.Con.Res. 89
//     and the vetoed S.J. Res. 68. The alias table points "iran", "iran war",
//     "iran deal" and "jcpoa" at it; an old leaf answers "iran" only when one
//     of its own acts is also an Iran act. A file with no Iran act gets the
//     miss line. No roll call invented, Direction Match untouched.
//     MIGRATION COST: none, and no location key is migrated, renamed or
//     copied. One DATABASE migration ships, because the issue list is a stored
//     table (dd_issue_keys) and the mappings live in vr_measure_issues:
//     20261105000000_vr_iran_policy_issue_key.
//     alignment-tool.js, issue-map.js, stance-helpers.js, issue-scope.js,
//     consistency.js, exec-action-data.js, word-action.js and stance-tree.js are precached and
//     changed, so it moves one version.
// v264 - DOORS AND EFFECT LINES ON EXECUTIVE ROWS IN THE ISSUE DRAWER.
//     The drawer's ledger table now takes vetoes, orders and proclamations
//     beside roll calls: same row, same bill door, same effect line. A vetoed
//     resolution's number opens Congress.gov when the bill panel is not on the
//     page; an order or a proclamation opens the Federal Register address the
//     archive already stores for it, and nothing is built or scraped. A number
//     with no door is plain text — no control that can only say "No bill page
//     on file". Ten short effect lines, stored per document × issue, for
//     S.J. Res. 7, S.J. Res. 68, EO 14353 and Proclamation 11015 on the issues
//     they already sat on. No new mapping, no score moved.
//     MIGRATION COST: none, and no location key is migrated, renamed or
//     copied. No database migration: the effect lines and URLs live in
//     consistency.js and the exec seed, not in SQL.
//     consistency.js is precached and changed, so it moves one version.
// v265 - THE SAME EXECUTIVE ROWS, AFTER THE LIVE VOTING-RECORD READ.
//     /p/<pid> also reads /api/voting-record, which files a president's
//     vetoes, signatures, orders and proclamations as record-lane positions,
//     and once that read lands the drawer is built from it — so v264's rows
//     reverted to "Voted on the result", a Vote column, plain numbers and no
//     lines on the person file. Those rows now take the executive treatment
//     too, matched to their exec-seed twin by number and date for the congress
//     and the stored line. No new mapping, no score moved.
//     MIGRATION COST: none, and no location key is migrated, renamed or
//     copied. No database migration.
//     consistency.js is precached and changed, so it moves one version.
// v266 - 🇺🇦 UKRAINE AND 🇾🇪 YEMEN ARE LEAVES UNDER FOREIGN POLICY, LIKE IRAN.
//     Two new issue keys, ukraine_policy (label Ukraine) and yemen_policy
//     (label Yemen), core Foreign Policy & National Security, no pole. Ukraine
//     carries H.R. 8035, H.R. 815 and H.Amdt. 252; Yemen carries the vetoed
//     S.J. Res. 7. Each is a secondary row beside the act's existing ones.
//     "ukraine", "kyiv" and "zelensky" point at the Ukraine leaf and "yemen" at
//     the Yemen leaf; "ukraine" is no longer a bare alias on Diplomacy &
//     Restraint or Peace Through Strength — an old leaf answers a country word
//     only through an act of that country. No roll call invented, Direction
//     Match untouched. The issue ledger on the two new drawers prints no
//     "Acts: n for · n against" line and the measure roll-up states no side —
//     a country is a subject, not a proposition. Iran's ledger is unchanged.
//     word-action.js keeps both keys out of the branding index, so a campaign
//     tag such as "Israel & Ukraine" resolves as it did and no Direction Match
//     "of N" moves.
//     MIGRATION COST: none, and no location key is migrated, renamed or
//     copied. One DATABASE migration ships (dd_issue_keys + guarded
//     vr_measure_issues rows): 20261106000000_vr_ukraine_yemen_policy_issue_keys.
//     alignment-tool.js, issue-map.js, stance-helpers.js, issue-scope.js,
//     consistency.js, exec-action-data.js and stance-tree.js are precached and
//     changed, so it moves one version.
// v267 - 🇮🇷 THE SECOND TERM'S IRAN INSTRUMENTS, ON KEYS THAT ALREADY EXIST.
//     Trump's Iran drawer was S.J. Res. 68 alone. It now also holds NSPM-2
//     (2025-02-04, GovInfo DCPD-202500223), Executive Order 14382 (2026-02-06,
//     91 FR 6493) and the June 23, 2025 War Powers letter on the strike on
//     three Iranian nuclear facilities (GovInfo DCPD-202500715), which is also
//     filed on Congress and War Powers. No War Powers letter for February 28,
//     2026 or June 26-28, 2026 and no ceasefire or termination letter was
//     found in an official source, so none is filed and Diplomacy & Restraint
//     is unchanged. The Qatar order and the cartel proclamation stay off Iran.
//     NSPM-2 and the letter have no confirmed standing on file, so they are
//     listed and not scored; held executive rows now get the same official
//     door a scored row gets. Iran joins Ukraine and Yemen in printing no
//     "Acts: n for · n against" line. No key, pole or score added.
//     MIGRATION COST: none, and no location key is migrated, renamed or
//     copied. One DATABASE migration ships (guarded vr_measures,
//     vr_measure_issues, vr_positions and vr_exec_action_status rows):
//     20261107000000_seed_exec_actions_wave13.
//     consistency.js and exec-action-data.js are precached and changed, so it
//     moves one version.
// v268 - THE DRAWER EYEBROW FOLLOWS THE TALLY. The line under the issue title
//     printed "Too thin to call a pattern — the record went both ways" over
//     Trump's Iran file (a subject key with no side) and over Schiff's
//     Diplomacy & Restraint file (7 for, 1 against). _dosFinding now owns that
//     line and reads three rules in order: a key in _RD_NO_POLE or
//     _DOS_LEDGER_NO_SIDE says "No side published on this subject"; a lopsided
//     tally (three or more one way, at most one the other) runs one way; only a
//     real split or a below-floor file keeps the thin and both-ways copy. Words
//     only — no score, bucket, weight or Direction Match input moves.
//     MIGRATION COST: none. consistency.js is precached and changed, so it
//     moves one version.
// v269 - DCPD STANDING SO LETTERS AND MEMORANDA COUNT AS ACTS. NSPM-2
//     (DCPD-202500223) and the June 23, 2025 War Powers letter (DCPD-202500715)
//     were listed on Trump's Iran drawer and then held as "not scorable",
//     because no standing basis reached a document published only in the Daily
//     Compilation. A new standing token, published_dcpd, records that the
//     document was published. It is not in_force and not an executive-order
//     disposition, and standingOf accepts it only on a row whose own source and
//     cited status are GovInfo DCPD packages and that carries no Federal Register
//     citation. Both rows join the ledger as acts; the Iran key still has no pole.
//     MIGRATION COST: none, and no location key is migrated, renamed or
//     copied. One DATABASE migration ships (two guarded, append-only
//     vr_exec_action_status rows):
//     20261108000000_vr_exec_dcpd_publication_standing.
//     exec-record.js, exec-record-ui.js and exec-action-data.js are precached
//     and changed, so it moves one version.
// v270 - THE LAYTON CLUSTER TAKES A VOICE THE WAY SD-3 DOES. /district/ut-hd-16,
//     ut-sd-7, ut-hd-15 and ut-cd-2 now carry the same #pdx-district-composer
//     host and load district-composer.js, behind the same gate: signed in AND a
//     vendor-verified residency flag whose verified_seat is THAT board's seat.
//     COMPOSER_SEATS is five named rows on the server and the client, no
//     pattern and no /district/* splat. No vendor is wired, so every box stays
//     disabled with the locked line; an unverified POST is 403 and writes
//     nothing. Posts land in voice_takes under the canonical seat key, the rows
//     band 2 already counts. Generated boards and ut-gov / both U.S. Senate
//     boards stay readers. BOARD_ROUTES is still 88 rows.
//     MIGRATION COST: none, and no location key is migrated, renamed or
//     copied. No table is added — voice_takes is already seat-scoped.
//     district-composer.js is precached and changed, so it moves one version.
// v271 - ONE POLL PER ISSUE GROUP ON THE LAYTON COMPOSER BOARDS. On
//     /district/ut-sd-3, ut-hd-16, ut-sd-7, ut-hd-15 and ut-cd-2 only, each
//     OPEN issue group in "On the table" carries one Support / Oppose / Not
//     sure poll for that issue on this seat; every group header shows "n
//     votes", and a closed group shows that count and no widget. The gate is
//     the composer's: signed in AND a vendor-verified residency flag for THAT
//     seat, so today every button is disabled with the locked line and an
//     unverified POST to /api/district-board-poll is 403 and writes nothing.
//     Tallies are counts only and open to everyone. Band 2's "answered a poll
//     or wrote a comment" now counts the new store, de-duplicated against
//     comments. Generated and statewide boards are unchanged; no splat.
//     MIGRATION COST: none, and no location key is migrated, renamed or
//     copied. One DATABASE migration ships (a new voice_poll_votes table and
//     two missing dd_districts rows, ut-statehouse-16 and ut-statesenate-7):
//     20261109000000_create_voice_poll_votes.
//     district-poll.js is new and precached and five board documents changed,
//     so it moves one version.
// v272 - PROVE YOU LIVE HERE, ON THE FIVE COMPOSER BOARDS ONLY. On
//     /district/ut-sd-3, ut-hd-16, ut-sd-7, ut-hd-15 and ut-cd-2 a signed-in
//     reader who is not verified for THAT seat gets one button. It asks
//     POST /api/residency-verify for a Veriff session whose vendorData is
//     { uid, seat } and sends them to the vendor. Only the signed decision
//     webhook (/api/residency-webhook: HMAC-SHA256 over the raw body, final
//     approved 9001, ID document AND proof of address both present) writes a
//     voice_residency row - seat, author hash, 'verified', 'vendor' - for the
//     seat the session named and no other. Unsigned, pending, declined,
//     expired or wrong-seat decisions write nothing, a revoked row is never
//     overturned, and no ID image, name or address is kept. The hub's
//     location recorder can no longer downgrade a vendor row. Secrets live in
//     Netlify env only (VERIFF_API_KEY, VERIFF_SHARED_SECRET); without them
//     the start is 503, every webhook is 401 and every box stays locked. No
//     env flag stamps verified. Other boards, the counts endpoint and BOARD_
//     ROUTES are unchanged; no splat.
//     MIGRATION COST: none, and no location key is migrated, renamed or
//     copied. No database migration: voice_residency already has seat_key,
//     author_hash, status, method and reviewed_at.
//     district-composer.js and district-poll.js are precached and changed, so
//     it moves one version.
// v273 - SET YOUR POSITIONS RETURNS TO THE BOARD. Every district board's
//     "Set your positions" (and its noscript fallback) now carries the board
//     as PDXReturn's `next`, through the new PDXReturn.studioHref() - same
//     parameter and allow-list as the finder and Join. On /my-stances a save,
//     a clear, "Not sure" or "Skip for now" calls PDXReturn.studioSettled(),
//     which is consume() with the studio's gate, and "← Home" points at the
//     board. A mangled or off-origin `next` is dropped; a visit from /me or
//     the nav carries none and stays where it always did. No new store, no
//     posting, no residency write, no new board, no splat; BOARD_ROUTES is
//     unchanged. MIGRATION COST: none, and no location key is migrated,
//     renamed or copied. my-stances.html (precached),
//     voter-hub-location.js and pdx-return.js changed, so it moves one
//     version.
// v274 - THE BOARD FOOTER NAMES THE REAL GATE. The line under every district
//     board's issue list said posting was "limited on the free tier and
//     unlimited for members". That was never the gate: posting and polls open
//     only after a vendor residency check for that seat. The footer now keeps
//     "free to everyone" for reading and prints the composer's own locked
//     line, "Only verified residents of this seat get a voice that counts."
//     No new board, no composer change, no residency write, no splat;
//     BOARD_ROUTES stays 88. MIGRATION COST: none. district-board.js is
//     precached and changed, so it moves one version.
// v275 - /ME'S DISTRICT VOICE BLOCK IS THE HOMEPAGE'S DOOR. Region g on /me
//     was a plain navy card; it now wears index.html's own District Voice
//     card classes (pdxhv-card, pdxhv-kick, pdxhv-door) - forest fill, gold
//     edge, gold eyebrow, one gold control, still /voice - with the homepage
//     rules copied verbatim into me.html. The seat lines stay and the block
//     did not move. The "Verified resident" chip is gone: it was painted from
//     a saved location, and a saved location is not a vendor residency row.
//     Money pills, the Follow the Money chip and every money glyph are
//     untouched; Voice and money share no component. No board copy change,
//     no new board, no composer, no residency write, no splat; BOARD_ROUTES
//     stays 88. MIGRATION COST: none, and no location key is migrated,
//     renamed or copied. me.html, me-desk.js and me-desk.css are precached
//     and changed, so it moves one version.
// v276 - /ME'S DISTRICT VOICE SEAT LINES OPEN THE BOARD. Each seat line in
//     region g whose seat is in BOARD_ROUTES is now a plain link to that
//     board's own path, as boardPath() answers it - the hallway's one
//     allow-list, no second resolver, no /district/* splat, no new route. A
//     seat with no board stays text and carries no address. The gold "Open
//     District Voice" control stays and still goes to /voice. No member
//     renamed, no party letter, no score, no "Verified resident" chip, no
//     composer change, no residency write; BOARD_ROUTES stays 88.
//     MIGRATION COST: none, and no location key is migrated, renamed or
//     copied. me-desk.js and me-desk.css are precached and changed, so it
//     moves one version.
// v277 - /VOICE NAMES HOUSE 16 THE SAME WAY THE BOARD DOES. The State House
//     District 16 card printed "The member who holds this seat is on file"
//     while /district/ut-hd-16, one tap away, named Trevor Lee. The live
//     document is filed under `trevor_lee` and the roster record under
//     `tlee`, and PDX_PROFILE_ALIAS - the table the roster's named-row read
//     walks in reverse, the same read that names Ariel Defay on HD-15 - had
//     no row joining them. It now has `trevor_lee: 'tlee'`, the pair
//     ACCT_ALIAS already held, so the card prints "Sitting member: Trevor
//     Lee" at /p/tlee. No pid is invented and none is renamed; the on-file
//     sentence still prints when no named row exists. No new board, no
//     composer, no residency write, no money, no equity copy; BOARD_ROUTES
//     stays 88. MIGRATION COST: none, and no location key is migrated,
//     renamed or copied. profile-evidence.js, profile-alias.js, index.html
//     and person.html are precached and changed, so it moves one version.
// v278 - MEMBERSHIP LIFTS THE DAILY CAP. A vendor-verified resident who is not
//     a member gets one comment and one poll vote a day on that seat; a second
//     is refused with a line that names the cap. A $20 yearly Stripe
//     subscription removes the cap on every seat the account is already
//     verified for, and opens none: no vendor row is still 403, member or not.
//     /me grows one block below the desk saying so, with one control that
//     starts Stripe Checkout and returns to /me (me-membership.js, runtime
//     cached, not precached: me-desk.js stays off the network). Boards grow no pay button and their JSON never
//     carries the flag or an account id. No new board, no splat, no equity
//     copy; BOARD_ROUTES stays 88. MIGRATION COST: one new table,
//     voice_membership (20261110000000_create_voice_membership); no column is
//     added to an existing table and no location key is migrated. me.html and
//     me-desk.css are precached and changed, so it moves one version.
// v279 - THE ROOM IS THE DISTRICT. The /me membership block adds one line:
//     a voice that counts is only a verified resident of that seat, and
//     someone outside the district can read and cannot post. Price, cap and
//     "does not verify residency" stay; no second button, no board pay
//     button, the locked composer line and the cap refusal are unchanged.
//     MIGRATION COST: none. me.html is precached and changed, so it moves
//     one version.
// v280 - VERIFIED NON-MEMBERS ARE CAPPED BY THE MONTH, NOT THE DAY. A
//     vendor-verified resident who is not a member gets one comment and five
//     poll votes per Mountain-time calendar month on that seat; a second
//     comment, a sixth vote or a vote on a sixth issue is refused with a line
//     that names the monthly cap. Re-sending the vote on file writes nothing.
//     Members stay uncapped; no vendor row is still 403. /me says month.
//     MIGRATION COST: none — the cap reads voice_takes.created_at and
//     voice_poll_votes.updated_at, already stored. me.html is precached and
//     changed, so it moves one version.
// v281 - A MEMBER CAN START THE SEAT CHECK; A NON-MEMBER CANNOT. The
//     "Prove you live here" button on the five composer boards paints only
//     when the board's own GET answers voice.canVerify: true - a signed-in,
//     active member, unverified on that seat. A signed-out reader and a
//     non-member see the locked residency line and no button, and POST
//     /api/residency-verify without an active membership is 403 with no
//     session created and nothing written. The year includes the ID and
//     address check for ONE seat: an account already holding a vendor row on
//     another of the five is refused with "A second seat is not included."
//     /me says the one-seat check is included with the year and still says
//     membership does not open a seat. The webhook is unchanged: payment only
//     sets the flag, only the signed Veriff decision writes a residency row,
//     and a member with no row for that seat is still 403 on comment and
//     poll. No pay button on a board, no new board, no splat, no price change;
//     BOARD_ROUTES stays 88. MIGRATION COST: none - no one-check counter is
//     needed, because the one seat is read from voice_residency itself (the
//     seat-scoped hash recomputed for each of the five named seats); repeat
//     starts on the same seat stay under the existing per-account rate limit.
//     No location key is migrated, renamed or copied. me.html and
//     district-composer.js are precached and changed, so it moves
//     one version.
// v282 - THE SHELL BAR CLEARS THE BROWSER BAR. Every inner shell's fixed top
//     bar was `height: 3.25rem` with the safe-area inset as its top padding,
//     and under a border-box reset that height was the whole bar - so on a
//     phone with a status-bar inset the row was squeezed into the inset and
//     the POLITIDEX mark rendered clipped at scroll 0. The bar is content-box
//     now: the 3.25rem row sits below env(safe-area-inset-top) and the bar is
//     exactly --pdx-chrome tall; a zero inset is the old bar, so desktop is
//     unchanged. MIGRATION COST: none. shell-chrome.css and the inline-bar
//     shells are precached and changed, so it moves one version.
// v283 - YOUR BALLOT ON /me OPENS WITH THE SITTING MEMBERS. The account card
//     named a Layton reader's districts and Your Ballot, directly under it,
//     printed "No officeholder on file" for U.S. House, State Senate and State
//     House over "0 of 6 seats picked". me.html now loads seated-member.js (the
//     district table /voice reads), and each row is seated through
//     district-voice.js's seatPidFor(), the same walk /voice and Who Represents
//     Me take - no new resolver and no pid composed on /me. A district that
//     resolved and named nobody still reads "No officeholder on file"; a seat
//     with no district reads "District not resolved yet"; the pick count is
//     not printed until the reader has made a pick. MIGRATION COST: none.
//     No location key is migrated, renamed or copied; no pick is rewritten.
//     me.html and me-desk.js are precached and changed, so it moves one version.
// v284 - DETECT DOES NOT COMMIT A SEAT WHEN THE POINT IS TOO COARSE. On
//     Camelot the address and a tap on the house read State House 14; Detect
//     read 15 and named Ariel Defay, because Detect saved only state, county
//     and congressional number and the county's curated slate filled in the
//     legislative seats. Detect is now the phone's point plus its accuracy
//     radius, handed to the /find map (in the URL hash, never the query). If
//     one district of each chamber holds the whole circle - the radius widened
//     by each layer's own simplification offset - it commits those seats
//     through selectDistrict(), the same writer a tap uses. If the circle
//     crosses a line nothing is committed: the map drops the pin, draws the
//     circle and says the phone's location covers more than one district -
//     tap the house or search the address. A later tap or address replaces a
//     detect point; Detect never replaces a point the reader placed. Flagged,
//     not fixed here: the Layton pin's U.S. House label can read District 4
//     while the chip says District 2. MIGRATION COST: none. No location key is
//     migrated, renamed or copied; the record gains one optional field,
//     pointSource 'detect', absent on every older record and read as placed.
//     find.html is precached and changed, so it moves one version.
// v285 - HOUSE 14 PRINTS KARIANNE LISONBEE, NOT THE PID. A Camelot record
//     resolves State House 14 to lisonbee_h14, and Your Ballot on /me and the
//     homepage card both printed that key as the member's name: each printer
//     read `name || pid`. voter-hub-location.js now treats an id in a row's
//     name field as no name, keeps walking to the row that can name the pid
//     under its alias keys, and publishes pdxRosterName(pid) - the one read of
//     what may be printed for a pid, '' when nothing can be. Your Ballot, the
//     homepage card and its shareable seats card print that read, and the
//     /voice hallway's seat walk asks it; where it is '' the row says no
//     officeholder is on file (or "Loading name..." while the roster has not
//     arrived) and the pid never reaches a label. me.html now loads profile-alias.js, the alias table
//     /voice already carries, so /me can reach the named row. Stevenson,
//     Maloy, Curtis, Lee and Cox are unchanged. No new resolver; Detect
//     untouched. MIGRATION COST: none. No location key is migrated, renamed or
//     copied. me.html, me-desk.js, who-represents-me.js and district-voice.js
//     are precached and changed, so it moves one version.
// v286 - THE BALLOT COUNT MATCHES THE NAMES ON THE PAGE. The workspace named
//     Celeste Maloy as holding U.S. House District 2 and still printed "0/5
//     seats we can resolve", because the meter counted picks only. A seat now
//     counts when the page names who holds it or who the reader picked; an
//     empty race file is not a zero, and the "no field to compare" line stays
//     on the desk without feeding the count. A seat with no name and no pick
//     stays unresolved. The pick count other surfaces read (_decided) is
//     unchanged. MIGRATION COST: none. ballot-workspace.js is precached and
//     changed, so it moves one version.
// v287 - A HOUSE PIN RETURNS TO WHO REPRESENTS ME, NOT THE BALLOT. Confirm on
//     /find with next=/ (every homepage door: "Change my location", Detect,
//     Start Here, the welcome card) went to '/' and the arrival handoff scrolled
//     the reader to Your ballot. PDXReturn.settled() on the finder now sends a
//     homepage intent, like no intent, to /#who-represents-me, where the seats
//     just saved are printed and nothing opens over them. /voice, /me, /ballot
//     and the boards still return where they came from. The band's "Change my
//     location" goes through pdxSetLocation. No new resolver; Detect unchanged.
//     MIGRATION COST: none. No location key is migrated, renamed or copied.
//     find.html, pdx-return.js and who-represents-me.js are precached and
//     changed, so it moves one version.
// v288 - THE MOBILE TOP BAR STAYS INSIDE THE PHONE. On /voice and a district
//     board the page was wider than the screen, the fixed bar grew with it,
//     "Find the Record" read as FIN and the account chip sat past the edge.
//     shell-chrome.css now clips sideways overflow at the root of every shell
//     that wears the bar (clip on body, so sticky rows and anchored jumps keep
//     working), the bar holds its own contents, and the narrowest phones get a
//     tighter row so the brand stays readable. /me keeps its own header; the
//     /find sheet is fixed above the bar and still covers the page. No new
//     route. MIGRATION COST: none. No location key is migrated, renamed or
//     copied. shell-chrome.css is precached and changed, so it moves one
//     version.
// v289 - THE FINDER MAP OPENS WITHOUT THE KEYBOARD. Opening /find focused the
//     address field, so on a phone the keyboard rose over the pin and the
//     district the reader came to tap. The field is no longer focused on
//     open, on any door: Detect, Change location, a return from Who Represents
//     Me, a cold /find. Tapping it still raises the keyboard and still
//     searches. Detect's refusal is unchanged; no new resolver.
//     MIGRATION COST: none. No location key is migrated, renamed or copied.
//     find.html is precached and changed, so it moves one version.
// v290 - A TAP ON /me SHOWS THAT IT IS OPENING. On a phone the desk painted
//     only after the ~800 KB Firebase SDK had come down, because me.html's
//     deferred SDK tags sat above me-desk.js; a tap on the account chip did
//     nothing visible until then. Two halves. The control: me-door.js, one
//     delegated listener, gives every <a href="/me"> a pressed state on
//     pointerdown and, on the click, the line "Opening your desk…"; a second
//     tap while it opens is swallowed, and on /me itself the tap opens no load.
//     The desk: its modules are plain scripts at the end of me.html's body,
//     so they run before the deferred SDK and firebase-boot.js (whose block
//     is untouched) and the account card and the seat lines paint first;
//     positions, starred issues and saved work say they are loading until the account answers,
//     the card says "Checking account…" rather than "Not signed in", and the
//     membership control says "Checking membership…". No new route, no
//     equity copy; the finder and the return to Who Represents Me are
//     untouched. MIGRATION COST: none. No location key is migrated, renamed or
//     copied, and no stored record moves. me.html,
//     my-stances.html, me-desk.js, me-desk.css and shell-account-chip.js
//     are precached and changed (compare-hub.js, which also gained the
//     loader, is a runtime entry), and me-door.js joins the shell, so it
//     moves one version.
// v291 - THE BAR'S SECOND PILL PRINTS A WORD, AND /me NAMES THE HOUSE MEMBER.
//     v288 kept the bar inside the phone, but its link strip still scrolled
//     and the second pill ended at the strip's edge: "Find the Record" on a
//     district board and "Find My Districts" on /find both read as FIN.
//     Every bar now carries a full and a one-word label ("Reps", "Record",
//     "Find", "Ballot", ...) and prints the short one below 640px, so the
//     first two pills sit whole beside POLITIDEX and the chip; the pill past
//     the edge fades. Separately, the U.S. House walk in voter-hub-location.js
//     (a runtime entry) reads a live-index record's own `district` field, so
//     /me's ballot names the member the account card's district holds. No
//     new route, no equity copy. MIGRATION COST: none. No location key is
//     migrated, renamed or copied. shell-chrome.css,
//     find.html and every district board are precached and changed, so it
//     moves one version.
// v292 - THE PARKED ARCHIVE GETS ITS MISSING HOPS FROM PAGES ALREADY INDEXED.
//     Looked first, counted every hop, added only the missing ones. (1) A
//     district board links its sitting member; 84 of 88 members' person files
//     linked back. The four that did not were UT-1..UT-4, whose holder is the
//     _pdxUsHouseSeat() join that person.html cannot load. district-board.js's
//     person-file control now falls back to seated-member.js's curated table
//     only when the join is absent (band 1 never does), and the suite pins the
//     two equal: 88 of 88, one link each, the board's own path. (2) The issue
//     drawer printed 137 federal measures that have a /b/ page as Congress.gov
//     links only. bill-pages.js (generated from the sitemap's bill set) lets the
//     drawer put one "Bill page" anchor beside the Congress.gov one, only for a
//     measure on that list. (3) Issue pages already anchor every person they
//     name, and person files already anchor every issue page on file: no change.
//     No new board, no new bill page, no splat, no sitemap rewrite, no score.
//     MIGRATION COST: none. No location key is migrated, renamed or copied.
//     person.html, district-board.js, consistency.js and issue.html (one source
//     note) are precached and changed and bill-pages.js joins the shell, so it
//     moves one version.
// v293 - A DISTRICT BOARD'S BAND 1 SHOWS THE SITTING MEMBER'S FACE. The seat
//     band named the member and linked /p/<pid> but painted no photo, though the
//     person file paints one off the same pid. Band 1 now paints that same
//     portrait beside the name: window._getPhotoUrl where a document carries it,
//     and on a board a verbatim copy of that resolver (pinned byte for byte by
//     test-district-board-face.mjs) over browse-photos.js and profile-alias.js,
//     which every board now loads. No portrait paints the roster row's own mark,
//     as the person file does; a seat with no member paints no frame. One
//     renderer for every board: the six hand boards, the generated ones, ut-gov
//     and both U.S. Senate seats. No party, no score, no bio; band 2 unchanged.
//     No new board, no splat, no new host, no second photo table, no equity copy.
//     MIGRATION COST: none. No location key is migrated, renamed or copied.
//     district-board.js, district-board.css and every district board are
//     precached and changed, so it moves one version.
// v294 - ONE PORTRAIT PER PERSON, ON THE ROSTER ROW. The homepage record card
//     painted Ro Khanna's face from BROWSE_PHOTOS (browse-photos.js) through
//     _getPhotoUrl's last tier; /p/khanna read the roster field `photo`, which
//     was empty on every bundled row, and printed 🏭. scripts/
//     sweep-roster-portraits.mjs copied each card portrait onto its empty roster
//     field (703 rows; no URL invented, nothing downloaded), found no row whose
//     two portraits disagree (PORTRAIT_SWEEP.md), and left 417 rows with no
//     portrait anywhere on their mark. browse-photos.js now keeps only the 12
//     people with no roster row. roster-portrait.js (window.pdxPortrait) is the
//     one reader: live PROFILES photo, then cmp-data.js's. The person file's
//     letterhead and share card and district-board band 1 read it; the card
//     reads the same field as _getPhotoUrl's first two tiers. Board documents
//     drop browse-photos.js and profile-alias.js for it. No party, no score, no
//     bio on the board. MIGRATION COST: none. No location key is migrated, renamed
//     or copied. `photo` is an existing field on the roster record (Firestore
//     already carries it); no table, no stored key.
//     cmp-data.js, person.html, issue.html (one source-line note), district-board.js
//     and every district board are precached and changed and roster-portrait.js
//     joins the shell, so it moves one version.
// v295 - SEARCH PAINTS THE ROSTER FIELD'S FACE, NOT AN ALIAS DOCUMENT'S. The
//     homepage search dropdown (all-seeing-eye.js photoFor) asked _getPhotoUrl,
//     whose alias hop reached a `photo` filed on a live Firestore alias document
//     — politicians/klisonbee — that pdxPortrait does not hop to, so search
//     painted Karianne Lisonbee while /p/lisonbee_h14 and /district/ut-hd-14
//     painted 🏛. sweep-roster-portraits.mjs --live read that store (name + photo
//     only, read-only) and copied 22 such URLs onto empty cmp-data.js `photo`
//     fields; one pid whose two URLs differ (teuscher_h44) is listed in
//     PORTRAIT_SWEEP.md and was not overwritten. Search now reads pdxPortrait for
//     every roster pid, and index.html loads roster-portrait.js for it.
//     MIGRATION COST: none. cmp-data.js and '/' are precached and changed, so it
//     moves one version.
// v296 - A BILL ADDRESS IS A DOCUMENT, NOT A PANEL OVER THE HOMEPAGE.
//     /b/<sitting>/<number> was in the sitemap and every drawer link pointed at
//     it, and the server answered it with index.html: the bill appeared only
//     after the homepage's JavaScript opened a panel, and the edge rewrote the
//     head over a homepage body. netlify.toml now serves /b/* from /bill.html,
//     one template whose body the edge fills with the measure (number, sitting,
//     stored title, stored effect lines) or the honest empty. The panel still
//     opens on the homepage; the bar says /b/… and nothing is appended to it.
//     The issue page's measure row is an <a href="/b/…"> instead of a button.
//     SHELL: '/bill.html' is precached as the fifteenth shell and is what an
//     offline /b/ navigation falls back to (BILL_NAV_RE) — before this a /b/
//     address offline got '/', the very homepage the document replaces. The
//     banner regex learns 'bill' so a poisoned '/' holding it is refused.
//     Bumped because the shell that serves /b/ changed, and bill-detail.js,
//     share-links.js and issue-page.js — all precached — moved with it.
//     MIGRATION: none. No table, mapping, weight, verdict or pack TTL moved.
// v297 - ONE TALLY FOR THE RECOMMIT YEA. A Support for Israel file printed "0
//     for · 8 against" on the card (_recordDirectionIndex) and the drawer
//     (_dosTally → _dosActDir), both read through _voteEffectiveSupport, and "3
//     advancing · 5 opposing" on the measure list under the drawer (_ledSplit →
//     _dosItemDir), over the same eight rows. _dosItemDir multiplied the clerk's
//     Yea by the mapping and dropped the stored advanceInverted — on a motion to
//     recommit or commit a Yea blocks the bill. It now applies that flip, so the
//     list, its row pills and the proof line agree with the card; the list's
//     closed face says "mapped direction:", and a roll call with no stored
//     support meaning is named "unmapped" and kept off every for/against line.
//     Scores, Direction Match and the publication floor read
//     _voteEffectiveSupport and did not move. No mapping flipped, no issue key.
//     consistency.js is precached and changed, so it moves one version.
//     MIGRATION COST: none. No location key is migrated, no table or stored
//     key moves; the rows already carry advanceInverted from the pack.
// v298 - THE BILL DOCUMENT NAMES THE ISSUES ITS MEASURE IS MAPPED TO.
//     /b/<sitting>/<number> printed the number, sitting, stored title and any
//     stored effect line, while the issues the act touches were listed only on
//     the panel's chips — a crawler, or a reader with the panel closed, could
//     not see that H.J.Res. 131 is mapped to lands and to energy. The seam now
//     lists each mapped issue by its own label, with the effect line stored for
//     that pair under it where one is, and nothing under it where none is. The
//     mapping is the migrations' projection with every later re-key and delete
//     replayed, so a withdrawn filing is not printed. No score, no for/against,
//     no direction, no "primary". The panel and its chips did not move; the
//     empty document stays empty. bill.html is precached and its seam styles
//     changed, so it moves one version.
//     MIGRATION: none. No table, mapping, weight or issue key moved.
// v299 - THE BILL DOCUMENT LEADS; THE PANEL WAITS FOR ITS CONTROL.
//     /b/<sitting>/<number> was a document, and on load the bill panel opened
//     over it and covered it — the seam a reader came for was only in
//     view-source. On bill.html the panel no longer opens from its own path: the
//     seam (number, sitting, title, the issue list and its effect lines) is the
//     page, and one control on it opens the panel; closing returns to the
//     document, and the address stays /b/<sitting>/<number> either way. From a
//     drawer, an issue row or a person file the panel opens as before. The empty
//     grows no control. bill.html and bill-detail.js changed, so it moves one
//     version.
//     MIGRATION COST: none. No location key is migrated; no table, mapping,
//     score or issue key moved.
// v300 - THE BOARD SAYS WHAT THE ROOM IS FOR. A district board opened as a
//     table: a seat, a count, an issue list, and nothing saying the room is the
//     district's, that anyone can read it, and that only a verified resident of
//     that seat gets a voice that counts. Every board now prints the homepage
//     card's own sentence once, under the page title and above the seat, from
//     one string in district-board.js (COPY.purpose), so the hand boards and
//     the generated ones cannot drift. The composer's locked line and the
//     footer did not move. district-board.js and district-board.css are
//     precached and changed, so it moves one version.
//     MIGRATION COST: none. No board, route, table or residency record moved.
// v301 - A BOARD WITH NO COMPOSER SAYS IT IS READ-ONLY. The governor board,
//     both U.S. Senate boards and every generated district board painted a
//     disabled "Say something" field with a sentence promising posting was
//     coming. Those boards are readers; the composer lives on five named boards
//     only (SD-3, HD-16, SD-7, HD-15, UT-2). The field is gone from the rest and
//     one line stands in its place, from one string in district-board.js
//     (COPY.readOnlyLine). The five composer boards and their locked line did
//     not move. district-board.js is precached and changed, and the board
//     documents gained one style rule, so it moves one version.
//     MIGRATION COST: none. No board, route, table or residency record moved,
//     and no location key was touched.
// v302 - THE ROOM IS THE SEAT'S, SAID WHERE A STRANGER READS. The locked line
//     says only a verified resident of a seat gets a voice that counts; four
//     surfaces now say the other half in one sentence each. The homepage
//     District Voice card says the room is the district and not the open
//     internet. The /voice header (and district-voice.js's hubHd, its owner)
//     says a comment or vote from outside the seat is not a voice in that
//     room. Every board's footer (COPY.voiceFoot in district-board.js, one
//     string for generated, statewide and hand-written boards) says the board
//     is that seat's room and another seat's flag does not open it. /me's
//     membership block says paying does not put you in a district you do not
//     live in. The locked line, the cap lines, the composer allow-list and
//     BOARD_ROUTES (88) did not move. index.html, voice.html, me.html,
//     district-voice.js and district-board.js are precached and changed, so it
//     moves one version.
//     MIGRATION COST: none. No board, route, table or residency record moved,
//     and no location key was touched.
// v303 - /voice NAMES THE MEMBER ON U.S. HOUSE DISTRICT 2. A Clearfield or
//     Layton reader's CD-2 card printed "No sitting member on hand for this
//     seat" above an Open board onto /district/ut-cd-2, whose band 1 names
//     Celeste Maloy. The live document is filed under `celeste_maloy` and the
//     roster record under `maloy`, and PDX_PROFILE_ALIAS had no row joining
//     them, so the lean document's gate dropped a pid it had resolved - the
//     trevor_lee / tlee shape, on the congressional card. profile-evidence.js
//     now holds celeste_maloy -> maloy (the pair stance-helpers.js already
//     held); profile-alias.js is re-derived from it, and the index.html and
//     person.html arrival mirrors carry the same pair. The card reads "Sitting
//     member: Celeste Maloy" at /p/maloy. All four files are precached and
//     changed, so it moves one version.
//     MIGRATION COST: none. No board, route, table or residency record moved,
//     and no location key was touched.
// v304 - /voice REPAINTS WHEN THE ROSTER LANDS. In a private window the CD-2
//     card still printed "No sitting member on hand for this seat" after v303's
//     alias row, because the alias was not the read that failed. The
//     congressional card's pid comes from window._pdxUsHouseSeat(), a walk over
//     the roster, and /voice's only roster is the live Firestore index: paged,
//     and on a cold private window slower than the hallway's whole bounded
//     paint schedule. Every paint ran against an empty or partial roster and
//     nothing asked again. voice-room.js now takes the resolver's own
//     pdxRosterReady() subscription, the one /me's desk takes, and paints on a
//     short bounded tail after it until the loader reports done. The
//     congressional walk in voter-hub-location.js (runtime-cached) publishes the
//     canonical pid, so the card links /p/maloy whichever key the live document
//     is filed under. voice-room.js is precached and changed, so it moves one
//     version.
//     MIGRATION COST: none. No board, route, table or residency record moved,
//     and no location key was touched.
// v305 - THE CONGRESSIONAL WALK READS THE LIVE INDEX'S DISTRICT. With the
//     roster on the page, /voice still printed "No sitting member on hand for
//     this seat" on U.S. House District 2. The live document is `maloy` with
//     district "District 2 (Southwestern Utah & part of Salt Lake County)", and
//     _pdxCdOfRosterDistrict() anchored "District N" to the end of the string,
//     so the trailing description placed her nowhere; UT-4 (`owens`) was
//     written the same way. One trailing parenthetical is now set aside before
//     the match; the office and in-office gates are unchanged. Checked against
//     all 362 live documents: only UT-2 (maloy) and UT-4 (owens) moved. The
//     changed file, voter-hub-location.js, is runtime-cached rather than
//     precached; the version moves so the shell and this note travel together.
//     MIGRATION COST: none. No board, route, table or residency record moved,
//     and no location key was touched.
// v306 - ONE ADDRESS PER PERSON. /voice named Celeste Maloy, Trevor Lee and
//     Ariel Defay only because hand-added PDX_PROFILE_ALIAS rows joined the
//     live documents filed under their display-name slugs (`celeste_maloy`,
//     `trevor_lee`, `ariel_defay`) to their roster ids. The gate in
//     voter-hub-location.js now has a rule instead of a row: when the live
//     index holds nothing named under a roster id, it slugs that roster row's
//     own display name - read from the new /roster-names.js, generated from
//     cmp-data.js and pinned to it - and takes the live document filed under
//     that slug only when exactly one roster row and exactly one live document
//     carry it. The card keeps the roster id and links /p/maloy. A slug two
//     people share names nobody; nothing matches on a last name. /p/celeste_maloy,
//     /p/trevor_lee and /p/ariel_defay now 301 to the roster address.
//     voice.html and the new /roster-names.js are precached, so it moves one
//     version.
//     MIGRATION COST: none. No board, route, table or residency record moved,
//     and no location key was touched.
// v307 - THE TOP OF THE HOME PAGE IS VISIBLE ON PHONES AGAIN. A mobile polish
//     block in app.css set `section, .section-py { padding-top: 3.5rem
//     !important }` under 768px. #hero is a <section>, and the !important beat
//     its measured `padding-top: var(--pdx-hero-top)`, so the PX / POLITIDEX
//     lockup painted under the fixed nav and Eye row. The rule now reads
//     `section:not(#hero)`. app.css is precached and changed, so it moves one
//     version.
//     MIGRATION COST: none.
// v308 - THE ROOM IS THE DISTRICT, NOT THE INTERNET. The homepage District
//     Voice card, the /voice header (and district-voice.js's hubHd) and /me's
//     membership block said a verified resident gets a voice that counts but
//     never why the room is closed to everyone else, which a stranger could
//     read as a paywall. All three now carry the same three sentences: the
//     room is only the people who live in the seat; neighbors read the same
//     record and speak to that seat, not the internet; anyone can read, and
//     only a verified resident of that seat gets a voice that counts. /me also
//     says a location on file is not proof of residency. The board footer,
//     the locked line, the cap and its price did not move. index.html,
//     voice.html, me.html and district-voice.js are precached and changed, so
//     it moves one version.
//     MIGRATION COST: none. No board, route, table or residency record moved,
//     and no location key was touched.
// v309 - THE UKRAINE ROW FOR H.AMDT. 252 SAYS WHAT IT DID. The amendment is
//     mapped to Ukraine in the database, so it reaches a member's Ukraine
//     drawer through the live record, but it had no effect line. It now has
//     one, stored once on the measure-and-issue pair and written from the
//     measure's own title and its House roll: it proposed the funding bar and
//     failed 76-350. Every other pair on the Iran, Ukraine and Yemen keys
//     already had its line, and the Lands and Red Tape lines did not move.
//     consistency.js is precached and changed, so it moves one version.
//     MIGRATION COST: none. No seed row, mapping, key or score moved.
// v310 - ALL TERMS IS THE PROFILE; A TERM IS A FILTER. Executive rows whose
//     current term read a different shape from the whole file printed a "this
//     term alone" clause on load (Trump × America First: 1 of 2 actions) on the
//     stance row, its accessible name and its tooltip, and in the drawer. That
//     was a second count. It no longer prints: the badge, the leaf and the
//     drawer count every term. The drawer gains a term control where its rows
//     span more than one term; it narrows the list only after the reader picks
//     a term, says which term, and "All terms" returns the whole file. No score,
//     weight or Direction Match result moved. consistency.js is precached and
//     changed, so it moves one version.
//     MIGRATION COST: none. No seed row, mapping, key or score moved, and
//     no location key was touched.
// v311 - ONE SENTENCE UNDER EACH VOTE ON CONGRESS AND WAR POWERS. A member's
//     War Powers drawer printed a date, a number and a vote with nothing saying
//     what the act did; only Trump's rows had a line. Each member-voted act on
//     that leaf now has one, stored once on the measure-and-issue pair and
//     written from the pair's own stored description and the tally the archive
//     records: the seven Senate discharge votes on the Iran, Venezuela and
//     all-hostilities resolutions, and the House amendment repealing the 2002
//     and 1991 Iraq authorizations. S.J.Res. 59 stores nothing to write from on
//     that leaf and stays blank. The Iran, Ukraine, Lands, Red Tape and Trump
//     lines did not move. consistency.js is precached and changed, so it moves
//     one version.
//     MIGRATION COST: none. No seed row, mapping, key or score moved, and
//     no location key was touched.
// v312 - ONE SENTENCE UNDER EACH VOTE ON AMERICA FIRST. A member's America
//     First drawer printed a date, a number and a vote with nothing saying what
//     the act did, except H.R. 8035, whose own short description already stood
//     under its row. Each other member-voted act on that leaf now has one line,
//     stored once on the measure-and-issue pair and written from the pair's own
//     stored description and the tally the archive records: the 2025
//     rescissions, the 2024 Israel and combined supplementals, and the three
//     failed House amendments on Israel, Jordan and the military academies. The
//     pairs only the database maps there store no description and stay blank.
//     No shipped line moved, Trump's included. consistency.js is precached and
//     changed, so it moves one version.
//     MIGRATION COST: none. No seed row, mapping, key or score moved.
// v313 - ONE SENTENCE UNDER EACH VOTE ON PEACE THROUGH STRENGTH. A member's
//     Peace Through Strength drawer printed a date, a number and a vote with
//     nothing saying what the act did, except H.R. 8595, whose own short
//     description already stood under its row. Each other member-voted act on
//     that leaf now has one line, stored once on the measure-and-issue pair and
//     written from the pair's own stored description and the tally the archive
//     records: the defense authorizations and appropriations, the 2024 Israel
//     supplementals, CHIPS, the FISA reauthorization, the Santa Ynez amendment
//     and the eight war-powers discharge votes. An act with no public law on
//     file reads "Would" or "Would have". The pairs only the database maps there
//     store no description and stay blank. No shipped line moved, Trump's
//     included. consistency.js is precached and changed, so it moves one
//     version.
//     MIGRATION COST: none. No seed row, mapping, key or score moved.
// v314 - ONE SENTENCE UNDER EACH VOTE ON SUPPORT FOR ISRAEL. A member's
//     Support for Israel drawer printed a date, a number and a vote with nothing
//     saying what the act did. Each member-voted act on that leaf now has one
//     line, stored once on the measure-and-issue pair and written from the
//     pair's own stored description and the tally the archive records: the
//     defense authorizations and appropriations, the Iron Dome and Israel
//     supplementals, the Jerusalem embassy and Massie amendments, H.R. 8369, and
//     the ten arms-sale disapprovals the Senate kept in committee. An act with
//     no public law on file reads "Would", "Would have" or "Proposed". No shipped
//     line moved, Trump's included. consistency.js is precached and changed, so
//     it moves one version.
//     MIGRATION COST: none. No seed row, mapping, key or score moved.
// v315 - ONE SENTENCE UNDER EACH VOTE ON DIPLOMACY & RESTRAINT. A member's
//     Diplomacy & Restraint drawer printed a date, a number and a vote with
//     nothing saying what the act did, except H.R. 8035, whose own short
//     description already stood under its row; Trump's four executive rows
//     already had theirs. Each other member-voted act on that leaf now has one
//     line, stored once on the measure-and-issue pair and written from the
//     pair's own stored description and the tally the archive records: the 2024
//     security package, the Iraq authorization repeal amendment, the Iran and
//     Lebanon House resolutions, and the seven Senate discharge votes. S.J.Res.
//     59 stores no description there and stays blank. No shipped line moved,
//     Trump's included. consistency.js is precached and changed, so it moves
//     one version.
//     MIGRATION COST: none. No seed row, mapping, key or score moved.
// v316 - THE MISSING SENTENCE ON THE SEARCH LEAVES. Forty member-voted rows on
//     the tariff, immigration, energy, water, housing and schools leaves now
//     say what the act did, each stored once on the measure-and-issue pair and
//     written from that pair's own description — or, where it has none, the
//     measure's own title and recorded outcome — ending on the tally on file.
//     S.J.Res. 37 now has its Household Prices line; its Tariffs & Trade
//     Authority row stays blank, as does H.R. 29 on Mass Deportations, because
//     their only facts sit on another leaf. Four school rows wait past the
//     forty-line cap. No shipped line moved. consistency.js is precached and
//     changed, so it moves one version.
//     MIGRATION COST: none. No seed row, mapping, key or score moved.
// v317 - WAVE 1 OF FULL COVERAGE. Forty more member-voted rows now say, in one
//     sentence, what the act did to that topic and whether it took effect: the
//     four school rows the last cap held back, then the widest-reaching rows on
//     any leaf that still printed no line. Each is stored once on the
//     measure-and-issue pair, written from that pair's own description (one
//     from its own title and recorded outcome), and ends on the tally on file;
//     an act with no public law on file reads "Would" or "Proposed". Rows whose
//     only facts sit on another leaf stay blank, S.J.Res. 37 on Tariffs & Trade
//     Authority among them. No shipped line moved. consistency.js is precached
//     and changed, so it moves one version.
//     MIGRATION COST: none. No seed row, mapping, key or score moved.
// v318 - A ROW WHOSE FACTS LIVE ON ANOTHER LEAF POINTS THERE. Six member-voted
//     rows stored nothing on their own leaf, though the same act already had a
//     line on a sibling leaf: S.J.Res. 37 on Tariffs & Trade Authority and
//     Protect American Jobs, S.J.Res. 59 on Diplomacy & Restraint and Congress
//     and War Powers, and H.R. 29 on Mass Deportations and States Suing
//     Washington. Each now prints one pointer, "Same act, filed on [leaf]:
//     [that leaf's line]", read live from that leaf and never copied into this
//     one's store, in its own quieter row style. The six rows with nothing on
//     file anywhere stay blank. No stored line moved. consistency.js is
//     precached and changed, so it moves one version.
//     MIGRATION COST: none. No seed row, mapping, key or score moved.
// v319 - WAVE 2 OF FULL COVERAGE. Forty more member-voted rows now say, in one
//     sentence, what the act did to that topic and whether it took effect: the
//     widest-reaching rows that store their own description and still printed
//     no line, from S. 2938 and the Inflation Reduction Act down through the
//     SAVE Act bills. Each is stored once on the measure-and-issue pair,
//     written from that pair's own description, and ends on the tally on file;
//     an act with no public law on file reads "Would", "Would have" or
//     "Proposed". The six pointers and the six no-facts blanks did not move,
//     and no shipped line changed. consistency.js is precached and changed, so
//     it moves one version.
//     MIGRATION COST: none. No seed row, mapping, key or score moved.
// v320 - RIDER ROWS. The two rider-audit passes added 31 secondary rows that
//     an act's own stored title and summary name. Nineteen now say, in one
//     sentence, what the act did on that topic, written from that act's own
//     stored text and ending on the tally on file; an act with no law on file
//     reads "Would", "Would have" or "Proposed". Twelve stay blank because their
//     text states no effect on the leaf: two division titles and ten Utah bills
//     whose summary only names the subject. No shipped line or pointer moved,
//     and no location key or other saved key was touched. consistency.js is
//     precached and changed, so it moves one version.
//     MIGRATION COST: none. No seed row, mapping, key or score moved.
// v321 - AN EFFECT LINE IS KEYED BY THE MEASURE'S OWN IDENTITY. The drawer
//     looked a line up by number and congress, so a Utah row read the key
//     "H.B. 68|null|…" — one key for that number in every session, and not the
//     key its bill page (/b/2024GS/H.B. 68) uses. The key is now number |
//     sitting | issue: the congress for a federal act, the recorded session for
//     a Utah act, and no key at all for a row with neither. Every federal key is
//     the same string it was, so every shipped line and pointer prints exactly
//     as before. No line was written, moved or rewritten, and no location key or
//     other saved key was touched. consistency.js is precached and changed, so
//     it moves one version.
//     MIGRATION COST: none. No seed row, mapping, key or score moved.
// v322 - WAVE 3 OF FULL COVERAGE. The last thirty-five member-voted rows that
//     store their own description and still printed no line now say, in one
//     sentence, what the act did on that topic, from the KIDS Act and the 2026
//     consolidated appropriations through the For the People Act and the SBA
//     red-tape bills. Each is stored once under the measure's own identity,
//     written from that pair's own description, and ends on the tally on file.
//     No description-backed row is mute any more. The H.R. 29 pointer now also
//     names Tough on Crime, the second sibling leaf with a line; the line it
//     quotes is unchanged. No shipped line moved. consistency.js is precached
//     and changed, so it moves one version.
//     MIGRATION COST: none. No seed row, mapping, key or score moved.
// v323 - WAVE 4 OF FULL COVERAGE. The 31 member-voted rows whose act stores no
//     description anywhere were each read from their own stored title alone.
//     Sixteen titles state an effect on the topic the row sits on, and those
//     rows now say it in one sentence ending on the tally on file — the
//     background-check, assault-weapons and extreme-risk bills among them. The
//     other fifteen titles are bare numbers, names that are not effects, or cut
//     off before their effect, and stay blank; db/vr-title-effect-lines.json
//     says why for each. No shipped line or pointer moved. consistency.js is
//     precached and changed, so it moves one version.
//     MIGRATION COST: none. No seed row, mapping, key or score moved.
// v324 - THE ISSUE DRAWER OPENS ON THE RECORD. Each closed row is the record:
//     the bill number in the largest type, the kind of act, the clerk's word, one
//     chip for whether the act cut against or supported the issue, and the one
//     sentence of what it did. Opening a row shows the full title, the door to
//     the bill, the other issues the vote sits on and how the row was coded,
//     labelled as coding. Not in Direction Match is said once, at the top, and
//     "Not scored yet" no longer prints where the record already names a
//     direction; the public-record gap sits under the list. consistency.js is
//     precached and changed, so it moves one version.
//     MIGRATION COST: none. No seed row, mapping, key, effect line or score moved.
// v325 - ONE LIST IN THE ISSUE DRAWER. A drawer with formal acts on file printed
//     them twice — the vote table, then the same bills again further down — with
//     the empty Say-vs-Do note expanded between them. The table is now the only
//     list; the empty note is one closed line under it ("No public-record item on
//     file for this issue."), and "How this is scored" stays closed beneath that.
//     consistency.js is precached and changed, so it moves one version.
//     MIGRATION COST: none. No seed row, mapping, key, effect line or score moved.
// v326 - PERSON PHOTOS, WAVE 1. 281 roster rows that painted the building mark
//     now carry an official portrait on their `photo` field, each copied from
//     the person's own .gov or .us page. 114 rows keep the building, each with
//     its reason in PORTRAIT_SWEEP.md: a photo that sits only on a campaign site,
//     a website-builder CDN or an .org / .net / .com host was not stored, and no
//     photo was invented. Every new host is on the trusted list and on
//     netlify.toml's remote_images, so a share card keeps the face.
//     No location key or other saved key was touched. cmp-data.js is precached
//     and changed, so it moves one version.
//     MIGRATION COST: none. No drawer, score, effect line, seed row or key moved.
// v327 - PERSON PHOTOS, WAVE 1B. Eight roster rows that still painted the
//     building mark, with no official portrait anywhere, now carry a portrait
//     from the person's own campaign site: a page naming the same person and the
//     same office or candidacy, one single portrait, served from that site's own
//     domain. No official portrait was replaced, and nothing came from a news
//     site, a CDN or a third party. 106 rows keep the building, each with its
//     reason in PORTRAIT_SWEEP.md. The eight campaign hosts are on the trusted
//     list and on netlify.toml's remote_images, so a share card keeps the face.
//     No location key or other saved key was touched. cmp-data.js is precached
//     and changed, so it moves one version.
//     MIGRATION COST: none. No drawer, score, effect line, seed row or key moved.
// v328 - PERSON PHOTOS, WAVE 1C, AND THE ONE DISCLOSURE. Five rows that still
//     painted the building mark now carry a portrait embedded on the person's
//     own campaign page — the page naming the same person and office or
//     candidacy, one single portrait — four of them served by that site's
//     builder CDN (Squarespace, Webflow), each pinned in remote_images to that
//     one site's folder. No stored portrait was replaced. Every face from a
//     campaign site (waves 1b and 1c, thirteen rows) is marked photoSource
//     "campaign", and the person file and the share card print one line under
//     it: "Campaign photo · not an official portrait." An official face prints
//     nothing; the line is a sentence, never a score. roster-portrait.js holds
//     the line, and ballot.html now loads it so a file opened from the desk says
//     it too. No location key or other saved key was touched. cmp-data.js,
//     roster-portrait.js, profiles-full.js, profile-card.js, app.css and
//     ballot.html are precached and changed, so the shell moves one version.
//     MIGRATION COST: none. No drawer, score, effect line, seed row or key moved.
// v329 - PERSON PHOTOS, WAVE 1D. Twenty-five rows that still painted the
//     building mark now carry a portrait of that same person: four from their
//     own campaign site, whatever office it names, and twenty-one the profile
//     photo of their own Facebook Page — a Page that names them as running for
//     or holding the seat — stored as the Graph picture endpoint for that Page,
//     because a copied fbcdn file address is signed and expires. No stored
//     portrait was replaced. A Facebook face is marked photoSource "facebook"
//     and prints "Facebook photo · not an official portrait." under it on the
//     person file and the share card; a campaign face keeps its campaign line;
//     an official face prints nothing. roster-portrait.js maps the mark to the
//     line. No location key or other saved key was touched. cmp-data.js,
//     roster-portrait.js, profile-card.js and app.css are precached and
//     changed, so the shell moves one version.
//     MIGRATION COST: none. No drawer, score, effect line, seed row or key moved.
// v330 - PROVE YOU LIVE HERE PAINTS FOR EVERY SIGNED-IN, UNVERIFIED READER.
//     The five composer boards (SD-3, HD-16, SD-7, HD-15, UT-2) already load
//     district-composer.js, but the button painted only when the board GET
//     answered canVerify — true for members alone — so a signed-in reader
//     without a membership row saw the locked composer and nothing under it,
//     and /api/residency-verify was never called. The button now paints for
//     any signed-in reader the server calls unverified for this seat, directly
//     under the composer; the function decides whether the check may start and
//     a refusal stays on the board with the function's own message (or
//     "Residency check is not available right now"). A Didit session URL is
//     accepted alongside Veriff's. Signed-out and already-verified readers see
//     no button. district-composer.js is precached and changed, so the shell
//     moves one version.
//     No location key or other saved key was touched.
//     MIGRATION COST: none. No table, row, key or seat moved.
// v331 - THE SEAT CHECK MOVES TO DIDIT. /api/residency-verify now opens a
//     Didit session on the configured workflow (ID document + proof of
//     address) and the residency webhook accepts only Didit's signed,
//     Approved decision with both checks passed, for one of the five composer
//     seats. The composer opens Didit's hosts and no other — Veriff's are
//     refused now that no Veriff session can be created — and still knows it
//     is back from the vendor when Didit adds its own query to the return
//     address. district-composer.js is precached and changed, so the shell
//     moves one version. No location key or other saved key was touched.
//     MIGRATION COST: none. No table, row, key or seat moved.
// v332 - MEMBERSHIP NO LONGER GATES THE SEAT CHECK. /api/residency-verify
//     starts a Didit session for any signed-in reader on the five composer
//     seats; membership only lifts the daily comment/poll cap. The composer's
//     refusal line never shows a members-only message. district-composer.js is
//     precached and changed, so the shell moves one version.
//     MIGRATION COST: none. No table, row, key or seat moved.
// v333 - THE FIVE COMPOSER BOARDS STATE THE CAP. Under the composer heading,
//     in every state, one sentence: one comment and five poll votes a month on
//     the seat for a verified resident; a $20 yearly membership removes the
//     monthly cap. The locked line is unchanged. district-composer.js and the
//     five composer board documents are precached and changed, so the shell
//     moves one version. No location key or other saved key was touched.
//     MIGRATION COST: none. No table, row, key or seat moved.
// v334 - ONE RESIDENCY CHECK COVERS EVERY RESOLVED SEAT. The five composer
//     boards now load the hallway's seat resolver (voter-hub-location.js and
//     district-voice.js) and "Prove you live here" sends its seat keys with the
//     board's seat. The Didit session binds them, and the approved decision
//     writes a verified vendor row for each composer seat among them. A reader
//     holding any verified row cannot start another check. district-composer.js
//     and the five composer board documents are precached and changed, as is
//     /me's membership line (me.html), which now says one check covers every
//     board seat the saved location names; so the shell moves one version.
//     No location key or other saved key was touched.
//     MIGRATION COST: none. No table, row, key or seat moved.
// v335 - THE COMPOSER BOARDS LIST THE MANDATES THAT NAME THE SEAT. On the five
//     composer boards band 3 ("On the table") reads /api/mandate-proposals for
//     the proposals that name the seat or its sitting member and prints each as
//     a row (title, short status, a link to its card on /mandate), with a
//     "Mandates" chip that appears only when one exists. Generated and statewide
//     boards do not make the read. district-board.js, district-board.css and
//     mandate-lane.js (which now honours a #pp-card-<id> link) are precached and
//     changed, so the shell moves one version. No location key or other saved
//     key was touched.
//     MIGRATION COST: none. No table, row, key or seat moved.
// v336 - THE COMPOSER BOARDS' "ON THE TABLE" IS EASIER TO SCAN. On the five
//     composer boards every issue group starts collapsed, the search field sits
//     above the chips as "Find a topic or mandate", and mandate rows are no
//     longer a group at the bottom: they are flat rows filtered by their own
//     "Mandates" chip in the same chip row (All shows them, any issue chip hides
//     them). /find's location button reads "Use my device's location".
//     district-board.js, district-board.css and find.html are precached and
//     changed, so the shell moves one version. Generated and statewide boards
//     paint as before. No location key or other saved key was touched.
//     MIGRATION COST: none. No table, row, key or seat moved.
// v337 - COMPOSER BOARD GROUPS START COLLAPSED, IN THE MARKUP. On the five
//     composer boards every "On the table" issue group now renders with its
//     header marked collapsed (a class and aria-expanded="false") and its body
//     hidden, not only a closed <details>; a chip or a search opens only the
//     groups it matches, and a header toggle keeps all three in step.
//     Generated and statewide boards keep open-on-stance and their markup.
//     district-board.js and district-board.css are precached and changed, so
//     the shell moves one version. No location key or other saved key was
//     touched.
//     MIGRATION COST: none. No table, row, key or seat moved.
// v338 - COMPOSER BOARDS GROUP ISSUES UNDER THEIR CORE. On the five composer
//     boards "On the table" now nests each issue group (and its chip) under
//     its parent core from CORE_NATIONAL_ISSUES, read through PDXIssueFamily or
//     issue-map.js's coreIssueForKey — no new taxonomy. Every parent starts
//     collapsed with a count of its issues; All and Mandates stay in the top
//     chip row; a search or an issue chip opens only the matching parent and
//     group. Generated and statewide boards keep the flat layout.
//     district-board.js and district-board.css are precached and changed, so
//     the shell moves one version. No location key or other saved key was
//     touched.
//     MIGRATION COST: none. No table, row, key or seat moved.
// v339 - THE PARENT LAYER IS FORCED ON THE FIVE COMPOSER BOARDS. Band 3's
//     composer layout (one collapsed parent header per core before any issue
//     group, All + Mandates in the top chip row) no longer rests on finding
//     the composer host at paint time alone: the board's own declared seat
//     (one of the five composer aliases) turns it on too, and a core is
//     resolved through PDXIssueFamily, coreIssueForKey, or the
//     CORE_NATIONAL_ISSUES table itself. Generated boards stay flat.
//     district-board.js is precached and changed, so the shell moves one
//     version — which is also what replaces a warm device's older, flat copy:
//     the shell cache answers before the network. No location key or other
//     saved key was touched.
//     MIGRATION COST: none. No table, row, key or seat moved.
// v340 - COMPOSER BOARD PARENTS WEAR THEIR COLOUR, AND A PINNED STRIP LEADS.
//     On the five composer boards each parent category header carries the same
//     PDXIssueColors token its issue chips wear (and a pdxdb-ic-<core> class
//     naming the palette entry), and above the parent list a "Live on this
//     seat" strip pins up to two mandate rows that name the seat and up to
//     three issue groups with the most people who answered or commented here,
//     visible whatever is collapsed. Printed only when such rows exist.
//     Generated boards are unchanged. district-board.js and district-board.css
//     are precached and changed, so the shell moves one version.
//     No location key or other saved key was touched.
//     MIGRATION COST: none. No table, row, key or seat moved.
// v341 - THE PARENT HEADER WEARS THE ISSUE COLOUR CLASS. On the five composer
//     boards each parent category header element carries pdxdb-ic-<core>, the
//     palette's own colour class, and so does every issue chip nested under
//     it. district-board.css now defines one such class per PDXIssueColors
//     core, off the --pdx-issue-<core> variables issue-colors.js injects, so a
//     header is coloured by its class alone. Chips keep their colours; generated
//     boards are untouched. district-board.js and district-board.css are
//     precached and changed, so the shell moves one version.
//     No location key or other saved key was touched.
//     MIGRATION COST: none. No table, row, key or seat moved.
// v342 - EVERY UTAH BOARD TAKES A VOICE. The composer and the poll, which ran
//     on the five Layton-cluster boards, now mount on SD-6, every generated
//     district board and the three statewide boards. Each generated document
//     gains the composer and poll hosts and loads district-voice.js,
//     district-composer.js and district-poll.js (and voter-hub-location.js
//     where it was not already on the page). Band 3 paints the parent headers
//     in the issue colours, collapsed, with the pinned strip above them, on
//     every board. Gated on a Didit-verified residency row for THAT seat. Still
//     named rows only: no /district/* splat, and the precache list, the nav
//     regex and the offline document map are unchanged. Every board document
//     and the three modules are precached and changed, so the shell moves one
//     version. No location key or other saved key was touched.
//     MIGRATION COST: none on the device. In the database,
//     20261113000000_dd_districts_every_board_seat seeds the dd_districts row
//     each board seat's residency, comment and vote rows point at; it writes
//     no residency, comment or vote row.
// v343 - THE LOCKED LINE ONLY, AND ONE CHECK OPENS THE STATEWIDE BOARDS. The
//     composer's cap sentence (one comment and five poll votes a month, and
//     the $20 membership) is gone from every board's served markup and from
//     district-composer.js; the composer area carries the locked line alone,
//     and a monthly-cap refusal is shown as a neutral line in the composer and
//     the poll. district-voice.js seatsForMe() now gives each statewide row a
//     boardKey (ut-gov, ut-us-senate-<pid>), which the proof button sends, and
//     the Didit start binds the state's three statewide seats into every
//     session, so one check opens the governor and both U.S. Senate boards.
//     Named rows only; no /district/* splat; the precache list is unchanged.
//     Every board document and the three modules changed, so the shell moves
//     one version. No location key or other saved key was touched.
//     MIGRATION COST: none.
// v344 - MANDATES STAND OUT, SEARCH FINDS THEM, AND THE TABLE HAS NO CAP. Every
//     mandate row, in the table and in the pinned strip, carries a small flag
//     before its tag and the mandate colour class (pdxdb-mandate-c, the gold
//     token district-board.css names) rather than an issue colour; issue rows
//     and parent headers keep their colours. The board's search matches a
//     mandate's tag, category and title, and a measure's title, bill number and
//     issue labels. Band 3 no longer stops at forty rows: it prints every row
//     the read returns, and says how many issue categories have a measure on
//     the seat. district-board.js and district-board.css are precached and
//     changed, so the shell moves one version. No location key or other saved
//     key was touched.
//     MIGRATION COST: none.
// v345 - THE MANDATE PILL, AND TYPE AND TIME TOGGLES. Every mandate row, in the
//     table and the pinned strip, prints a filled gold "Mandate" pill beside
//     its flag. A toggle row under the search field on every board filters by
//     Type (All · Topics · Mandates) and Time (All · Current · Past): current is
//     the highest Congress present on the seat, or the latest Utah general
//     session year where a row carries no Congress. The toggles hide rows only;
//     parents and the pinned strip follow them. district-board.js and
//     district-board.css are precached and changed, so the shell moves one
//     version. No location key or other saved key was touched.
//     MIGRATION COST: none.
// v346 - A NAME SEARCH LEADS WITH THE PERSON NAMED, AND THE EYE IS LIGHTER ON
//     A PHONE. index.html is precached and changed: on a touch screen the
//     search panel drops its backdrop blur (the panel is 98% opaque, so it was
//     invisible and still re-blurred the page under it every frame) and stops
//     replaying the reveal animation on every open action strip each repaint.
//     The shell moves one version so a warm device stops serving the older
//     copy. /all-seeing-eye.js also changed — the people order is led by how
//     strongly the query names the person, so "trump" answers with Donald
//     Trump before anyone whose file merely mentions him — but it is a
//     RUNTIME entry, refreshed by stale-while-revalidate, so a warm device
//     paints the old order once more on its first visit after the deploy and
//     the new one from then on. score() and rank() are unchanged, and no
//     Direction Match or Word-vs-Action figure moves. No location key or other
//     saved key was touched.
//     MIGRATION COST: none.
// v347 - A POLL ON THE STOCK-TRADING ISSUE FILE, AND A JUMP TO ITS COMMENTS.
//     /i/stock_trading_ban's letterhead carries one Support / Oppose / Not
//     sure poll for a Utah federal seat (the reader's own House and Senate
//     seats where their saved location names them, otherwise a choice of the
//     six), read and cast through /api/district-board-poll — the boards' own
//     store and gate: counts open to everyone, a vote only for a vendor-verified
//     resident of THAT seat, an unverified vote 403 with nothing written. Its
//     "See the district's voice" link opens /district/<seat>?topic=<key>, and
//     district-composer.js now reads that topic: the posts band is read for
//     that issue only (GET ?issue=), titled for it, preselected in the
//     composer and scrolled into view once. issue-poll.js is new and precached;
//     issue-file.js, district-composer.js and index.html (one script tag, on
//     an existing line) are precached and changed, so the shell moves one
//     version. No board, no seat, no address pattern, no residency or
//     membership rule and no money pill moved. No location key or other saved
//     key was touched.
//     MIGRATION COST: none. No table, row, key or seat moved.
// v348 - GET MONEY OUT OF POLITICS: TWO LINES, A SEVEN-OPTION POLL, AND A
//     NESTED CHIP. H.R. 5746 (117th) is filed onto campaign_finance as a
//     secondary row beside H.R. 1 (117th) (migration
//     20261114000000_vr_campaign_finance_hr5746_secondary), and both pairs
//     carry one effect line under their vote rows, written from their own
//     mapping rationale. /i/campaign_finance carries one poll, "What is the best
//     way to get money out of politics?", with seven named options and counts,
//     through /api/district-board-poll: the boards' own store and gate, counts
//     open to everyone, a vote only for a vendor-verified resident of that
//     seat. The CHECK on voice_poll_votes admits those seven keys on
//     campaign_finance only (20261115000000_voice_poll_campaign_finance_choices).
//     "See the district's voice" opens /district/<seat>?topic=campaign_finance.
//     On Door 1's key shelf the Get Money Out of Politics chip is drawn beneath
//     Transparency & Anti-Corruption (PDXIssueFamily.subParentOf); both keep
//     their core, their chip and their ledger. consistency.js, district-poll.js,
//     issue-poll.js, pdx-issue-family.js, door1-workspace.js and
//     door1-workspace.css are precached and changed, so the shell moves one
//     version. No board, seat, address pattern, residency or membership rule,
//     monthly cap or money pill moved. No location key or other saved key was
//     touched.
//     MIGRATION COST: none on the device. In the database,
//     20261114000000_vr_campaign_finance_hr5746_secondary adds one secondary
//     vr_measure_issues row and 20261115000000_voice_poll_campaign_finance_choices
//     widens the voice_poll_votes choice CHECK; neither moves an existing row.
// v349 - A POLL ON THE SUPPORT FOR ISRAEL ISSUE FILE. /i/israel_support's
//     letterhead carries the Support / Oppose / Not sure poll for a Utah
//     federal seat, read and cast through /api/district-board-poll — the
//     boards' own store and gate: counts open to everyone, a vote only for a
//     vendor-verified resident of that seat, an unverified vote 403 with
//     nothing written. "See the district's voice" opens
//     /district/<seat>?topic=israel_support, which the board already reads as
//     that issue's comments. Every vote row on the issue's drawers already
//     prints its stored effect line, so no line and no mapping moved.
//     issue-poll.js is precached and changed, so the shell moves one version.
//     No board, seat, address pattern, residency or membership rule, monthly
//     cap or money pill moved. No location key or other saved key was touched.
//     MIGRATION COST: none.
// v350 - A RANGE-BAND GRAPH IN THE DISCLOSURES BLOCK. pdx-finance.js gains a
//     third table, PDX_FD_HOLDINGS (lines as filed: asset name + the category
//     box ticked), its own curation gate and a holdings(pid) read; finance-lane.js
//     draws one bar per line inside the on-file disclosures block, spanning the
//     category's rung on the form's own ladder — no midpoint, no subtotal, no
//     net-worth line. The table ships EMPTY, so no profile draws a bar today and
//     every empty block reads exactly as before. pdx-finance.js, finance-lane.js
//     and finance-lane.css are precached and changed, so the shell moves one
//     version. Neither money pill, the receipts math or tenure moved.
//     MIGRATION COST: none.
// v351 - THE FOUR HOUSE FDs, TRANSCRIBED INTO THE HOLDINGS TABLE. Moore (16
//     lines), Maloy (3) and Kennedy (28) get their 2025 Schedule A lines as
//     printed, each row matching the year and House Clerk URL the disclosure
//     pill already names, so the range-band graph now draws for those three.
//     Lines filed off the ladder (spouse 'Over $1,000,000', '$1 - $1,000',
//     'Undetermined') are left out and the graph says such lines are not drawn.
//     Owens's paper form has no line on the ladder, so he has no row and his
//     block is unchanged. pdx-finance.js and finance-lane.js are precached and
//     changed, so the shell moves one version. Neither pill moved.
//     No location key or other saved key was touched.
//     MIGRATION COST: none.
// v352 - DISCLOSED MIDPOINTS AND A YEAR-BY-YEAR TIMELINE IN THE DISCLOSURES
//     BLOCK. A holdings line may now carry the midpoint of its closed filed
//     category (or the floor of the open top one), taken only from the literal
//     DISCLOSED_POINTS table and checked by the gate; every figure prints with
//     "Midpoint of the filed category" or "Floor of the open-ended category".
//     The holdings table became a timeline of House Clerk forms per member
//     (2021 electronic layout onward), newest = the pill's form, for bmoore,
//     maloy, kennedy and a House leadership batch — jeffries, scalise,
//     jim_jordan, aoc — with document rows added for those four and for
//     mike_johnson, whose Schedule A is "None disclosed" every year. No line is
//     summed; no net worth, per-year figure or percent change exists.
//     pdx-finance.js, finance-lane.js and finance-lane.css are precached and
//     changed, so the shell moves one version. Neither pill's code moved.
//     No location key or other saved key was touched.
//     MIGRATION COST: none.
// v353 - THE WEALTH GRAPH TURNS ON ITS SIDE: FILING YEARS LEFT TO RIGHT.
//     Where a member's lines carry disclosed points, the disclosures block now
//     draws one column per form the table holds, oldest on the left, each column
//     a link to that year's .gov PDF with the year under it; inside, one dot per
//     filed line at its stored midpoint (or floor) on a vertical log scale. The
//     axis is labelled only at points the member's lines carry, and the
//     "How each figure was made" source line stays under the graph. A row with
//     no stored point still draws its bands as before. No table, gate or row
//     moved. finance-lane.js and finance-lane.css are precached and changed, so
//     the shell moves one version. Neither pill moved.
//     No location key or other saved key was touched.
//     MIGRATION COST: none.
// v354 - A COMMITTEE-OVERLAP SENTENCE AND RELATED AWARDS UNDER THE WEALTH
//     GRAPH. Where a stored holdings line names a listed defense contractor's
//     ticker on a form from a year the member held a covered seat (House or
//     Senate Armed Services, Defense Appropriations), the disclosures block
//     prints "Holds BA while on House Armed Services." with the annual report
//     and the .gov roster record linked, then the largest contract signed with
//     that company in each graph year, each linked to its USASpending award page
//     with the obligation as published. Overlaps are derived, never stored; no
//     award is added to another. Only bmoore has one on file (BA and RTX,
//     2021-2022, H.Res. 63). pdx-finance.js, finance-lane.js and
//     finance-lane.css are precached and changed, so the shell moves one
//     version. Neither pill moved.
//     No location key or other saved key was touched.
//     MIGRATION COST: none.
// v355 - THE PRESIDENT'S OGE 278e REPORTS JOIN THE WEALTH TIMELINE. trump
//     gains an OGE document row and two year columns (calendar 2024 and 2025,
//     from the reports OGE posted in June 2025 and June 2026), one dot per
//     stored line at its disclosed midpoint or floor; a box with more than 24
//     lines in a year draws 24 dots and prints its line count. His lines ship
//     in a NEW, NON-PRECACHED data file, pdx-fd-oge.js, fetched by
//     finance-lane.js only when his disclosures block is drawn. The overlap
//     layer gains the executive rule: "Held LMT while in office." when a
//     stored line names a listed contractor's shares on a form from a year in
//     office, with awards for those companies in the graph's years.
//     pdx-finance.js, finance-lane.js and finance-lane.css are precached and
//     changed, so the shell moves one version. Neither pill's code moved.
//     No location key or other saved key was touched.
//     MIGRATION COST: none.
// v356 - A SUMMARY LINE UNDER EACH WEALTH-GRAPH COLUMN. Every year column now
//     ends with "2025 · 4,826 lines · highest band $50M floor": the lines the
//     column draws, and the highest box with a line that year, named by its
//     disclosed point. A year with no line on the ladder now draws no column
//     at all (Scalise 2025 used to draw an empty one). Dots, scale, links,
//     source line, overlap and awards are unchanged. finance-lane.js and
//     finance-lane.css are precached and changed, so the shell moves one
//     version. Neither pill moved.
//     No location key or other saved key was touched.
//     MIGRATION COST: none.
// v357 - THE WEALTH GRAPH IS ONE CONTINUOUS CHART. The per-year column boxes
//     are replaced by one plot area per person — one background, one set of
//     rules, one baseline — with each year's band of dots placed at that
//     year's slot on a single year axis, oldest left, newest right; a year
//     with no form on file leaves its slot empty. Each band keeps its dots,
//     its summary line and its PDF link. Dots, scale, cap, source line,
//     overlap and awards are unchanged. finance-lane.js and finance-lane.css
//     are precached and changed, so the shell moves one version. Neither pill
//     moved.
//     No location key or other saved key was touched.
//     MIGRATION COST: none.
// v358 - A SECOND WEALTH GRAPH: ONE RANGE BAR PER YEAR. Under the per-line
//     graph, on the same year axis and log scale, each year draws one bar from
//     the lowest disclosed point among its lines to the highest, with the same
//     summary line and PDF link; no dots and no sum. The per-line graph, source
//     line, overlap section and awards are byte-identical. finance-lane.js and
//     finance-lane.css are precached and changed, so the shell moves one
//     version. Neither pill moved.
//     No location key or other saved key was touched.
//     MIGRATION COST: none.
// v359 - THE RANGE GRAPH RUNS LEFT TO RIGHT ON ITS TIME AXIS. Its year bands
//     carry their own class, and finance-lane.css only positioned the per-line
//     graph's bands, so the range bands fell back to ordinary list items and
//     stacked down the page. Both band classes now share the absolute-at-slot
//     rule. Markup, data, the per-line graph, overlap and awards are
//     unchanged. finance-lane.css is precached and changed, so the shell moves
//     one version. Neither pill moved.
//     No location key or other saved key was touched.
//     MIGRATION COST: none.
// v360 - BUDGET AND FISCAL SLICE 1: TWENTY LINES UNDER THREE ACTS. Every
//     measure-and-issue pair on H.Con.Res. 14, H.R. 1968 and H.R. 1 of the
//     119th that printed nothing under its vote row now carries one sentence
//     in _DOS_EFFECT, written from that pair's own stored `did` or mapping
//     rationale (db/vr-fiscal-effect-lines.json names each source). The budget
//     resolution opens "Would", as H.Con.Res. 113 does; the two public laws
//     read as done. No stored `did`, shipped line, score, Direction Match,
//     NEVER_FEEDS, publication floor, money pill or district board moved.
//     consistency.js is precached and changed, so the shell moves one version.
//     No location key or other saved key was touched.
//     MIGRATION COST: none.
// v361 - TARIFF ORDERS SLICE 2: THIRTY-SEVEN LINES UNDER THE PRESIDENT'S
//     TARIFF AND TRADE DOCUMENTS. Every pair on tariffs_prices, tariffs_growth,
//     tariffs_china, tariffs_authority, econ_trade and cost_living for the
//     sixteen documents that carry a tariff or trade key now prints one
//     sentence under its row, stored in _DOS_EXEC_EFFECT and written from that
//     pair's own stored plain, rationale or counts and the document's title
//     (db/vr-tariff-exec-effect-lines.json names each source). The vote-line
//     table, every shipped line, scores, Direction Match, NEVER_FEEDS, the
//     publication floor, money pills and district boards are unchanged.
//     consistency.js is precached and changed, so the shell moves one version.
//     No location key or other saved key was touched.
//     MIGRATION COST: none.
// v362 - LONG-DID OVERRIDES SLICE 3: THREE LINES UNDER H.R. 8595. Its
//     election_security, voter_id and voting_access pairs store a `did` too long
//     to stand under a row, so the row printed nothing; each now carries one
//     sentence in _DOS_EFFECT written from that `did` alone, and the `did` is
//     unchanged (db/vr-long-did-effect-lines.json). H.R. 1968's two long-did
//     pairs already carried slice 1's lines and are untouched. No other line,
//     score, Direction Match, NEVER_FEEDS, publication floor, money pill or
//     district board moved. consistency.js is precached and changed, so the
//     shell moves one version.
//     No location key or other saved key was touched.
//     MIGRATION COST: none.
// v363 - WHAT AN ACT ALSO TOUCHES, AND WHERE THE OTHER BILLS ARE. Under every
//     vote or executive row that prints an effect line, an "Also on" row of
//     issue chips names the other issues that same act is stored on (never the
//     issue being read; nothing when the act sits on one issue), each a door to
//     that issue's drawer for the same file. Every issue drawer ends on one link
//     to the legislation archive filtered to its issue. Each bill page's seam
//     carries "Also touches:" chips linking to /i/<key>, from issue keys that
//     db/bill-docs.json now stores beside each label; bill.html tints them with
//     issue-colors.js. Read only from stored mappings: no new mapping, no score,
//     no count, no sum. consistency.js, bill.html and issue-colors.js are
//     precached and consistency.js and bill.html changed, so the shell moves one
//     version.
//     No location key or other saved key was touched.
//     MIGRATION COST: none.
// v364 - EPA WAIVER RESOLUTIONS SLICE 4: FOUR LINES UNDER H.J.RES. 88 AND 89.
//     Their States vs. Federal Power and Cost of Living pairs printed nothing;
//     each now carries one sentence in _DOS_EFFECT, written from that pair's own
//     mapping rationale (db/vr-epa-waiver-effect-lines.json names each source).
//     Both resolutions are law, so the lines read as done and, like the lines
//     already on them, name no tally. Every shipped line, score, Direction Match,
//     NEVER_FEEDS, the publication floor, money pills, district boards and the
//     "Also on" chips are unchanged; the new lines carry their chips like any
//     other. consistency.js is precached and changed, so the shell moves one
//     version.
//     No location key or other saved key was touched.
//     MIGRATION COST: none.
// v365 - 🇻🇪 VENEZUELA BECOMES A LEAF UNDER FOREIGN POLICY. One new subject key,
//     venezuela_policy, on the Iran, Ukraine and Yemen contract: declared
//     identically in alignment-tool.js and issue-map.js under 🦅 Foreign Policy
//     & National Security, in _RD_NO_POLE and _DOS_LEDGER_NO_SIDE (the drawer
//     says "No side published on this subject" and prints no for/against line),
//     skipped by the word ledger's branding index, and a find subject with the
//     aliases venezuela, venezuelan and caracas. It holds the four acts whose own
//     subject is Venezuela, each a secondary row beside its existing ones:
//     S.J.Res. 90 and S.J.Res. 98 (119th) and Executive Orders 14245 and 14373,
//     each with one effect line from its own stored text
//     (db/vr-venezuela-leaf.json). No existing key, line, score, Direction
//     Match, NEVER_FEEDS, publication floor, money pill or district board moved;
//     the acts' "Also on" chips now name Venezuela beside their other issues.
//     consistency.js, alignment-tool.js, issue-map.js, stance-helpers.js,
//     stance-tree.js, word-action.js, issue-scope.js and exec-action-data.js are
//     precached and changed, so the shell moves one version.
//     No location key or other saved key was touched.
//     MIGRATION COST: none on the device. In the database,
//     20261116000000_vr_venezuela_policy_issue_key adds the key to dd_issue_keys
//     and four secondary vr_measure_issues rows; no existing row moves.
// v366 - BLANK ROWS SLICE 6: FIFTEEN LINES UNDER EIGHT HIGH-VOLUME ACTS. The
//     next measure-and-issue pairs that printed nothing under their rows, by how
//     many members carry them: the 2026 farm bill (H.R. 7567), the Gulf of
//     America Act (H.R. 276), the MEGOBARI Act (H.R. 36), H.Amdt. 85 and 97 to
//     the FY2026 NDAA, the GENIUS Act (S. 1582), the Rescissions Act (H.R. 4)
//     and the Social Security Fairness Act (H.R. 82, 118th). Each line is in
//     _DOS_EFFECT, written from that pair's own mapping rationale
//     (db/vr-blank-rows-slice6.json names each source and the pairs left blank).
//     No shipped line, score, Direction Match, NEVER_FEEDS, publication floor,
//     money pill, district board, "Also on" chip or "Also touches" chip moved.
//     consistency.js is precached and changed, so the shell moves one version.
//     No location key or other saved key was touched.
//     MIGRATION COST: none.
// v367 - BLANK ROWS SLICE 7: NINETEEN LINES UNDER EIGHT ACTS AT ~110 MEMBERS.
//     The next blank pairs after slice 6: the Israel Security Assistance
//     Support Act (H.R. 8369, 118th) × power of the purse, the women's sports
//     bill (H.R. 28), the fracking bill (H.R. 26), the HALT Fentanyl Act (H.R.
//     27), the born-alive bill (H.R. 21), the health-premiums bill (H.R. 6703),
//     the SUPPORT Act reauthorization (H.R. 2483) and the TAKE IT DOWN Act (S.
//     146). Each line is in _DOS_EFFECT, written from that pair's own mapping
//     rationale (db/vr-blank-rows-slice7.json names each source and the ten
//     pairs left blank). No shipped line, score, Direction Match, NEVER_FEEDS,
//     publication floor, money pill, district board or chip moved.
//     consistency.js is precached and changed, so the shell moves one version.
//     No location key or other saved key was touched.
//     MIGRATION COST: none.
// v368 - BLANK ROWS SLICE 8: THREE LINES THE PROJECTION FIX MADE WRITABLE.
//     The three ready pairs slices 6 and 7 skipped only because the migration
//     projection could not read the loop forms that map them: the GENIUS Act
//     (S. 1582) and the fracking bill (H.R. 26) × states vs. federal power, and
//     the first Israel supplemental (H.R. 6126, 118th) × strong defense. Each
//     line is in _DOS_EFFECT, written from that pair's own mapping rationale
//     (db/vr-blank-rows-slice8.json names each source). No shipped line, score,
//     Direction Match, NEVER_FEEDS, publication floor, money pill, district
//     board or chip moved. consistency.js is precached and changed, so the shell
//     moves one version. No location key or other saved key was touched.
//     MIGRATION COST: none.
// v369 - BLANK ROWS SLICE 9: TWELVE LINES FROM A FRESH BLANK-PAIR CENSUS.
//     scripts/vr-blank-pair-census.mjs ranked every federal pair that printed
//     nothing by members with a row. At 109 members, twelve pairs on five House
//     bills take a line: the DETERRENT Act (H.R. 1048), the No Rogue Rulings Act
//     (H.R. 1526), the Anti-CBDC Surveillance State Act (H.R. 1919), the LNG
//     export bill (H.R. 1949) and the Fix Our Forests Act (H.R. 471). Each line
//     is in _DOS_EFFECT, written from that pair's own mapping rationale
//     (db/vr-blank-rows-slice9.json names each source and the nineteen pairs
//     left blank). No shipped line, score,
//     Direction Match, NEVER_FEEDS, publication floor, money pill, district
//     board or chip moved. consistency.js is precached and changed, so the
//     shell moves one version. No location key or other saved key was touched.
//     MIGRATION COST: none.
// v370 - BLANK ROWS SLICE 10: ELEVEN LINES IN THE CENSUS'S 108-MEMBER BAND.
//     The regenerated blank-pair census (scripts/vr-blank-pair-census.mjs) put
//     fourteen pairs on ten acts at 108 members. Eleven take a line: H.Amdt. 253
//     and H.Amdt. 87, the Lebanon and Iran war-powers resolutions (H.Con.Res. 108
//     and 89), the FY2027 budget resolution (H.Con.Res. 113), the veterans
//     gun-check bill (H.R. 1041), the KIDS Act (H.R. 7757), the veterans omnibus
//     (H.R. 9237) and the FY2027 continuing resolution (H.R. 9770). Each line is
//     in _DOS_EFFECT, written from that pair's own mapping rationale
//     (db/vr-blank-rows-slice10.json names each source and the three pairs left
//     blank). No shipped line, score, Direction
//     Match, NEVER_FEEDS, publication floor, money pill, district board or chip
//     moved. consistency.js is precached and changed, so the shell moves one
//     version. No location key or other saved key was touched.
//     MIGRATION COST: none.
// v371 - BLANK ROWS SLICE 11: SIX LINES IN THE CENSUS'S 107-MEMBER BAND.
//     The regenerated blank-pair census (scripts/vr-blank-pair-census.mjs) put
//     eighteen pairs on ten failed or agreed House amendments at 107 members. Six
//     take a line, all on failed amendments: H.Amdt. 232 (Fulbright), 237
//     (U.N. contributions), 247 (military injunctions), 249 (state fuel policy
//     study), 250 (defense scrap-metal preemption) and 251 (foreign exercise
//     costs). Each line is in _DOS_EFFECT, written from that pair's own mapping
//     rationale (db/vr-blank-rows-slice11.json names each source and the twelve
//     pairs left blank). No shipped line, score, Direction Match, NEVER_FEEDS,
//     publication floor, money pill, district board or chip moved.
//     consistency.js is precached and changed, so the shell moves one version.
//     No location key or other saved key was touched.
//     MIGRATION COST: none.
// v372 - BLANK ROWS SLICE 12: FOUR LINES IN THE CENSUS'S 101-MEMBER BAND.
//     The regenerated blank-pair census (scripts/vr-blank-pair-census.mjs) put
//     five pairs on three 117th Congress House bills at 101 members. Four take a
//     line: the For the People Act (H.R. 1) on Supreme Court reform, the
//     Protecting Our Kids Act (H.R. 7910) on gun safety and gun rights, and the
//     Bipartisan Background Checks Act (H.R. 8) on gun safety. Each line is in
//     _DOS_EFFECT, written from that pair's own mapping rationale
//     (db/vr-blank-rows-slice12.json names each source and the pair left blank).
//     No shipped line, score, Direction Match, NEVER_FEEDS, publication floor,
//     money pill, district board or chip moved. consistency.js is precached and
//     changed, so the shell moves one version. No location key or other saved
//     key was touched.
//     MIGRATION COST: none.
// v373 - BLANK ROWS SLICE 13: FOUR CONFIRMATION LINES IN THE 100-MEMBER BAND.
//     The regenerated blank-pair census (scripts/vr-blank-pair-census.mjs) put
//     six pairs at 100 members: four Senate confirmations and two joint
//     resolutions. The four confirmations take a line: the Attorney General
//     (Bondi), the FBI Director (Patel), the HHS Secretary (Kennedy) and the
//     Defense Secretary (Hegseth, PN11-7). Each line is in _DOS_EFFECT, written
//     from that pair's own mapping rationale with the nominee from the stored
//     title (db/vr-blank-rows-slice13.json names each source and the two pairs
//     left blank). No shipped line, score, Direction Match, NEVER_FEEDS,
//     publication floor, money pill, district board or chip moved.
//     consistency.js is precached and changed, so the shell moves one version.
//     No location key or other saved key was touched.
//     MIGRATION COST: none.
// v374 - BLANK ROWS SLICE 15: THREE CONFIRMATION LINES IN THE 84-MEMBER BAND.
//     The regenerated blank-pair census (scripts/vr-blank-pair-census.mjs) put
//     six pairs on four Senate confirmations at 84 members. Three take a line in
//     slice 13's form: the Director of National Intelligence (Gabbard), the
//     Secretary of State (Rubio) and the OMB Director (Vought). Each line is in
//     _DOS_EFFECT, written from that pair's own mapping rationale with the
//     nominee from the stored title (db/vr-blank-rows-slice15.json names each
//     source and the three pairs left blank). Slice 14 wrote no line and did not
//     move the shell. No shipped line, score, Direction Match, NEVER_FEEDS,
//     publication floor, money pill, district board or chip moved.
//     consistency.js is precached and changed, so the shell moves one version.
//     No location key or other saved key was touched.
//     MIGRATION COST: none.
// v375 - FIRST-VISIT COACH. A short, skippable four-step walk — your seats,
//     the record, District Voice, done — in first-visit-coach.js, shown only
//     when no location is saved and pdx_coach_seen is absent. It mounts on '/',
//     /voice and /find, all three precached shells, and the module joins
//     SHELL_ASSETS, so the shell moves one version. It writes one flag and
//     points at /find, /stances and /voice; no location key, residency row,
//     account sheet, District Voice gate, finder or money surface moved.
//     MIGRATION COST: none.
// v376 - FIRST-VISIT POPUP. first-visit-coach.js stops being an inline
//     four-step card and becomes one delayed popup: nine seconds after load, for
//     a reader with no saved location and no pdx_coach_seen flag, three plain
//     points (set your location, search and see said-versus-voted, District
//     Voice) with Set my location, Got it and Not now. Light backdrop, no focus
//     trap, Escape closes it. The module is a precached shell asset and changed,
//     so the shell moves one version. Same one flag; no location key, residency
//     row, account sheet, District Voice gate, finder or money surface moved.
//     MIGRATION COST: none.
// v377 - FIRST-VISIT POPUP, UTAH FIRST. One sentence under the popup's District
//     Voice point: district boards and state legislative mapping are live in
//     Utah first, other states over time. True as shipped — every board is a
//     Utah seat and state legislative lines are drawn only for Utah, while the
//     U.S. House resolves nationally. The three points, the buttons, the delay,
//     the gate and the one pdx_coach_seen flag are unchanged.
//     first-visit-coach.js is precached and changed, so the shell moves one
//     version. No location key, residency logic or other door moved.
//     MIGRATION COST: none.
// v378 - FIRST-VISIT POPUP, RELIABLE. Three fixes to the same popup.
//     (1) /first-visit-coach.js is network-first in the fetch handler
//     (handleFresh), so the first load after a deploy runs the new copy instead
//     of the previous one; offline it still falls back to the precache. (2) The
//     nine-second clock starts when the document is parsed, not at window 'load',
//     and a dialog only delays the popup if it is actually visible — closed
//     dialogs parked off-screen or at opacity 0 no longer read as open — and only
//     for up to 30s. (3) The Utah-first line carries inline styles, and every
//     show/skip decision is logged under [PolitiDex coach]. The three points,
//     buttons, delay and the one pdx_coach_seen flag are unchanged.
//     first-visit-coach.js is precached and changed, so the shell moves one
//     version. No location key, residency logic or other door moved.
//     MIGRATION COST: none.
// v379 - FIND A TOPIC OR MANDATE READS EVERYDAY WORDS. The finder on a district
//     board matched only titles, bill numbers and issue labels, so "data
//     centers", "ai", "water" or "taxes" often printed the miss line and
//     stopped. A second pass asks one shared static alias table in
//     district-board.js (FIND_ALIASES, issue key → everyday words, whole words
//     only) and opens the group for any aliased issue THIS SEAT ALREADY PRINTS;
//     an alias on a key with no measure here points at nothing, so no issue or
//     measure is invented. Under the unchanged miss line sits one door, "Talk
//     about it in the general room": the composer host on a board that has one,
//     and the documented /voice placeholder everywhere else, until a general
//     room exists. Chips, open state, the table and the toggles are unchanged.
//     district-board.js and district-board.css are precached and changed, so
//     the shell moves one version. No location key is migrated, renamed or
//     copied; no route, residency gate or composer moved.
//     MIGRATION COST: none.
// v380 - THE GENERAL ROOM ON EVERY BOARD, AND LIKES. Every board now opens
//     with "General · <the sitting member>" under the seat and above the issue
//     groups: that member's general comments for this seat, newest first,
//     painted by district-composer.js into a frame district-board.js prints.
//     A general comment is keyed to seat + pid — the roster's sitting member at
//     write time, from netlify/lib/seat-holders.mjs (written by
//     scripts/gen-seat-holders.mjs), never a pid the client sends. When the
//     seat changes hands the old rows stay under the old pid and the new holder
//     starts empty; prior holders are small "Previous: <name>" links, each
//     opening that person's read-only thread for this seat. Every comment,
//     general and issue, carries a like count; a verified resident of the seat
//     may like it once (an anonymous seat-scoped hash; a second like is a
//     no-op), and only counts are public. The search miss link now reads
//     "Start a thread about this" and lands in the general section. Same
//     residency gate, same monthly cap; no board, route or gate moved.
//     DATABASE: one migration, 20261117000000_voice_general_room_and_likes —
//     voice_takes gains a nullable holder_pid (issue_key becomes nullable,
//     exactly one of the two set, by CHECK) and one small new table,
//     voice_take_likes. No comment table was added and no row is rewritten.
//     district-board.js, district-board.css and district-composer.js are
//     precached and changed, so the shell moves one version.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none on the device.
// v381 - SEAT LINES NAME THE MEMBER; PERSON FILES OPEN THE GENERAL THREAD. On
//     /me and /voice a boarded seat line now reads "<seat> District <n> ·
//     <sitting member>" (district-voice.js's seatLine(), from the same roster
//     read the board prints) and links that seat's board; a seat with no board
//     stays plain text with no name. The person file keeps its small District
//     Voice link and adds "General thread · <district>" for each boarded seat
//     the person holds now, straight to ?general=<pid> on that board.
//     district-voice.js, voice-room.js, voice.html, me-desk.js,
//     district-board.js, person-file.js and person-file.css are precached and
//     changed, so the shell moves one version. No route, gate, store or
//     BOARD_ROUTES row moved. No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v382 - THE BOARD HEADING NAMES ITS HOLDER, AND THE NAME IS A LINK. When
//     the roster names the seat's sitting member, district-board.js renders
//     the heading as "<seat> · <name>" with only the name linking /p/<pid>,
//     and adds one "Current holder · <name>" chip under it to the same file.
//     A holder the roster cannot name leaves the served heading untouched and
//     prints no chip. district-board.js and district-board.css are precached
//     and changed, so the shell moves one version. No route, gate, store or
//     allow-list moved. No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v383 - PRIOR HOLDERS LINK TO THEIR PERSON FILES. Under a board's general
//     thread, each named "Previous: <name>" now links the name to /p/<pid>,
//     with a second link beside it to that person's old general thread for the
//     seat (the same ?general=<pid> door as before). A prior holder with no
//     name keeps the single thread link it shipped with. district-composer.js
//     and district-board.css are precached and changed, so the shell moves one
//     version. No route, gate, store or BOARD_ROUTES row moved. No location key
//     is migrated, renamed or copied.
//     MIGRATION COST: none.
// v384 - THE ROOMS STAY WITH THE PEOPLE WHO LIVE THERE. Every board prints
//     one sentence under its general room, and every /voice card for a seat
//     with a board prints the same sentence under its Open board door: "This
//     room is for the people who live in this district. Outside noise stays
//     outside." The locked line is unchanged; no gate, route, store, composer
//     or BOARD_ROUTES row moved. district-board.js, district-board.css,
//     district-voice.js, voice-room.js and /voice are precached and changed,
//     so the shell moves one version. No location key is migrated, renamed or
//     copied.
//     MIGRATION COST: none.
// v385 - EFFECT LINES ON FIVE ISSUES. Water Conservation rows for two Utah
//     acts now print the one-line effect under the row, written from each
//     pair's own stored title: S.B. 118 (2023GS) and H.B. 11 (2024GS). Every
//     federal pair on Data Centers, Water Conservation, Housing Affordability,
//     Protect Public Lands and Energy already printed one; the other 29 Utah
//     pairs have titles that name no effect and stay silent. consistency.js is
//     precached and changed, so the shell moves one version. No score, weight,
//     mapping, pole or shipped line moved. No location key is migrated,
//     renamed or copied.
//     MIGRATION COST: none.
// v386 - EFFECT LINES FROM THE BILL ITSELF. The Utah rows on Water
//     Conservation, Housing Affordability and Energy now print a one-line effect
//     written from each bill's own Highlighted Provisions on the Legislature's
//     record, not its title: 25 pairs that printed nothing. v385's two lines
//     (S.B. 118 of 2023GS, H.B. 11 of 2024GS) stay byte-identical. Four pairs
//     whose provisions state no clear change stay silent. No measure
//     on file changes data-center law, so no Data Centers mapping was added.
//     consistency.js is precached and changed, so the shell moves one version.
//     No score, weight, mapping, pole or federal line moved. No location key is
//     migrated, renamed or copied.
//     MIGRATION COST: none.
// v387 - EFFECT LINES CHECKED AGAINST THE BILL. Every effect line on Water
//     Conservation, Housing Affordability, Protect Public Lands and Expand
//     Domestic Energy Production was read against its bill's own text, and the
//     nine that were broader, narrower or different were rewritten in place:
//     H.Amdt. 97, H.J.Res. 89 (the Omnibus Low NOx waiver, not Advanced Clean
//     Trucks), H.R. 1, H.R. 26, H.R. 1047, H.R. 1949, H.R. 5376, S.B. 118 of
//     2023GS and H.B. 11 of 2024GS. The other 39 are byte-identical.
//     consistency.js is precached and changed, so the shell moves one version.
//     No score, weight, mapping, pole or other issue's line moved.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v388 - EFFECT LINES BEYOND THE FIVE ISSUES. Every mapped pair that still
//     printed nothing under its vote row was read against its bill: 344 Utah
//     pairs, from each bill's Highlighted Provisions on the Legislature's
//     record, and 53 federal, from the enrolled or House-passed text. 291 now
//     carry a one-line effect (284 Utah, 7 federal); the rest stay silent with
//     the reason in db/vr-effect-coverage-lines.json. Every shipped line is
//     byte-identical. consistency.js is precached and changed, so the shell
//     moves one version. No score, weight, mapping or pole moved.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v389 - EFFECT LINES FROM THE BILL BODY. The 31 pairs v388 left silent only
//     because the stored text was too thin were read one layer deeper: the
//     Utah bill's own body, and H.R. 3633's House-passed text. 26 now carry a
//     line resting on what the bill inserts, strikes or newly enacts; five stay
//     silent with the reason, and the 75 silent for a stronger reason were not
//     reopened (db/vr-effect-body-lines.json). Every shipped line is
//     byte-identical. consistency.js is precached and changed, so the shell
//     moves one version. No score, weight, mapping or pole moved.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v390 - EFFECT LINES FROM A DISTINCT SECTION. The 52 pairs left silent
//     because a sibling line was judged to cover the act's only change, or the
//     act no bearing on the issue, were searched section by section for a
//     separate change on that issue. Six now carry a line (H.R. 21, H.R. 3633,
//     H.R. 6703, H.B. 119, H.B. 332, S.B. 181 of 2025); 46 stay silent, and the
//     28 confirmed silent after a body read or closed for a status conflict,
//     forecast or no vote row were not reopened (db/vr-effect-distinct-lines.json).
//     Every shipped line is byte-identical. consistency.js is precached and
//     changed, so the shell moves one version. No score, weight, mapping or
//     pole moved. No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v391 - CURRENT BILLS, FULL LENS. H.R. 8352 (119th), the Criminal History
//     Access Act of 2026 (passed both chambers, awaiting presentment), the six
//     public laws signed in October 2026 (H.R. 5345, S. 766, S. 195, S. 240,
//     S. 283, S. 2403) and Utah 2026GS H.B. 76 and H.B. 507 are now in the
//     archive, each mapped on every issue its enrolled text touches, with 12
//     effect lines where the text makes a concrete change (db/vr-current-bills.json).
//     Every shipped line is byte-identical. consistency.js is precached and
//     changed, so the shell moves one version. No score, weight, pole or
//     existing mapping moved; no roll call or position was added.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: one migration, 20261118000000_vr_current_bills_full_lens,
//     adding 9 vr_measures rows and 17 vr_measure_issues rows.
// v392 - WHO WROTE EACH BILL, AND WHAT HAPPENED TO IT. Every bill page now
//     opens on its status, read off the official record, then its origin
//     (chamber, sitting, date introduced), its sponsors and co-sponsors — each a
//     link to that person's file, and only people already in the roster with a
//     recorded vote — and a short dated history of the key actions in the
//     record's own words (Congress.gov API; le.utah.gov bill files;
//     db/bill-record.json). A failed bill is labelled failed and never in
//     words that read as law. Person files gain the same table turned around:
//     the bills they sponsored or co-sponsored, split by status, each linking
//     to the bill page (person-bills.js, person-bills.json). bill.html and
//     person.html are shell assets and changed, and person-bills.js is new on
//     SHELL_ASSETS, so the shell moves one version.
//     The three failed Utah 2026GS data-center bills (H.B. 585, S.B. 282,
//     S.B. 318) now have pages. No score, weight, mapping, effect line, pole or
//     vote moved. No location key is migrated, renamed or copied.
//     MIGRATION COST: one migration,
//     20261119000000_vr_utah_2026gs_failed_datacenter_bills, adding 3
//     vr_measures rows and nothing else.
// v393 - A "BILLS SPONSORED" JUMP ON THE PERSON-FILE LETTERHEAD. One control
//     in the letterhead row, after the money pills and before the party, that
//     scrolls to the existing "Bills sponsored and co-sponsored" section. On a
//     person with no sponsored bill on file it stays, disabled, and says "none
//     on file"; no list is made for it. Not a money pill: no 💰, no money
//     colours. The list, its groups and its rows are unchanged, and no data
//     file moved. person-bills.js is precached and changed, so the shell moves
//     one version. No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v394 - A QUILL ON THE "BILLS SPONSORED" JUMP, AND AN OUTCOME TALLY IN THE
//     SECTION. The letterhead jump leads with a quill drawn in its own neutral
//     ink, in the enabled and the "none on file" state alike — no 💰, no gold.
//     The sponsored-bills section gains one line under its heading counting
//     the rows already in the list: "6 failed · 0 passed" (passed is Enacted
//     plus Passed; pending is added only when there is one). No bill is added,
//     dropped or regrouped, and a person with no list has no tally.
//     person-bills.js is precached and changed, so the shell moves one
//     version. No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v395 - THE SPONSORED LIST, EASY TO SCAN. Each row in "Bills sponsored and
//     co-sponsored" now leads with one line: the number, a small sitting label
//     ("2026 General Session"; "119th Congress · 2025–26", the years read off
//     the congress number) and a small role label, with the short title and
//     the status below. The heading and the outcome tally sit in one sticky
//     header held under the profile's sticky nav, so a reader deep in a long
//     list still sees it. Same rows, same groups, same tally; the letterhead
//     jump is where it was. person-bills.js is precached and changed, so the
//     shell moves one version. No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v396 - EPSTEIN FILES TRANSPARENCY ACT II. H.R. 9694 (119th) and its Senate
//     companion S. 5005, both introduced 2026-07-15, are filed beside H.R. 4405
//     on Transparency & Anti-Corruption as secondary rows, each with one effect
//     line, with the sponsors and co-sponsors the Congress.gov record names (9
//     sponsorship rows; nobody else). A sponsorship row now carries its
//     measure's congress, so a bill on file only through its sponsors gets its
//     effect line and its Congress.gov door on a member's file. consistency.js
//     and bill-pages.js are precached and changed, so the shell moves one
//     version. H.R. 4405 and every shipped line are unchanged; no issue key,
//     pole, score input or roll call was added. No location key is migrated,
//     renamed or copied. The rows arrive by the usual seed + migration pair
//     (20261121000000_vr_epstein_files_transparency_act_ii: 2 vr_measures,
//     2 vr_measure_issues and 9 vr_positions rows).
//     MIGRATION COST: none.
// v397 - THE ROAD TO HOUSING ACT'S SPONSORS, AND ITS TITLE X. H.R. 6644
//     (119th), Public Law 119-101, keeps its Housing Affordability row exactly
//     as filed (weight 80, primary) and its five effect lines. Its sponsor and
//     the 30 co-sponsors who are roster files now have sponsorship rows, as
//     Congress.gov lists them (Rep. David Scott is not a roster file and gets
//     none). Title X, Sec. 1001 — the bar on large institutional investors
//     buying single-family homes — is filed on Corporate Accountability as a
//     secondary row with one effect line. consistency.js is precached and
//     changed, so the shell moves one version. No weight, primary flag, pole
//     or issue key moved. No location key is migrated, renamed or copied. The
//     rows arrive by one migration
//     (20261122000000_vr_road_to_housing_sponsors_and_corp_account: 1
//     vr_measure_issues and 31 vr_positions rows), as this Act's other
//     secondary rows did; the seed is unchanged.
//     MIGRATION COST: none.
// v398 - THE SAVE ACT, FULLY HOOKED UP. H.R. 22 (119th), passed by the House
//     220-208 on 2025-04-10 and received in the Senate, keeps its four rows
//     exactly as filed (election_integrity 100 primary, election_security 100,
//     voter_id 70, voting_access 60) and their four effect lines. Its sponsor
//     and the 109 co-sponsors who are roster files now have sponsorship rows,
//     as Congress.gov lists them (Rep. Mark E. Green is not a roster file and
//     gets none). Its text — word for word H.R. 8281's — is filed on Whose
//     Rule Governs: State or Federal as a secondary row (45, yea_opposes) with
//     one effect line, as H.R. 8281 already is. consistency.js is precached
//     and changed, so the shell moves one version. No weight, primary flag,
//     pole or issue key moved. No location key is migrated, renamed or copied.
//     The rows arrive by the usual seed + migration pair
//     (20261123000000_vr_save_act_hr22_sponsors_and_state_rule: 1
//     vr_measure_issues and 110 vr_positions rows).
//     MIGRATION COST: none.
// v399 - THE ONE BIG BEAUTIFUL BILL ACT, FULLY HOOKED UP. H.R. 1 (119th),
//     Public Law 119-21, keeps its fourteen rows exactly as filed (lower_taxes
//     100 primary and thirteen secondaries) and every line they print. Its
//     enacted text, read title by title, touches eleven more topics, each now
//     a secondary row with one effect line and a provision row naming its
//     section: Invest in Public Services, Farmers & Rural Communities, Protect
//     Public Lands, Affordable Child Care, Lower Prescription Drug Prices,
//     Pro-Life Protections, Affordable Housing & Renters, Corporate
//     Accountability, Help Small Businesses, Faster Permits & Reviews and Water
//     Storage & Infrastructure. Its sponsor, Rep. Arrington, has a sponsorship
//     row; the record lists no co-sponsors. consistency.js is precached and
//     changed, so the shell moves one version. No weight, primary flag, pole or
//     issue key moved. No location key is migrated, renamed or copied. The rows
//     arrive by one migration (20261124000000_vr_obbba_hr1_full_lens: 11
//     vr_measure_issues, 11 vr_measure_provisions and 1 vr_positions row), as
//     this Act's other secondary rows did; the seed is unchanged.
//     MIGRATION COST: none.
// v400 - UTAH 2026 BALLOT QUESTIONS: AMENDMENT A AND AMENDMENT B. Two new
//     record pages, /ballot/ut-amendment-a (H.J.R. 10, how proposed amendments
//     are published) and /ballot/ut-amendment-b (S.J.R. 2, a 60% vote for
//     citizen initiatives that raise taxes), each with the official question,
//     a Yes and a No line, the text change, the sponsors and floor votes, what
//     each side has published, background and official sources. No comments,
//     no composer, no residency gate; one line points at /voice. Both
//     documents and their shared sheet, ballot-measure.css, are new
//     precached shell entries, so the shell moves one version; offline each
//     address is answered with its own document. No issue key, mapping or
//     score moved. No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v401 - BILL-PANEL TOPIC CHIPS IN THE ISSUE'S OWN COLOUR, AND SHORT LINES BY
//     DEFAULT. Every topic chip on the bill panel — "Every topic this act
//     touches", the bottom "Explore these issues" and the fallback chip row —
//     now carries the person-file drawer's pdxc-ic class and the
//     PDXIssueColors.styleFor() properties for its key; no new colour map.
//     Under each topic the visible text is the bill page's own short effect
//     line (read from a new `effects` table in bill-official.json, generated
//     from the same `l` db/bill-docs.json prints), and the longer stored
//     rationale sits behind a closed "More" control. Labels, order, links,
//     direction chips, statuses, roll calls and provisions are unchanged.
//     bill-detail.js (which carries the panel's own sheet) is a runtime entry,
//     not a SHELL_ASSETS one, so it is refreshed behind the paint; the shell
//     moves one version anyway so a warm device re-fetches the /b/ shell,
//     bill.html, in the same pass as the panel it opens. bill-official.json is
//     runtime-cached too. No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v402 - "More" ON THE /b/ PAGE ITSELF. bill.html now loads
//     reader-rationale.js: receipt-cards.js's rationale scrubber (tidyRemainder
//     through readerRationale), copied byte for byte by
//     scripts/gen-reader-rationale.mjs, 12 KB instead of 239 KB of share cards.
//     With it the panel on a pure /b/ page puts a topic's longer stored
//     rationale behind the same closed "More" it already used on the front
//     page; short lines from bill-official.json's effects stay the default.
//     Chips, colours, labels, order, links, statuses, roll calls and provisions
//     are unchanged. bill.html is precached and changed, so the shell moves one
//     version; reader-rationale.js, like bill-detail.js, is a runtime entry.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v403 - THE UTAH AMENDMENT PAGES, EASIER TO SCAN. On /ballot/ut-amendment-a
//     and /ballot/ut-amendment-b, "What each side says" is now two sides
//     labelled For and Against, each block of argument under the source it
//     comes from, every default line 140 characters or fewer and anything
//     longer behind a closed "More". The hallway line is the homepage's District
//     Voice card (.pdxhv-card: forest ground, gold edge, gold door), its rules
//     copied byte for byte into ballot-measure.css. The question, the Yes/No
//     lines, the sponsors and the votes are unchanged and open. Neither page
//     prints a topic chip. Both documents and ballot-measure.css are precached
//     and changed, so the shell moves one version. No location key is
//     migrated, renamed or copied.
//     MIGRATION COST: none.
// v404 - THE PROTECTING PRIVACY IN PURCHASES ACT, FULLY HOOKED UP. H.R. 1181
//     (119th), passed by the House 221-201 (roll 240) and not law, keeps its
//     three rows exactly as filed (gun_rights 100 primary, privacy_rights and
//     states_federal_power 40 yea_opposes) and the three short lines they
//     print. Its Sec. 2(a)-(b) bar on payment card networks requiring a
//     firearms merchant category code, enforced by the Attorney General, is
//     now a secondary Corporate Accountability row (30, yea_supports) with one
//     short line on the bill page and in every voter's issue drawer.
//     gun_safety stays declined, as the firearms pass recorded. The
//     Legislation library's curated index gains the bill's card, so the eye
//     answers gun, firearms, MCC, merchant category code and payment network
//     with it. consistency.js is precached and changed, so the shell moves one
//     version; bills-index.js, bill-search-index.js and bill-official.json are
//     runtime entries. No weight, primary flag, pole or issue key moved.
//     No location key is migrated, renamed or copied. The row arrives by one
//     migration (20261125000000_vr_hr1181_payment_network_lens: 1
//     vr_measure_issues row); the seed is unchanged.
//     MIGRATION COST: none.
// v405 - THE LAKEN RILEY ACT, BOTH VEHICLES. S. 5 (119th), Public Law 119-1,
//     and its House companion H.R. 29 (passed 264-159, left on the Senate
//     calendar) keep the four rows they share exactly as filed: Mass
//     Deportations 100 primary, Strong Border 70, Tough on Crime 55 and States
//     Suing Washington 40, all a yea advancing. H.R. 29 gains a short line on
//     its two topics that printed only a pointer (Mass Deportations, States
//     Suing Washington), each from its own stored rationale; S. 5's four lines
//     are unchanged. H.R. 29 now has its own /b/ page, a sitemap entry and a
//     door from every voter's drawer, and the Legislation library carries a
//     card for each vehicle — H.R. 29's corrected from "enacted" to "passed
//     the House". No balance key: the Act has only the enforcement half.
//     consistency.js and bill-pages.js are precached and changed, so the shell
//     moves one version; bills-index.js, bill-search-index.js and
//     bill-official.json are runtime entries. No weight, primary flag, pole or
//     issue key moved.
//     No location key is migrated, renamed or copied. One guarded migration
//     (20261126000000_vr_laken_riley_hr29_identity_and_lens) re-asserts H.R.
//     29's identity and four rows so the bill-page projection can address it;
//     on the live branch it writes nothing.
//     MIGRATION COST: none.
// v406 - THE STOP INSIDER TRADING ACT IN THE LEGISLATION LIBRARY. H.R. 7008
//     (119th), passed by the House 232-198 (roll 280) and stopped in the
//     Senate at cloture 53-47, keeps its two rows exactly as filed (Ban
//     Congressional Stock Trading 100 primary, Transparency & Anti-Corruption
//     60) and the short line each already prints on its bill page and in
//     every voter's drawer. The curated Legislation index gains its card, so
//     the eye answers members of Congress, ethics, stocks, stock ban and
//     financial disclosure with it. Congressional Oversight was read and not
//     filed: it is the executive answering Congress, not Members' own ethics.
//     bills-index.js changed, and the doors that read it ship with the shell,
//     so the shell moves one version. No weight, primary flag, pole, line or
//     issue key moved.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v407 - THE IRAN WITHDRAWAL RESOLUTION, ONE TEXT VOTED ELEVEN TIMES. The
//     seven Senate repeat votes (S.J.Res. 118, 116, 123, 114, 172, 180, 181)
//     now carry the four topics their counted siblings carry — Diplomacy &
//     Restraint, Congress and War Powers, Peace Through Strength (a yea cuts
//     against it) and Iran, at the same weights — with no primary, and a short
//     line on each. db/vr-text-families.json names the eleven as one text, and
//     the record client counts a senator's position once per text: a repeat
//     vote is held out of every scored list unless it is that senator's only
//     record of that position, which today it never is, so no score moved. The
//     bill page and the issue drawer gain History (every vote on the same text,
//     its outcome and a link, and in the drawer the senator's own vote) and
//     Related (measures sharing two or more of its topics). H.Con.Res. 89 keeps
//     its rows and gains its Peace Through Strength line. consistency.js and
//     voting-record.js are precached and changed, so the shell moves one
//     version; bill-detail.js, bill-official.json and bills-index.js are
//     runtime entries. No weight, primary flag, pole or issue key moved on any
//     row already filed.
//     No location key is migrated, renamed or copied. One migration
//     (20261127000000_vr_iran_withdrawal_same_text_family: 28 vr_measure_issues
//     rows); the seed carries the same rows.
//     MIGRATION COST: none.
// v408 - THE SAME-TEXT HOLD, IN THE WORDS THE RECORD CLIENT IS PINNED TO.
//     voting-record.js holds a repeat vote out before filing the rows, then
//     files them as `items.slice()` and announces a gain on `items.length`, as
//     the cold-boot and crawl-block suites require; behaviour is unchanged.
//     consistency.js publishes the drawer's History section as sameTextHtml
//     beside gapViewHtml, outside the ledger's pinned export list. Both files
//     are precached and changed, so the shell moves one version. No row,
//     line, weight, primary flag, pole or issue key moved.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v409 - THE IRAN WITHDRAWAL PAGES, EASIER TO READ. The eleven bill pages for
//     the Iran withdrawal text open on a two-sentence plain-language summary
//     (vr_measures.summary, filled by 20261128000000 from F7's stored
//     description and the saving clause its rationale records) instead of "No
//     plain-language summary on file yet". History and Related, on the page and
//     in the issue drawer, are now closed folds with a labelled control and a
//     count; opened, every entry is still there, set apart by spacing and a
//     light divider. consistency.js is precached and changed, so the shell
//     moves one version; bill-detail.js and bills-index.js are runtime
//     entries. No row, line, weight, primary flag, pole or issue key moved.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v410 - THE BALLOT NAMES ITS MEASURES. The ballot workspace now lists, under
//     its seats, the statewide questions the reader's saved location puts on
//     the ballot (ballot-measures.js): each with its official wording, its
//     ballot page, the topics its record is mapped to, the archive's
//     plain-language summary (or the honest "No plain-language summary on file
//     yet"), and, where its text was voted on more than once, a link to the
//     bill page's History fold (/b/<sitting>/<number>#history). Location alone
//     decides the list; residency and membership are not read. ballot.html,
//     ballot-workspace.js and ballot-workspace.css are precached and changed,
//     and ballot-measures.js joins the precache, so the shell moves one
//     version; bill-detail.js (which now honours #history) is a runtime entry.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v411 - EVERY SEAT NAMES EVERYONE ON FILE, AND WHEN IT IS DECIDED. Each seat
//     on the ballot workspace lists the sitting member(s) and every other
//     person the race file holds for it, each linked to /p/, with "No other
//     person on file for this seat" when only the sitting member is held. An
//     election line prints a date and "election in N days" only when one is
//     stored (the race row's electionDate, read through the new
//     window._pdxRaceElection in ballot-breakdown.js, or a person record's
//     nextElection); otherwise "No election date on file", with the row's own
//     ballot-status label where it has one. A new "Every seat at a glance"
//     list carries the same for all seats. ballot-workspace.js and
//     ballot-workspace.css are precached and changed, so the shell moves one
//     version; ballot-breakdown.js is a runtime entry. Location alone decides
//     the seats; residency and membership are not read.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v412 - EVERY CANDIDATE ON FILE FOR THE RACE, MARKED BY ROLE. A seat's "On
//     file for this race" list on the ballot workspace now reads the race, not
//     just the sitting-member resolver: the incumbents, then every person the
//     archive files as a current-cycle candidate for that exact district (the
//     seat's roster key, read through PDXStatus, and the curated race row via
//     the new window._pdxRaceFile in ballot-breakdown.js when the row is for
//     the same district and not an earlier cycle), whatever their party, which
//     is never read or printed. Former holders and former candidates are no
//     longer listed as on file for the race; they stay in the compare field.
//     Each name is marked incumbent or candidate and links to /p/; the count
//     is the list. ballot-workspace.js is precached and changed, so the shell
//     moves one version; ballot-breakdown.js is a runtime entry.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v413 - /BALLOT READS THE LIVE CANDIDATE PROFILES. ballot-live-roster.js
//     reads the live Firestore politicians list the homepage reads (same REST
//     list call, no SDK, key from /firebase-config.js) once the reader is
//     located, and merges it into the roster by the homepage's rule, so each
//     race lists the non-incumbent candidates those profiles hold. Its mask
//     adds candidacyStatus, so a candidate whose race concluded (lost a
//     primary, eliminated at convention) stays off; a live document filed
//     under another key for a roster person merges into that person. If the
//     list cannot load, the desk says the lists are the page's own.
//     AND THE ROSTER KEYERS MOVED. seat-field.js keyed records to a seat with
//     three functions that lived in compare-hub.js, which /ballot does not
//     load, so on /ballot every seat field was its holder alone — bundled
//     challengers included. They now live in roster-keys.js (precached, loaded
//     by index.html before compare-hub.js and by ballot.html before
//     seat-field.js) and compare-hub.js delegates to them. One rule changed: a
//     bare "Senate … District N" title is a state senate seat, not the U.S.
//     Senate, on both documents.
//     ballot.html, index.html, compare-hub.js and ballot-workspace.js are
//     precached and changed, and ballot-live-roster.js and roster-keys.js join
//     the precache, so the shell moves one version.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v414 - DAVIS COUNTY THIRD-PARTY NOMINEES. cmp-data.js gains roster rows for
//     five Forward / Constitution nominees on Davis-area legislative seats
//     (SD-6 Josh Smith, SD-7 Jeffrey Ostler, HD-6 James Rich, HD-8 Libby
//     Shelton, HD-13 Tony De Mille), keyed by office, state and district so the
//     shared seat field places each on its seat on /ballot and the homepage.
//     AND ONE GATE. ballot-workspace.js treated a district seat with a known
//     number but no seated-member entry (HD-8, HD-13) as "not mapped" and
//     painted no field; such a seat now lists the people on its roster key,
//     and the fact line names the incumbent the list names ("on file as").
//     cmp-data.js and ballot-workspace.js are precached and changed, so the
//     shell moves one version. No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v415 - UTAH STATEWIDE THIRD-PARTY AND UNAFFILIATED NOMINEES. cmp-data.js
//     gains twenty-five identity-only roster rows: eleven U.S. House nominees
//     across UT-1 to UT-4 and fourteen Forward, Constitution and unaffiliated
//     legislative nominees, each keyed by office, state and district so the
//     shared seat field places them on their own seat on /ballot and the
//     homepage. Emily Buss (Forward, SD-11) already holds that seat's row and
//     is its incumbent. cmp-data.js is precached and changed, so the shell
//     moves one version. No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v416 - UTAH HOUSE THIRD-PARTY NOMINEES, WAVE 3. cmp-data.js gains six
//     identity-only roster rows: the last non-major-party "Election Candidate"
//     filings on the Lt. Governor's 2026 list the roster did not hold (HD-29,
//     38, 61, 66, 68, 72), keyed by office, state and district for the shared
//     seat field. cmp-data.js is precached and changed, so the shell moves one
//     version. No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v417 - THIRD-PARTY LIGHT PROFILES. Eight 2026 third-party nominees gain a
//     one-sentence bio (cmp-data-detail.js) and three to five sourced campaign
//     claims on existing issue keys (politician-stances-ext.js, regenerated
//     from politician-stances.js), and sitemap.xml names their eight files.
//     Neither data file is in the shell precache: both are runtime entries,
//     refreshed by handleStatic's stale-while-revalidate write, so a warm
//     device paints the new profiles on its next visit. The shell moves one
//     version because person.html, index.html and spotlight.html read these
//     records through shells their guards pin to a version past HEAD's.
//     No score, no Direction Match figure, no new key.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v418 - FEDERAL THIRD-PARTY AND INDEPENDENT NOMINEES, BATCH 1. cmp-data.js
//     gains twelve identity-only roster rows: nine U.S. House nominees (ID-1,
//     ID-2, CO-3, AZ-1, WY-AL, MO-1, MO-2, AK-AL) and three U.S. Senate
//     independents (Nebraska, South Dakota, Idaho), keyed by office, state and
//     district so the shared seat field places each on their own seat on
//     /ballot and the homepage. voter-hub-location.js (runtime-cached, not
//     precached) stops counting a "U.S. Senate Candidate" as a sitting senator,
//     which would have made three Senate records and blanked both real seats.
//     cmp-data.js is precached and changed, so the shell moves one version.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v419 - FEDERAL THIRD-PARTY LIGHT PROFILES, BATCH 1. The twelve federal
//     independent and third-party nominees gain a one-sentence bio
//     (cmp-data-detail.js) and, for nine of them, three to five sourced
//     campaign claims on existing issue keys (politician-stances-ext.js,
//     regenerated from politician-stances.js); sitemap.xml names their files.
//     Both data files are runtime entries; the shell moves one version so the
//     person shells pick them up. No score, no Direction Match figure, no new key.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v420 - FEDERAL THIRD-PARTY LIGHT PROFILES, FINISH. stance-tree.js
//     (precached) prints an entry's own "Campaign claim, not a vote — …" line,
//     with a sibling source link, in a topic leaf's Record slot when every
//     entry on that issue is marked claim:'campaign' and nothing formal is on
//     file; a landed vote or action brings the Record chip back unchanged.
//     politician-stances-ext.js marks the nine federal nominees' 41 claims and
//     adds Todd Achilles's firearms claim. stance-tree.js is precached and
//     changed, so the shell moves one version. No score, no new key.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v421 - FEDERAL THIRD-PARTY AND INDEPENDENT NOMINEES, BATCH 2. cmp-data.js
//     gains twelve identity-only U.S. Senate nominee rows (MT, MS, MN, AR, ID,
//     MI, NC, TX), keyed by office and state so the shared seat field lists
//     each on their own state's Senate race. cmp-data.js is precached and
//     changed, so the shell moves one version. MIGRATION COST: none.
// v422 - FEDERAL THIRD-PARTY LIGHT PROFILES, BATCH 2. The twelve Senate
//     nominees from v421 gain a one-sentence bio (cmp-data-detail.js) and three
//     to five sourced campaign claims each, marked claim:'campaign' on existing
//     issue keys (politician-stances-ext.js, regenerated), so the topic tree
//     prints the claim line where the empty Record chip stood; sitemap.xml
//     names their files. The shell moves one version so the person shells
//     pick them up. No score, no Direction Match figure, no new key.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v423 - /find: A DEVICE FIX SETS THE DISTRICTS OR OFFERS ONE BUTTON. find.html
//     (precached) used to leave the info line on "No State House district
//     selected yet" whenever the phone's accuracy circle crossed a line or was
//     too wide, with nothing to press but the pin. A tight fix still commits all
//     three seats at once; any other accepted fix keeps the pin and shows
//     "📍 Use this location" directly under the map, which is a map tap at the
//     pin (tapAt → resolveAllAt → selectDistrict, the one writer). The info line
//     reads "Location found — use this location" from the moment the fix is
//     accepted until it is used or replaced. Address search and map taps are
//     unchanged and retire a waiting point. find.html is precached and changed,
//     so the shell moves one version.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v424 - FEDERAL THIRD-PARTY AND INDEPENDENT NOMINEES, BATCH 3. cmp-data.js
//     gains eight identity-only rows: three U.S. Senate nominees (CO, OH, WV)
//     and five U.S. House nominees (AK-AL, AZ-6, CO-5, TN-4, ND-AL), keyed by
//     office, state and district so the shared seat field lists each on their
//     own race. Alponte, Bowen, West and Johnson were already on file and are
//     not repeated. cmp-data.js is precached and changed, so the shell moves
//     one version.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v425 - UTAH BOARDS: THREE PINNED ISSUES, AND THE TOPIC LIST COLLAPSED.
//     district-board.js (precached) prints a row of three hard-coded Utah pins
//     above the category list on every ut- board — Data Centers (the three
//     data-center keys together), Protect Public Lands (lands_preserve) and
//     Great Salt Lake Water (water) — each a button onto the existing issue
//     groups for its keys, in their own chip colours; a pin with no measure on
//     the seat opens an empty group that says so. Every group still starts
//     collapsed, but a group the visitor holds a side on now opens (and its
//     parent with it), as on the other boards. district-board.css carries the
//     row's layout. Both files are precached and changed, so the shell moves
//     one version. No composer, poll, residency or count change.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v426 - FEDERAL THIRD-PARTY LIGHT PROFILES, BATCH 3. The eight nominees from
//     v424 gain a one-sentence bio (cmp-data-detail.js) and three to five
//     sourced campaign claims each, marked claim:'campaign' on existing issue
//     keys (politician-stances-ext.js, regenerated), so the topic tree prints
//     the claim line where the empty Record chip stood; sitemap.xml names their
//     files. The shell moves one version so the person shells pick them up.
//     No score, no Direction Match figure, no new key.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v427 - FEDERAL THIRD-PARTY AND INDEPENDENT NOMINEES, BATCH 4. cmp-data.js
//     gains fifty-three identity-only rows: twenty-six U.S. Senate nominees in
//     thirteen states whose race lists showed only the two major parties (OK,
//     OR, RI, SC, TN, FL, KY, MA, NH, NJ, IL, IA, KS) and twenty-seven U.S.
//     House nominees (VA, FL, KY, NJ, IL, IA, KS), each keyed by office, state
//     and district so the shared seat field lists them on their own race.
//     cmp-data.js is precached and changed, so the shell moves one version.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v428 - MEMBERSHIP NEXT TO DISTRICT VOICE. The homepage District Voice card
//     (index.html) and the /voice hallway intro (voice.html) each gain one gold
//     line, "Membership lifts the monthly cap for verified residents.", linking
//     to /me#membership; me.html gains that #membership anchor. On the boards,
//     district-composer.js prints a plain "Become a member" link under the
//     locked line for a signed-in reader GET /api/membership calls not a member
//     (styled in district-board.css) — never for a signed-out reader or a
//     member, and that read decides the link only: the residency check never
//     asks it. me-membership.js makes "Become a member — $20 a year" the
//     block's primary control (me-desk.css) with "See your district rooms"
//     (/voice) under it. Every one of these files is precached and changed, so
//     the shell moves one version. The residency gate and the cap are unchanged.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v429 - FEDERAL THIRD-PARTY LIGHT PROFILES, BATCH 4. Forty-three of the
//     fifty-three nominees from v427 gain a one-sentence bio (cmp-data-detail.js)
//     and three to five sourced campaign claims each, marked claim:'campaign' on
//     existing issue keys (politician-stances-ext.js, regenerated), so the topic
//     tree prints the claim line where the empty Record chip stood; sitemap.xml
//     names their files. The other ten have no usable primary source, or fewer
//     than three positions an existing key holds, and stay empty. The shell
//     moves one version so the person shells pick them up. No score, no Direction
//     Match figure, no new key.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v430 - THIRD-PARTY LIGHT PROFILES BELOW THE FLOOR. Thirty-one of the
//     thirty-eight third-party and independent nominees the sitemap left out
//     (Davis, Utah statewide, Utah House w3 and the batch-4 remainder) gain a
//     one-sentence bio (cmp-data-detail.js) and three to five campaign claims
//     each from their own site or a questionnaire they answered, marked
//     claim:'campaign' on existing issue keys (politician-stances-ext.js,
//     regenerated); sitemap.xml names their files. The other seven have no
//     usable primary source and stay empty. The shell moves one version so the
//     person shells pick them up. No score, no Direction Match figure, no new key.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v431 - THE AIPAC CHIP. The person-file letterhead gains one chip after the two
//     money pills: AIPAC-backed / Mixed / No AIPAC file on hand, read from the
//     money lane's filings (AIPAC-affiliated PAC names only) and an AIPAC
//     scorecard table that ships empty. pdx-aipac.js is new and precached;
//     profiles-full.js, person.html and index.html are shell assets and changed.
//     No dollar figure, no percentage, no score, no new key.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v432 - THE AIPAC SCORECARD IS KEYED TO THE ARCHIVE'S OWN ROLL-CALL IDENTITY.
//     pdx-aipac.js's scorecard table now names a roll call by chamber, congress,
//     session, roll number and bill, and records AIPAC's stance as support or
//     oppose, instead of keying on the archive's database serial. The table is
//     still empty: AIPAC publishes no vote scorecard for the 119th Congress, so
//     there is nothing of its own to transcribe. pdx-aipac.js is precached and
//     changed. The chip's text and accessible name are unchanged.
//     No dollar figure, no percentage, no score, no new key.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v433 - THE AIPAC CHIP NAMES ITS VOTE SOURCE. pdx-aipac.js reads its vote
//     table as Track AIPAC's reading, not AIPAC's: the chip says "Track AIPAC
//     reading" in its text and accessible name and never "AIPAC scorecard", and
//     gains a fourth state, Not AIPAC-aligned. The table is still empty: Track
//     AIPAC publishes no per-roll-call positions to transcribe. pdx-aipac.js is
//     precached and changed.
//     No dollar figure, no percentage, no score, no new key.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v434 - THE AIPAC CHIP READS IMEU'S SENATE SCORECARD. pdx-aipac.js's vote
//     table gains four rows from the IMEU Policy Project's 119th-Congress Senate
//     scorecard: the 2025 arms-sale disapproval discharge votes it credits a yea
//     on (S.J.Res. 33, 26, 41, 34; rolls 165, 166, 454, 455), all formal acts
//     already in the archive. The chip names "IMEU reading" and never "AIPAC
//     scorecard"; the Track AIPAC reading stays in place with no rows. Cutoffs
//     move to 45% / 12%. pdx-aipac.js is precached and changed.
//     No dollar figure, no percentage, no score, no new key.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v435 - THE AIPAC CHIP GAINS A MONEY SIDE FOR THE WHOLE ROSTER. pdx-aipac.js
//     carries a generated table (scripts/gen-aipac-pac.mjs) of AIPAC PAC's own
//     direct contributions reported to the FEC (C00797670, type 24K, earmarks
//     excluded), netted over the current cycles: 351 roster people with a net
//     above zero read AIPAC-backed, and the chip names "Reported AIPAC PAC
//     contributions (FEC)". The IMEU vote rows are unchanged. pdx-aipac.js is
//     precached and changed.
//     No dollar figure, no percentage, no score, no new key.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v436 - THE AIPAC CHIP'S MONEY SIDE READS NORPAC AND PRO-ISRAEL AMERICA PAC.
//     The generated table in pdx-aipac.js now sums the same direct, net-of-
//     refunds FEC contributions for NORPAC (C00247403) and Pro-Israel America
//     PAC (C00699470) beside AIPAC PAC: 356 roster people on file, five of them
//     through NORPAC alone. Pro-Israel America PAC files no committee-to-
//     candidate rows in either cycle. The chip names the committees in each
//     person's source. The IMEU vote rows are unchanged. pdx-aipac.js is
//     precached and changed.
//     No dollar figure, no percentage, no score, no new key.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v437 - DISTRICT VOICE BOARDS FOR EVERY U.S. HOUSE AND U.S. SENATE SEAT.
//     scripts/gen-district-boards.mjs now also opens a read-only board for
//     every other state's U.S. House and U.S. Senate seat the roster names a
//     sitting member for: 436 documents, each a named row with three exact
//     rewrites, and no composer, poll or residency check on any of them.
//     district-voice.js composes those cards' board keys in every state, and
//     the /voice and homepage coverage sentences count 524 boards. The new
//     documents are NOT precached and are not in DISTRICT_BOARD_NAV_RE or
//     DISTRICT_BOARD_DOCS: four hundred pages are not pushed onto a phone, and
//     an address this worker does not know is a network page. The three
//     generated blocks below are Utah's, byte for byte as before.
//     district-voice.js, district-board.js, voice.html and index.html are
//     precached and changed.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v438 - EVERY U.S. HOUSE AND U.S. SENATE BOARD TAKES A VOICE.
//     The 436 boards outside Utah now carry the same composer, issue poll and
//     Didit residency check as every Utah board: their seats are rows on the
//     three composer lists (the server's COMPOSER_SEATS, district-composer.js
//     and district-poll.js), the documents carry both hosts, and the general
//     room is keyed to each seat's sitting member. The gate is unchanged: a
//     post or vote needs a signed-in account and a vendor-verified residency
//     row for THAT seat. One check now binds only seats in the board's own
//     state. district-voice.js, district-composer.js, district-poll.js and
//     district-board.js are precached and changed. The federal documents
//     are still not precached.
//     NO NEW TABLE: the posts, votes and residency rows land in voice_takes,
//     voice_poll_votes and voice_residency, keyed by seat, as Utah's already do.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v439 - THE GENERATOR ASKS EVERY OTHER STATE'S STATE LEGISLATIVE SEATS, AND
//     OPENS NONE. scripts/gen-district-boards.mjs now puts every State House and
//     State Senate member the roster holds outside Utah to the location
//     resolver, and opens a read-only board only where that resolver already
//     maps the state's legislative lines and seats that member. It maps Utah's
//     alone, so zero boards opened: no document, no rewrite, no row, and every
//     Utah and federal board is byte-identical. Shell bumped so the generator's
//     pass ships on a fresh shell.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v440 - UTAH MAJOR-PARTY NOMINEES, ROSTER ROWS. cmp-data.js gains ninety-one
//     identity-only candidate rows: the Republican and Democratic "Election
//     Candidate" filers on the Utah Lt. Governor's 2026 list for the four U.S.
//     House seats and the Legislature whom the roster did not hold under any
//     spelling. Each is `candidate: true`, so no seat lookup, board or /voice
//     card names one as a sitting member, and no board, composer or residency
//     check is opened for any of them. profile-evidence.js, profile-alias.js and
//     index.html's PROFILE_ALIASES mirror gain seven filing-spelling bridges to
//     running incumbents' existing records (jen_plumb, jim_dunnigan, ...).
//     cmp-data.js is precached and changed, so the shell moves one version.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v441 - CURRENT CANDIDATES OUTSIDE UTAH, ROSTER ROWS. cmp-data.js gains 869
//     identity-only candidate rows: every nominee for U.S. Senate, U.S. House and
//     the tracked statewide offices on the official 2026 candidate list of 43
//     states, whom the roster did not already hold. Each is `candidate: true`,
//     so no seat lookup, board or /voice card names one as a sitting member, and
//     no board, composer or residency check opens for any of them. Six
//     filing-spelling bridges to sitting members join both alias tables and the
//     prefetch mirror in index.html and person.html. cmp-data.js is precached and
//     changed, so the shell moves one version.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v442 - SITTING OFFICEHOLDERS RUNNING FOR ANOTHER OFFICE, CANDIDACIES.
//     cmp-data.js gains window.CMP_CANDIDACIES after the roster's close: 28
//     sitting members who are official 2026 nominees for a different tracked
//     office on the same state lists v441 read (Ken Paxton for Texas's U.S.
//     Senate seat, Byron Donalds for Florida Governor, ...), keyed by their own
//     roster id. No row is added, renamed or changed. ballot-breakdown.js and
//     seat-field.js put each one in that race's field as a candidate, never as
//     its holder; race-sheet.js carries that flag to ballot-workspace.js,
//     whose row says Running.
//     cmp-data.js is precached and changed, so the shell moves one version.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v443 - THE PERSON FILE SAYS WHICH OTHER OFFICE THEY ARE RUNNING FOR. A file
//     whose id is in window.CMP_CANDIDACIES prints one line under its office
//     line, "Running for U.S. Senate · Texas · Nov 3, 2026", from
//     profiles-full.js's _pdxCandidacyLine(); app.css styles it. The office
//     held stays the label, nothing says they hold the race, and a file with no
//     candidacy is byte-identical. Both files are precached and changed, so the
//     shell moves one version.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v444 - EVERY CANDIDATE ROW ON THE BALLOT DESK SAYS RUNNING. The desk's
//     pick list tagged a row "Running" only from the cross-office candidacy
//     flag, so a plain candidate showed no tag under a roster that called them a
//     candidate. ballot-workspace.js now reads the same two signals the roster
//     does (the candidacy table and the record's candidate status); sitting
//     members still say "Holds this seat" and anyone else gets no tag.
//     ballot-workspace.js is precached and changed, so the shell moves one
//     version.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v445 - TEXAS STATE LEGISLATIVE LINES. /find loads Texas's State Senate and
//     State House districts from TIGERweb's 2024 legislative layers (5 and 6),
//     scoped to Texas by its FIPS, only after a geocode, tap or phone point has
//     said Texas - the same pattern as the congressional layer. Nothing is
//     painted on open and no national layer is asked for. voter-hub-location.js
//     names a sitting member for those two seats only from a roster record
//     that claims that chamber and number; a seat nobody on file claims says
//     so. who-represents-me.js stops telling a Texas reader their legislative
//     lines are not drawn. find.html is precached and changed, so the shell
//     moves one version.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v446 - CALIFORNIA, FLORIDA AND NEW YORK STATE LEGISLATIVE LINES. /find's
//     TIGERweb legislative list (v445, Texas) gains those three states: their
//     State Senate and State House / Assembly districts load from the same 2024
//     layers (5 and 6), scoped to the one state by FIPS, only after a geocode,
//     tap or phone point has named it. Nothing is painted on open and no
//     national layer is asked for. voter-hub-location.js names a sitting member
//     only from an in-office roster record whose office names a STATE chamber
//     and whose district field names that number; otherwise the seat reads
//     "no member on file yet". find.html is precached and changed, so the
//     shell moves one version.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v447 - ILLINOIS, PENNSYLVANIA AND OHIO STATE LEGISLATIVE LINES. /find's
//     TIGERweb legislative list (v445 Texas; v446 California, Florida, New
//     York) gains those three states, on the same 2024 layers (5 and 6), scoped
//     to the one state by FIPS, loaded only after a geocode, tap or phone point
//     has named it. Nothing is painted on open and no national layer is asked
//     for. Illinois's "ZZZ" Lake Michigan polygon resolves to no district.
//     voter-hub-location.js names a sitting member only from an in-office
//     roster record that names that chamber and number; otherwise the seat
//     reads "no member on file yet". find.html is precached and changed, so
//     the shell moves one version.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v448 - GEORGIA, MICHIGAN AND NORTH CAROLINA STATE LEGISLATIVE LINES. /find's
//     TIGERweb legislative list gains those three states, on the same 2024
//     layers (5 and 6) - the map the sitting legislators were elected on, which
//     in Michigan is not the court-ordered 2026 Senate remap - scoped to the one
//     state by FIPS and loaded only after a geocode, tap or phone point has
//     named it. Nothing is painted on open and no national layer is asked for.
//     voter-hub-location.js names a sitting member only from an in-office
//     roster record that names that chamber and number; otherwise the seat
//     reads "no member on file yet". find.html is precached and changed, so
//     the shell moves one version.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v449 - VIRGINIA, WASHINGTON AND ARIZONA STATE LEGISLATIVE LINES. /find's
//     TIGERweb legislative list gains those three states, on the same 2024
//     layers (5 and 6), scoped to the one state by FIPS and loaded only after a
//     geocode, tap or phone point has named it. Washington and Arizona elect
//     both chambers from one set of legislative districts, so both layers carry
//     the same numbers there. Nothing is painted on open and no national layer
//     is asked for. voter-hub-location.js reads a roster record's "LD N"
//     district as a number for the chamber its office names, and still names a
//     sitting member only from an in-office record for that chamber and number.
//     find.html is precached and changed, so the shell moves one version.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v450 - NEW JERSEY, MASSACHUSETTS AND TENNESSEE STATE LEGISLATIVE LINES, AND
//     NAMED DISTRICTS. /find's TIGERweb legislative list gains those three
//     states, on the same 2024 layers (5 and 6), scoped to the one state by FIPS
//     and loaded only after a geocode, tap or phone point has named it. Nothing
//     is painted on open and no national layer is asked for. Massachusetts
//     names its districts ("First Essex and Middlesex") rather than numbering
//     them: the record keeps TIGERweb's sequence as an internal key, and
//     voter-hub-location.js's name table (pdxLegDistrictName) turns it back into
//     the name on the finder's chips and on every card; Massachusetts senators
//     are matched by their record's district name. The name reaches every
//     surface that prints a reader's legislative seat, so the precached
//     find.html, seat-field.js, ballot-workspace.js, district-voice.js,
//     me-desk.js and seated-member.js (its declared line ranges into
//     ballot-breakdown.js) all changed; the shell moves one version for all.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v451 - COLORADO, MARYLAND AND MINNESOTA STATE LEGISLATIVE LINES, AND
//     LETTERED SEATS. /find's TIGERweb legislative list gains those three
//     states, on the same 2024 layers (5 and 6), scoped to the one state by
//     FIPS and loaded only after a geocode, tap or phone point has named it.
//     Nothing is painted on open and no national layer is asked for. Maryland's
//     House of Delegates ("3", "47A") and Minnesota's House ("1A", "1B") carry a
//     letter a digits-only record cannot hold: as for Massachusetts (v450) the
//     record keeps a plain key and voter-hub-location.js's tables turn it into
//     "District 47A"; the finder reads a polygon's code through
//     pdxLegDistrictKey(), so 1A and 1B are never one seat. Colorado and both
//     Senates are numbered as before. find.html and seat-field.js are precached
//     and changed, so the shell moves one version.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v452 - WISCONSIN, INDIANA AND MISSOURI STATE LEGISLATIVE LINES. /find's
//     TIGERweb legislative list gains those three states, on the same 2024
//     layers (5 and 6), scoped to the one state by FIPS and loaded only after a
//     geocode, tap or phone point has named it. All three number their seats
//     plainly; Wisconsin's "ZZZ" water polygons are no district. Nothing is
//     painted on open and no national layer is asked for. voter-hub-location.js
//     names a sitting member only from an in-office roster record for that
//     chamber and number. district-voice.js's seatPidFor() also refuses a
//     legislative pid whose record names another state, which pdxSeatClaim()
//     (chamber and number only) cannot tell apart once a non-Utah seat carries
//     a district number. find.html and district-voice.js are precached and
//     changed, so the shell moves one version.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v453 - KENTUCKY, ALABAMA AND SOUTH CAROLINA STATE LEGISLATIVE LINES. /find's
//     TIGERweb legislative list gains those three states, on the same 2024
//     layers (5 and 6), scoped to the one state by FIPS and loaded only after a
//     geocode, tap or phone point has named it. All three number their seats
//     plainly. Nothing is painted on open and no national layer is asked for.
//     voter-hub-location.js names a sitting member only from an in-office
//     roster record for that chamber and number. find.html is precached and
//     changed, so the shell moves one version.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v454 - IOWA, OKLAHOMA AND KANSAS STATE LEGISLATIVE LINES. /find's TIGERweb
//     legislative list gains those three states, on the same 2024 layers (5
//     and 6), scoped to the one state by FIPS and loaded only after a geocode,
//     tap or phone point has named it. All three number their seats plainly.
//     Nothing is painted on open and no national layer is asked for. The
//     roster holds no district-keyed legislator for any of them, so every seat
//     reads "no member on file yet" until one is added. find.html is precached
//     and changed, so the shell moves one version.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v455 - NEVADA, NEBRASKA AND ARKANSAS STATE LEGISLATIVE LINES. /find's
//     TIGERweb legislative list gains those three states, on the same 2024
//     layers (5 and 6), scoped to the one state by FIPS and loaded only after a
//     geocode, tap or phone point has named it. Nothing is painted on open and
//     no national layer is asked for. NEBRASKA HAS A ONE-CHAMBER LEGISLATURE:
//     the finder offers its State Senate and U.S. House seats only, never asks
//     for a lower layer, and saves no State House number; voter-hub-location.js
//     publishes no State House row for it; me-desk.js drops its State House
//     line. find.html and me-desk.js are precached and changed, so the shell
//     moves one version.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v456 - OREGON, IDAHO AND MONTANA STATE LEGISLATIVE LINES. /find's TIGERweb
//     legislative list gains those three states, on the same 2024 layers (5
//     and 6), scoped to the one state by FIPS and loaded only after a geocode,
//     tap or phone point has named it. Nothing is painted on open and no
//     national layer is asked for. All three have two chambers. The resolver
//     names a sitting member only where the roster already has an in-office
//     record for that exact district; every other seat reads "District N — no
//     member on file yet". find.html is precached and changed, so the shell
//     moves one version.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v457 - NEW MEXICO AND WYOMING STATE LEGISLATIVE LINES. /find's TIGERweb
//     legislative list gains those two states, on the same 2024 layers (5 and
//     6), scoped to the one state by FIPS and loaded only after a geocode, tap
//     or phone point has named it. Nothing is painted on open and no national
//     layer is asked for. Both have two chambers. The roster holds no
//     district-keyed legislator in either state, so every seat reads
//     "District N — no member on file yet" until one is added. find.html is
//     precached and changed, so the shell moves one version.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v458 - MISSISSIPPI, WEST VIRGINIA AND HAWAII STATE LEGISLATIVE LINES.
//     /find's TIGERweb legislative list gains those three states, on the same
//     2024 layers (5 and 6), scoped to the one state by FIPS and loaded only
//     after a geocode, tap or phone point has named it. Nothing is painted on
//     open and no national layer is asked for. All three have two chambers.
//     The roster holds no district-keyed legislator in any of them, so every
//     seat reads "District N — no member on file yet" until one is added.
//     find.html is precached and changed, so the shell moves one version.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v459 - LOUISIANA, MAINE AND NEW HAMPSHIRE STATE LEGISLATIVE LINES. /find's
//     TIGERweb legislative list gains those three states, on the same 2024
//     layers (5 and 6), scoped to the one state by FIPS and loaded only after a
//     geocode, tap or phone point has named it. Nothing is painted on open and
//     no national layer is asked for. All three have two chambers. NEW
//     HAMPSHIRE'S HOUSE SEATS ARE COUNTY-NAMED ("Merrimack 18"): like
//     Maryland's lettered seats, TIGERweb's code is looked up to a plain key
//     and the seat is shown by its name. The resolver names a sitting member
//     only where the roster already has an in-office record for that exact
//     seat. find.html is precached and changed, so the shell moves one version.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v460 - CONNECTICUT, RHODE ISLAND AND VERMONT STATE LEGISLATIVE LINES.
//     /find's TIGERweb legislative list gains those three states, on the same
//     2024 layers (5 and 6), scoped to the one state by FIPS and loaded only
//     after a geocode, tap or phone point has named it. Nothing is painted on
//     open and no national layer is asked for. All three have two chambers.
//     VERMONT NAMES BOTH CHAMBERS ("Washington", "Washington-4") and TIGERweb
//     codes them with letters, so — as for New Hampshire's House — each code is
//     looked up to a plain key and the seat is shown by its name. The resolver
//     names a sitting member only where the roster already has an in-office
//     record for that exact seat. find.html is precached and changed, so the
//     shell moves one version.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v461 - DELAWARE, NORTH DAKOTA AND SOUTH DAKOTA STATE LEGISLATIVE LINES.
//     /find's TIGERweb legislative list gains those three states, on the same
//     2024 layers (5 and 6), scoped to the one state by FIPS and loaded only
//     after a geocode, tap or phone point has named it. Nothing is painted on
//     open and no national layer is asked for. All three have two chambers.
//     NORTH AND SOUTH DAKOTA LETTER A FEW HOUSE SEATS (4A/4B; 26A–28B): as for
//     Minnesota, each House code is looked up to a plain key and labelled
//     "District 4A". The roster holds no district-keyed legislator in any of
//     the three, so every seat reads "District N — no member on file yet"
//     until one is added. find.html is precached and changed, so the shell
//     moves one version.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v462 - ALASKA STATE LEGISLATIVE LINES, AND WITH THEM EVERY STATE. /find's
//     TIGERweb legislative list gains Alaska, on the same 2024 layers (5 and
//     6), scoped to Alaska by FIPS and loaded only after a geocode, tap or
//     phone point has named it. Nothing is painted on open and no national
//     layer is asked for. ALASKA'S SENATE IS LETTERED (A–T, coded "00A"–"00T"):
//     as for the lettered Houses, each code is looked up to a plain key and
//     labelled "District B"; the House is numbered 1–40. The roster holds no
//     district-keyed Alaska legislator, so every seat reads "District N — no
//     member on file yet" until one is added. find.html is precached and
//     changed, so the shell moves one version.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v463 - CALIFORNIA, TEXAS AND FLORIDA STATE LEGISLATOR ROSTER SHELLS.
//     cmp-data.js gains 427 identity-only rows (name, office, state, exact
//     district, `candidate: false`) for the members each chamber's official
//     roster listed as seated on 2026-10-24, and seven sitting leaders already
//     on file gain the district their record was missing; Monique Limón's
//     record moves from SD 19 to SD 21, the seat the Senate lists her in. A
//     seat the official roster lists as vacant, or whose member is held only
//     as a 2026 candidate row, or who shares a display name with another
//     record (CA Assembly 50), keeps "District N — no member on file yet".
//     db/roster-state-legislators-ca-tx-fl-2026-oct.json is the record. No
//     board, composer or voting record is opened. cmp-data.js is precached
//     and changed, so the shell moves one version.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v464 - NEW YORK, PENNSYLVANIA AND ILLINOIS STATE LEGISLATOR ROSTER SHELLS.
//     cmp-data.js gains 624 identity-only rows (name, office, state, exact
//     district, `candidate: false`) for the members each chamber's official
//     roster listed as seated on 2026-10-24, and seven sitting leaders already
//     on file gain the district their record was missing. Michael Gianaris's
//     record reads "Former New York State Senator": the Senate lists him as
//     serving to 2026-08-10 and SD 12 as vacant, so that seat now reads
//     "District 12 — no member on file yet" instead of naming him. A seat whose
//     member is held only as a 2026 candidate row stays empty too.
//     db/roster-state-legislators-ny-pa-il-2026-oct.json is the record. The
//     California, Texas and Florida rows are unchanged. No board, composer or
//     voting record is opened. cmp-data.js is precached and changed, so the
//     shell moves one version.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v465 - OHIO, GEORGIA AND NORTH CAROLINA STATE LEGISLATOR ROSTER SHELLS.
//     cmp-data.js gains 512 identity-only rows (name, office, state, exact
//     district, `candidate: false`) for the members each chamber's official
//     roster listed as seated on 2026-10-24, and five sitting leaders already
//     on file gain the district their record was missing. A seat the official
//     roster lists as vacant (Ohio SD 13, HD 89), whose member is held only as
//     a 2026 candidate row, or whose member shares a display name with another
//     record, keeps "District N — no member on file yet".
//     db/roster-state-legislators-oh-ga-nc-2026-oct.json is the record. The
//     California, Texas, Florida, New York, Pennsylvania and Illinois rows are
//     unchanged. No board, composer or voting record is opened. cmp-data.js is
//     precached and changed, so the shell moves one version.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v466 - MICHIGAN, NEW JERSEY AND VIRGINIA STATE LEGISLATOR ROSTER SHELLS.
//     cmp-data.js gains 310 identity-only rows (name, office, state, exact
//     district, `candidate: false`) for the members each chamber's official
//     roster listed as seated on 2026-10-24, and five sitting leaders already
//     on file gain the district their record was missing. Virginia delegates
//     are filed "Virginia State House Delegate" so the resolver reads the
//     chamber. New Jersey's General Assembly has no rows: each district elects
//     two members and the resolver names nobody for a seat two records claim,
//     so those seats read "District N — no member on file yet" as before, as
//     do Virginia HD 20 (vacant) and seats whose member is held only as a
//     candidate row or shares a display name with another record.
//     db/roster-state-legislators-mi-nj-va-2026-oct.json is the record. The
//     nine earlier states' rows are unchanged. No board, composer or voting
//     record is opened. cmp-data.js is precached and changed, so the shell
//     moves one version.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v467 - WASHINGTON, ARIZONA AND MASSACHUSETTS STATE LEGISLATOR ROSTER SHELLS.
//     cmp-data.js gains 264 identity-only rows (name, office, state, exact
//     district, `candidate: false`) for the members each chamber's official
//     sources listed as seated on 2026-10-24, and three sitting leaders already
//     on file gain the district their record was missing. Massachusetts seats
//     are written as the chamber names them. Washington's and Arizona's Houses
//     have no rows: each district elects two Representatives and the resolver
//     names nobody for a seat two records claim, so those seats read "District
//     N — no member on file yet" as before, as do three vacant Massachusetts
//     House seats and Washington SD 19, whose member shares a display name
//     with another record. db/roster-state-legislators-wa-az-ma-2026-oct.json
//     is the record. The twelve earlier states' rows are unchanged. No board,
//     composer or voting record is opened. cmp-data.js is precached and
//     changed, so the shell moves one version.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v468 - TENNESSEE, INDIANA AND MISSOURI STATE LEGISLATOR ROSTER SHELLS.
//     cmp-data.js gains 446 identity-only rows (name, office, state, exact
//     district, `candidate: false`) for the members official legislative
//     sources listed as seated on 2026-10-24, and three sitting Speakers
//     already on file gain the district their record was missing. Indiana was
//     read from its four legislative caucuses' member lists, kept only where
//     they name exactly one member for the seat. A seat the official source
//     lists as vacant (Tennessee HD 31, 84; Missouri SD 10 and eight House
//     seats), Indiana HD 33 and 63 (listed by neither caucus), and seats whose
//     member is held only as a candidate row or shares a display name with
//     another record keep "District N — no member on file yet".
//     db/roster-state-legislators-tn-in-mo-2026-oct.json is the record. The
//     fifteen earlier states' rows are unchanged. No board, composer or voting
//     record is opened. cmp-data.js is precached and changed, so the shell
//     moves one version.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v469 - PENNSYLVANIA, ONE CONTESTED CYCLE (NOV. 3, 2026).
//     pa-ballot-2026.js holds the twelve contested State House and State
//     Senate races and the formal acts on file for the people in them, each
//     read off a General Assembly roll call or bill page, each measure with one
//     effect line. Who Represents Me prints one act under a sitting member in
//     those races; /ballot/pa is the ballot view; the twelve seats open
//     read-only District Voice boards that print their race. find.html (the
//     location finder) links the ballot view, '/' loads the act line and
//     counts the twelve boards, and district-board.js and district-voice.js
//     (the board roster) gain the twelve rows; all four are precached and
//     changed, so the shell moves one version. cmp-data.js and
//     voter-hub-location.js are unchanged, and no new file is precached.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v470 - GEORGIA, ONE CONTESTED CYCLE (NOV. 3, 2026).
//     ga-ballot-2026.js holds the nine contested State House and State Senate
//     races Georgia reporting names and the formal acts on file for the people
//     in them, each a recorded floor vote read from the Georgia General
//     Assembly's site and linked to its bill page, each measure with one
//     effect line. Who Represents Me prints one act under a sitting member in
//     those races; /ballot/ga is the ballot view; the nine seats open
//     read-only District Voice boards that print their race. find.html links
//     the ballot view, '/' loads the act line and counts the nine boards, and
//     district-board.js and district-voice.js gain the nine rows; all four are
//     precached and changed, so the shell moves one version. cmp-data.js and
//     voter-hub-location.js are unchanged, and no new file is precached.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v471 - NORTH CAROLINA, ONE CONTESTED CYCLE (NOV. 3, 2026).
//     nc-ballot-2026.js holds the eight contested State House and State
//     Senate races North Carolina reporting names with a sitting member
//     running, and the formal acts on file for the people in them, each a
//     recorded floor vote read from the General Assembly's roll-call
//     transcript and linked to it, each measure with one effect line. Who
//     Represents Me prints one act under a sitting member in those races;
//     /ballot/nc is the ballot view; the eight seats open read-only District
//     Voice boards that print their race. find.html links the ballot view,
//     '/' loads the act line and counts the eight boards, and district-board.js
//     and district-voice.js gain the eight rows; all four are precached and
//     changed, so the shell moves one version. cmp-data.js,
//     voter-hub-location.js and the Pennsylvania and Georgia files are
//     unchanged, and no new file is precached.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v472 - MICHIGAN, ONE CONTESTED CYCLE (NOV. 3, 2026).
//     mi-ballot-2026.js holds the ten contested State House and State Senate
//     races Michigan reporting names with a sitting member running, and the
//     formal acts on file for the people in them, each a recorded floor vote
//     read from the House or Senate Journal on legislature.mi.gov and linked
//     to it, each measure with one effect line. Who Represents Me prints one
//     act under a sitting member in those races; /ballot/mi is the ballot
//     view; the ten seats open read-only District Voice boards that print
//     their race. find.html links the ballot view, '/' loads the act line and
//     counts the ten boards, and district-board.js and district-voice.js gain
//     the ten rows; all four are precached and changed, so the shell moves one
//     version. cmp-data.js, voter-hub-location.js and the Pennsylvania,
//     Georgia and North Carolina files are unchanged, and no new file is
//     precached.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v473 - OHIO, ONE CONTESTED CYCLE (NOV. 3, 2026).
//     oh-ballot-2026.js holds the five contested Ohio House and Ohio Senate
//     races Ohio reporting names with a sitting member running, and the
//     formal acts on file for the people in them, each a recorded floor vote
//     read from the bill's Votes page on legislature.ohio.gov and linked to
//     it, each measure with one effect line. Who Represents Me prints one act
//     under a sitting member in those races; /ballot/oh is the ballot view;
//     the five seats open read-only District Voice boards that print their
//     race. find.html links the ballot view, '/' loads the act line and counts
//     the five boards, and district-board.js and district-voice.js gain the
//     five rows; all four are precached and changed, so the shell moves one
//     version. cmp-data.js, voter-hub-location.js and the four earlier
//     states' files are unchanged, and no new file is precached.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v474 - WISCONSIN, ONE CONTESTED CYCLE (NOV. 3, 2026).
//     wi-ballot-2026.js holds the twelve contested State Assembly and State
//     Senate races Wisconsin reporting names with a sitting member running,
//     and the formal acts on file for the people in them, each a recorded
//     floor vote read from the roll call page on docs.legis.wisconsin.gov and
//     linked to it, each measure with one effect line. cmp-data.js gains one
//     identity row per incumbent in those races, and one for the challenger
//     who sits in the Assembly today; no existing row moves. Who Represents
//     Me prints one act under those members; /ballot/wi is the ballot view;
//     the twelve seats open read-only District Voice boards that print their
//     race. '/' loads the act line and counts the twelve boards; it,
//     cmp-data.js, find.html, voice.html, district-board.js and
//     district-voice.js are precached and changed, so the shell moves one
//     version. voter-hub-location.js and the five earlier states' files are
//     unchanged, and no new file is precached.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v475 - FLORIDA, ONE CONTESTED CYCLE (NOV. 3, 2026).
//     fl-ballot-2026.js holds the ten contested Florida House and Florida
//     Senate races Florida reporting covers as real contests with a sitting
//     member running, and the formal acts on file for the people in them,
//     each a recorded floor vote read from the bill's vote record on
//     flsenate.gov and linked to it, each measure with one effect line. Who
//     Represents Me prints one act under a sitting member in those races;
//     /ballot/fl is the ballot view; the ten seats open read-only District
//     Voice boards that print their race. '/' loads the act line and counts
//     the ten boards; it, find.html, voice.html, district-board.js and
//     district-voice.js are precached and changed, so the shell moves one
//     version. cmp-data.js, voter-hub-location.js and the six earlier
//     states' files are unchanged, and no new file is precached.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v476 - ARIZONA SENATE, ONE CONTESTED CYCLE (NOV. 3, 2026).
//     az-ballot-2026.js holds the four contested Arizona State Senate races
//     Arizona reporting names with a sitting member running, and the formal
//     acts on file for the people in them, each a recorded floor vote read
//     from the bill's floor actions on apps.azleg.gov and linked to its bill
//     page, each measure with one effect line. Arizona's House seats are
//     shared by two members and hold no race here. Who Represents Me prints
//     one act under a sitting senator in those races; /ballot/az is the
//     ballot view; the four seats open read-only District Voice boards that
//     print their race. '/' loads the act line and counts the four boards;
//     it, find.html, voice.html, district-board.js and district-voice.js are
//     precached and changed, so the shell moves one version. cmp-data.js,
//     voter-hub-location.js and the seven earlier states' files are
//     unchanged, and no new file is precached.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v477 - NEW YORK, ONE CONTESTED CYCLE (NOV. 3, 2026).
//     ny-ballot-2026.js holds the nine contested New York State Senate and
//     State Assembly races New York reporting names with a sitting member
//     running, and the formal acts on file for the people in them, each a
//     recorded floor vote read from the bill's page on nysenate.gov or its
//     Floor Votes page on nyassembly.gov and linked to it, each measure with
//     one effect line. Who Represents Me prints one act under a sitting member
//     in those races; /ballot/ny is the ballot view; the nine seats open
//     read-only District Voice boards that print their race. '/' loads the act
//     line and counts the nine boards; it, find.html, voice.html,
//     district-board.js and district-voice.js are precached and changed, so
//     the shell moves one version. cmp-data.js, voter-hub-location.js and the
//     eight earlier states' files are unchanged, and no new file is precached.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v478 - TEXAS, ONE CONTESTED CYCLE (NOV. 3, 2026).
//     tx-ballot-2026.js holds the fourteen State Senate and State House races
//     Texas reporting names as competitive with a sitting member running,
//     every name the Secretary of State certifies for each, and the formal
//     acts on file for the people in them, each a recorded vote read from the
//     House or Senate Journal and linked to it, each measure with one effect
//     line. Who Represents Me prints one act under a sitting member in those
//     races; /ballot/tx is the ballot view; the fourteen seats open read-only
//     District Voice boards that print their race. '/' loads the act line and
//     counts the fourteen boards; it, find.html, voice.html, district-board.js
//     and district-voice.js are precached and changed, so the shell moves one
//     version. cmp-data.js, voter-hub-location.js and the nine earlier
//     states' files are unchanged, and no new file is precached.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v479 - ILLINOIS, ONE CONTESTED CYCLE (NOV. 3, 2026).
//     il-ballot-2026.js holds the fourteen State Senate and State House races
//     Illinois reporting names as competitive with a sitting member running,
//     every name the State Board of Elections lists for each, and the formal
//     acts on file for the people in them, each a recorded floor vote read
//     from the roll call the General Assembly publishes on ilga.gov and
//     linked to it, each measure with one effect line. Who Represents Me
//     prints one act under a sitting member in those races; /ballot/il is the
//     ballot view; the fourteen seats open read-only District Voice boards
//     that print their race. '/' loads the act line and counts the fourteen
//     boards; it, find.html, voice.html, district-board.js and
//     district-voice.js are precached and changed, so the shell moves one
//     version. cmp-data.js, voter-hub-location.js and the ten earlier states'
//     files are unchanged, and no new file is precached.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v480 - MINNESOTA, ONE CONTESTED CYCLE (NOV. 3, 2026).
//     mn-ballot-2026.js holds the nineteen State Senate and State House races
//     MPR News names as competitive with a sitting member running, every name
//     the Secretary of State lists for each, and the formal acts on file for
//     the people in them, each a recorded floor vote read from the House roll
//     call on house.mn.gov or the Journal of the Senate on senate.mn and
//     linked to it, each measure with one effect line. Who Represents Me
//     prints one act under a sitting member in those races; /ballot/mn is the
//     ballot view; the nineteen seats open read-only District Voice boards
//     that print their race, the House seats by their lettered names. '/'
//     loads the act line and counts the nineteen boards; it, find.html,
//     voice.html, cmp-data.js (twenty-one identity-only Minnesota shells),
//     district-board.js and district-voice.js are precached and changed, so
//     the shell moves one version. voter-hub-location.js and the eleven
//     earlier states' files are unchanged, and no new file is precached.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v481 - COLORADO, ONE CONTESTED CYCLE (NOV. 3, 2026).
//     co-ballot-2026.js holds the eleven State Senate and State House races
//     Colorado reporting names as competitive with a sitting member running,
//     every name the Secretary of State lists for each, and the formal acts
//     on file for the people in them, each a recorded floor vote read from the
//     vote record on leg.colorado.gov and linked to it, each measure with one
//     effect line. Who Represents Me prints one act under a sitting member in
//     those races; /ballot/co is the ballot view; the eleven seats open
//     read-only District Voice boards that print their race. '/' loads the
//     act line and counts the eleven boards; it, find.html, voice.html,
//     cmp-data.js (eleven identity-only Colorado shells), district-board.js
//     and district-voice.js are precached and changed, so the shell moves one
//     version. voter-hub-location.js and the twelve earlier states' files are
//     unchanged, and no new file is precached.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v482 - NEVADA, ONE CONTESTED CYCLE (NOV. 3, 2026).
//     nv-ballot-2026.js holds the eight State Senate and State Assembly races
//     Nevada reporting names as swing or lean seats with a sitting member
//     running, every name the county election offices list for each, and the
//     formal acts on file for the people in them, each a final-passage vote
//     read from the bill's Votes page on NELIS and linked to it, each measure
//     with one effect line. Who Represents Me prints one act under a sitting
//     member in those races; /ballot/nv is the ballot view; the eight seats
//     open read-only District Voice boards that print their race. '/' loads
//     the act line and counts the eight boards; it, find.html, voice.html,
//     cmp-data.js (seven identity-only Nevada shells), district-board.js and
//     district-voice.js are precached and changed, so the shell moves one
//     version. voter-hub-location.js and the thirteen earlier states' files
//     are unchanged, and no new file is precached.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v483 - THE CONTESTED BOARDS TAKE A VOICE, AND THE CAP IS DAILY.
//     Every contested State House, State Assembly and State Senate board in
//     the thirteen density states (Pennsylvania, Georgia, North Carolina,
//     Michigan, Ohio, Wisconsin, Florida, Arizona, New York, Texas, Illinois,
//     Minnesota and Colorado; 137 boards) is now on the composer's three
//     lists, behind the gate every voiced board uses: signed in, and a Didit
//     (vendor) residency row for THAT seat. Nevada's eight contested boards
//     stay read-only. No board was opened, no document moved, and there is
//     still no /district/* splat. THE CAP every voiced board shares, the
//     five Layton-cluster boards included, is now one comment and one poll
//     vote a Utah (Mountain-time) day for a verified non-member, refused with
//     a line that names the cap (429 daily_cap); a member has no daily cap,
//     and a member with no residency row for the seat is still 403.
//     district-composer.js, district-poll.js, issue-poll.js, district-board.js,
//     me.html, voice.html and '/' are precached and changed, so the shell
//     moves one version. No file is newly precached.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v484 - CALIFORNIA, ONE CONTESTED CYCLE, AND ITS BOARDS TAKE A VOICE.
//     ca-ballot-2026.js holds the seven State Senate and State Assembly races
//     CalMatters names as races to watch with a sitting member running, the
//     two names the Secretary of State's certified list prints for each, and
//     the formal acts on file for the people in them, each a final floor vote
//     read from the bill's Votes page on leginfo.legislature.ca.gov and
//     linked to it, each measure with one effect line. Who Represents Me
//     prints one act under a sitting member in those races; /ballot/ca is the
//     ballot view; the seven seats open District Voice boards that print their
//     race and are on the composer's three lists, behind the gate every voiced
//     board uses: signed in, a Didit (vendor) residency row for THAT seat, and
//     the shared daily cap (one comment and one poll vote a Mountain-time day
//     for a verified non-member; none for a member). No statewide room and no
//     /district/* splat. district-composer.js, district-poll.js,
//     district-board.js, district-voice.js, find.html, voice.html and '/' are
//     precached and changed, so the shell moves one version. cmp-data.js and
//     the fourteen earlier states' files are unchanged, and no new file is
//     precached.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v485 - WASHINGTON, ONE CONTESTED CYCLE, AND ITS BOARDS TAKE A VOICE.
//     wa-ballot-2026.js holds the contested State Senate races and State
//     House POSITIONS in the swing districts Washington reporting names (the
//     10th, 17th, 18th and 26th for the House; the 26th and 35th for the
//     Senate), every seat there with a sitting member running, the two names
//     the Secretary of State's primary results advance for each, and the
//     formal acts on file for the people in them, each a final-passage roll
//     call from the Legislature's own web service, each measure with one
//     effect line. A Washington House district elects two members, so each
//     position is its own seat (wa-statehouse-<n>-p<k>) with its own board;
//     the resolver now places a roster record that names a position on that
//     position, and Who Represents Me prints one row per position. The nine
//     boards print their race and are on the composer's three lists, behind
//     the gate every voiced board uses: signed in, a Didit (vendor) residency
//     row for THAT seat, and the shared daily cap (one comment and one poll
//     vote a Mountain-time day for a verified non-member; none for a member).
//     No statewide room and no /district/* splat. district-composer.js,
//     district-poll.js, district-board.js, district-voice.js, cmp-data.js
//     (seven identity-only House shells), find.html, voice.html and '/' are
//     precached and changed, so the shell moves one version. No new file is
//     precached.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v486 - THE SUITE-CLEARING PASS: TWO COPY LINES AND TWO HEADER COMMENTS.
//     me.html and stances.html each declare the index.html lines their copied
//     blocks came from, and those blocks moved down one line; the header
//     comments now name the moved ranges (PDXSaved 19941–20363; the stance
//     pill rules 19285–19309 and the PDXStance vocabulary 19328–19448). The
//     copied code itself is byte-identical and unchanged. ballot-measures.js
//     labels its one-measure link "This measure’s page" instead of "Full
//     ballot page", because a link to one measure is not the whole ballot.
//     district-board.js's empty Utah pin group reads "No measures on hand for
//     this seat on this issue." in the board's own grammar of absence rather
//     than promising a record with "yet". me.html, stances.html,
//     ballot-measures.js and district-board.js are precached and changed, so
//     the shell moves one version. No new file is precached and no board is
//     added.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v487 - THE MOBILE MENU OPENS IN ONE FRAME.
//     Opening or closing the drawer resized the fixed nav it sits in, and the
//     nav's ResizeObserver re-ran the whole hero-clearance pass (rect reads, a
//     rAF audit, writes on <html>) across the homepage each time, for a chrome
//     depth the drawer cannot move. index.html now observes the two permanent
//     rows instead; the drawer's own open path reads its top from
//     --pdx-chrome rather than forcing a layout, and resets its scroll only when
//     it was left scrolled. mobile-polish.css turns the bar's backdrop blur off
//     while the drawer is open at the widths where the bar still blurs. The
//     menu's contents and links are unchanged. index.html ('/') and
//     mobile-polish.css are precached and changed, so the shell moves one
//     version. No new file is precached.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v488 - SIX STATES BOARDED WHOLE: NEBRASKA, SOUTH DAKOTA, IDAHO, MONTANA,
//     ALASKA AND RHODE ISLAND.
//     cmp-data.js carries a roster shell for every sitting legislator in the
//     six states and a candidate row for every 2026 legislative candidate on
//     their official lists; scripts/gen-district-boards.mjs opens a read-only
//     board for every State House and State Senate seat the roster names
//     there, a read-only governor board for each of the six, and NE-2 now that
//     Don Bacon's row names his district. No new board takes a comment or a
//     poll vote. Alaska's lettered Senate, South Dakota's split House seats
//     (26A, 26B, 28A, 28B) and its at-large House pairs (Seat A / Seat B,
//     PolitiDex's numbering), and Idaho's House Positions A and B are keyed by
//     the resolver; who-represents-me.js prints Idaho's and South Dakota's
//     position words. ballot-breakdown.js no longer borrows a portrait through a
//     name slug that is another state's roster id (Idaho Sen. Mark Harris is not
//     NC's Rep. Mark Harris). None of the new boards is precached: the three
//     generated blocks above are still Utah's alone. district-board.js (its
//     BOARDS rows), index.html and voice.html (the board count, now twelve
//     hundred seventy-three) are precached and changed, so the shell moves one
//     version. No new file is precached.
//     No location key is migrated, renamed or copied. No board added here takes
//     a voice, so no dd_districts row is needed and no migration was written.
//     MIGRATION COST: none.
// v489 - FOUR MORE STATES BOARDED WHOLE: MAINE, COLORADO, MINNESOTA AND NEVADA.
//     cmp-data.js carries a roster shell for every sitting legislator in the
//     four states the roster did not already hold, and a candidate row for
//     every 2026 legislative candidate on their official lists who is not a
//     sitting member; six legislative leaders' rows gained their district, and
//     four sitting legislators held only as a federal or statewide candidacy
//     (Rick Bennett, Mark Baisley, Eric Pratt, Carrie Ann Buck) now name their
//     seat, with the candidacy in CMP_CANDIDACIES. scripts/gen-district-boards.mjs
//     opens a read-only board for every State House, State Assembly and State
//     Senate seat there (550, no vacancy left), a read-only governor board for
//     each of the four, and ME-1, ME-2, CO-1, CO-2, CO-4, MN-2, MN-5 and MN-6 now
//     that those members' rows name their district (voter-hub-location.js reads
//     a House leadership or committee title as a U.S. House seat, as it already
//     did for the Senate). The contested Colorado and Minnesota boards keep the
//     voice they had; no new board takes a comment or a poll vote. None of the
//     new boards is precached: the three generated blocks above are still
//     Utah's alone. district-board.js (its BOARDS rows), cmp-data.js,
//     index.html and voice.html (the board count, now seventeen hundred
//     ninety-seven) are precached and changed, so the shell moves one version.
//     No new file is precached.
//     No location key is migrated, renamed or copied. No board added here takes
//     a voice, so no dd_districts row is needed and no migration was written.
//     MIGRATION COST: none.
// v490 - FOUR MORE STATES BOARDED WHOLE: MISSISSIPPI, VERMONT, MICHIGAN AND TENNESSEE.
//     cmp-data.js carries a roster shell for every sitting Mississippi and
//     Vermont legislator, a candidate row for every 2026 legislative candidate
//     on Michigan's, Tennessee's and Vermont's official lists who is not a
//     sitting member (Mississippi elects its Legislature in 2027), and seven
//     members held only as a 2026 candidacy for another office (Jeffrey Hulum
//     III, Sean McCann, Donavan McKinney, Jay DeBoyer, Brent Taylor, Johnny
//     Garrett, Justin J. Pearson) now name their seat, with the candidacy in
//     CMP_CANDIDACIES; Tim Walberg's, Debbie Dingell's, Lisa McClain's and
//     Rashida Tlaib's rows gained their district. scripts/gen-district-boards.mjs
//     opens a read-only board for every State House and State Senate seat the
//     roster names there (619 new, beside Michigan's 10 contested boards;
//     Mississippi House 70 and 77, Senate 34 and
//     Tennessee House 31 and 84 are vacant and skipped), a read-only governor
//     board for each of the four, and MI-5, MI-6, MI-9 and MI-12. Vermont's
//     two- and three-member districts are one board per member, keyed by
//     position (vt-statehouse-1-p1, vt-statesenate-4-p3), as South Dakota's
//     at-large pairs are; voter-hub-location.js gives the Senate positions and
//     a per-district member count, and district-board.js, district-voice.js and
//     district-board.mts read the position shape on either chamber. The
//     contested Michigan boards keep the voice they had; no new board takes a
//     comment or a poll vote. None of the new boards is precached: the three
//     generated blocks above are still Utah's alone. district-board.js,
//     district-voice.js, cmp-data.js, index.html and voice.html (the board count,
//     now twenty-four hundred twenty-four) are precached and changed, so the
//     shell moves one version. No new file is precached.
//     No location key is migrated, renamed or copied. No board added here takes
//     a voice, so no dd_districts row is needed and no migration was written.
//     MIGRATION COST: none.
// v491 - FIVE LOCATION TESTS: THE FINDER KEEPS THE READER'S STATE, AND /voice
//     NAMES OUT-OF-STATE HOLDERS.
//     find.html no longer appends the scope state's hint to a query that already
//     names a state: "Denver, CO" had become "Denver, CO, UT", the Utah-bounded
//     search found a Denver Street in Salt Lake City, and a Colorado reader was
//     saved under Utah districts (Phoenix, AZ landed in Farmington the same way).
//     Both geocoders' tiebreaks now prefer the state the query names.
//     voter-hub-location.js fetches roster-seats/<state>.js, the reader's own
//     state's in-office seat rows out of cmp-data.js (scripts/gen-roster-seats.mjs),
//     only on a document that does not load cmp-data.js, so /voice names the same
//     U.S. Senators, Governor, U.S. Representative and legislators the homepage
//     band does; Utah's file is its legislators only, which is what names
//     Jennifer Dailey-Provost and five other Utah members the live index files
//     under short keys. find.html is precached and changed, so the shell moves
//     one version. The roster-seats files are runtime-cached, not precached.
//     No location key is migrated, renamed or copied. No board is added.
//     MIGRATION COST: none.
// v492 - THE LAST 23 UTAH HOUSE SEATS NAME THEIR MEMBER.
//     Districts 1, 2, 3, 7, 8, 13, 17, 18, 20, 26, 27, 32, 35, 38, 40, 47, 48,
//     54, 57, 58, 62, 72 and 74 had a sitting representative on the roster and
//     no row in KR_STATE_HOUSE_INCUMBENTS, so Who Represents Me and /voice said
//     no member was on file (Provo's HD-62, Norman K Thurston, among them). Each
//     is now wired in ballot-breakdown.js and re-derived into seated-member.js,
//     with _UTAH_HOUSE_INFO and six stale county fallbacks in compare-hub.js to
//     match. seated-member.js is precached and changed, so the shell moves one
//     version. No board is opened: scripts/gen-district-boards.mjs holds these
//     23 seats closed by name. No new file is precached.
//     No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v493 - THE ISSUE DRAWER LEADS WITH THE VOTES.
//     On a drawer with a vote table, the gray "On record · not in Direction
//     Match" note no longer sits between the finding line and the tally; it is
//     the first thing inside How this is scored, word for word the same. Each
//     vote row is one line (date · measure · kind · vote · direction pill); its
//     effect sentence and ALSO ON chips open with that row's Details control or
//     a tap on the row, and every render starts collapsed. Scores, Direction
//     Match, the effect-line rule and the Congress.gov links are unchanged.
//     consistency.js is changed, so the shell moves one version. No new file is
//     precached. No location key is migrated, renamed or copied. No board is
//     added.
//     MIGRATION COST: none.
// v494 - AN OPEN SEAT IS THREE STEPS: RESEARCH, ALIGN, COMPARE.
//     The /ballot desk drops the ruler paragraph, the divergence tally, the
//     "your match · record" tile, Direction Match, the incumbent/running badges,
//     the duplicate "on file for this race" roster and the Full side-by-side
//     button. A located reader who opens a seat gets (1) the holder and the
//     candidates, each a link to their file with one line of office and
//     district; (2) their own stances that someone on the seat has a formal
//     file on, with "Add or change stances" going to /my-stances?next=/ballot
//     through PDXReturn.studioHref; (3) with two or more people, a table of
//     issue, the reader's stance and each person's published direction. The
//     pick, the election date and the lines caveat fold under step 3, and
//     "Every seat at a glance" folds too. race-sheet.js exports _sides (the
//     snapshot's own per-issue cells, for chosen keys) and _warm. No score is
//     computed or printed. ballot-workspace.js, ballot-workspace.css and
//     race-sheet.js are precached and changed, so the shell moves one version.
//     No new file is precached. No location key is migrated, renamed or copied.
//     MIGRATION COST: none.
// v495 - ELECTION DAY IS THE FIRST LINE IN THE HERO.
//     One line above the record carousel names Election Day (Tuesday,
//     November 3) and says step one is seeing who already holds power over
//     you. It is text, not a button: the gold "See who has power over me"
//     control stays the primary action and still runs Path A. An inline
//     script reads "today" on the day and removes the line after it. The
//     District Voice card is untouched and still points at /voice. index.html
//     is precached as '/', so the shell moves one version. No new file is
//     precached. No location key is migrated, renamed or copied. No board is
//     added.
//     MIGRATION COST: none.
// v496 - RELATED ISSUES ON A PERSON FILE, BATCH 1: WATER / LAND / ENERGY.
//     A new related-issues.js prints, under the topic tree, one line per linked
//     pair on which the person has a published direction (supports or opposes)
//     on both sides: Water Conservation / Data Centers & Water, Protect Public
//     Lands / Energy & Resource Development, Protect Public Lands / Expand
//     Domestic Energy Production, Water Conservation / Expand Domestic Energy
//     Production. Two directions side by side; no score, no badge. Omitted when
//     no pair is complete. related-issues.js is newly precached and
//     profiles-full.js and person-file.css are changed, so the shell moves one
//     version. Drawers, Direction Match and effect lines are unchanged.
//     No location key is migrated, renamed or copied. No board is added.
//     MIGRATION COST: none.
// v497 - RELATED ISSUES ON A PERSON FILE, BATCH 2: SPENDING / ENTITLEMENT.
//     related-issues.js gains four pairs: Expand Healthcare Access / Cut Federal
//     Spending & Reduce Debt, Protect Social Security & Medicare / Tackle the
//     National Debt, Cut Federal Red Tape / Practical Stewardship, Expand
//     Healthcare Access / Tackle the National Debt. Eight pairs in all; same
//     rules as batch 1. related-issues.js is precached, so the shell moves one
//     version. Drawers, Direction Match and effect lines are unchanged.
//     No location key is migrated, renamed or copied. No board is added.
//     MIGRATION COST: none.
// v498 - RELATED ISSUES ON A PERSON FILE, BATCH 3: FOREIGN-POLICY TENSIONS.
//     related-issues.js gains four pairs: Support for Israel / Diplomacy &
//     Restraint, Peace Through Strength / Congress and War Powers, Iran /
//     Diplomacy & Restraint, Ukraine / Peace Through Strength. Twelve pairs in
//     all; same rules as batches 1-2. The two border / due-process pairs wait
//     for a Due Process & Immigration Courts issue. related-issues.js is
//     precached, so the shell moves one version. Drawers, Direction Match and
//     effect lines are unchanged. MIGRATION COST: none.
// v499 - RELATED ISSUES ON A PERSON FILE, BATCH 4: EDUCATION / HOUSING.
//     related-issues.js gains three pairs: School Choice & Education Freedom /
//     Invest in Public Schools, Parental Rights in Schools / Invest in Public
//     Schools, Housing Affordability / Build More Housing. Fifteen pairs in all;
//     same rules as batches 1-3. related-issues.js is precached, so the shell
//     moves one version. Drawers, Direction Match and effect lines are
//     unchanged. MIGRATION COST: none.
// v500 - RELATED ISSUES ON A PERSON FILE, BATCH 5: GUNS / CRIME.
//     related-issues.js gains two pairs: Protect Gun Rights / Stronger Gun
//     Safety Laws, Tough on Crime / Criminal Justice Reform. Seventeen pairs in
//     all; same rules as batches 1-4. related-issues.js is precached, so the
//     shell moves one version. Drawers, Direction Match and effect lines are
//     unchanged. MIGRATION COST: none.
// v501 - RELATED ISSUES ON A PERSON FILE, BATCH 6: FULL AUDIT.
//     related-issues.js gains thirty-seven pairs from an audit of every key in
//     the issue register (land / energy, taxes / spending, trade, healthcare,
//     immigration, policing, rights, elections, foreign policy, checks on the
//     executive, tech, education). Fifty-four pairs in all; same rules as
//     batches 1-5. related-issues.js is precached, so the shell moves one
//     version. Drawers, Direction Match and effect lines are unchanged.
//     MIGRATION COST: none.
// v502 - RELATED ISSUES INSIDE THE ISSUE DRAWER.
//     The issue drawer prints, after the finding line and before the vote
//     table, the complete related-issue pairs that include the issue it is open
//     on, in the person file's wording. Pairs without the open issue are left
//     out; no complete pair means no block. Same fifty-four pairs, same
//     both-sides rule, no score or badge. consistency.js, related-issues.js and
//     issue.html (which now loads related-issues.js) are precached and changed,
//     so the shell moves one version. The person-file section, the vote table,
//     effect lines, finding line, scores and Direction Match are unchanged.
//     MIGRATION COST: none.
// v503 - RELATED ISSUES OPEN THE DRAWER.
//     Each issue name in a related-issue pair is now a link that opens that
//     issue's drawer for the same person: on the person file every name, inside
//     a drawer every name but the open issue (the drawer is swapped in place).
//     The links use the shared drawer route, with a /p/<pid>?issue=<key>
//     fallback. Which pairs print, the wording, scores and Direction Match are
//     unchanged. related-issues.js, consistency.js and person-file.css are
//     precached and changed, so the shell moves one version.
//     MIGRATION COST: none.
// v504 - THE RELATED-ISSUES MAP.
//     related-issues.js replaces the fixed list of fifty-four pairs with one
//     map, issue key -> the keys that share its ground, symmetric and covering
//     every key in the issue register. The person file lists, under each issue
//     with a published direction, every related issue the person also has a
//     published supports / opposes on; the drawer lists every related issue with
//     one, after the finding line and before the vote table, so a stated
//     position sits beside the votes. Each name opens that issue's drawer for
//     the same person; the open issue is not a link. Scores, Direction Match,
//     the vote table and Word vs Action are unchanged. related-issues.js,
//     consistency.js and person-file.css are precached and changed, so the
//     shell moves one version.
//     MIGRATION COST: none.
// v505 - RELATED ISSUES: STATED AND RECORD, TWO LINES.
//     Each related issue now prints up to two lines: the stated position
//     ("Label: supports / opposes", green / red) and which way the votes run
//     ("Label: record runs with / against", neutral), read from the shared
//     record-direction index. One without the other prints alone; neither,
//     the issue is left out. Same shape in the person file and the drawer;
//     every name still opens that issue's drawer on the same person. Scores,
//     Direction Match, the vote table and the map are unchanged.
//     related-issues.js, consistency.js and person-file.css are precached and
//     changed, so the shell moves one version.
//     MIGRATION COST: none.
// v506 - RELATED ISSUES: ISSUE COLOURS AND VOTES-ONLY LINES.
//     Every issue name in the Related issues section and the drawer block now
//     takes its issue's chip colour (PDXIssueColors.styleFor, --pdx-ic-ink);
//     supports / opposes stay green / red and the link underline stays. A
//     related issue with votes on file but no stated position and no one-way
//     read prints its bare name, still a link, instead of being left out.
//     The map, scores, Direction Match and the vote table are unchanged.
//     related-issues.js, consistency.js and person-file.css are precached and
//     changed, so the shell moves one version.
//     MIGRATION COST: none.
// v507 - RELATED ISSUES: RECORD-LINE COLOUR AND ISSUE ICONS.
//     "record runs with" takes the supports green and "record runs against"
//     the opposes red; the wording is unchanged so the line stays a record
//     reading. Every related-issue name is led by its chip icon, inside the
//     existing link. The map, which issues appear, the stated lines, scores,
//     Direction Match and the vote table are unchanged. related-issues.js,
//     consistency.js and person-file.css are precached and changed, so the
//     shell moves one version.
//     MIGRATION COST: none.
// v508 - RELATED ISSUES: ISSUE NAMES CARRY THEIR CHIP COLOUR INLINE.
//     Each related-issue name (stated, record and votes-only lines, person
//     file and drawer) now sets its issue chip token's ink as an inline
//     `color` on the name and on its link, alongside the --pdx-ic custom
//     properties, so the colour no longer waits on a stylesheet (person-file.css
//     loads asynchronously) and a link can never fall back to default blue.
//     Position and record words keep green / red; icons stay. The map, which
//     issues appear, scores and the vote table are unchanged. related-issues.js
//     is precached and changed, so the shell moves one version.
//     MIGRATION COST: none.
// v509 - RELATED ISSUES: A NO-DIRECTION LINE SHOWS THE DRAWER'S TALLY.
//     A related issue with votes but no one-way read (split, thin or no pole)
//     used to print as a bare name. It now prints the tally that issue's own
//     drawer prints, in the drawer's words ("Middle-Class Tax Relief: 1 for ·
//     1 against"), read from the drawer ledger through a new read-only
//     PDXConsistency.drawerTally. Stated and one-way record lines, which issues
//     appear, the map, scores and the vote table are unchanged.
//     related-issues.js and consistency.js are precached and changed, so the
//     shell moves one version.
//     MIGRATION COST: none.
// v510 - RELATED ISSUES: EVERY LINE SHOWS BOTH PARTS.
//     Each related-issue line now carries a stated part ("supports",
//     "opposes" or "no stated position") and a record part ("record runs
//     with", "record runs against", the drawer's "N for · N against" tally,
//     or "no record"), in that order, on one line — e.g. "Middle-Class Tax
//     Relief: no stated position · 1 for · 1 against". The absent-part words
//     and the tally are neutral; position and one-way record words keep green
//     / red. The map, which issues appear, scores, Direction Match and the
//     vote table are unchanged. related-issues.js is precached and changed,
//     so the shell moves one version.
//     MIGRATION COST: none.
// v511 - RELATED ISSUES: ONE LINE PER ISSUE, BOTH PARTS, GUARANTEED.
//     The block never lists an issue twice (keys are de-duplicated and the
//     open issue is never listed), and each part of the line wraps as a unit
//     so "record runs with" or "1 for · 1 against" is never split across
//     lines. Every line still reads "Issue Name: <stated> · <record>".
//     related-issues.js, consistency.js and person-file.css are precached and
//     changed, so the shell moves one version.
//     MIGRATION COST: none.
// v512 - ELECTION DAY: BOARDS FOR TOMORROW'S HOUSE AND GOVERNOR SEATS.
//     94 read-only boards open for seats on the November 3, 2026 ballot: 70
//     U.S. House seats whose sitting member's row now names its district, and
//     the governor's seat in 24 more states. Each is a network page, not
//     precached, and none takes a comment or a poll vote. district-board.js
//     and district-voice.js are precached and gained their rows, the board
//     count on '/' and '/voice.html' now reads 2,518, and hero-showcase-data.js
//     names the district of the House members whose rows gained one, so the shell moves
//     one version; the precache list itself is unchanged. No location key,
//     saved pick or stored reader state is read or rewritten, so nothing is
//     migrated.
//     MIGRATION COST: none.
// v513 - CROSS-OFFICE CANDIDACIES FOR THE ELECTION-DAY WAVE'S SITTING MEMBERS.
//     Nine sitting officeholders the election-day wave found on the official
//     Alabama, Arizona, Kansas, New Hampshire, Ohio and Pennsylvania lists for a
//     DIFFERENT office (Barry Moore and Chris Pappas for U.S. Senate, Tommy
//     Tuberville, Andy Biggs and Ty Masterson for Governor, Warren Petersen for
//     Attorney General, Rob McColley for Lieutenant Governor, Allison Russo for
//     Secretary of State, Chris Rabb for PA-3) gain that office in
//     window.CMP_CANDIDACIES, keyed by their existing roster id. cmp-data.js is
//     precached and changed, so the shell moves one version; no roster row, board
//     or precache entry is added, and nothing stored is read or rewritten.
//     MIGRATION COST: none.
// v514 - GUIDED PATH FROM THE WELCOME MODAL.
//     The first-visit welcome becomes a short guided path for a reader who
//     wants help: set your location (/find, back to the homepage band), see who
//     represents you, open your rooms on /voice, and an optional stance in the
//     studio that brings them back to /voice. A small "Show me the next step"
//     control on the homepage and /voice re-enters it. first-visit-coach.js is
//     precached and changed, so the shell moves one version. The path's step
//     is one sessionStorage key for the visit; no location key, stance or other
//     stored reader state is read or rewritten, so nothing is migrated.
//     MIGRATION COST: none.
// v515 - GUIDED PATH: BALLOT WORKSHOP AND ALIGNMENT TOOL.
//     After the optional stance, the guided path's docked card offers "Build
//     your ballot" (the existing /ballot workshop, or Skip for now) and then
//     "See how you align" (the homepage's existing alignment panel, or I'm
//     done). No route is added. first-visit-coach.js is precached and changed,
//     so the shell moves one version. The path's step is still the one
//     sessionStorage key; nothing stored is read or rewritten.
//     MIGRATION COST: none.
// v516 - THE VERIFIED LINE ON EVERY VOICED BOARD.
//     A reader the server calls vendor-verified for THIS seat now sees one line
//     in the locked line's place: "You’re verified for this seat. You can post
//     and vote here." Everyone else still sees the locked line. The gate is
//     unchanged and server-side; no route, board, seat or precache entry is
//     added. district-composer.js is precached and changed, so the shell moves
//     one version. Nothing stored is read or rewritten.
//     MIGRATION COST: none.
// v517 - EVERY EXISTING BOARD TAKES A VOICE.
//     The boards that were read-only (other states' governors, the read-only
//     U.S. House boards, and the whole-state and uncontested State House and
//     State Senate boards) join the composer's three lists, so each takes a
//     comment and a poll vote on the unchanged gate: signed in AND a
//     vendor-verified residency row for THAT exact seat. A verified resident
//     sees "You’re verified for this seat. You can post and vote here."; every
//     other reader sees the locked line. No route, splat or precache entry is
//     added. district-board.js, district-composer.js and district-poll.js are
//     precached and changed, so the shell moves one version.
//     MIGRATION: 20261203000000_dd_districts_every_existing_board_seat — one
//     dd_districts row per newly voiced seat (1841), nothing else seeded:
//     Governors (38):
//       al-gov, ak-gov, az-gov, ar-gov, ca-gov, co-gov, ct-gov, fl-gov, ga-gov,
//       hi-gov, id-gov, il-gov, ia-gov, ks-gov, me-gov, md-gov, ma-gov, mi-gov,
//       mn-gov, ms-gov, mt-gov, ne-gov, nv-gov, nh-gov, nm-gov, ny-gov, oh-gov,
//       ok-gov, or-gov, pa-gov, ri-gov, sc-gov, sd-gov, tn-gov, tx-gov, vt-gov,
//       wi-gov, wy-gov.
//     U.S. House (83):
//       ar-house-2, ca-house-2, ca-house-17, ca-house-18, ca-house-33,
//       ca-house-36, ca-house-39, ca-house-42, ca-house-43, co-house-1,
//       co-house-2, co-house-4, ct-house-3, ct-house-4, de-house-1, fl-house-10,
//       fl-house-13, fl-house-19, fl-house-21, il-house-3, il-house-8,
//       il-house-9, il-house-12, ky-house-1, ky-house-2, la-house-1, la-house-4,
//       me-house-1, me-house-2, md-house-1, md-house-5, md-house-8, ma-house-1,
//       ma-house-2, ma-house-4, ma-house-5, ma-house-6, ma-house-7, mi-house-5,
//       mi-house-6, mi-house-9, mi-house-12, mn-house-2, mn-house-5, mn-house-6,
//       mo-house-6, mo-house-8, ne-house-2, nj-house-5, nj-house-6, ny-house-2,
//       ny-house-3, ny-house-5, ny-house-8, ny-house-10, ny-house-12,
//       ny-house-14, ny-house-15, ny-house-17, ny-house-21, nc-house-5,
//       oh-house-1, oh-house-4, ok-house-1, ok-house-4, pa-house-1, pa-house-2,
//       pa-house-12, pa-house-15, sc-house-1, sc-house-6, tx-house-2,
//       tx-house-19, tx-house-21, tx-house-25, tx-house-30, tx-house-36,
//       va-house-3, wa-house-2, wa-house-3, wa-house-7, wa-house-9, wi-house-1.
//     State House and State Senate (1720, every board key
//     <code>-statehouse-* / <code>-statesenate-* in the migration), by state:
//       ak 40H/20S, co 58H/31S, id 70H/35S, me 151H/35S, mi 102H/36S,
//       mn 123H/59S, ms 120H/51S, mt 100H/50S, ne 0H/49S, nv 42H/21S,
//       ri 74H/38S, sd 70H/35S, tn 97H/33S, vt 150H/30S.
//     No location key or other stored reader state is read or rewritten, so
//     nothing on the device is migrated.
//     MIGRATION COST: none.
// v518 - DISTRICT VOICE IS OPEN, NOT UTAH FIRST.
//     The first-visit welcome no longer says state legislative boards are live
//     in Utah first or that other states will be added over time; since v517
//     every existing board takes a voice. In its place, under the District
//     Voice point and on the guided path's rooms step and end card, one line:
//     "District Voice is open for the seats PolitiDex already has. Anyone can
//     read a board. Only a verified resident of that seat gets a voice that
//     counts." The homepage card and the /voice header carried no Utah-first
//     copy and are unchanged. No route, gate or composer change.
//     first-visit-coach.js is precached and changed, so the shell moves one
//     version. No location key or other stored reader state is read or
//     rewritten, so nothing is migrated.
//     MIGRATION COST: none.
// v519 - ONE NEXT STEP UNDER THE LOCKED LINE.
//     On every board with a composer, the locked line is now followed directly
//     by one control. A signed-in reader the server calls unverified for this
//     seat sees "Prove you live here", which starts the existing residency
//     check for this exact seat (the button moved up from under the form). A
//     signed-out reader sees "Sign in to prove you live here", carrying the
//     board as PDXReturn's join intent so sign-in comes back to it. A verified
//     reader sees neither; the verified line and the locked line are unchanged.
//     No route, gate, endpoint or membership cap change. district-composer.js
//     is precached and changed, so the shell moves one version. Nothing stored
//     is read or rewritten.
//     MIGRATION COST: none.
// v520 - THE GUIDED PATH THROUGH BALLOT AND ALIGNMENT, SAID PLAINLY.
//     Steps 4 and 5 of the first-visit path keep their place after stances
//     and their controls, and now say what each tool does. Step 4 "Build your
//     ballot": "See the people who hold your seats and pick who you want on
//     your ballot." Step 5 is retitled "See where you line up": "Compare your
//     stances to the people on your ballot." A reader with ballot picks or an
//     alignment already on this device still gets the step, with one more
//     line saying they can update it; the coach only reads those two stores.
//     The welcome and steps 1-3 are unchanged. No route or gate is added.
//     first-visit-coach.js is precached and changed, so the shell moves one
//     version. Nothing stored is read into a new key or rewritten.
//     MIGRATION COST: none.
// v521 - WHERE THIS CONFLICTS, IN THE ISSUE DRAWER.
//     For a reader with saved stances, the issue drawer now prints one short
//     section, "Where this conflicts", after the related-issues lines and
//     before the vote rows. It lists the related-issue pairs the map already
//     has (the open issue with each related issue the drawer lists) where the
//     person's stated position or one-way record runs the other way from the
//     reader's stance on either issue: both names, the person's side, the
//     reader's side, one line each. No conflict reads "No conflicts with your
//     stances on these issues."; no saved stances, no section. The map is not
//     changed and nothing is written. related-issues.js and consistency.js are
//     precached and changed, so the shell moves one version. No route or gate.
//     No location key or other stored reader state is written or rewritten, so
//     nothing is migrated.
//     MIGRATION COST: none.
// v522 - WHERE THIS CONFLICTS ON THE PERSON, ISSUE AND BALLOT PAGES.
//     person.html, issue.html and ballot.html now load the stance reader
//     (stance-sides.js) and its two stores (my-stances.js, your-file.js), the
//     same three the homepage loads, so the issue drawer's "Where this
//     conflicts" section appears there under the homepage's rules and wording.
//     Because the stores are real on those pages, two existing homepage
//     behaviours now reach them too: the person file shows the reader's stance
//     beside the record, and the ballot desk lists and ranks on the reader's
//     saved stances (and copies them into the alignment tool, as the homepage
//     does). my-stances.js is added to the precache; your-file.js stays out of
//     it on purpose, as before, and loads from the network. The three documents
//     changed, so the shell moves one version. No route or gate.
//     No location key or other stored reader state is rewritten, so nothing is
//     migrated.
//     MIGRATION COST: none.
// v523 - CROSS-TOPIC PAIRS IN THE RELATED-ISSUES MAP.
//     Fourteen pairs join the one map (related-issues.js MAP), each between
//     two issue keys the register and the map already hold, listed both ways:
//     Keep Public Lands Public and Local Land Control with Build More Housing;
//     Build More Housing with permitting reform and with regulation; domestic
//     energy production, energy independence, data-center power and climate
//     action with the cost of living; energy production with economic growth;
//     legal immigration and pathways to citizenship with workers and with
//     farmers and rural communities; border enforcement with cutting federal
//     spending. The drawer's related-issues lines and "Where this conflicts"
//     read them through the existing code; nothing else changed. No issue is
//     added. related-issues.js is precached and changed, so the shell moves
//     one version; the precache list is unchanged. No location key or other
//     stored reader state is written or rewritten, so nothing is migrated.
//     MIGRATION COST: none.
// v524 - SHOW N MORE IN THE ISSUE DRAWER.
//     A drawer with more than four related-issues lines shows the first four
//     and a "Show N more" button at the bottom of that block; a "Where this
//     conflicts" section with more than three lines shows the first three the
//     same way. The button opens the rest and, pressed again ("Show fewer"),
//     closes them. Every line is still in the markup, in the same order and
//     words; four or fewer (three or fewer) print no button, and the
//     no-conflicts line never collapses. related-issues.js carries the
//     button's look itself; consistency.js is unchanged. related-issues.js is
//     precached and changed, so the shell moves one version; the precache
//     list is unchanged. No route or gate. No location key or other stored
//     reader state is written or rewritten, so nothing is migrated.
//     MIGRATION COST: none.
// v525 - THE AIPAC TRACKER LINE ON EVERY PERSON PROFILE.
//     Under the letterhead chip row, every profile now shows a text-only
//     "AIPAC Tracker" link and one line quoting that outside tracker:
//     "Accepted $X (AIPAC Tracker)", "Has not accepted funds (AIPAC Tracker)"
//     or "No data on AIPAC Tracker". The link opens the person's page on
//     trackaipac.com when one is known, else the tracker's search. The table
//     is generated by scripts/gen-aipac-tracker.mjs. The existing AIPAC chip,
//     its states and its no-figure rule are unchanged. pdx-aipac.js,
//     profiles-full.js and finance-lane.css are precached and changed, so the
//     shell moves one version; the precache list is unchanged. No route or
//     gate. No location key or other stored reader state is written or
//     rewritten, so nothing is migrated.
//     MIGRATION COST: none.
// v526 - NEWLY ELECTED STATE LEGISLATORS IN FIVE MORE STATES.
//     cmp-data.js gains one identity row for each of 22 challengers who won a
//     called November 3, 2026 State Senate, State House or State Assembly race
//     in Wisconsin, Illinois, North Carolina, Georgia and Florida, on a seat
//     whose board already exists (candidate: true, so no seat lookup names one
//     as a sitting member). Their campaign-claim stated positions live in
//     politician-stances-ext.js, a runtime entry. cmp-data.js is precached and
//     changed, so the shell moves one version; the precache list is unchanged.
//     No route or gate. No location key or other stored reader state is
//     written or rewritten, so nothing is migrated.
//     MIGRATION COST: none.
// v527 - NEWLY ELECTED STATE LEGISLATORS IN NEW YORK, OHIO, PENNSYLVANIA AND TEXAS.
//     cmp-data.js gains one identity row for each of 19 challengers who won a
//     called November 3, 2026 State Senate, State House or State Assembly race
//     in New York, Ohio, Pennsylvania and Texas, on a seat whose board already
//     exists (candidate: true, so no seat lookup names one as a sitting member).
//     Their campaign-claim stated positions live in politician-stances-ext.js, a
//     runtime entry. cmp-data.js is precached and changed, so the shell moves one
//     version; the precache list is unchanged. No route or gate. No location key
//     or other stored reader state is written or rewritten, so nothing is
//     migrated.
//     MIGRATION COST: none.
// v528 - PIPELINE RECEIPTS IN THE EVIDENCE LOCKER.
//     spotlight-cards-data.js (a runtime entry) now fetches
//     /api/evidence-locker/items once and folds the finished, high-confidence
//     items the raw-ingest cron writes (clear position, confidence >= 0.8,
//     campaign/official page) into SPOTLIGHT_DATA, so they pass the same
//     admission gate and render on the same cards as every other receipt.
//     evidence-locker.js gains a listener that rebuilds an already-built
//     library when they land; it is precached and changed, so the shell moves
//     one version; the precache list is unchanged. The new /api/ route is
//     network-only like every /api/* request. No stored reader state is
//     written or rewritten, so nothing is migrated.
//     MIGRATION COST: none.
// v529 - EVIDENCE LOCKER ITEMS ON THE PERSON PROFILE.
//     profile-locker.js (new; loaded by stance-tree.js on the person document,
//     so person.html is unchanged) fetches /api/evidence-locker/items once
//     on the person document and folds that person's finished items into the
//     evidence the profile already reads, so they appear in the Evidence tab
//     (Connected Evidence now prints a pipeline item's excerpt and position),
//     Key Issue Stances and In the Spotlight; 🌳 All Issues by Topic prints them
//     as source lines under the matching leaf (and in a foot for issues with no
//     leaf), and ⚖️ Word vs Action lists those on a stated or related issue,
//     outside its arithmetic (word-action.js and profiles-full.js are untouched —
//     their public renderers are wrapped). stance-tree.js and stance-tree.css
//     are precached and changed, so the shell moves one version;
//     the precache list is unchanged.
//     profile-locker.js is a runtime entry on purpose: everything it does needs
//     the network, and every caller is guarded, so a profile without it renders
//     as it did before. A person the endpoint returns nothing for renders as
//     before. No location key or other stored reader state is written or
//     rewritten, so nothing is migrated.
//     MIGRATION COST: none.
// v530 - WHERE A LOCKER ITEM CONFLICTS WITH THE VOTING RECORD.
//     profile-locker.js (the person-profile script, a runtime entry) now
//     prints one short "Where this conflicts" line under a Locker item when the
//     person's voting record on the same issue — or, where that issue has no
//     one-way record, on a related issue — runs the other way from the item's
//     position: "On [issue], their record runs against this statement." It
//     appears in the Evidence tab card, the 🌳 All Issues by Topic leaf line and
//     the ⚖️ Word vs Action Locker list. No record, or a record that agrees,
//     prints nothing. The record's way is read through PDXRelatedIssues.recordOf
//     (the shared record-direction index); nothing enters any score. The
//     profile script changed, so the shell moves one version; the precache list
//     is unchanged. No route or gate. No stored reader state is written or
//     rewritten, so nothing is migrated.
//     MIGRATION COST: none.
// v531 - WEAK SIGNALS AND TOPIC MENTIONS FROM THE EVIDENCE LOCKER.
//     profile-locker.js (the person-profile script, a runtime entry) reads each
//     Locker item at a strength: >= 0.8 with a clear position is unchanged; a
//     clear position at 0.3-0.79 prints in the same line or card with a "Weak
//     signal" badge; below 0.3, or no clear position with an excerpt, prints a
//     "Mentions this topic" line marked as not a stance. They appear in the
//     Evidence tab (a short section after Connected Evidence), the 🌳 topic
//     tree and the ⚖️ Word vs Action Locker list. Weaker items are kept out of
//     SPOTLIGHT_DATA, so no count, card or score elsewhere moves. The profile
//     script changed, so the shell moves one version; the precache list is
//     unchanged. No route or gate. No stored reader state is written or
//     rewritten, so nothing is migrated.
//     MIGRATION COST: none.
// v532 - LOCKER ITEMS AS PLEDGE EVIDENCE; MORE STATED POSITIONS AT THE TOP.
//     profile-locker.js (the person-profile script, a runtime entry): when a
//     strong or weak Locker item is on the same issue as an open pledge, the
//     pledge row in "What the record can't test yet" and Word vs Action's gap
//     list prints the excerpt, link and attribution in place of the "Open gap /
//     no sourced outcome" copy (a weak-only match keeps a light gap note); the
//     Promise Tracker row, the topic-tree leaf line, the pledge's Evidence tab
//     card and the Word vs Action Locker list all name it as the pledge's
//     evidence. word-action.js + word-action.css (precached): on the word-first
//     letterhead a stated position whose card has no link is cited by a strong
//     Locker item on the same issue and side (that item's own link), so it is
//     listed up to the same cap; a position cited nowhere is still never a row
//     and is named in the "more in the topic tree" count instead. "See all
//     positions" sits directly under the rows with stronger contrast. No count,
//     figure or score moves. A person with no Locker items, and a pledge with
//     no match, render as before. Precached shell files changed, so the shell
//     moves one version; the precache list is unchanged. No location key or
//     other stored reader state is written or rewritten, so nothing is migrated.
//     MIGRATION COST: none.
// v533 - LOCKER EVIDENCE PROMOTED TO VISIBLE STANCES.
//     profile-locker.js (the person-profile script, a runtime entry): on an
//     issue with NO hand-curated stance, directional Evidence Locker evidence
//     (never a mention) fills the Stated stance slot as a "Said: Supports /
//     Opposes" line, marked pipeline-sourced. One weak item reads as a weak
//     stance ("Weak signal"); one strong item or three weak items on the same
//     side read as a stronger one ("Stronger signal"). An even split promotes
//     nothing. The line shows in All Issues by Topic, the Evidence tab (the
//     issue card's Stated stance lane, or a short block when there is no card)
//     and Word vs Action. word-action.js + word-action.css (precached): the
//     word-first letterhead's "Said" rows gain the same promoted stances after
//     every curated row, with a pipeline tag and a strength chip. Curated
//     stances are never overwritten; nothing enters a count, figure or score.
//     Precached shell files changed, so the shell moves one version; the
//     precache list is unchanged. No stored reader state is written or
//     rewritten, so nothing is migrated.
//     MIGRATION COST: none.
// v534 - SUNLIGHT GOVERNANCE IN DISTRICT VOICE.
//     district-composer.js (precached) lazy-loads sunlight-voice.js (a new
//     runtime entry, not precached) on Utah district boards only. The panel
//     lets a verified resident of the seat comment on the Utah PSC rate-case
//     entry, signal support for its narrow ask, and ask the seat's sitting
//     member for a public position (yes / no / abstain); it also prints a
//     district engagement view (counts only) and a PSC filing update note. It
//     reads and writes /api/sunlight-voice behind District Voice's unchanged
//     residency gate. A precached shell file changed, so the shell moves one
//     version; the precache list is unchanged. No location key or other
//     stored reader state is written or rewritten, so nothing is migrated.
//     MIGRATION COST: none.
// v535 - PROMOTED LOCKER STANCES ON EVERY STANCE SURFACE.
//     stance-tree.js (precached): All Issues by Topic now files every issue with
//     a promoted Evidence Locker stance as a real leaf under its topic (keys
//     with no topic stay in the Locker section), with a pipeline-marked Said
//     slot, and the tree header counts those leaves and stated positions.
//     profile-locker.js (the person-profile script, a runtime entry): the Evidence tab card a promoted stance
//     fills drops its "Stance not yet written" badge, and the top section's
//     promoted rows are re-skinned to the same shared "Said:" line every other
//     surface prints (word-action.js itself is unchanged), so the wording and
//     strength label match everywhere. app.css (precached): the badge's
//     pipeline-sourced replacement. Curated stances still win; mentions
//     never promote; no cron, scorer or Sunlight Governance change. Precached
//     shell files changed, so the shell moves one version; the precache list is
//     unchanged. No stored reader state is written, so nothing is migrated.
//     MIGRATION COST: none.
// v536 - SUNLIGHT GOVERNANCE EVIDENCE LAYER.
//     sunlight-entries.js (a runtime entry) gains a "Filed vs. Ordered" pair for
//     the Utah PSC rate case (the utility's June 28, 2024 application and the
//     PSC's April 25, 2025 order, each by title, date and public PSC link) and
//     a manual "Public filings since the order" list that starts empty;
//     sunlight.html prints both and loads the entry to repaint the note.
//     sunlight-voice.js (a runtime entry) prints the same section in the
//     District Voice panel on Utah boards. The entry and panel scripts changed,
//     so the shell moves one version; the precache list is unchanged.
//     No location key or other stored reader state is written or rewritten,
//     so nothing is migrated.
//     MIGRATION COST: none.
// v537 - USA VOICE, THE ONE NATIONAL BOARD.
//     /usa (usa.html, new) carries the same room, chat and poll tools as the
//     district boards on one national seat ("usa"), painted by usa-voice.js
//     (new) against the same endpoints and the same Didit start. Both are new
//     precache entries, and /usa gets its own offline fallback. index.html
//     gains a USA Voice card, voice.html the board switcher, and
//     voter-hub-location.js / pdx-return.js admit /usa as a return address.
//     Precached shell files changed, so the shell moves one version.
//     No location key or other stored reader state is written or rewritten,
//     so nothing is migrated.
//     MIGRATION COST: none.
// v538 - SUNLIGHT AS A VISUAL EXPLAINER.
//     sunlight.html (the /sunlight shell, served fresh) is re-laid out as a
//     visual explainer: a plain-language summary opens the page, the Utah PSC
//     rate case reads as three steps (asked / ordered / stayed confidential),
//     three large labelled figures sit above the full decision list, each
//     confidential quote is led by a plain-English label, and the ask closes
//     the entry as a call to action. No fact, figure, document link or page
//     number changed; sunlight-entries.js and sunlight-voice.js are unchanged.
//     The sunlight shell changed, so the shell moves one version; the precache
//     list is unchanged. No stored reader state is written or rewritten, so
//     nothing is migrated.
//     MIGRATION COST: none.
// v539 - ONE STANCE STORE, THREE PURE READERS.
//     consistency.js (precached) gains PDXConsistency.statedStance /
//     statedStances: the one reader of the stance store - curated stated
//     positions and promoted Evidence Locker stances - returning one entry per
//     issue (side, signal, source note) or nothing. The issue drawer's stance
//     slot now prints that entry (a promoted Locker stance no longer reads as
//     "no stated position" there). word-action.js + word-action.css
//     (precached): the person-file "Said" list reads the same entries, and
//     Word vs Action gains a "Stated positions on file" list built from them,
//     its rows wearing the same topic colours as the person-file list and All
//     Issues by Topic. profile-locker.js (runtime) stops printing its own copy
//     of the promoted list under Word vs Action and tints its statement lines.
//     The store itself, every score, verdict, count and route are unchanged.
//     Precached scripts that read the store changed, so the shell moves one
//     version; the precache list is unchanged. No location key or other
//     stored reader state is written or rewritten, so nothing is migrated.
//     MIGRATION COST: none.
// v540 - THE ISSUE DRAWER TELLS A SOURCED STORY.
//     consistency.js (precached): the issue drawer now runs in one order. A
//     header row holds the issue title, the stated position (the stance
//     store's entry, with its Supports / Opposes, Stronger signal and
//     Pipeline-sourced chips) and the record verdict, or "No pattern yet".
//     Under it, the issue in one sentence (the register's own line), then
//     position and connections: the stance signal, the related-issues lines
//     and "Where this conflicts" in its existing place. Then the evidence
//     behind the stance - one block per linked source on the stance card or
//     matching Evidence Locker item, summary then link, omitted when there is
//     none - and then the formal record, unchanged. The full-width "Share
//     this" bar became a small icon in the header's corner and a quiet text
//     button at the foot. The related-issues map, the conflicts rules, the
//     stance reader, the Locker data and every stance record are unchanged.
//     No route, gate or issue key. A precached shell file changed, so the
//     shell moves one version; the precache list is unchanged.
//     No location key or other stored reader state is written or
//     rewritten, so nothing is migrated.
//     MIGRATION COST: none.
// v541 - THE DRAWER HEADER SAYS "CAMPAIGN POSITION", AND ONE STANCE IS LOCKED.
//     consistency.js (precached): the issue drawer's header chip now reads
//     "Campaign position: Supports / Opposes" instead of "Says:" / "Said:",
//     because most stances rest on a single source or a pipeline read. The
//     Stronger signal and Pipeline-sourced chips are unchanged, and every
//     other surface keeps its wording. The evidence section also reads the
//     locked stance-record schema (a source's `link` and `type`).
//     profile-locker.js gains an optional lead word for that one line.
//     politician-stances-ext.js (runtime-cached, not precached) carries the
//     first stance in the locked schema: James Talarico on Tackle the Cost
//     of Living (support, two sources, status active). Every other stance is
//     unchanged. No route, gate or issue key. A precached shell file changed,
//     so the shell moves one version; the precache list is unchanged.
//     No location key or other stored reader state is written or
//     rewritten, so nothing is migrated.
//     MIGRATION COST: none.
// v542 - THE DRAWER HEADER CHIP READS "STATED:" AGAIN, MORE FIRMLY.
//     consistency.js (precached): the issue drawer's header chip now reads
//     "Stated: Supports / Opposes", reverting v541's softer "Campaign
//     position:" so the main claim stays accountable. The Stronger signal and
//     Pipeline-sourced chips, the evidence section, Talarico's cost-of-living
//     record and every other surface are unchanged. No route, gate or issue
//     key. A precached shell file changed, so the shell moves one version;
//     the precache list is unchanged. No location key or other stored reader
//     state is written or rewritten, so nothing is migrated.
//     MIGRATION COST: none.
// v543 - SUNLIGHT SPLITS INTO A BIG-PICTURE HOME AND A ROCKY MOUNTAIN POWER PAGE.
//     sunlight.html (the /sunlight document, served fresh, not precached) is
//     now a short visual home: the full-public-ledger idea in plain language,
//     symbols, a picture example, one before/after and one bar graph, and a
//     link to the first working example. The rate-case detail moved, unchanged,
//     to sunlight-rocky-mountain-power.html at /sunlight/rocky-mountain-power
//     (new, served fresh, not precached; netlify.toml rewrites the address).
//     sunlight-entries.js and the District Voice panel's entry link point at
//     the new address, and old /sunlight#rmp-... links forward there.
//     index.html (precached as '/') gains a Sunlight Governance row in the
//     main menu, the mobile menu and the footer. A precached shell file
//     changed, so the shell moves one version; the precache list is unchanged.
//     No location key or other stored reader state is written or rewritten,
//     so nothing is migrated.
//     MIGRATION COST: none.
// v545 - A PERSON FILE PAINTS ONCE, AS THE RIGHT PERSON.
//     The provisional first paint on /p/<pid> is gone. profiles-full.js
//     (precached) no longer mounts the file early off the bundled roster row
//     and repaints it when the full document lands, and its loading shell no
//     longer repeats the arrival header with a "Loading the latest roster…"
//     line — the wait is a plain spinner and the file paints once.
//     person-file.js (precached) drops the skeleton builder that fed it, and
//     firebase-boot.js (precached) no longer shows the floating roster-loading
//     pill on the person document (the error pill and its Retry are kept).
//     It also stops the lightweight roster index from overwriting a full
//     document that already landed, so a painted file keeps its record.
//     pdx-perf.js (precached) drops the two stage names only that early paint
//     ever marked. Profile content, routes and data are unchanged. Precached scripts
//     changed, so the shell moves one version; the precache list is
//     unchanged. Nothing stored is written or rewritten.
//     MIGRATION COST: none.
// v544 - THE SEARCH AND THE OVERLAYS STAY SMOOTH ON A PHONE.
//     all-seeing-eye.js (runtime-cached, not precached): on a touch screen
//     only, a short one-line query no longer forces a layout measurement on
//     each keystroke, focus paints the panel one frame after the caret, a
//     background repaint waits until the reader stops touching or flinging
//     the pane, the pane's height is capped to the visible screen above the
//     keyboard, and a tap on plain page background closes the panel. Search
//     results, their order and the data they read are unchanged, and so are
//     Direction Match and every formal tier. index.html
//     (precached as '/') sets the eye's field to 16px on touch screens, so iOS
//     no longer zooms the page on focus, and adds tap hints. mobile-polish.css
//     (precached) removes the backdrop blur behind five full-screen overlays
//     on phones and adds tap hints to the drawer and the search results.
//     Desktop is unchanged. A precached shell file changed, so the shell
//     moves one version; the precache list is unchanged. No location key or
//     other stored reader state is written or rewritten, so nothing is
//     migrated.
//     MIGRATION COST: none.
// v546 - THE RELATED ISSUES LIST, COLLAPSED. related-issues.js (precached) no
//     longer repeats the same issues in successive groups on the person file:
//     an issue printed once is not printed again further down, and a group
//     with nothing new is dropped. The map, the line wording, the drawers and
//     every other section are unchanged. A precached shell file changed, so
//     the shell moves one version; the precache list is unchanged.
//     MIGRATION COST: none.
// v547 - "RECORD" READS "VOTING RECORD". related-issues.js, profile-locker.js,
//     consistency.js, alignment-tool.js and person-file.css (precached) now say
//     "voting record runs with / against" (and "their voting record runs ...
//     it / this statement") wherever a short label used bare "record" for a
//     politician's votes. Same meaning, layout and logic; no score or data
//     moves. A precached shell file changed, so the shell moves one version;
//     the precache list is unchanged.
//     MIGRATION COST: none.
// v548 - SECTION 219 OF THE FY2027 NDAA, STATED. politician-stances-core.js
//     (precached) carries sourced stances on Section 219 of H.R. 8800 (the
//     United States-Israel Defense Technology Cooperation Initiative, formerly
//     Section 224) for Thomas Massie, Ro Khanna, Alexandria Ocasio-Cortez,
//     Bernie Sanders, Don Davis and Kirsten Gillibrand, filed on the existing
//     Support for Israel key; politician-stances-ext.js (runtime-cached) adds
//     Ted Budd, Ronny Jackson and Marlin Stutzman. No issue key, related pair,
//     route or gate is added, and no other card is edited. A precached shell
//     file changed, so the shell moves one version; the precache list is
//     unchanged. No location key or other stored reader state is written or
//     rewritten, so nothing is migrated.
//     MIGRATION COST: none.
// v549 - FY2027 NDAA MILITARY RIGHT TO REPAIR, STATED. politician-stances-core.js
//     (precached) carries a sourced stance for Elizabeth Warren on the
//     technical-data rights language of the FY2027 NDAA (Section 861 of
//     H.R. 8800; Section 804 of S. 4784), filed on the existing Peace Through
//     Strength key; politician-stances-ext.js (runtime-cached) adds Tim Sheehy,
//     Maggie Goodlander and Pat Harrigan. No issue key, related pair, route or
//     gate is added, and no other card is edited. A precached shell file
//     changed, so the shell moves one version; the precache list is unchanged.
//     No location key or other stored reader state is written or rewritten, so
//     nothing is migrated.
//     MIGRATION COST: none.
// v550 - FY2027 NDAA SECTION 815 AND CHINA TECHNOLOGY, STATED.
//     politician-stances-core.js (precached) carries sourced stances for
//     Elizabeth Warren, Josh Hawley, Mike Lee and Rick Scott on Section 815 of
//     S. 4784 (limitations relating to capital distributions for defense
//     contractors), filed on the existing Corporate Accountability key;
//     politician-stances-ext.js (runtime-cached) adds the same for Jack Reed, and
//     a card for Pat Harrigan on the Chinese optical-fiber ban (H.R. 8800
//     Section 1814; S. 4784 Section 846) on the existing Peace Through Strength
//     key. No issue key, related pair, route or gate is added, and no other card
//     is edited. A precached shell file changed, so the shell moves one version;
//     the precache list is unchanged. No location key or other stored reader
//     state is written or rewritten, so nothing is migrated.
//     MIGRATION COST: none.
// v551 - STRONGEST LOCKER CLAIMS MATCHED TO A FORMAL RECORD.
//     profile-locker.js adds a narrow formal-record matcher: a strong Evidence
//     Locker claim on healthcare_costs or cost_living, from a short starting
//     list of members, that names a measure (bill number or title) the
//     member's own substantive act on that measure answers under the same
//     issue key is marked verified for the formal-record layer.
//     word-action.js (precached) counts a verified claim as one tested
//     position, scored against the matched acts only, and repaints on the new
//     'pdx-locker-verified' event. Claims with no match stay stated positions
//     and never move the figure. No issue key, route or gate is added. A
//     precached shell file changed, so the shell moves one version; the
//     precache list is unchanged. No location key or other stored reader
//     state is written or rewritten, so nothing is migrated.
//     MIGRATION COST: none.
// v552 - NEWLY ELECTED STATE LEGISLATORS, GAP FILL; HOMEPAGE STRIP REGENERATED.
//     politician-stances-ext.js (runtime-cached) appends 40 further campaign
//     claims for 17 newly elected state legislators who held fewer than five
//     stated positions, each quoted from the campaign page their wave record
//     names and filed on an existing, mapped issue key. Rose Lounsbury now
//     clears the homepage showcase's cutoff, so scripts/gen-hero-showcase.mjs
//     was re-run: index.html's static "Read a record" strip and
//     hero-showcase-data.js name her in place of Rashida Tlaib. A precached
//     shell file changed, so the shell moves one version; the precache list is
//     unchanged. No roster row, board, issue key, related pair, route or gate
//     is added. No location key or other stored reader state is written or
//     rewritten, so nothing is migrated.
//     MIGRATION COST: none.
// v553 - NEWLY ELECTED STATE LEGISLATORS IN ARIZONA, CALIFORNIA AND WASHINGTON.
//     cmp-data.js (precached) gains one identity row each for five November 3,
//     2026 winners who unseated a sitting member on a seat whose district board
//     already exists: one Arizona Senate, three California Assembly and one
//     Washington House member, the last states with boards and uncovered
//     winners. Each has a published race call and a readable campaign page;
//     politician-stances-ext.js (runtime-cached) files their stated positions
//     as campaign claims on existing, mapped issue keys, and sitemap.xml lists
//     their person pages. A precached shell file changed, so the shell moves one
//     version; the precache list and the precached stance chunk are unchanged.
//     No board, issue key, related pair, route or gate is added.
//     No location key or other stored reader state is written or rewritten,
//     so nothing is migrated.
//     MIGRATION COST: none.
// v554 - BILL MATCHES AND STANCE-SCORER READS ON THREE DIRECTIONAL KEYS, ON THE
//     PERSON FILE. person-bills.js (precached) now also loads
//     person-directional-keys.js (runtime, not precached), which adds one
//     section at the end of the Explore by topic stage for a person listed in
//     person-directional-keys.json (data, not precached; written by
//     scripts/gen-person-directional-keys.mjs): the bills the bill finder
//     matched to Offensive Arms Sales to Israel, Further U.S. Aid to Ukraine or
//     Congress Must Authorize Hostilities with Iran in that person's sources
//     (bill, key, confidence, a short quote, the source), and the stance
//     scorer's read on those keys. A person with no row gets no section. No
//     other key is shown, and no score, rank or Direction Match is added.
//     person.html and the precache list are unchanged; a precached file
//     changed, so the shell moves one version. No location key or other stored
//     reader state is written or rewritten, so nothing is migrated.
//     MIGRATION COST: none.
// v555 - THE TRUMP–MASSIE CONTRAST, CITED, ON EXISTING ISSUE KEYS.
//     politician-stances-core.js (precached) appends cited cards for Donald
//     Trump and Thomas Massie on spending and omnibus bills, FISA Section 702,
//     COVID spending and the CARES Act, bump stocks, corporate lending,
//     tariffs, the IRS and pandemic mandates: House Clerk roll calls for
//     Massie; signed public laws, executive orders, a Federal Register rule
//     and dated statements for Trump. Every card sits on an existing key;
//     cards on keys a person already held are appended, so no stated position
//     changes. related-issues.js (precached) gains one symmetric pair —
//     Privacy & Big-Tech Accountability / Congressional Oversight — and, for
//     an office that casts no roll calls, prints the drawer's own formal-act
//     tally as the record part instead of "no record". exec-action-data.js
//     (generated from db/exec-action-seed.json) gains five presidential
//     actions on those keys — Public Laws 115-118 and 119-87 on Section 702,
//     the 2018 bump-stock memorandum, Executive Orders 14206 and 14214 —
//     written to the database by the forward seed wave 14 migration. Massie's
//     longer record moves him up the homepage "Read a record" strip, so
//     scripts/gen-hero-showcase.mjs was re-run (index.html, precached as '/',
//     and hero-showcase-data.js). The precache list is unchanged; a precached
//     file changed, so the shell moves one version. No issue key, route or
//     gate is added. No location key or other stored reader state is written
//     or rewritten, so nothing is migrated.
//     MIGRATION COST: none.
// v556 - PERSON PAGE POLISH: NO LOADING FLASH, CHIPS THAT LAND WHERE THEY SAY.
//     profiles-full.js (precached): on /p/<pid> the full-document wait no
//     longer raises the dimmed spinner dialog over the arrival header, so the
//     header gives way straight to the file; and a section jump re-measures
//     its target once the smooth scroll settles, so the Word vs Action chip
//     lands on Word vs Action instead of Related Issues above it.
//     consistency.js (precached): the issue drawer header leads with the
//     stated position (Supports / Opposes) as its largest line, adds a
//     "Formal record · N acts on file" jump to the record section, and sets
//     "No side published on this subject" as a quiet note after both.
//     pdx-aipac.js (precached): the "No AIPAC file on hand" chip opens its own
//     short explanation in place, in its existing words, instead of jumping
//     to the money section. The precache list is unchanged; precached files
//     changed, so the shell moves one version. No route, gate or issue key is
//     added. No location key or other stored reader state is written or
//     rewritten, so nothing is migrated.
//     MIGRATION COST: none.
// v557 - COMPARISON BAR. A reader now builds a short comparison set (up to
//     four) from any card's ⚖️ Compare button and jumps to it from a sticky bar
//     under the top nav: two people open the existing side-by-side, three or
//     four open a condensed summary with a "View with…" drop into any pair.
//     compare-tray.js and compare-tray.css are NEW runtime entries (not
//     precached, like compare-table.js; the precache list is unchanged).
//     compare-table.js (runtime) loads them, so index.html is unchanged;
//     journey.js (precached), issue-compare.js and all-seeing-eye.js route
//     their card Compare buttons
//     into the set instead of opening the table. The compare table, match %,
//     Direction Match, Word vs Action and the drawers are unchanged. No route, gate or issue key
//     is added. No location key or other stored reader state is written or
//     rewritten, so nothing is migrated.
//     MIGRATION COST: none.
// v558 - PERSON PAGE STOPS PRINTING ITS OWN CSS. A comment in person.html's
//     <style> spelled out the opening body tag, and share-preview.ts injects
//     the crawl header after the first match of that tag. The header landed
//     inside the comment, its own </style> closed the style element, and the
//     rest of the comment plus a body{} rule rendered as text under "Open the
//     full file" on every /p/<pid>. The comment no longer spells the tag (and
//     bill.html's head comment likewise); the injection, the crawl header and
//     the layout are unchanged. person.html and bill.html are precached, so the
//     shell is bumped.
//     MIGRATION COST: none.
// v559 - FIRST-VISIT STEPS ARE CARDS YOU CAN TAP. The "Here's how it works"
//     welcome keeps its three points and their wording, and each is now a
//     tappable card (number, line, chevron) with larger numbers, more room and
//     a gold accent on step 1, the one the reader is about to take. Step 1 goes
//     to the finder like "Set my location"; step 2 closes the welcome and
//     focuses the homepage search (the existing /#say-vs-do link elsewhere);
//     step 3 scrolls to the homepage District Voice card, or goes to /voice.
//     Set my location, Got it and Not now are unchanged, the welcome still
//     shows only on a first visit, and the guided path is untouched. No route
//     or gate is added. first-visit-coach.js is precached and changed, so the
//     shell moves.
//     MIGRATION COST: none.
// v560 - ONE TESTED SET FOR WORD VS ACTION. The chip's "X of Y tested", its
//     percentage, the section's "across N tested issues" and the three result
//     buckets now count the same issues: those with a stated position and a
//     formal-record Direction Match verdict. The percentage is taken over that
//     set, one entry per issue, with each row's own verdict. No verdict rule
//     changed. word-action.js and inventory.js are precached and changed, so the
//     shell moves. No location key is touched or migrated.
//     MIGRATION COST: none.
// v561 - THE AIPAC TRACKER CHIP FINDS /tracker/trump. AIPAC Tracker covers
//     Donald Trump on a page of its own, outside the person listing the chip's
//     table is generated from, so his profile read "No data on AIPAC Tracker".
//     Such pages are now recorded, reviewed against the live page, in
//     db/aipac-tracker-pages.json and written into pdx-aipac.js; his chip reads
//     "Accepted $230M+ (AIPAC Tracker)" and links to that page. Nobody placed
//     by the listing changes. pdx-aipac.js is precached and changed, so the
//     shell moves. No location key is touched or migrated.
//     MIGRATION COST: none.
// v562 - THREE ACCOUNTABILITY KEYS, STATED. The issue register (alignment-tool.js,
//     issue-map.js) gains Public Health vs. Chemical Company Liability, Epstein
//     Files Transparency and No New Wars, and related-issues.js pairs each one
//     both ways with existing keys (the cost of living, federal red tape and
//     healthcare access; Transparency & Anti-Corruption; Diplomacy & Restraint,
//     Congress and War Powers and Peace Through Strength). politician-stances-core.js
//     carries one sourced campaign-claim card for Donald Trump on each new key
//     (db/accountability-stances-2026-11.json), after his existing cards, which
//     are unchanged, and hero-showcase-data.js regenerates for his larger
//     stance count (his published figure does not move). No route or gate is
//     added. Precached files changed, so the shell moves; the precache list
//     is unchanged. No location key or other stored reader state is written
//     or rewritten, so nothing is migrated.
//     MIGRATION COST: none.
// v563 - FIVE FAMILY & ECONOMIC FAIRNESS KEYS. The issue register
//     (alignment-tool.js, issue-map.js) gains Affordable Childcare & Family
//     Leave, Corporate Concentration & Antitrust, Wealth Inequality & Tax
//     Fairness, Student Debt & College Access and Paid Sick Leave & Worker
//     Protections, each under a core issue, and related-issues.js pairs each
//     one both ways with existing keys (the cost of living, wages and workers,
//     healthcare access, federal red tape, pro-growth deregulation, housing
//     supply, federal spending and debt, college and trade costs). Keys only:
//     no stance card, no drawer card and no conflicts line is added. No route
//     or gate is added. Precached files changed, so the shell moves; the
//     precache list is unchanged. No location key or other stored reader
//     state is written or rewritten, so nothing is migrated.
//     MIGRATION COST: none.
// v564 - THREE OVERLAPPING KEYS REMOVED. The family & economic fairness keys
//     pass's Affordable Childcare & Family Leave, Corporate Concentration &
//     Antitrust and Paid Sick Leave & Worker Protections overlapped existing
//     keys, so the issue register (alignment-tool.js, issue-map.js) drops them
//     and related-issues.js drops their pairs both ways. Wealth Inequality &
//     Tax Fairness, Student Debt & College Access and every other key stay as
//     they were. None of the three carried a position, so no stance card or
//     drawer line moves. No route or gate is added. Precached files changed,
//     so the shell moves; the precache list is unchanged. No location key or
//     other stored reader state is written or rewritten, so nothing is migrated.
//     MIGRATION COST: none.
// v565 - FIVE CIVIC RULES & SAFETY NET KEYS. The issue register
//     (alignment-tool.js, issue-map.js) gains Redistricting & Gerrymandering,
//     Birthright Citizenship, Medicaid & SNAP Work Requirements, Federal Reserve
//     Independence and Senate Filibuster, each under its core issue, and
//     related-issues.js pairs each both ways with the existing keys whose ground
//     it shares. No position is seeded, so no stance card or drawer line moves.
//     No route or gate is added. Precached files changed, so the shell moves;
//     the precache list is unchanged. No location key or other stored reader
//     state is written or rewritten, so nothing is migrated.
//     MIGRATION COST: none.
// v566 - PROMOTED PIPELINE STANCE CARDS. stance-helpers.js fetches
//     /api/stated-positions once (network-only, like every /api/* request) and
//     merges the promoted Evidence Locker stances into _resolveStanceList /
//     _polPositionMap for issue keys with no curated card; curated cards always
//     win. Word vs Action (word-action.js) and the Alignment Tool
//     (alignment-tool.js) count them like any documented position and tag them
//     "Pipeline-sourced"; consistency.js tags the profile's Says:/Said lines.
//     One read-only route is added (GET /api/stated-positions). Precached files
//     changed, so the shell moves; the precache list is unchanged. The server
//     gains one table, pdx_stated_positions (database migration
//     20261206000000_create_pdx_stated_positions); nothing on the device moves.
//     No location key or other stored reader state is written or rewritten,
//     so nothing is migrated.
//     MIGRATION COST: none.
// v567 - LIVE ISSUE TAGS ON BILL PAGES AND PERSON BILL LISTS. person-bills.js
//     prints each sponsored bill's issues as tags (the keys person-bills.json
//     now carries per row, the same ones the bill page lists) and lays the live
//     mapping table over them (GET /api/voting-record/measures?view=bill-issue-keys,
//     network-only like every /api/* request; curated and reviewed mappings
//     only). The /b/ document's edge-written body lays the same table over its
//     snapshot, so a reviewed mapping shows on both without regenerating the
//     docs. No route or gate is added. A precached file changed, so the shell
//     moves; the precache list is unchanged. No location key or other stored
//     reader state is written or rewritten, so nothing is migrated.
//     MIGRATION COST: none.
// v568 - DIRECTION MATCH % IS THE BUCKETS' OWN SUM. word-action.js now computes
//     the person-page percentage as round(100 × (Backed up + ½ Mixed) ÷ issues
//     tested), the same rows the result buckets and the "N issues tested"
//     caption count, instead of a tier- and depth-weighted mean of per-issue
//     scores no reader could redo. The current-term line prints its own counts
//     beside its percentage. Issue verdicts, floors and the overall verdict word
//     are unchanged. No route or gate is added. A precached file changed, so the
//     shell moves; the precache list is unchanged. No location key or other
//     stored reader state is written or rewritten, so nothing is migrated.
//     MIGRATION COST: none.
// v569 - REPORT-CARD LINE UNDER THE SEAT. profiles-full.js prints one plain
//     line under the seat on every person file — stances · actions · term ·
//     evidence · updated — from the figures the quick-jump chip row read, and
//     that row is now hidden (app.css) so the numbers are not printed twice.
//     The tenure pill's years ride the line's term segment. No route or gate
//     is added. A precached file changed, so the shell moves; the precache list
//     is unchanged. No location key or other stored reader state is written or
//     rewritten, so nothing is migrated.
//     MIGRATION COST: none.
// v570 - THE CHIP ROW UNDER THE SEAT. The quick-jump chip row (#pdx-profile-nav)
//     is shown again and moved to the top of every person file, directly under
//     the seat line, led by two fact chips — Term and Status — in the same skin.
//     The plain-text report line is no longer mounted. The row is in the flow
//     there, so the jump / spy helpers read window._pdxNavStickyH instead of the
//     row's raw height. No route or gate is added. Precached files changed, so the
//     shell moves; the precache list is unchanged. No stored reader state is
//     written or rewritten, so nothing is migrated.
//     MIGRATION COST: none.
// v571 - CURATOR CROSS-LINK IN THE ISSUE DRAWER. consistency.js prints one
//     short "Curator · also in the raw vote feed" note under a curated measure
//     whose bill key (congress + canonical citation, the same key as
//     vrMeasureBillKey) matches raw vote rows the vote-actions cron recorded. The
//     rows come from the curator-only /api/admin/vote-actions/cross-links and
//     are fetched only for the signed-in curator; for every other reader no
//     request is made and the drawer is byte-identical. No public route, gate,
//     tally, chip or verdict changes. A precached file changed, so the shell
//     moves; the precache list is unchanged. No stored reader state is written
//     or rewritten, so nothing is migrated.
//     MIGRATION COST: none.
// v572 - THE PUBLISH GATE OPENS THE DRAWER NOTE TO EVERY READER. consistency.js
//     now asks the public /api/vote-actions/published for a person whose drawer
//     has a vote table, once per session, and prints "Also in the raw vote feed"
//     under a curated measure only when its bill passes the automatic publish
//     gate (tagged, not a nomination, every member mapped, every vote kind known,
//     every source payload stored). Procedural votes are labelled. A drawer with
//     nothing that passes is byte-identical and is not repainted. The curator
//     still reads every row and sees why a bill is held. No tally, chip or
//     verdict changes. A precached file changed, so the shell moves; the
//     precache list is unchanged. No stored reader state is written or
//     rewritten, so nothing is migrated.
//     MIGRATION COST: none.
// v573 - WORDS AND VOTES IN THE ISSUE DRAWER. related-issues.js prints one
//     short note per related pair, after Where this conflicts, where the reader
//     holds a side, the person states that same side, and one of their votes
//     on that issue cut the other way. The side is the curated mapping's; the
//     vote is the matching publishable raw roll call when there is one
//     (consistency.js wordsVsActionsActs), else the curated vote. Nothing is
//     scored. With no such vote the drawer is byte-identical. No route, gate,
//     tally, chip or verdict changes. Precached files changed, so the shell
//     moves; the precache list is unchanged. No stored reader state is written
//     or rewritten, so nothing is migrated.
//     MIGRATION COST: none.
// v574 - WORDS AND VOTES ON THE ISSUE AND BALLOT PAGES. Their drawers are the
//     same openGap sheet, so the note already rendered there; what changes is
//     WHEN the publishable raw-vote feed is asked. consistency.js now asks it
//     through one helper, _xlAfterPaint, both after openGap paints and after the
//     warm repaint that fires when a member's votes arrive — on the issue and
//     ballot pages a drawer often opens before they have, and only the warm
//     paint has a vote table. Same rules, same request, same note. No route,
//     gate, tally, chip or verdict changes. A precached file changed, so the
//     shell moves; the precache list is unchanged. No stored reader state is
//     written or rewritten, so nothing is migrated.
//     MIGRATION COST: none.
// v575 - A RECENCY WINDOW FOR WORDS AND VOTES. related-issues.js picks the vote
//     a note names through one window, WVA_WINDOW (recent: 24 months by
//     default, or 'congress'; optional hard cutoff, off by default): the most
//     recent conflicting vote inside the window, else the most recent outside
//     it, raw and curated alike, a same-day tie to the raw roll call. Which
//     notes appear is unchanged unless a cutoff is set. No route, gate, tally,
//     chip or verdict changes. A precached file changed, so the shell moves;
//     the precache list is unchanged. No stored reader state is written or
//     rewritten, so nothing is migrated.
//     MIGRATION COST: none.
// v576 - WORDS AND VOTES IN THE PERSON-FILE RELATED ISSUES SECTION. Each
//     related line is a pair (the issue whose list brought it in, and the line),
//     and the drawer of that issue lists the same pair; when that drawer prints
//     a Words and votes note for it, the line carries the very same note, from
//     the same generator, window and words, at most one per line. The section
//     asks the same publishable-vote feed the drawers ask (a second asker while
//     the ask is in flight is now handed the answer too) and repaints in place
//     only when its notes change. With no note the section is byte-identical.
//     No route, gate, tally, chip or verdict changes. Precached files changed,
//     so the shell moves; the precache list is unchanged. No stored reader
//     state is written or rewritten, so nothing is migrated.
//     MIGRATION COST: none.
// v577 - AN OLDER-VOTE CUE IN WORDS AND VOTES. When a note names the fallback
//     vote (nothing inside the recency window conflicts), related-issues.js
//     adds a short cue after its date — "an older vote", or "a vote from an
//     earlier Congress" under the 'congress' window — in the one note function
//     the drawers and the person-file section share. A vote inside the window
//     prints exactly as before. Selection is unchanged. No route, gate, tally,
//     chip or verdict changes. A precached file changed, so the shell moves;
//     the precache list is unchanged. Nothing stored is migrated.
//     MIGRATION COST: none.
// v578 - HIDE OLDER-VOTE NOTES, A DEVICE PREFERENCE. related-issues.js reads
//     one localStorage key (pdx_wva_hide_older_v1) in wordsVsActionsFor, the
//     note function every drawer and the person-file section call: on, notes
//     naming an older fallback vote are omitted; recent notes are unchanged.
//     Off (the default, no key) prints every note exactly as before. The
//     switch is a plain toggle on /my-stances, which now loads
//     related-issues.js. Nothing is synced, scored or routed. Precached files
//     changed, so the shell moves; the precache list is unchanged. No existing
//     stored state is rewritten, so nothing is migrated.
//     MIGRATION COST: none.
// v579 - THE OFFICIAL LOGOS, AND THE BETA TAG RETIRED. The site is out of
//     beta: the hero badge no longer prints BETA. The top bar, the hero lockup,
//     the footer and every shell bar now carry the official PolitiDex wordmark
//     (scales of justice, BOUND BY TRUTH), with the compact PDX mark on phones,
//     as the favicon, the app icons and the default share image. icon.svg and
//     icon-maskable.svg are now the PDX mark. Precached files changed, so the
//     shell moves; the precache list is unchanged (the new logo images are
//     fetched and runtime-cached like any other asset). No route, gate, tally,
//     chip or verdict changes. Nothing stored is migrated.
//     MIGRATION COST: none.
// v580 - ONE MARK PER PLACE. The homepage top bar painted the PDX tile and the
//     full wordmark side by side; it now holds a single <picture> — the full
//     wordmark from 640px up, the PDX mark on phones — as do the shell bars and
//     the inner-page headers. The floating PDX badge above the hero lockup is
//     retired, so the hero opens on the wordmark. Inner pages gain a small PDX
//     signature at their foot. Precached files changed, so the shell moves; the
//     precache list is unchanged. No route, gate, tally, chip or verdict
//     changes. Nothing stored is migrated.
//     MIGRATION COST: none.
// v581 - THE PDX MARK SIGNS EVERY INNER PAGE. Inner-page and shell bars now
//     paint the compact PDX mark top-left at every width (the full wordmark
//     stays on the front page's hero, footer and desktop bar); the faint
//     foot-of-page signature it replaces is removed. Precached files changed,
//     so the shell moves. No route or markup structure changes.
//     MIGRATION COST: none.
// v582 - PERSON PAGE CLEANUP. The 🕑 Activity badge reads the newest evidence
//     item or pipeline mention on the person (never "months ago" for something
//     from this month), the Evidence tab's weaker signals collapse by topic in
//     the issue tree's colours and icons, and weak / mention excerpts show only
//     clean readable text (binary and PDF stream junk is dropped). Precached
//     files changed, so the shell moves; the precache list is unchanged.
//     MIGRATION COST: none.
// v583 - THE SHARE-CARD PDX MARK IN EVERY HEADER. The top-left mark on the
//     front page (phones), person, issue, ballot, bill, district and shell bars
//     now draws /assets/pdx-mark-192.png — the same black-tile PDX mark the
//     share card carries — instead of the transparent header cutout, at the
//     same 2rem size. Precached files changed, so the shell moves; the
//     precache list is unchanged. No route or markup structure changes;
//     no location key is touched and nothing stored is migrated.
//     MIGRATION COST: none.
// v584 - RECORDED VOTES ON THE PERSON FILE, ROLL CALLS ON THE BILL PAGE. The
//     raw vote feed (pdx_vote_actions) is now shown where it was only noted:
//     person-bills.js loads person-recorded-votes.js, a "Recorded votes" section
//     in the Official record stage, and bill.html loads bill-roll-calls.js, a
//     "Roll calls on the record" section after the bill document. Both read only
//     the publish-gated public reads, now judged per roll call, and both are
//     labelled as the raw record. Precached files changed, so the shell moves;
//     the two new modules are fetched at runtime, so the precache list is
//     unchanged. No stance, tally, chip or verdict changes; no location key is
//     touched and nothing stored is migrated.
//     MIGRATION COST: none.
// v585 - ONE TRUTH ACROSS EVERY SURFACE. The publication floor
//     (/publication-floor.js, precached) counts pipeline positions — stance
//     cards promoted from Evidence Locker items — as stated positions, on the
//     page's own terms (one per issue key the curated list does not carry), so
//     a file the page fills with them clears the floor in the kicker the way the
//     sitemap now lists it. /bill-search-index.js and /person-bills.json are
//     now served with the generated bill pages appended at the edge (site
//     search and the sponsored-bills list); neither is precached, and the
//     worker code is unchanged, so they keep the stale-while-revalidate
//     runtime policy (a page generated since the last visit shows on the next).
//     Precached files changed, so the shell moves; the precache list is
//     unchanged. No route or markup structure changes; no location key is
//     touched and nothing stored is migrated.
//     MIGRATION COST: none.
// v586 - COVERAGE: ROLL-CALL PAGES, ATTENDANCE, CO-SPONSORSHIPS, COMMITTEES,
//     COMMITTEE MONEY, WHAT CHANGED. person-bills.js (precached) now also loads
//     person-coverage.js, as it loads person-recorded-votes.js, and bill.html
//     (precached) loads bill-cosponsors.js;
//     both modules are fetched at runtime and read /api/* routes the worker
//     never intercepts, so the precache list is unchanged. The new pages
//     (/vote/<congress>/<chamber>/<session>/<roll> and /changes) are
//     server-rendered navigations under the existing navigate policy.
//     Precached files changed, so the shell moves. No stance, chip, gate or
//     Recorded votes change; no location key is touched and nothing stored is
//     migrated.
//     MIGRATION COST: none.
// v587 - MINE CLEANUP & MINING WASTE. One issue key, mine_cleanup, joins the
//     register in alignment-tool.js and its verbatim copy issue-map.js (both
//     precached), filed under Climate, Energy & Land, and related-issues.js
//     (precached) relates it both ways to Energy & Resource Development, Protect
//     Public Lands, Keep Public Lands Public and Water Conservation. Precached
//     files changed, so the shell moves; the precache list is unchanged. No
//     route, gate or markup structure changes and no stance is seeded;
//     no location key is touched and nothing stored is migrated.
//     MIGRATION COST: none.
// v588 - MATCH CUTOFFS AND A COMPACT LETTERHEAD. Word vs Action and every issue
//   row read Backed up at >= 95%, Mixed from 65% to < 95%, Contradicted below 65%.
//   The letterhead leads with Funding, Activity and Word vs Action on one row; the
//   other jumps sit behind "More sections". "Updated X ago" counts the voting and
//   formal record and the profile's own edit stamp.
// v589 - THE LETTERHEAD GRID AND THE PDX MARK. On the person file, Funding and
//   Activity sit side by side beside the photo and Word vs Action takes the next
//   line at full width; the pill now repaints when the roll-call record arrives
//   (it used to wait on an event a cold /p/ open never fired), so a file whose
//   existing read publishes a figure shows it. The compact PDX mark sits on the
//   portrait's corner, beside "Bill file" on bill pages and in the issue
//   drawer's identity row. Scoring rules and cutoffs are unchanged. Precached
//   files changed (app.css, profiles-full.js, consistency.js, bill.html), so the
//   shell moves; the precache list is unchanged.
//   MIGRATION COST: none.
// v590 - TENSION FIRST, TOPIC FAMILIES, RECORD ONLY COLLAPSED. Key Issue
//   Stances, the person file's Related issues section and the issue drawer's
//   related-issues block lead with the issues whose formal record runs against
//   the stated position (Contradicted or Mixed) under "Where the record runs
//   against the stated position", then group the rest under related-issues
//   family headers (Taxes & Government, Economy & Jobs, Energy, Immigration &
//   Border, ... and a final Other). Issues with formal acts and no stated
//   position, and the voting record's "Other records" list, start inside
//   closed disclosures. Cards, lines, the map, stances and the scoring ladder
//   are unchanged. Precached files changed (app.css, profiles-full.js,
//   related-issues.js, voting-record.js), so the shell moves; the precache
//   list is unchanged.
//   MIGRATION COST: none.
// v591 - ONE SCORED SET, AND THE MARK OFF THE PORTRAIT. On the person file the
//   compact PDX mark moves from the portrait's corner to the letterhead's
//   top-left. Word vs Action's issue lists now speak for the bucket each issue
//   is filed under: only Contradicted, Mixed and Backed up rows carry a result
//   word and a Direction Match figure, so the header pill, the summary counts
//   and the lists describe the same tested set. The "Outside the score" line is
//   dropped under rows that already show a Direction Match result, and the
//   tension block follows the scored set once it has loaded. Scoring rules,
//   cutoffs, stances and records are unchanged. Precached files changed
//   (app.css, profiles-full.js, word-action.js, consistency.js,
//   related-issues.js), so the shell moves; the precache list is unchanged.
//   MIGRATION COST: none.
// v592 - FORMAL RECORD FIRST IN THE ISSUE DRAWER. The Formal record section
//   now prints above Related issues and Evidence, and opens with a large green
//   / red tally of acts for and against the issue (the same counts as the
//   "Acts: N for · N against" line, which stays below it). Acts, measures,
//   related issues, evidence and scoring are unchanged. One precached file
//   changed (consistency.js), so the shell moves; the precache list is
//   unchanged.
//   MIGRATION COST: none.
// v593 - STATED STANCE OR VOTING PATTERN, SAID ON EVERY ISSUE. The drawer
//   header, the Key Issue Stances rows and the Word vs Action index rows now
//   say which of three things is on file for each issue: "Stated stance on
//   file" (chip "Stated: Supports / Opposes / Mixed"), "No stated stance ·
//   voting pattern used" (chip "Voting pattern: …", never "Stated"), or "No
//   stance on file". Scoring, records and stances are unchanged. Precached
//   files changed (consistency.js, word-action.js, word-action.css), so the
//   shell moves; the precache list is unchanged.
//   MIGRATION COST: none.
// v594 - THE DRAWER'S RECEIPT ICON OPENS THE OPEN ISSUE. The share icon in the
//   issue drawer's top-right corner no longer falls back to the member's card
//   or Say-vs-Do receipt about a different issue. It opens the card or receipt
//   for the issue on screen, and is hidden (in place, no reflow) and inert when
//   nothing is on file for that issue. Cards, receipts, records and scoring are
//   unchanged. Precached files changed (share-anywhere.js, consistency.js), so
//   the shell moves; the precache list is unchanged.
//   MIGRATION COST: none.
// v595 - FORMAL RECORD DETAILS IN PLAIN WORDS. Opening a measure's Details in
//   the issue drawer's Formal record now leads with one plain sentence of what
//   the bill or amendment did on the open issue, then a "Why this counts as
//   for / against" line in everyday words, before the coding notes, which are
//   kept and relabelled "Technical detail · how this row was coded". Which
//   measures appear, the tally, vote coding and receipts are unchanged. One
//   precached file changed (consistency.js), so the shell moves; the precache
//   list is unchanged.
//   MIGRATION COST: none.
// v596 - POSITIONS COUNTS EVERY STATED POSITION. The person file's Positions
//   chip now counts every stated position on file, curated and pipeline-sourced,
//   from the same rows as Word vs Action's "Stated positions on file" list.
//   Word vs Action also says how many stated positions are waiting on a formal
//   record and so are not in the score yet. Scoring, stances and records are
//   unchanged. Precached files changed (word-action.js, profiles-full.js), so
//   the shell moves; the precache list and the worker's behaviour are unchanged.
//   MIGRATION COST: none.
// v597 - STATED POSITIONS OPEN THEIR ISSUE FILE; RELATED ISSUES FOLLOW THEM.
//   On a person file, related issues now sit directly under Word vs Action's
//   summary and its full stated-positions list (same pairs, same wording), and
//   each stated-position row opens that issue's file. The /i/ issue file shows
//   the PolitiDex mark in the top-left of its header. Scoring, stances and the
//   related-issues map are unchanged. Precached files changed (word-action.js,
//   word-action.css, profiles-full.js, issue-file.js, issue-file.css), so the
//   shell moves; the precache list and the worker's behaviour are unchanged.
//   MIGRATION COST: none.
// v598 - ONE READING ORDER ON THE PERSON PAGE, PROOF TIED TO THE CLAIMS. The
//   person page now reads: chips and the formal-record summary, Word vs Action
//   and the stated positions, All issues by topic, related issues, the Evidence
//   section (grouped by issue, in each issue's colour), then the voting
//   highlights and the bills sponsored and co-sponsored. Each stated position
//   and each formal-record bar has a "See proof" control that opens the issue
//   drawer, which now leads its Formal record with a short Quick proof block
//   (evidence snippets and the latest vote lines). The bills chip shows the
//   sponsored + co-sponsored tally. Scoring, stances and the related-issues map
//   are unchanged. Precached files changed (profiles-full.js, profile-spine.js,
//   word-action.js, word-action.css, consistency.js, person-outline.js, app.css,
//   person-bills.js), so the shell moves; the precache list is unchanged.
//   MIGRATION COST: none.
// v599 - THE LETTERHEAD CHIPS UNCOLLAPSED, THE FULL STANCE MODAL RETIRED. The
//   "More sections" disclosure is gone: Term, Status and every section chip
//   (The record, By topic, Positions, Record, Evidence, Flashpoints) sit as
//   always-visible chips in the letterhead. The Full Report chip and the "Full Record on the Issues"
//   overlay it opened are removed, along with every other button on the person
//   file that opened it. Word vs Action keeps the compact chip size. Precached
//   files changed (profiles-full.js, stance-helpers.js, app.css, person.html,
//   index.html, plus the copied-block line pins in issue.html, evidence.html,
//   stances.html and me.html), so the shell moves; the precache list is
//   unchanged.
//   MIGRATION COST: none.
// v600 - EVERY PIECE OF EVIDENCE BEHIND A STANCE, IN THE DRAWER. The issue
//   drawer's Evidence section lists every Evidence Locker item on the
//   politician + issue beside the stance card's own source, and a video item
//   prints its source label and a "▶ Watch official video · 15:38" link that
//   opens at the moment. Votes are no longer listed as evidence (they stay in
//   the formal record). The person file asks the Locker for its own politician
//   (?pid=), because the full list outgrew the CDN's wait. The stated-positions
//   list drops the repeated "Pipeline-sourced" tag and reads in the topic
//   tree's order and colours. Precached files changed (consistency.js,
//   word-action.js, word-action.css, stance-tree.js), so the shell moves; the precache list is unchanged.
//   MIGRATION COST: none.
// v601 - THE DRAWER READS ITS OWN POLITICIAN'S LOCKER ITEMS. The issue drawer
//   asks /api/evidence-locker/items?pid= for the open politician itself and
//   repaints in place when the answer lands, so a video item (e.g. Massie's
//   Prime Act YouTube clip) reaches the Evidence section and Quick proof on
//   every page, not only when the full feed happens to arrive. Quick proof
//   lists every non-vote evidence item and no longer prints vote lines; votes
//   stay in the formal record table it links down to. Precached file changed
//   (consistency.js), so the shell moves; the precache list is unchanged.
//   MIGRATION COST: none.
// v602 - ONE AIPAC CHIP, ONE STANCE LABEL. The person page no longer prints the
//   empty-state "No AIPAC file on hand" relationship chip; the AIPAC Tracker
//   chip (status, link, disclosure unchanged) is the only AIPAC chip left there.
//   The issue drawer header reads "Stated: Supports · Source: …" for a promoted
//   pipeline card, without repeating "Pipeline-sourced". Precached files changed
//   (pdx-aipac.js, consistency.js), so the shell moves; the precache list is unchanged.
//   MIGRATION COST: none.
// v603 - ONE SET OF STANCE NUMBERS, NO STALE DATES. On a person profile the
//   stated / on-file / formal-depth / tested counts all read
//   PDXConsistency.profileCounts, so the rail chips, the topic tree tally, the
//   counts line, the brief and the Official Record header agree. The counts
//   line's "updated <Mon YYYY>" clause and the Activity pill's "Updated <n> ago"
//   are gone. Precached files changed (consistency.js, inventory.js,
//   word-action.js, stance-tree.js, record-card.js, profiles-full.js,
//   exec-record.js), so the
//   shell moves; the precache list is unchanged.
//   MIGRATION COST: none.
// v604 - STEADY / MIXED / THIN. Pipeline stance cards and the Evidence Locker's
//   "Said:" lines carry a consistency chip (how often the politician kept the
//   same position across Locker items), and solid evidence on both sides now
//   promotes a Mixed stance instead of nothing. Precached files changed
//   (consistency.js, profile-locker.js), so the shell moves; the precache list
//   is unchanged.
//   MIGRATION COST: none.
// v605 - HEADLINE LABEL. A pipeline stance card whose quoted text is the page's
//   own headline is labelled "Headline" instead of "They said" (phase9-v2
//   scorer rules). Precached files changed (consistency.js, word-action.js), so
//   the shell moves; the precache list is unchanged.
//   MIGRATION COST: none.
// v606 - BILL FILE WITHOUT A MEASURE ROW. A search hit for a bill whose file
//   was published from a ground-truth ledger (S. 5653, BAAJA) has no Voting
//   Record row, so the panel printed "Could not load this bill right now." It
//   now opens the bill's own /b/ document instead. Precached file changed
//   (bill-detail.js), so the shell moves; the precache list is unchanged.
//   MIGRATION COST: none.
// v607 - CURATED MAPPING WEIGHTS CARRY NO SIGNAL. Every curated bill -> issue
//   mapping now counts as one equal unit in stance scoring and receipt-card
//   ranking, and a bill mapped to both sides of one issue moves that issue in
//   neither direction. Precached files changed (stance-helpers.js,
//   receipt-cards.js, voting-record.js), so the shell moves; the precache list
//   is unchanged.
//   MIGRATION COST: none.
// v608 - END THE FED KEY. A new issue key, end_fed ("End the Federal
//   Reserve"), joins the issue register beside Audit Spending & the Fed and
//   is paired both ways in the related-issues map. Precached files changed
//   (alignment-tool.js, issue-map.js, related-issues.js), so the shell moves;
//   the precache list is unchanged.
//   MIGRATION COST: none.
// v609 - MONEY AT A GLANCE. The person file's letterhead carries one money
//   chip (the FEC raised total from the scheduled OpenFEC engine, or "No
//   campaign money file on hand"), and the Money stage opens on a "Money at a
//   glance" block with the full breakdowns under a "Full breakdown" disclosure.
//   Precached files changed (profiles-full.js, ftm-data.js, finance-lane.js —
//   which now also carries PDXMoneyGlance — and pdx-aipac.js), so the shell
//   moves; the precache list is unchanged.
//   MIGRATION COST: none.
// v610 - MONEY AT A GLANCE, HAND-FILE FALLBACK. The glance keeps the FEC
//   engine as its first source; with no engine record it draws the same lines
//   from the hand-reviewed file (labelled so), and with both it names a
//   differing hand figure under the engine line. Precached files changed
//   (finance-lane.js, ftm-data.js), so the shell moves; the precache list is
//   unchanged.
//   MIGRATION COST: none.
// v611 - THE MONEY CHIP FOLLOWS THE GLANCE. The letterhead money chip prefers
//   the FEC engine's raised total, falls back to the hand-reviewed file's
//   ("$X raised · Hand file"), and otherwise keeps "No campaign money file on
//   hand". Precached file changed (finance-lane.js), so the shell moves; the
//   precache list is unchanged.
//   MIGRATION COST: none.
// v612 - STOCK ACT TRADES AT A GLANCE. Money at a glance gains one line,
//   "Trades in office", between Spent on and Trackers: up to the five most
//   recent trades from STOCK Act periodic transaction reports (ranges as
//   filed), or "No stock trades reported in office". Precached file changed
//   (finance-lane.js), so the shell moves; the precache list is unchanged.
//   MIGRATION COST: none.
// v613 - TRADES IN OFFICE, KEPT CURRENT. A daily STOCK Act job reads the
//   House Clerk and Senate eFD PTR filings for every sitting member and
//   /api/person-coverage serves its record as `trades`; the glance's "Trades
//   in office" line reads it (same wording; a checked person loses the "not
//   yet checked" note). Precached file changed (finance-lane.js), so the
//   shell moves; the precache list is unchanged.
//   MIGRATION COST: none.
// v614 - LOBBYING AT A GLANCE. Money at a glance gains one line, "Lobbying",
//   between Trades in office and Trackers: the 2025–26 LD-2 reports whose
//   lobbyists list a covered position in the member's office, the top client
//   and the most-listed issue, or "No lobbying reports naming this office".
//   A scheduled LDA job fills it; /api/person-coverage serves it as
//   `lobbying`. Precached file changed (finance-lane.js), so the shell moves;
//   the precache list is unchanged.
//   MIGRATION COST: none.
// v615 - OUTSIDE GROUPS AT A GLANCE. Money at a glance gains one line,
//   "Outside groups", between Lobbying and Trackers: FEC independent
//   expenditures for and against the member, exactly as the FEC totals them,
//   and the top outside group, or "No independent expenditures reported".
//   The FEC engine's Schedule E pull now keeps the top three groups. Precached
//   file changed (finance-lane.js), so the shell moves; the precache list is
//   unchanged.
//   MIGRATION COST: none.
// v616 - GLANCE EXPANDERS. The Raised / spent, Lobbying and Outside groups
//   lines of Money at a glance gain a "more" control (closed by default) that
//   shows the detail the record already holds: top givers and spending
//   categories, the top LD-2 clients, the top outside groups. No new fetch;
//   the closed lines read as before. Precached file changed (finance-lane.js),
//   so the shell moves; the precache list is unchanged.
//   MIGRATION COST: none.
// v617 - STOCK ACT TRANSACTIONS. The "Trades in office" line of Money at a
//   glance gains the same "more" control (closed by default) listing every
//   STOCK Act transaction on file in the window, newest first. A job record
//   with no readable trade no longer hides the hand-checked rows, and the
//   empty state reads "No STOCK Act transactions found". No new fetch.
//   Precached file changed (finance-lane.js), so the shell moves; the
//   precache list is unchanged.
//   MIGRATION COST: none.
// v618 - THE WELCOME IS A GATEWAY. The first-visit popup drops its three
//   numbered points for four sections, each one short line with direct
//   jumps: Join the people (top right, to /me), Ballot and location (the
//   finder and /ballot), Explore the record (search, the Legislation library,
//   /stances) and District Voice (/voice and /community). Same colors and
//   fonts, emoji icons, soft motion off under reduced motion. Still first
//   visit only, still dismissable; the guided path is untouched and no route
//   is added. first-visit-coach.js is precached and changed, so the shell
//   moves; the precache list is unchanged.
//   MIGRATION COST: none.
// v619 - THE WELCOME WEARS THE SITE'S NAVY. The first-visit popup moves to
//   the site's dark navy cards, Bebas Neue title and gold accent text (the
//   /me and sign-in look); only its District Voice section keeps the forest
//   green and gold. "Join the people" shows three small example profile
//   cards, and "Ballot and location" gains a small map-and-pin graphic and
//   one line on knowing who represents you. Same flow, same controls, no
//   route or gate. first-visit-coach.js is precached and changed, so the
//   shell moves; the precache list is unchanged.
//   MIGRATION COST: none.
// v620 - THE WELCOME COMES BACK, A FEW TIMES. The welcome popup opens with
//   the PolitiDex wordmark above "Pick a place to start", and its sections
//   each carry their own accent on the site's navy (gold for Join the people,
//   steel blue for Ballot and location, the wordmark's red for Explore the
//   record); District Voice keeps its forest green and gold. It now shows up
//   to five visits, once per visit, and a "Don't show this again" control
//   closes it for good at any time. Same links, same controls, no route or
//   gate. first-visit-coach.js is precached and changed, so the shell moves;
//   the precache list is unchanged.
//   MIGRATION COST: none.
// v621 - ONE PROFILE CARD, AND AN EYE ON THE RECORD. In the welcome popup,
//   "Join the people" trades its two example profiles for one larger
//   placeholder "Your profile" card (blank avatar, "Your name, your stances",
//   one supporting line). "Explore the record" gains a faint all-seeing eye
//   behind its text and a magnifier that slowly searches (off under reduced
//   motion). District Voice and the other sections are unchanged; no route or
//   gate. first-visit-coach.js is precached and changed, so the shell moves;
//   the precache list is unchanged.
//   MIGRATION COST: none.
// v622 - THE PRECACHE IS SLIMMED TO THE GATEWAY SHELL. SHELL_ASSETS now holds
//   only '/', the two core stylesheets and firebase-boot.js; everything that
//   used to be precached is cached at runtime on first use instead. The
//   sub-shell documents (person, issue, ballot, district boards and the rest)
//   are kept in the runtime bucket when they are first opened, so their offline
//   fallback still works once a page has been seen. Fingerprinted assets
//   (name.<hash>.ext) are served cache-first: their bytes can never change.
//   From here on CACHE_VERSION moves only for a change to this worker's logic;
//   a data-only change does not bump it, and the deploy step stamps the shell
//   cache name with a hash of what it precaches.
//   The old, larger shell cache is pruned on activate as usual; its assets are
//   refetched into the runtime bucket the next time a page uses them.
//   MIGRATION COST: none.
// v623 - THE FRONT DOOR (Phase 2). The precached '/' document is the slimmed
//   homepage: the hero, the record card carousel, search, the destinations
//   grid and the Door 1 work layer; the long lower sections moved to /library,
//   /money, /about (new) and the rooms that already carried them. '/' is a
//   precached shell asset and its markup changed, so the shell moves once. The
//   precache list, the runtime rules and the fingerprinting are unchanged;
//   /about is a plain network document like /library.
//   MIGRATION COST: none.
// v624 - THE THREE TOOLS LEAVE THE FRONT PAGE. Who Represents Me, the Promise
//   Tracker and Submit Evidence were the last closed sections of the precached
//   '/' document. They are rooms with their own scripts now: /reps
//   (reps.html), /tracker (tracker.html) and /evidence#submit. '/' lost their
//   markup, the claim-check sheet and its inline logic, and its <head>
//   forwarder learned their fragments and ?team= links, so the shell moves
//   once. /reps and /tracker are plain network documents like /about; the
//   precache list, the runtime rules and the fingerprinting are unchanged.
//   MIGRATION COST: none.
// v628 - MEDEX PAGE. /me is now PersonalDex: an ID-card hero with at-a-glance counts, a
//   themed section per subject, stance cards that flip Support / Oppose / Mixed in
//   place through the stance studio's own write path, suggested issues, and a
//   renamed 'Your file' -> 'PersonalDex' on the page, the account chip, the homepage
//   destinations tile, the menu card and your-file.js's copy. (The visible name
//   was briefly MeDex; this same cache number also carries the rename to
//   PersonalDex.) me.html, me-desk.js, me-desk.css, your-file.js, compare-hub.js,
//   shell-account-chip.js, app.css and index.html are precached shell assets, so
//   the shell moves once. Presentation and wiring to existing functions only: no
//   new routes, keys or backend calls. CACHE_VERSION stays v628 for this PR.
//   MIGRATION COST: none.
// v629 - NOTIFICATION BELL. The header bell and the menu's What Changed
//   count now mean "new since you last looked." A first visit seeds
//   last-seen to now and starts at a zero badge, instead of the 14-day
//   backlog (which is how a new visitor saw 99). Tapping the bell opens
//   the existing digest panel as a sheet, rather than scrolling to the
//   hidden homepage section. Badge CSS fits two digits and "99+". The
//   bell and the menu pill share the same count. index.html is a
//   precached shell, so the shell moves. medex-page (#1334) took v628,
//   so this takes v629. The precache list, the runtime rules and the
//   fingerprinting are unchanged.
//   MIGRATION COST: none.
// v630 - FAST-SCROLL BLANK PANEL. The precached '/' (index.html) gained a
//   phone-only block in #pdx-perf-styles: no backdrop-filter on any <nav> (the
//   bare `nav {}` rule in app.css blurred the 720px destinations panel and the
//   door-modes bar over the hero glows), the hero glows lose blur() and their
//   loops in favour of a radial mask, and the 2.5%-opacity hero overlay layer is
//   dropped. Presentation and performance only; desktop is untouched. The
//   precache list, the runtime rules and the fingerprinting are unchanged.
//   MIGRATION COST: none.
// v627 - PROFILE TRIM, PART 1. The person file's reading order changed (Money at a
//   glance after Word vs Action, Money & Funding before Flashpoints/Spotlight, a
//   closed 'Behind the file' drawer, one closed 'How we scored this' lid), and
//   profile-spine.js, profiles-full.js, word-action.js, ftm-data.js, person-file.js,
//   person-outline.js and the person-* mounts changed with it. All are precached
//   shell assets, so the shell moves once. Presentation only.
//   MIGRATION COST: none.
// v625 - MOBILE NAV REGROUP. The precached '/' drawer was regrouped into
//   compact tile groups (slim account row, Start Here as three tiles, then
//   Your Vote / Politicians / Issues & Bills / Money / Learn / Community),
//   and /app.css gained the tile grid and the one-ink label rule. Both are
//   precached shell assets, so the shell moves once. The precache list, the
//   runtime rules and the fingerprinting are unchanged.
//   MIGRATION COST: none.
// v626 - MOBILE NAV SECTION THEMES. The precached '/' drawer and /app.css
//   give each menu group its own accent, header icon and subject flourish
//   (ballot, parchment, cash, chalkboard, sunburst), move Sunlight
//   Governance to a featured card after Start Here, and fix the account
//   avatar, the "Two Doors" heading and the odd-tile gap. The drawer also
//   replaces the "Your File" tool with a full-width MeDex ID card (same
//   /me href) and a slim What Changed row. Both are precached shell
//   assets, so the shell moves once. The precache list, the runtime
//   rules and the fingerprinting are unchanged.
//   NOTE: profile-trim-part1 may also bump CACHE_VERSION; take the next
//   free number if this and that branch land together. This PR already
//   carries v626, so the MeDex addition stays on that number.
//   MIGRATION COST: none.
// v631 - THE AMERICAN ROOM ON /me. The District Voice card on the PersonalDex
//   page (me-desk.js, me-desk.css) lists one more row for every reader:
//   "All Americans \u00b7 The American Room", a link to the existing national
//   board (/usa, USA Voice). No new route, gate or API. Both files are
//   precached shell assets, so the shell moves once. The precache list, the
//   runtime rules and the fingerprinting are unchanged.
//   NOTE: other open PRs may also bump CACHE_VERSION; take the next free number
//   if they land together.
//   MIGRATION COST: none.
// v632 - MANDATE "BILLS SHAPING THIS". The precached /mandate.html,
//   /mandate-lane.js and /mandate-lane.css change: each reform card lazily
//   reads /mandate-bills.json (generated by scripts/gen-mandate-bills.mjs
//   from the hand-reviewed db/mandate-bills-source.json, not precached) and
//   lists the bills in Congress that are directly related to it or closely
//   affect it, with status, latest action and an as-of date. The sort now
//   opens in the featured order (the old "Most Popular" read hardcoded
//   numbers, not votes), "Most Votes" reads the live counts, a "Furthest in
//   Congress" sort is added, and the submit buttons drop to two (hero and
//   bottom bar). v631 is district-voice-american-room (#1337); if another
//   branch lands first, take the next free number.
//   MIGRATION COST: none.
// v633 - THE AMERICAN ROOM (#1337) LANDS AFTER v632. Same change as the v631
//   entry above (me-desk.js, me-desk.css), re-numbered so the shell moves once
//   more on top of the mandate bills release.
//   MIGRATION COST: none.
// v634 - TALK HUB ON /voice. The precached '/' (index.html) and /app.css change:
//   the menu's two Community tiles (Community Exchange, Open Discussion) become
//   one Talk door to /voice plus a small "Submit evidence lead" link to
//   /voice?room=leads, in the drawer, the desktop dropdown and the homepage
//   grid. /voice gains a tab strip (My District, USA Voice, Open Forum,
//   Evidence Leads, Proposals) and a lazily loaded /talk-hub.js that mounts each
//   room's existing module the first time its tab opens; /usa's board rules
//   moved from usa.html's <style> to /usa-voice.css, which both documents link;
//   community-link.js now sends the six community callers to the hub's tabs.
//   No new route, function, gate or migration, and no location key moved: the
//   saved location is read by the same resolver it always was. /usa and
//   /community still serve their boards as pages. The precache list, the
//   runtime rules and the fingerprinting are unchanged.
//   NOTE: the roster PR may also want v634; take the next free number if it
//   lands first.
//   MIGRATION COST: none.
// v635 - roster-missing-states: 889 sitting state legislators for Arkansas,
//   Delaware, Hawaii, North Dakota, New Mexico, Oklahoma, West Virginia and Wyoming
//   (identity rows in cmp-data.js, seat rows in roster-seats/<state>.js, nine
//   same-name alias lines in profile-alias.js, and the seat-position tables for North
//   Dakota's House and West Virginia's Senate in voter-hub-location.js). Precached
//   shell assets, so the shell moves once. The precache list, the runtime rules and
//   the fingerprinting are unchanged. No district boards, no member pages.
//   NOTE: v634 is reserved for the talk-hub branch, so this one takes v635; if another
//   branch lands first, take the next free number.
//   MIGRATION COST: none.
// v636 - WHAT'S CHANGED VOTE CARDS. The precached '/' (index.html) stacks the
//   digest kicker above the title so the date no longer runs into the name,
//   paints the roster's full name (and chamber) on a recorded vote, and drops
//   "voted yes on On Passage" when the measure row has no bill — the vote
//   question stays the subtitle. v634 is talk-hub; v635 is roster-missing-states.
//   MIGRATION COST: none.
// v637 - "REFORMS THIS TOUCHES" ON A BILL PAGE (the reverse of v632). The
//   precached /bill.html loads a new bill-mandates.js (not precached) and carries
//   its styles; the precached /mandate.html gives each reform card a
//   #reform-<card> anchor, with mandate-lane.js and mandate-lane.css handling a
//   link to one. On a /b/<congress>/<number> page for a bill that
//   /mandate-bills.json lists, the script - when the section nears the viewport -
//   reads that file and shows each reform the bill is tied to (a link to its
//   /mandate card, "Directly related" or "Closely affects", the one-line reason)
//   and the other bills on that reform, laws and passed bills first. It adds no
//   vote count and no score. v634 is the talk hub, v635 the roster, v636 the
//   digest fix; if another branch lands first, take the next free number.
//   MIGRATION COST: none.
// v638 - TALK HUB TILES. The precached '/' (index.html) folds the homepage
//   destinations grid's separate District Voice and USA Voice tiles into the
//   Talk tile, which now carries small My District and USA Voice links. The
//   PersonalDex District Voice card's "All Americans · The American Room" row
//   (me-desk.js) points at /voice?room=usa. No new route, function, gate or
//   migration, and no location key moved. The precache list, the runtime
//   rules and the fingerprinting are unchanged.
//   MIGRATION COST: none.
// v640 - BILL PAGES FOR THE MANDATE BILLS. The precached /bill-pages.js, the list
//   of federal measures that have a bill page at /b/<congress>/<number>, gains the
//   70 bills on the People's Mandate cards that had only a Congress.gov link, so
//   a drawer that names one of them gets the in-site door beside it. The pages
//   themselves are written by the edge from db/bill-docs.json (not precached),
//   from the official record in db/mandate-bill-record.json (GovInfo BILLSTATUS).
//   The mandate cards and "Reforms this touches" link to those pages.
//   MIGRATION COST: none.
// v641 - WHAT'S PACKED IN, ON AN OMNIBUS BILL'S PAGE. The precached /bill.html
//   gains the styles for a new block on /b/<congress>/<number>: for the two
//   mandate bills written as omnibus acts (H.R. 5371, H.R. 8469) the edge now
//   prints each division (or title) with its heading and the issue chips its own
//   headings name, folded when long, in place of one long list of every keyword
//   the bill's text hit. The data is db/bill-docs.json (not precached), cut from
//   GovInfo's official bill text. No count, no score, no direction.
//   MIGRATION COST: none.
// v642 - ALL BILLS THAT TOUCH THIS TOPIC, ON A BILL PAGE. The precached /bill.html
//   gains the styles for a block under "Also touches" (and "What's packed in" on
//   an omnibus): one row per issue the bill is stored on, "All bills on <Topic>
//   (N) →", linking to /i/<key>#pdx-issue-bills, with a count from
//   db/bill-docs.json (not precached) and up to three other bill titles. Folded
//   when the bill touches many issues, so an omnibus stays short at phone width.
//   The issue file itself lists every bill page tagged with that key, including
//   mandate bills the formal measure list does not carry. No score.
//   Same version: the topic list is also grouped by what a Yea does on it (issue
//   file: Supports this topic / Opposes this topic / Not yet rated; bill page:
//   "Supports N · Opposes M"), only from the Voting Record's curated
//   support_meaning, and only on topics the stance engine gives a side to.
//   bill.html, issue-file.js/.css and bill-search-index.js change again here.
//   MIGRATION COST: none.
// v643 - TERMS, PRIVACY, AND THE FOOTER LINKS. The precached '/' (index.html)
//   footer Share column now points Terms of Use at /terms and Privacy at
//   /privacy, instead of dead hashes. The legal pages themselves are not
//   precached; they arrive fresh. The precache list, the runtime rules and the
//   fingerprinting are unchanged. If another branch lands first, take the next
//   free number.
//   MIGRATION COST: none.
// v644 - EVIDENCE-TYPE PILLS ON STANCE CARDS. The precached app.css gains a
//   small muted "Vote" / "Own words" / "Quoted in news" pill next to the
//   source chip. profiles-full.js and stance-helpers.js (runtime-cached) paint
//   it from a display-only type on the stated-positions card; a card the
//   classifier is not sure about gets no pill. Scoring, locker acceptance and
//   promotion are unchanged. If another branch lands first, take the next
//   free number.
//   MIGRATION COST: none.
// v645 - CRS SUMMARIES ON MANDATE BILLS. The precached /mandate-lane.js and
//   /mandate-lane.css, and the precached /bill.html, gain an official
//   Congressional Research Service blurb under a People's Mandate bill's title
//   (with "Read more" for the rest of the CRS text). The wording is CRS's, HTML
//   stripped, not rewritten; a bill with no CRS summary keeps its title only.
//   Data is db/crs-bill-summaries.json / /crs-bill-summaries.json (not
//   precached), folded into mandate-bills.json and db/bill-docs.json. The
//   bill-detail panel (runtime) uses the same file when the archive summary is
//   empty. Display only: no score, mapping, locker or promotion change.
//   If another branch lands first, take the next free number.
//   MIGRATION COST: none.
// v646 - SEARCH ACRONYMS, AND A SMALL WHAT'S CHANGED NOTICE. The precached
//   '/' (index.html) and /all-seeing-eye.js: a live bills list no longer
//   erases a bill page's acronym (so "baaja" finds S. 5653), the search
//   panel stays open while the field has text, and What's Changed auto-shows
//   only a compact "N new updates" notice — never when the reader is caught
//   up, and never stacked over the start menu. Tapping the notice opens the
//   existing full digest. v644 is evidence-type labels (now on main); v645 is
//   CRS summaries on mandate bills (now on main); if another branch lands
//   first, take the next free number.
//   MIGRATION COST: none.
// v647 - THE BILL FILE HEADER AND A COMPACT HISTORY. The precached /bill.html
//   (and the edge-written seam it carries) gains a framed bill-file header: the
//   short name (BAAJA) as the headline where a file has one, the bill number
//   larger, the official title in a document serif, and a docket line with the
//   chamber. The "History · from the official record" list now prints the main
//   milestones (introduced, referred, reported, passed, amendment adopted, sent
//   to the executive, signed or vetoed, became law) and folds the actions in
//   between under each one, with a "Show full timeline" button. Display only:
//   every action still prints in the record's order and its own words; no score,
//   mapping, locker or promotion change. If another branch lands first, take the
//   next free number.
//   MIGRATION COST: none.
// v648 - ISSUE PAGE FIXES (/i/<key>). The precached /issue.html loses a stray
//   `═══ -->` line that leaked as visible text after a closed HTML comment: on a
//   phone it was one 764px unbreakable word, so the layout viewport grew past the
//   470px screen (text off the right edge, page drifting, pinch-zoom out) and the
//   fixed-position ⓘ card opened off-screen. issue-scope.js gains one-line
//   definitions for keys with no written scope (replacing "No definition on file
//   yet."), door1-workspace.js folds the badge explainer into a closed "How to
//   read this page" at the foot of the measure list, issue-file.js prints a small
//   Supports / Opposes / Mixed pill per bill from the existing curated mapping
//   direction, and bill-search-index.js now carries the ledger's direction for
//   S. 5653. Display only: no score, mapping, locker or promotion change. If
//   another branch lands first, take the next free number.
//   MIGRATION COST: none.
// v649 - BILL HISTORY SHOWS THREE MILESTONES. The precached /bill.html (and the
//   edge-written seam it carries) tightens the "History · from the official
//   record" list: the compact default now shows the three most recent
//   milestones, in the record's order. Earlier milestones and the in-between
//   actions sit behind "Show full timeline". Display only: every action still
//   prints in the record's order and its own words when the timeline is open;
//   no score, mapping, locker or promotion change. v648 is issue-page fixes
//   (now on main); if another branch lands first, take the next free number.
//   MIGRATION COST: none.
// v650 - BILL SEARCH OPENS THE BILL FILE, AND A TOPIC CHIP LEAVES THE PANEL
//   UNDER THE ISSUE PAGE. The precached /all-seeing-eye.js, /bill-detail.js and
//   /issue-page.js: a search hit for a bill that has its own /b/ page now goes
//   to that document (the framed header and the compact history) instead of
//   opening the in-page panel over the homepage at the same address. A topic
//   chip on the panel leaves the panel open under the issue overlay, so closing
//   the issue page returns to the bill; closing the issue overlay never puts
//   focus back in the search box. Display only: no score, mapping, locker or
//   promotion change. v649 is the three-milestone history (now on main); if
//   another branch lands first, take the next free number.
//   MIGRATION COST: none.
const CACHE_VERSION = 'v650';
const SHELL_PREFIX = 'politidex-shell-';
const SHELL_CACHE = `${SHELL_PREFIX}${CACHE_VERSION}`;

// THE RUNTIME BUCKET IS DELIBERATELY UNVERSIONED. It used to carry
// CACHE_VERSION, which meant every deploy renamed it and activate's prune threw
// away the whole thing: the offline VR packs, the person documents and every
// runtime asset a warm device had already paid for. None of that goes stale
// because a SHELL asset changed, so none of it is version-scoped any more. A
// changed runtime asset is refreshed by the stale-while-revalidate write in
// handleStatic, and a pack that is wrong for the current mapping is already
// refused by version at its own URL (see VR_PACK_RE). Bumping CACHE_VERSION now
// swaps the precached shell and nothing else.
const RUNTIME_CACHE = 'politidex-runtime';

// Buckets from before that decision: politidex-runtime-v181 and friends. Matched
// so activate can MOVE their entries into the unversioned bucket once, instead of
// making the deploy that fixes the wipe perform one last wipe.
const RUNTIME_LEGACY_RE = /^politidex-runtime-v/;

// THE PRECACHE IS THE GATEWAY SHELL AND NOTHING ELSE (v622). Install fetches
// only what the homepage needs to paint: the document itself, its two core
// stylesheets and its boot script. Every other document, script, stylesheet and
// icon is cached the first time a page asks for it, in the unversioned RUNTIME
// bucket (handleStatic below for assets, handleNavigate for the sub-shell
// documents), so a first visit no longer downloads the whole site in the
// background and a warm device still opens what it has already seen offline.
//
// At deploy time scripts/build-assets.mjs points these entries at the
// fingerprinted copies (name.<hash>.ext) the pages load, and stamps
// CACHE_VERSION with a hash of the precached bytes. A change to the gateway
// shell therefore rotates the precache on its own. CACHE_VERSION is bumped by
// hand only when this worker's own logic changes, never for a data-only change.
const SHELL_ASSETS = [
  '/',
  '/app.css',
  '/css/tailwind.css',
  '/firebase-boot.js'
];

// Minimal offline page, used only if the cached shell itself is unavailable.
const OFFLINE_FALLBACK = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>PolitiDex — Offline</title>
<style>
  html,body{height:100%;margin:0}
  body{background:#0a0f1e;color:#e5e9f0;font-family:system-ui,-apple-system,'Barlow',sans-serif;
       display:flex;align-items:center;justify-content:center;text-align:center;padding:24px}
  .box{max-width:22rem}
  .mark{width:72px;height:72px;border-radius:18px;background:#c0152a;color:#fff;font-weight:900;
        font-size:34px;line-height:72px;letter-spacing:-2px;margin:0 auto 20px;
        font-family:'Arial Black',Arial,sans-serif}
  h1{font-size:1.35rem;margin:0 0 .5rem}
  p{color:#9aa4bf;line-height:1.5;margin:0 0 1.25rem;font-size:.95rem}
  button{background:#c0152a;color:#fff;border:0;border-radius:10px;padding:.7rem 1.4rem;
         font-size:1rem;font-weight:600;cursor:pointer}
</style></head>
<body><div class="box">
  <div class="mark">PX</div>
  <h1>You're offline</h1>
  <p>PolitiDex can't reach the network right now. Reconnect to load the latest — your saved team and evidence are still on this device.</p>
  <button onclick="location.reload()">Try again</button>
</div></body></html>`;

// ─── Install: precache the shell (resilient — one missing file won't abort) ─
self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    await Promise.all(SHELL_ASSETS.map(async (url) => {
      try {
        // No { cache: 'reload' }. Netlify serves these with an ETag and
        // max-age=0/must-revalidate, so a plain fetch revalidates: a file whose
        // bytes did not change answers 304 with no body. Forcing 'reload'
        // bypassed the HTTP cache and re-downloaded all ~9 MB of the precache on
        // every version bump, byte-identical files included.
        const res = await fetch(url);
        if (res && (res.ok || res.type === 'opaque')) await cache.put(url, res.clone());
      } catch (_) { /* asset unavailable at install time — fetched at runtime */ }
    }));
    await self.skipWaiting();
  })());
});

// ─── Activate: retire old SHELL buckets only, take control ──────────────────
// RUNTIME_CACHE IS NEVER IN THE DELETE LIST. That is the whole change: the prune
// is scoped to SHELL_PREFIX, so a deploy that only bumps CACHE_VERSION leaves the
// packs, the person documents and the runtime assets exactly where they are.
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();

    // One-time carry-over from the versioned runtime buckets. Cache-to-cache, no
    // network, and sequential so a phone is never holding several ~2 MB documents
    // at once. An existing entry always wins: the unversioned bucket is live by
    // the time this runs.
    try {
      const runtime = await caches.open(RUNTIME_CACHE);
      for (const n of names) {
        if (!RUNTIME_LEGACY_RE.test(n)) continue;
        const old = await caches.open(n);
        for (const req of await old.keys()) {
          if (await runtime.match(req)) continue;
          const res = await old.match(req);
          if (res) await runtime.put(req, res).catch(() => {});
        }
        await caches.delete(n).catch(() => {});
      }
    } catch (e) { /* migration is hygiene: a failure costs a refetch, never correctness */ }

    await Promise.all(names.map((n) => (
      n !== SHELL_CACHE && SHELL_PREFIX && n.indexOf(SHELL_PREFIX) === 0 ? caches.delete(n) : null
    )));
    await self.clients.claim();
  })());
});

// Allow the page to trigger an immediate update when a new worker is waiting.
self.addEventListener('message', (event) => {
  if (event.data === 'SKIP_WAITING' || (event.data && event.data.type === 'SKIP_WAITING')) {
    self.skipWaiting();
  }
});

// ─── Fetch: route by request kind ───────────────────────────────────────────
self.addEventListener('fetch', (event) => {
  const req = event.request;

  // Only GET is cacheable; everything else goes straight to the network.
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // Voting-record offline packs are what let a previously-viewed member's record
  // render with no network, so — unlike the rest of /api/* — they are cached.
  // Their own handler, not handleStatic: the pack URL carries a mapping version
  // now, so the request the page makes and the entry that answers it offline are
  // not the same URL. Must be checked BEFORE the /api/ skip below.
  if (url.origin === self.location.origin) {
    const packHit = VR_PACK_RE.exec(url.pathname);
    if (packHit) {
      event.respondWith(handleVrPack(req, packHit[1]));
      return;
    }
  }

  // Dynamic backend — never intercept. Keeps live data live and lets the
  // app's own offline handling deal with failures.
  if (url.origin === self.location.origin &&
      (url.pathname.startsWith('/api/') || url.pathname.startsWith('/.netlify/'))) {
    return;
  }

  // Full-page navigations: stale-while-revalidate with offline fallback.
  if (req.mode === 'navigate') {
    event.respondWith(handleNavigate(req));
    return;
  }

  // The first-visit popup: network-first. See handleFresh.
  if (url.origin === self.location.origin && FRESH_FIRST.has(url.pathname)) {
    event.respondWith(handleFresh(req));
    return;
  }

  // Static assets (same-origin and CDN): stale-while-revalidate.
  event.respondWith(handleStatic(req));
});

// ─── Voting-record offline packs ────────────────────────────────────────────
// Matches both forms the pack is reachable at:
//   /api/voting-record/member/<pid>/pack                  ← what the page asks for
//   /api/voting-record/member/<pid>/pack/m825-e21bb4b7021e ← what it redirects to
// Capture 1 is the pid AS IT APPEARS IN THE PATH (still percent-encoded), which is
// what the cached entries are keyed by, so it is compared without decoding.
const VR_PACK_RE = /^\/api\/voting-record\/member\/([^/]+)\/pack(?:\/([^/]+))?$/;

// NETWORK FIRST, CROSS-VERSION CACHE FALLBACK — and the inversion is the point.
// This used to be stale-while-revalidate, which returned the cached copy
// immediately and refreshed behind it. That is the right policy for an asset whose
// old version is merely older; it is the wrong one for an artifact whose old
// version can be WRONG, which a pack built from a retired measure→issue mapping is.
// A device with a warm cache and a failing live endpoint fell back to the pack and
// drank the stale one — the residual hole after the client-side guard in
// voting-record.js stopped a stale pack from overwriting a warm live row.
//
// So the network is asked first. The page requests the unversioned URL and the
// server answers 302 → the current version, which costs the warm path a second
// request; that is affordable here and nowhere else, because the pack fetch is
// fire-and-forget (see the note over fetchPack in voting-record.js — the live read
// is what renders, and the pack fetch exists to fill this cache).
//
// WHAT IS STORED is the VERSIONED url the redirect landed on, never the
// unversioned one the page asked for. Storing the unversioned URL is what made a
// stale pack reachable in the first place; there is deliberately no entry at that
// key any more, which is also why every online fetch reaches the network.
//
// OFFLINE, ANY VERSION IS THE RIGHT ANSWER. Neither hop can be reached with no
// network, so the newest pack cached for this member is served whatever mapping
// version it was built from — including an entry left at the pre-upgrade
// unversioned URL. That is not a compromise: a pack is the offline fallback, and
// the version that existed when the device last had a network is the only honest
// thing it could have. The live read, when it comes back, outranks it — the client
// guard sees to that, and it is untouched by any of this.
// The Function's own sentinel for "the mapping table could not be read" (see
// MAPPING_VERSION_UNKNOWN in netlify/lib/vr-pack.ts). Recognised from the response
// header when it is there and from the URL segment when it is not, so a proxy that
// strips the header cannot turn the refusal below into a cache write.
const VR_PACK_UNKNOWN = 'm0-unknown';

function isUnknownPackVersion(res, finalUrl) {
  let header = '';
  try { header = res.headers.get('x-pdx-mapping-version') || ''; } catch (e) { header = ''; }
  if (header) return header === VR_PACK_UNKNOWN;
  let p = '';
  try { p = new URL(finalUrl, self.location.origin).pathname; } catch (e) { return false; }
  return (VR_PACK_RE.exec(p) || [])[2] === VR_PACK_UNKNOWN;
}

async function handleVrPack(req, pid) {
  const cache = await caches.open(RUNTIME_CACHE);

  let res = null;
  try { res = await fetch(req); } catch (e) { res = null; }

  if (res && res.ok) {
    // res.url is the URL the response actually came from — the versioned one,
    // after the redirect. Falls back to the request URL if a browser ever hands
    // back an empty url (opaque responses do; a same-origin JSON GET does not).
    const finalUrl = res.url || req.url;
    // A PACK OF NO KNOWN MAPPING IS SERVED AND NOT STORED. The Function answers
    // under VR_PACK_UNKNOWN when it could not read the mapping table, and it
    // neither writes nor reads a blob in that state; the Cache API ignores
    // `no-store`, so the same refusal has to be spelled here. Storing it would be
    // the worse half of the bargain twice over: the body may carry no issue tags
    // at all (the builder reads the table that just failed), and prunePacks would
    // drop this member's good versioned entry in favour of it — turning a
    // momentary database blip into a lastingly wrong offline pack.
    if (!isUnknownPackVersion(res, finalUrl)) {
      try {
        await cache.put(new Request(finalUrl, { headers: { accept: 'application/json' } }), res.clone());
        await prunePacks(cache, pid, finalUrl);
      } catch (e) { /* a cache write failure must not fail the fetch */ }
    }
    return res;
  }

  const cached = await newestCachedPack(cache, pid);
  if (cached) return cached;

  // Nothing cached and network failed — same benign 504 handleStatic returns, so
  // fetchPack's catch turns it into "no pack for this member" rather than an error.
  return res || new Response('', { status: 504, statusText: 'Offline' });
}

// Every cached pack entry for one member, any version, plus a pre-upgrade entry at
// the bare /pack path if one is still there.
async function cachedPackKeys(cache, pid) {
  const base = `/api/voting-record/member/${pid}/pack`;
  const keys = await cache.keys();
  return keys.filter((k) => {
    let p = '';
    try { p = new URL(k.url).pathname; } catch (e) { return false; }
    return p === base || p.indexOf(base + '/') === 0;
  });
}

// The newest of them, by the pack's own generatedAt rather than by cache order —
// which the Cache API does not expose, and which would be the wrong question
// anyway: what is wanted is the freshest RECORD, not the most recently written
// entry. A body that will not parse is skipped rather than trusted.
async function newestCachedPack(cache, pid) {
  const keys = await cachedPackKeys(cache, pid);
  let best = null, bestAt = '';
  for (const k of keys) {
    const res = await cache.match(k);
    if (!res) continue;
    let at = '';
    try { at = String((await res.clone().json()).generatedAt || ''); } catch (e) { at = ''; }
    if (!best || at > bestAt) { best = res; bestAt = at; }
  }
  return best;
}

// Drop this member's other pack versions once a newer one is stored. Cache hygiene
// only — it is NOT how a retired pack is invalidated. Invalidation is the version
// in the URL: an entry nobody requests cannot be served, whether or not this
// sweep ever runs. Which is why it is allowed to fail silently.
async function prunePacks(cache, pid, keepUrl) {
  const keep = new URL(keepUrl, self.location.origin).pathname;
  const keys = await cachedPackKeys(cache, pid);
  for (const k of keys) {
    let p = '';
    try { p = new URL(k.url).pathname; } catch (e) { continue; }
    if (p !== keep) await cache.delete(k).catch(() => {});
  }
}

// ─── Navigations: one cached document per ADDRESS, never one for all of them ──
// THE BUG THIS REPLACED, STATED AS THE SYMPTOM IT SHIPPED WITH.
//
// /p/khanna's first HTML printed "U.S. Senator · Utah" and Mike Lee's
// formal-record rows, then flipped to Ro Khanna once the roster loaded. Nothing
// was wrong with the document the CDN served: share-preview.ts had built Khanna's
// header correctly. The wrong document was served from HERE.
//
// The old policy above did two things, and each one was half the defect:
//
//   const cached = (await cache.match(req)) || (await cache.match('/'));
//   if (res && res.ok) cache.put('/', res.clone());
//
//   1. IT WROTE EVERY DOCUMENT TO ONE KEY. A navigation to /p/lee fetched Lee's
//      document — crawl header and all — and stored it as '/'. So the '/' entry
//      stopped being the homepage and became "the last person file this device
//      looked at". The homepage itself then served Lee's header too.
//   2. IT READ THAT KEY FOR EVERY ADDRESS. /p/lee was never stored under its own
//      URL, so cache.match(req) always missed and the '/' fallback always
//      answered. Every person address on the device was served whichever person
//      file was fetched last.
//
// Phase B gave 800 person addresses 800 distinct documents. This function handed
// out one of them under all 800 URLs — which is the same duplicate-content problem
// Phase B set out to fix, with a worse failure mode: Google and a slow phone read a
// real senator's office and a real senator's record rows on somebody else's
// address. A unique URL is not a unique document if a cache serves one body for
// all of them.
//
// WHAT REPLACES IT. A cached document is keyed by the ADDRESS IT WAS GENERATED AT,
// which is the only thing that makes two navigations interchangeable now that the
// edge writes per-person bodies:
//
//   · /p/<pid>          → its own key. A repeat visit to the SAME person is still
//                         served instantly from the cache (that is the phone
//                         latency win the old policy was written for, and it is
//                         kept) and can only ever be that person's document.
//   · / and /index.html → the '/' key, and ONLY these two write it. The homepage
//                         entry is the plain homepage document again.
//   · everything else   → NO KEY. /issue/<slug>, /vote/…, /b/…, /locker and any
//                         address carrying a query the edge rewrites the head for
//                         boot from the '/' shell as they always did, and never
//                         write to it. A Spotlight's title must not become the
//                         homepage's the way Lee's header did.
//
// A person address with no entry of its own goes to the NETWORK rather than
// borrowing another document. Correct identity in the first bytes is the whole
// point of the document; a fast paint of the wrong person is the thing being
// fixed. Only when the network fails does a shell stand in, and since the split
// that shell is /person.html rather than '/' — the document the address actually
// serves, precached, naming nobody, with an empty crawl seam that its own inline
// guard leaves generic. '/' is no longer a candidate for a /p/ path: netlify.toml
// does not send /p/* there any more, so it would be the wrong document and not
// merely an anonymous one.
//
// THE COST OF THAT, NAMED, because it is the one thing this policy is slower at.
// A cold person address on a warm device used to paint instantly from '/'; it now
// waits for its own document. That is not a regression against any correct
// behaviour — the instant paint was of the WRONG person — and it is not worse than
// the no-service-worker baseline, where the same navigation waits for the same
// bytes. The latency win the old policy was written for is kept where it is
// legitimately available: a REPEAT visit to the same person (a bookmark, a shared
// link opened twice, a back-navigation) is served from that person's own entry
// with no network wait at all. A bounded race between the network and the generic
// shell was considered and left out deliberately: it would put a timing-dependent
// branch on the app's most critical path to buy a faster paint of a document that
// names nobody.
const PERSON_NAV_RE = /^\/p\/([A-Za-z0-9_]+)\/?$/;

// AND THE SAME QUESTION FOR AN ISSUE ADDRESS, for one purpose only: which shell
// stands in when the network is gone. /i/* is rewritten to /issue.html, which is
// precached, so an offline issue navigation has a document that is both the right
// one and anonymous — it names no issue until pdx-issue-profile.js reads the
// address out of location.pathname, and it says so out loud when the register
// carries no key by that name. '/' would hand an issue address the homepage,
// which since the split is not even the document the network would return.
//
// THE KEY SHAPE IS THE REGISTER'S, not a path glob: [A-Za-z0-9_-]+, which is what
// PDXIssueFamily.keyIsReal tests and what ISSUE_MAP's identifiers are. Anything
// with a second segment, a slash or a space is not an issue key and is left to
// the generic fallback.
//
// /issue/* IS NOT THIS, and it never was the same product: /i/<key> is the Issue
// File (a dossier ledger over a vocabulary key), /issue/<slug> is an Issue
// Spotlight (one curated writeup). They share a prefix in spelling only. Since
// the third split /issue/* has a document of its own too, and its own line
// below — this regex stays exactly as v186 left it.
const ISSUE_NAV_RE = /^\/i\/([A-Za-z0-9_-]+)\/?$/;

// AND THE THIRD OF THESE, for the Spotlight address, for the same single
// purpose: which shell stands in when the network is gone. /issue/* is rewritten
// to /spotlight.html, which is precached, so an offline Spotlight navigation has
// a document that is both the right one and anonymous — it names no Spotlight
// until spotlight-engine.js reads the slug out of location.pathname, and it
// prints a plain "Loading this Issue Spotlight…" line with a way home for a slug
// it cannot find. '/' would hand it the homepage, which since this split does not
// carry the Spotlight surface at all and is not the document the network would
// have returned.
//
// THE SLUG SHAPE IS THE CORPUS'S: [A-Za-z0-9_-]+, one segment. A trailing slash
// is allowed (bare /issue/ included — the document sends that one home rather
// than pretending to be a directory). Anything with a second segment is not a
// Spotlight address and is left to the generic fallback.
const SPOTLIGHT_NAV_RE = /^\/issue\/([A-Za-z0-9_-]*)\/?$/;

// ─── THE BALLOT ADDRESS ─────────────────────────────────────────────────────
// /ballot and /ballot/ and nothing else — THE TIGHTEST OF THE FOUR on purpose.
// The other three own a prefix with a variable tail; the workspace has no
// sub-addresses, because the seat is a query and not a segment. So no capture
// group and nothing after the optional slash: /ballots and /ballot/senate are
// not this address, matching netlify.toml, where the same two exact rules are
// declared with no wildcard. The query is not looked at — /ballot?seat=senate
// and /ballot are one document, and navDocKey already drops a search string.
const BALLOT_NAV_RE = /^\/ballot\/?$/;

// ─── THE TWO BROWSE ROOMS ───────────────────────────────────────────────────
// On exactly the terms /ballot is written on above: two exact spellings each, no
// capture group, nothing after the optional slash. Both rooms are SINGLE
// addresses — the view inside them is a QUERY (?issue, ?pols, ?search, ?bill),
// never a segment — so every filter of the locker is one document and one
// fallback. /locker gets no regex here: it is a 301 at the edge, so an offline
// /locker navigation lands on the generic '/' branch at the bottom.
const STANCES_NAV_RE = /^\/stances\/?$/;
const EVIDENCE_NAV_RE = /^\/evidence\/?$/;

// ─── THE THIRD BRANCH ───────────────────────────────────────────────────────
// On exactly the same terms: two exact spellings, no capture group, nothing
// after the optional slash. /courts is a SINGLE address — there is no per-judge
// and no per-court segment, and the reader's location is not in the path at all
// (it is read out of their own browser), which is why one document answers every
// arrival and one fallback covers every reader. /courtss and /courts/district
// are not this address, matching netlify.toml, where the same two exact rules are
// declared with no wildcard.
const COURTS_NAV_RE = /^\/courts\/?$/;

// ─── THE FOURTH, FIFTH AND SIXTH BRANCHES ───────────────────────────────────
// On exactly the same terms again: two exact spellings each, no capture group,
// nothing after the optional slash, matching the six exact rules netlify.toml
// declares for them with no wildcard. All three are SINGLE addresses. /mandate
// has no per-proposal segment — a proposal is an id inside the lane. /voice has
// no per-seat segment: the seat comes out of the reader's saved location, never
// the path, which is why the room can say "we cannot place you". /money takes a
// pid as a QUERY and forwards it; navDocKey drops a search string, so one
// fallback answers every arrival.
const MANDATE_NAV_RE = /^\/mandate\/?$/;
const VOICE_NAV_RE = /^\/voice\/?$/;
const USA_NAV_RE = /^\/usa\/?$/;
const MONEY_NAV_RE = /^\/money\/?$/;
// The two Utah 2026 ballot-question pages: three exact spellings each, matching
// the six exact rules netlify.toml declares with no /ballot/* splat. A FALLBACK
// selector only — never a cache slot. /ballot/senate is not one of them.
const BALLOT_MEASURE_NAV_RE = /^\/ballot\/(ut-amendment-a|ut-amendment-b)(?:\/|\.html)?$/;
// Each path's OWN document: offline, Amendment A's address must never be
// answered with Amendment B's question.
const BALLOT_MEASURE_DOCS = {
  'ut-amendment-a': '/ballot-ut-amendment-a.html',
  'ut-amendment-b': '/ballot-ut-amendment-b.html',
};
// The bill document's addresses: /b/<sitting>/<number> and /b/<number>. A
// FALLBACK selector only, like the nine above — never a cache slot.
const BILL_NAV_RE = /^\/b\/.+/;

// ─── THE SEVENTH BRANCH ─────────────────────────────────────────────────────
// EIGHTEEN exact spellings - six aliases by three forms - because netlify.toml
// declares eighteen exact rules and not one wildcard. The alias alternation is
// LITERAL on purpose: /^\/district\/[a-z]{2}-(?:hd|sd|cd)-\d+/ would be shorter
// and would claim an offline fallback for all 75 Utah House districts, 72 of
// which have no document behind them, so an offline reader would be handed a
// board for a place that has none. Six boards, six names here; the seventh is a
// name somebody has to decide to add, exactly as ut-hd-15 was.
// @generated district-boards begin nav-re — scripts/gen-district-boards.mjs writes every line up to the end marker, do not edit by hand
const DISTRICT_BOARD_NAV_RE =
  /^\/district\/(?:ut-sd-3|ut-hd-16|ut-sd-7|ut-cd-2|ut-hd-15|ut-sd-6|ut-hd-4|ut-hd-5|ut-hd-6|ut-hd-9|ut-hd-10|ut-hd-11|ut-hd-12|ut-hd-14|ut-hd-19|ut-hd-21|ut-hd-22|ut-hd-23|ut-hd-24|ut-hd-25|ut-hd-28|ut-hd-29|ut-hd-30|ut-hd-31|ut-hd-33|ut-hd-34|ut-hd-36|ut-hd-37|ut-hd-39|ut-hd-41|ut-hd-42|ut-hd-43|ut-hd-44|ut-hd-45|ut-hd-46|ut-hd-49|ut-hd-50|ut-hd-51|ut-hd-52|ut-hd-53|ut-hd-55|ut-hd-56|ut-hd-59|ut-hd-60|ut-hd-61|ut-hd-63|ut-hd-64|ut-hd-65|ut-hd-66|ut-hd-67|ut-hd-68|ut-hd-69|ut-hd-70|ut-hd-71|ut-hd-73|ut-hd-75|ut-sd-1|ut-sd-2|ut-sd-4|ut-sd-5|ut-sd-8|ut-sd-9|ut-sd-10|ut-sd-11|ut-sd-12|ut-sd-13|ut-sd-14|ut-sd-15|ut-sd-16|ut-sd-17|ut-sd-18|ut-sd-19|ut-sd-20|ut-sd-21|ut-sd-22|ut-sd-23|ut-sd-24|ut-sd-25|ut-sd-26|ut-sd-27|ut-sd-28|ut-sd-29|ut-cd-1|ut-cd-3|ut-cd-4|ut-gov|ut-us-senate-curtis|ut-us-senate-lee)(?:\/|\.html)?$/;
// @generated district-boards end nav-re

// WHICH DOCUMENT EACH BOARD PATH IS, and the reason this is a map rather than a
// single match(): every one of these six files carries its own seat in the
// head and its own district in the <h1>. Answering /district/ut-cd-2 with
// SD-3's document offline would print Utah Senate District 3's heading, and
// then its member, under UT-2's URL - a cached page naming the wrong person in
// the wrong chamber for a reader with no network to correct it. A path that is
// not a key here gets no board document at all and falls through to '/', which
// names nobody. ut-hd-15 and ut-hd-16 are the sharpest case of that rule on
// this list: two Layton House seats, two members, two documents, and an
// offline /district/ut-hd-15 that answered with HD-16's file would print
// Trevor Lee as the member of District 15.
const DISTRICT_BOARD_DOCS = {
  'ut-sd-3': '/district-ut-sd-3.html',
  'ut-hd-16': '/district-ut-hd-16.html',
  'ut-sd-7': '/district-ut-sd-7.html',
  'ut-cd-2': '/district-ut-cd-2.html',
  'ut-hd-15': '/district-ut-hd-15.html',
  'ut-sd-6': '/district-ut-sd-6.html',
  // @generated district-boards begin docs — scripts/gen-district-boards.mjs writes every line up to the end marker, do not edit by hand
  'ut-hd-4': '/district-ut-hd-4.html',
  'ut-hd-5': '/district-ut-hd-5.html',
  'ut-hd-6': '/district-ut-hd-6.html',
  'ut-hd-9': '/district-ut-hd-9.html',
  'ut-hd-10': '/district-ut-hd-10.html',
  'ut-hd-11': '/district-ut-hd-11.html',
  'ut-hd-12': '/district-ut-hd-12.html',
  'ut-hd-14': '/district-ut-hd-14.html',
  'ut-hd-19': '/district-ut-hd-19.html',
  'ut-hd-21': '/district-ut-hd-21.html',
  'ut-hd-22': '/district-ut-hd-22.html',
  'ut-hd-23': '/district-ut-hd-23.html',
  'ut-hd-24': '/district-ut-hd-24.html',
  'ut-hd-25': '/district-ut-hd-25.html',
  'ut-hd-28': '/district-ut-hd-28.html',
  'ut-hd-29': '/district-ut-hd-29.html',
  'ut-hd-30': '/district-ut-hd-30.html',
  'ut-hd-31': '/district-ut-hd-31.html',
  'ut-hd-33': '/district-ut-hd-33.html',
  'ut-hd-34': '/district-ut-hd-34.html',
  'ut-hd-36': '/district-ut-hd-36.html',
  'ut-hd-37': '/district-ut-hd-37.html',
  'ut-hd-39': '/district-ut-hd-39.html',
  'ut-hd-41': '/district-ut-hd-41.html',
  'ut-hd-42': '/district-ut-hd-42.html',
  'ut-hd-43': '/district-ut-hd-43.html',
  'ut-hd-44': '/district-ut-hd-44.html',
  'ut-hd-45': '/district-ut-hd-45.html',
  'ut-hd-46': '/district-ut-hd-46.html',
  'ut-hd-49': '/district-ut-hd-49.html',
  'ut-hd-50': '/district-ut-hd-50.html',
  'ut-hd-51': '/district-ut-hd-51.html',
  'ut-hd-52': '/district-ut-hd-52.html',
  'ut-hd-53': '/district-ut-hd-53.html',
  'ut-hd-55': '/district-ut-hd-55.html',
  'ut-hd-56': '/district-ut-hd-56.html',
  'ut-hd-59': '/district-ut-hd-59.html',
  'ut-hd-60': '/district-ut-hd-60.html',
  'ut-hd-61': '/district-ut-hd-61.html',
  'ut-hd-63': '/district-ut-hd-63.html',
  'ut-hd-64': '/district-ut-hd-64.html',
  'ut-hd-65': '/district-ut-hd-65.html',
  'ut-hd-66': '/district-ut-hd-66.html',
  'ut-hd-67': '/district-ut-hd-67.html',
  'ut-hd-68': '/district-ut-hd-68.html',
  'ut-hd-69': '/district-ut-hd-69.html',
  'ut-hd-70': '/district-ut-hd-70.html',
  'ut-hd-71': '/district-ut-hd-71.html',
  'ut-hd-73': '/district-ut-hd-73.html',
  'ut-hd-75': '/district-ut-hd-75.html',
  'ut-sd-1': '/district-ut-sd-1.html',
  'ut-sd-2': '/district-ut-sd-2.html',
  'ut-sd-4': '/district-ut-sd-4.html',
  'ut-sd-5': '/district-ut-sd-5.html',
  'ut-sd-8': '/district-ut-sd-8.html',
  'ut-sd-9': '/district-ut-sd-9.html',
  'ut-sd-10': '/district-ut-sd-10.html',
  'ut-sd-11': '/district-ut-sd-11.html',
  'ut-sd-12': '/district-ut-sd-12.html',
  'ut-sd-13': '/district-ut-sd-13.html',
  'ut-sd-14': '/district-ut-sd-14.html',
  'ut-sd-15': '/district-ut-sd-15.html',
  'ut-sd-16': '/district-ut-sd-16.html',
  'ut-sd-17': '/district-ut-sd-17.html',
  'ut-sd-18': '/district-ut-sd-18.html',
  'ut-sd-19': '/district-ut-sd-19.html',
  'ut-sd-20': '/district-ut-sd-20.html',
  'ut-sd-21': '/district-ut-sd-21.html',
  'ut-sd-22': '/district-ut-sd-22.html',
  'ut-sd-23': '/district-ut-sd-23.html',
  'ut-sd-24': '/district-ut-sd-24.html',
  'ut-sd-25': '/district-ut-sd-25.html',
  'ut-sd-26': '/district-ut-sd-26.html',
  'ut-sd-27': '/district-ut-sd-27.html',
  'ut-sd-28': '/district-ut-sd-28.html',
  'ut-sd-29': '/district-ut-sd-29.html',
  'ut-cd-1': '/district-ut-cd-1.html',
  'ut-cd-3': '/district-ut-cd-3.html',
  'ut-cd-4': '/district-ut-cd-4.html',
  'ut-gov': '/district-ut-gov.html',
  'ut-us-senate-curtis': '/district-ut-us-senate-curtis.html',
  'ut-us-senate-lee': '/district-ut-us-senate-lee.html',
  // @generated district-boards end docs
};

// The path -> document lookup, and the ONE place a board path is turned into a
// filename. '' for anything that is not one of the eighteen.
function districtBoardDoc(pathname) {
  // A district alias, or a statewide key (ut-gov, ut-us-senate-<pid>). The
  // shape only picks the key out; DISTRICT_BOARD_DOCS is still the list.
  const m = /^\/district\/([a-z]{2}-(?:(?:hd|sd|cd)-[1-9][0-9]*|gov|us-senate-[a-z][a-z0-9_]*))(?:\/|\.html)?$/
    .exec(String(pathname || ''));
  if (!m) return '';
  return Object.prototype.hasOwnProperty.call(DISTRICT_BOARD_DOCS, m[1])
    ? DISTRICT_BOARD_DOCS[m[1]]
    : '';
}

// How many person documents to keep. Each USED to be the whole ~2 MB app shell;
// since the split it is person.html, ~234 KB, so four slots now cost less than
// one did. Still a storage decision and not a correctness one: correctness is the
// KEY, and an entry that was pruned is simply refetched. The number is left at
// four rather than raised — it is already big enough that moving between a
// handful of files stays instant, and the cheaper document is a saving to give
// back to the phone, not a budget to spend.
const PERSON_DOC_LIMIT = 4;

// ─── WHICH SHELL A BODY IS ──────────────────────────────────────────────────
// Reads the identity banner each sub-shell document already opens with — the
// line person.html, issue.html and spotlight.html each carry in their first ~300
// bytes, naming themselves and the address they serve:
//
//   person.html — THE SECOND SHELL. /p/<pid> IS ITS OWN DOCUMENT.
//   issue.html — THE THIRD SHELL. /i/<key> IS ITS OWN DOCUMENT.
//   spotlight.html — THE FOURTH SHELL. /issue/<slug> IS ITS OWN DOCUMENT.
//   ballot.html — THE FIFTH SHELL. /ballot IS ITS OWN DOCUMENT.
//   stances.html — THE SEVENTH SHELL. /stances IS ITS OWN DOCUMENT.
//   evidence.html — THE EIGHTH SHELL. /evidence IS ITS OWN DOCUMENT.
//   courts.html — THE NINTH SHELL. /courts IS ITS OWN DOCUMENT.
//   mandate.html — THE TENTH SHELL. /mandate IS ITS OWN DOCUMENT.
//   voice.html — THE ELEVENTH SHELL. /voice IS ITS OWN DOCUMENT.
//   money.html — THE TWELFTH SHELL. /money IS ITS OWN DOCUMENT.
//
// SIXTH IS ABSENT ON PURPOSE: me.html opens "/me — THE VOTER'S OWN FILE" and
// never uses this wording. That costs the guard nothing — a body is only
// REFUSED when it positively names itself as a DIFFERENT shell.
//
// index.html carries no such line anywhere in its 2.2 MB, which is what makes
// this a discriminator rather than a guess. A DEDICATED MARKER META WAS TRIED
// FIRST AND WITHDRAWN: the three sub-shells copy numbered LINE RANGES out of
// index.html and out of each other, and test-person-shell / test-issue-shell
// assert those regions byte-identical by line number, so inserting a line into
// any of the four documents dislocates every range below it. The banners are
// already there, they are already each document's self-declaration, and reading
// them costs nothing. test-close-to-home.mjs asserts all three still say what
// this regex reads, so rewording one fails the suite loudly instead of silently
// disarming the guard below.
//
// WHY THE BODY AND NOT A HEADER. A cached Response keeps the headers the CDN
// sent, and none of them separates two documents served from one origin with one
// content type — a Netlify rewrite is transparent, so /p/lee and '/' answer with
// identical header sets. The identity only exists in the body.
const SUB_SHELL_BANNER_RE = /\b(person|issue|spotlight|ballot|stances|evidence|courts|mandate|voice|money|bill)\.html\s*—\s*THE\s+(?:SECOND|THIRD|FOURTH|FIFTH|SEVENTH|EIGHTH|NINTH|TENTH|ELEVENTH|TWELFTH|FIFTEENTH)\s+SHELL\b/;

// The prefix ceiling, in decoded characters. The furthest banner of the ten
// sits ~283 characters in — the three newest land at 252 — so this is an order
// of magnitude of headroom: a banner
// that somehow drifted past it stops being FOUND, which fails open, rather than
// being misread.
const SHELL_SNIFF_CHARS = 4096;

// The sub-shell a body declares itself to be, or '' for "not one of them". Never
// consumes the response it is handed: the body is cloned, a bounded prefix is
// pulled off the clone's stream and the reader is cancelled, so identifying a
// 2.2 MB index.html costs a few hundred bytes and no full decode.
//
// '' IS NOT AN ACCUSATION. It is returned for a body with no banner, an
// unreadable stream, or anything this regex does not recognise, and every caller
// treats '' as "carry on". The guard's only job is to refuse a body that
// positively names itself as a DIFFERENT shell; everything else is served.
async function subShellIdOf(res) {
  if (!res) return '';
  let probe = null;
  try { probe = res.clone(); } catch (e) { return ''; }

  let head = '';
  try {
    if (probe.body && typeof probe.body.getReader === 'function') {
      const reader = probe.body.getReader();
      const dec = new TextDecoder('utf-8');
      try {
        while (head.length < SHELL_SNIFF_CHARS) {
          const step = await reader.read();
          if (step.done) break;
          head += dec.decode(step.value, { stream: true });
        }
      } finally {
        // Cancel rather than drain: not paying for the rest of the document is
        // the whole reason this reads a prefix.
        try { await reader.cancel(); } catch (e) {}
      }
    } else {
      // No streaming body to sample — a synthesized Response, or an engine with
      // no readable body on a cached one. Reading it whole is acceptable here
      // because it is the fallback, not the path a real document takes.
      head = String(await probe.text()).slice(0, SHELL_SNIFF_CHARS);
    }
  } catch (e) { /* a partial prefix is still enough to find a banner in it */ }

  const m = SUB_SHELL_BANNER_RE.exec(head);
  return m ? String(m[1]).toLowerCase() : '';
}

// The one condition under which anything below refuses a cached or fetched
// document: the body says it is person.html, issue.html or spotlight.html.
async function isSubShellBody(res) {
  return (await subShellIdOf(res)) !== '';
}

// The cache key for a navigation, or '' for "serve from the shell, store nothing".
function navDocKey(url) {
  if (!url || url.origin !== self.location.origin) return '';
  const person = PERSON_NAV_RE.exec(url.pathname);
  // /p/null is not a person, so it does not get one of the four person-document
  // slots — a sentinel navigation must not evict a real file. '' means "serve
  // from the shell, store nothing", which is what that address deserves.
  if (person) return /^(?:null|undefined|nan)$/i.test(person[1]) ? '' : '/p/' + person[1];
  // The plain homepage document, and nothing wearing a query the edge rewrites for
  // (?p=, ?issue=, ?bill=, ?rank=, ?receipt=, ?record=, ?views= all change the head).
  if ((url.pathname === '/' || url.pathname === '/index.html') && !url.search) return '/';
  return '';
}

// Keep the newest few person documents. cache.keys() is insertion-ordered, so the
// front of the list is the oldest. Hygiene only, and allowed to fail silently: a
// document that is still here is still keyed to its own address, so an over-full
// cache is a quota question and never a wrong-person question.
async function prunePersonDocs(cache, keepKey) {
  const keys = await cache.keys();
  const docs = keys.filter((k) => {
    let p = '';
    try { p = new URL(k.url).pathname; } catch (e) { return false; }
    return PERSON_NAV_RE.test(p);
  });
  for (let i = 0; i < docs.length - PERSON_DOC_LIMIT; i++) {
    let p = '';
    try { p = new URL(docs[i].url).pathname; } catch (e) { continue; }
    if (p.replace(/\/$/, '') === keepKey) continue;
    await cache.delete(docs[i]).catch(() => {});
  }
}

async function handleNavigate(req) {
  const shell = await caches.open(SHELL_CACHE);

  let url = null;
  try { url = new URL(req.url); } catch (e) { url = null; }
  const key = navDocKey(url);
  // THE HOMEPAGE NAVIGATION, NAMED ONCE — and then made a factor in every shell
  // flag below. '/' cannot match any of the nine *_NAV_RE as they are written, but
  // that is a property of nine regexes elsewhere in this file, and a later edit
  // that widened one would hand '/' a sub-shell and reproduce the defect v188
  // exists to close. So it is excluded HERE, where the fallbacks are chosen.
  const isHome = key === '/';
  const isPerson = !isHome && key.slice(0, 3) === '/p/';
  // Read off the URL rather than off `key`, because navDocKey deliberately gives
  // an issue address no key: this flag decides a FALLBACK, not a cache slot.
  const isIssue = !isHome && !!(url && url.origin === self.location.origin && ISSUE_NAV_RE.test(url.pathname));
  // Third of the same kind, and ordered after the two above for the same reason:
  // a FALLBACK, not a cache slot. No per-slug document is ever stored.
  const isSpotlight = !isHome && !!(url && url.origin === self.location.origin && SPOTLIGHT_NAV_RE.test(url.pathname));
  // Fourth of the same kind: navDocKey gives /ballot no key, so this flag decides
  // a FALLBACK and not a cache slot, and the one precached /ballot.html answers
  // every seat. !isHome is carried for the reason given above the isHome line.
  const isBallot = !isHome && !!(url && url.origin === self.location.origin && BALLOT_NAV_RE.test(url.pathname));
  // Fifth and sixth of the same kind: navDocKey gives neither browse room a key,
  // so these choose a FALLBACK, and one document answers every filter of a room.
  const isStances = !isHome && !!(url && url.origin === self.location.origin && STANCES_NAV_RE.test(url.pathname));
  const isEvidence = !isHome && !!(url && url.origin === self.location.origin && EVIDENCE_NAV_RE.test(url.pathname));
  // Seventh of the same kind: navDocKey gives /courts no key either, so this
  // chooses a FALLBACK, and the one precached document answers every reader.
  const isCourts = !isHome && !!(url && url.origin === self.location.origin && COURTS_NAV_RE.test(url.pathname));
  // Eighth, ninth and tenth of the same kind: navDocKey gives none of the three
  // new lanes a key either, so each chooses a FALLBACK and one precached
  // document answers every arrival — /money?p=<pid> included, because the pid is
  // a query and money-room.js is what forwards it.
  const isMandate = !isHome && !!(url && url.origin === self.location.origin && MANDATE_NAV_RE.test(url.pathname));
  const isVoice = !isHome && !!(url && url.origin === self.location.origin && VOICE_NAV_RE.test(url.pathname));
  const isUsa = !isHome && !!(url && url.origin === self.location.origin && USA_NAV_RE.test(url.pathname));
  const isMoney = !isHome && !!(url && url.origin === self.location.origin && MONEY_NAV_RE.test(url.pathname));
  // Eleventh of the same kind, and navDocKey gives this one no key either — it
  // returns '' for any path it does not recognise, and /district/... is not one
  // of the shapes it knows, so nothing has ever been cached under a key for this
  // address and adding a fallback here cannot collide with a held entry.
  const isDistrictBoard = !isHome && !!(url && url.origin === self.location.origin && DISTRICT_BOARD_NAV_RE.test(url.pathname));
  // Fourteenth of the same kind: a bill address. navDocKey gives it no key, so
  // this chooses a FALLBACK only, and the one precached template answers.
  const isBill = !isHome && !!(url && url.origin === self.location.origin && BILL_NAV_RE.test(url.pathname));
  // A Utah ballot-question page. navDocKey gives it no key, so this chooses a
  // FALLBACK only, and BALLOT_MEASURE_DOCS picks that path's own document.
  const ballotMeasure = (!isHome && url && url.origin === self.location.origin)
    ? BALLOT_MEASURE_NAV_RE.exec(url.pathname) : null;

  // A PERSON DOCUMENT IS A RUNTIME ENTRY, NOT A SHELL ONE. It is keyed to a single
  // address, it is not on SHELL_ASSETS, and nothing on the precache list depends on
  // it — version-scoping it only meant re-downloading ~2 MB per bookmarked file on
  // every deploy. It stays current the same way every other runtime entry does:
  // stale-while-revalidate below refreshes it behind the paint. '/' keeps its shell
  // slot, because it IS a precached shell asset and swapping it is what a
  // CACHE_VERSION bump is for.
  const cache = isPerson ? await caches.open(RUNTIME_CACHE) : shell;
  const runtime = isPerson ? cache : await caches.open(RUNTIME_CACHE);

  // The document this address falls back to offline. These are no longer
  // precached, so the first successful navigation keeps a copy in the runtime
  // bucket and the fallbacks below read it from either bucket.
  const boardDocFile = isDistrictBoard ? districtBoardDoc(url && url.pathname) : '';
  const subDoc = isPerson ? '/person.html' : isIssue ? '/issue.html' : isSpotlight ? '/spotlight.html'
    : isBallot ? '/ballot.html' : isStances ? '/stances.html' : isEvidence ? '/evidence.html'
    : isCourts ? '/courts.html' : isMandate ? '/mandate.html' : isVoice ? '/voice.html'
    : isUsa ? '/usa.html' : isMoney ? '/money.html' : boardDocFile ? boardDocFile
    : (ballotMeasure && Object.prototype.hasOwnProperty.call(BALLOT_MEASURE_DOCS, ballotMeasure[1]))
      ? BALLOT_MEASURE_DOCS[ballotMeasure[1]]
    : isBill ? '/bill.html' : '';

  const network = fetch(req).then(async (res) => {
    if (res && res.ok && subDoc) {
      try { await runtime.put(subDoc, res.clone()); } catch (e) { /* a cache write failure must not fail the navigation */ }
    }
    if (res && res.ok && key) {
      try {
        // THE WRITE HALF OF THE v188 GUARD. Netlify does not serve person.html,
        // issue.html or spotlight.html at '/', so a 200 for a homepage
        // navigation that identifies itself as a sub-shell did not come from the
        // origin as configured — and storing it is what made the homepage serve
        // a person file for the rest of the device's life the last time this
        // went wrong. The response is still RETURNED: refusing to remember a
        // document is this function's business, refusing to show the reader what
        // the network just said is not.
        if (isHome && await isSubShellBody(res)) return res;
        await cache.put(key, res.clone());
        if (isPerson) await prunePersonDocs(cache, key);
      } catch (e) { /* a cache write failure must not fail the navigation */ }
    }
    return res;
  }).catch(() => null);

  // Stale-while-revalidate, but only against this address's OWN entry.
  let cached = key ? await cache.match(key) : null;

  // THE READ HALF OF THE SAME GUARD. A phone that has not had a shell bump since
  // the pre-v187 one-key policy still holds a person document under '/', and
  // serving it is the live symptom: the reader closes a file, the address goes to
  // '/', and person.html is still on the screen — indistinguishable, from the
  // reader's side, from the replaceState defect person-file.js just stopped
  // doing. Refusing it here is unconditional; REMOVING it waits, for the reason
  // below.
  let poisonedHome = false;
  if (cached && isHome && await isSubShellBody(cached)) {
    poisonedHome = true;
    cached = null;
  }

  if (cached) {
    network; // fire-and-forget background refresh
    return cached;
  }

  const res = await network;

  // AND THE HALF THAT HEALS — deliberately here, after the network has settled,
  // rather than beside the refusal above. Deleting the entry is the point (a
  // device that steps over the poison on every navigation pays this check
  // forever instead of once), but the background write is already in flight by
  // the time the refusal runs, so deleting THERE races it: interleaved awaits
  // decide whether the delete lands before the network's own homepage document
  // is stored or after it, and after means the device throws away the very entry
  // that fixed it. The network promise resolves only once its cache.put has
  // completed, so by this line the write has either happened or not, and asking
  // the cache what is actually in the slot is an answer rather than a guess:
  // drop what is there only if what is there is still a sub-shell.
  if (poisonedHome) {
    try {
      const still = await cache.match(key);
      if (still && await isSubShellBody(still)) await cache.delete(key);
    } catch (e) { /* hygiene: the refusal above already protected the reader */ }
  }

  if (res) return res;

  // Offline, with no document of this address's own. Since the split there are
  // two bootable shells, and a person address has one of its own: /person.html is
  // precached, it is the document the network would have returned for this path,
  // and its inline crawl guard prints the generic "Person file · record still
  // loading" header for an address it cannot name. '/' no longer serves /p/* at
  // all, so falling back to it here would hand a person address the homepage.
  if (isPerson) {
    const personDoc = (await shell.match('/person.html')) || (await runtime.match('/person.html'));
    if (personDoc) return personDoc;
  }

  // Offline on an issue address. Same rule, third shell: /issue.html is precached,
  // it is what the network would have returned for this path, and it names no
  // issue on its own. Before '/', because since the second split '/' does not
  // serve /i/* at all and would be the wrong document rather than merely an
  // anonymous one.
  if (isIssue) {
    const issueDoc = (await shell.match('/issue.html')) || (await runtime.match('/issue.html'));
    if (issueDoc) return issueDoc;
  }

  // Offline on a Spotlight address. Same rule, fourth shell, and deliberately
  // AFTER the /p/ and /i/ branches above so neither can be intercepted by it.
  // /spotlight.html is precached, it is what the network would have returned for
  // this path, and it names no Spotlight on its own. Again before '/', which
  // since this split holds no Spotlight surface at all.
  if (isSpotlight) {
    const spotDoc = (await shell.match('/spotlight.html')) || (await runtime.match('/spotlight.html'));
    if (spotDoc) return spotDoc;
  }

  // Offline on the ballot address. Fifth shell, deliberately LAST of the four so
  // none of /p/, /i/ or /issue/ can be intercepted by it — it could not be, as
  // BALLOT_NAV_RE is written, and the order keeps that true after the next edit
  // to any of these regexes. Before '/', which since this split carries no desk
  // at all: falling back to it would hand a voter who asked for their ballot the
  // front page.
  if (isBallot) {
    const ballotDoc = (await shell.match('/ballot.html')) || (await runtime.match('/ballot.html'));
    if (ballotDoc) return ballotDoc;
  }

  // Offline in the stance library. Seventh shell. /stances.html is precached and
  // names no issue on its own — stance-library.js paints the shelves out of
  // already-held static assets. Before '/', which since this split carries the
  // door and not the shelf: it would answer the question with a link to itself.
  if (isStances) {
    const stancesDoc = (await shell.match('/stances.html')) || (await runtime.match('/stances.html'));
    if (stancesDoc) return stancesDoc;
  }

  // Offline in the evidence locker. Eighth shell, and LAST of the six so none of
  // /p/, /i/, /issue/, /ballot or /stances can be intercepted by it — none could
  // be as these regexes are written, and the order keeps that true after the next
  // edit. /evidence.html and evidence-locker.js are both precached; the filters
  // arrived in the query, which the document reads itself. Before '/', as above.
  if (isEvidence) {
    const evidenceDoc = (await shell.match('/evidence.html')) || (await runtime.match('/evidence.html'));
    if (evidenceDoc) return evidenceDoc;
  }

  // Offline in the courts room. Ninth shell. Nothing above it — /p/, /i/,
  // /issue/, /ballot, /stances, /evidence — can be intercepted by it, none could
  // be as these regexes are written, and the order keeps that true after the next
  // edit. It is no longer last: three lanes follow it. /courts.html is precached
  // and so is every module that paints it, and the room degrades honestly rather
  // than emptily: region B, the archive, comes out of /judicial-data.js,
  // and region A says it cannot place the reader rather than naming a judge as
  // theirs. Before '/', which since this pass carries the DOOR and not the room:
  // falling back to it would hand a reader who asked for the courts a homepage
  // card that points back at the address they just asked for.
  if (isCourts) {
    const courtsDoc = (await shell.match('/courts.html')) || (await runtime.match('/courts.html'));
    if (courtsDoc) return courtsDoc;
  }

  // Offline in the Mandate lane. Tenth shell. /mandate.html and mandate-lane.js
  // are both precached, and the lane's counts and named items come out of the
  // same held assets the front page read them from. Before '/', and the reason is
  // sharper here than for the rooms above: '/' now carries a DOOR CARD where the
  // lane used to be, so falling back to it would hand a reader who asked for the
  // mandate a link to the address they just asked for.
  if (isMandate) {
    const mandateDoc = (await shell.match('/mandate.html')) || (await runtime.match('/mandate.html'));
    if (mandateDoc) return mandateDoc;
  }

  // Offline in District Voice. Eleventh shell, and the one where "degrades
  // honestly" is the design: with no network voice-room.js holds its checking
  // state for the grace window, then says it cannot place the reader and points
  // at Who Represents Me — no district, no neighbours, no guessed state.
  if (isVoice) {
    const voiceDoc = (await shell.match('/voice.html')) || (await runtime.match('/voice.html'));
    if (voiceDoc) return voiceDoc;
  }

  // Offline on USA Voice: its own document, never the hallway or '/'.
  if (isUsa) {
    const usaDoc = (await shell.match('/usa.html')) || (await runtime.match('/usa.html'));
    if (usaDoc) return usaDoc;
  }

  // Offline in Follow the Money. Twelfth shell, and LAST of the ten so none of
  // the nine addresses above can be intercepted by it — none could be as these
  // regexes are written, and the order keeps that true after the next edit.
  // /money.html carries the filings and the tracker in its own body, so amounts,
  // composition and coverage all paint with no network; the two person controls
  // re-homed onto /p/<pid>#money resolve against the precached person shell.
  if (isMoney) {
    const moneyDoc = (await shell.match('/money.html')) || (await runtime.match('/money.html'));
    if (moneyDoc) return moneyDoc;
  }

  // Offline on the district board. Thirteenth shell, and AFTER /money for the
  // same ordering reason /money sits after the nine above it: none of the
  // addresses already handled can be intercepted by this branch — none could be
  // as these regexes are written, and keeping it last-but-one keeps that true
  // after the next edit. See the precache note for what this is worth with no
  // network: the seat paints from the roster, and the two counted bands say they
  // could not read rather than showing a zero they did not read.
  if (isDistrictBoard) {
    // THIS PATH'S OWN DOCUMENT, not the first board's. See DISTRICT_BOARD_DOCS.
    const boardFile = districtBoardDoc(url && url.pathname);
    if (boardFile) {
      const boardDoc = (await shell.match(boardFile)) || (await runtime.match(boardFile));
      if (boardDoc) return boardDoc;
    }
  }

  // Offline on a bill address. /bill.html is precached and is what the network
  // would have returned for this path; its seam names no measure on its own.
  // Before '/', which since this split does not serve /b/ at all and would hand
  // a reader who followed a bill citation the front page.
  // Offline on a Utah ballot-question page. Its own precached document, never
  // the other question's and never '/'.
  if (ballotMeasure && Object.prototype.hasOwnProperty.call(BALLOT_MEASURE_DOCS, ballotMeasure[1])) {
    const measureDoc = (await shell.match(BALLOT_MEASURE_DOCS[ballotMeasure[1]])) || (await runtime.match(BALLOT_MEASURE_DOCS[ballotMeasure[1]]));
    if (measureDoc) return measureDoc;
  }

  if (isBill) {
    const billDoc = (await shell.match('/bill.html')) || (await runtime.match('/bill.html'));
    if (billDoc) return billDoc;
  }

  // Everything else: '/' is the app shell and it names nobody — the honest
  // stand-in for any address, and the one fallback that cannot claim to be a
  // person we have not resolved.
  const shellDoc = await shell.match('/');
  // Same refusal, on the last fallback: '/' stands in for EVERY address that has
  // no shell of its own, so a poisoned entry here would hand a person file to
  // /d/<district>, /b/<bill> and the legacy /locker as well as the homepage. An
  // unmarked document is still served — the only thing refused is one that names
  // itself as another shell.
  if (shellDoc && !(await isSubShellBody(shellDoc))) return shellDoc;

  return new Response(OFFLINE_FALLBACK, {
    status: 200,
    headers: { 'Content-Type': 'text/html; charset=utf-8' }
  });
}

// Stale-while-revalidate: return cache immediately when present, and update
// the cache in the background. Falls back to network when not yet cached.
const HASHED_ASSET_RE = /\.[0-9a-f]{10}\.(?:js|css)$/;

async function handleStatic(req) {
  const cache = await caches.open(RUNTIME_CACHE);
  const shell = await caches.open(SHELL_CACHE);

  const cached = (await shell.match(req)) || (await cache.match(req));

  // A fingerprinted name (name.<hash>.js / .css) never changes its bytes, so a
  // cached copy is final and there is nothing to refresh in the background.
  if (cached && HASHED_ASSET_RE.test(new URL(req.url).pathname)) return cached;

  const network = fetch(req).then((res) => {
    if (res && (res.ok || res.type === 'opaque')) {
      cache.put(req, res.clone()).catch(() => {});
    }
    return res;
  }).catch(() => null);

  if (cached) {
    network; // fire-and-forget background refresh
    return cached;
  }

  const res = await network;
  // A page cached from an earlier deploy can name a fingerprint that the live
  // deploy no longer ships. The plain name is the same file's current copy.
  if (res && res.status === 404) {
    const u = new URL(req.url), path = u.pathname;
    if (u.origin === self.location.origin && HASHED_ASSET_RE.test(path)) {
      try { return await fetch(path.replace(/\.[0-9a-f]{10}(\.(?:js|css))$/, '$1')); } catch (e) { /* fall through */ }
    }
  }
  if (res) return res;

  // Nothing cached and network failed — surface a benign, non-breaking error.
  return new Response('', { status: 504, statusText: 'Offline' });
}

// NETWORK-FIRST, for the one script whose stale copy is visible as a bug.
// Stale-while-revalidate means the first load after a deploy runs the previous
// copy of a script. For the first-visit popup that load is often the only one a
// first-time reader makes, so its copy is wrong exactly when it matters (the
// Utah-first line "not appearing" on a preview was this). Online, it always comes
// from the network; offline, it falls back to the precached or runtime copy, so
// the shell still boots with no network.
const FRESH_FIRST = new Set(['/first-visit-coach.js']);
// bill-pages.js too: the edge appends the bill pages generated since the file
// was written (netlify/edge-functions/bill-pages-client.ts), so the precached
// shell copy would hide every page added after install. Offline, the cached
// copy still boots the drawer.
FRESH_FIRST.add('/bill-pages.js');
async function handleFresh(req) {
  const cache = await caches.open(RUNTIME_CACHE);
  try {
    const res = await fetch(req);
    if (res && res.ok) {
      cache.put(req, res.clone()).catch(() => {});
      return res;
    }
  } catch (_) { /* offline: fall through to a cached copy */ }
  const shell = await caches.open(SHELL_CACHE);
  const cached = (await shell.match(req)) || (await cache.match(req));
  if (cached) return cached;
  return new Response('', { status: 504, statusText: 'Offline' });
}
