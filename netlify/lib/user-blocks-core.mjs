// Pure block-matching helpers, kept free of database imports so tests can load
// them directly. netlify/lib/user-blocks.mjs re-exports them.
export function hidesUid(blocks, uid) {
  return !!uid && blocks.uids.has(uid);
}

export function hidesSeatHash(blocks, seatKey, hash) {
  return !!hash && blocks.seatHashes.has(seatKey + "|" + hash);
}

// Drop blocked authors' comments and every reply nested under them.
export function dropBlockedTree(rows, isBlocked) {
  const hidden = new Set();
  for (const r of rows) if (isBlocked(r)) hidden.add(r.id);
  let grew = true;
  while (grew) {
    grew = false;
    for (const r of rows) {
      if (!hidden.has(r.id) && r.parentId != null && hidden.has(r.parentId)) {
        hidden.add(r.id);
        grew = true;
      }
    }
  }
  return rows.filter((r) => !hidden.has(r.id));
}

// Has `authorUid` blocked `viewerUid`? Used to refuse replies.
export function authorBlocksViewer(blocks, authorUid) {
  return !!authorUid && blocks.blockedByUids.has(authorUid);
}

