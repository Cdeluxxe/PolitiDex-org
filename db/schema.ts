// ─────────────────────────────────────────────────────────────────────────────
// Community Evidence Exchange — database schema (Drizzle ORM / Netlify Database)
// ─────────────────────────────────────────────────────────────────────────────
// This is a SEPARATE discussion layer. None of these tables feed the curated
// Evidence Locker automatically — they back the community submission space only.
// Every table is namespaced with the `cee_` prefix so it can never be confused
// with (or accidentally joined against) the main, Firebase-backed app data.
//
// Identity: rows store the author's Firebase Auth `uid` (verified server-side in
// the function), plus a denormalised display name for cheap rendering.

import {
  pgTable,
  serial,
  text,
  integer,
  numeric,
  boolean,
  jsonb,
  timestamp,
  uniqueIndex,
  index,
  check,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

// A community-submitted post. Marked "Community Submitted" everywhere it renders.
export const ceePosts = pgTable(
  "cee_posts",
  {
    id: serial().primaryKey(),
    authorUid: text("author_uid").notNull(),
    authorName: text("author_name").notNull().default("Community Member"),
    headline: text().notNull(),
    summary: text().notNull().default(""),
    // Optional but encouraged source link. REQUIRED (enforced in the function)
    // when `kind` is "evidence" — a contribution offered as evidence must cite one.
    sourceUrl: text("source_url"),
    // What the contribution IS, chosen by the submitter on the form:
    //   "lead"     — a tip / topic the community should look into (no strict source bar)
    //   "evidence" — a concrete receipt (vote, statement, record) offered for the Locker
    // Drives the source-link requirement and how the moderator reviews it.
    kind: text().notNull().default("lead"),
    // Submitter's self-declared source category, aligned to EVIDENCE_STRENGTH.md so
    // the moderator can grade it quickly. Informational only:
    //   official | interview | statement | social | other
    sourceType: text("source_type"),
    // One of the CORE_NATIONAL_ISSUES keys (reuses the existing category system).
    categoryKey: text("category_key"),
    // Zero or more ISSUE_MAP issue keys (reuses the existing issue tagging system).
    issueKeys: jsonb("issue_keys").$type<string[]>().default([]),
    // ── Coverage-gap context (Suggest-a-Lead) ─────────────────────────────
    // Which politician profile(s) the post is about, validated against the
    // roster before write. Lets a profile ask "what leads exist for me?".
    linkedPoliticianIds: jsonb("linked_politician_ids").$type<string[]>().notNull().default([]),
    // The specific derived coverage gap this lead answers, e.g.
    // "gap:booker:no-action-yet-climate-action", plus its taxonomy type. Gaps
    // themselves are never stored — they are recomputed from the record on every
    // render, so these are a pointer to a question, not a copy of it.
    gapKey: text("gap_key"),
    gapType: text("gap_type"),
    // Where a lead stands. Two vocabularies in one column, split by who writes it:
    //   submitter (derived server-side) — "needs_source" | "has_source"
    //   moderator (via /moderate)       — "checking" | "answered" | "dead_end"
    // Null for evidence posts. NOT a verification status and NOT a promotion
    // path: nothing in Word vs Action, the Official Record, promise scoring or
    // the strength badges reads this. "answered" means a human looked, not that
    // anything entered the record — graduation stays the moderator-only
    // cee_promoted path, which still requires a source.
    leadState: text("lead_state").default("needs_source"),
    // Moderator-set: the post this one duplicates. Written by the mark_duplicate
    // action (which also hides this post) and cleared by restore. Distinct from
    // aiDuplicateOf, which is the triage's advisory guess and binds nothing.
    dupOf: integer("dup_of"),
    // active = visible; removed = hidden by a moderator; imported = a moderator
    // has promoted it into the curated Evidence Locker (see cee_promoted).
    status: text().notNull().default("active"),
    // Set when at least one user has used "Suggest for Review".
    suggestedForReview: boolean("suggested_for_review").notNull().default(false),
    // ── AI triage (non-binding) ───────────────────────────────────────────
    // A neutral, advisory recommendation written automatically on submission (and
    // re-runnable by a moderator). It NEVER hides or promotes anything on its own —
    // a human moderator always decides. Stored so the queue shows it at a glance.
    aiRecommendation: text("ai_recommendation"), // keep | review | remove | null
    aiConfidence: integer("ai_confidence"), //     0..100
    aiSummary: text("ai_summary"),
    aiReasons: jsonb("ai_reasons").$type<string[]>().default([]),
    // If the triage judged this a likely duplicate, the id of the post it matches.
    aiDuplicateOf: integer("ai_duplicate_of"),
    aiReviewedAt: timestamp("ai_reviewed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    statusIdx: index("cee_posts_status_idx").on(t.status),
    createdIdx: index("cee_posts_created_idx").on(t.createdAt),
    gapTypeIdx: index("cee_posts_gap_type_idx").on(t.gapType),
    leadStateIdx: index("cee_posts_lead_state_idx").on(t.leadState),
  })
);

// Threaded comments. `parentId` is a nullable self-reference: a top-level comment
// has parentId = null; a reply points at the comment it answers.
export const ceeComments = pgTable(
  "cee_comments",
  {
    id: serial().primaryKey(),
    postId: integer("post_id")
      .notNull()
      .references(() => ceePosts.id, { onDelete: "cascade" }),
    parentId: integer("parent_id").references((): AnyPgColumn => ceeComments.id, {
      onDelete: "cascade",
    }),
    authorUid: text("author_uid").notNull(),
    authorName: text("author_name").notNull().default("Community Member"),
    body: text().notNull(),
    status: text().notNull().default("active"), // active | removed
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    postIdx: index("cee_comments_post_idx").on(t.postId),
  })
);

// Custom reactions. The five reaction kinds are validated in the function layer.
// A (post, user, reaction) row is unique so each reaction acts as a toggle: a user
// can apply each kind at most once and remove it again.
export const ceeReactions = pgTable(
  "cee_reactions",
  {
    id: serial().primaryKey(),
    postId: integer("post_id")
      .notNull()
      .references(() => ceePosts.id, { onDelete: "cascade" }),
    uid: text().notNull(),
    // strong_evidence | needs_context | important | disputed | off_topic
    reaction: text().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    uniq: uniqueIndex("cee_reactions_unique").on(t.postId, t.uid, t.reaction),
    postIdx: index("cee_reactions_post_idx").on(t.postId),
  })
);

// Flags raised for moderator review (spam, misinformation, bad faith, etc.).
// One flag per user per post (re-flagging just updates the existing row).
export const ceeFlags = pgTable(
  "cee_flags",
  {
    id: serial().primaryKey(),
    postId: integer("post_id")
      .notNull()
      .references(() => ceePosts.id, { onDelete: "cascade" }),
    uid: text().notNull(),
    reason: text().notNull(), // spam | misinformation | bad_faith | off_topic | other
    note: text().default(""),
    status: text().notNull().default("open"), // open | resolved
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    uniq: uniqueIndex("cee_flags_unique").on(t.postId, t.uid),
    postIdx: index("cee_flags_post_idx").on(t.postId),
  })
);

// "Suggest for Review" recommendations — community members nominating a high-quality
// post for consideration in the main Evidence Locker. One suggestion per user/post.
export const ceeSuggestions = pgTable(
  "cee_suggestions",
  {
    id: serial().primaryKey(),
    postId: integer("post_id")
      .notNull()
      .references(() => ceePosts.id, { onDelete: "cascade" }),
    uid: text().notNull(),
    note: text().default(""),
    status: text().notNull().default("open"), // open | imported | dismissed
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    uniq: uniqueIndex("cee_suggestions_unique").on(t.postId, t.uid),
    postIdx: index("cee_suggestions_post_idx").on(t.postId),
  })
);

// ─────────────────────────────────────────────────────────────────────────────
// Graduated contributions — the curated bridge into the Evidence Locker
// ─────────────────────────────────────────────────────────────────────────────
// When a moderator verifies a community post against CONTENT_STYLE.md and
// EVIDENCE_STRENGTH.md and decides it belongs in the curated record, it is
// "promoted": a snapshot of the verified evidence is copied into THIS table, with
// the contributor credited by name. This keeps the two worlds cleanly separate —
// `cee_posts` stays the raw, community-owned discussion; `cee_promoted` is the
// curated, moderator-blessed layer that carries attribution. A community post is
// never silently absorbed: promotion is an explicit, recorded human action, and
// the snapshot here is what the "Graduated to the Evidence Locker" credit wall
// renders. One promotion per source post (the unique index), so re-promoting is
// idempotent and simply refreshes the snapshot.
export const ceePromoted = pgTable(
  "cee_promoted",
  {
    id: serial().primaryKey(),
    // The community post this was graduated from. Nullable + ON DELETE SET NULL so
    // the curated credit survives even if the original discussion post is removed.
    postId: integer("post_id").references(() => ceePosts.id, { onDelete: "set null" }),
    // A verbatim snapshot of the verified evidence at promotion time.
    headline: text().notNull(),
    summary: text().notNull().default(""),
    sourceUrl: text("source_url"),
    categoryKey: text("category_key"),
    issueKeys: jsonb("issue_keys").$type<string[]>().default([]),
    kind: text().notNull().default("evidence"), // lead | evidence
    // The moderator-assigned strength grade (EVIDENCE_STRENGTH.md vocabulary).
    strength: text().notNull().default("moderate"), // strong | moderate | limited
    // Attribution: who contributed it. Name is shown publicly on the credit wall;
    // the uid is kept for linking a member to their graduated contributions.
    contributorUid: text("contributor_uid"),
    contributorName: text("contributor_name").notNull().default("Community Member"),
    // Which moderator promoted it (their email), and their verification note.
    promotedBy: text("promoted_by"),
    note: text().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    postUniq: uniqueIndex("cee_promoted_post_unique").on(t.postId),
    createdIdx: index("cee_promoted_created_idx").on(t.createdAt),
  })
);

// ─────────────────────────────────────────────────────────────────────────────
// The People's Mandate — community reform proposals ("Forging Tomorrow")
// ─────────────────────────────────────────────────────────────────────────────
// The participation layer for the Mandate page: anyone can submit a bold reform
// idea, everyone can see what has been proposed, and users show support with a
// one-click vote. This is deliberately its OWN small pair of tables (prefixed
// `pdx_proposals`) so it stays independent of both the curated agenda cards and
// the Firebase-backed app data, and can later be lifted into the shared PDXStore
// sync system (like `saved` / `evidence`) without a schema rethink.
//
// Identity is intentionally lightweight for now: each browser mints a stable
// random "participant key" (stored in localStorage) that is sent as
// `submitterKey` / `voterKey`. That key is all the server needs to (a) credit a
// submitter and (b) enforce one-support-per-participant per proposal via a unique
// index. When real auth is wired in, the same columns simply carry the Firebase
// uid instead — no migration required.

// A single community-submitted reform proposal.
export const pdxProposals = pgTable(
  "pdx_proposals",
  {
    id: serial().primaryKey(),
    // Short headline for the reform, e.g. "Ranked-choice voting for all federal races".
    title: text().notNull(),
    // The pitch: what problem it solves and how.
    description: text().notNull(),
    // Optional free-form category/tag slug (e.g. "term-limits"). Nullable so the
    // form can stay approachable — a proposal without a category is still valid.
    category: text(),
    // Optional links tying the proposal to specific people/seats it targets, so a
    // reform can be surfaced on the exact profiles and races a user is tracking.
    // Both are lightweight JSON string arrays and default to empty so linking stays
    // entirely optional:
    //   linkedPoliticianIds — politician profile ids (the same ids openModal() uses),
    //     rendered as clickable chips on cards and used to power a profile's
    //     "Related Proposals" section.
    //   linkedRaceIds — free-form race/office identifiers (e.g. "ut-senate-d6"),
    //     reserved for surfacing proposals in the multi-level ballot later.
    linkedPoliticianIds: jsonb("linked_politician_ids").$type<string[]>().default([]),
    linkedRaceIds: jsonb("linked_race_ids").$type<string[]>().default([]),
    // Denormalised display name; defaults to "Anonymous" when none is given.
    submitterName: text("submitter_name").notNull().default("Anonymous"),
    // The submitter's stable participant key (client-minted today, Firebase uid
    // later). Not shown to other users — used only for attribution/rate hooks.
    submitterKey: text("submitter_key"),
    // Denormalised running tally of support votes, kept in step with the
    // pdx_proposal_votes rows so listing/sorting never needs an aggregate join.
    supportCount: integer("support_count").notNull().default(0),
    // active = visible; removed = hidden by a future moderator tool.
    status: text().notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    statusIdx: index("pdx_proposals_status_idx").on(t.status),
    supportIdx: index("pdx_proposals_support_idx").on(t.supportCount),
    createdIdx: index("pdx_proposals_created_idx").on(t.createdAt),
  })
);

// One support vote. The (proposal_id, voter_key) unique index is what prevents a
// participant from supporting the same proposal twice; a repeat tap toggles the
// support off by deleting the row (see netlify/functions/mandate-proposals.mts).
export const pdxProposalVotes = pgTable(
  "pdx_proposal_votes",
  {
    id: serial().primaryKey(),
    proposalId: integer("proposal_id")
      .notNull()
      .references(() => pdxProposals.id, { onDelete: "cascade" }),
    voterKey: text("voter_key").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    uniq: uniqueIndex("pdx_proposal_votes_unique").on(t.proposalId, t.voterKey),
    proposalIdx: index("pdx_proposal_votes_proposal_idx").on(t.proposalId),
  })
);

// ─────────────────────────────────────────────────────────────────────────────
// Cross-device account sync — PDXStore collection snapshots
// ─────────────────────────────────────────────────────────────────────────────
// The first server-side piece of the sync system PDXStore prepares for on the
// client. PDXStore treats each syncable set of personal data as a "collection"
// (e.g. 'saved') and can push the collection's full, serializable "snapshot"
// upstream. This table is the upstream: exactly one row per (user_id,
// collection), holding the latest snapshot verbatim.
//
// The design is intentionally a full-snapshot replace (an upsert keyed by
// user_id + collection), which makes push idempotent — retrying a push is safe
// and simply re-writes the same row. `revision` echoes the client's per-collection
// revision counter (an ordering hint, not a lock), and `synced_at` is the
// server's authoritative "last stored" timestamp returned to the client so it can
// clear its dirty flag. See the REMOTE BACKEND CONTRACT doc block in index.html.
export const pdxSnapshots = pgTable(
  "pdx_snapshots",
  {
    id: serial().primaryKey(),
    // The authenticated user's identity: the Firebase uid taken from the verified
    // ID token on the server (the token's `sub` claim), NOT a value the client
    // chooses. The /api/pdx-sync Function ignores any userId in the request body
    // and trusts only the token, so one user can never read or write another
    // user's snapshot. (Anonymous Firebase sign-ins are rejected before they ever
    // reach a row here — see the Function's AUTHENTICATION note.)
    userId: text("user_id").notNull(),
    // The PDXStore collection name this snapshot belongs to (e.g. "saved").
    collection: text().notNull(),
    // The complete collection snapshot, stored verbatim as JSON.
    snapshot: jsonb().notNull(),
    // The client's revision counter at push time — a monotonic ordering hint.
    revision: integer().notNull().default(0),
    // Authoritative server timestamp of the last successful store, echoed back
    // to the client so it can record when it last agreed with the server.
    syncedAt: timestamp("synced_at", { withTimezone: true }).defaultNow().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    // One row per user+collection — the target of the idempotent push upsert.
    uniq: uniqueIndex("pdx_snapshots_user_collection_unique").on(t.userId, t.collection),
  })
);

// ─────────────────────────────────────────────────────────────────────────────
// Community Item Threads — inline discussion & sentiment on any app item
// ─────────────────────────────────────────────────────────────────────────────
// This is the shared, server-backed home for the lightweight "vote + comment"
// row that already renders under individual items — issue stances, promises and
// Spotlight entries (and, using the same key, evidence entries and reforms). It
// replaces the earlier device-local (localStorage) trial so a thread is the SAME
// living conversation for every visitor, not a private note to self.
//
// Every row is addressed by the stable `target_id` the client already mints:
//   "<type>:<politicianId>:<slug>"  e.g. "issue:cory-booker:box-elder-data-center"
// The type prefix (issue | promise | spotlight | evidence | reform | …) is the
// bridge to the existing issueKey / category systems — nothing about the markup
// or the id scheme changes, only where the data lives.
//
// Like the `cee_` post tables, these are namespaced `cee_item_` and are entirely
// separate from the curated, Firebase-backed app data: a comment here NEVER flows
// into the Evidence Locker automatically. Identity is the author's verified
// Firebase Auth uid (checked server-side), with a denormalised display name.

// One like/dislike per user per item. The (target_id, uid) unique index makes the
// vote a toggle: re-tapping the same side clears it, tapping the other switches.
export const ceeItemVotes = pgTable(
  "cee_item_votes",
  {
    id: serial().primaryKey(),
    targetId: text("target_id").notNull(),
    uid: text().notNull(),
    vote: text().notNull(), // 'like' | 'dislike'
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    uniq: uniqueIndex("cee_item_votes_unique").on(t.targetId, t.uid),
    targetIdx: index("cee_item_votes_target_idx").on(t.targetId),
  })
);

// A comment on an item. `parentId` is a nullable self-reference for one level of
// threaded replies (top-level comment → reply). `sourceUrl` carries the required
// citation when a comment is submitted as new evidence / a strong claim.
export const ceeItemComments = pgTable(
  "cee_item_comments",
  {
    id: serial().primaryKey(),
    targetId: text("target_id").notNull(),
    parentId: integer("parent_id").references((): AnyPgColumn => ceeItemComments.id, {
      onDelete: "cascade",
    }),
    authorUid: text("author_uid").notNull(),
    authorName: text("author_name").notNull().default("Community Member"),
    body: text().notNull(),
    // Optional citation; REQUIRED (enforced in the function) when the author marks
    // the comment as adding new evidence or making a strong factual claim.
    sourceUrl: text("source_url"),
    status: text().notNull().default("active"), // active | removed
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    targetIdx: index("cee_item_comments_target_idx").on(t.targetId),
    parentIdx: index("cee_item_comments_parent_idx").on(t.parentId),
  })
);

// Up/down votes on individual comments — the quality signal that surfaces the
// most useful, best-sourced contributions. One vote per user per comment.
export const ceeItemCommentVotes = pgTable(
  "cee_item_comment_votes",
  {
    id: serial().primaryKey(),
    commentId: integer("comment_id")
      .notNull()
      .references(() => ceeItemComments.id, { onDelete: "cascade" }),
    uid: text().notNull(),
    vote: text().notNull(), // 'up' | 'down'
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    uniq: uniqueIndex("cee_item_comment_votes_unique").on(t.commentId, t.uid),
    commentIdx: index("cee_item_comment_votes_comment_idx").on(t.commentId),
  })
);

// Flags raised on a comment for moderator review (personal attack, misinformation,
// spam, off-topic…). One flag per user per comment; re-flagging updates the row.
export const ceeItemFlags = pgTable(
  "cee_item_flags",
  {
    id: serial().primaryKey(),
    commentId: integer("comment_id")
      .notNull()
      .references(() => ceeItemComments.id, { onDelete: "cascade" }),
    uid: text().notNull(),
    reason: text().notNull(), // personal_attack | misinformation | spam | off_topic | other
    note: text().default(""),
    status: text().notNull().default("open"), // open | resolved
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    uniq: uniqueIndex("cee_item_flags_unique").on(t.commentId, t.uid),
    commentIdx: index("cee_item_flags_comment_idx").on(t.commentId),
  })
);

// ─────────────────────────────────────────────────────────────────────────────
// Open Discussion Board — the free-conversation track ("pdx_forum_")
// ─────────────────────────────────────────────────────────────────────────────
// The second track of PolitiDex's two-track community system. Where the Community
// Evidence Exchange (cee_*) is the VERIFIED pipeline — submissions are triaged,
// moderated, and can graduate into the curated Evidence Locker with attribution —
// this board is the OPEN track: anyone signed in can post freely on any topic,
// nothing is pre-approved, and posts are Reddit-style ranked by community votes.
//
// The separation is structural and deliberate. These tables share NOTHING with
// cee_* or with the curated app data, and there is NO promotion path out of the
// forum: an open-board thread can never flow into cee_posts, cee_promoted, or the
// Evidence Locker. The only moderation here is reactive removal of spam / abuse
// (the civility floor), never verification. A thread may *reference* an app item
// (a stance, reform, politician…) via a lightweight, optional deep-link, but that
// is a one-way pointer for context — it never embeds or alters the referenced item.
//
// Identity is the author's verified Firebase Auth uid (checked server-side in the
// /api/forum Function via the shared db/firebase-auth helper), with a denormalised
// display name for cheap rendering — the same model the cee_* tables use.

// A discussion thread. `score` and `replyCount` are denormalised tallies kept in
// step with the vote/reply rows so listing and ranking never need an aggregate join.
export const pdxForumThreads = pgTable(
  "pdx_forum_threads",
  {
    id: serial().primaryKey(),
    authorUid: text("author_uid").notNull(),
    authorName: text("author_name").notNull().default("Community Member"),
    title: text().notNull(),
    body: text().notNull().default(""),
    // Free-conversation topic bucket (general | stances | reforms | elections |
    // money | media | meta). Validated in the Function, not trusted from the client.
    topic: text().notNull().default("general"),
    // Optional, lightweight reference to something in the app — context only, never
    // an import. `linkType` is the kind of thing (politician | issue | reform |
    // promise | spotlight | evidence | other); `linkRef` is the id/slug/hash/URL the
    // app already uses; `linkLabel` is what to show. All nullable so linking stays
    // entirely optional and the board never depends on the curated data.
    linkType: text("link_type"),
    linkRef: text("link_ref"),
    linkLabel: text("link_label"),
    score: integer().notNull().default(0),
    replyCount: integer("reply_count").notNull().default(0),
    // active = visible; removed = hidden by a moderator (spam/abuse only).
    status: text().notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    statusIdx: index("pdx_forum_threads_status_idx").on(t.status),
    topicIdx: index("pdx_forum_threads_topic_idx").on(t.topic),
    scoreIdx: index("pdx_forum_threads_score_idx").on(t.score),
    createdIdx: index("pdx_forum_threads_created_idx").on(t.createdAt),
  })
);

// A reply. `parentId` is a nullable self-reference for one level of nested replies
// (top-level reply → reply-to-reply), assembled into a tree on the client.
export const pdxForumReplies = pgTable(
  "pdx_forum_replies",
  {
    id: serial().primaryKey(),
    threadId: integer("thread_id")
      .notNull()
      .references(() => pdxForumThreads.id, { onDelete: "cascade" }),
    parentId: integer("parent_id").references((): AnyPgColumn => pdxForumReplies.id, {
      onDelete: "cascade",
    }),
    authorUid: text("author_uid").notNull(),
    authorName: text("author_name").notNull().default("Community Member"),
    body: text().notNull(),
    score: integer().notNull().default(0),
    status: text().notNull().default("active"), // active | removed
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    threadIdx: index("pdx_forum_replies_thread_idx").on(t.threadId),
    parentIdx: index("pdx_forum_replies_parent_idx").on(t.parentId),
  })
);

// One up/down vote per user per target. A single table covers both threads and
// replies via (`targetType`, `targetId`); the unique index makes the vote a toggle:
// re-casting the same direction clears it, casting the other switches it.
export const pdxForumVotes = pgTable(
  "pdx_forum_votes",
  {
    id: serial().primaryKey(),
    targetType: text("target_type").notNull(), // 'thread' | 'reply'
    targetId: integer("target_id").notNull(),
    uid: text().notNull(),
    value: integer().notNull(), // 1 (up) | -1 (down)
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    uniq: uniqueIndex("pdx_forum_votes_unique").on(t.targetType, t.targetId, t.uid),
    targetIdx: index("pdx_forum_votes_target_idx").on(t.targetType, t.targetId),
  })
);

// ─────────────────────────────────────────────────────────────────────────────
// Notifications & "What Changed" digest — per-user preferences ("pdx_notification_prefs")
// ─────────────────────────────────────────────────────────────────────────────
// One row per signed-in user holding their OPT-IN notification settings for the
// "What Changed" digest. The design is intentionally quiet and user-controlled:
// every channel defaults to a calm state (in-app on, email OFF) and the user
// picks the topics and the email cadence. Nothing is ever sent unless the user
// explicitly turns a channel on — this table is the authoritative record of that
// consent, read by both the interactive digest endpoint and the scheduled email
// job (netlify/functions/pdx-digest.mts and pdx-digest-cron.mts).
//
// Identity is the caller's verified Firebase Auth uid (checked server-side), the
// same scheme every other pdx_/cee_ table uses. `email` is a denormalised copy of
// the account email so the scheduled sender never has to reach back into Firebase.
//
// WHAT COUNTS AS "NEW": `lastSeenAt` is the watermark the in-app digest compares
// against (advanced when the user opens the digest), and `lastDigestAt` is the
// watermark the scheduled email job compares against (advanced when an email is
// sent). Keeping the two separate means opening the app never suppresses the next
// email, and vice-versa.
export const pdxNotificationPrefs = pgTable(
  "pdx_notification_prefs",
  {
    id: serial().primaryKey(),
    // The verified Firebase uid (token `sub`). One row per user — the upsert target.
    userId: text("user_id").notNull(),
    // Denormalised account email, stored so the scheduled sender has an address
    // without a Firebase lookup. Null until the user enables email digests.
    email: text("email"),
    // In-app "What Changed" digest + badge. On by default — it is passive (the
    // user only sees it when they visit) so it is never spammy.
    inApp: boolean("in_app").notNull().default(true),
    // Email digests. OFF by default — email is the intrusive channel, so it is
    // strictly opt-in and the user chooses the cadence below.
    emailEnabled: boolean("email_enabled").notNull().default(false),
    // Email cadence: "off" | "daily" | "weekly". Only consulted when emailEnabled.
    frequency: text("frequency").notNull().default("weekly"),
    // Topic toggles — the user tunes exactly what the digest may surface. Each maps
    // to one group the digest builder produces. All on by default; turning one off
    // removes that group from BOTH the in-app digest and the email.
    topicEvidence: boolean("topic_evidence").notNull().default(true), // new evidence on saved people/issues
    topicPromises: boolean("topic_promises").notNull().default(true), // promise status changes (client-detected)
    topicCommunity: boolean("topic_community").notNull().default(true), // discussion on watched issues/people
    topicTeam: boolean("topic_team").notNull().default(true), // changes to the saved team (client-detected)
    // Material record events on saved people/issues: a new formal act, a newly
    // sourced stated position, a mapping or citation correction, a coverage
    // expansion. On by default because it is the archive doing its job — this is
    // the only digest group whose every item carries a source URL, and it is
    // deliberately NOT an outrage group: no aggregates, no rankings, no "worst
    // of the week". See netlify/lib/digest.ts (buildRecordEvents).
    topicRecord: boolean("topic_record").notNull().default(true),
    // ── Which KINDS of record change, by category ───────────────────────────
    // topicRecord above is the master switch for the record group. These four are
    // the grain a reader actually wants to choose at, and they map 1:1 onto
    // EVENT_CATEGORY in netlify/lib/digest-record-core.mjs — which is the single
    // definition of which event kind belongs to which category, so a checkbox
    // here and a subhead in the email cannot come to mean different things.
    //
    //   followActs        roll-call votes, sponsorships, committee actions, and a
    //                     measure moving a stage. What was DONE.
    //   followWord        a newly sourced on-record statement. What was SAID.
    //   followCorrections a measure we already held had a citation, title or issue
    //                     mapping fixed. Us correcting ourselves.
    //   followCoverage    a measure on a followed issue was added. The archive
    //                     announcing that it grew.
    //
    // All four default ON, and that default is deliberate in a specific
    // direction: someone who opted into record updates before these columns
    // existed asked to hear when the record changed, and defaulting any category
    // OFF would silently narrow what they already consented to. The columns can
    // only ever REMOVE kinds from a digest, never add a kind nobody asked for.
    //
    // What is NOT here, and will not be: a volume cap, a "highlights only" mode,
    // or a digest-worthiness threshold. Each of those would drop real, sourced
    // acts we told the reader we would send, and an archive that quietly edits
    // its own notifications for interestingness is running an engagement feed.
    followActs: boolean("follow_acts").notNull().default(true),
    followWord: boolean("follow_word").notNull().default(true),
    followCorrections: boolean("follow_corrections").notNull().default(true),
    followCoverage: boolean("follow_coverage").notNull().default(true),
    // Watermark the IN-APP digest compares against; advanced when the user opens it.
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
    // Watermark the SCHEDULED EMAIL job compares against; advanced when a mail is sent.
    lastDigestAt: timestamp("last_digest_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    // One row per user — the target of the idempotent prefs upsert.
    userUniq: uniqueIndex("pdx_notification_prefs_user_unique").on(t.userId),
    // The scheduled sender scans by (emailEnabled, frequency); index the flag.
    emailIdx: index("pdx_notification_prefs_email_idx").on(t.emailEnabled),
  })
);

// Flags raised for moderator review (spam, hate/abuse, personal attack, off-topic…).
// Reactive civility floor only — one flag per user per target; re-flagging updates it.
export const pdxForumFlags = pgTable(
  "pdx_forum_flags",
  {
    id: serial().primaryKey(),
    targetType: text("target_type").notNull(), // 'thread' | 'reply'
    targetId: integer("target_id").notNull(),
    uid: text().notNull(),
    reason: text().notNull(), // spam | hate | personal_attack | off_topic | other
    note: text().default(""),
    status: text().notNull().default("open"), // open | resolved
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    uniq: uniqueIndex("pdx_forum_flags_unique").on(t.targetType, t.targetId, t.uid),
    targetIdx: index("pdx_forum_flags_target_idx").on(t.targetType, t.targetId),
  })
);

// ─────────────────────────────────────────────────────────────────────────────
// Voting Record — the curated "what they actually do" layer ("vr_")
// ─────────────────────────────────────────────────────────────────────────────
// The factual counterpart to the curated stances (what a politician SAYS, shipped
// as the client-side ISSUE_STANCE_DATA globals). Where a full roll-call record is
// far too large and query-heavy to bake into a static JS bundle — a single member
// of Congress casts hundreds of votes per session — it lives here in Postgres and
// is served, filtered, and paginated by the read-only /api/voting-record Function.
//
// Everything keys back to the SAME issue vocabulary the rest of the app uses: the
// `issueKey` values from the client's ISSUE_MAP. That single join key is what lets
// the UI place a vote next to the matching stance and derive "stance vs. record"
// (see netlify/functions/voting-record.mts and the strategy doc). Issue keys are
// validated in the Function against a shipped allow-list (db/issue-keys.json) so a
// bad key can never enter the record.
//
// The tables are namespaced `vr_` so they sit cleanly beside the `pdx_`/`cee_`
// families and are never confused with the community (user-generated) layers. This
// is CURATED PUBLIC-RECORD data: rows are ingested/seeded from official sources and
// every returnable row carries a `source_url` (the verifiability rule — the Function
// refuses to emit a measure/rollcall/position without one). Reads are public (a
// roll call is public record); any future ingest/admin write path is separate and
// authenticated.
//
// Shape (five tables):
//   vr_measures        — one row per legislative object (bill, resolution,
//                        amendment, nomination, or a litigation case)
//   vr_measure_issues  — the many-to-many bridge to ISSUE_MAP issueKeys; the seat
//                        of multi-issue/omnibus handling and of `supportMeaning`
//                        (does a YEA advance or oppose the issue?)
//   vr_rollcalls       — one recorded vote *event* (a roll call) on a measure
//   vr_member_votes    — how one politician voted on one roll call (high-cardinality)
//   vr_positions       — non-roll-call actions that still count as "doing"
//                        (sponsorship, co-sponsorship, amicus/litigation, committee)

// One legislative object. Bills, resolutions, amendments and nominations are the
// usual cases; `measureType='litigation'` (with `chamber='court'`) lets a court
// case share the same issue-keyed timeline without pretending it is a roll call
// (its involvement is recorded via vr_positions instead of vr_member_votes).
export const vrMeasures = pgTable(
  "vr_measures",
  {
    id: serial().primaryKey(),
    // bill | resolution | amendment | nomination | litigation
    measureType: text("measure_type").notNull().default("bill"),
    // e.g. 119. Null for litigation (no Congress attached).
    congress: integer(),
    // house | senate | joint | court (litigation)
    chamber: text(),
    // Display identifier: "H.R. 9311", "S.Amdt. 2145", or a case docket number.
    number: text(),
    title: text().notNull(),
    shortTitle: text("short_title"),
    summary: text().default(""),
    // Self-reference: an amendment (or a child vote-series) points at its parent
    // bill so the UI can nest amendment votes under the measure they amend.
    parentId: integer("parent_id").references((): AnyPgColumn => vrMeasures.id, {
      onDelete: "set null",
    }),
    introducedAt: timestamp("introduced_at", { withTimezone: true }),
    // The sponsor's roster id (the same slug openModal()/stance data use), when known.
    sponsorId: text("sponsor_id"),
    // introduced | passed_house | passed_senate | enacted | failed | vetoed | pending
    status: text().notNull().default("introduced"),
    // VERIFIABILITY: the canonical Congress.gov (or court) URL for this measure.
    // Required — the Function never emits a measure without a source.
    sourceUrl: text("source_url").notNull(),
    sourceLabel: text("source_label").default("Congress.gov"),
    // Provenance / cross-references: { congressGovId, govtrackId, billSlug, docketNumber }.
    externalIds: jsonb("external_ids").$type<Record<string, string>>().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    typeIdx: index("vr_measures_type_idx").on(t.measureType),
    congressChamberIdx: index("vr_measures_congress_chamber_idx").on(t.congress, t.chamber),
    numberIdx: index("vr_measures_number_idx").on(t.number),
    // STATE MEASURES. A state legislature has no Congress number, so the federal
    // identity (congress + chamber + number) does not identify one. Utah's own
    // session code carries it instead, and this partial index applies only to rows
    // that have one — federal measures are untouched and keep relying on the
    // ingest's per-measure sentinels.
    utahUniq: uniqueIndex("vr_measures_utah_unique")
      .on(t.chamber, t.number, sql`(external_ids->>'utahSession')`)
      .where(sql`external_ids ? 'utahSession'`),
  })
);

// The many-to-many bridge from a measure to ISSUE_MAP issue keys — the heart of the
// integration. A multi-issue or omnibus bill has many rows here, each weighted, so a
// single vote can surface under every issue it touches without any one issue owning
// a loud, misleading verdict. `supportMeaning` is the critical field: it records
// whether a YEA vote ADVANCES or OPPOSES that issue, which is what makes the
// stance-vs-record verdict computable even when a "yea" means opposite things on two
// bundled provisions.
export const vrMeasureIssues = pgTable(
  "vr_measure_issues",
  {
    id: serial().primaryKey(),
    measureId: integer("measure_id")
      .notNull()
      .references(() => vrMeasures.id, { onDelete: "cascade" }),
    // MUST be a valid ISSUE_MAP key — validated in the Function against the shipped
    // allow-list (db/issue-keys.json) before any row is written or returned.
    issueKey: text("issue_key").notNull(),
    // 0..100 — how central this issue is to the measure (omnibus → many low weights).
    weight: integer().notNull().default(100),
    // Exactly one primary issue per measure is the surfacing default in the UI.
    isPrimary: boolean("is_primary").notNull().default(false),
    // yea_supports | yea_opposes — does a YEA advance or oppose THIS issue?
    supportMeaning: text("support_meaning").notNull().default("yea_supports"),
    // One-line audit trail: why this measure maps to this issue.
    rationale: text().default(""),
    // Optional evidence for the mapping itself.
    sourceUrl: text("source_url"),
    // curated | proposed | reviewed | rejected. Every hand-written migration and the
    // curated seed write `curated` (the column default). The ingest's automatic
    // proposal step writes `proposed` rows (low weight, rationale "auto — review")
    // that are NOT verdict-bearing: every public read skips `proposed` and
    // `rejected` rows (see isVerdictBearingStatus in netlify/lib/vr-issue-proposals.ts).
    // A reviewer promotes a proposal to `reviewed` via /api/vr-ingest/proposals, after
    // which it is a normal mapping.
    reviewStatus: text("review_status").notNull().default("curated"),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    reviewedBy: text("reviewed_by"),
    // 0..100 — how sure the automatic proposal step was of this key (see
    // scoreProposal in netlify/lib/vr-issue-proposals.ts). Null on every curated
    // or hand-reviewed row that did not come from the proposal step. At or above
    // AUTO_APPROVE_CUTOFF the proposal is auto-approved (reviewed_by = 'auto');
    // below it the row stays 'proposed' in the manual queue.
    confidence: integer(),
  },
  (t) => ({
    // One row per DIRECTION of a key, not per key: a bill whose text advances a
    // key in some sections and cuts against it in others carries both rows
    // (S. 5653; widened by 20261214000000_vr_seed_baaja_s5653.sql).
    uniq: uniqueIndex("vr_measure_issues_unique").on(t.measureId, t.issueKey, t.supportMeaning),
    reviewStatusIdx: index("vr_measure_issues_review_status_idx").on(t.reviewStatus),
    issueIdx: index("vr_measure_issues_issue_idx").on(t.issueKey),
    measureIdx: index("vr_measure_issues_measure_idx").on(t.measureId),
  })
);

// A single recorded vote *event* (a roll call). Amendments, cloture, motions and
// veto overrides are their own roll calls pointing at the same or a child measure;
// `actionType` distinguishes substantive from procedural so the UI can default to
// hiding procedural noise.
export const vrRollcalls = pgTable(
  "vr_rollcalls",
  {
    id: serial().primaryKey(),
    measureId: integer("measure_id")
      .notNull()
      .references(() => vrMeasures.id, { onDelete: "cascade" }),
    chamber: text().notNull(), // house | senate
    congress: integer(),
    session: integer(),
    rollNumber: integer("roll_number"), // official roll-call number
    voteDate: timestamp("vote_date", { withTimezone: true }).notNull(),
    // 'On Passage', 'On Amendment', 'On Motion to Recommit', 'On Cloture', …
    question: text(),
    // passage | amendment | cloture | motion | veto_override | nomination | procedural
    actionType: text("action_type").notNull().default("passage"),
    // passed | failed | agreed_to | rejected
    result: text(),
    // simple | two_thirds | three_fifths
    requiredMajority: text("required_majority").default("simple"),
    // { yea, nay, present, notVoting }
    totals: jsonb().$type<Record<string, number>>().default({}),
    // VERIFIABILITY: direct roll-call URL (clerk.house.gov / senate.gov / Congress.gov).
    sourceUrl: text("source_url").notNull(),
    sourceLabel: text("source_label").default("Congress.gov"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    measureIdx: index("vr_rollcalls_measure_idx").on(t.measureId),
    dateIdx: index("vr_rollcalls_date_idx").on(t.voteDate),
    // A roll call is uniquely identified by chamber+congress+session+number.
    uniq: uniqueIndex("vr_rollcalls_unique").on(
      t.chamber,
      t.congress,
      t.session,
      t.rollNumber
    ),
    // …and for a STATE roll call there is no congress, which makes the index above
    // non-binding: in Postgres a NULL member never collides, so two ingests of the
    // same Utah vote would both be accepted and every member's depth would double.
    // `chamber` carries the jurisdiction for state rows ('utah house'), so
    // chamber + session + roll number is the state identity.
    stateUniq: uniqueIndex("vr_rollcalls_state_unique")
      .on(t.chamber, t.session, t.rollNumber)
      .where(sql`congress IS NULL`),
  })
);

// How one politician voted on one roll call — the high-cardinality table every
// filterable view keys off. `politicianId` is the roster slug (the same id
// openModal() uses and stance data keys), resolved through the SAME id→alias ladder
// the stance helpers use so votes line up with stances.
export const vrMemberVotes = pgTable(
  "vr_member_votes",
  {
    id: serial().primaryKey(),
    rollcallId: integer("rollcall_id")
      .notNull()
      .references(() => vrRollcalls.id, { onDelete: "cascade" }),
    politicianId: text("politician_id").notNull(),
    // yea | nay | present | not_voting
    position: text().notNull(),
    // with_party | against_party | null — crossover flag, computed at ingest time.
    isParty: text("is_party"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    uniq: uniqueIndex("vr_member_votes_unique").on(t.rollcallId, t.politicianId),
    politicianIdx: index("vr_member_votes_politician_idx").on(t.politicianId),
  })
);

// Non-roll-call actions that still count as "doing": sponsorship, co-sponsorship,
// amicus/litigation involvement, committee votes, on-record statements. This is how
// courts (which have no roll call) and sponsorship enter the same issue-keyed
// timeline as floor votes.
export const vrPositions = pgTable(
  "vr_positions",
  {
    id: serial().primaryKey(),
    measureId: integer("measure_id")
      .notNull()
      .references(() => vrMeasures.id, { onDelete: "cascade" }),
    politicianId: text("politician_id").notNull(),
    // sponsor | cosponsor | amicus | plaintiff | committee_vote | statement
    actionType: text("action_type").notNull(),
    // Did the action advance the measure? (drives stance-vs-record like a vote does)
    supports: boolean(),
    actedAt: timestamp("acted_at", { withTimezone: true }),
    // VERIFIABILITY: linkable receipt (bill page, brief, committee record).
    sourceUrl: text("source_url").notNull(),
    note: text().default(""),
  },
  (t) => ({
    uniq: uniqueIndex("vr_positions_unique").on(t.measureId, t.politicianId, t.actionType),
    politicianIdx: index("vr_positions_politician_idx").on(t.politicianId),
    measureIdx: index("vr_positions_measure_idx").on(t.measureId),
  })
);

// The legislative action timeline for a measure — how it actually moved. One row per
// stage (introduced, referred/reported from committee, passed a chamber, sent to the
// President, enacted / vetoed / failed, …). This replaces the timeline the client
// used to synthesize from roll calls alone: every step is dated, attributed to a
// chamber where relevant, and carries its own citable source. Purely additive —
// nothing existing reads or writes this table.
export const vrMeasureActions = pgTable(
  "vr_measure_actions",
  {
    id: serial().primaryKey(),
    measureId: integer("measure_id")
      .notNull()
      .references(() => vrMeasures.id, { onDelete: "cascade" }),
    // introduced | referred_committee | reported_committee | passed_house |
    // passed_senate | resolving_differences | to_president | enacted | vetoed |
    // veto_overridden | failed | other
    stage: text().notNull(),
    chamber: text(), // house | senate | joint | null
    actionDate: timestamp("action_date", { withTimezone: true }),
    // Plain-language description of the step ("House passed, 218–214").
    text: text().notNull().default(""),
    // VERIFIABILITY: the canonical action/roll-call/bill-page URL. Required.
    sourceUrl: text("source_url").notNull(),
    sourceLabel: text("source_label").default("Congress.gov"),
    // Stable ordering when two actions share a date (or a date is unknown).
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    measureIdx: index("vr_measure_actions_measure_idx").on(t.measureId),
    dateIdx: index("vr_measure_actions_date_idx").on(t.actionDate),
  })
);

// Named sub-units of a true omnibus / megabill — one level finer than
// vr_measure_issues. Where measure↔issue tags are the taxonomy, a provision is the
// human-named piece ("Medicaid work requirements"), optionally mapped to an issue
// key + support_meaning so the panel can show exactly what got bundled and which way
// each part cuts. Optional and additive; only the handful of real megabills need it.
export const vrMeasureProvisions = pgTable(
  "vr_measure_provisions",
  {
    id: serial().primaryKey(),
    measureId: integer("measure_id")
      .notNull()
      .references(() => vrMeasures.id, { onDelete: "cascade" }),
    label: text().notNull(),
    description: text().default(""),
    // Optional ISSUE_MAP key (validated in the Function against db/issue-keys.json).
    issueKey: text("issue_key"),
    // yea_supports | yea_opposes — how a yea vote cuts on THIS provision.
    supportMeaning: text("support_meaning").default("yea_supports"),
    sourceUrl: text("source_url"),
    sortOrder: integer("sort_order").notNull().default(0),
    // PROVISION WEIGHT (approved Dec 9, 2026). How strongly this provision pushes
    // on its topic: 0 neutral (tag-only, no side), 1 minor, 2 standard, 4 major.
    // A bill's weight on a topic is the SUM of its live provisions on that topic
    // and direction (no per-bill cap). Null = not yet leveled (the mapping then
    // counts at the standard default). Read by netlify/lib/vr-provision-weights.ts.
    weightLevel: integer("weight_level"),
    // One plain line saying why the provision got its level. Shown on bill pages.
    weightReason: text("weight_reason"),
    // True when the provision was struck before passage and is not in the final
    // text. A removed row is shown as removed and never scored.
    removed: boolean().notNull().default(false),
  },
  (t) => ({
    measureIdx: index("vr_measure_provisions_measure_idx").on(t.measureId),
  })
);

// Distributional Impact Ledger ("Who It Affects") — the class/economic transparency
// layer. One row records ONE cohort's sourced, directional exposure to a measure (or,
// when set, a single named provision of it). It is the third sibling of the Evidence
// Locker's _strength() and the Follow-the-Money _financeSignal(): a transparent,
// reasons-listed, SOURCED structural read of WHO a policy's costs and benefits fall on
// — never a verdict on whether the policy is good or bad. Fully additive; nothing
// existing reads or writes this table.
//
// NEUTRALITY (enforced in the Function and DISTRIBUTIONAL_IMPACT.md):
//   • Every row carries a NOT NULL source_url from a named scorekeeper (CBO, JCT,
//     Treasury OTA, GAO/CRS, or a labelled independent model). The Function refuses
//     to emit any row without one, exactly like every other vr_* record.
//   • `direction` describes WHO is affected and which way — it is not a value
//     judgement. Both cost and benefit rows are expected for a real measure.
//   • Divergent estimates are stored as separate rows (different source_label), so
//     the panel can show disagreement rather than hide it.
export const vrDistributionalImpacts = pgTable(
  "vr_distributional_impacts",
  {
    id: serial().primaryKey(),
    measureId: integer("measure_id")
      .notNull()
      .references(() => vrMeasures.id, { onDelete: "cascade" }),
    // Optional: pin the impact to one named provision of a megabill. Null = whole measure.
    provisionId: integer("provision_id").references(() => vrMeasureProvisions.id, {
      onDelete: "set null",
    }),
    // Which population bears the cost / gets the benefit. One of the defined cohorts:
    // working_middle | small_biz_contractors | large_corporations |
    // high_income_wealth | government_insiders. Anchored to how official scorekeepers
    // slice the data (income quintiles, filer type, etc.) — never a rhetorical label.
    cohort: text().notNull(),
    // benefit | cost | mixed | neutral — direction of the effect for THIS cohort.
    direction: text().notNull().default("mixed"),
    // Optional quantified magnitude, e.g. +2.9 with unit 'pct_after_tax_income'.
    // Stored as numeric so the client can size a bar; null when only qualitative.
    magnitudeValue: numeric("magnitude_value"),
    magnitudeUnit: text("magnitude_unit"), // pct_after_tax_income | usd_10yr | ...
    // Human-readable magnitude when no clean number applies ("~11M fewer insured").
    magnitudeLabel: text("magnitude_label"),
    // What is being measured ("Change in after-tax income, 2027").
    metric: text().notNull().default(""),
    // VERIFIABILITY: the scorekeeper and a direct, citable link. Both required — the
    // Function never emits an impact row that lacks a source.
    sourceLabel: text("source_label").notNull(),
    sourceUrl: text("source_url").notNull(),
    // One-line methodology / caveat note shown under the figure.
    methodology: text().default(""),
    // How verifiable this figure is: strong (official CBO/JCT distributional table) |
    // moderate (single named independent model) | limited (directional inference).
    evidenceStrength: text("evidence_strength").notNull().default("moderate"),
    // As-of date of the underlying estimate, so freshness is always visible.
    asOf: timestamp("as_of", { withTimezone: true }),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    measureIdx: index("vr_distributional_impacts_measure_idx").on(t.measureId),
    cohortIdx: index("vr_distributional_impacts_cohort_idx").on(t.cohort),
  })
);

// ─────────────────────────────────────────────────────────────────────────────
// ✒️ EXECUTIVE ENACTMENT RECORD — the standing log (additive, Phase 1)
// ─────────────────────────────────────────────────────────────────────────────
// The Executive Enactment Record is the second record lane, for figures who cast no
// congressional floor votes: presidents and executives, judged on signed legislation,
// vetoes, executive orders and directives. It shares this schema's issue spine — the
// same vr_measures / vr_measure_issues mappings, validated against the same
// db/issue-keys.json allow-list — so an executive action and a congressional vote sit
// on one issue page and mean the same thing. It carries NO score and NO percentage:
// a roll call has an externally-imposed denominator (the votes the floor scheduled),
// while a president's set of possible orders is unbounded and self-selected, so any
// ratio would divide by a number we invented.
//
// The action itself is a vr_positions row (action_type 'signed' | 'vetoed' | 'issued'
// — that table is already documented as non-roll-call actions that still count as
// "doing"). This table records what happened to it AFTERWARDS, which is the half of
// executive truthfulness with no congressional counterpart: a vote is over when it is
// counted, but an order can be signed, enjoined, and struck down.
//
// APPEND-ONLY BY DESIGN: one row per status CHANGE, never an update in place. A
// mutable column would collapse "signed → enjoined → struck down" to its last value
// and lose the two earlier citations with it. Current standing = latest row by
// effectiveAt; the full set is the timeline.
//
// VERIFIABILITY: sourceLabel and sourceUrl are both NOT NULL, as in every other vr_*
// table. The claim that an action was blocked carries the same burden of proof as the
// claim that it was signed.
export const vrExecActionStatus = pgTable(
  "vr_exec_action_status",
  {
    id: serial().primaryKey(),
    positionId: integer("position_id")
      .notNull()
      .references(() => vrPositions.id, { onDelete: "cascade" }),
    // in_force | partly_blocked | blocked | struck_down | rescinded | superseded |
    // expired | published_dcpd (and the other tokens in that file). Validated in the Function against db/exec-summary-keys.json, the way
    // issue keys are validated against db/issue-keys.json — plain text with no CHECK
    // constraint, so widening the vocabulary is a data change, not a migration.
    status: text().notNull(),
    // When the standing CHANGED (the injunction, the ruling, the rescission) — not
    // when the row was written.
    effectiveAt: timestamp("effective_at", { withTimezone: true }),
    // WHO changed it: the court by name, or the signer for a self-rescission. An
    // unnamed authority is not a citation.
    authority: text().notNull().default(""),
    sourceLabel: text("source_label").notNull(),
    sourceUrl: text("source_url").notNull(),
    // One-line plain-language description, shown on the status timeline.
    note: text().notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    // Matches the current-standing read exactly (latest effectiveAt per position),
    // which runs once per action for every action in a count summary.
    positionIdx: index("vr_exec_action_status_position_idx").on(t.positionId, t.effectiveAt),
    statusIdx: index("vr_exec_action_status_status_idx").on(t.status),
  })
);

// ─────────────────────────────────────────────────────────────────────────────
// ✒️ EXECUTIVE ENACTMENT RECORD — Federal Register draft queue (review-only)
// ─────────────────────────────────────────────────────────────────────────────
// Written ONLY by the Federal Register pull (netlify/functions/exec-fr-cron.mts,
// logic in netlify/lib/exec-fr-core.mjs). One row per presidential document the
// register publishes as an executive order or a proclamation.
//
// NOT PUBLIC. No public endpoint reads these tables. The live record is
// vr_measures / vr_positions / vr_exec_action_status, and public reads join those
// directly, so a draft written there would be published the moment it landed.
// A draft therefore carries the exact rows it WOULD write (`proposed`), and only
// the review endpoint (/api/exec-fr/drafts/:id/approve) copies them in.
//
// Hand-seeded rows are never touched: a draft whose instrument already has a
// vr_measures row is filed as `on_file` and is never promoted.
export const vrExecActionDrafts = pgTable(
  "vr_exec_action_drafts",
  {
    id: serial().primaryKey(),
    // The register's own document number, e.g. "2025-02636". The draft identity.
    documentNumber: text("document_number").notNull(),
    // executive_order | proclamation — the vr_measures.measure_type it would get.
    measureType: text("measure_type").notNull(),
    // The instrument's own number ("14206"), and the display number used by the
    // hand-seeded rows ("Executive Order 14206", "Proclamation 11038").
    instrumentNumber: text("instrument_number"),
    number: text(),
    title: text().notNull().default(""),
    // Roster slug of the signer (trump | biden | obama …), null when unmapped.
    presidentId: text("president_id"),
    presidentName: text("president_name"),
    signingDate: timestamp("signing_date", { withTimezone: true }),
    publicationDate: timestamp("publication_date", { withTimezone: true }),
    citation: text(), // "90 FR 9503"
    sourceUrl: text("source_url").notNull(), // federalregister.gov html_url
    pdfUrl: text("pdf_url"),
    // The register's disposition / executive-order notes, verbatim.
    dispositionNotes: text("disposition_notes").notNull().default(""),
    // The unmodified API record for this document.
    rawDocument: jsonb("raw_document").$type<Record<string, unknown>>().notNull(),
    // Blobs key (store "exec-fr-raw") of the document's raw text, null if not fetched.
    rawTextRef: text("raw_text_ref"),
    // { measure, position, statuses[] } — the vr_* rows approval would write.
    proposed: jsonb().$type<Record<string, unknown>>().notNull(),
    // proposed | approved | rejected | on_file
    reviewStatus: text("review_status").notNull().default("proposed"),
    // The hand-seeded (or previously promoted) vr_measures row for this instrument.
    existingMeasureId: integer("existing_measure_id"),
    promotedMeasureId: integer("promoted_measure_id"),
    promotedPositionId: integer("promoted_position_id"),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    reviewedBy: text("reviewed_by"),
    reviewNote: text("review_note"),
    draftVersion: text("draft_version").notNull(),
    fetchedAt: timestamp("fetched_at", { withTimezone: true }).defaultNow().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("vr_exec_action_drafts_document_unique").on(t.documentNumber),
    index("vr_exec_action_drafts_review_status_idx").on(t.reviewStatus),
    index("vr_exec_action_drafts_number_idx").on(t.number),
    check(
      "vr_exec_action_drafts_review_status_check",
      sql`${t.reviewStatus} in ('proposed', 'approved', 'rejected', 'on_file')`
    ),
  ]
);

// One relation a draft's document declares to another instrument: it revokes,
// amends or supersedes it, or the register notes it was revoked / amended /
// superseded BY it. Read from the register's disposition notes and from the
// document's own operative text ("… is hereby revoked").
//
// A revocation of an instrument already on file carries `proposedStatus` — the
// vr_exec_action_status row (rescinded / superseded) it would append to the
// target's position. That row is written only by /api/exec-fr/links/:id/apply.
// Amendments have no standing token, so they are recorded and never applied.
export const vrExecActionLinks = pgTable(
  "vr_exec_action_links",
  {
    id: serial().primaryKey(),
    draftId: integer("draft_id")
      .notNull()
      .references(() => vrExecActionDrafts.id, { onDelete: "cascade" }),
    // revokes | amends | supersedes | revoked_by | amended_by | superseded_by
    relation: text().notNull(),
    // executive_order | proclamation
    targetType: text("target_type").notNull(),
    targetNumber: text("target_number").notNull(), // "13985"
    targetDate: text("target_date"), // as written: "January 20, 2021"
    partial: boolean().notNull().default(false),
    // register_notes | document_text
    detectedFrom: text("detected_from").notNull(),
    // The note line or sentence the link was read from, verbatim.
    evidence: text().notNull().default(""),
    // Resolved on every run: the vr_measures row / issued position the link points at.
    targetMeasureId: integer("target_measure_id"),
    targetPositionId: integer("target_position_id"),
    targetDraftId: integer("target_draft_id"),
    proposedStatus: jsonb("proposed_status").$type<Record<string, unknown> | null>(),
    // proposed | applied | dismissed | record_only
    reviewStatus: text("review_status").notNull().default("proposed"),
    appliedStatusId: integer("applied_status_id"),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    reviewedBy: text("reviewed_by"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("vr_exec_action_links_unique").on(t.draftId, t.relation, t.targetType, t.targetNumber),
    index("vr_exec_action_links_target_idx").on(t.targetType, t.targetNumber),
    index("vr_exec_action_links_review_status_idx").on(t.reviewStatus),
  ]
);

// ─────────────────────────────────────────────────────────────────────────────
// Write-rate limits — fixed-window counters for anonymous write endpoints
// ─────────────────────────────────────────────────────────────────────────────
// The People's Mandate write routes accept a client-minted participant key, which
// means the only thing standing between the proposal list and a script is a
// counter. This table is that counter.
//
// SHAPE: one row per (endpoint, actor, window). `bucket` is an opaque key the
// Function builds and the database never has to interpret —
//   sha256(endpoint + "|" + participantKey + "|" + clientIp + "|" + windowStart)
// truncated to 40 hex chars. Because the window start is INSIDE the key, a new
// window is a new row: the whole check is one upsert that increments `hits` and
// returns the new value, with no read-modify-write race to lose.
//
// PRIVACY: the raw IP and the raw participant key are inputs to that hash and are
// never stored, logged, or recoverable from it. A row says "some actor made N
// requests to this endpoint in this minute" and nothing more. `windowStart` is
// kept in the clear (outside the hash it is not identifying) purely so old rows
// can be swept by age.
//
// NOT MODERATION: exceeding a limit delays a request. It does not flag a person,
// score anyone, or write anything a reader ever sees. Nothing in this table is
// evidence about anybody.
export const pdxRateLimits = pgTable(
  "pdx_rate_limits",
  {
    id: serial().primaryKey(),
    // Opaque hash of endpoint + actor + window start. See the note above.
    bucket: text().notNull(),
    // Requests counted in this window so far.
    hits: integer().notNull().default(0),
    // Start of the fixed window this row counts, kept for age-based sweeping.
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => ({
    // The upsert target: one counter per (endpoint, actor, window).
    bucketUniq: uniqueIndex("pdx_rate_limits_bucket_unique").on(t.bucket),
    // Age sweep reads by window start only.
    windowIdx: index("pdx_rate_limits_window_idx").on(t.windowStart),
  })
);

// ─────────────────────────────────────────────────────────────────────────────
// vr_vote_correction_overlays — corrections to the formal record, without a deploy
// ─────────────────────────────────────────────────────────────────────────────
// The mirror of netlify/database/migrations/20260925000000_create_vr_vote_correction_overlays.sql,
// which carries the full rationale. In short: every fix to a member-vote cell used
// to be migration-bound, so a provable error waited for a release. This table holds
// proposed and approved corrections; reads overlay APPROVED rows on top of the
// stored value in netlify/lib/vr-corrections.ts. The stored cell is never mutated
// by this path, and the applied migrations stay append-only and untouched.
//
// A CORRECTION IS A DISCLOSURE, NOT A REWRITE. reason, source_url, proposer,
// reviewer and both timestamps are all required or recorded, and the read path
// emits them beside the corrected value so a reader can see that a cell was
// corrected, by whom and on what evidence. That is the whole point: a correction
// nobody can audit is indistinguishable from a quiet edit.
//
// FAIL CLOSED. Only status='approved' is read. A correction applies only while the
// cell still holds `storedValue` — the value the reviewer actually examined — so a
// re-ingest that changes the cell makes the correction stale rather than
// re-imposing it on data nobody reviewed. `proposedValue` must be in the shipped
// vocabulary of its column (CHECK constraints in the migration restate this).
//
// WHAT IT CANNOT DO. It cannot create a vote: the FK means it can only point at a
// roll call that already exists, and the overlay can only move a cell BETWEEN
// recorded values. A missing vote stays missing and the archive keeps saying "no
// formal read". It cannot touch issue mappings, support_meaning, weights, Direction
// Match or any publication floor — a wrong DIRECTION is a curator judgement under
// db/vr-ingest-runbook.md rule 22 and is still a migration, deliberately.
export const vrVoteCorrectionOverlays = pgTable(
  "vr_vote_correction_overlays",
  {
    id: serial().primaryKey(),
    // rollcall_id + politician_id is vr_member_votes' unique key, so a correction
    // names exactly one cell and cannot be vague about which.
    rollcallId: integer("rollcall_id")
      .notNull()
      .references(() => vrRollcalls.id, { onDelete: "cascade" }),
    politicianId: text("politician_id").notNull(),
    // position | is_party — the only two correctable columns.
    field: text().notNull(),
    // THE MATCH GUARD: the value the reviewer examined. '' means the cell was NULL.
    storedValue: text("stored_value").notNull(),
    proposedValue: text("proposed_value").notNull(),
    // Denormalised roll-call identity, so the audit row stays legible on its own.
    chamber: text(),
    congress: integer(),
    session: integer(),
    rollNumber: integer("roll_number"),
    // Both required. A correction without a reason is an assertion; a correction
    // without a citable source is an opinion.
    reason: text().notNull(),
    sourceUrl: text("source_url").notNull(),
    sourceLabel: text("source_label").default(""),
    // pending → approved | rejected | superseded. Only 'approved' is ever read.
    status: text().notNull().default("pending"),
    proposedBy: text("proposed_by").notNull(),
    proposedByLabel: text("proposed_by_label").default(""),
    proposedAt: timestamp("proposed_at", { withTimezone: true }).defaultNow().notNull(),
    reviewedBy: text("reviewed_by"),
    reviewedByLabel: text("reviewed_by_label").default(""),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    reviewNote: text("review_note").default(""),
  },
  (t) => ({
    // The read path's lookup: every approved correction for one politician.
    politicianIdx: index("vr_vco_politician_idx").on(t.politicianId, t.status),
    rollcallIdx: index("vr_vco_rollcall_idx").on(t.rollcallId),
    // The moderation queue's lookup.
    statusIdx: index("vr_vco_status_idx").on(t.status, t.proposedAt),
    // NOTE: the migration also creates vr_vco_approved_unique, a UNIQUE index
    // PARTIAL on status='approved' (one approved correction per cell per field,
    // while the history of what was proposed and rejected stays unconstrained).
    // Declared there rather than here because the partial predicate is the point.
  })
);

// ─────────────────────────────────────────────────────────────────────────────
// DISTRICT DISCUSSION — phase 0, the room next to the file
// ─────────────────────────────────────────────────────────────────────────────
// WHAT THIS IS. Four tables that stand up one room per (district, issue) and
// nothing else. A room is a place where verified neighbours in one district will
// later talk about one issue. It is not a feed, not a board, not a comment
// section, and it is not attached to any person.
//
// WHAT IT DELIBERATELY IS NOT, AND WHY THE COLUMNS ARE MISSING RATHER THAN
// DEFAULTED. There is no score, no vote, no reaction, no reply tally, no
// ranking column and no party column. Those are not "off" — they do not exist,
// because a column that counts is a column something will eventually rank, and
// a ranked room is a poll wearing a conversation's clothes. Nothing here ever
// becomes a number on a person's file: no count reaches person-file.js, nothing
// is summed into a "mandate %", and no row in these tables is readable by the
// formal record, Word vs Action, Direction Match, the finance lane, the
// alignment tool or Door 2's picks. The knowledge tools stay free of this and
// this stays free of them. The prefix is `dd_` so it can never be mistaken for,
// or joined against, the `vr_` formal record, the `cee_` evidence exchange or
// the `pdx_` free-conversation forum — this is a fourth thing and shares no row
// with any of the three.
//
// PHASE 0 IS SCHEMA ONLY. No reader surface queries these tables, no Function
// writes to them, and there is no route, nav entry or mount that renders them.
// Auth and residency are RESERVED columns, not implemented behaviour: nothing
// checks identity or residency in this pass.
//
// FAIL CLOSED IS A FOREIGN KEY, NOT A HOPE. Both vocabularies are their own
// tables and both are referenced, so the database itself refuses a room that
// names a district the app cannot resolve or an issue the app does not ship.
// Neither `district_id` nor `issue_key` is free text at any point.

// The district vocabulary. Seeded ONLY from districts the app already maps — the
// curated area table KEY_RACES_LOCATIONS in ballot-breakdown.js, which is the
// same source the ballot resolves a reader's own seat from. Nothing here is
// invented: a district Utah has but the curated map does not carry gets no row,
// so a room for it cannot be created, which is the honest answer while the app
// still cannot tell a reader that seat is theirs.
//
// `district_id` speaks Door 2's seat language where that language exists. Door 2
// names district seats with the keys `house`, `statesenate` and `statehouse`
// (voter-hub-location.js's levels, compare-hub.js's _myteamDistrictNum), and it
// has no composed per-district identifier at all — so the id is that seat key
// with the two parts it was always missing, state and number, around it:
//
//   ut-house-2          U.S. House, Utah district 2
//   ut-statesenate-6    Utah State Senate district 6
//   ut-statehouse-15    Utah State House district 15
//
// Only the three geometric seat classes appear. Statewide seats (U.S. Senate,
// Governor) and local offices carry no district and are absent by construction,
// not by filter — see DISTRICT_MAPS.md, which is also where the rule lives that
// a state widens only when all five of its requirements are true. `ut-` is the
// only state prefix today for exactly that reason: districtsResolvable is true
// in Utah and nowhere else, and this table says the same thing in rows.
export const ddDistricts = pgTable(
  "dd_districts",
  {
    // Composed, stable, and the only thing a thread may name.
    districtId: text("district_id").primaryKey(),
    // Two-letter postal code, uppercase. Kept alongside the composed id so a
    // reader of this table does not have to parse the id to know the state.
    state: text().notNull(),
    // Door 2's seat key: house | statesenate | statehouse.
    seatKey: text("seat_key").notNull(),
    districtNumber: integer("district_number").notNull(),
    // Human label for an admin view ("Utah State Senate District 6").
    label: text().notNull(),
  },
  (t) => [
    index("dd_districts_state_seat_idx").on(t.state, t.seatKey, t.districtNumber),
    // The three geometric seat classes, plus the two statewide classes that
    // have a board (gov, us-senate — district_id is the board key, ut-gov /
    // ut-us-senate-<pid>, and the number is 0). A local seat has no board and
    // cannot be written here. See 20261113000000_dd_districts_every_board_seat.
    check(
      "dd_districts_seat_key_check",
      sql`${t.seatKey} in ('house', 'statesenate', 'statehouse', 'gov', 'us-senate', 'national')`
    ),
    check("dd_districts_state_check", sql`${t.state} ~ '^[A-Z]{2}$'`),
    check(
      "dd_districts_number_check",
      sql`${t.districtNumber} > 0 OR (${t.seatKey} in ('gov', 'us-senate', 'national') AND ${t.districtNumber} = 0)`
    ),
  ]
);

// The issue vocabulary. Seeded from db/issue-keys.json — the generated mirror of
// ISSUE_MAP in alignment-tool.js, which is the shipped key set (125 keys today).
// A room is about one of those keys or it does not exist. There is no free-text
// topic column and no "other" key: a topic nobody has shipped an issue file for
// is a room with nothing to stand next to, and inventing a key here would put a
// vocabulary decision in a discussion table instead of in ISSUE_MAP, where the
// repo makes those decisions (see db/vr-issue-key-proposals.md and the F6 rule-5
// refusal that kept a District key out of the vocabulary).
export const ddIssueKeys = pgTable(
  "dd_issue_keys",
  {
    issueKey: text("issue_key").primaryKey(),
  },
  (t) => [check("dd_issue_keys_shape_check", sql`${t.issueKey} ~ '^[a-z0-9_]+$'`)]
);

// A room: exactly one per (district, issue). The unique key IS the product rule
// — one district, one issue, one conversation. There is no way to open a second
// room on the same pair, so there is no competition between rooms and nothing to
// rank. Both columns are foreign keys, which is what makes an unmapped district
// or an unshipped issue a write that the database refuses rather than a row a
// reader later has to be protected from.
export const ddThreads = pgTable(
  "dd_threads",
  {
    id: serial().primaryKey(),
    districtId: text("district_id")
      .notNull()
      .references(() => ddDistricts.districtId, { onDelete: "restrict" }),
    issueKey: text("issue_key")
      .notNull()
      .references(() => ddIssueKeys.issueKey, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    // The rule: one room per district per issue.
    uniqueIndex("dd_threads_district_issue_unique").on(t.districtId, t.issueKey),
    index("dd_threads_district_idx").on(t.districtId),
    index("dd_threads_issue_idx").on(t.issueKey),
  ]
);

// A post in a room. Body, when, and optionally where the author got it.
//
// AUTHOR IS RESERVED, NOT WIRED. `userId` is nullable and `verifiedResident` is
// a default-false boolean because phase 0 ships the shape of identity without
// any of its behaviour: no Veriff, no Stripe, no residency check, no session
// read. Nothing in this pass sets either column, and nothing reads them. They
// exist now so that turning them on later is a write path and a backfill, not a
// migration that changes the primary key of a conversation.
//
// `sourceUrl` is optional and carries no weight. It is not evidence, it is not
// graded against EVIDENCE_STRENGTH.md, it does not promote anything into the
// Evidence Locker, and it is not a citation the formal record will ever read. A
// neighbour linking a news story in a room has linked a news story in a room.
//
// NO LLM WRITES HERE. Every row in this table is a person's own sentence. There
// is no generated-body path, no summarizer, no AI triage column, and phase 1
// does not add one.
export const ddPosts = pgTable(
  "dd_posts",
  {
    id: serial().primaryKey(),
    threadId: integer("thread_id")
      .notNull()
      .references(() => ddThreads.id, { onDelete: "cascade" }),
    // ── Reserved: identity and residency (see the note above) ─────────────
    userId: text("user_id"),
    verifiedResident: boolean("verified_resident").notNull().default(false),
    // ── The post itself ───────────────────────────────────────────────────
    body: text().notNull(),
    sourceUrl: text("source_url"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    // The only read a room will ever need: this room, oldest first.
    index("dd_posts_thread_created_idx").on(t.threadId, t.createdAt),
  ]
);

// ─────────────────────────────────────────────────────────────────────────────
// DISTRICT DISCUSSION — phase 2, residency as a FACT rather than a client guess
// ─────────────────────────────────────────────────────────────────────────────
// WHAT THIS IS. One row per (person, district) recording whether this app has
// established that they live there, how that was established, and when a human
// looked at it. It is the table the write gate reads, and it is the ONLY thing
// that can open a composer.
//
// WHY IT IS A ROW AND NOT A CLAIM ON THE REQUEST. The only location signal the
// rest of the app holds is window._currentVoterLocation — a zip or a pin the
// reader typed themselves, which is how Who Represents Me can answer "which
// district am I in" without knowing anything about who is asking. That answer is
// useful for showing somebody their own seats and it is NOT residency: a reader
// can retype it at will, and a badge that says "verified in this district" has
// to mean more than "you told us so". So residency lives here, keyed on the
// verified Firebase uid, written only by a path that authenticates the writer,
// and never inferred from a request body.
//
// THE THREE STATES, AND WHAT EACH ONE CAN DO.
//   pending   somebody said they live here. Reads. CANNOT POST. Nothing on the
//             surface calls a pending row "verified".
//   verified  established. Can post in THIS district and nowhere else.
//   revoked   was verified, is not any more. Reads. Cannot post. Kept as a row
//             rather than deleted so the history of a reversal survives it.
//
// METHOD IS PART OF THE FACT. A status is only as good as how it was reached, so
// the two are stored together and the gate reads both: only the methods in
// RESIDENCY_METHODS_VERIFYING (netlify/lib/district-room-core.mjs) can carry a
// verified status into a claim. In this pass that is `admin_grant` alone. A
// `self_attest` row is a request, and a `location_pin` row — which nothing
// writes today — could never post even if some future code path set its status
// to verified by mistake. The vendor check named in the seam (verifyVendor) is
// NOT wired in this pass: no Stripe, no Veriff, no ID upload, no third call.
//
// STILL NOT A PROFILE. There is no name, no email, no address, no zip, no
// coordinate and no document in this table. It holds a uid, a district key the
// app already maps, a status, and two timestamps. It is not readable by the
// formal record (vr_*), the evidence exchange (cee_*), the open forum (pdx_*),
// Direction Match, Word vs Action, the finance lane, the Eye, the Utah ingest or
// the offline pack, and no count from it reaches a person file.
export const ddResidency = pgTable(
  "dd_residency",
  {
    id: serial().primaryKey(),
    // The verified Firebase uid, exactly as dd_posts.user_id spells it. Never a
    // handle, never an email.
    userId: text("user_id").notNull(),
    // The district this row is about. A foreign key, so residency cannot be
    // recorded for a district the app does not map — the same fail-closed
    // arrangement dd_threads.district_id has.
    districtKey: text("district_key")
      .notNull()
      .references(() => ddDistricts.districtId, { onDelete: "restrict" }),
    status: text().notNull().default("pending"),
    method: text().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    // When a human last looked. Null on a self-attested request that nobody has
    // reviewed, which is exactly what "pending" means.
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  },
  (t) => [
    // One row per person per district. A person legitimately has three district
    // seats (U.S. House, State Senate, State House), so several rows per person
    // are correct and several rows for the SAME district are not.
    uniqueIndex("dd_residency_user_district_unique").on(t.userId, t.districtKey),
    index("dd_residency_district_status_idx").on(t.districtKey, t.status),
    check("dd_residency_status_check", sql`${t.status} in ('pending', 'verified', 'revoked')`),
    check(
      "dd_residency_method_check",
      sql`${t.method} in ('admin_grant', 'self_attest', 'location_pin', 'vendor')`
    ),
  ]
);

// ─────────────────────────────────────────────────────────────────────────────
// 🗳️ THE DISTRICT ROOM'S ONE POLL (phase 3, additive)
// ─────────────────────────────────────────────────────────────────────────────
// ONE structured question per room, and this is the only table it needs.
//
// WHY THERE IS NO `dd_polls` TABLE. A poll here has no content of its own. The
// question is fixed copy (COPY.pollQuestion in netlify/lib/district-room-core.mjs)
// and the options are the three fixed poles Support / Oppose / Mixed — the same
// poles My Stances already spends. A dd_polls row would therefore hold nothing
// but the (district, issue) pair the room is already named by, and it would be a
// row somebody could insert a SECOND of. So the poll is not a row: it IS the
// room. "Exactly one poll per (district, issue)" is not a rule this code
// remembers to enforce — it is a thing the schema cannot express otherwise,
// because there is no poll identifier anywhere in it to have two of.
//
// WHAT A ROW IS. One person's answer in one room: (district_key, issue_key,
// user_id) → one of three choices. The unique index on that triple is what makes
// "one vote per person, and changing it overwrites" true in the database rather
// than in a code path — the Function's only write is an upsert onto it, so a
// second answer REPLACES the first and can never double-count.
//
// WHAT IS NOT HERE. No weight, no score, no percentage and no derived total: the
// results are three integers the Function counts at read time and the client
// prints as "N support · N oppose · N mixed". Nothing joins this table to
// dd_posts, so a post is never promoted, ranked or reordered by an answer, and an
// answer is never inferred from post text. No pid, no party, no name and no
// location. Nothing here is read by the formal record (vr_*), the evidence
// exchange (cee_*), the open forum (pdx_*), Direction Match, Word vs Action, the
// finance lane, Mandate scoring, the Eye, the Utah ingest or the offline pack,
// and no number from it reaches a person file.
export const ddPollVotes = pgTable(
  "dd_poll_votes",
  {
    id: serial().primaryKey(),
    // The room, named the same way dd_threads names it — two foreign keys, so an
    // answer cannot exist for a district the app does not map or an issue it does
    // not ship.
    districtKey: text("district_key")
      .notNull()
      .references(() => ddDistricts.districtId, { onDelete: "restrict" }),
    issueKey: text("issue_key")
      .notNull()
      .references(() => ddIssueKeys.issueKey, { onDelete: "restrict" }),
    // The verified Firebase uid, exactly as dd_posts and dd_residency spell it.
    // Written so one person answers once; never selected into a response.
    userId: text("user_id").notNull(),
    // One of three, and the CHECK below is the schema's own refusal of a fourth.
    choice: text().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    // When they last changed their mind. An overwrite, not a second row.
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    // ONE ANSWER PER PERSON PER ROOM. The upsert in the Function targets exactly
    // this index, so changing an answer replaces it.
    uniqueIndex("dd_poll_votes_room_user_unique").on(t.districtKey, t.issueKey, t.userId),
    // The read: three grouped counts for one room.
    index("dd_poll_votes_room_choice_idx").on(t.districtKey, t.issueKey, t.choice),
    check("dd_poll_votes_choice_check", sql`${t.choice} in ('support', 'oppose', 'mixed')`),
  ]
);

// ─────────────────────────────────────────────────────────────────────────────
// DISTRICT VOICE — voice_* (slice 1)
// ─────────────────────────────────────────────────────────────────────────────
// The belonging layer: one PLACE per Utah seat where a verified neighbour answers
// one poll and posts one short take. Five tables, and they are the FIFTH family
// in this file — they share no row with the other four:
//
//   · vr_*          the formal record         (roll calls, citations)
//   · cee_*         the evidence exchange     (triaged, can graduate)
//   · pdx_forum_*   the open board            (any topic, ranked by votes)
//   · dd_*          the District Room         (one district, one issue)
//   · voice_*       THIS — one seat, one poll, issue-keyed takes
//
// WHY NOT dd_posts / dd_poll_votes. A take is keyed to a SEAT and carries an
// issue key, so a seat's feed is one list across issues rather than one list per
// (district, issue) thread; a take is 280 characters where dd_posts has no
// ceiling; and slice 1's poll has a STORED question with two-to-four STORED
// options where dd_poll_votes has neither. Migration
// 20261103000000_create_voice_tables.sql carries the long form of that decision.
// Nothing here reads, writes or joins a dd_* table.
//
// THE WALLS, AS COLUMNS THAT DO NOT EXIST. No party, no score, no upvote, no
// reaction, no reply parent, no rank, no weight, no percentage and no stored
// total. There is no pid, measure id, roll call, citation, stance or finance
// column either: Voice never writes the formal record, Direction Match, Word vs
// Action, the finance lane or a baseline-from-record, and it holds no key into
// any of them. No table below can express a composite "district mood" number.
//
// THE TWO BORROWED VOCABULARIES are foreign keys, not free text, so a seat the
// app does not map and an issue it does not ship cannot have a poll, a take or a
// resident:  seatKey → ddDistricts.districtId,  issueKey → ddIssueKeys.issueKey.
//
// AN AUTHOR HASH, NOT A UID. Every person-shaped column is `authorHash` —
// sha256(uid + ':' + seatKey), truncated, computed in
// netlify/lib/district-voice-core.mjs. Stable for one person in one seat, which is
// what "one answer per person" and "act on a report" need; different for that
// person in the next seat, so two seats' rows cannot be joined into a profile.
// The verified Firebase uid is never stored here and never leaves the Function.

// One active poll per seat, tied to ONE issue key. The partial unique index is
// what makes "one active" a property of the schema rather than a rule a caller
// remembers: a seat may keep any number of retired polls and can never have two
// live ones.
export const voicePolls = pgTable(
  "voice_polls",
  {
    id: serial().primaryKey(),
    seatKey: text("seat_key")
      .notNull()
      .references(() => ddDistricts.districtId, { onDelete: "restrict" }),
    // The issue the poll is about — and the same key the district file's "This
    // week" strip asks the formal record for the member's latest act on.
    issueKey: text("issue_key")
      .notNull()
      .references(() => ddIssueKeys.issueKey, { onDelete: "restrict" }),
    // Stored copy, because slice 1's question is per-seat rather than one fixed
    // sentence. There is no route that writes it: a poll is seeded.
    question: text().notNull(),
    active: boolean().default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("voice_polls_seat_idx").on(t.seatKey),
    check("voice_polls_question_len_check", sql`char_length(${t.question}) between 1 and 200`),
  ]
);

// Two to four options, issue-sided or plain yes/no. The count is enforced by the
// write path and the seed (a row constraint cannot count its siblings); what the
// schema enforces is that an ANSWER can only name an option that exists, through
// the composite foreign key on voicePollAnswers. No pid column and no party
// column, so an option is a side of an issue and cannot be a person.
export const voicePollOptions = pgTable(
  "voice_poll_options",
  {
    id: serial().primaryKey(),
    pollId: integer("poll_id")
      .notNull()
      .references(() => voicePolls.id, { onDelete: "cascade" }),
    optionKey: text("option_key").notNull(),
    label: text().notNull(),
    sortOrder: integer("sort_order").default(0).notNull(),
  },
  (t) => [
    // The composite an answer's foreign key points at.
    uniqueIndex("voice_poll_options_poll_key_unique").on(t.pollId, t.optionKey),
    index("voice_poll_options_poll_order_idx").on(t.pollId, t.sortOrder),
    check("voice_poll_options_key_shape_check", sql`${t.optionKey} ~ '^[a-z0-9_]+$'`),
    check("voice_poll_options_label_len_check", sql`char_length(${t.label}) between 1 and 60`),
  ]
);

// One answer per person per poll. The upsert in the Function targets the unique
// index below, so changing an answer replaces it and a count can never
// double-count anybody. No percentage, no weight, no stored total: results are one
// integer per option, grouped at read time.
export const voicePollAnswers = pgTable(
  "voice_poll_answers",
  {
    id: serial().primaryKey(),
    pollId: integer("poll_id")
      .notNull()
      .references(() => voicePolls.id, { onDelete: "cascade" }),
    optionKey: text("option_key").notNull(),
    authorHash: text("author_hash").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("voice_poll_answers_poll_author_unique").on(t.pollId, t.authorHash),
    index("voice_poll_answers_poll_option_idx").on(t.pollId, t.optionKey),
  ]
);

// A take: { seatKey, issueKey | holderPid, body <= 280, createdAt, authorHash }
// and nothing else. The ceiling is a CHECK rather than a client rule, so a body
// that got past a caller still cannot land. No party field and no reply parent;
// likes live in voiceTakeLikes, never on the row.
export const voiceTakes = pgTable(
  "voice_takes",
  {
    id: serial().primaryKey(),
    seatKey: text("seat_key")
      .notNull()
      .references(() => ddDistricts.districtId, { onDelete: "restrict" }),
    // MUST exist in the shipped ISSUE_MAP vocabulary. Refused by the core's gate,
    // by the vocabulary read in the Function, and finally by this foreign key —
    // three refusals, the last of which no code path can forget.
    // NULL ONLY ON A GENERAL-ROOM COMMENT (20261117000000): exactly one of
    // issueKey and holderPid is set, by CHECK.
    issueKey: text("issue_key")
      .references(() => ddIssueKeys.issueKey, { onDelete: "restrict" }),
    // The general room's thread key with seatKey: the roster's sitting member
    // when the comment was written (netlify/lib/seat-holders.mjs). Null on an
    // issue comment — issue threads stay on the seat.
    holderPid: text("holder_pid"),
    body: text().notNull(),
    authorHash: text("author_hash").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    // One seat, NEWEST FIRST, capped at twenty.
    index("voice_takes_seat_created_idx").on(t.seatKey, t.createdAt.desc()),
    index("voice_takes_seat_issue_idx").on(t.seatKey, t.issueKey),
    index("voice_takes_seat_holder_created_idx").on(t.seatKey, t.holderPid, t.createdAt.desc()),
    check("voice_takes_body_len_check", sql`char_length(${t.body}) between 1 and 280`),
    check("voice_takes_room_check", sql`(${t.issueKey} IS NOT NULL AND ${t.holderPid} IS NULL) OR (${t.issueKey} IS NULL AND ${t.holderPid} IS NOT NULL AND ${t.holderPid} ~ '^[a-z][a-z0-9_]*$')`),
  ]
);

// One like per (comment, liker). The liker is the same anonymous seat-scoped
// hash voiceTakes carries, never a uid; the unique index makes a second like a
// no-op. Only counts are ever read out.
export const voiceTakeLikes = pgTable(
  "voice_take_likes",
  {
    id: serial().primaryKey(),
    takeId: integer("take_id")
      .notNull()
      .references(() => voiceTakes.id, { onDelete: "cascade" }),
    seatKey: text("seat_key")
      .notNull()
      .references(() => ddDistricts.districtId, { onDelete: "restrict" }),
    likerHash: text("liker_hash").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("voice_take_likes_take_liker_unique").on(t.takeId, t.likerHash),
    index("voice_take_likes_take_idx").on(t.takeId),
  ]
);

// The Layton composer boards' per-issue poll: one row per (seat, issue, person),
// Support / Oppose / Not sure. No poll row — the (seat, issue) pair IS the poll,
// so a second poll for the same pair cannot be expressed. Same seat-scoped author
// hash as voiceTakes, never a uid. The upsert in district-board-poll.mts targets
// the unique index, so changing a vote overwrites it. Counts are grouped at read
// time; nothing here is a percentage, a weight or a score.
export const voicePollVotes = pgTable(
  "voice_poll_votes",
  {
    id: serial().primaryKey(),
    seatKey: text("seat_key")
      .notNull()
      .references(() => ddDistricts.districtId, { onDelete: "restrict" }),
    issueKey: text("issue_key")
      .notNull()
      .references(() => ddIssueKeys.issueKey, { onDelete: "restrict" }),
    authorHash: text("author_hash").notNull(),
    choice: text().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("voice_poll_votes_seat_issue_author_unique").on(t.seatKey, t.issueKey, t.authorHash),
    index("voice_poll_votes_seat_issue_choice_idx").on(t.seatKey, t.issueKey, t.choice),
    // Three poles on every issue; the Get Money Out of Politics poll alone asks
    // which way, so campaign_finance also takes its seven named options.
    check(
      "voice_poll_votes_choice_check",
      sql`${t.choice} in ('support', 'oppose', 'not_sure') or (${t.issueKey} = 'campaign_finance' and ${t.choice} in ('cap_individual', 'cap_total', 'public_match', 'cooling_off', 'ban_stock_buys', 'dark_money', 'none'))`
    ),
  ]
);

// The verified-residency flag the write gate reads, one row per (person, seat).
//
//   method 'location_match' is slice 1: a signed-in reader whose saved ballot
//   location names a county the app maps AND a house district that county
//   actually contains, resolving to THIS seat. It is a consistency check on the
//   reader's own datum, not an identity check, and the Function re-runs it on
//   every write — so a row alone grants nothing and changing the saved location
//   closes the composer immediately.
//
//   method 'vendor' is reserved for the ID check that is NOT wired in this pass.
//   No Stripe Identity call, no Veriff call, no upload and no charge exists in
//   this repo. The seam is window.PDXVoice.verify() on the client and
//   verifyVendor() in the core, and nothing writes this method today.
//
// Not a profile: no name, no email, no address, no zip, no coordinate, no
// document. The count of verified rows is what the file prints instead of a fake
// feed when a seat has no neighbours yet.
export const voiceResidency = pgTable(
  "voice_residency",
  {
    id: serial().primaryKey(),
    seatKey: text("seat_key")
      .notNull()
      .references(() => ddDistricts.districtId, { onDelete: "restrict" }),
    authorHash: text("author_hash").notNull(),
    status: text().default("pending").notNull(),
    method: text().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("voice_residency_seat_author_unique").on(t.seatKey, t.authorHash),
    index("voice_residency_seat_status_idx").on(t.seatKey, t.status),
    check("voice_residency_status_check", sql`${t.status} in ('pending', 'verified', 'revoked')`),
    check("voice_residency_method_check", sql`${t.method} in ('location_match', 'vendor')`),
  ]
);

// The membership flag: one row per ACCOUNT, never per seat. Membership is a $20
// yearly Stripe subscription, and it does exactly one thing — it lifts the daily
// cap (3 comments, 5 poll votes a day per seat) on seats the account is ALREADY
// vendor-verified for. It is not residency: nothing here names a seat, nothing
// here is read by the residency gate, and no code path turns a row here into a
// voice_residency row.
//
//   account_hash  sha256('member:' + uid), truncated — not the uid, and not the
//                 seat-scoped author hash, so this row cannot be joined to a post.
//   status        active | inactive. Only the signature-checked Stripe webhook
//                 writes it, and only for STRIPE_PRICE_ID.
//   subscription_id  the Stripe subscription that set it, so a stale event for an
//                 older subscription cannot clear a newer one.
//   last_event_at the Stripe event time that last moved the row; an older event
//                 arriving late is ignored.
//
// No name, email, customer id, card, amount or seat. Never on a board's JSON.
export const voiceMembership = pgTable(
  "voice_membership",
  {
    id: serial().primaryKey(),
    accountHash: text("account_hash").notNull(),
    status: text().notNull(),
    tier: text().notNull().default("member"),
    subscriptionId: text("subscription_id").notNull(),
    currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }),
    lastEventAt: timestamp("last_event_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("voice_membership_account_unique").on(t.accountHash),
    check("voice_membership_status_check", sql`${t.status} in ('active', 'inactive')`),
    check("voice_membership_tier_check", sql`${t.tier} in ('member', 'ultra')`),
  ]
);

// The ONE-TIME SELF-PAY CHECK: one row per paid Stripe Checkout session. A
// signed-in account that is not a member may pay once ($3) for the ID and
// address check; the signed Stripe webhook (checkout.session.completed for
// STRIPE_VERIFY_PRICE_ID and nothing else) inserts one row granting 3 starts.
// POST /api/residency-verify spends one start, with an atomic decrement, only
// when Didit hands back a session URL. It is NOT residency: nothing here names
// a seat, and only the signed Didit decision writes voice_residency. Paying,
// refunding or a chargeback never writes or clears a residency row.
//
//   account_hash      sha256('member:' + uid), truncated — the same account hash
//                     as voice_membership; not the uid, and not the seat-scoped
//                     author hash, so a row cannot be joined to a post.
//   checkout_id       the Stripe Checkout session that paid. Unique, so a
//                     webhook Stripe sends twice grants once.
//   starts_remaining  Didit starts left on this payment; never below zero.
//
// No name, email, customer id, card, amount or seat. Never on a board's JSON.
export const voiceVerifyCredit = pgTable(
  "voice_verify_credit",
  {
    id: serial().primaryKey(),
    accountHash: text("account_hash").notNull(),
    checkoutId: text("checkout_id").notNull(),
    startsRemaining: integer("starts_remaining").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("voice_verify_credit_checkout_unique").on(t.checkoutId),
    index("voice_verify_credit_account_idx").on(t.accountHash),
    check("voice_verify_credit_starts_check", sql`${t.startsRemaining} >= 0`),
  ]
);

// Compass credit top-off packs (250 / 500 / 1,200 credits). Never expire, tied
// to the account hash, spent only after the tier's daily or monthly allowance
// runs out. Only the signature-verified Stripe webhook inserts rows; checkout_id
// is unique so repeated webhook deliveries grant credits once.
export const compassCreditPack = pgTable(
  "compass_credit_pack",
  {
    id: serial().primaryKey(),
    accountHash: text("account_hash").notNull(),
    checkoutId: text("checkout_id").notNull(),
    eventId: text("event_id"),
    packId: text("pack_id").notNull(),
    creditsGranted: integer("credits_granted").notNull(),
    creditsRemaining: integer("credits_remaining").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("compass_credit_pack_checkout_unique").on(t.checkoutId),
    index("compass_credit_pack_account_idx").on(t.accountHash),
    check("compass_credit_pack_granted_check", sql`${t.creditsGranted} > 0`),
    check("compass_credit_pack_remaining_check", sql`${t.creditsRemaining} >= 0`),
    check("compass_credit_pack_pack_id_check", sql`${t.packId} in ('pack_250', 'pack_500', 'pack_1200')`),
  ]
);

// THE MEMBERS' LIFETIME LIMIT on Didit starts PolitiDex pays for: one row per
// ACCOUNT, counting member starts that actually got a Didit session URL. After
// MEMBER_VERIFY_STARTS (10) the start is refused with a line to contact
// PolitiDex; a reset is a hand edit. Self-pay starts (voice_verify_credit) are
// not counted here and have no overall limit.
//
//   account_hash  sha256('member:' + uid), truncated — as voice_membership.
//   starts_used   member starts spent, raised by one atomic upsert per start.
//
// No name, email, customer id, card, amount or seat. Never on a board's JSON.
export const voiceVerifyMemberStarts = pgTable(
  "voice_verify_member_starts",
  {
    id: serial().primaryKey(),
    accountHash: text("account_hash").notNull(),
    startsUsed: integer("starts_used").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("voice_verify_member_starts_account_unique").on(t.accountHash),
    check("voice_verify_member_starts_used_check", sql`${t.startsUsed} >= 0`),
  ]
);

// ─────────────────────────────────────────────────────────────────────────────
// Write Your Rep — voice_letter_budget + voice_letters (/api/district-letter)
// ─────────────────────────────────────────────────────────────────────────────
// TWO TABLES, KEPT APART ON PURPOSE, so no row links who a person is (the
// account hash membership uses) to what they wrote about (a seat and an issue).
// No letter text, name, email, address or party is stored in either.
//
// voice_letter_budget: the daily AI-draft cap. One row per ACCOUNT per
// Mountain-time day. Verified free users get 1 AI draft a day, members a hidden
// 15. Raised by one atomic upsert that refuses past the cap. No seat, no issue.
//
//   account_hash  sha256('member:' + uid), truncated — the same account hash as
//                 voice_membership; never the uid, never the seat-scoped hash.
//   day           the Mountain-time calendar day, 'YYYY-MM-DD'.
//   drafts        AI drafts handed out that day; CHECK >= 0.
export const voiceLetterBudget = pgTable(
  "voice_letter_budget",
  {
    id: serial().primaryKey(),
    accountHash: text("account_hash").notNull(),
    day: text().notNull(),
    drafts: integer().notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("voice_letter_budget_account_day_unique").on(t.accountHash, t.day),
    check("voice_letter_budget_drafts_check", sql`${t.drafts} >= 0`),
    check("voice_letter_budget_day_check", sql`${t.day} ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'`),
  ]
);

// voice_letters: "letters written". One row per verified resident, per seat,
// per issue, per office level, per Mountain-time month, written when they tap
// "Use this letter". The unique rule on those five makes a second tap that
// month to the same kind of office a no-op. A letter to a House member and a
// letter to a senator on the same issue both count. It feeds the district
// tally (counts under 5 are never shown). NO account hash.
//
//   seat_key      the canonical composer seat (as voice_takes).
//   issue_key     an ISSUE_MAP key (as voice_takes).
//   month         the Mountain-time month, 'YYYY-MM'.
//   office_level  us_senate | us_house | state_senate | state_house | governor,
//                 set on the server from the seat. No official's name, no party.
//   author_hash   the same seat-scoped hash the boards already use.
export const voiceLetters = pgTable(
  "voice_letters",
  {
    id: serial().primaryKey(),
    seatKey: text("seat_key")
      .notNull()
      .references(() => ddDistricts.districtId, { onDelete: "restrict" }),
    issueKey: text("issue_key")
      .notNull()
      .references(() => ddIssueKeys.issueKey, { onDelete: "restrict" }),
    month: text().notNull(),
    officeLevel: text("office_level").notNull(),
    authorHash: text("author_hash").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("voice_letters_seat_issue_month_office_author_unique").on(t.seatKey, t.issueKey, t.month, t.officeLevel, t.authorHash),
    index("voice_letters_seat_month_idx").on(t.seatKey, t.month),
    index("voice_letters_seat_month_office_idx").on(t.seatKey, t.month, t.officeLevel),
    check("voice_letters_month_check", sql`${t.month} ~ '^[0-9]{4}-[0-9]{2}$'`),
    check("voice_letters_office_level_check", sql`${t.officeLevel} in ('us_senate', 'us_house', 'state_senate', 'state_house', 'governor')`),
  ]
);

// ─────────────────────────────────────────────────────────────────────────────
// pdx_stated_positions — Evidence Locker items promoted to stance cards
// ─────────────────────────────────────────────────────────────────────────────
// The runtime half of the stated layer. The curated cards (politician-stances*.js,
// window.ISSUE_STANCE_DATA) stay the single source of truth; this table only
// FILLS GAPS. One row per politician + issue key, written by the promotion step
// (netlify/lib/stated-positions-core.mjs, called from the raw-ingest cron after
// its Locker writes) from the Evidence Locker items it already wrote:
//   · at least one strong item, or PROMOTE_WEAK_N (3) weak items, on one side;
//   · an even split promotes nothing;
//   · hidden (review-flagged) items never count.
// The same thresholds profile-locker.js promotedStance() reads on the client.
//
// CURATED ALWAYS WINS. This table is never merged over a curated card: the read
// path (stance-helpers.js _resolveStanceList) appends a pipeline card only for an
// issue key the person's curated list does not already carry.
//
// status: active (served) | withdrawn (the evidence no longer qualifies — kept
// for audit, never served). provenance is always 'pipeline'. evidence holds the
// Locker store keys the promotion rests on.
export const pdxStatedPositions = pgTable(
  "pdx_stated_positions",
  {
    id: serial().primaryKey(),
    politicianId: text("politician_id").notNull(),
    issueKey: text("issue_key").notNull(),
    // support | oppose | mixed (the promoter itself only writes support / oppose)
    stance: text().notNull(),
    // The excerpt the card quotes (the chosen Locker item's own words).
    text: text().notNull().default(""),
    sourceUrl: text("source_url").notNull(),
    sourceLabel: text("source_label").notNull().default("Source"),
    confidence: numeric({ precision: 4, scale: 2, mode: "number" }),
    // weak | strong — the promotion level (strong = 1 strong item or 3+ weak)
    strength: text().notNull(),
    strongCount: integer("strong_count").notNull().default(0),
    weakCount: integer("weak_count").notNull().default(0),
    rulesVersion: text("rules_version"),
    status: text().notNull().default("active"),
    provenance: text().notNull().default("pipeline"),
    evidence: jsonb().$type<string[]>().default([]),
    // Steady / Mixed / Thin (stanceConsistency) — null until the next recompute.
    consistency: jsonb().$type<Record<string, unknown> | null>(),
    // What the quoted text is: 'headline' when it is the page's own headline
    // (shown as a headline, not "They said"); null for the politician's words.
    textKind: text("text_kind"),
    // Pipeline Two (20270101001089): 'pipeline_two' on rows the automated
    // intake published; NULL on Evidence Locker promotions (pipeline one).
    pipelineLabel: text("pipeline_label"),
    // govinfo_hearing | youtube | x | speech (pipeline two rows only).
    sourceLane: text("source_lane"),
    // The verbatim quote, kept for the drawer (text holds the plain summary).
    quote: text("quote"),
    // The plain-outcome summary the card leads with.
    summary: text("summary"),
    promotedAt: timestamp("promoted_at", { withTimezone: true }).defaultNow().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("pdx_stated_positions_pid_issue_unique").on(t.politicianId, t.issueKey),
    index("pdx_stated_positions_status_idx").on(t.status),
    check("pdx_stated_positions_stance_check", sql`${t.stance} in ('support', 'oppose', 'mixed')`),
    check("pdx_stated_positions_strength_check", sql`${t.strength} in ('weak', 'strong')`),
    check("pdx_stated_positions_status_check", sql`${t.status} in ('active', 'withdrawn')`),
    check("pdx_stated_positions_provenance_check", sql`${t.provenance} = 'pipeline'`),
  ]
);

// ─────────────────────────────────────────────────────────────────────────────
// Action layer (v1) — raw bill topic tags + raw "what they did" vote records
// ─────────────────────────────────────────────────────────────────────────────
// Written ONLY by the vote-actions cron (netlify/functions/vote-actions-cron.mts,
// logic in netlify/lib/vote-actions-core.ts). It runs parallel to the stance
// generator (raw-ingest-cron) and shares nothing with it but the issue-key
// register. No public endpoint, pack, card or score reads these tables: they are
// the raw layer a later pass can compare against curated / promoted stances.
// The public Voting Record lives in the vr_* tables and is not touched.
//
// RAW ONLY. No support/oppose direction, no score, no contradiction flag. A tag
// says "this bill touches issue X" — never which side a yes vote is on.

// One row per voted-on measure (bill, resolution, amendment or nomination).
// The raw inputs the tagger read (title, summary, official subjects) are kept so
// a new tagger version re-tags in place without refetching anything.
export const pdxActionBills = pgTable(
  "pdx_action_bills",
  {
    id: serial().primaryKey(),
    // Stable id: "us-<congress>-<type>-<number>", e.g. us-119-hr-1, us-119-samdt-2104.
    billKey: text("bill_key").notNull(),
    jurisdiction: text().notNull().default("us"),
    congress: integer(),
    // bill | resolution | amendment | nomination
    measureType: text("measure_type").notNull(),
    billType: text("bill_type").notNull(), // hr, s, hjres, hamdt, samdt, pn …
    number: text(), // canonical citation, e.g. "H.R. 1"
    // An amendment's parent bill (its own key). Tags are NOT inherited from it.
    parentBillKey: text("parent_bill_key"),
    title: text().notNull().default(""),
    shortTitle: text("short_title"),
    summary: text().default(""),
    policyArea: text("policy_area"),
    officialSubjects: jsonb("official_subjects").$type<string[]>().default([]),
    // Every register key the bill's own text matches — presence only, no score or cap.
    topicTags: text("topic_tags").array().notNull().default(sql`'{}'::text[]`),
    // Per tag: topic category, the text signals that matched it, a tiering-only
    // confidence, impactTier (high | low) and the reasons for that tier.
    tagDetail: jsonb("tag_detail").$type<any[]>().default([]),
    // The tags span several topic categories (omnibus / NDAA / approps shape).
    multiTopic: boolean("multi_topic").notNull().default(false),
    taggerVersion: text("tagger_version").notNull(),
    // congress_gov | senate_xml | vote_feed — where title/summary/subjects came from
    metaSource: text("meta_source").notNull().default("vote_feed"),
    hasSummary: boolean("has_summary").notNull().default(false),
    metaAttempts: integer("meta_attempts").notNull().default(0),
    metaFetchedAt: timestamp("meta_fetched_at", { withTimezone: true }),
    sourceUrl: text("source_url").notNull(),
    // Blobs key (store "raw-ingest-votes") of the unmodified Congress.gov
    // responses this row's text was parsed from; NULL when none were stored.
    rawRef: text("raw_ref"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("pdx_action_bills_key_unique").on(t.billKey),
    index("pdx_action_bills_tags_idx").using("gin", t.topicTags),
  ]
);

// One row per member per roll call. Every member the source lists is kept, also
// those not on the PolitiDex roster (politician_id NULL), so a later roster
// addition already has its history. Identity is the source's own id
// (bioguide for the House feed, LIS for senate.gov) — never a name match.
export const pdxVoteActions = pgTable(
  "pdx_vote_actions",
  {
    id: serial().primaryKey(),
    jurisdiction: text().notNull().default("us"),
    chamber: text().notNull(), // house | senate
    congress: integer().notNull(),
    session: integer().notNull(),
    rollNumber: integer("roll_number").notNull(),
    voteDate: timestamp("vote_date", { withTimezone: true }).notNull(),
    billKey: text("bill_key").notNull(),
    parentBillKey: text("parent_bill_key"),
    measureNumber: text("measure_number"),
    politicianId: text("politician_id"),
    memberIdScheme: text("member_id_scheme").notNull(), // bioguide | lis
    memberId: text("member_id").notNull(),
    bioguideId: text("bioguide_id"),
    memberName: text("member_name"),
    party: text(),
    state: text(),
    // yes | no | present | not_voting
    vote: text().notNull(),
    voteRaw: text("vote_raw"), // the source's own word ("Yea", "Aye", "Not Voting")
    question: text(),
    // passage | amendment | cloture | motion | procedural | rule | nomination | veto_override | unknown
    voteKind: text("vote_kind").notNull(),
    isProcedural: boolean("is_procedural"),
    result: text(),
    topicTags: text("topic_tags").array().notNull().default(sql`'{}'::text[]`),
    taggerVersion: text("tagger_version").notNull(),
    sourceUrl: text("source_url").notNull(),
    sourceLabel: text("source_label").notNull(),
    // Blobs key (store "raw-ingest-votes") of the unmodified roll-call payload
    // this row was parsed from; NULL when the store write failed.
    rawRef: text("raw_ref"),
    ingestedAt: timestamp("ingested_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    // Set when a re-read of the source showed a different vote than the one stored.
    revisedAt: timestamp("revised_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("pdx_vote_actions_unique").on(
      t.jurisdiction, t.chamber, t.congress, t.session, t.rollNumber, t.memberIdScheme, t.memberId
    ),
    index("pdx_vote_actions_politician_idx").on(t.politicianId),
    index("pdx_vote_actions_bill_idx").on(t.billKey),
    index("pdx_vote_actions_date_idx").on(t.voteDate),
    index("pdx_vote_actions_tags_idx").using("gin", t.topicTags),
    check("pdx_vote_actions_vote_check", sql`${t.vote} in ('yes', 'no', 'present', 'not_voting')`),
    check("pdx_vote_actions_chamber_check", sql`${t.chamber} in ('house', 'senate')`),
  ]
);

// ─────────────────────────────────────────────────────────────────────────────
// Congressional Record floor-speech engine (v1: ingest + storage only)
// ─────────────────────────────────────────────────────────────────────────────
// One row per speaker turn on the House or Senate floor, as printed in the daily
// Congressional Record on govinfo.gov (CREC collection). Written only by
// netlify/functions/crec-floor-cron.mts. Nothing reads these rows into a score,
// a stance, a contradiction flag, the Evidence Locker or any public page — they
// are a clean, official, speaker-attributed "word" source held for later passes.
//
// politician_id is set only when GPO's own granule metadata names the speaker
// (bioguide ID) AND that bioguide ID is on the roster member map; otherwise the
// remark is stored unlinked (NULL), never guessed.
export const crecFloorRemarks = pgTable(
  "crec_floor_remarks",
  {
    id: serial().primaryKey(),
    packageId: text("package_id").notNull(), // "CREC-2026-11-20"
    granuleId: text("granule_id").notNull(), // "CREC-2026-11-20-pt1-PgS5829-3"
    turnIndex: integer("turn_index").notNull(), // 0-based speaker turn within the granule
    recordDate: text("record_date").notNull(), // "YYYY-MM-DD" (the Record's issue date)
    chamber: text().notNull(), // house | senate
    speakerLabel: text("speaker_label").notNull(), // as printed: "Ms. DEAN of Pennsylvania"
    speakerName: text("speaker_name"), // GPO authority name when identified: "Madeleine Dean"
    bioguideId: text("bioguide_id"),
    politicianId: text("politician_id"), // roster id, NULL when unmatched
    matchMethod: text("match_method"), // parsed_name | surname | sole_speaker | NULL
    granuleTitle: text("granule_title").notNull().default(""),
    rawText: text("raw_text").notNull(),
    sourceUrl: text("source_url").notNull(),
    fetchedAt: timestamp("fetched_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("crec_floor_remarks_turn_unique").on(t.granuleId, t.turnIndex),
    index("crec_floor_remarks_date_idx").on(t.recordDate),
    index("crec_floor_remarks_politician_idx").on(t.politicianId),
    check("crec_floor_remarks_chamber_check", sql`${t.chamber} in ('house', 'senate')`),
  ]
);

// One row per run of the floor-speech job — what the curator's admin view reads.
export const crecPullRuns = pgTable(
  "crec_pull_runs",
  {
    id: serial().primaryKey(),
    ranAt: timestamp("ran_at", { withTimezone: true }).defaultNow().notNull(),
    packageId: text("package_id"),
    recordDate: text("record_date"),
    granulesFloor: integer("granules_floor").notNull().default(0), // House + Senate granules in the issue
    granulesDone: integer("granules_done").notNull().default(0), // cumulative for the issue
    granulesThisRun: integer("granules_this_run").notNull().default(0),
    remarksPulled: integer("remarks_pulled").notNull().default(0),
    remarksStored: integer("remarks_stored").notNull().default(0), // newly inserted rows
    matched: integer().notNull().default(0),
    unlinked: integer().notNull().default(0),
    complete: boolean().notNull().default(false),
    errors: jsonb().notNull().default(sql`'[]'::jsonb`),
    summary: text().notNull().default(""),
  },
  (t) => [index("crec_pull_runs_ran_at_idx").on(t.ranAt)]
);

// Curator "wrong read" flags on floor-speech evidence promoted to the Evidence
// Locker by crec-floor-score-cron. Tracking only: a flag records that the
// scorer misread a remark on a topic; it never edits the remark, the Locker
// item or any ground-truth file. Shown on the admin Engine Health card.
export const crecWrongReadFlags = pgTable(
  "crec_wrong_read_flags",
  {
    id: serial().primaryKey(),
    remarkId: integer("remark_id").notNull(), // crec_floor_remarks.id
    topic: text().notNull(), // issue key the read was on
    politicianId: text("politician_id"),
    recordDate: text("record_date"), // the remark's Record date, "YYYY-MM-DD"
    lockerKey: text("locker_key"), // Evidence Locker item key, when known
    position: text(), // the read being flagged (support | oppose)
    note: text().notNull().default(""),
    flaggedBy: text("flagged_by"),
    flaggedAt: timestamp("flagged_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("crec_wrong_read_flags_remark_topic_unique").on(t.remarkId, t.topic),
    index("crec_wrong_read_flags_flagged_at_idx").on(t.flaggedAt),
  ]
);

// ── Scheduled OpenFEC engine (netlify/functions/fec-engine-cron.mts) ─────────
// One row per roster person the fec-core.mjs mapping gives an FEC candidate id.
// `record` is the engine's one clean record (netlify/lib/fec-engine-core.mjs:
// totals, topCommittees, outside, proIsrael, spending, coverageEnd, asOf),
// served as the `fec` field of /api/person-coverage. A failed pull writes only
// the attempt columns, so a good record is never wiped by a bad run.
export const pdxFecMoney = pgTable(
  "pdx_fec_money",
  {
    pid: text().primaryKey(),
    candidateId: text("candidate_id"),
    cycle: integer(),
    record: jsonb(), // null until the first good pull
    asOf: timestamp("as_of", { withTimezone: true }), // when `record` was pulled
    lastAttemptAt: timestamp("last_attempt_at", { withTimezone: true }),
    lastStatus: text("last_status"), // ok | no_data | error
    lastError: text("last_error"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("pdx_fec_money_last_attempt_idx").on(t.lastAttemptAt)]
);

// One row per engine run: what it attempted, what worked, what failed.
export const pdxFecRuns = pgTable(
  "pdx_fec_runs",
  {
    id: serial().primaryKey(),
    ranAt: timestamp("ran_at", { withTimezone: true }).defaultNow().notNull(),
    cycle: integer(),
    attempted: integer().notNull().default(0),
    ok: integer().notNull().default(0),
    noData: integer("no_data").notNull().default(0),
    failed: integer().notNull().default(0),
    calls: integer().notNull().default(0),
    stoppedBy: text("stopped_by"),
    errors: jsonb(),
    summary: text().notNull().default(""),
  },
  (t) => [index("pdx_fec_runs_ran_at_idx").on(t.ranAt)]
);

// ── STOCK Act trades (netlify/functions/ptr-trades-cron.mts) ────────────────
// One record per sitting federal member: the trades from their periodic
// transaction reports since the window opens (shape: netlify/lib/ptr-core.mjs
// buildRecord), served as the `trades` field of /api/person-coverage. A failed
// read only touches the attempt columns — `record` keeps its last good value.
export const pdxPtrTrades = pgTable(
  "pdx_ptr_trades",
  {
    pid: text().primaryKey(),
    chamber: text(), // H | S
    record: jsonb(), // null until the first complete read
    asOf: timestamp("as_of", { withTimezone: true }),
    lastAttemptAt: timestamp("last_attempt_at", { withTimezone: true }),
    lastStatus: text("last_status"), // ok | error
    lastError: text("last_error"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("pdx_ptr_trades_last_attempt_idx").on(t.lastAttemptAt)]
);

// Every PTR filing the job has read, by its official id ("H:<docId>",
// "S:<uuid>"). Filings are immutable, so a filing is fetched once.
// `trades` is null when the filing could not be read row by row.
export const pdxPtrFilings = pgTable(
  "pdx_ptr_filings",
  {
    key: text().primaryKey(),
    pid: text().notNull(),
    chamber: text().notNull(),
    url: text().notNull(),
    filed: text(), // YYYY-MM-DD
    kind: text().notNull(), // electronic | paper
    trades: jsonb(),
    parsedAt: timestamp("parsed_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("pdx_ptr_filings_pid_idx").on(t.pid)]
);

// ─────────────────────────────────────────────────────────────────────────────
// LDA lobbying — the scheduled job's one record per sitting federal member
// (netlify/functions/lda-lobbying-cron.mts, netlify/lib/lda-core.mjs).
// `record` is what /api/person-coverage serves as `lobbying`: LD-2 reports in
// the current cycle whose lobbyists list a covered position naming this
// member's office, top clients and issues. `filings` holds the compact matched
// reports the record was built from (a refresh merges new ones in). `scan` is
// a crawl in progress, saved between runs; it never touches `record`.
// ─────────────────────────────────────────────────────────────────────────────
export const pdxLdaLobbying = pgTable(
  "pdx_lda_lobbying",
  {
    pid: text().primaryKey(),
    record: jsonb(), // null until the first complete read
    filings: jsonb(),
    scan: jsonb(),
    asOf: timestamp("as_of", { withTimezone: true }),
    lastAttemptAt: timestamp("last_attempt_at", { withTimezone: true }),
    lastStatus: text("last_status"), // ok | pending | error
    lastError: text("last_error"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("pdx_lda_lobbying_last_attempt_idx").on(t.lastAttemptAt)]
);

// ─────────────────────────────────────────────────────────────────────────────
// Deep-Root Issue Tree & Bill-Section Mapping (Phase 1)
// ─────────────────────────────────────────────────────────────────────────────
// Unlimited-depth hierarchical issue taxonomy rooted in the 14 canonical
// CORE_NATIONAL_ISSUES branches and seeded with all 252 canonical keys from
// db/issue-keys.json. Every node carries branch_key so PDXIssueColors resolves
// canonically at any depth, and sort_order preserves canonical order.
//
// ZERO BILL WEIGHTS: no weight, weight_level, weight_reason, or is_primary
// columns exist anywhere in these tables.
// ONE-SIDE-PER-TOPIC: bill_section_issues enforces UNIQUE (bill_section_id,
// issue_key) with direction IN ('supports', 'opposes'). Mixed bills split into
// narrower sub-issues in issue_nodes so both sides are cleanly captured.
// TWO-LENS ROLLUP: supports both Per-Bill (1 bill = 1 point per issue) and
// Per-Provision (1 separate section/idea = 1 point) lenses via
// netlify/lib/issue-tree-db.mjs.
export const issueNodes = pgTable(
  "issue_nodes",
  {
    key: text().primaryKey(),
    parentKey: text("parent_key").references((): AnyPgColumn => issueNodes.key, {
      onDelete: "restrict",
    }),
    branchKey: text("branch_key").notNull(),
    depth: integer().notNull().default(0),
    sortOrder: integer("sort_order").notNull().default(0),
    label: text().notNull(),
    shortLabel: text("short_label").notNull().default(""),
    description: text().notNull().default(""),
    isBranch: boolean("is_branch").notNull().default(false),
    isScorable: boolean("is_scorable").notNull().default(true),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("issue_nodes_parent_idx").on(t.parentKey),
    index("issue_nodes_branch_order_idx").on(t.branchKey, t.depth, t.sortOrder),
    check("issue_nodes_depth_nonneg", sql`${t.depth} >= 0`),
    check("issue_nodes_no_self_parent", sql`${t.parentKey} IS NULL OR ${t.parentKey} <> ${t.key}`),
  ]
);

export const billSections = pgTable(
  "bill_sections",
  {
    id: serial().primaryKey(),
    measureId: integer("measure_id")
      .notNull()
      .references(() => vrMeasures.id, { onDelete: "cascade" }),
    parentSectionId: integer("parent_section_id").references((): AnyPgColumn => billSections.id, {
      onDelete: "cascade",
    }),
    sectionType: text("section_type").notNull().default("section"),
    sectionRef: text("section_ref").notNull().default(""),
    heading: text().notNull(),
    summary: text().notNull().default(""),
    sourceUrl: text("source_url"),
    sortOrder: integer("sort_order").notNull().default(0),
    removed: boolean().notNull().default(false),
    legacyProvisionId: integer("legacy_provision_id").unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("bill_sections_measure_idx").on(t.measureId, t.sortOrder),
    index("bill_sections_parent_idx").on(t.parentSectionId),
  ]
);

export const billSectionIssues = pgTable(
  "bill_section_issues",
  {
    id: serial().primaryKey(),
    billSectionId: integer("bill_section_id")
      .notNull()
      .references(() => billSections.id, { onDelete: "cascade" }),
    issueKey: text("issue_key")
      .notNull()
      .references(() => issueNodes.key, { onDelete: "restrict" }),
    direction: text().notNull(), // 'supports' | 'opposes'
    rationale: text().notNull().default(""),
    sourceUrl: text("source_url"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("bill_section_issues_section_issue_unique").on(t.billSectionId, t.issueKey),
    index("bill_section_issues_issue_idx").on(t.issueKey),
    index("bill_section_issues_section_idx").on(t.billSectionId),
  ]
);

// Native mobile app push notification tokens (iOS APNs & Android FCM).
export const pdxPushDevices = pgTable(
  "pdx_push_devices",
  {
    id: serial().primaryKey(),
    platform: text("platform").notNull(),
    token: text("token").notNull(),
    uid: text("uid"),
    topics: jsonb("topics").$type<string[]>().notNull().default(["ledger_updates", "followed_politicians"]),
    appVersion: text("app_version").notNull().default("1.0.0"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    disabledAt: timestamp("disabled_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("pdx_push_devices_platform_token_idx").on(t.platform, t.token),
    index("pdx_push_devices_uid_idx").on(t.uid),
  ]
);

// Member blocking (UGC safety). See netlify/lib/user-blocks.mjs and migration
// 20270101001210_pdx_user_blocks.sql.
export const pdxUserBlocks = pgTable(
  "pdx_user_blocks",
  {
    id: serial().primaryKey(),
    blockerUid: text("blocker_uid").notNull(),
    blockedUid: text("blocked_uid"),
    blockedSeatKey: text("blocked_seat_key"),
    blockedAuthorHash: text("blocked_author_hash"),
    blockedName: text("blocked_name").notNull().default("Community member"),
    sourceKind: text("source_kind").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("pdx_user_blocks_blocked_uid_idx").on(t.blockedUid),
  ]
);

// Shared report queue for member content (migration 20270101001211).
export const pdxUgcReports = pgTable(
  "pdx_ugc_reports",
  {
    id: serial().primaryKey(),
    kind: text().notNull(),
    contentId: text("content_id").notNull(),
    reporterUid: text("reporter_uid").notNull(),
    reason: text().notNull(),
    note: text().notNull().default(""),
    status: text().notNull().default("open"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("pdx_ugc_reports_kind_content_id_reporter_uid_key").on(t.kind, t.contentId, t.reporterUid),
    index("pdx_ugc_reports_open_idx").on(t.status, t.createdAt),
  ]
);

export const pdxUgcHidden = pgTable(
  "pdx_ugc_hidden",
  {
    kind: text().notNull(),
    contentId: text("content_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("pdx_ugc_hidden_kind_content_idx").on(t.kind, t.contentId),
  ]
);

// Filtered older chat and politician comments when the server cannot write to
// Firestore as an administrator (migration 20270101001212).
export const pdxLegacyComments = pgTable(
  "pdx_legacy_comments",
  {
    id: text().primaryKey(),
    authorUid: text("author_uid"),
    pid: text().notNull(),
    name: text().notNull(),
    text: text().notNull(),
    parentId: text("parent_id"),
    likes: integer().notNull().default(0),
    dislikes: integer().notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("pdx_legacy_comments_pid_idx").on(t.pid, t.createdAt),
  ]
);

// Preview-only fallback stores for shared Firestore tallies and community claims.
// Production reads and writes the Firestore "votes" and "claims" collections
// through the server; deploy previews lack the service account and use these.
export const pdxSharedVotes = pgTable("pdx_shared_votes", {
  pid: text().primaryKey(),
  likes: integer().notNull().default(0),
  dislikes: integer().notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const pdxClaims = pgTable(
  "pdx_claims",
  {
    id: text().primaryKey(),
    uid: text().notNull(),
    politician: text().notNull(),
    verdict: text().notNull(),
    claim: text().notNull(),
    evidenceUrl: text("evidence_url").notNull(),
    displayName: text("display_name").notNull().default(""),
    likes: integer().notNull().default(0),
    dislikes: integer().notNull().default(0),
    status: text().notNull().default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("pdx_claims_created_idx").on(t.createdAt)]
);
// Compass chat history tied to a signed-in account. See migration
// 20270101001215_pdx_compass_chat_history.sql.
export const pdxCompassChatHistory = pgTable("pdx_compass_chat_history", {
  uid: text().primaryKey(),
  messages: jsonb().$type<unknown[]>().notNull().default([]),
  clearedAt: timestamp("cleared_at", { withTimezone: true }),
  writeWindowStart: timestamp("write_window_start", { withTimezone: true }),
  writeCount: integer("write_count").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});
