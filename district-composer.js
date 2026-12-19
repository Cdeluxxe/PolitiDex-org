/* ═══════════════════════════════════════════════════════════════════════════
   district-composer.js — THE BOARDS THAT TAKE A VOICE (every board)
   ───────────────────────────────────────────────────────────────────────────
   Loaded by every district board document: the five Layton-cluster boards
   where it first shipped (/district/ut-sd-3, ut-hd-16, ut-sd-7, ut-hd-15,
   ut-cd-2), SD-6, every generated board and the three statewide boards. It
   mounts only on a #pdx-district-composer host whose data-pdxdc-seat is on
   COMPOSER_SEATS (named rows, no pattern — the generated rows are written by
   scripts/gen-district-boards.mjs). The server's own list is the one that
   counts; this one only decides where to paint.

   THE BOX IS OFF UNTIL THE SERVER SAYS OTHERWISE. The served markup is a
   disabled field with the locked line. This module turns it on only when
   GET /api/district-board-voice answers `voice.canPost: true` for the signed-in
   caller — which needs a vendor-verified residency row for this seat. Nothing
   here can fake it: there is no local flag, no typed zip, no location claim.
   A failed read keeps the box off.

   PROVE YOU LIVE HERE. Every signed-in reader the server calls `unverified`
   for this seat — no verified residency row here — gets one button, directly
   under the locked composer. A signed-out reader and a reader already verified
   for this seat get none. Whether the check may START (a check already run,
   a revoked seat) is POST /api/residency-verify's call, not this file's: a refusal
   keeps the button on the board and prints the function's own message. This
   file holds no flag of its own and never reads the membership endpoint. It
   asks POST /api/residency-verify for a Didit session bound to
   { uid, seat, seats } — THIS board's seat plus the seats the hallway's
   resolver names for the reader's saved location — and sends the reader to the
   vendor's page. The box opens only after the vendor's signed decision (ID
   document + proof of address) reaches the server and the next GET says so —
   coming back from the vendor opens nothing on its own. That one decision
   writes a row for every covered composer seat; a board whose seat was not
   covered stays locked.

   Posts are read from the same endpoint, newest first, with no name, email or
   address on the wire. After a post lands, band 2 is re-read from the store
   through PDXDistrictBoard.refresh(), so the count the reader moved is the
   count they see.

   THE LOCKED LINE, AND NOTHING ABOUT PRICE. Every state carries the locked
   line exactly once: as the locked notice while the box is off, and under the
   heading once it opens. No cap copy is painted on any board — a
   daily-cap refusal from the server is shown as a neutral line
   (COPY.notTaken), never the server's own wording. The one price a board
   can show is the one-time check's, and only after the server asked for it
   (PAY ONCE FOR THE CHECK, below); no price is typed into this file.

   ONE PLAIN DOOR TO MEMBERSHIP (v428). Under the locked line, a signed-in
   reader whom GET /api/membership calls not a member gets one link, "Become
   a member", to /me#membership — no price, no cap, no promise. A signed-out
   reader and a member get none. That read decides the link and nothing
   else: canProve() and prove() never ask it, and it never opens a seat.

   PAY ONCE FOR THE CHECK. Who pays Didit is the SERVER's call, made when
   "Prove you live here" is pressed: a member's start is free; anybody else
   spends a start they bought once. With none left, POST /api/residency-verify
   answers 403 verify_payment_required with the price and the number of tries,
   and only then does this file paint one more button — "Pay <price> once for
   the ID and address check, includes <tries> tries" — built from the server's
   own numbers, never typed here. It POSTs VERIFY_PAY_API
   { kind: "verify" } for a Stripe Checkout URL and goes there; Stripe sends
   the reader back here with ?verify=paid. Paying opens nothing: the reader
   presses Prove you live here again, and only the vendor's signed decision
   opens the box.

   THE GENERAL ROOM. Every board's first thread, painted into the frame
   district-board.js prints under the seat (#pdx-general-room) and repainted on
   every pdxdb:paint. It is "General · <the sitting member>": the comments
   GET ?room=general returns for this seat and the member who holds it now,
   newest first, under the same gate as an issue comment. The server decides
   the holder — this file never sends a pid with a post. Previous holders of
   the seat are small links under the thread ("Previous: <name>"), each opening
   that person's own general thread for this seat, read-only. ?general=<pid>
   opens one directly.

   LIKES. Every comment, general and issue, prints its like count. A reader the
   server lets post on this seat also gets the control; a like is one POST
   { action: 'like' }, a second is a no-op on the server, and only counts come
   back — never who.

   No poll, no replies, no score.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var API = '/api/district-board-voice';
  var COMPOSER_SEATS = {
    'ut-sd-3': 1, 'ut-hd-16': 1, 'ut-sd-7': 1, 'ut-hd-15': 1, 'ut-cd-2': 1, 'ut-sd-6': 1,
    // @generated district-boards begin — scripts/gen-district-boards.mjs writes every line up to the end marker, do not edit by hand
    'ut-hd-4': 1,
    'ut-hd-5': 1,
    'ut-hd-6': 1,
    'ut-hd-9': 1,
    'ut-hd-10': 1,
    'ut-hd-11': 1,
    'ut-hd-12': 1,
    'ut-hd-14': 1,
    'ut-hd-19': 1,
    'ut-hd-21': 1,
    'ut-hd-22': 1,
    'ut-hd-23': 1,
    'ut-hd-24': 1,
    'ut-hd-25': 1,
    'ut-hd-28': 1,
    'ut-hd-29': 1,
    'ut-hd-30': 1,
    'ut-hd-31': 1,
    'ut-hd-33': 1,
    'ut-hd-34': 1,
    'ut-hd-36': 1,
    'ut-hd-37': 1,
    'ut-hd-39': 1,
    'ut-hd-41': 1,
    'ut-hd-42': 1,
    'ut-hd-43': 1,
    'ut-hd-44': 1,
    'ut-hd-45': 1,
    'ut-hd-46': 1,
    'ut-hd-49': 1,
    'ut-hd-50': 1,
    'ut-hd-51': 1,
    'ut-hd-52': 1,
    'ut-hd-53': 1,
    'ut-hd-55': 1,
    'ut-hd-56': 1,
    'ut-hd-59': 1,
    'ut-hd-60': 1,
    'ut-hd-61': 1,
    'ut-hd-63': 1,
    'ut-hd-64': 1,
    'ut-hd-65': 1,
    'ut-hd-66': 1,
    'ut-hd-67': 1,
    'ut-hd-68': 1,
    'ut-hd-69': 1,
    'ut-hd-70': 1,
    'ut-hd-71': 1,
    'ut-hd-73': 1,
    'ut-hd-75': 1,
    'ut-sd-1': 1,
    'ut-sd-2': 1,
    'ut-sd-4': 1,
    'ut-sd-5': 1,
    'ut-sd-8': 1,
    'ut-sd-9': 1,
    'ut-sd-10': 1,
    'ut-sd-11': 1,
    'ut-sd-12': 1,
    'ut-sd-13': 1,
    'ut-sd-14': 1,
    'ut-sd-15': 1,
    'ut-sd-16': 1,
    'ut-sd-17': 1,
    'ut-sd-18': 1,
    'ut-sd-19': 1,
    'ut-sd-20': 1,
    'ut-sd-21': 1,
    'ut-sd-22': 1,
    'ut-sd-23': 1,
    'ut-sd-24': 1,
    'ut-sd-25': 1,
    'ut-sd-26': 1,
    'ut-sd-27': 1,
    'ut-sd-28': 1,
    'ut-sd-29': 1,
    'ut-cd-1': 1,
    'ut-cd-3': 1,
    'ut-cd-4': 1,
    'ut-gov': 1,
    'ut-us-senate-curtis': 1,
    'ut-us-senate-lee': 1,
    'al-cd-1': 1,
    'al-cd-2': 1,
    'al-cd-3': 1,
    'al-cd-4': 1,
    'al-cd-5': 1,
    'al-cd-6': 1,
    'al-cd-7': 1,
    'al-us-senate-britt': 1,
    'al-us-senate-tommy_tuberville': 1,
    'ak-cd-1': 1,
    'ak-us-senate-murkowski': 1,
    'ak-us-senate-dan_sullivan': 1,
    'az-cd-1': 1,
    'az-cd-2': 1,
    'az-cd-3': 1,
    'az-cd-4': 1,
    'az-cd-5': 1,
    'az-cd-6': 1,
    'az-cd-7': 1,
    'az-cd-8': 1,
    'az-cd-9': 1,
    'az-us-senate-mark_kelly': 1,
    'az-us-senate-gallego': 1,
    'ar-cd-1': 1,
    'ar-cd-2': 1,
    'ar-cd-3': 1,
    'ar-cd-4': 1,
    'ar-us-senate-cotton': 1,
    'ar-us-senate-boozman': 1,
    'ca-cd-1': 1,
    'ca-cd-2': 1,
    'ca-cd-3': 1,
    'ca-cd-4': 1,
    'ca-cd-5': 1,
    'ca-cd-6': 1,
    'ca-cd-7': 1,
    'ca-cd-8': 1,
    'ca-cd-9': 1,
    'ca-cd-10': 1,
    'ca-cd-11': 1,
    'ca-cd-12': 1,
    'ca-cd-13': 1,
    'ca-cd-14': 1,
    'ca-cd-15': 1,
    'ca-cd-16': 1,
    'ca-cd-17': 1,
    'ca-cd-18': 1,
    'ca-cd-19': 1,
    'ca-cd-20': 1,
    'ca-cd-21': 1,
    'ca-cd-22': 1,
    'ca-cd-23': 1,
    'ca-cd-24': 1,
    'ca-cd-25': 1,
    'ca-cd-26': 1,
    'ca-cd-27': 1,
    'ca-cd-28': 1,
    'ca-cd-29': 1,
    'ca-cd-30': 1,
    'ca-cd-31': 1,
    'ca-cd-32': 1,
    'ca-cd-33': 1,
    'ca-cd-35': 1,
    'ca-cd-36': 1,
    'ca-cd-37': 1,
    'ca-cd-38': 1,
    'ca-cd-39': 1,
    'ca-cd-40': 1,
    'ca-cd-41': 1,
    'ca-cd-42': 1,
    'ca-cd-43': 1,
    'ca-cd-44': 1,
    'ca-cd-45': 1,
    'ca-cd-46': 1,
    'ca-cd-47': 1,
    'ca-cd-48': 1,
    'ca-cd-49': 1,
    'ca-cd-50': 1,
    'ca-cd-51': 1,
    'ca-cd-52': 1,
    'ca-us-senate-schiff': 1,
    'ca-us-senate-padilla': 1,
    'co-cd-1': 1,
    'co-cd-2': 1,
    'co-cd-3': 1,
    'co-cd-4': 1,
    'co-cd-5': 1,
    'co-cd-6': 1,
    'co-cd-7': 1,
    'co-cd-8': 1,
    'co-us-senate-bennet': 1,
    'co-us-senate-hickenlooper': 1,
    'ct-cd-1': 1,
    'ct-cd-2': 1,
    'ct-cd-3': 1,
    'ct-cd-4': 1,
    'ct-cd-5': 1,
    'ct-us-senate-chris_murphy': 1,
    'ct-us-senate-blumenthal': 1,
    'de-cd-1': 1,
    'de-us-senate-coons': 1,
    'de-us-senate-blunt_rochester': 1,
    'fl-cd-1': 1,
    'fl-cd-2': 1,
    'fl-cd-3': 1,
    'fl-cd-4': 1,
    'fl-cd-5': 1,
    'fl-cd-6': 1,
    'fl-cd-7': 1,
    'fl-cd-8': 1,
    'fl-cd-9': 1,
    'fl-cd-10': 1,
    'fl-cd-11': 1,
    'fl-cd-12': 1,
    'fl-cd-13': 1,
    'fl-cd-14': 1,
    'fl-cd-15': 1,
    'fl-cd-16': 1,
    'fl-cd-17': 1,
    'fl-cd-18': 1,
    'fl-cd-19': 1,
    'fl-cd-21': 1,
    'fl-cd-22': 1,
    'fl-cd-23': 1,
    'fl-cd-24': 1,
    'fl-cd-25': 1,
    'fl-cd-26': 1,
    'fl-cd-27': 1,
    'fl-cd-28': 1,
    'fl-us-senate-ashley_moody': 1,
    'fl-us-senate-rick_scott': 1,
    'ga-cd-1': 1,
    'ga-cd-2': 1,
    'ga-cd-3': 1,
    'ga-cd-4': 1,
    'ga-cd-5': 1,
    'ga-cd-6': 1,
    'ga-cd-7': 1,
    'ga-cd-8': 1,
    'ga-cd-9': 1,
    'ga-cd-10': 1,
    'ga-cd-11': 1,
    'ga-cd-12': 1,
    'ga-cd-13': 1,
    'ga-cd-14': 1,
    'ga-us-senate-jon_ossoff': 1,
    'ga-us-senate-warnock': 1,
    'hi-cd-1': 1,
    'hi-cd-2': 1,
    'hi-us-senate-hirono': 1,
    'hi-us-senate-schatz': 1,
    'id-cd-1': 1,
    'id-cd-2': 1,
    'id-us-senate-risch': 1,
    'id-us-senate-crapo': 1,
    'il-cd-1': 1,
    'il-cd-2': 1,
    'il-cd-3': 1,
    'il-cd-4': 1,
    'il-cd-5': 1,
    'il-cd-6': 1,
    'il-cd-7': 1,
    'il-cd-8': 1,
    'il-cd-9': 1,
    'il-cd-10': 1,
    'il-cd-11': 1,
    'il-cd-12': 1,
    'il-cd-13': 1,
    'il-cd-14': 1,
    'il-cd-15': 1,
    'il-cd-16': 1,
    'il-cd-17': 1,
    'il-us-senate-durbin': 1,
    'il-us-senate-duckworth': 1,
    'in-cd-1': 1,
    'in-cd-2': 1,
    'in-cd-3': 1,
    'in-cd-4': 1,
    'in-cd-5': 1,
    'in-cd-6': 1,
    'in-cd-7': 1,
    'in-cd-8': 1,
    'in-cd-9': 1,
    'in-us-senate-banks': 1,
    'in-us-senate-todd_young': 1,
    'ia-cd-1': 1,
    'ia-cd-2': 1,
    'ia-cd-3': 1,
    'ia-cd-4': 1,
    'ia-us-senate-grassley': 1,
    'ia-us-senate-ernst': 1,
    'ks-cd-1': 1,
    'ks-cd-2': 1,
    'ks-cd-3': 1,
    'ks-cd-4': 1,
    'ks-us-senate-roger_marshall': 1,
    'ks-us-senate-jerry_moran': 1,
    'ky-cd-1': 1,
    'ky-cd-2': 1,
    'ky-cd-3': 1,
    'ky-cd-5': 1,
    'ky-cd-6': 1,
    'ky-us-senate-mcconnell': 1,
    'ky-us-senate-rand_paul': 1,
    'la-cd-1': 1,
    'la-cd-2': 1,
    'la-cd-3': 1,
    'la-cd-4': 1,
    'la-cd-5': 1,
    'la-cd-6': 1,
    'la-us-senate-kennedy_john': 1,
    'la-us-senate-cassidy': 1,
    'me-cd-1': 1,
    'me-cd-2': 1,
    'me-us-senate-collins': 1,
    'me-us-senate-angus_king': 1,
    'md-cd-1': 1,
    'md-cd-2': 1,
    'md-cd-3': 1,
    'md-cd-4': 1,
    'md-cd-5': 1,
    'md-cd-6': 1,
    'md-cd-7': 1,
    'md-cd-8': 1,
    'md-us-senate-alsobrooks': 1,
    'md-us-senate-van_hollen': 1,
    'ma-cd-1': 1,
    'ma-cd-2': 1,
    'ma-cd-3': 1,
    'ma-cd-4': 1,
    'ma-cd-5': 1,
    'ma-cd-6': 1,
    'ma-cd-7': 1,
    'ma-cd-8': 1,
    'ma-cd-9': 1,
    'ma-us-senate-warren': 1,
    'ma-us-senate-markey': 1,
    'mi-cd-1': 1,
    'mi-cd-2': 1,
    'mi-cd-3': 1,
    'mi-cd-4': 1,
    'mi-cd-5': 1,
    'mi-cd-6': 1,
    'mi-cd-7': 1,
    'mi-cd-8': 1,
    'mi-cd-9': 1,
    'mi-cd-10': 1,
    'mi-cd-11': 1,
    'mi-cd-12': 1,
    'mi-cd-13': 1,
    'mi-us-senate-slotkin': 1,
    'mi-us-senate-peters': 1,
    'mn-cd-1': 1,
    'mn-cd-2': 1,
    'mn-cd-3': 1,
    'mn-cd-4': 1,
    'mn-cd-5': 1,
    'mn-cd-6': 1,
    'mn-cd-7': 1,
    'mn-cd-8': 1,
    'mn-us-senate-klobuchar': 1,
    'mn-us-senate-tina_smith': 1,
    'ms-cd-1': 1,
    'ms-cd-2': 1,
    'ms-cd-3': 1,
    'ms-cd-4': 1,
    'ms-us-senate-wicker': 1,
    'ms-us-senate-hyde_smith': 1,
    'mo-cd-1': 1,
    'mo-cd-2': 1,
    'mo-cd-3': 1,
    'mo-cd-4': 1,
    'mo-cd-5': 1,
    'mo-cd-6': 1,
    'mo-cd-7': 1,
    'mo-cd-8': 1,
    'mo-us-senate-hawley': 1,
    'mo-us-senate-schmitt': 1,
    'mt-cd-1': 1,
    'mt-cd-2': 1,
    'mt-us-senate-sheehy': 1,
    'mt-us-senate-daines': 1,
    'ne-cd-1': 1,
    'ne-cd-2': 1,
    'ne-cd-3': 1,
    'ne-us-senate-deb_fischer': 1,
    'ne-us-senate-ricketts': 1,
    'nv-cd-1': 1,
    'nv-cd-2': 1,
    'nv-cd-3': 1,
    'nv-cd-4': 1,
    'nv-us-senate-rosen': 1,
    'nv-us-senate-cortez_masto': 1,
    'nh-cd-1': 1,
    'nh-cd-2': 1,
    'nh-us-senate-shaheen': 1,
    'nh-us-senate-maggie_hassan': 1,
    'nj-cd-1': 1,
    'nj-cd-2': 1,
    'nj-cd-3': 1,
    'nj-cd-4': 1,
    'nj-cd-5': 1,
    'nj-cd-6': 1,
    'nj-cd-7': 1,
    'nj-cd-8': 1,
    'nj-cd-9': 1,
    'nj-cd-10': 1,
    'nj-cd-11': 1,
    'nj-cd-12': 1,
    'nj-us-senate-booker': 1,
    'nj-us-senate-andy_kim': 1,
    'nm-cd-1': 1,
    'nm-cd-2': 1,
    'nm-cd-3': 1,
    'nm-us-senate-heinrich': 1,
    'nm-us-senate-lujan': 1,
    'ny-cd-1': 1,
    'ny-cd-2': 1,
    'ny-cd-3': 1,
    'ny-cd-4': 1,
    'ny-cd-5': 1,
    'ny-cd-6': 1,
    'ny-cd-7': 1,
    'ny-cd-8': 1,
    'ny-cd-10': 1,
    'ny-cd-11': 1,
    'ny-cd-12': 1,
    'ny-cd-13': 1,
    'ny-cd-14': 1,
    'ny-cd-15': 1,
    'ny-cd-16': 1,
    'ny-cd-17': 1,
    'ny-cd-18': 1,
    'ny-cd-19': 1,
    'ny-cd-20': 1,
    'ny-cd-21': 1,
    'ny-cd-22': 1,
    'ny-cd-23': 1,
    'ny-cd-24': 1,
    'ny-cd-25': 1,
    'ny-cd-26': 1,
    'ny-us-senate-schumer': 1,
    'ny-us-senate-gillibrand': 1,
    'nc-cd-1': 1,
    'nc-cd-2': 1,
    'nc-cd-3': 1,
    'nc-cd-4': 1,
    'nc-cd-5': 1,
    'nc-cd-6': 1,
    'nc-cd-7': 1,
    'nc-cd-8': 1,
    'nc-cd-10': 1,
    'nc-cd-11': 1,
    'nc-cd-12': 1,
    'nc-cd-13': 1,
    'nc-cd-14': 1,
    'nc-us-senate-ted_budd': 1,
    'nc-us-senate-tillis': 1,
    'nd-cd-1': 1,
    'nd-us-senate-kevin_cramer': 1,
    'nd-us-senate-hoeven': 1,
    'oh-cd-1': 1,
    'oh-cd-2': 1,
    'oh-cd-3': 1,
    'oh-cd-4': 1,
    'oh-cd-5': 1,
    'oh-cd-6': 1,
    'oh-cd-7': 1,
    'oh-cd-8': 1,
    'oh-cd-9': 1,
    'oh-cd-10': 1,
    'oh-cd-11': 1,
    'oh-cd-12': 1,
    'oh-cd-13': 1,
    'oh-cd-14': 1,
    'oh-cd-15': 1,
    'oh-us-senate-moreno': 1,
    'oh-us-senate-sherrod_brown': 1,
    'ok-cd-1': 1,
    'ok-cd-2': 1,
    'ok-cd-3': 1,
    'ok-cd-4': 1,
    'ok-cd-5': 1,
    'ok-us-senate-lankford': 1,
    'ok-us-senate-kevin_hern': 1,
    'or-cd-1': 1,
    'or-cd-2': 1,
    'or-cd-3': 1,
    'or-cd-4': 1,
    'or-cd-5': 1,
    'or-cd-6': 1,
    'or-us-senate-wyden': 1,
    'or-us-senate-merkley': 1,
    'pa-cd-1': 1,
    'pa-cd-2': 1,
    'pa-cd-3': 1,
    'pa-cd-4': 1,
    'pa-cd-5': 1,
    'pa-cd-6': 1,
    'pa-cd-7': 1,
    'pa-cd-8': 1,
    'pa-cd-9': 1,
    'pa-cd-10': 1,
    'pa-cd-11': 1,
    'pa-cd-12': 1,
    'pa-cd-13': 1,
    'pa-cd-14': 1,
    'pa-cd-15': 1,
    'pa-cd-16': 1,
    'pa-cd-17': 1,
    'pa-us-senate-fetterman': 1,
    'pa-us-senate-mccormick': 1,
    'ri-cd-1': 1,
    'ri-cd-2': 1,
    'ri-us-senate-reed': 1,
    'ri-us-senate-whitehouse': 1,
    'sc-cd-1': 1,
    'sc-cd-2': 1,
    'sc-cd-3': 1,
    'sc-cd-4': 1,
    'sc-cd-5': 1,
    'sc-cd-6': 1,
    'sc-cd-7': 1,
    'sc-us-senate-tim_scott': 1,
    'sc-us-senate-darline_graham': 1,
    'sd-cd-1': 1,
    'sd-us-senate-thune': 1,
    'sd-us-senate-mike_rounds': 1,
    'tn-cd-1': 1,
    'tn-cd-2': 1,
    'tn-cd-3': 1,
    'tn-cd-4': 1,
    'tn-cd-5': 1,
    'tn-cd-6': 1,
    'tn-cd-7': 1,
    'tn-cd-8': 1,
    'tn-cd-9': 1,
    'tn-us-senate-hagerty': 1,
    'tn-us-senate-blackburn': 1,
    'tx-cd-1': 1,
    'tx-cd-2': 1,
    'tx-cd-3': 1,
    'tx-cd-4': 1,
    'tx-cd-5': 1,
    'tx-cd-6': 1,
    'tx-cd-7': 1,
    'tx-cd-8': 1,
    'tx-cd-9': 1,
    'tx-cd-10': 1,
    'tx-cd-12': 1,
    'tx-cd-13': 1,
    'tx-cd-14': 1,
    'tx-cd-15': 1,
    'tx-cd-16': 1,
    'tx-cd-17': 1,
    'tx-cd-18': 1,
    'tx-cd-19': 1,
    'tx-cd-20': 1,
    'tx-cd-21': 1,
    'tx-cd-22': 1,
    'tx-cd-24': 1,
    'tx-cd-25': 1,
    'tx-cd-26': 1,
    'tx-cd-27': 1,
    'tx-cd-28': 1,
    'tx-cd-29': 1,
    'tx-cd-30': 1,
    'tx-cd-31': 1,
    'tx-cd-32': 1,
    'tx-cd-33': 1,
    'tx-cd-34': 1,
    'tx-cd-36': 1,
    'tx-cd-37': 1,
    'tx-cd-38': 1,
    'tx-us-senate-cruz': 1,
    'tx-us-senate-john_cornyn': 1,
    'vt-cd-1': 1,
    'vt-us-senate-welch': 1,
    'vt-us-senate-sanders': 1,
    'va-cd-1': 1,
    'va-cd-2': 1,
    'va-cd-3': 1,
    'va-cd-4': 1,
    'va-cd-5': 1,
    'va-cd-6': 1,
    'va-cd-7': 1,
    'va-cd-8': 1,
    'va-cd-9': 1,
    'va-cd-10': 1,
    'va-cd-11': 1,
    'va-us-senate-kaine': 1,
    'va-us-senate-warner': 1,
    'wa-cd-2': 1,
    'wa-cd-3': 1,
    'wa-cd-4': 1,
    'wa-cd-5': 1,
    'wa-cd-6': 1,
    'wa-cd-7': 1,
    'wa-cd-8': 1,
    'wa-cd-9': 1,
    'wa-cd-10': 1,
    'wa-us-senate-murray': 1,
    'wa-us-senate-cantwell': 1,
    'wv-cd-1': 1,
    'wv-cd-2': 1,
    'wv-us-senate-capito': 1,
    'wv-us-senate-jim_justice': 1,
    'wi-cd-1': 1,
    'wi-cd-2': 1,
    'wi-cd-3': 1,
    'wi-cd-4': 1,
    'wi-cd-5': 1,
    'wi-cd-6': 1,
    'wi-cd-7': 1,
    'wi-cd-8': 1,
    'wi-us-senate-ron_johnson': 1,
    'wi-us-senate-tammy_baldwin': 1,
    'wy-cd-1': 1,
    'wy-us-senate-barrasso': 1,
    'wy-us-senate-lummis': 1,
    'al-gov': 1,
    'ak-gov': 1,
    'az-gov': 1,
    'ar-gov': 1,
    'ca-gov': 1,
    'co-gov': 1,
    'ct-gov': 1,
    'fl-gov': 1,
    'ga-gov': 1,
    'hi-gov': 1,
    'id-gov': 1,
    'il-gov': 1,
    'ia-gov': 1,
    'ks-gov': 1,
    'me-gov': 1,
    'md-gov': 1,
    'ma-gov': 1,
    'mi-gov': 1,
    'mn-gov': 1,
    'ms-gov': 1,
    'mt-gov': 1,
    'ne-gov': 1,
    'nv-gov': 1,
    'nh-gov': 1,
    'nm-gov': 1,
    'ny-gov': 1,
    'oh-gov': 1,
    'ok-gov': 1,
    'or-gov': 1,
    'pa-gov': 1,
    'ri-gov': 1,
    'sc-gov': 1,
    'sd-gov': 1,
    'tn-gov': 1,
    'tx-gov': 1,
    'vt-gov': 1,
    'wi-gov': 1,
    'wy-gov': 1,
    'ak-hd-1': 1,
    'ak-hd-10': 1,
    'ak-hd-11': 1,
    'ak-hd-12': 1,
    'ak-hd-13': 1,
    'ak-hd-14': 1,
    'ak-hd-15': 1,
    'ak-hd-16': 1,
    'ak-hd-17': 1,
    'ak-hd-18': 1,
    'ak-hd-19': 1,
    'ak-hd-2': 1,
    'ak-hd-20': 1,
    'ak-hd-21': 1,
    'ak-hd-22': 1,
    'ak-hd-23': 1,
    'ak-hd-24': 1,
    'ak-hd-25': 1,
    'ak-hd-26': 1,
    'ak-hd-27': 1,
    'ak-hd-28': 1,
    'ak-hd-29': 1,
    'ak-hd-3': 1,
    'ak-hd-30': 1,
    'ak-hd-31': 1,
    'ak-hd-32': 1,
    'ak-hd-33': 1,
    'ak-hd-34': 1,
    'ak-hd-35': 1,
    'ak-hd-36': 1,
    'ak-hd-37': 1,
    'ak-hd-38': 1,
    'ak-hd-39': 1,
    'ak-hd-4': 1,
    'ak-hd-40': 1,
    'ak-hd-5': 1,
    'ak-hd-6': 1,
    'ak-hd-7': 1,
    'ak-hd-8': 1,
    'ak-hd-9': 1,
    'ak-sd-1': 1,
    'ak-sd-2': 1,
    'ak-sd-3': 1,
    'ak-sd-4': 1,
    'ak-sd-5': 1,
    'ak-sd-6': 1,
    'ak-sd-7': 1,
    'ak-sd-8': 1,
    'ak-sd-9': 1,
    'ak-sd-10': 1,
    'ak-sd-11': 1,
    'ak-sd-12': 1,
    'ak-sd-13': 1,
    'ak-sd-14': 1,
    'ak-sd-15': 1,
    'ak-sd-16': 1,
    'ak-sd-17': 1,
    'ak-sd-18': 1,
    'ak-sd-19': 1,
    'ak-sd-20': 1,
    'az-sd-2': 1,
    'az-sd-23': 1,
    'az-sd-9': 1,
    'az-sd-4': 1,
    'ca-hd-7': 1,
    'ca-hd-36': 1,
    'ca-hd-47': 1,
    'ca-hd-58': 1,
    'ca-hd-74': 1,
    'ca-sd-16': 1,
    'ca-sd-38': 1,
    'co-sd-33': 1,
    'co-hd-13': 1,
    'co-sd-32': 1,
    'co-sd-6': 1,
    'co-sd-11': 1,
    'co-sd-15': 1,
    'co-sd-21': 1,
    'co-sd-30': 1,
    'co-hd-19': 1,
    'co-hd-25': 1,
    'co-hd-33': 1,
    'co-hd-43': 1,
    'co-hd-46': 1,
    'co-hd-50': 1,
    'co-hd-59': 1,
    'co-hd-1': 1,
    'co-hd-2': 1,
    'co-hd-3': 1,
    'co-hd-4': 1,
    'co-hd-5': 1,
    'co-hd-6': 1,
    'co-hd-7': 1,
    'co-hd-8': 1,
    'co-hd-9': 1,
    'co-hd-10': 1,
    'co-hd-11': 1,
    'co-hd-12': 1,
    'co-hd-14': 1,
    'co-hd-15': 1,
    'co-hd-16': 1,
    'co-hd-17': 1,
    'co-hd-18': 1,
    'co-hd-20': 1,
    'co-hd-21': 1,
    'co-hd-22': 1,
    'co-hd-23': 1,
    'co-hd-24': 1,
    'co-hd-26': 1,
    'co-hd-27': 1,
    'co-hd-28': 1,
    'co-hd-29': 1,
    'co-hd-30': 1,
    'co-hd-31': 1,
    'co-hd-32': 1,
    'co-hd-34': 1,
    'co-hd-35': 1,
    'co-hd-36': 1,
    'co-hd-37': 1,
    'co-hd-38': 1,
    'co-hd-39': 1,
    'co-hd-40': 1,
    'co-hd-41': 1,
    'co-hd-42': 1,
    'co-hd-44': 1,
    'co-hd-45': 1,
    'co-hd-47': 1,
    'co-hd-48': 1,
    'co-hd-49': 1,
    'co-hd-51': 1,
    'co-hd-52': 1,
    'co-hd-53': 1,
    'co-hd-54': 1,
    'co-hd-55': 1,
    'co-hd-56': 1,
    'co-hd-57': 1,
    'co-hd-58': 1,
    'co-hd-60': 1,
    'co-hd-61': 1,
    'co-hd-62': 1,
    'co-hd-63': 1,
    'co-hd-64': 1,
    'co-hd-65': 1,
    'co-sd-1': 1,
    'co-sd-2': 1,
    'co-sd-3': 1,
    'co-sd-5': 1,
    'co-sd-7': 1,
    'co-sd-8': 1,
    'co-sd-9': 1,
    'co-sd-10': 1,
    'co-sd-12': 1,
    'co-sd-13': 1,
    'co-sd-14': 1,
    'co-sd-16': 1,
    'co-sd-17': 1,
    'co-sd-18': 1,
    'co-sd-19': 1,
    'co-sd-20': 1,
    'co-sd-22': 1,
    'co-sd-23': 1,
    'co-sd-24': 1,
    'co-sd-25': 1,
    'co-sd-26': 1,
    'co-sd-27': 1,
    'co-sd-28': 1,
    'co-sd-29': 1,
    'co-sd-31': 1,
    'co-sd-34': 1,
    'co-sd-35': 1,
    'co-sd-4': 1,
    'fl-hd-35': 1,
    'fl-hd-65': 1,
    'fl-hd-87': 1,
    'fl-hd-89': 1,
    'fl-hd-93': 1,
    'fl-hd-101': 1,
    'fl-hd-106': 1,
    'fl-sd-10': 1,
    'fl-sd-14': 1,
    'fl-sd-38': 1,
    'ga-sd-37': 1,
    'ga-sd-48': 1,
    'ga-hd-151': 1,
    'ga-hd-105': 1,
    'ga-hd-154': 1,
    'ga-hd-48': 1,
    'ga-hd-44': 1,
    'ga-hd-99': 1,
    'ga-hd-53': 1,
    'id-hd-10-p1': 1,
    'id-hd-10-p2': 1,
    'id-hd-11-p1': 1,
    'id-hd-12-p1': 1,
    'id-hd-12-p2': 1,
    'id-hd-13-p1': 1,
    'id-hd-13-p2': 1,
    'id-hd-14-p1': 1,
    'id-hd-14-p2': 1,
    'id-hd-15-p1': 1,
    'id-sd-16': 1,
    'id-hd-16-p2': 1,
    'id-hd-17-p1': 1,
    'id-hd-17-p2': 1,
    'id-hd-18-p1': 1,
    'id-hd-18-p2': 1,
    'id-hd-19-p1': 1,
    'id-hd-19-p2': 1,
    'id-hd-1-p1': 1,
    'id-hd-1-p2': 1,
    'id-hd-20-p1': 1,
    'id-hd-20-p2': 1,
    'id-hd-21-p1': 1,
    'id-hd-21-p2': 1,
    'id-hd-22-p2': 1,
    'id-hd-23-p1': 1,
    'id-hd-23-p2': 1,
    'id-hd-24-p1': 1,
    'id-hd-27-p1': 1,
    'id-hd-27-p2': 1,
    'id-hd-28-p1': 1,
    'id-hd-28-p2': 1,
    'id-hd-2-p1': 1,
    'id-hd-2-p2': 1,
    'id-hd-30-p1': 1,
    'id-hd-30-p2': 1,
    'id-hd-31-p1': 1,
    'id-hd-31-p2': 1,
    'id-hd-32-p1': 1,
    'id-hd-32-p2': 1,
    'id-hd-33-p1': 1,
    'id-hd-33-p2': 1,
    'id-hd-34-p1': 1,
    'id-hd-34-p2': 1,
    'id-hd-35-p1': 1,
    'id-hd-35-p2': 1,
    'id-hd-3-p1': 1,
    'id-hd-3-p2': 1,
    'id-hd-4-p1': 1,
    'id-hd-4-p2': 1,
    'id-hd-5-p1': 1,
    'id-hd-5-p2': 1,
    'id-hd-6-p2': 1,
    'id-hd-7-p1': 1,
    'id-hd-7-p2': 1,
    'id-hd-8-p1': 1,
    'id-hd-9-p2': 1,
    'id-hd-9-p1': 1,
    'id-sd-10': 1,
    'id-sd-11': 1,
    'id-sd-12': 1,
    'id-sd-13': 1,
    'id-sd-14': 1,
    'id-sd-17': 1,
    'id-sd-18': 1,
    'id-sd-19': 1,
    'id-sd-2': 1,
    'id-sd-20': 1,
    'id-sd-21': 1,
    'id-sd-22': 1,
    'id-sd-23': 1,
    'id-sd-26': 1,
    'id-sd-27': 1,
    'id-sd-28': 1,
    'id-sd-29': 1,
    'id-sd-3': 1,
    'id-sd-30': 1,
    'id-sd-31': 1,
    'id-sd-32': 1,
    'id-sd-33': 1,
    'id-sd-34': 1,
    'id-sd-35': 1,
    'id-sd-4': 1,
    'id-sd-5': 1,
    'id-sd-6': 1,
    'id-sd-7': 1,
    'id-sd-8': 1,
    'id-sd-9': 1,
    'id-sd-1': 1,
    'id-sd-15': 1,
    'id-sd-24': 1,
    'id-sd-25': 1,
    'id-hd-6-p1': 1,
    'id-hd-8-p2': 1,
    'id-hd-11-p2': 1,
    'id-hd-15-p2': 1,
    'id-hd-16-p1': 1,
    'id-hd-22-p1': 1,
    'id-hd-24-p2': 1,
    'id-hd-25-p1': 1,
    'id-hd-25-p2': 1,
    'id-hd-26-p1': 1,
    'id-hd-26-p2': 1,
    'id-hd-29-p1': 1,
    'id-hd-29-p2': 1,
    'il-sd-57': 1,
    'il-sd-36': 1,
    'il-sd-56': 1,
    'il-sd-26': 1,
    'il-sd-24': 1,
    'il-sd-48': 1,
    'il-hd-76': 1,
    'il-hd-97': 1,
    'il-hd-70': 1,
    'il-hd-52': 1,
    'il-hd-114': 1,
    'il-hd-104': 1,
    'il-hd-112': 1,
    'il-hd-65': 1,
    'me-hd-132': 1,
    'me-hd-1': 1,
    'me-hd-2': 1,
    'me-hd-3': 1,
    'me-hd-4': 1,
    'me-hd-5': 1,
    'me-hd-6': 1,
    'me-hd-7': 1,
    'me-hd-8': 1,
    'me-hd-9': 1,
    'me-hd-10': 1,
    'me-hd-11': 1,
    'me-hd-12': 1,
    'me-hd-13': 1,
    'me-hd-14': 1,
    'me-hd-15': 1,
    'me-hd-16': 1,
    'me-hd-17': 1,
    'me-hd-18': 1,
    'me-hd-19': 1,
    'me-hd-20': 1,
    'me-hd-21': 1,
    'me-hd-22': 1,
    'me-hd-23': 1,
    'me-hd-24': 1,
    'me-hd-25': 1,
    'me-hd-26': 1,
    'me-hd-27': 1,
    'me-hd-28': 1,
    'me-hd-29': 1,
    'me-hd-30': 1,
    'me-hd-31': 1,
    'me-hd-32': 1,
    'me-hd-33': 1,
    'me-hd-34': 1,
    'me-hd-35': 1,
    'me-hd-36': 1,
    'me-hd-37': 1,
    'me-hd-38': 1,
    'me-hd-39': 1,
    'me-hd-40': 1,
    'me-hd-41': 1,
    'me-hd-42': 1,
    'me-hd-43': 1,
    'me-hd-44': 1,
    'me-hd-45': 1,
    'me-hd-46': 1,
    'me-hd-47': 1,
    'me-hd-48': 1,
    'me-hd-49': 1,
    'me-hd-50': 1,
    'me-hd-51': 1,
    'me-hd-52': 1,
    'me-hd-53': 1,
    'me-hd-54': 1,
    'me-hd-55': 1,
    'me-hd-56': 1,
    'me-hd-57': 1,
    'me-hd-58': 1,
    'me-hd-59': 1,
    'me-hd-60': 1,
    'me-hd-61': 1,
    'me-hd-62': 1,
    'me-hd-63': 1,
    'me-hd-64': 1,
    'me-hd-65': 1,
    'me-hd-66': 1,
    'me-hd-67': 1,
    'me-hd-68': 1,
    'me-hd-69': 1,
    'me-hd-70': 1,
    'me-hd-71': 1,
    'me-hd-72': 1,
    'me-hd-73': 1,
    'me-hd-74': 1,
    'me-hd-75': 1,
    'me-hd-76': 1,
    'me-hd-77': 1,
    'me-hd-78': 1,
    'me-hd-79': 1,
    'me-hd-80': 1,
    'me-hd-81': 1,
    'me-hd-82': 1,
    'me-hd-83': 1,
    'me-hd-84': 1,
    'me-hd-85': 1,
    'me-hd-86': 1,
    'me-hd-87': 1,
    'me-hd-88': 1,
    'me-hd-89': 1,
    'me-hd-90': 1,
    'me-hd-91': 1,
    'me-hd-92': 1,
    'me-hd-93': 1,
    'me-hd-94': 1,
    'me-hd-95': 1,
    'me-hd-96': 1,
    'me-hd-97': 1,
    'me-hd-98': 1,
    'me-hd-99': 1,
    'me-hd-100': 1,
    'me-hd-101': 1,
    'me-hd-102': 1,
    'me-hd-103': 1,
    'me-hd-104': 1,
    'me-hd-105': 1,
    'me-hd-106': 1,
    'me-hd-107': 1,
    'me-hd-108': 1,
    'me-hd-109': 1,
    'me-hd-110': 1,
    'me-hd-111': 1,
    'me-hd-112': 1,
    'me-hd-113': 1,
    'me-hd-114': 1,
    'me-hd-115': 1,
    'me-hd-116': 1,
    'me-hd-117': 1,
    'me-hd-118': 1,
    'me-hd-119': 1,
    'me-hd-120': 1,
    'me-hd-121': 1,
    'me-hd-122': 1,
    'me-hd-123': 1,
    'me-hd-124': 1,
    'me-hd-125': 1,
    'me-hd-126': 1,
    'me-hd-127': 1,
    'me-hd-128': 1,
    'me-hd-129': 1,
    'me-hd-130': 1,
    'me-hd-131': 1,
    'me-hd-133': 1,
    'me-hd-134': 1,
    'me-hd-135': 1,
    'me-hd-136': 1,
    'me-hd-137': 1,
    'me-hd-138': 1,
    'me-hd-139': 1,
    'me-hd-140': 1,
    'me-hd-141': 1,
    'me-hd-142': 1,
    'me-hd-143': 1,
    'me-hd-144': 1,
    'me-hd-145': 1,
    'me-hd-146': 1,
    'me-hd-147': 1,
    'me-hd-148': 1,
    'me-hd-149': 1,
    'me-hd-150': 1,
    'me-hd-151': 1,
    'me-sd-1': 1,
    'me-sd-2': 1,
    'me-sd-3': 1,
    'me-sd-4': 1,
    'me-sd-5': 1,
    'me-sd-6': 1,
    'me-sd-7': 1,
    'me-sd-8': 1,
    'me-sd-9': 1,
    'me-sd-10': 1,
    'me-sd-11': 1,
    'me-sd-12': 1,
    'me-sd-13': 1,
    'me-sd-14': 1,
    'me-sd-15': 1,
    'me-sd-16': 1,
    'me-sd-17': 1,
    'me-sd-19': 1,
    'me-sd-20': 1,
    'me-sd-21': 1,
    'me-sd-22': 1,
    'me-sd-23': 1,
    'me-sd-24': 1,
    'me-sd-25': 1,
    'me-sd-26': 1,
    'me-sd-27': 1,
    'me-sd-28': 1,
    'me-sd-29': 1,
    'me-sd-30': 1,
    'me-sd-31': 1,
    'me-sd-32': 1,
    'me-sd-33': 1,
    'me-sd-34': 1,
    'me-sd-35': 1,
    'me-sd-18': 1,
    'mi-hd-24': 1,
    'mi-sd-29': 1,
    'mi-hd-42': 1,
    'mi-sd-20': 1,
    'mi-sd-7': 1,
    'mi-sd-8': 1,
    'mi-sd-18': 1,
    'mi-sd-21': 1,
    'mi-sd-13': 1,
    'mi-sd-16': 1,
    'mi-sd-32': 1,
    'mi-sd-4': 1,
    'mi-sd-6': 1,
    'mi-sd-3': 1,
    'mi-sd-27': 1,
    'mi-sd-26': 1,
    'mi-sd-37': 1,
    'mi-sd-1': 1,
    'mi-sd-35': 1,
    'mi-sd-34': 1,
    'mi-sd-12': 1,
    'mi-sd-36': 1,
    'mi-sd-30': 1,
    'mi-sd-15': 1,
    'mi-sd-24': 1,
    'mi-sd-11': 1,
    'mi-sd-25': 1,
    'mi-sd-17': 1,
    'mi-sd-38': 1,
    'mi-sd-33': 1,
    'mi-sd-5': 1,
    'mi-sd-23': 1,
    'mi-sd-2': 1,
    'mi-sd-14': 1,
    'mi-sd-28': 1,
    'mi-sd-22': 1,
    'mi-sd-31': 1,
    'mi-sd-9': 1,
    'mi-sd-10': 1,
    'mi-hd-98': 1,
    'mi-hd-60': 1,
    'mi-hd-71': 1,
    'mi-hd-96': 1,
    'mi-hd-97': 1,
    'mi-hd-109': 1,
    'mi-hd-49': 1,
    'mi-hd-105': 1,
    'mi-hd-30': 1,
    'mi-hd-36': 1,
    'mi-hd-106': 1,
    'mi-hd-86': 1,
    'mi-hd-29': 1,
    'mi-hd-107': 1,
    'mi-hd-101': 1,
    'mi-hd-44': 1,
    'mi-hd-67': 1,
    'mi-hd-65': 1,
    'mi-hd-52': 1,
    'mi-hd-99': 1,
    'mi-hd-34': 1,
    'mi-hd-78': 1,
    'mi-hd-93': 1,
    'mi-hd-57': 1,
    'mi-hd-100': 1,
    'mi-hd-45': 1,
    'mi-hd-27': 1,
    'mi-hd-51': 1,
    'mi-hd-110': 1,
    'mi-hd-68': 1,
    'mi-hd-89': 1,
    'mi-hd-72': 1,
    'mi-hd-92': 1,
    'mi-hd-91': 1,
    'mi-hd-37': 1,
    'mi-hd-64': 1,
    'mi-hd-90': 1,
    'mi-hd-108': 1,
    'mi-hd-79': 1,
    'mi-hd-58': 1,
    'mi-hd-104': 1,
    'mi-hd-46': 1,
    'mi-hd-66': 1,
    'mi-hd-95': 1,
    'mi-hd-85': 1,
    'mi-hd-43': 1,
    'mi-hd-62': 1,
    'mi-hd-54': 1,
    'mi-hd-28': 1,
    'mi-hd-55': 1,
    'mi-hd-102': 1,
    'mi-hd-88': 1,
    'mi-hd-39': 1,
    'mi-hd-50': 1,
    'mi-hd-35': 1,
    'mi-hd-59': 1,
    'mi-hd-38': 1,
    'mi-hd-20': 1,
    'mi-hd-21': 1,
    'mi-hd-73': 1,
    'mi-hd-15': 1,
    'mi-hd-53': 1,
    'mi-hd-1': 1,
    'mi-hd-103': 1,
    'mi-hd-48': 1,
    'mi-hd-77': 1,
    'mi-hd-12': 1,
    'mi-hd-3': 1,
    'mi-hd-83': 1,
    'mi-hd-33': 1,
    'mi-hd-84': 1,
    'mi-hd-82': 1,
    'mi-hd-25': 1,
    'mi-hd-74': 1,
    'mi-hd-18': 1,
    'mi-hd-22': 1,
    'mi-hd-2': 1,
    'mi-hd-40': 1,
    'mi-hd-56': 1,
    'mi-hd-69': 1,
    'mi-hd-14': 1,
    'mi-hd-61': 1,
    'mi-hd-31': 1,
    'mi-hd-23': 1,
    'mi-hd-7': 1,
    'mi-hd-70': 1,
    'mi-hd-94': 1,
    'mi-hd-10': 1,
    'mi-hd-17': 1,
    'mi-hd-6': 1,
    'mi-hd-47': 1,
    'mi-hd-41': 1,
    'mi-hd-8': 1,
    'mi-hd-80': 1,
    'mi-hd-87': 1,
    'mi-hd-19': 1,
    'mi-hd-9': 1,
    'mi-hd-75': 1,
    'mi-hd-26': 1,
    'mi-hd-5': 1,
    'mi-hd-32': 1,
    'mi-hd-76': 1,
    'mi-hd-81': 1,
    'mi-hd-13': 1,
    'mi-hd-16': 1,
    'mi-hd-4': 1,
    'mi-hd-63': 1,
    'mi-sd-19': 1,
    'mi-hd-11': 1,
    'mn-sd-64': 1,
    'mn-hd-25': 1,
    'mn-sd-59': 1,
    'mn-sd-1': 1,
    'mn-sd-3': 1,
    'mn-sd-4': 1,
    'mn-sd-14': 1,
    'mn-sd-32': 1,
    'mn-sd-33': 1,
    'mn-sd-35': 1,
    'mn-sd-41': 1,
    'mn-sd-48': 1,
    'mn-hd-6': 1,
    'mn-hd-27': 1,
    'mn-hd-35': 1,
    'mn-hd-63': 1,
    'mn-hd-64': 1,
    'mn-hd-67': 1,
    'mn-hd-69': 1,
    'mn-hd-70': 1,
    'mn-hd-81': 1,
    'mn-hd-82': 1,
    'mn-hd-89': 1,
    'mn-hd-96': 1,
    'mn-hd-107': 1,
    'mn-hd-1': 1,
    'mn-hd-2': 1,
    'mn-hd-3': 1,
    'mn-hd-4': 1,
    'mn-hd-5': 1,
    'mn-hd-7': 1,
    'mn-hd-8': 1,
    'mn-hd-9': 1,
    'mn-hd-10': 1,
    'mn-hd-11': 1,
    'mn-hd-12': 1,
    'mn-hd-13': 1,
    'mn-hd-14': 1,
    'mn-hd-15': 1,
    'mn-hd-16': 1,
    'mn-hd-17': 1,
    'mn-hd-18': 1,
    'mn-hd-19': 1,
    'mn-hd-20': 1,
    'mn-hd-21': 1,
    'mn-hd-22': 1,
    'mn-hd-23': 1,
    'mn-hd-24': 1,
    'mn-hd-26': 1,
    'mn-hd-28': 1,
    'mn-hd-29': 1,
    'mn-hd-30': 1,
    'mn-hd-31': 1,
    'mn-hd-32': 1,
    'mn-hd-33': 1,
    'mn-hd-34': 1,
    'mn-hd-36': 1,
    'mn-hd-37': 1,
    'mn-hd-38': 1,
    'mn-hd-39': 1,
    'mn-hd-40': 1,
    'mn-hd-41': 1,
    'mn-hd-42': 1,
    'mn-hd-43': 1,
    'mn-hd-44': 1,
    'mn-hd-45': 1,
    'mn-hd-46': 1,
    'mn-hd-47': 1,
    'mn-hd-48': 1,
    'mn-hd-49': 1,
    'mn-hd-50': 1,
    'mn-hd-51': 1,
    'mn-hd-52': 1,
    'mn-hd-53': 1,
    'mn-hd-54': 1,
    'mn-hd-55': 1,
    'mn-hd-56': 1,
    'mn-hd-57': 1,
    'mn-hd-58': 1,
    'mn-hd-59': 1,
    'mn-hd-60': 1,
    'mn-hd-61': 1,
    'mn-hd-62': 1,
    'mn-hd-65': 1,
    'mn-hd-66': 1,
    'mn-hd-68': 1,
    'mn-hd-71': 1,
    'mn-hd-72': 1,
    'mn-hd-73': 1,
    'mn-hd-74': 1,
    'mn-hd-75': 1,
    'mn-hd-76': 1,
    'mn-hd-77': 1,
    'mn-hd-78': 1,
    'mn-hd-79': 1,
    'mn-hd-80': 1,
    'mn-hd-83': 1,
    'mn-hd-84': 1,
    'mn-hd-85': 1,
    'mn-hd-86': 1,
    'mn-hd-87': 1,
    'mn-hd-88': 1,
    'mn-hd-90': 1,
    'mn-hd-91': 1,
    'mn-hd-92': 1,
    'mn-hd-93': 1,
    'mn-hd-94': 1,
    'mn-hd-95': 1,
    'mn-hd-97': 1,
    'mn-hd-98': 1,
    'mn-hd-99': 1,
    'mn-hd-100': 1,
    'mn-hd-101': 1,
    'mn-hd-102': 1,
    'mn-hd-103': 1,
    'mn-hd-104': 1,
    'mn-hd-105': 1,
    'mn-hd-106': 1,
    'mn-hd-108': 1,
    'mn-hd-109': 1,
    'mn-hd-110': 1,
    'mn-hd-111': 1,
    'mn-hd-112': 1,
    'mn-hd-113': 1,
    'mn-hd-114': 1,
    'mn-hd-115': 1,
    'mn-hd-116': 1,
    'mn-hd-117': 1,
    'mn-hd-118': 1,
    'mn-hd-119': 1,
    'mn-hd-120': 1,
    'mn-hd-121': 1,
    'mn-hd-122': 1,
    'mn-hd-123': 1,
    'mn-hd-124': 1,
    'mn-hd-125': 1,
    'mn-hd-126': 1,
    'mn-hd-127': 1,
    'mn-hd-128': 1,
    'mn-hd-129': 1,
    'mn-hd-130': 1,
    'mn-hd-131': 1,
    'mn-hd-132': 1,
    'mn-hd-133': 1,
    'mn-hd-134': 1,
    'mn-sd-2': 1,
    'mn-sd-5': 1,
    'mn-sd-6': 1,
    'mn-sd-7': 1,
    'mn-sd-8': 1,
    'mn-sd-9': 1,
    'mn-sd-10': 1,
    'mn-sd-11': 1,
    'mn-sd-12': 1,
    'mn-sd-13': 1,
    'mn-sd-15': 1,
    'mn-sd-16': 1,
    'mn-sd-17': 1,
    'mn-sd-18': 1,
    'mn-sd-19': 1,
    'mn-sd-20': 1,
    'mn-sd-21': 1,
    'mn-sd-22': 1,
    'mn-sd-23': 1,
    'mn-sd-24': 1,
    'mn-sd-25': 1,
    'mn-sd-26': 1,
    'mn-sd-27': 1,
    'mn-sd-28': 1,
    'mn-sd-29': 1,
    'mn-sd-30': 1,
    'mn-sd-31': 1,
    'mn-sd-34': 1,
    'mn-sd-36': 1,
    'mn-sd-37': 1,
    'mn-sd-38': 1,
    'mn-sd-39': 1,
    'mn-sd-40': 1,
    'mn-sd-42': 1,
    'mn-sd-43': 1,
    'mn-sd-44': 1,
    'mn-sd-45': 1,
    'mn-sd-46': 1,
    'mn-sd-47': 1,
    'mn-sd-49': 1,
    'mn-sd-50': 1,
    'mn-sd-51': 1,
    'mn-sd-52': 1,
    'mn-sd-53': 1,
    'mn-sd-55': 1,
    'mn-sd-56': 1,
    'mn-sd-57': 1,
    'mn-sd-58': 1,
    'mn-sd-60': 1,
    'mn-sd-61': 1,
    'mn-sd-62': 1,
    'mn-sd-63': 1,
    'mn-sd-65': 1,
    'mn-sd-66': 1,
    'mn-sd-67': 1,
    'mn-sd-54': 1,
    'ms-hd-1': 1,
    'ms-hd-2': 1,
    'ms-hd-3': 1,
    'ms-hd-4': 1,
    'ms-hd-5': 1,
    'ms-hd-6': 1,
    'ms-hd-7': 1,
    'ms-hd-8': 1,
    'ms-hd-9': 1,
    'ms-hd-10': 1,
    'ms-hd-11': 1,
    'ms-hd-12': 1,
    'ms-hd-13': 1,
    'ms-hd-14': 1,
    'ms-hd-15': 1,
    'ms-hd-16': 1,
    'ms-hd-17': 1,
    'ms-hd-18': 1,
    'ms-hd-19': 1,
    'ms-hd-20': 1,
    'ms-hd-21': 1,
    'ms-hd-22': 1,
    'ms-hd-23': 1,
    'ms-hd-24': 1,
    'ms-hd-25': 1,
    'ms-hd-26': 1,
    'ms-hd-27': 1,
    'ms-hd-28': 1,
    'ms-hd-29': 1,
    'ms-hd-30': 1,
    'ms-hd-31': 1,
    'ms-hd-32': 1,
    'ms-hd-33': 1,
    'ms-hd-34': 1,
    'ms-hd-35': 1,
    'ms-hd-36': 1,
    'ms-hd-37': 1,
    'ms-hd-38': 1,
    'ms-hd-39': 1,
    'ms-hd-40': 1,
    'ms-hd-41': 1,
    'ms-hd-42': 1,
    'ms-hd-43': 1,
    'ms-hd-44': 1,
    'ms-hd-45': 1,
    'ms-hd-46': 1,
    'ms-hd-47': 1,
    'ms-hd-48': 1,
    'ms-hd-49': 1,
    'ms-hd-50': 1,
    'ms-hd-51': 1,
    'ms-hd-52': 1,
    'ms-hd-53': 1,
    'ms-hd-54': 1,
    'ms-hd-55': 1,
    'ms-hd-56': 1,
    'ms-hd-57': 1,
    'ms-hd-58': 1,
    'ms-hd-59': 1,
    'ms-hd-60': 1,
    'ms-hd-61': 1,
    'ms-hd-62': 1,
    'ms-hd-63': 1,
    'ms-hd-64': 1,
    'ms-hd-65': 1,
    'ms-hd-66': 1,
    'ms-hd-67': 1,
    'ms-hd-68': 1,
    'ms-hd-69': 1,
    'ms-hd-71': 1,
    'ms-hd-72': 1,
    'ms-hd-73': 1,
    'ms-hd-74': 1,
    'ms-hd-75': 1,
    'ms-hd-76': 1,
    'ms-hd-78': 1,
    'ms-hd-79': 1,
    'ms-hd-80': 1,
    'ms-hd-81': 1,
    'ms-hd-82': 1,
    'ms-hd-83': 1,
    'ms-hd-84': 1,
    'ms-hd-85': 1,
    'ms-hd-86': 1,
    'ms-hd-87': 1,
    'ms-hd-88': 1,
    'ms-hd-89': 1,
    'ms-hd-90': 1,
    'ms-hd-91': 1,
    'ms-hd-92': 1,
    'ms-hd-93': 1,
    'ms-hd-94': 1,
    'ms-hd-95': 1,
    'ms-hd-96': 1,
    'ms-hd-97': 1,
    'ms-hd-98': 1,
    'ms-hd-99': 1,
    'ms-hd-100': 1,
    'ms-hd-101': 1,
    'ms-hd-102': 1,
    'ms-hd-103': 1,
    'ms-hd-104': 1,
    'ms-hd-105': 1,
    'ms-hd-106': 1,
    'ms-hd-107': 1,
    'ms-hd-108': 1,
    'ms-hd-109': 1,
    'ms-hd-110': 1,
    'ms-hd-111': 1,
    'ms-hd-112': 1,
    'ms-hd-113': 1,
    'ms-hd-114': 1,
    'ms-hd-115': 1,
    'ms-hd-116': 1,
    'ms-hd-117': 1,
    'ms-hd-118': 1,
    'ms-hd-120': 1,
    'ms-hd-121': 1,
    'ms-hd-122': 1,
    'ms-sd-1': 1,
    'ms-sd-2': 1,
    'ms-sd-3': 1,
    'ms-sd-4': 1,
    'ms-sd-5': 1,
    'ms-sd-6': 1,
    'ms-sd-7': 1,
    'ms-sd-8': 1,
    'ms-sd-9': 1,
    'ms-sd-10': 1,
    'ms-sd-11': 1,
    'ms-sd-12': 1,
    'ms-sd-13': 1,
    'ms-sd-14': 1,
    'ms-sd-15': 1,
    'ms-sd-16': 1,
    'ms-sd-17': 1,
    'ms-sd-18': 1,
    'ms-sd-19': 1,
    'ms-sd-20': 1,
    'ms-sd-21': 1,
    'ms-sd-22': 1,
    'ms-sd-23': 1,
    'ms-sd-24': 1,
    'ms-sd-25': 1,
    'ms-sd-26': 1,
    'ms-sd-27': 1,
    'ms-sd-28': 1,
    'ms-sd-29': 1,
    'ms-sd-30': 1,
    'ms-sd-31': 1,
    'ms-sd-32': 1,
    'ms-sd-33': 1,
    'ms-sd-35': 1,
    'ms-sd-36': 1,
    'ms-sd-37': 1,
    'ms-sd-38': 1,
    'ms-sd-39': 1,
    'ms-sd-40': 1,
    'ms-sd-41': 1,
    'ms-sd-42': 1,
    'ms-sd-43': 1,
    'ms-sd-44': 1,
    'ms-sd-45': 1,
    'ms-sd-46': 1,
    'ms-sd-47': 1,
    'ms-sd-48': 1,
    'ms-sd-49': 1,
    'ms-sd-50': 1,
    'ms-sd-51': 1,
    'ms-sd-52': 1,
    'ms-hd-119': 1,
    'mt-hd-1': 1,
    'mt-hd-10': 1,
    'mt-hd-100': 1,
    'mt-hd-11': 1,
    'mt-hd-12': 1,
    'mt-hd-13': 1,
    'mt-hd-14': 1,
    'mt-hd-15': 1,
    'mt-hd-16': 1,
    'mt-hd-17': 1,
    'mt-hd-18': 1,
    'mt-hd-19': 1,
    'mt-hd-2': 1,
    'mt-hd-20': 1,
    'mt-hd-21': 1,
    'mt-hd-22': 1,
    'mt-hd-23': 1,
    'mt-hd-24': 1,
    'mt-hd-25': 1,
    'mt-hd-26': 1,
    'mt-hd-27': 1,
    'mt-hd-28': 1,
    'mt-hd-29': 1,
    'mt-hd-3': 1,
    'mt-hd-30': 1,
    'mt-hd-31': 1,
    'mt-hd-32': 1,
    'mt-hd-33': 1,
    'mt-hd-34': 1,
    'mt-hd-35': 1,
    'mt-hd-36': 1,
    'mt-hd-37': 1,
    'mt-hd-38': 1,
    'mt-hd-39': 1,
    'mt-hd-4': 1,
    'mt-hd-40': 1,
    'mt-hd-41': 1,
    'mt-hd-42': 1,
    'mt-hd-43': 1,
    'mt-hd-44': 1,
    'mt-hd-45': 1,
    'mt-hd-46': 1,
    'mt-hd-47': 1,
    'mt-hd-48': 1,
    'mt-hd-49': 1,
    'mt-hd-5': 1,
    'mt-hd-50': 1,
    'mt-hd-51': 1,
    'mt-hd-52': 1,
    'mt-hd-53': 1,
    'mt-hd-54': 1,
    'mt-hd-55': 1,
    'mt-hd-56': 1,
    'mt-hd-57': 1,
    'mt-hd-58': 1,
    'mt-hd-59': 1,
    'mt-hd-6': 1,
    'mt-hd-60': 1,
    'mt-hd-61': 1,
    'mt-hd-62': 1,
    'mt-hd-63': 1,
    'mt-hd-64': 1,
    'mt-hd-65': 1,
    'mt-hd-66': 1,
    'mt-hd-67': 1,
    'mt-hd-68': 1,
    'mt-hd-69': 1,
    'mt-hd-7': 1,
    'mt-hd-70': 1,
    'mt-hd-71': 1,
    'mt-hd-72': 1,
    'mt-hd-73': 1,
    'mt-hd-74': 1,
    'mt-hd-75': 1,
    'mt-hd-76': 1,
    'mt-hd-77': 1,
    'mt-hd-78': 1,
    'mt-hd-79': 1,
    'mt-hd-8': 1,
    'mt-hd-80': 1,
    'mt-hd-81': 1,
    'mt-hd-82': 1,
    'mt-hd-83': 1,
    'mt-hd-84': 1,
    'mt-hd-85': 1,
    'mt-hd-86': 1,
    'mt-hd-87': 1,
    'mt-hd-88': 1,
    'mt-hd-89': 1,
    'mt-hd-9': 1,
    'mt-hd-90': 1,
    'mt-hd-91': 1,
    'mt-hd-92': 1,
    'mt-hd-93': 1,
    'mt-hd-94': 1,
    'mt-hd-95': 1,
    'mt-hd-96': 1,
    'mt-hd-97': 1,
    'mt-hd-98': 1,
    'mt-hd-99': 1,
    'mt-sd-1': 1,
    'mt-sd-10': 1,
    'mt-sd-11': 1,
    'mt-sd-12': 1,
    'mt-sd-13': 1,
    'mt-sd-14': 1,
    'mt-sd-15': 1,
    'mt-sd-16': 1,
    'mt-sd-17': 1,
    'mt-sd-18': 1,
    'mt-sd-19': 1,
    'mt-sd-2': 1,
    'mt-sd-20': 1,
    'mt-sd-21': 1,
    'mt-sd-22': 1,
    'mt-sd-23': 1,
    'mt-sd-24': 1,
    'mt-sd-25': 1,
    'mt-sd-26': 1,
    'mt-sd-27': 1,
    'mt-sd-28': 1,
    'mt-sd-29': 1,
    'mt-sd-3': 1,
    'mt-sd-30': 1,
    'mt-sd-31': 1,
    'mt-sd-32': 1,
    'mt-sd-33': 1,
    'mt-sd-34': 1,
    'mt-sd-35': 1,
    'mt-sd-36': 1,
    'mt-sd-37': 1,
    'mt-sd-38': 1,
    'mt-sd-39': 1,
    'mt-sd-4': 1,
    'mt-sd-40': 1,
    'mt-sd-41': 1,
    'mt-sd-42': 1,
    'mt-sd-43': 1,
    'mt-sd-44': 1,
    'mt-sd-45': 1,
    'mt-sd-46': 1,
    'mt-sd-47': 1,
    'mt-sd-48': 1,
    'mt-sd-49': 1,
    'mt-sd-5': 1,
    'mt-sd-50': 1,
    'mt-sd-6': 1,
    'mt-sd-7': 1,
    'mt-sd-8': 1,
    'mt-sd-9': 1,
    'ne-sd-1': 1,
    'ne-sd-10': 1,
    'ne-sd-11': 1,
    'ne-sd-12': 1,
    'ne-sd-13': 1,
    'ne-sd-14': 1,
    'ne-sd-15': 1,
    'ne-sd-16': 1,
    'ne-sd-17': 1,
    'ne-sd-18': 1,
    'ne-sd-19': 1,
    'ne-sd-2': 1,
    'ne-sd-20': 1,
    'ne-sd-21': 1,
    'ne-sd-22': 1,
    'ne-sd-23': 1,
    'ne-sd-24': 1,
    'ne-sd-25': 1,
    'ne-sd-26': 1,
    'ne-sd-27': 1,
    'ne-sd-28': 1,
    'ne-sd-29': 1,
    'ne-sd-3': 1,
    'ne-sd-30': 1,
    'ne-sd-31': 1,
    'ne-sd-32': 1,
    'ne-sd-33': 1,
    'ne-sd-34': 1,
    'ne-sd-35': 1,
    'ne-sd-36': 1,
    'ne-sd-37': 1,
    'ne-sd-38': 1,
    'ne-sd-39': 1,
    'ne-sd-4': 1,
    'ne-sd-40': 1,
    'ne-sd-41': 1,
    'ne-sd-42': 1,
    'ne-sd-43': 1,
    'ne-sd-44': 1,
    'ne-sd-45': 1,
    'ne-sd-46': 1,
    'ne-sd-47': 1,
    'ne-sd-48': 1,
    'ne-sd-49': 1,
    'ne-sd-5': 1,
    'ne-sd-6': 1,
    'ne-sd-7': 1,
    'ne-sd-8': 1,
    'ne-sd-9': 1,
    'nv-sd-6': 1,
    'nv-sd-17': 1,
    'nv-sd-8': 1,
    'nv-sd-9': 1,
    'nv-sd-12': 1,
    'nv-hd-4': 1,
    'nv-hd-21': 1,
    'nv-hd-25': 1,
    'nv-hd-35': 1,
    'nv-hd-37': 1,
    'nv-hd-1': 1,
    'nv-hd-2': 1,
    'nv-hd-3': 1,
    'nv-hd-5': 1,
    'nv-hd-6': 1,
    'nv-hd-7': 1,
    'nv-hd-8': 1,
    'nv-hd-9': 1,
    'nv-hd-10': 1,
    'nv-hd-11': 1,
    'nv-hd-12': 1,
    'nv-hd-13': 1,
    'nv-hd-14': 1,
    'nv-hd-15': 1,
    'nv-hd-16': 1,
    'nv-hd-17': 1,
    'nv-hd-18': 1,
    'nv-hd-19': 1,
    'nv-hd-20': 1,
    'nv-hd-22': 1,
    'nv-hd-23': 1,
    'nv-hd-24': 1,
    'nv-hd-26': 1,
    'nv-hd-27': 1,
    'nv-hd-28': 1,
    'nv-hd-29': 1,
    'nv-hd-30': 1,
    'nv-hd-31': 1,
    'nv-hd-32': 1,
    'nv-hd-33': 1,
    'nv-hd-34': 1,
    'nv-hd-36': 1,
    'nv-hd-38': 1,
    'nv-hd-39': 1,
    'nv-hd-40': 1,
    'nv-hd-41': 1,
    'nv-hd-42': 1,
    'nv-sd-1': 1,
    'nv-sd-2': 1,
    'nv-sd-3': 1,
    'nv-sd-4': 1,
    'nv-sd-7': 1,
    'nv-sd-10': 1,
    'nv-sd-11': 1,
    'nv-sd-13': 1,
    'nv-sd-14': 1,
    'nv-sd-15': 1,
    'nv-sd-16': 1,
    'nv-sd-18': 1,
    'nv-sd-19': 1,
    'nv-sd-20': 1,
    'nv-sd-21': 1,
    'nv-sd-5': 1,
    'ny-sd-43': 1,
    'ny-sd-39': 1,
    'ny-sd-44': 1,
    'ny-sd-38': 1,
    'ny-hd-107': 1,
    'ny-hd-46': 1,
    'ny-hd-143': 1,
    'ny-hd-21': 1,
    'ny-hd-97': 1,
    'nc-sd-7': 1,
    'nc-sd-11': 1,
    'nc-sd-42': 1,
    'nc-sd-18': 1,
    'nc-hd-25': 1,
    'nc-hd-105': 1,
    'nc-hd-98': 1,
    'nc-hd-37': 1,
    'oh-sd-29': 1,
    'oh-hd-10': 1,
    'oh-hd-17': 1,
    'oh-hd-36': 1,
    'oh-hd-60': 1,
    'pa-sd-40': 1,
    'pa-sd-16': 1,
    'pa-sd-6': 1,
    'pa-sd-36': 1,
    'pa-sd-24': 1,
    'pa-hd-72': 1,
    'pa-hd-12': 1,
    'pa-hd-137': 1,
    'pa-hd-142': 1,
    'pa-hd-144': 1,
    'pa-hd-18': 1,
    'pa-hd-160': 1,
    'ri-hd-1': 1,
    'ri-hd-10': 1,
    'ri-hd-11': 1,
    'ri-hd-12': 1,
    'ri-hd-13': 1,
    'ri-hd-14': 1,
    'ri-hd-15': 1,
    'ri-hd-16': 1,
    'ri-hd-17': 1,
    'ri-hd-18': 1,
    'ri-hd-19': 1,
    'ri-hd-2': 1,
    'ri-hd-20': 1,
    'ri-hd-21': 1,
    'ri-hd-22': 1,
    'ri-hd-23': 1,
    'ri-hd-24': 1,
    'ri-hd-25': 1,
    'ri-hd-26': 1,
    'ri-hd-27': 1,
    'ri-hd-28': 1,
    'ri-hd-29': 1,
    'ri-hd-3': 1,
    'ri-hd-30': 1,
    'ri-hd-32': 1,
    'ri-hd-33': 1,
    'ri-hd-34': 1,
    'ri-hd-35': 1,
    'ri-hd-36': 1,
    'ri-hd-37': 1,
    'ri-hd-38': 1,
    'ri-hd-39': 1,
    'ri-hd-4': 1,
    'ri-hd-40': 1,
    'ri-hd-41': 1,
    'ri-hd-42': 1,
    'ri-hd-43': 1,
    'ri-hd-44': 1,
    'ri-hd-45': 1,
    'ri-hd-46': 1,
    'ri-hd-47': 1,
    'ri-hd-48': 1,
    'ri-hd-49': 1,
    'ri-hd-5': 1,
    'ri-hd-50': 1,
    'ri-hd-51': 1,
    'ri-hd-52': 1,
    'ri-hd-53': 1,
    'ri-hd-54': 1,
    'ri-hd-55': 1,
    'ri-hd-56': 1,
    'ri-hd-57': 1,
    'ri-hd-58': 1,
    'ri-hd-59': 1,
    'ri-hd-6': 1,
    'ri-hd-60': 1,
    'ri-hd-61': 1,
    'ri-hd-62': 1,
    'ri-hd-63': 1,
    'ri-hd-64': 1,
    'ri-hd-65': 1,
    'ri-hd-66': 1,
    'ri-hd-67': 1,
    'ri-hd-68': 1,
    'ri-hd-69': 1,
    'ri-hd-7': 1,
    'ri-hd-70': 1,
    'ri-hd-71': 1,
    'ri-hd-72': 1,
    'ri-hd-73': 1,
    'ri-hd-74': 1,
    'ri-hd-75': 1,
    'ri-hd-8': 1,
    'ri-hd-9': 1,
    'ri-sd-1': 1,
    'ri-sd-10': 1,
    'ri-sd-11': 1,
    'ri-sd-12': 1,
    'ri-sd-13': 1,
    'ri-sd-14': 1,
    'ri-sd-15': 1,
    'ri-sd-16': 1,
    'ri-sd-17': 1,
    'ri-sd-18': 1,
    'ri-sd-19': 1,
    'ri-sd-2': 1,
    'ri-sd-20': 1,
    'ri-sd-21': 1,
    'ri-sd-22': 1,
    'ri-sd-23': 1,
    'ri-sd-24': 1,
    'ri-sd-25': 1,
    'ri-sd-26': 1,
    'ri-sd-27': 1,
    'ri-sd-28': 1,
    'ri-sd-29': 1,
    'ri-sd-3': 1,
    'ri-sd-30': 1,
    'ri-sd-31': 1,
    'ri-sd-32': 1,
    'ri-sd-33': 1,
    'ri-sd-34': 1,
    'ri-sd-35': 1,
    'ri-sd-36': 1,
    'ri-sd-37': 1,
    'ri-sd-38': 1,
    'ri-sd-4': 1,
    'ri-sd-5': 1,
    'ri-sd-6': 1,
    'ri-sd-7': 1,
    'ri-sd-8': 1,
    'ri-sd-9': 1,
    'sd-hd-1-p1': 1,
    'sd-hd-1-p2': 1,
    'sd-hd-10-p1': 1,
    'sd-hd-10-p2': 1,
    'sd-hd-11-p1': 1,
    'sd-hd-11-p2': 1,
    'sd-hd-12-p1': 1,
    'sd-hd-12-p2': 1,
    'sd-hd-13-p1': 1,
    'sd-hd-13-p2': 1,
    'sd-hd-14-p1': 1,
    'sd-hd-14-p2': 1,
    'sd-hd-15-p1': 1,
    'sd-hd-15-p2': 1,
    'sd-hd-16-p1': 1,
    'sd-hd-16-p2': 1,
    'sd-hd-17-p1': 1,
    'sd-hd-17-p2': 1,
    'sd-hd-18-p1': 1,
    'sd-hd-18-p2': 1,
    'sd-hd-19-p1': 1,
    'sd-hd-19-p2': 1,
    'sd-hd-2-p1': 1,
    'sd-hd-2-p2': 1,
    'sd-hd-20-p1': 1,
    'sd-hd-20-p2': 1,
    'sd-hd-21-p1': 1,
    'sd-hd-21-p2': 1,
    'sd-hd-22-p1': 1,
    'sd-hd-22-p2': 1,
    'sd-hd-23-p1': 1,
    'sd-hd-23-p2': 1,
    'sd-hd-24-p1': 1,
    'sd-hd-24-p2': 1,
    'sd-hd-25-p1': 1,
    'sd-hd-25-p2': 1,
    'sd-hd-34': 1,
    'sd-hd-35': 1,
    'sd-hd-26-p1': 1,
    'sd-hd-26-p2': 1,
    'sd-hd-36': 1,
    'sd-hd-37': 1,
    'sd-hd-27-p1': 1,
    'sd-hd-27-p2': 1,
    'sd-hd-3-p1': 1,
    'sd-hd-3-p2': 1,
    'sd-hd-28-p1': 1,
    'sd-hd-28-p2': 1,
    'sd-hd-29-p1': 1,
    'sd-hd-29-p2': 1,
    'sd-hd-30-p1': 1,
    'sd-hd-30-p2': 1,
    'sd-hd-31-p1': 1,
    'sd-hd-31-p2': 1,
    'sd-hd-32-p1': 1,
    'sd-hd-32-p2': 1,
    'sd-hd-33-p1': 1,
    'sd-hd-33-p2': 1,
    'sd-hd-4-p1': 1,
    'sd-hd-4-p2': 1,
    'sd-hd-5-p1': 1,
    'sd-hd-5-p2': 1,
    'sd-hd-6-p1': 1,
    'sd-hd-6-p2': 1,
    'sd-hd-7-p1': 1,
    'sd-hd-7-p2': 1,
    'sd-hd-8-p1': 1,
    'sd-hd-8-p2': 1,
    'sd-hd-9-p1': 1,
    'sd-hd-9-p2': 1,
    'sd-sd-1': 1,
    'sd-sd-10': 1,
    'sd-sd-11': 1,
    'sd-sd-12': 1,
    'sd-sd-13': 1,
    'sd-sd-14': 1,
    'sd-sd-15': 1,
    'sd-sd-16': 1,
    'sd-sd-17': 1,
    'sd-sd-18': 1,
    'sd-sd-19': 1,
    'sd-sd-2': 1,
    'sd-sd-20': 1,
    'sd-sd-21': 1,
    'sd-sd-22': 1,
    'sd-sd-23': 1,
    'sd-sd-24': 1,
    'sd-sd-25': 1,
    'sd-sd-26': 1,
    'sd-sd-27': 1,
    'sd-sd-28': 1,
    'sd-sd-29': 1,
    'sd-sd-3': 1,
    'sd-sd-30': 1,
    'sd-sd-31': 1,
    'sd-sd-32': 1,
    'sd-sd-33': 1,
    'sd-sd-34': 1,
    'sd-sd-35': 1,
    'sd-sd-4': 1,
    'sd-sd-5': 1,
    'sd-sd-6': 1,
    'sd-sd-7': 1,
    'sd-sd-8': 1,
    'sd-sd-9': 1,
    'tn-hd-25': 1,
    'tn-sd-5': 1,
    'tn-sd-27': 1,
    'tn-sd-29': 1,
    'tn-sd-15': 1,
    'tn-sd-16': 1,
    'tn-sd-7': 1,
    'tn-sd-20': 1,
    'tn-sd-3': 1,
    'tn-sd-10': 1,
    'tn-sd-18': 1,
    'tn-sd-4': 1,
    'tn-sd-2': 1,
    'tn-sd-28': 1,
    'tn-sd-25': 1,
    'tn-sd-30': 1,
    'tn-sd-33': 1,
    'tn-sd-1': 1,
    'tn-sd-6': 1,
    'tn-sd-19': 1,
    'tn-sd-17': 1,
    'tn-sd-22': 1,
    'tn-sd-14': 1,
    'tn-sd-23': 1,
    'tn-sd-32': 1,
    'tn-sd-8': 1,
    'tn-sd-9': 1,
    'tn-sd-24': 1,
    'tn-sd-26': 1,
    'tn-sd-11': 1,
    'tn-sd-13': 1,
    'tn-sd-12': 1,
    'tn-sd-21': 1,
    'tn-hd-7': 1,
    'tn-hd-12': 1,
    'tn-hd-69': 1,
    'tn-hd-37': 1,
    'tn-hd-51': 1,
    'tn-hd-46': 1,
    'tn-hd-47': 1,
    'tn-hd-60': 1,
    'tn-hd-61': 1,
    'tn-hd-41': 1,
    'tn-hd-87': 1,
    'tn-hd-71': 1,
    'tn-hd-16': 1,
    'tn-hd-64': 1,
    'tn-hd-85': 1,
    'tn-hd-55': 1,
    'tn-hd-23': 1,
    'tn-hd-1': 1,
    'tn-hd-76': 1,
    'tn-hd-18': 1,
    'tn-hd-54': 1,
    'tn-hd-70': 1,
    'tn-hd-10': 1,
    'tn-hd-11': 1,
    'tn-hd-17': 1,
    'tn-hd-56': 1,
    'tn-hd-32': 1,
    'tn-hd-94': 1,
    'tn-hd-97': 1,
    'tn-hd-67': 1,
    'tn-hd-77': 1,
    'tn-hd-28': 1,
    'tn-hd-40': 1,
    'tn-hd-93': 1,
    'tn-hd-91': 1,
    'tn-hd-72': 1,
    'tn-hd-5': 1,
    'tn-hd-30': 1,
    'tn-hd-59': 1,
    'tn-hd-9': 1,
    'tn-hd-6': 1,
    'tn-hd-3': 1,
    'tn-hd-22': 1,
    'tn-hd-2': 1,
    'tn-hd-82': 1,
    'tn-hd-90': 1,
    'tn-hd-52': 1,
    'tn-hd-4': 1,
    'tn-hd-38': 1,
    'tn-hd-66': 1,
    'tn-hd-89': 1,
    'tn-hd-44': 1,
    'tn-hd-75': 1,
    'tn-hd-99': 1,
    'tn-hd-78': 1,
    'tn-hd-58': 1,
    'tn-hd-57': 1,
    'tn-hd-68': 1,
    'tn-hd-62': 1,
    'tn-hd-79': 1,
    'tn-hd-26': 1,
    'tn-hd-63': 1,
    'tn-hd-15': 1,
    'tn-hd-88': 1,
    'tn-hd-50': 1,
    'tn-hd-81': 1,
    'tn-hd-8': 1,
    'tn-hd-98': 1,
    'tn-hd-53': 1,
    'tn-hd-36': 1,
    'tn-hd-24': 1,
    'tn-hd-74': 1,
    'tn-hd-65': 1,
    'tn-hd-27': 1,
    'tn-hd-34': 1,
    'tn-hd-39': 1,
    'tn-hd-21': 1,
    'tn-hd-96': 1,
    'tn-hd-33': 1,
    'tn-hd-80': 1,
    'tn-hd-43': 1,
    'tn-hd-35': 1,
    'tn-hd-49': 1,
    'tn-hd-13': 1,
    'tn-hd-20': 1,
    'tn-hd-48': 1,
    'tn-hd-73': 1,
    'tn-hd-95': 1,
    'tn-hd-29': 1,
    'tn-hd-92': 1,
    'tn-hd-83': 1,
    'tn-hd-42': 1,
    'tn-hd-19': 1,
    'tn-hd-14': 1,
    'tn-hd-45': 1,
    'tn-sd-31': 1,
    'tn-hd-86': 1,
    'tx-sd-19': 1,
    'tx-hd-34': 1,
    'tx-hd-37': 1,
    'tx-hd-52': 1,
    'tx-hd-61': 1,
    'tx-hd-67': 1,
    'tx-hd-70': 1,
    'tx-hd-74': 1,
    'tx-hd-108': 1,
    'tx-hd-112': 1,
    'tx-hd-121': 1,
    'tx-hd-138': 1,
    'tx-sd-9': 1,
    'tx-sd-21': 1,
    'vt-hd-1-p1': 1,
    'vt-hd-1-p2': 1,
    'vt-hd-2': 1,
    'vt-hd-3-p1': 1,
    'vt-hd-3-p2': 1,
    'vt-hd-4-p1': 1,
    'vt-hd-4-p2': 1,
    'vt-hd-5': 1,
    'vt-hd-6': 1,
    'vt-hd-7': 1,
    'vt-hd-8-p1': 1,
    'vt-hd-8-p2': 1,
    'vt-hd-9': 1,
    'vt-hd-10-p1': 1,
    'vt-hd-10-p2': 1,
    'vt-hd-11-p1': 1,
    'vt-hd-11-p2': 1,
    'vt-hd-12': 1,
    'vt-hd-13': 1,
    'vt-hd-14-p1': 1,
    'vt-hd-14-p2': 1,
    'vt-hd-15-p1': 1,
    'vt-hd-15-p2': 1,
    'vt-hd-16': 1,
    'vt-hd-17': 1,
    'vt-hd-18': 1,
    'vt-hd-19': 1,
    'vt-hd-20': 1,
    'vt-hd-21': 1,
    'vt-hd-22-p1': 1,
    'vt-hd-22-p2': 1,
    'vt-hd-23': 1,
    'vt-hd-24': 1,
    'vt-hd-25': 1,
    'vt-hd-26-p1': 1,
    'vt-hd-26-p2': 1,
    'vt-hd-27-p1': 1,
    'vt-hd-27-p2': 1,
    'vt-hd-28-p1': 1,
    'vt-hd-28-p2': 1,
    'vt-hd-29-p1': 1,
    'vt-hd-29-p2': 1,
    'vt-hd-30': 1,
    'vt-hd-31-p1': 1,
    'vt-hd-31-p2': 1,
    'vt-hd-32-p1': 1,
    'vt-hd-32-p2': 1,
    'vt-hd-33-p1': 1,
    'vt-hd-33-p2': 1,
    'vt-hd-34-p1': 1,
    'vt-hd-34-p2': 1,
    'vt-hd-35-p1': 1,
    'vt-hd-35-p2': 1,
    'vt-hd-36-p1': 1,
    'vt-hd-36-p2': 1,
    'vt-hd-37': 1,
    'vt-hd-38': 1,
    'vt-hd-39': 1,
    'vt-hd-40': 1,
    'vt-hd-41-p1': 1,
    'vt-hd-41-p2': 1,
    'vt-hd-42-p1': 1,
    'vt-hd-42-p2': 1,
    'vt-hd-43': 1,
    'vt-hd-44': 1,
    'vt-hd-45': 1,
    'vt-hd-46-p1': 1,
    'vt-hd-46-p2': 1,
    'vt-hd-47': 1,
    'vt-hd-48': 1,
    'vt-hd-49-p1': 1,
    'vt-hd-49-p2': 1,
    'vt-hd-50-p1': 1,
    'vt-hd-50-p2': 1,
    'vt-hd-51': 1,
    'vt-hd-52': 1,
    'vt-hd-53': 1,
    'vt-hd-54-p1': 1,
    'vt-hd-54-p2': 1,
    'vt-hd-55': 1,
    'vt-hd-56-p1': 1,
    'vt-hd-56-p2': 1,
    'vt-hd-57': 1,
    'vt-hd-58-p1': 1,
    'vt-hd-58-p2': 1,
    'vt-hd-59': 1,
    'vt-hd-60': 1,
    'vt-hd-61': 1,
    'vt-hd-62': 1,
    'vt-hd-63-p1': 1,
    'vt-hd-63-p2': 1,
    'vt-hd-64': 1,
    'vt-hd-65': 1,
    'vt-hd-66': 1,
    'vt-hd-67': 1,
    'vt-hd-68-p1': 1,
    'vt-hd-68-p2': 1,
    'vt-hd-69': 1,
    'vt-hd-70-p1': 1,
    'vt-hd-70-p2': 1,
    'vt-hd-71': 1,
    'vt-hd-72': 1,
    'vt-hd-73': 1,
    'vt-hd-74': 1,
    'vt-hd-75': 1,
    'vt-hd-76': 1,
    'vt-hd-77': 1,
    'vt-hd-78': 1,
    'vt-hd-79': 1,
    'vt-hd-80': 1,
    'vt-hd-81': 1,
    'vt-hd-82': 1,
    'vt-hd-83': 1,
    'vt-hd-84-p1': 1,
    'vt-hd-84-p2': 1,
    'vt-hd-85': 1,
    'vt-hd-86': 1,
    'vt-hd-87': 1,
    'vt-hd-88': 1,
    'vt-hd-89': 1,
    'vt-hd-90': 1,
    'vt-hd-91-p1': 1,
    'vt-hd-91-p2': 1,
    'vt-hd-92-p1': 1,
    'vt-hd-92-p2': 1,
    'vt-hd-93-p1': 1,
    'vt-hd-93-p2': 1,
    'vt-hd-94-p1': 1,
    'vt-hd-94-p2': 1,
    'vt-hd-95': 1,
    'vt-hd-96': 1,
    'vt-hd-97-p1': 1,
    'vt-hd-97-p2': 1,
    'vt-hd-98-p1': 1,
    'vt-hd-98-p2': 1,
    'vt-hd-99': 1,
    'vt-hd-100-p1': 1,
    'vt-hd-100-p2': 1,
    'vt-hd-101': 1,
    'vt-hd-102-p1': 1,
    'vt-hd-102-p2': 1,
    'vt-hd-103': 1,
    'vt-hd-104': 1,
    'vt-hd-105-p1': 1,
    'vt-hd-105-p2': 1,
    'vt-hd-106': 1,
    'vt-hd-107': 1,
    'vt-hd-108': 1,
    'vt-hd-109-p1': 1,
    'vt-hd-109-p2': 1,
    'vt-sd-1-p1': 1,
    'vt-sd-1-p2': 1,
    'vt-sd-2-p1': 1,
    'vt-sd-2-p2': 1,
    'vt-sd-3': 1,
    'vt-sd-4-p1': 1,
    'vt-sd-4-p2': 1,
    'vt-sd-4-p3': 1,
    'vt-sd-5': 1,
    'vt-sd-6-p1': 1,
    'vt-sd-6-p2': 1,
    'vt-sd-6-p3': 1,
    'vt-sd-7': 1,
    'vt-sd-8-p1': 1,
    'vt-sd-8-p2': 1,
    'vt-sd-9': 1,
    'vt-sd-10': 1,
    'vt-sd-11': 1,
    'vt-sd-12': 1,
    'vt-sd-13-p1': 1,
    'vt-sd-13-p2': 1,
    'vt-sd-13-p3': 1,
    'vt-sd-14-p1': 1,
    'vt-sd-14-p2': 1,
    'vt-sd-14-p3': 1,
    'vt-sd-15-p1': 1,
    'vt-sd-15-p2': 1,
    'vt-sd-16-p1': 1,
    'vt-sd-16-p2': 1,
    'vt-sd-16-p3': 1,
    'wa-sd-26': 1,
    'wa-sd-35': 1,
    'wa-hd-10-p1': 1,
    'wa-hd-10-p2': 1,
    'wa-hd-17-p1': 1,
    'wa-hd-17-p2': 1,
    'wa-hd-18-p1': 1,
    'wa-hd-18-p2': 1,
    'wa-hd-26-p1': 1,
    'wi-sd-17': 1,
    'wi-sd-31': 1,
    'wi-hd-26': 1,
    'wi-hd-30': 1,
    'wi-hd-51': 1,
    'wi-hd-61': 1,
    'wi-hd-85': 1,
    'wi-hd-88': 1,
    'wi-hd-89': 1,
    'wi-hd-91': 1,
    'wi-hd-92': 1,
    'wi-hd-94': 1,
    // @generated district-boards end
  };
  var POST_MAX = 280;
  var LOCKED_LINE = 'Only verified residents of this seat get a voice that counts.';
  // THE VERIFIED LINE. Printed in the locked line's place, and only when the
  // SERVER answers canPost: true for this seat — a vendor-verified residency
  // row for exactly this seat. Nothing on the device can print it.
  var VERIFIED_LINE = 'You\u2019re verified for this seat. You can post and vote here.';
  var COPY = {
    label: 'Say something to this district',
    issue: 'Issue',
    issuePick: 'Choose an issue',
    placeholder: 'Only verified residents of this seat can post here.',
    send: 'Post',
    sending: 'Posting…',
    sent: 'Posted.',
    feedHd: 'What residents have said',
    feedWait: 'Reading posts…',
    feedEmpty: 'No posts on hand for this seat.',
    feedUnread: 'We could not read this board’s posts just now. This is not an empty board — it is a read that failed.',
    unreadNote: 'Posting stays off until this board can confirm who you are.',
    failed: 'That post did not go through.',
    // A daily-cap refusal (429 daily_cap), said without the server's
    // membership wording.
    notTaken: 'That post did not go through. This seat is not taking another post from this account right now.',
    mine: 'You',
    prove: 'Prove you live here',
    proveSignin: 'Sign in to prove you live here',
    proving: 'Opening the ID check…',
    proveTop: 'You can read this board now. To post here, ',
    proveTopLink: 'prove you live here',
    proveNote: 'One ID and proof-of-address check covers this seat and the other boards your saved location names. ' +
      'PolitiDex keeps that you passed, not your ID or your address.',
    proveFailed: 'Residency check is not available right now',
    returned: 'Your check is with the vendor. This board opens once it confirms; that can take a few minutes.',
    // The one-time check. The price and the tries come from the server.
    payA: 'Pay ',
    payB: ' once for the ID and address check, includes ',
    payC: ' tries',
    paying: 'Opening checkout…',
    paid: 'Thanks for paying. Your tries turn on as soon as Stripe confirms, which can take a minute. Then press Prove you live here.',
    payCancelled: 'Checkout was cancelled. Nothing was charged.',
    payFailed: 'Checkout is not available right now. Please try again later.',
    // The topic jump (?topic=<issueKey>), from an issue file's poll.
    topicHd: 'What residents have said on ',
    topicEmpty: 'No comments on this issue on hand for this seat.',
    topicAll: 'Show every comment',
    // The general room.
    generalHd: 'General',
    generalLabel: 'Say something to this district',
    generalWait: 'Reading the general room…',
    generalUnread: 'We could not read the general room just now. This is not an empty room — it is a read that failed.',
    generalEmpty: 'No general comments for this officeholder on this seat yet.',
    generalNote: 'The general thread for this seat while this officeholder holds it. Comments carry no name.',
    generalPast: 'A previous holder’s general thread for this seat. It is read-only; new comments go to whoever holds the seat now.',
    generalBack: 'Back to the current thread',
    previous: 'Previous: ',
    previousThread: 'their thread here',
    like: 'Like',
    liked: 'Liked',
    likeOne: '1 like',
    likeMany: ' likes',
    likeFailed: 'That like did not go through.'
  };
  var VERIFY_API = '/api/residency-verify';
  // The caller's own membership flag, read ONLY to decide the one link below.
  var MEMBER_API = '/api/membership';
  var MEMBER_HREF = '/me#membership';
  var MEMBER_LINK = 'Become a member';
  // The one-time check's checkout, asked only after the server said to pay.
  var VERIFY_PAY_API = '/api/membership';

  function fn(v) { return typeof v === 'function'; }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  // ── THE CALLER ────────────────────────────────────────────────────────────
  // Firebase's own handle, never an anonymous one.
  function tokenUser() {
    try {
      var cu = window.auth && window.auth.currentUser;
      if (!cu || cu.isAnonymous === true || !fn(cu.getIdToken)) return null;
      return cu;
    } catch (e) { return null; }
  }
  function bearer() {
    var u = tokenUser();
    if (!u) return Promise.resolve(null);
    try {
      return Promise.resolve(u.getIdToken()).then(function (t) { return t || null; }, function () { return null; });
    } catch (e) { return Promise.resolve(null); }
  }
  function call(method, query, body) {
    return bearer().then(function (t) {
      var headers = { 'Accept': 'application/json' };
      if (body) headers['Content-Type'] = 'application/json';
      if (t) headers['Authorization'] = 'Bearer ' + t;
      return fetch(API + (query || ''), {
        method: method,
        headers: headers,
        cache: 'no-store',
        body: body ? JSON.stringify(body) : undefined
      }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (data) {
          return { ok: res.ok, status: res.status, data: data || {} };
        });
      });
    }).catch(function () { return { ok: false, status: 0, data: {} }; });
  }

  // ── THE ISSUES A POST CAN BE FILED UNDER ─────────────────────────────────
  // This seat's own table first — what band 3 printed — and the whole shipped
  // vocabulary only when the table has nothing. The server checks the key
  // against dd_issue_keys either way.
  function issueLabel(key) {
    try {
      var B = window.PDXDistrictBoard;
      if (B && fn(B.issueLabel)) return B.issueLabel(key) || '';
    } catch (e) {}
    return '';
  }
  function issueKeys() {
    var out = [];
    try {
      var B = window.PDXDistrictBoard;
      if (B && fn(B.issues)) out = B.issues() || [];
    } catch (e) {}
    if (!out.length) {
      try {
        var M = window.ISSUE_MAP;
        if (M && typeof M === 'object') out = Object.keys(M);
      } catch (e) {}
    }
    var keep = [];
    for (var i = 0; i < out.length; i++) {
      if (out[i] && issueLabel(out[i])) keep.push(out[i]);
    }
    return keep;
  }

  // ── STATE ─────────────────────────────────────────────────────────────────
  var _host = null;
  var _seat = '';
  var _read = null;      // null = in flight, false = failed, else the payload
  var _posts = [];
  var _status = '';
  var _capHit = false;   // daily cap hit: the status line also offers "See Membership"
  var _draft = '';
  var _bmSeed = '';   // the bill-page line this box started with, if any

  // ── BILL PAGE MANDATES, ATTACHED TO A POST ────────────────────────────────
  // A bill page's "What's next" strip (pdx-loop.js) lets the reader toggle the
  // People's Mandate reforms tied to that bill, on by default, and saves the
  // ones left on to sessionStorage under pdx_bill_mandates. When this post box
  // is drawn empty in the same tab, within 6 hours, it starts with a short
  // line naming the bill and those reforms (kept under the post limit), and
  // the matching topic is picked when this box offers it, so no manual topic
  // click is needed. A reform turned off is left out. With none on, nothing
  // saved, or something already written, the box is exactly as before. The
  // reader can edit or clear the line.
  var BILL_MANDATES_KEY = 'pdx_bill_mandates';
  var BILL_MANDATES_MAX_AGE = 6 * 60 * 60 * 1000;
  function billMandates() {
    var d = null;
    try { d = JSON.parse(window.sessionStorage.getItem(BILL_MANDATES_KEY) || 'null'); } catch (e) { d = null; }
    if (!d || typeof d !== 'object' || !d.number || !Array.isArray(d.mandates)) return null;
    if (d.at && Date.now() - d.at > BILL_MANDATES_MAX_AGE) return null;
    var list = [];
    d.mandates.forEach(function (m) {
      if (m && m.name && !list.some(function (x) { return x.id === m.id; })) {
        list.push({ id: String(m.id || ''), name: String(m.name), issueKey: String(m.issueKey || '') });
      }
    });
    return list.length ? { number: String(d.number), mandates: list } : null;
  }
  function bmNameList(names) {
    if (names.length <= 1) return names[0] || '';
    if (names.length === 2) return names[0] + ' and ' + names[1];
    return names.slice(0, -1).join(', ') + ', and ' + names[names.length - 1];
  }
  // "About H.J.Res. 12: Term Limits for Congress and Balanced Budget Amendment."
  // Drops trailing reforms until it fits the post limit.
  function billMandatePost(bm, max) {
    if (!bm) return '';
    var names = bm.mandates.map(function (m) { return m.name; });
    var text = function (ns, more) {
      return 'About ' + bm.number + ': ' + bmNameList(ns) + (more ? ', and ' + more + ' more' : '') + '.';
    };
    var s = text(names, 0);
    while ([...s].length > max && names.length > 1) { names = names.slice(0, -1); s = text(names, bm.mandates.length - names.length); }
    return [...s].length > max ? '' : s;
  }
  function billMandateIssue(bm, keys) {
    if (!bm) return '';
    for (var i = 0; i < bm.mandates.length; i++) {
      var k = String(bm.mandates[i].issueKey || '').toLowerCase();
      if (k && keys.indexOf(k) >= 0) return k;
    }
    return '';
  }
  function applyBillMandates() {
    var bm = billMandates();
    if (!bm) return;
    if (!_draft) {
      var t = billMandatePost(bm, POST_MAX);
      if (t) { _draft = t; _bmSeed = t; }
    }
    if (!_issue && !_topic) {
      var keys = [];
      try { keys = issueKeys().map(function (k) { return String(k).toLowerCase(); }); } catch (e) { keys = []; }
      var pick = billMandateIssue(bm, keys);
      if (pick) {
        var orig = issueKeys();
        for (var i = 0; i < orig.length; i++) if (String(orig[i]).toLowerCase() === pick) _issue = orig[i];
      }
    }
  }
  var _issue = '';
  var _busy = false;
  var _proving = false;
  var _proveStatus = '';
  // #prove in the address (the link /me and /voice send a signed-in, unverified
  // reader to): scroll to the Prove button once and keep it highlighted.
  var _wantProve = false;
  var _proveHit = false;
  var _proveJumped = false;
  var _returned = false;
  // { price, tries } once the server answers verify_payment_required.
  var _pay = null;
  var _paying = false;
  var _payBack = '';   // 'paid' | 'cancelled' — Stripe's return, copy only
  // ── THE TOPIC JUMP ────────────────────────────────────────────────────────
  // /district/<seat>?topic=<issueKey> opens this board on ONE issue's comments:
  // the feed is read for that issue only (GET ?issue=), titled with its label,
  // the composer's issue is preselected, and the feed is scrolled into view
  // once. "Show every comment" drops the topic and reads the whole feed again.
  // The key is shape-checked and opens nothing else — no gate, no flag.
  var TOPIC_ID = 'pdx-topic-comments';
  var _topic = '';
  var _jumped = false;
  function topicFrom(search) {
    var m = /[?&]topic=([^&#?]*)/.exec(String(search || ''));
    var k = '';
    try { k = m ? decodeURIComponent(m[1]).trim().toLowerCase() : ''; } catch (e) { k = ''; }
    return /^[a-z0-9_]+$/.test(k) ? k : '';
  }

  function canPost() {
    return !!(_read && _read.voice && _read.voice.canPost === true);
  }

  // ── THE GENERAL ROOM'S STATE ──────────────────────────────────────────────
  var GENERAL_ID = 'pdx-general-room';
  var _g = { read: null, posts: [], holder: '', draft: '', busy: false, status: '', capHit: false };
  function generalFrom(search) {
    var m = /[?&]general=([^&#?]*)/.exec(String(search || ''));
    var k = '';
    try { k = m ? decodeURIComponent(m[1]).trim().toLowerCase() : ''; } catch (e) { k = ''; }
    return /^[a-z][a-z0-9_]*$/.test(k) ? k : '';
  }
  function gCanPost() {
    return !!(_g.read && _g.read.voice && _g.read.voice.canPost === true);
  }
  // May this reader like? The server says so on either read; it re-checks.
  function canLike() { return canPost() || gCanPost(); }

  function optionsHtml() {
    var keys = issueKeys();
    var h = '<option value="">' + esc(COPY.issuePick) + '</option>';
    for (var i = 0; i < keys.length; i++) {
      h += '<option value="' + esc(keys[i]) + '"' + (keys[i] === _issue ? ' selected' : '') + '>' +
        esc(issueLabel(keys[i])) + '</option>';
    }
    return h;
  }

  function when(v) {
    try {
      var d = new Date(v);
      if (isNaN(d.getTime())) return '';
      return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
    } catch (e) { return ''; }
  }

  function shownPosts() {
    if (!_topic) return _posts;
    var out = [];
    for (var i = 0; i < _posts.length; i++) {
      if (_posts[i] && _posts[i].issueKey === _topic) out.push(_posts[i]);
    }
    return out;
  }

  function likesWord(n) { return n === 1 ? COPY.likeOne : (n + COPY.likeMany); }
  function likeHtml(p) {
    var n = Math.max(0, Math.floor(Number(p && p.likes) || 0));
    if (!canLike() || typeof p.id !== 'number') {
      return '<span class="pdxdc-like-n" data-pdxdc-like-n="' + n + '">' + esc(likesWord(n)) + '</span>';
    }
    var on = p.liked === true;
    return '<button type="button" class="pdxdc-like" data-pdxdc-like="' + esc(String(p.id)) + '"' +
        ' aria-pressed="' + (on ? 'true' : 'false') + '"' + (on ? ' disabled aria-disabled="true"' : '') + '>' +
        esc(on ? COPY.liked : COPY.like) + '</button>' +
      '<span class="pdxdc-like-n" data-pdxdc-like-n="' + n + '">' + esc(likesWord(n)) + '</span>';
  }

  function postHtml(p) {
    var lb = issueLabel(p.issueKey);
    return '<li class="pdxdc-post">' +
      '<p class="pdxdc-post-meta">' +
        (lb ? '<span class="pdxdc-post-issue">' + esc(lb) + '</span>' : '') +
        (when(p.createdAt) ? '<span>' + esc(when(p.createdAt)) + '</span>' : '') +
        (p.mine === true ? '<span class="pdxdc-post-mine">' + esc(COPY.mine) + '</span>' : '') +
      '</p>' +

      '<p class="pdxdc-post-body">' + esc(p.body) + '</p>' +
      '<p class="pdxdc-post-likes">' + likeHtml(p) +
        (p.mine === true ? ' <button type="button" class="pdxdc-delete" data-pdxdc-delete="' + esc(String(p.id)) + '">' + esc(COPY.deletePost || 'Delete') + '</button>' : '') +
      '</p>' +
    '</li>';
  }

  function feedHtml() {
    if (_read === null) return '<p class="pdxdb-wait" role="status">' + esc(COPY.feedWait) + '</p>';
    if (_read === false) return '<p class="pdxdb-unread">' + esc(COPY.feedUnread) + '</p>';
    var list = shownPosts();
    if (!list.length) {
      return '<p class="pdxdb-none">' + esc(_topic ? COPY.topicEmpty : (_read.postsEmpty || COPY.feedEmpty)) + '</p>';
    }
    var h = '<ol class="pdxdc-feed">';
    for (var i = 0; i < list.length; i++) h += postHtml(list[i] || {});
    return h + '</ol>';
  }

  // ── THE GENERAL ROOM, PAINTED INTO district-board.js's FRAME ──────────────
  function generalSlot() {
    try { return document.querySelector('[data-pdxdb-general]'); } catch (e) { return null; }
  }
  function generalHtml() {
    var r = _g.read;
    if (r === null) {
      return '<h2 class="pdxdb-h2">' + esc(COPY.generalHd) + '</h2>' +
        '<p class="pdxdb-wait" role="status">' + esc(COPY.generalWait) + '</p>';
    }
    if (r === false || !r.general || !r.general.holder) {
      return '<h2 class="pdxdb-h2">' + esc(COPY.generalHd) + '</h2>' +
        '<p class="pdxdb-unread">' + esc(COPY.generalUnread) + '</p>';
    }
    var G = r.general;
    var current = G.current === true;
    var open = current && gCanPost() && !_g.busy;
    var dis = open ? '' : ' disabled aria-disabled="true"';
    var len = [...String(_g.draft)].length;
    var h = '<h2 class="pdxdb-h2" data-pdxdc-g-holder-pid="' + esc(G.holder.pid) + '">' +
        esc(COPY.generalHd + ' · ' + (G.holder.name || G.holder.pid)) + '</h2>' +
      '<p class="pdxdb-note">' + esc(current ? COPY.generalNote : COPY.generalPast) + '</p>';
    if (!current) {
      h += '<p class="pdxdb-note"><a class="pdxdc-g-back" data-pdxdc-g-current="1" href="?#' + GENERAL_ID + '">' +
        esc(COPY.generalBack) + '</a></p>';
    } else {
      h += '<form class="pdxdc-form" data-pdxdc-g-form="1" novalidate>' +
          (gCanPost() ? '' : '<p class="pdxdc-locked">' + esc((r.voice && r.voice.line) || LOCKED_LINE) + '</p>') +
          '<label class="pdxdc-l" for="pdxdc-g-body">' + esc(COPY.generalLabel) + '</label>' +
          '<textarea class="pdxdc-ta" id="pdxdc-g-body" data-pdxdc-g-body="1" rows="2" maxlength="' + POST_MAX + '"' +
            ' placeholder="' + esc(COPY.placeholder) + '"' + dis + '>' + esc(_g.draft) + '</textarea>' +
          '<div class="pdxdc-row">' +
            '<span class="pdxdc-len" data-pdxdc-g-len="1" aria-live="polite">' + len + ' / ' + POST_MAX + '</span>' +
            '<button class="pdxdc-btn" type="submit"' + dis + '>' + esc(_g.busy ? COPY.sending : COPY.send) + '</button>' +
          '</div>' +
          (_g.status ? '<p class="pdxdc-status" role="status">' + esc(_g.status) + (_g.capHit ? ' <a class="pdxmm-caplink" data-pdx-see-membership="1" href="/me#membership">See Membership</a>' : '') + '</p>' : '') +
        '</form>';
    }
    var list = _g.posts || [];
    if (!list.length) h += '<p class="pdxdb-none">' + esc(r.postsEmpty || COPY.generalEmpty) + '</p>';
    else {
      h += '<ol class="pdxdc-feed" data-pdxdc-g-feed="1">';
      for (var i = 0; i < list.length; i++) h += postHtml(list[i] || {});
      h += '</ol>';
    }
    var prev = Array.isArray(G.previous) ? G.previous : [];
    var links = [];
    for (var j = 0; j < prev.length; j++) {
      var pp = prev[j];
      if (!pp || !pp.pid || pp.pid === G.holder.pid) continue;
      var threadHref = '?general=' + encodeURIComponent(pp.pid) + '#' + GENERAL_ID;
      var ppName = String(pp.name || '').trim();
      if (!ppName || ppName === pp.pid) {
        // No name to print: the thread door alone, as it shipped.
        links.push('<a class="pdxdc-g-prev-a" data-pdxdc-g-holder="' + esc(pp.pid) + '"' +
          ' href="' + threadHref + '">' + esc(COPY.previous + (pp.name || pp.pid)) + '</a>');
        continue;
      }
      // A NAMED PRIOR HOLDER IS REACHABLE BOTH WAYS. The name opens their person
      // file, as the current holder's name does in the heading; the second link
      // opens their old general thread for this seat. The person link sits
      // OUTSIDE the data-pdxdc-g-holder element, so the click handler that
      // swaps threads in place never swallows it.
      links.push('<span class="pdxdc-g-prev-i">' + esc(COPY.previous) +
        '<a class="pdxdc-g-prev-p" href="/p/' + encodeURIComponent(pp.pid) + '">' + esc(ppName) + '</a>' +
        ' \u00b7 <a class="pdxdc-g-prev-a" data-pdxdc-g-holder="' + esc(pp.pid) + '"' +
        ' href="' + threadHref + '">' + esc(COPY.previousThread) + '</a></span>');
    }
    if (!current && G.currentHolder && G.currentHolder.pid) {
      links.unshift('<a class="pdxdc-g-prev-a" data-pdxdc-g-current="1" href="?#' + GENERAL_ID + '">' +
        esc(COPY.generalHd + ' · ' + (G.currentHolder.name || G.currentHolder.pid)) + '</a>');
    }
    if (links.length) h += '<p class="pdxdc-g-prev" data-pdxdc-g-prev="1">' + links.join(' ') + '</p>';
    return h;
  }
  function renderGeneral() {
    var slot = generalSlot();
    if (!slot) return;
    slot.innerHTML = generalHtml();
  }

  function loadGeneral() {
    var q = '?seat=' + encodeURIComponent(_seat) + '&room=general' +
      (_g.holder ? '&holder=' + encodeURIComponent(_g.holder) : '');
    return call('GET', q).then(function (res) {
      if (!res.ok || !res.data || !Array.isArray(res.data.posts) || !res.data.general) {
        _g.read = false;
        _g.posts = [];
      } else {
        _g.read = res.data;
        _g.posts = res.data.posts;
      }
      renderGeneral();
      render();
    });
  }

  function openHolder(pid) {
    _g.holder = pid || '';
    _g.read = null;
    _g.status = '';
    try {
      if (window.history && fn(window.history.replaceState)) {
        var path = String(window.location.pathname || '');
        window.history.replaceState(null, '', path + (pid ? '?general=' + encodeURIComponent(pid) : '') + '#' + GENERAL_ID);
      }
    } catch (e) {}
    renderGeneral();
    loadGeneral();
  }

  function submitGeneral() {
    if (_g.busy || !gCanPost() || !(_g.read && _g.read.general && _g.read.general.current)) return;
    _g.busy = true;
    _g.status = '';
    _g.capHit = false;
    renderGeneral();
    // No pid is sent: the server files the comment under the sitting member.
    call('POST', '', { seat: _seat, room: 'general', body: _g.draft }).then(function (res) {
      _g.busy = false;
      if (res.status === 201 && res.data && res.data.post) {
        _g.posts = [res.data.post].concat(_g.posts);
        _g.draft = '';
        _g.status = COPY.sent;
        renderGeneral();
        try {
          var B = window.PDXDistrictBoard;
          if (B && fn(B.refresh)) B.refresh();
        } catch (e) {}
        return;
      }
      if (res.status === 403) {
        _g.read.voice = { canPost: false, reason: res.data.code || '', line: res.data.error || LOCKED_LINE, note: res.data.note || '' };
      } else if (res.status === 429 || (res.data && res.data.code === 'daily_cap')) {
        _g.status = COPY.notTaken;
        _g.capHit = true;
      } else {
        _g.status = (res.data && res.data.error) || COPY.failed;
      }
      renderGeneral();
    });
  }

  // Delete your own post, after a confirm. The server deletes it only if it is yours.
  function deletePost(id) {
    if (!(id > 0)) return;
    if (typeof window !== 'undefined' && typeof window.confirm === 'function' &&
        !window.confirm('Delete this post? This cannot be undone.')) return;
    call('POST', '', { seat: _seat, action: 'delete', postId: id }).then(function (res) {
      if (res.ok && res.data && res.data.deleted === true) {
        _posts = (_posts || []).filter(function (p) { return !p || p.id !== id; });
        if (_g && _g.posts) _g.posts = _g.posts.filter(function (p) { return !p || p.id !== id; });
        render();
        if (typeof renderGeneral === 'function') renderGeneral();
      } else {
        _status = 'That post could not be deleted. Please try again.';
        render();
      }
    });
  }

  // One like. The count comes back from the server; nothing here adds one.
  function likePost(id) {
    if (!canLike() || !(id > 0)) return;
    call('POST', '', { seat: _seat, action: 'like', postId: id }).then(function (res) {
      var lists = [_posts, _g.posts];
      if (res.ok && res.data && res.data.postId === id) {
        for (var l = 0; l < lists.length; l++) {
          for (var i = 0; i < lists[l].length; i++) {
            if (lists[l][i] && lists[l][i].id === id) {
              lists[l][i].likes = Math.max(0, Math.floor(Number(res.data.likes) || 0));
              lists[l][i].liked = true;
            }
          }
        }
      } else if (res.status === 403) {
        if (_read && _read.voice) _read.voice.canPost = false;
        if (_g.read && _g.read.voice) _g.read.voice.canPost = false;
      } else {
        _status = COPY.likeFailed;
      }
      render();
      renderGeneral();
    });
  }

  // ONE SET OF LISTENERS for everything this file paints outside its own host:
  // the general room's frame is rebuilt on every board repaint, so its
  // controls are read by delegation rather than wired per render.
  var _delegated = false;
  function delegate() {
    if (_delegated) return;
    _delegated = true;
    try {
      document.addEventListener('click', function (ev) {
        var t = ev && ev.target;
        if (!t || !fn(t.closest)) return;
        var dl = t.closest('[data-pdxdc-delete]');
        if (dl) { ev.preventDefault(); deletePost(Number(dl.getAttribute('data-pdxdc-delete'))); return; }
        var lk = t.closest('[data-pdxdc-like]');
        if (lk) { ev.preventDefault(); likePost(Number(lk.getAttribute('data-pdxdc-like'))); return; }
        var hp = t.closest('[data-pdxdc-g-holder]');
        if (hp) { ev.preventDefault(); openHolder(hp.getAttribute('data-pdxdc-g-holder') || ''); return; }
        var back = t.closest('[data-pdxdc-g-current]');
        if (back) { ev.preventDefault(); openHolder(''); }
      });
      document.addEventListener('input', function (ev) {
        var t = ev && ev.target;
        if (!t || !t.hasAttribute || !t.hasAttribute('data-pdxdc-g-body')) return;
        _g.draft = t.value;
        var slot = generalSlot();
        var len = slot && slot.querySelector('[data-pdxdc-g-len]');
        if (len) len.textContent = [...String(_g.draft)].length + ' / ' + POST_MAX;
      });
      document.addEventListener('submit', function (ev) {
        var f = ev && ev.target;
        if (!f || !f.hasAttribute || !f.hasAttribute('data-pdxdc-g-form')) return;
        ev.preventDefault();
        submitGeneral();
      });
    } catch (e) {}
  }

  // ── THE SIGN-IN LINE, AND WHERE IT RETURNS TO ────────────────────────────
  // A signed-out reader is told "Sign in to start." — and this board has no
  // sign-in of its own: the front page owns the account sheet. So the line is a
  // real link there, carrying this board as the return intent through
  // PDXReturn (the same owner /find uses; nothing here spells `next`). Without
  // PDXReturn on the document it is today's plain trip to '/'.
  function signInHref() {
    try {
      var R = window.PDXReturn;
      if (R && fn(R.joinHref)) return R.joinHref() || '/';
    } catch (e) {}
    return '/';
  }

  function noteHtml(note, reason) {
    if (!note) return '';
    if (reason !== 'signed_out') return '<p class="pdxdb-foot">' + esc(note) + '</p>';
    return '<p class="pdxdb-foot"><a class="pdxdc-signin" data-pdxdc-signin="1" href="' +
      esc(signInHref()) + '">' + esc(note) + '</a></p>';
  }

  // The vendor's page, and only the vendor's page. Anything else is refused.
  function vendorUrl(u) {
    try {
      var p = new URL(String(u || ''));
      if (p.protocol !== 'https:') return '';
      var h = p.hostname.toLowerCase();
      return (/(^|\.)didit\.me$/.test(h)) ? p.href : '';
    } catch (e) { return ''; }
  }

  // Signed in, read OK, and not verified for THIS seat. The server's
  // `unverified` already means signed in with no vendor-verified row here.
  function canProve() {
    return !!(_read && _read.voice && _read.voice.reason === 'unverified' && !canPost() && tokenUser());
  }

  // THE ONE NEXT STEP, DIRECTLY UNDER THE LOCKED LINE. A signed-out reader is
  // handed the sign-in door (PDXReturn's join intent, so they come back to this
  // board); a signed-in reader the server calls unverified for THIS seat gets
  // the button that starts the existing check for this seat. A verified reader,
  // or a failed read, gets neither.
  function proveSigninHtml(reason) {
    if (reason !== 'signed_out' || tokenUser() || canPost()) return '';
    return '<p class="pdxdc-prove" data-pdxdc-prove-signin="1"><a class="pdxdc-btn pdxdc-prove-signin" href="' +
      esc(signInHref()) + '">' + esc(COPY.proveSignin) + '</a></p>';
  }

  function proveHtml(reason) {
    if (reason === 'signed_out') return proveSigninHtml(reason);
    if (reason !== 'unverified' || !canProve()) return '';
    var dis = _proving ? ' disabled aria-disabled="true"' : '';
    var back = _payBack === 'paid' ? COPY.paid : (_payBack === 'cancelled' ? COPY.payCancelled : '');
    return '<div class="pdxdc-prove" data-pdxdc-prove="1"' + (_proveHit ? ' data-pdxdc-hit="1"' : '') + '>' +
      '<button class="pdxdc-btn" type="button" data-pdxdc-prove-btn="1"' + dis + '>' +
        esc(_proving ? COPY.proving : COPY.prove) + '</button>' +
      '<p class="pdxdb-foot">' + esc(_returned ? COPY.returned : COPY.proveNote) + '</p>' +
      (back ? '<p class="pdxdc-status" role="status" data-pdxdc-pay-back="1">' + esc(back) + '</p>' : '') +
      (_proveStatus ? '<p class="pdxdc-status" role="status">' + esc(_proveStatus) + '</p>' : '') +
      payHtml() +
    '</div>';
  }

  // THE SEATS ONE CHECK COVERS, FROM THE HALLWAY'S OWN RESOLVER. district-
  // voice.js seatsForMe() over pdxRepsForMe() — the same list /voice paints —
  // reduced to its seat keys, the statewide rows' board keys included.
  // Nothing is composed here; a missing module or a reader with no saved
  // location sends []. The server keeps only composer seats, and binds the
  // board's own state's statewide seats whatever is sent.
  function resolvedSeats() {
    var out = [];
    try {
      var V = window.PDXVoice;
      var seats = (V && fn(V.seatsForMe)) ? (V.seatsForMe() || []) : [];
      for (var i = 0; i < seats.length; i++) {
        // A district row's seat key, or a statewide row's board key.
        var k = seats[i] && (seats[i].seatKey || seats[i].boardKey);
        if (typeof k === 'string' && k && out.indexOf(k) < 0) out.push(k);
      }
    } catch (e) { out = []; }
    return out;
  }

  function prove() {
    if (_proving || !canProve()) return;
    _proving = true;
    _proveHit = false;
    _proveStatus = '';
    render();
    bearer().then(function (t) {
      if (!t) return { ok: false, status: 403, data: {} };
      return fetch(VERIFY_API, {
        method: 'POST',
        headers: { 'Accept': 'application/json', 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + t },
        cache: 'no-store',
        body: JSON.stringify({ seat: _seat, seats: resolvedSeats() })
      }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (d) { return { ok: res.ok, status: res.status, data: d || {} }; });
      });
    }).catch(function () { return { ok: false, status: 0, data: {} }; }).then(function (res) {
      _proving = false;
      var go = res.ok && res.data ? vendorUrl(res.data.url) : '';
      if (go) { window.location.assign(go); return; }
      if (res.ok && res.data && res.data.verified === true) { load(); return; }
      // No start left: the server says to pay once, with its own price and tries.
      _pay = (res.data && res.data.code === 'verify_payment_required' &&
        typeof res.data.price === 'string' && /^\$\d{1,3}(?:\.\d{2})?$/.test(res.data.price) &&
        Number(res.data.tries) > 0) ? { price: res.data.price, tries: Math.floor(Number(res.data.tries)) } : null;
      var said = (res.data && (res.data.error || res.data.message)) || '';
      // A members-only line is never shown; the pay line names no membership.
      if (res.data && res.data.code === 'not_member') said = '';
      if (/\bmembers?\b|membership/i.test(said)) said = '';
      _proveStatus = said || COPY.proveFailed;
      render();
    });
  }

  // ── PAY ONCE FOR THE CHECK ────────────────────────────────────────────────
  // Painted only after the server answered verify_payment_required.
  function payHtml() {
    if (!_pay) return '';
    var dis = _paying ? ' disabled aria-disabled="true"' : '';
    return '<p class="pdxdc-pay" data-pdxdc-pay="1"><button class="pdxdc-btn" type="button" data-pdxdc-pay-btn="1"' + dis + '>' +
      esc(_paying ? COPY.paying : (COPY.payA + _pay.price + COPY.payB + _pay.tries + COPY.payC)) + '</button></p>';
  }

  function payForCheck() {
    if (_paying || !_pay) return;
    _paying = true;
    _proveStatus = '';
    render();
    var back = '';
    try { back = String(window.location.pathname || '').replace(/\/+$/, ''); } catch (e) { back = ''; }
    bearer().then(function (t) {
      if (!t) return { ok: false, status: 403, data: {} };
      return fetch(VERIFY_PAY_API, {
        method: 'POST',
        headers: { 'Accept': 'application/json', 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + t },
        cache: 'no-store',
        body: JSON.stringify({ kind: 'verify', return: back })
      }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (d) { return { ok: res.ok, status: res.status, data: d || {} }; });
      });
    }).catch(function () { return { ok: false, status: 0, data: {} }; }).then(function (res) {
      _paying = false;
      var url = res.ok && res.data && typeof res.data.url === 'string' ? res.data.url : '';
      if (/^https:\/\/checkout\.stripe\.com\//.test(url)) { window.location.assign(url); return; }
      // Already covered (the yearly plan, starts left, or done): no pay button.
      if (res.ok && res.data && (res.data.included || res.data.verified || Number(res.data.tries) > 0)) _pay = null;
      var said = (res.data && (res.data.message || res.data.error)) || '';
      if (/\bmembers?\b|membership/i.test(said)) said = '';
      _proveStatus = said || COPY.payFailed;
      render();
    });
  }

  // ── THE MEMBERSHIP LINK ───────────────────────────────────────────────────
  // null until the server answers for a signed-in caller; false only when it
  // says signed in and not a member. Anything else — signed out, a member, a
  // failed read — shows no link.
  var _member = null;
  var _memberAsked = false;
  function loadMember() {
    if (_memberAsked || !tokenUser()) return Promise.resolve(_member);
    _memberAsked = true;
    return bearer().then(function (t) {
      if (!t) return null;
      return fetch(MEMBER_API, { method: 'GET', headers: { 'Accept': 'application/json', 'Authorization': 'Bearer ' + t }, cache: 'no-store' })
        .then(function (res) { return res.ok ? res.json() : null; });
    }).catch(function () { return null; }).then(function (d) {
      _member = (d && d.signedIn === true) ? (d.member === true) : null;
      if (_member === null) _memberAsked = false;   // a failed read may be asked again
      render();
      return _member;
    });
  }
  function memberHtml() {
    if (_member !== false || !tokenUser()) return '';
    return '<p class="pdxdc-member" data-pdxdc-member="1"><a class="pdxdc-member-a" href="' + esc(MEMBER_HREF) + '">' +
      esc(MEMBER_LINK) + '</a></p>';
  }

  function render() {
    if (!_host) return;
    var open = canPost() && !_busy;
    var dis = open ? '' : ' disabled aria-disabled="true"';
    var v = (_read && _read.voice) || {};
    var line = canPost() ? '' : (v.line || LOCKED_LINE);
    // An open box carries ONE line, VERIFIED_LINE; the server's open note would
    // be a second sentence saying the same thing, so it is not printed.
    var note = _read === false ? COPY.unreadNote : (canPost() ? '' : (v.note || ''));
    var len = [...String(_draft)].length;

    _host.setAttribute('data-pdxdc-state', canPost() ? 'open' : 'locked');
    _host.innerHTML =
      '<section class="pdxdb-band pdxdb-band--compose" data-pdxdb-band="compose">' +
        '<h2 class="pdxdb-h2">' + esc(COPY.label) + '</h2>' +
        (line ? '<p class="pdxdc-locked" data-pdxdc-locked="1">' + esc(line) + '</p>'
              : '<p class="pdxdb-foot pdxdc-verified" data-pdxdc-verified="1">' + esc(VERIFIED_LINE) + '</p>') +
        (line ? proveHtml(_read === false ? '' : v.reason) : '') +
        memberHtml() +
        '<form class="pdxdc-form" novalidate>' +
          '<label class="pdxdc-l" for="pdxdc-issue">' + esc(COPY.issue) + '</label>' +
          '<select class="pdxdc-sel" id="pdxdc-issue" name="issueKey"' + dis + '>' + optionsHtml() + '</select>' +
          '<label class="pdxdc-l" for="pdxdc-body">' + esc(COPY.label) + '</label>' +
          '<textarea class="pdxdc-ta" id="pdxdc-body" name="body" rows="3" maxlength="' + POST_MAX + '"' +
            ' placeholder="' + esc(COPY.placeholder) + '"' + dis + '>' + esc(_draft) + '</textarea>' +
          '<div class="pdxdc-row">' +
            '<span class="pdxdc-len" aria-live="polite">' + len + ' / ' + POST_MAX + '</span>' +
            '<button class="pdxdc-btn" type="submit"' + dis + '>' + esc(_busy ? COPY.sending : COPY.send) + '</button>' +
          '</div>' +
          (_status ? '<p class="pdxdc-status" role="status">' + esc(_status) + (_capHit ? ' <a class="pdxmm-caplink" data-pdx-see-membership="1" href="/me#membership">See Membership</a>' : '') + '</p>' : '') +
        '</form>' +
        noteHtml(note, _read === false ? '' : v.reason) +
      '</section>' +
      '<section class="pdxdb-band pdxdb-band--posts" data-pdxdb-band="posts" id="' + TOPIC_ID + '"' +
          (_topic ? ' data-pdxdc-topic="' + esc(_topic) + '"' : '') + '>' +
        '<h2 class="pdxdb-h2">' + esc(_topic && issueLabel(_topic)
          ? COPY.topicHd + issueLabel(_topic) : COPY.feedHd) + '</h2>' +
        '<p class="pdxdb-note">Posts carry no name, email or address.</p>' +
        (_topic ? '<p class="pdxdb-note"><button type="button" class="pdxdc-btn" data-pdxdc-topic-all="1">' +
          esc(COPY.topicAll) + '</button></p>' : '') +
        feedHtml() +
      '</section>';
    wireForm();
  }

  function wireForm() {
    var pb = _host.querySelector('[data-pdxdc-prove-btn]');
    if (pb) pb.addEventListener('click', function () { prove(); });
    var pay = _host.querySelector('[data-pdxdc-pay-btn]');
    if (pay) pay.addEventListener('click', function () { payForCheck(); });
    var all = _host.querySelector('[data-pdxdc-topic-all]');
    if (all) all.addEventListener('click', function () { showAll(); });
    var form = _host.querySelector('form');
    if (!form) return;
    var ta = form.querySelector('textarea');
    var sel = form.querySelector('select');
    var len = form.querySelector('.pdxdc-len');
    if (ta) ta.addEventListener('input', function () {
      _draft = ta.value;
      if (len) len.textContent = [...String(_draft)].length + ' / ' + POST_MAX;
    });
    if (sel) sel.addEventListener('change', function () { _issue = sel.value; });
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      submit();
    });
  }

  function showAll() {
    _topic = '';
    try {
      if (window.history && fn(window.history.replaceState)) {
        window.history.replaceState(null, '', String(window.location.pathname || ''));
      }
    } catch (e) {}
    _read = null;
    render();
    load();
  }

  // THE PROVE STEP, FOUND FROM THE TOP. A signed-in reader the server calls
  // unverified for this seat gets one short line above the board's record that
  // links to the Prove button below; everyone else gets none (the line is
  // removed when the answer changes). It opens nothing and starts nothing.
  function paintTopLine() {
    try {
      var board = document.getElementById('pdx-district-board');
      if (!board || !board.parentNode || typeof document.createElement !== 'function') return;
      var line = document.getElementById('pdxdc-topline');
      if (!canProve()) {
        if (line && line.parentNode) line.parentNode.removeChild(line);
        return;
      }
      if (line) return;
      line = document.createElement('p');
      line.id = 'pdxdc-topline';
      line.className = 'pdxdc-topline';
      line.setAttribute('data-pdxdc-topline', '1');
      line.innerHTML = esc(COPY.proveTop) + '<a href="#prove" data-pdxdc-topline-a="1">' + esc(COPY.proveTopLink) + '</a>.';
      board.parentNode.insertBefore(line, board);
      var a = line.querySelector('a');
      if (a) a.addEventListener('click', function (ev) { ev.preventDefault(); showProve(true); });
    } catch (e) {}
  }

  // Bring the Prove button into view and mark it. `force` is the reader tapping
  // the top line; otherwise it runs once, on arrival with #prove.
  function showProve(force) {
    if (!force && (!_wantProve || _proveJumped)) return;
    if (!canProve()) return;
    _proveJumped = true;
    _proveHit = true;
    render();
    try {
      var el = _host && _host.querySelector('[data-pdxdc-prove]');
      if (!el) return;
      var still = fn(window.matchMedia) && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      el.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'center' });
      var b = el.querySelector('button');
      if (b && fn(b.focus)) b.focus({ preventScroll: true });
    } catch (e) {}
  }

  // Once, after the first read on a topic jump: bring the topic's comments
  // into view. Never again on a later repaint, so it cannot pull a reader back.
  function jumpToTopic() {
    if (!_topic || _jumped) return;
    _jumped = true;
    try {
      var n = document.getElementById(TOPIC_ID);
      if (n && fn(n.scrollIntoView)) n.scrollIntoView({ block: 'start' });
    } catch (e) {}
  }

  function load() {
    var was = canPost();
    var q = '?seat=' + encodeURIComponent(_seat) + (_topic ? '&issue=' + encodeURIComponent(_topic) : '');
    return call('GET', q).then(function (res) {
      if (!res.ok || !res.data || !Array.isArray(res.data.posts)) {
        _read = false;
        _posts = [];
      } else {
        _read = res.data;
        _posts = res.data.posts;
      }
      render();
      jumpToTopic();
      paintTopLine();
      showProve(false);
      loadMember();
      // The server just opened this seat: let the poll re-ask too.
      if (!was && canPost()) {
        try {
          var P = window.PDXDistrictPoll;
          if (P && fn(P.refresh)) P.refresh();
        } catch (e) {}
      }
    });
  }

  function submit() {
    if (_busy || !canPost()) return;
    _busy = true;
    _status = '';
    _capHit = false;
    render();
    call('POST', '', { seat: _seat, issueKey: _issue, body: _draft }).then(function (res) {
      _busy = false;
      if (res.status === 201 && res.data && res.data.post) {
        _posts = [res.data.post].concat(_posts);
        _draft = '';
        _bmSeed = '';
        _status = COPY.sent;
        try {
          var B = window.PDXDistrictBoard;
          if (B && fn(B.refresh)) B.refresh();
        } catch (e) {}
        render();
        return;
      }
      if (res.status === 403) {
        // The server closed the gate: say so and turn the box off.
        _read = _read || {};
        _read.voice = { canPost: false, reason: res.data.code || '', line: res.data.error || LOCKED_LINE, note: res.data.note || '' };
        _status = '';
      } else if (res.status === 429 || (res.data && res.data.code === 'daily_cap')) {
        _status = COPY.notTaken;
        _capHit = true;
      } else {
        _status = (res.data && res.data.error) || COPY.failed;
      }
      render();
    });
  }

  function loadSunlightVoice() {
    try {
      if (window.PDXSunlightVoice || document.querySelector('script[data-pdx-sunlight-voice]')) return;
      var s = document.createElement('script');
      s.src = '/sunlight-voice.js';
      s.defer = true;
      s.setAttribute('data-pdx-sunlight-voice', '1');
      (document.head || document.body).appendChild(s);
    } catch (e) {}
  }

  function mount(host) {
    var el = host || document.getElementById('pdx-district-composer');
    if (!el) return false;
    var seat = String(el.getAttribute('data-pdxdc-seat') || '').toLowerCase();
    if (!Object.prototype.hasOwnProperty.call(COMPOSER_SEATS, seat)) return false;
    _host = el;
    _seat = seat;
    // A Utah board also carries the Sunlight Governance rate-case panel
    // (sunlight-voice.js), loaded once and only here. It has its own endpoint
    // and the same residency gate; this file paints none of it.
    if (/^ut-/.test(seat)) loadSunlightVoice();
    // Back from the vendor. This is a hint for the copy only — it opens
    // nothing; the server's next answer does. Re-ask a few times while the
    // vendor's decision is in flight. Didit appends its own
    // ?verificationSessionId=…&status=… to the return address, so the marker
    // may be followed by a second '?'.
    try { _returned = /[?&]residency=returned(?=$|[&?#])/.test(String(window.location.search || '')); } catch (e) {}
    // Back from Stripe's one-time checkout. Copy only — it opens nothing.
    try {
      var vq = /[?&]verify=(paid|cancelled)(?=$|[&#])/.exec(String(window.location.search || ''));
      _payBack = vq ? vq[1] : '';
    } catch (e) { _payBack = ''; }
    try { _wantProve = /^#prove(?:$|[&?])/.test(String(window.location.hash || '')); } catch (e) { _wantProve = false; }
    try { _topic = topicFrom(window.location.search); } catch (e) { _topic = ''; }
    try { applyBillMandates(); } catch (e) {}
    try { _g.holder = generalFrom(window.location.search); } catch (e) { _g.holder = ''; }
    if (_topic && !_issue) _issue = _topic;
    delegate();
    render();
    load();
    loadGeneral();
    if (_returned) {
      [8000, 20000, 45000].forEach(function (ms) {
        setTimeout(function () { if (!canPost()) load(); }, ms);
      });
    }
    // Re-ask whenever the account changes — signing in can only ever turn the
    // box on if the SERVER then says this account is verified for this seat.
    try {
      if (window.auth && fn(window.auth.onAuthStateChanged)) {
        window.auth.onAuthStateChanged(function () { load(); loadGeneral(); });
      }
    } catch (e) {}
    // The issue list is band 3's; repaint the select when the board repaints.
    try {
      document.addEventListener('pdxdb:paint', function () {
        var sel = _host && _host.querySelector('select');
        if (sel) sel.innerHTML = optionsHtml();
        // The board rebuilt its frame: paint the general room back into it.
        renderGeneral();
      });
    } catch (e) {}
    return true;
  }

  window.PDXDistrictComposer = {
    API: API,
    COMPOSER_SEATS: COMPOSER_SEATS,
    LOCKED_LINE: LOCKED_LINE,
    VERIFIED_LINE: VERIFIED_LINE,
    COPY: COPY,
    mount: mount,
    canPost: canPost,
    TOPIC_ID: TOPIC_ID,
    topicFrom: topicFrom,
    topic: function () { return _topic; },
    billMandates: billMandates,
    billMandatePost: billMandatePost,
    GENERAL_ID: GENERAL_ID,
    generalFrom: generalFrom,
    general: function () { return _g.read ? { holder: _g.holder, posts: _g.posts.slice(), read: _g.read } : null; },
    _generalHtml: generalHtml,
    _likeHtml: likeHtml,
    openHolder: openHolder,
    likePost: likePost
  };

  function go() { mount(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go);
  else go();
})();
