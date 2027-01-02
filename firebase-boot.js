
  // The Firebase Web API key is a PUBLIC client identifier — access is governed by
  // Firebase Security Rules, not by keeping this value secret (Google documents it
  // as safe to ship in client code). It is injected at request time from the
  // FIREBASE_API_KEY environment variable via /firebase-config.js when that var is
  // configured; we fall back to the project's known public key so the app still
  // initializes when the env var is unset or the injector script fails to load.
  // (An empty/missing key makes firebase.auth() throw auth/invalid-api-key, which
  // previously aborted this whole script and froze every deferred renderer on the
  // page.) This value is safelisted for Netlify secret scanning in netlify.toml.
  var firebaseConfig = {
    apiKey: window.__FIREBASE_API_KEY__ || "AIzaSyDNkLuB8wmLuz38dfL8ZP6rvnv-efZvnyU",
    authDomain: "politidex-979bd.firebaseapp.com",
    projectId: "politidex-979bd",
    storageBucket: "politidex-979bd.firebasestorage.app",
    messagingSenderId: "326156949034",
    appId: "1:326156949034:web:f7c03559db5fb262db1553"
  };
  var app, db, firestore, auth;
  try {
    app = firebase.initializeApp(firebaseConfig);
    db = firebase.firestore();
    firestore = db;
    auth = firebase.auth();
  } catch (e) {
    // Defense in depth: a bad/missing API key (or any other init failure) must
    // never abort this script. Doing so leaves _firestoreLoaded stuck false, so the
    // deferred-DOMContentLoaded gate never fires and every section that renders on
    // it — the Evidence Locker included — hangs forever on its spinner. Instead we
    // degrade to a no-live-data mode: the page runs entirely on its bundled static
    // data (CMP_DATA / SPOTLIGHT_DATA), which is enough for the Locker to render.
    console.error("Firebase initialization failed; continuing on bundled data:", e && e.message);
    // A db stub whose .collection is falsy so the guarded Firestore paths
    // (_pdxEnsureFullProfile, _pdxLoadFullCollection) take their no-Firebase branch
    // instead of throwing on null.
    db = { collection: null };
    firestore = db;
    // A minimal auth stub so the rest of the page's auth-aware code never throws.
    auth = {
      currentUser: null,
      onAuthStateChanged: function (cb) { try { cb(null); } catch (e2) {} return function () {}; },
      signInAnonymously: function () { return Promise.reject(new Error('auth unavailable')); },
      signOut: function () { return Promise.resolve(); }
    };
  }
  // ══════════════════════════════════════════════════════════════════════════
  // A RESTORED SESSION IS SAID OUT LOUD — browserLocalPersistence
  // ──────────────────────────────────────────────────────────────────────────
  // It is the SDK's web default, and relying on a default for the one behaviour
  // this whole pass is about is how "signed in yesterday, Join CTA today" gets
  // shipped twice. Named explicitly: the session lives in this browser's
  // storage, survives a reload, a new tab and a restart, and is restored BEFORE
  // the first onAuthStateChanged fires — which is what lets the chrome treat
  // "no event yet" as unknown rather than signed out. A failure here is not
  // fatal; the SDK keeps whatever default it had.
  try {
    if (auth && typeof auth.setPersistence === 'function' && typeof firebase !== 'undefined' &&
        firebase.auth && firebase.auth.Auth && firebase.auth.Auth.Persistence) {
      var _p = auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL);
      if (_p && typeof _p.catch === 'function') {
        _p.catch(function (e) { console.warn('Auth persistence not set:', e && e.message); });
      }
    }
  } catch (e) {}

  // ══════════════════════════════════════════════════════════════════════════
  // THE AUTH BUS — one Firebase listener, many subscribers, none of them on
  // Firebase's own task
  // ──────────────────────────────────────────────────────────────────────────
  // WHAT WAS REPORTED. Signing in with Google — or simply returning to / with a
  // live session — put Chrome's "Page Unresponsive" dialog on screen. And after
  // /me → Home the bar showed JOIN THE PEOPLE for a long beat before the
  // account chip arrived, so a restore looked like a logout.
  //
  // WHY THE FREEZE. Firebase calls every registered onAuthStateChanged listener
  // SYNCHRONOUSLY, in ONE task, and this app has a dozen of them: the roster
  // warm below, the account pull, the local-store rehydrate that rebuilds six
  // grids and re-filters the directory, the alignment engine's Firestore
  // stream, the discussion cache drop (a document-wide querySelectorAll), the
  // desk, the district room, the evidence locker, the admin gate and two
  // lazy-module gates. One sign-in ran all of them back to back with no chance
  // to paint in between. That is not a slow page, it is a frozen tab.
  //
  // WHY THE FALSE LOGOUT. "We have not heard from Firebase yet" and "Firebase
  // says nobody is signed in" were the same value — null — so every reader of
  // it took the first for the second and painted a guest over a live member.
  //
  // WHAT THIS IS. auth.onAuthStateChanged is replaced by a dispatcher over ONE
  // real Firebase listener (attached at the bottom of this file). Each
  // announcement does two cheap things on Firebase's task — remember the
  // identity, paint the bar — and then hands every subscriber a task of its
  // own, so the browser paints between them and the Firebase callback itself
  // returns immediately. Callers are unchanged: same call, same unsubscribe,
  // and a late subscriber still receives the current state (one task later
  // rather than inline, which is what the SDK's own contract already allows).
  //
  // AND IT PUBLISHES THE THIRD STATE. window.PDXAuth.state is 'unknown' until
  // Firebase has answered once, then 'in' (a real account) or 'out' (null, or
  // the anonymous session the roster warm signs in — an anonymous uid is not an
  // account and never paints as one). Nothing may read 'unknown' as 'out'; see
  // updateNavAuth in compare-hub.js, which paints all three.
  //
  // WHAT IT IS NOT. Not a second auth stack, not a second source of truth, and
  // not a cache of the session: Firebase remains the only thing that decides
  // who is signed in, every subscriber still receives the SDK's own user object,
  // and no read anywhere is authorised by anything published here.
  // ══════════════════════════════════════════════════════════════════════════

  // Seeded by each shell's pre-SDK stub (see index.html); created here for a
  // shell that ships none.
  var PDXAuth = window.PDXAuth || { state: 'unknown', user: null, known: false };
  window.PDXAuth = PDXAuth;

  // Run fn on a task of its own — soon, but never on the caller's. Idle first
  // with a short deadline so the browser gets to paint before we take the
  // thread back; a timer backstop covers background tabs (where
  // requestIdleCallback does not fire at all) and queues that are never idle on
  // a page still compiling bundles. Whichever fires first makes the other a
  // no-op, so the work runs exactly once.
  function _pdxOffTask(fn) {
    var done = false;
    function go() {
      if (done) return;
      done = true;
      try { fn(); } catch (e) { console.error('Deferred auth work failed:', e && e.message); }
    }
    var idled = false;
    try {
      if (typeof window.requestIdleCallback === 'function') {
        window.requestIdleCallback(go, { timeout: 120 });
        idled = true;
      }
    } catch (e) {}
    setTimeout(go, idled ? 150 : 0);
  }
  window.PDXOffTask = _pdxOffTask;

  // The fan-out queue. ONE job per task: a subscriber that rebuilds a grid gets
  // its own slice, and the frame in between belongs to the browser.
  //
  // ── AND A SUPERSEDED ANNOUNCEMENT IS DROPPED, NOT DELIVERED ────────────────
  // WHAT WAS MEASURED (scripts/measure-signin-cost.mjs, on this bus). A cold
  // visit that ends in one tap on Google is not one announcement, it is three:
  // Firebase says "nobody" the moment it has read local persistence, our own
  // signInAnonymously lands a moment later, and the account arrives when the
  // popup closes. Each one queued a full fan-out, so the sequence ran 29 jobs —
  // and 14 of them carried a user that a LATER announcement had already
  // replaced. Every subscriber on the page was told "signed out", then
  // "anonymous", AFTER the member's own session was live and the chip was
  // already painted with their name. The reader's own data was job #20 of 29 and
  // landed about 2.5 seconds after the tap, behind nineteen jobs about two
  // sessions that no longer existed.
  //
  // That is the long beat, and it is not the chip: the chip is painted inline by
  // _pdxAuthAnnounce and measures 0 ms: the same task as the auth event. What
  // the reader waits for is everything keyed to WHO they are, sitting behind a
  // queue of work about who they were.
  //
  // So each announcement stamps its jobs with the epoch it was made in, and the
  // pump discards any job whose epoch has been overtaken. Nothing about the
  // shape changes — one job per task, idle-with-a-timer, the frame in between
  // still the browser's — because that shape is what stopped the freeze and
  // this is not a second attempt at it. What changes is that the queue stops
  // carrying answers to a question the app has already re-asked.
  //
  // ONE KIND OF JOB IS EXEMPT, AND IT HAS TO BE. The job _pdxAuthSub queues when
  // a late subscriber registers reads PDXAuth.user at the moment it RUNS rather
  // than closing over a snapshot, so it is never stale and dropping it would
  // mean a module that registered during a burst of announcements was never
  // called at all. It is queued exempt and always delivered.
  var _authSubs = [];
  var _authJobs = [];
  var _authPumping = false;
  var _authEpoch = 0;
  var _authDropped = 0;
  var AUTH_EXEMPT = -1;
  function _authPump() {
    // Skipping is not a task. Stale jobs are shifted off here, in this one
    // pass, so a burst of three announcements costs the queue a few array
    // shifts rather than an idle callback each to discover it has nothing to do.
    var job = null;
    while (_authJobs.length) {
      var next = _authJobs.shift();
      if (next.ep === AUTH_EXEMPT || next.ep === _authEpoch) { job = next; break; }
      _authDropped++;
    }
    if (!job) { _authPumping = false; return; }
    _pdxOffTask(function () {
      try { job.run(); } catch (e) {}
      _authPump();
    });
  }
  function _authFanOut(jobs, exempt) {
    var ep = exempt ? AUTH_EXEMPT : _authEpoch;
    for (var i = 0; i < jobs.length; i++) _authJobs.push({ run: jobs[i], ep: ep });
    if (!_authPumping) { _authPumping = true; _authPump(); }
  }
  // Reported so the cost can be measured again rather than argued about. Counts
  // only; it publishes no identity and authorises nothing.
  window.PDXAuthStats = function () {
    return { epoch: _authEpoch, dropped: _authDropped, queued: _authJobs.length };
  };

  var _rawOnAuth = null;
  try {
    if (auth && typeof auth.onAuthStateChanged === 'function') {
      _rawOnAuth = auth.onAuthStateChanged.bind(auth);
    }
  } catch (e) {}

  // The dispatcher every caller in the app now registers against. Accepts the
  // SDK's own two shapes (a function, or an observer with .next) so no call
  // site has to change.
  function _pdxAuthSub(nextOrObserver) {
    var cb = null;
    if (typeof nextOrObserver === 'function') cb = nextOrObserver;
    else if (nextOrObserver && typeof nextOrObserver.next === 'function') {
      cb = function (u) { nextOrObserver.next(u); };
    }
    if (!cb) return function () {};
    var rec = { cb: cb, off: false };
    _authSubs.push(rec);
    if (PDXAuth.known) {
      // Exempt: this reads PDXAuth.user when it runs, so it cannot go stale —
      // and a subscriber that registered mid-burst must still be answered.
      _authFanOut([function () { if (!rec.off) rec.cb(PDXAuth.user); }], true);
    }
    return function () {
      rec.off = true;
      var i = _authSubs.indexOf(rec);
      if (i >= 0) _authSubs.splice(i, 1);
    };
  }
  try { auth.onAuthStateChanged = _pdxAuthSub; } catch (e) {}

  // Replay whatever registered against the shell's pre-SDK stub while this file
  // was still downloading. The stub answered nobody (that was the bug); it
  // queued, and the unsubscribe it handed out stays live through rec.unsub.
  try {
    var _q = window.__pdxAuthQueue || [];
    window.__pdxAuthQueue = null;
    for (var _qi = 0; _qi < _q.length; _qi++) {
      var _rec = _q[_qi];
      if (_rec && !_rec.off && typeof _rec.cb === 'function') _rec.unsub = _pdxAuthSub(_rec.cb);
    }
  } catch (e) {}

  function setDoc(docRef, data, options) {
    return docRef.set(data, options);
  }

  // Global PROFILES object (dynamically populated from Firestore below)
  var PROFILES = {};
  window.PROFILES = PROFILES;

  // ══════════════════════════════════════════════════════════════════════════
  // ROSTER PHOTO CORRECTIONS — the one tier that outranks the live roster
  // ──────────────────────────────────────────────────────────────────────────
  // _getPhotoUrl() prefers PROFILES[pid].photo over every bundled tier, and that
  // order is right: Firestore is where a portrait gets repaired without a deploy.
  // It stops being right when the stored value is not a DEAD url but a DIFFERENT
  // PERSON. `kennedy` — Mike Kennedy, U.S. Representative for Utah's 3rd, Bioguide
  // K000403 — was filed with K000404, which is the Bioguide id of Kimberlyn
  // King-Hinds, the delegate for the Northern Mariana Islands. One digit, and an
  // image that loads: nothing downstream can tell it is wrong, no onerror fires,
  // the share card proxies it happily, and the letterhead on /p/kennedy printed
  // her face over his record. A wrong face on an accountability file is worse than
  // no face, because it is a claim.
  //
  // So this map is applied to every document as it lands — the light index, the
  // full-collection fallback and the lazy full fetch — which means PROFILES never
  // holds the wrong url and every reader of it is corrected at once: _getPhotoUrl,
  // the letterhead, the quick-view, the cards and the share card's proxy.
  //
  // THE RULES IT KEEPS. One entry per VERIFIED mis-identification, keyed to the
  // canonical pid (no second pid is created, and no alias is added). The url is an
  // official House/Clerk congressional portrait on a host already in the trusted
  // set — the same value BROWSE_PHOTOS carries for the same person, pinned to it
  // by scripts/test-photo-coverage.mjs so the two cannot drift. Nothing else about
  // the document is touched: name, office, party, district, tenure and every
  // formal-record field arrive exactly as the roster sent them.
  var PDX_PHOTO_FIX = {
    // UT-03 · Bioguide K000403. NOT K000404 (Kimberlyn King-Hinds, MP).
    kennedy: 'https://raw.githubusercontent.com/unitedstates/images/gh-pages/congress/450x550/K000403.jpg'
  };
  window.PDX_PHOTO_FIX = PDX_PHOTO_FIX;
  // Applied on the object we are about to publish, never on a copy that is then
  // discarded. Returns the same object so it can wrap an assignment inline.
  function _pdxFixPhoto(id, obj) {
    try { if (obj && PDX_PHOTO_FIX[id]) obj.photo = PDX_PHOTO_FIX[id]; } catch (e) {}
    return _pdxFixPromiseWording(obj);
  }
  window._pdxFixPhoto = _pdxFixPhoto;

  // ══════════════════════════════════════════════════════════════════════════
  // PROMISE WORDING — drop party labels from live ledger text
  // ──────────────────────────────────────────────────────────────────────────
  // Promise titles and details live in Firestore, not in the repo. Editing a
  // seed script does not change production, and this deploy does not write to
  // the live database. The same ingest hook that corrects a wrong portrait
  // therefore rewrites known party-labeled title and detail strings as the
  // document lands in PROFILES, and once on the bundled CMP_DATA fallback, so
  // the wording on a profile is clean as soon as this ships. Verdicts and
  // sources are left alone. Exact whole-string match only — a partial replace
  // could change a fact.
  var PDX_PROMISE_WORDING_FIX = {
    "$1.2 trillion Bipartisan Infrastructure Law": "$1.2 trillion Infrastructure Investment and Jobs Act",
    "Advance past the 2026 GOP convention": "Advance past the 2026 convention",
    "Advance past the Republican convention": "Advance past the convention",
    "Advance through the April 18, 2026 GOP convention": "Advance through the April 18, 2026 convention",
    "Advance through the Democratic convention": "Advance through the convention",
    "Advance through the Republican convention process": "Advance through the convention process",
    "Advance through the Republican primary": "Advance through the primary",
    "Advance to the District 48 Republican primary": "Advance to the District 48 primary",
    "Advance to the Republican primary": "Advance to the primary",
    "Bipartisan Infrastructure Law — signed Nov 2021": "Infrastructure Investment and Jobs Act — signed Nov 2021",
    "Bipartisan gun safety legislation": "Gun-safety legislation",
    "Bipartisan immigration reform pledge": "Immigration reform pledge",
    "Bipartisan immigration reform — no bill co-sponsored": "Immigration reform — no bill co-sponsored",
    "Bipartisan, anti-polarization governance": "Anti-polarization governance",
    "Co-authored bipartisan FISA reform legislation": "Co-authored FISA reform legislation",
    "Compete for the District 60 Republican nomination": "Compete for the District 60 nomination",
    "Deliver bipartisan infrastructure investment": "Deliver infrastructure investment",
    "End partisan gerrymandering and raise the minimum wage": "End gerrymandering and raise the minimum wage",
    "Expand ranked-choice voting in partisan primaries": "Expand ranked-choice voting in primaries",
    "Flip District 30 for Democrats": "Flip District 30",
    "Grow the Tooele County Republican Party": "Grow the Tooele County party",
    "Keep building the Utah Democratic Party": "Keep building his state's party",
    "Lead a bipartisan national AI consumer-safety effort": "Lead a national AI consumer-safety effort",
    "Lead bipartisan clean-air policy": "Lead clean-air policy",
    "Left Democratic Party and registered Republican — October 2022": "Switched party registration — October 2022",
    "Maintain bipartisan working relationships in the Senate": "Maintain working relationships across the Senate",
    "Negotiate bipartisan gun-safety reforms": "Negotiate gun-safety reforms",
    "Pass the bipartisan ZIP code bill (H.R. 3095)": "Pass the ZIP code bill (H.R. 3095)",
    "Promised bipartisan infrastructure focus": "Promised an infrastructure focus",
    "Qualify as the Republican nominee for Senate District 13": "Qualify as the nominee for Senate District 13",
    "Qualify for the 2026 Democratic primary ballot": "Qualify for the 2026 primary ballot",
    "Qualify for the 2026 Republican convention ballot": "Qualify for the 2026 convention ballot",
    "Remove partisan-balance requirements on state boards": "Remove membership-balance requirements on state boards",
    "Secure the Democratic nomination for Senate District 21": "Secure the nomination for Senate District 21",
    "Secure the Republican nomination": "Secure the nomination",
    "Secure the Republican nomination for House District 13": "Secure the nomination for House District 13",
    "Seek the Republican nomination for Utah House District 48": "Seek the nomination for Utah House District 48",
    "Serve as County Council Democratic minority leader": "Serve as County Council minority leader",
    "Voted No on bipartisan Infrastructure Act — contradicted campaign promise": "Voted No on the Infrastructure Investment and Jobs Act — contradicted campaign promise",
    "Win the 2024 Democratic primary (District 24)": "Win the 2024 primary (District 24)",
    "Win the 2024 Republican nomination for U.S. Senate": "Win the 2024 nomination for U.S. Senate",
    "Win the Democratic nomination at convention": "Win the nomination at convention",
    "Win the HD62 Republican nomination": "Win the HD62 nomination",
    "Win the June 2026 Republican primary for District 60": "Win the June 2026 primary for District 60",
    "Win the Republican nomination at convention": "Win the nomination at convention",
    "Win the Republican nomination for House District 17": "Win the nomination for House District 17",
    "Win the Republican nomination for Senate District 11": "Win the nomination for Senate District 11",
    "Win the Republican nomination for Utah House District 17": "Win the nomination for Utah House District 17",
    "Win the Republican nomination for Utah House District 36": "Win the nomination for Utah House District 36",
    "Win the Utah County Republican convention nomination for HD-64": "Win the Utah County convention nomination for HD-64",
    "Win the governorship and end one-party rule in 2024": "Win the governorship and end decades of unchanged control in 2024",
    "Work across the aisle for the district": "Work with colleagues of every view for the district",
    "A consistent champion of the state's Intergenerational Welfare Reform Commission, keeping data-driven, bipartisan anti-poverty programs funded and active across multiple legislative sessions.": "A consistent champion of the state's Intergenerational Welfare Reform Commission, keeping data-driven anti-poverty programs funded and active across multiple legislative sessions.",
    "Adams has been credited with maintaining functional bipartisan relationships in the Utah Senate during his presidency.": "Adams has been credited with maintaining functional working relationships in the Utah Senate during his presidency.",
    "Advanced as the party's nominee as the sole Republican filer for the seat ahead of the November 2026 general election.": "Advanced as the sole filer for the seat ahead of the November 2026 general election.",
    "Advanced by acclamation at the April 18, 2026 Davis County Republican convention for the open seat.": "Advanced by acclamation at the April 18, 2026 Davis County convention for the open seat.",
    "Advanced from the April 18, 2026 Republican convention into the June 23, 2026 primary against Chris McConnehey.": "Advanced from the April 18, 2026 convention into the June 23, 2026 primary against Chris McConnehey.",
    "Advanced from the April 18, 2026 Republican convention into the June 23, 2026 primary for the open District 48 seat.": "Advanced from the April 18, 2026 convention into the June 23, 2026 primary for the open District 48 seat.",
    "Advanced out of the 2026 Republican convention for the open House District 48 seat to a two-way June 23, 2026 primary against Jake Hunsaker.": "Advanced out of the 2026 convention for the open House District 48 seat to a two-way June 23, 2026 primary against Jake Hunsaker.",
    "Advanced uncontested through the Democratic convention to become the party's nominee for Senate District 21.": "Advanced uncontested through the convention to become the nominee for Senate District 21.",
    "After nearly losing CO-3 by 546 votes in 2022, Boebert moved to CO-4 in 2024 — a solidly Republican district. CO-3 voters who elected her twice were left without their representative.": "After nearly losing CO-3 by 546 votes in 2022, Boebert moved to CO-4 in 2024 — a much safer district. CO-3 voters who elected her twice were left without their representative.",
    "After the 2024 loss he stayed in the arena, running for and winning the Utah Democratic Party chairmanship in May 2025.": "After the 2024 loss he stayed in the arena, running for and winning his state's party chairmanship in May 2025.",
    "Announced and filed a Republican candidacy for Utah House District 60 in January 2026.": "Announced and filed a candidacy for Utah House District 60 in January 2026.",
    "Announced in November 2025 she would not seek re-election to her House seat, then formally entered the race for Utah's 2nd Congressional District in March 2026, prioritizing federal spending reduction and a seat on the Armed Services Committee. Won the April 2026 GOP state convention with 61.5% of delegate votes; faces incumbent Blake Moore in the June 23 primary.": "Announced in November 2025 she would not seek re-election to her House seat, then formally entered the race for Utah's 2nd Congressional District in March 2026, prioritizing federal spending reduction and a seat on the Armed Services Committee. Won the April 2026 state convention with 61.5% of delegate votes; faces incumbent Blake Moore in the June 23 primary.",
    "As House Minority Leader he repeatedly pressed for full Medicaid expansion and criticized GOP leaders for sidelining it; Utah voters approved expansion in 2018 and it took effect in 2020.": "As House Minority Leader he repeatedly pressed for full Medicaid expansion and criticized legislative leaders for sidelining it; Utah voters approved expansion in 2018 and it took effect in 2020.",
    "As county GOP chair he ran door-to-door get-out-the-vote efforts and helped organize a local Young Republicans chapter.": "As county party chair he ran door-to-door get-out-the-vote efforts and helped organize a local youth party chapter.",
    "At the April 2026 Republican convention he received a single delegate vote (about 2%) and was eliminated, far behind incumbent Ken Ivory.": "At the April 2026 convention he received a single delegate vote (about 2%) and was eliminated, far behind incumbent Ken Ivory.",
    "Became the 2024 Democratic nominee for governor on a pledge to break decades of single-party control, but lost the November 2024 general election to incumbent Republican Spencer Cox.": "Became the 2024 nominee for governor on a pledge to break decades of unchanged control of state government, but lost the November 2024 general election to incumbent Spencer Cox.",
    "Because she withdrew, she did not advance through the Davis County Republican nominating process or appear on the ballot.": "Because she withdrew, she did not advance through the Davis County nominating process or appear on the ballot.",
    "Boebert co-introduced bipartisan legislation with Rep. Adam Gray (CA-13) to authorize new hydropower development at Reclamation facilities; the bill has been introduced and is working through the legislative process.": "Boebert co-introduced legislation with Rep. Adam Gray (CA-13) to authorize new hydropower development at Reclamation facilities; the bill has been introduced and is working through the legislative process.",
    "Boebert was one of 8 Republicans who voted to oust Kevin McCarthy as Speaker in October 2023.": "Boebert was one of 8 members who voted to oust Kevin McCarthy as Speaker in October 2023.",
    "Burton's HB412 (2025), eliminating same-party-membership caps on roughly 19 boards and commissions, passed the House 54-16-5 and cleared the Senate with House concurrence on March 7, 2025.": "Burton's HB412 (2025), eliminating membership-balance caps on roughly 19 boards and commissions, passed the House 54-16-5 and cleared the Senate with House concurrence on March 7, 2025.",
    "Campaign commitment building on his roles as chair of the Salt Lake County Democratic Disability Caucus and vice chair of the Disabled Rights Action Committee; not yet acted on in office.": "Campaign commitment building on his roles as chair of the Salt Lake County disability caucus and vice chair of the Disabled Rights Action Committee; not yet acted on in office.",
    "Carried H.B. 127 (2021), an earlier ranked-choice voting expansion for partisan primaries with three or more candidates; the bill died without a public hearing.": "Carried H.B. 127 (2021), an earlier ranked-choice voting expansion for primaries with three or more candidates; the bill died without a public hearing.",
    "Chief-sponsored HB380 (2026, bipartisan with Sen. Jen Plumb), Hospital Workplace Violence Reporting Requirements, mandating hospitals track and report assaults on staff; signed by Governor Cox on March 18, 2026.": "Chief-sponsored HB380 (2026, with Sen. Jen Plumb), Hospital Workplace Violence Reporting Requirements, mandating hospitals track and report assaults on staff; signed by Governor Cox on March 18, 2026.",
    "Cleared the April 18, 2026 GOP convention for House District 41 (Steve Aste eliminated), advancing to the June 23 primary against Eryn Russo.": "Cleared the April 18, 2026 convention for House District 41 (Steve Aste eliminated), advancing to the June 23 primary against Eryn Russo.",
    "Co-authored the bipartisan KREMLIN Act with Rep. Raja Krishnamoorthi to expose Russian efforts to recruit former U.S. officials; the bill passed the House.": "Co-authored the KREMLIN Act with Rep. Raja Krishnamoorthi to expose Russian efforts to recruit former U.S. officials; the bill passed the House.",
    "Co-chaired the Utah Legislature's bipartisan Clean Air Caucus, advancing emissions, transit, and public-private clean-air initiatives across multiple sessions.": "Co-chaired the Utah Legislature's Clean Air Caucus, advancing emissions, transit, and public-private clean-air initiatives across multiple sessions.",
    "Co-negotiated the 2022 Bipartisan Safer Communities Act after the Uvalde shooting.": "Co-negotiated the 2022 Safer Communities Act gun-safety law after the Uvalde shooting.",
    "Co-signed bipartisan Utah delegation letter to Bureau of Reclamation opposing proposed cuts to Utah's Colorado River allocation. February 2023 and January 2024 letters confirmed.": "Co-signed Utah delegation letter to Bureau of Reclamation opposing proposed cuts to Utah's Colorado River allocation. February 2023 and January 2024 letters confirmed.",
    "Co-sponsored the bipartisan Fast Track Health Care Apprenticeships Act (2025) with Rep. Julie Johnson (D-TX) to streamline health-care apprenticeships, and introduced the Safe Prescribing Through Reporting Act.": "Co-sponsored the Fast Track Health Care Apprenticeships Act (2025) with Rep. Julie Johnson (D-TX) to streamline health-care apprenticeships, and introduced the Safe Prescribing Through Reporting Act.",
    "Competed at the April 2026 Democratic convention but was eliminated ('Out in Convention') and did not advance to the June primary, where Evan Done, Taylor J. Paden, and Silvia Catten moved forward.": "Competed at the April 2026 convention but was eliminated ('Out in Convention') and did not advance to the June primary, where Evan Done, Taylor J. Paden, and Silvia Catten moved forward.",
    "Competed at the Utah Republican Party convention for HD48; official state filings list his status as 'Out in Convention,' meaning he did not secure enough delegate support to advance.": "Competed at the Utah state convention for HD48; official state filings list his status as 'Out in Convention,' meaning he did not secure enough delegate support to advance.",
    "Competed for the District 48 nomination at the April 2026 Republican convention but was eliminated; the primary went forward between Jake Hunsaker and Nik Anderson.": "Competed for the District 48 nomination at the April 2026 convention but was eliminated; the primary went forward between Jake Hunsaker and Nik Anderson.",
    "Competing at the Utah Democratic convention to secure the District 6 nomination.": "Competing at the Utah state convention to secure the District 6 nomination.",
    "Competing for the nomination at the Utah Democratic convention in April 2026.": "Competing for the nomination at the Utah state convention in April 2026.",
    "Continues to push the Fix Our Forests Act toward enactment after shepherding its bipartisan House passage in January 2025.": "Continues to push the Fix Our Forests Act toward enactment after shepherding its House passage in January 2025.",
    "Curtis explicitly pledged to work on bipartisan immigration reform in his 2024 Senate campaign. Congress.gov shows no immigration bills introduced or co-sponsored by Curtis in his first Senate year.": "Curtis explicitly pledged to work on immigration reform in his 2024 Senate campaign. Congress.gov shows no immigration bills introduced or co-sponsored by Curtis in his first Senate year.",
    "Declared her candidacy as a Republican for the open House District 13 seat during the January 2026 filing window, per the official Utah Lieutenant Governor candidate filings.": "Declared her candidacy for the open House District 13 seat during the January 2026 filing window, per the official Utah Lieutenant Governor candidate filings.",
    "Declared in December 2025 that restoring the Legislature's redistricting authority was a central reason for running; was elected by Republican delegates on April 25, 2026 and sworn in to fill the HD6 vacancy, though the 2026 regular session had already adjourned.": "Declared in December 2025 that restoring the Legislature's redistricting authority was a central reason for running; was elected by convention delegates on April 25, 2026 and sworn in to fill the HD6 vacancy, though the 2026 regular session had already adjourned.",
    "Defeated Democrat Alex Day in the November 5, 2024 general election to win a seventh term representing the Lehi/American Fork area.": "Defeated Alex Day in the November 5, 2024 general election to win a seventh term representing the Lehi/American Fork area.",
    "Defeated Democratic incumbent Shireen Ghorbani by about 1,189 votes in November 2020, becoming the first at-large councilmember elected from the county's west side.": "Defeated incumbent Shireen Ghorbani by about 1,189 votes in November 2020, becoming the first at-large councilmember elected from the county's west side.",
    "Defeated Emily Lockhart and Garrett Cammans in the June 2024 Republican primary and ran unopposed in the general election, securing a full Senate term through January 2029.": "Defeated Emily Lockhart and Garrett Cammans in the June 2024 primary and ran unopposed in the general election, securing a full Senate term through January 2029.",
    "Defeated Matthew Durrant 62.5% to 37.5% at the April 18, 2026 Utah County Republican convention, clearing the 60-percent threshold to become the outright Republican nominee without a primary.": "Defeated Matthew Durrant 62.5% to 37.5% at the April 18, 2026 Utah County convention, clearing the 60-percent threshold to become the outright nominee without a primary.",
    "Defeated Republican Scott Romney and United Utah's Cabot Nelson with about 71.7 percent of the vote in November 2024, becoming Utah's first Vietnamese-American refugee legislator.": "Defeated Scott Romney and United Utah's Cabot Nelson with about 71.7 percent of the vote in November 2024, becoming Utah's first Vietnamese-American refugee legislator.",
    "Defeated former Republican Rep. Fred Cox in November 2024 with approximately 52.5% of the vote, flipping a competitive open West Valley City seat that had long been held by Republicans.": "Defeated former Rep. Fred Cox in November 2024 with approximately 52.5% of the vote, flipping a competitive open West Valley City seat that had long been in other hands.",
    "Defeated longtime incumbent Joel Briscoe and Ramón Barthelemy for the District 24 Democratic nomination in June 2024.": "Defeated longtime incumbent Joel Briscoe and Ramón Barthelemy for the District 24 nomination in June 2024.",
    "Elected Senate Minority Whip by the Democratic caucus beginning November 2024, making her one of the highest-ranking minority lawmakers in the Utah Senate.": "Elected Senate Minority Whip by her caucus beginning November 2024, making her one of the highest-ranking minority lawmakers in the Utah Senate.",
    "Entered the race for the Republican nomination but withdrew before the convention rather than continuing the campaign.": "Entered the race for the nomination but withdrew before the convention rather than continuing the campaign.",
    "Faces Democrat Jeffrey Anderson and the Forward Party's Tony De Mille in a Republican-leaning Davis County district.": "Faces Jeffrey Anderson and Tony De Mille in a Davis County district.",
    "Faces Kaysville Mayor Tami Tran in the June 2026 Republican primary for the open seat; the contest has not yet been decided.": "Faces Kaysville Mayor Tami Tran in the June 2026 primary for the open seat; the contest has not yet been decided.",
    "Faces a contested Republican primary against McKay R. Jensen on June 23, 2026; outcome not yet decided as of the date of this profile.": "Faces a contested primary against McKay R. Jensen on June 23, 2026; outcome not yet decided as of the date of this profile.",
    "Filed and qualified as the Republican candidate for the open Senate District 13 seat, per the official Utah Lieutenant Governor candidate filings.": "Filed and qualified as a candidate for the open Senate District 13 seat, per the official Utah Lieutenant Governor candidate filings.",
    "Filed and qualified to compete for the House District 39 Republican nomination in the 2026 cycle.": "Filed and qualified to compete for the House District 39 nomination in the 2026 cycle.",
    "Filed and was certified to the 2026 Republican primary ballot for the open Senate District 6 seat, per the official Utah Lieutenant Governor candidate filings.": "Filed and was certified to the 2026 primary ballot for the open Senate District 6 seat, per the official Utah Lieutenant Governor candidate filings.",
    "Filed as a Democrat for the open District 13 seat being vacated by Sen. Nate Blouin in the 2026 cycle, per the official Utah Lieutenant Governor candidate filings.": "Filed for the open District 13 seat being vacated by Sen. Nate Blouin in the 2026 cycle, per the official Utah Lieutenant Governor candidate filings.",
    "Filed as a Democrat for the open Senate District 13 seat and advanced through the April 2026 convention into a four-way June 23, 2026 Democratic primary; outcome not yet decided.": "Filed for the open Senate District 13 seat and advanced through the April 2026 convention into a four-way June 23, 2026 primary; outcome not yet decided.",
    "Filed as a Democratic candidate during the January 2026 window before withdrawing on March 13, 2026.": "Filed as a candidate during the January 2026 window before withdrawing on March 13, 2026.",
    "Filed as a Democratic candidate for the open HD-34 seat and advanced to the June 23, 2026 primary against Erin Jemison.": "Filed as a candidate for the open HD-34 seat and advanced to the June 23, 2026 primary against Erin Jemison.",
    "Filed as a Democratic candidate in January 2026; eliminated at the April 11, 2026 Salt Lake County Democratic convention.": "Filed as a candidate in January 2026; eliminated at the April 11, 2026 Salt Lake County convention.",
    "Filed as a Republican candidate and competed at the April 18, 2026 GOP convention, where he was defeated by Richard Nowak.": "Filed as a candidate and competed at the April 18, 2026 convention, where he was defeated by Richard Nowak.",
    "Filed as a Republican candidate for Utah House District 60 in the 2026 special-vacancy cycle to succeed Rep. Tyler Clancy.": "Filed as a candidate for Utah House District 60 in the 2026 special-vacancy cycle to succeed Rep. Tyler Clancy.",
    "Filed as a Republican candidate for the open Utah House District 48 seat in the 2026 election cycle.": "Filed as a candidate for the open Utah House District 48 seat in the 2026 election cycle.",
    "Filed as a Republican for the open HD48 seat (Herriman/Riverton/South Jordan) in 2026, competing in a four-way GOP field.": "Filed for the open HD48 seat (Herriman/Riverton/South Jordan) in 2026, competing in a four-way field.",
    "Filed as the Democratic candidate for the open District 13 seat vacated by Rep. Karen Peterson.": "Filed as a candidate for the open District 13 seat vacated by Rep. Karen Peterson.",
    "Filed as the Democratic candidate for the open Senate District 6 seat being vacated by Sen. Jerry Stevenson.": "Filed as a candidate for the open Senate District 6 seat being vacated by Sen. Jerry Stevenson.",
    "Filed for the open SD11 seat and chose the delegate route; he was eliminated at the April 25, 2026 GOP convention, with Brooks Benson winning the nomination.": "Filed for the open SD11 seat and chose the delegate route; he was eliminated at the April 25, 2026 convention, with Brooks Benson winning the nomination.",
    "Filed, won the 2022 Democratic nomination, and appeared on the November 2022 general-election ballot against incumbent Burgess Owens.": "Filed, won the 2022 nomination, and appeared on the November 2022 general-election ballot against incumbent Burgess Owens.",
    "Fine campaigned on securing the border as a top priority and has supported the GOP enforcement agenda in the House; his recorded votes back the majority's border and immigration measures, though he has not enacted standalone legislation on this.": "Fine campaigned on securing the border as a top priority and has supported the House majority's enforcement agenda; his recorded votes back the majority's border and immigration measures, though he has not enacted standalone legislation on this.",
    "Fine won the April 1, 2025 special election for Florida's 6th District, defeating Democrat Josh Weil by roughly 14 points, and was sworn in April 2, 2025, succeeding Mike Waltz.": "Fine won the April 1, 2025 special election for Florida's 6th District, defeating Josh Weil by roughly 14 points, and was sworn in April 2, 2025, succeeding Mike Waltz.",
    "Frames a \"Purple Campaign\" centered on working across the aisle and increasing government accountability.": "Frames a \"Purple Campaign\" centered on working with colleagues of every view and increasing government accountability.",
    "Gabbard announced her departure from the Democratic Party on October 11, 2022, citing it being \"under the complete control of an elitist cabal of warmongers.\"": "Gabbard announced she was leaving her party on October 11, 2022, citing it being \"under the complete control of an elitist cabal of warmongers.\"",
    "Gathered enough signatures to place longtime Rep. Ken Ivory on a Republican primary ballot for the first time in his tenure, securing ballot access in 2024.": "Gathered enough signatures to place longtime Rep. Ken Ivory on a primary ballot for the first time in his tenure, securing ballot access in 2024.",
    "Gathered the roughly 7,000 signatures required to make the June 23, 2026 Democratic primary ballot for Utah's 1st District.": "Gathered the roughly 7,000 signatures required to make the June 23, 2026 primary ballot for Utah's 1st District.",
    "Gleich stated her opposition to partisan gerrymandering 'from both sides' and supported raising the federal minimum wage and making voter registration easier.": "Gleich stated her opposition to gerrymandering 'from both sides' and supported raising the federal minimum wage and making voter registration easier.",
    "Has introduced versions of this bill in multiple consecutive sessions (SB 143 in 2022, SB 117 in 2024, SB 141 in 2025) to create a coordinating office for student health services; all versions have died in the Senate without a hearing in the Republican-controlled chamber.": "Has introduced versions of this bill in multiple consecutive sessions (SB 143 in 2022, SB 117 in 2024, SB 141 in 2025) to create a coordinating office for student health services; all versions have died in the Senate without a hearing.",
    "Having been eliminated at convention, he did not appear on the June 2026 primary ballot; the Republican primary for the seat was canceled.": "Having been eliminated at convention, he did not appear on the June 2026 primary ballot; the primary for the seat was canceled.",
    "Helped negotiate and voted for the 2021 bipartisan infrastructure law.": "Helped negotiate and voted for the 2021 Infrastructure Investment and Jobs Act.",
    "Her December 2025 appointment is temporary; she faces Republican (Chris Sloan) and Democratic (Mackenzie Miller) opponents in the November 2026 general election to retain the seat.": "Her December 2025 appointment is temporary; she faces Chris Sloan and Mackenzie Miller in the November 2026 general election to retain the seat.",
    "Her marquee “Fire Fauci Act” never advanced out of committee and drew only a small fraction of Republican co-sponsors; Dr. Anthony Fauci ultimately retired on his own terms in December 2022 rather than being removed.": "Her marquee “Fire Fauci Act” never advanced out of committee and drew few co-sponsors; Dr. Anthony Fauci ultimately retired on his own terms in December 2022 rather than being removed.",
    "House sponsor of H.C.R. 7 (2018), a concurrent resolution on environmental and economic stewardship that made Utah's Republican-led Legislature formally acknowledge a changing climate; signed March 20, 2018.": "House sponsor of H.C.R. 7 (2018), a concurrent resolution on environmental and economic stewardship that made Utah's Legislature formally acknowledge a changing climate; signed March 20, 2018.",
    "In November 2025 Brown and North Carolina AG Jeff Jackson launched a bipartisan AI task force with developers including OpenAI and Microsoft to build safeguards, with a focus on child safety.": "In November 2025 Brown and North Carolina AG Jeff Jackson launched a AI task force with developers including OpenAI and Microsoft to build safeguards, with a focus on child safety.",
    "Introduced the College for All Act multiple times. Never received a committee vote or floor action despite Democratic Senate majorities.": "Introduced the College for All Act multiple times. Never received a committee vote or floor action even when her side held the Senate majority.",
    "Kennedy made this pledge explicitly at a Jan 2026 Utah GOP convention. No prior federal voting record to verify, but his UT legislative record shows consistent votes against supplemental spending bills.": "Kennedy made this pledge explicitly at a Jan 2026 Utah convention. No prior federal voting record to verify, but his UT legislative record shows consistent votes against supplemental spending bills.",
    "Left the Republican Party in 2025 to join the Forward Party and arranged an open process to select his successor when he resigned.": "Left his party in 2025 to join the Forward Party and arranged an open process to select his successor when he resigned.",
    "Lost the 2022 UT-04 race to Republican Burgess Owens, receiving roughly 32% of the vote.": "Lost the 2022 UT-04 race to Burgess Owens, receiving roughly 32% of the vote.",
    "Lost the April 18, 2026 Utah County GOP convention to incumbent Brady Brammer (about 32% to 68%) but advanced to the June 23, 2026 Republican primary by gathering signatures.": "Lost the April 18, 2026 Utah County convention to incumbent Brady Brammer (about 32% to 68%) but advanced to the June 23, 2026 primary by gathering signatures.",
    "Lost the Davis County GOP convention endorsement to John Taylor but qualified for the June 23, 2026 Republican primary by gathering signatures.": "Lost the Davis County convention endorsement to John Taylor but qualified for the June 23, 2026 primary by gathering signatures.",
    "MTG filed motion to vacate against Speaker Mike Johnson in May 2024. It failed 359-43, with most Republicans and all Democrats voting against her. Exposed her political isolation.": "MTG filed motion to vacate against Speaker Mike Johnson in May 2024. It failed 359-43, with a large majority of the House voting against her. Exposed her political isolation.",
    "MTG was stripped of all House committee assignments in February 2021 after promoting QAnon content, Sandy Hook skepticism, and comments suggesting violence against Democrats online. 230 Republicans voted to remove her.": "MTG was stripped of all House committee assignments in February 2021 after promoting QAnon content, Sandy Hook skepticism, and comments suggesting violence against political opponents online. 230 members voted to remove her.",
    "Mosley challenged longtime incumbent Jim Dunnigan for the Taylorsville-area District 36 seat in 2026 but was eliminated at the Republican convention on April 18, 2026, and did not advance to the June primary.": "Mosley challenged longtime incumbent Jim Dunnigan for the Taylorsville-area District 36 seat in 2026 but was eliminated at the convention on April 18, 2026, and did not advance to the June primary.",
    "Multiple \"Infrastructure Weeks\" declared 2017-2020 without legislation. No infrastructure bill became law in Trump's first term. Biden signed bipartisan bill Nov 2021.": "Multiple \"Infrastructure Weeks\" declared 2017-2020 without legislation. No infrastructure bill became law in Trump's first term. Biden signed bill Nov 2021.",
    "Pledged to prioritize affordable child care; in late 2025 she backed an effort to extend the county's subsidized child-care program against majority-Republican budget cuts, a fight that remained unresolved.": "Pledged to prioritize affordable child care; in late 2025 she backed an effort to extend the county's subsidized child-care program against majority budget cuts, a fight that remained unresolved.",
    "Pledges to continue a bipartisan approach, \"working on both sides of the aisle to get common-sense, realistic policies done for the people.\"": "Pledges to keep working with colleagues of every view to get \"common-sense, realistic policies done for the people.\"",
    "Promised to work across the aisle on comprehensive immigration reform. No legislation introduced or co-sponsored as of 2025.": "Promised to work with colleagues of every view on comprehensive immigration reform. No legislation introduced or co-sponsored as of 2025.",
    "Proposed bipartisan immigration reform in 2006–2007 with a path to citizenship. The bill died in the Senate despite Bush's strong personal advocacy.": "Proposed immigration reform in 2006–2007 with a path to citizenship. The bill died in the Senate despite Bush's strong personal advocacy.",
    "Pursued the signature-gathering route to the primary but certified only 884 of the required 1,000 signatures and was listed as disqualified; Grant Pace became the active Republican for the seat.": "Pursued the signature-gathering route to the primary but certified only 884 of the required 1,000 signatures and was listed as disqualified; Grant Pace became the active candidate for the seat.",
    "Ran as the Democratic nominee for Utah's 3rd Congressional District in 2022 and 2024, losing both times in the heavily Republican district.": "Ran as the nominee for Utah's 3rd Congressional District in 2022 and 2024, losing both times in a district that has long favored the other side.",
    "Ran as the Republican for the open seat vacated by Randy Elliott, defeated unaffiliated candidate Michael Lambert, and was sworn in January 6, 2025.": "Ran for the open seat vacated by Randy Elliott, defeated unaffiliated candidate Michael Lambert, and was sworn in January 6, 2025.",
    "Ran for Utah's 4th Congressional District in 2022 and was defeated by incumbent Burgess Owens at the GOP convention.": "Ran for Utah's 4th Congressional District in 2022 and was defeated by incumbent Burgess Owens at the convention.",
    "Ran for the Iron County Commission in 2024 but lost the Republican primary to Ken Robinson by roughly a 2-to-1 margin.": "Ran for the Iron County Commission in 2024 but lost the primary to Ken Robinson by roughly a 2-to-1 margin.",
    "Rather than seek re-election to her House seat, Koford entered the 2026 Senate District 5 race and won the Republican convention nomination in April 2026.": "Rather than seek re-election to her House seat, Koford entered the 2026 Senate District 5 race and won the convention nomination in April 2026.",
    "Removed from all committees by House Democrats in 2021, she backed Kevin McCarthy for Speaker and in January 2023 was seated on the Oversight & Accountability and Homeland Security committees.": "Removed from all committees by a House vote in 2021, she backed Kevin McCarthy for Speaker and in January 2023 was seated on the Oversight & Accountability and Homeland Security committees.",
    "Replaced Mike Waltz (who left to become National Security Adviser) by winning the April 1, 2025 FL-6 special election ~57%–43% over Democrat Joshua Weil; sworn in April 2, 2025. (Corrects an earlier record that wrongly tied the seat to Matt Gaetz, who represented FL-1.)": "Replaced Mike Waltz (who left to become National Security Adviser) by winning the April 1, 2025 FL-6 special election ~57%–43% over Joshua Weil; sworn in April 2, 2025. (Corrects an earlier record that wrongly tied the seat to Matt Gaetz, who represented FL-1.)",
    "Resigned as House Speaker in November 2023 to run for Utah's open U.S. Senate seat; lost the 2024 Republican primary to John Curtis. He now serves as CEO of the Salt Lake City–Utah 2034 Olympic and Paralympic organizing committee.": "Resigned as House Speaker in November 2023 to run for Utah's open U.S. Senate seat; lost the 2024 primary to John Curtis. He now serves as CEO of the Salt Lake City–Utah 2034 Olympic and Paralympic organizing committee.",
    "Resigned as Speaker in November 2023 to seek Utah's open U.S. Senate seat but lost the 2024 Republican primary to John Curtis; he now leads the Salt Lake City–Utah 2034 Olympic and Paralympic organizing committee.": "Resigned as Speaker in November 2023 to seek Utah's open U.S. Senate seat but lost the 2024 primary to John Curtis; he now leads the Salt Lake City–Utah 2034 Olympic and Paralympic organizing committee.",
    "Riebe is the Senate's most consistent voice against diverting public education dollars to private-school scholarship programs, voting against voucher-expansion measures enacted by the Republican majority.": "Riebe is the Senate's most consistent voice against diverting public education dollars to private-school scholarship programs, voting against voucher-expansion measures enacted by the majority.",
    "Romero authored HB 200 strengthening protective orders and expanding victim services funding by $8M annually. Bipartisan passage. Praised by Utah Coalition Against Sexual Assault.": "Romero authored HB 200 strengthening protective orders and expanding victim services funding by $8M annually. passage. Praised by Utah Coalition Against Sexual Assault.",
    "Running for a second term representing District 23; faces a Democratic primary on June 23, 2026.": "Running for a second term representing District 23; faces a primary on June 23, 2026.",
    "S.1129 (116th), S.4204 (117th) — introduced but no committee markup or floor vote in any Congress. Lacked the 50 Democratic Senate votes needed even during 2021-2022 trifecta.": "S.1129 (116th), S.4204 (117th) — introduced but no committee markup or floor vote in any Congress. Lacked the 50 Senate votes needed even during 2021-2022 trifecta.",
    "Selected by the Salt Lake County Democratic Party after 13 rounds of ranked-choice voting to fill Arlyn Bradshaw's vacancy, and sworn in to a term running through January 2027.": "Selected by the Salt Lake County party after 13 rounds of ranked-choice voting to fill Arlyn Bradshaw's vacancy, and sworn in to a term running through January 2027.",
    "Selected by the local Republican caucus and sworn in on May 6, 2026 by House Speaker Mike Schultz to succeed Tyler Clancy, who resigned to become Utah's state homelessness coordinator.": "Selected by the local caucus and sworn in on May 6, 2026 by House Speaker Mike Schultz to succeed Tyler Clancy, who resigned to become Utah's state homelessness coordinator.",
    "Senate floor sponsor of HB 306 (2025), the Precious Metals Amendments, authorizing the state treasurer to procure a gold/silver-backed electronic payment system so vendors may opt to be paid in precious metals; passed both chambers with strong bipartisan support and signed into law in the 2025 session.": "Senate floor sponsor of HB 306 (2025), the Precious Metals Amendments, authorizing the state treasurer to procure a gold/silver-backed electronic payment system so vendors may opt to be paid in precious metals; passed both chambers with strong support and signed into law in the 2025 session.",
    "Signed Dec 21, 2018. Reduced mandatory minimums, expanded earned-time credits. Bipartisan 87-12 Senate vote. DOJ reports 3,100+ sentence reductions.": "Signed Dec 21, 2018. Reduced mandatory minimums, expanded earned-time credits. 87-12 Senate vote. DOJ reports 3,100+ sentence reductions.",
    "Signed bipartisan First Step Act in 2018, the most significant federal criminal justice reform in decades.": "Signed First Step Act in 2018, the most significant federal criminal justice reform in decades.",
    "Signed bipartisan education reform in January 2002, establishing federal testing standards and accountability measures.": "Signed education reform in January 2002, establishing federal testing standards and accountability measures.",
    "Signed the Bipartisan Safer Communities Act in June 2022, the first major federal gun legislation in nearly 30 years.": "Signed the Safer Communities Act gun-safety law in June 2022, the first major federal gun legislation in nearly 30 years.",
    "Sorenson sought the District 17 seat (Davis County) in the 2026 cycle but was eliminated at the Davis County Republican convention on April 18, 2026, and did not advance to the June primary.": "Sorenson sought the District 17 seat (Davis County) in the 2026 cycle but was eliminated at the Davis County convention on April 18, 2026, and did not advance to the June primary.",
    "Sought the District 64 nomination at the April 18, 2026 Utah County Republican convention but lost to Jackie Larson, roughly 38 percent to 62 percent, and was eliminated.": "Sought the District 64 nomination at the April 18, 2026 Utah County convention but lost to Jackie Larson, roughly 38 percent to 62 percent, and was eliminated.",
    "Sought the Republican nomination but was eliminated at the April 2026 convention and fell short of the signature threshold.": "Sought the nomination but was eliminated at the April 2026 convention and fell short of the signature threshold.",
    "Sought to unseat Rep. Ken Ivory but lost the June 2024 Republican primary, roughly 42 percent to 58 percent.": "Sought to unseat Rep. Ken Ivory but lost the June 2024 primary, roughly 42 percent to 58 percent.",
    "Sought to unseat incumbent Rep. Norm Thurston but was eliminated at the April 18, 2026 Utah County GOP convention, losing 54–8.": "Sought to unseat incumbent Rep. Norm Thurston but was eliminated at the April 18, 2026 Utah County convention, losing 54–8.",
    "Sponsored H.B. 248, strengthening legal protections for veterans; signed by the governor on March 25, 2025, with bipartisan co-sponsorship from members of both parties.": "Sponsored H.B. 248, strengthening legal protections for veterans; signed by the governor on March 25, 2025, with co-sponsorship from members of both parties.",
    "Sponsored HB 168 (2025), Artificial Intelligence in Education, to establish an AI-in-education task force. The bill received unanimous bipartisan support in every vote it faced but died at the end of the 45-day session. The policy goal carried forward into HB 273 (2026), which was enacted.": "Sponsored HB 168 (2025), Artificial Intelligence in Education, to establish an AI-in-education task force. The bill received unanimous support in every vote it faced but died at the end of the 45-day session. The policy goal carried forward into HB 273 (2026), which was enacted.",
    "Sponsored HB 557 (2025), proposing to replace the independent debate commission with a politically appointed committee; the bill was killed in House committee amid bipartisan criticism.": "Sponsored HB 557 (2025), proposing to replace the independent debate commission with a politically appointed committee; the bill was killed in House committee amid criticism.",
    "Sponsored SB114 (2025), Veteran Access to State Parks, seeking a 25% annual pass discount for honorably discharged Utah veterans; the bill failed when 14 Republican senators voted against the program.": "Sponsored SB114 (2025), Veteran Access to State Parks, seeking a 25% annual pass discount for honorably discharged Utah veterans; the bill failed when 14 senators voted against the program.",
    "Stevenson stated in a 2022 Davis County Republican Party meeting that he would pursue a feasibility study for FrontRunner extension to West City. No formal study has been commissioned or funded as of mid-2025.": "Stevenson stated in a 2022 Davis County party meeting that he would pursue a feasibility study for FrontRunner extension to West City. No formal study has been commissioned or funded as of mid-2025.",
    "Stewart worked across party lines on intelligence oversight including FISA transparency measures in 2021-2022.": "Stewart worked with colleagues of every view on intelligence oversight including FISA transparency measures in 2021-2022.",
    "Submitted a sworn declaration of candidacy for the District 64 Republican nomination through the convention route on January 2, 2026.": "Submitted a sworn declaration of candidacy for the District 64 nomination through the convention route on January 2, 2026.",
    "The most senior Republican on the Agriculture Committee and author of the 2014 Farm Bill, he campaigns on commodity programs, crop insurance, and conservation for Oklahoma farmers.": "A senior member of the Agriculture Committee and author of the 2014 Farm Bill, he campaigns on commodity programs, crop insurance, and conservation for Oklahoma farmers.",
    "Took on the minority-leader role for the council's Democratic caucus.": "Took on the council's minority-leader role.",
    "Vetoed Republican abortion restrictions as governor and campaigns to protect reproductive rights.": "Vetoed legislative abortion restrictions as governor and campaigns to protect reproductive rights.",
    "Voted No on H.R. 7888 (FISA Reauthorization Act 2024). One of 19 House Republicans to oppose. Floor speech cited 4th Amendment concerns. Confirmed Clerk.house.gov vote #178 (Apr 2024).": "Voted No on H.R. 7888 (FISA Reauthorization Act 2024). One of 19 House members to oppose. Floor speech cited 4th Amendment concerns. Confirmed Clerk.house.gov vote #178 (Apr 2024).",
    "Voted against FISA reauthorization and against warrantless data collection provisions. One of few Republicans to break with leadership on this.": "Voted against FISA reauthorization and against warrantless data collection provisions. One of few members to break with leadership on this.",
    "Voted against the bipartisan Infrastructure Investment and Jobs Act (2021), which funded Utah roads, water, and broadband despite campaign pledges to prioritize infrastructure.": "Voted against the Infrastructure Investment and Jobs Act (2021), which funded Utah roads, water, and broadband despite campaign pledges to prioritize infrastructure.",
    "Won the April 2026 Utah Republican convention on the first ballot with roughly 73% of delegates, defeating former legislator John Knotwell and Chris Sloan.": "Won the April 2026 Utah state convention on the first ballot with roughly 73% of delegates, defeating former legislator John Knotwell and Chris Sloan.",
    "Won the Davis County Republican Convention on April 18, 2026 with about 85 percent of the delegate vote and also qualified by signature, advancing to the June 2026 primary.": "Won the Davis County convention on April 18, 2026 with about 85 percent of the delegate vote and also qualified by signature, advancing to the June 2026 primary.",
    "Would have faced delegates at the April 18, 2026 Utah County Republican convention, but her withdrawal removed her from the contest.": "Would have faced delegates at the April 18, 2026 Utah County convention, but her withdrawal removed her from the contest."
  };
  window.PDX_PROMISE_WORDING_FIX = PDX_PROMISE_WORDING_FIX;
  function _pdxFixPromiseText(s) {
    if (typeof s !== "string") return s;
    return Object.prototype.hasOwnProperty.call(PDX_PROMISE_WORDING_FIX, s)
      ? PDX_PROMISE_WORDING_FIX[s] : s;
  }
  function _pdxFixPromiseList(arr) {
    if (!Array.isArray(arr)) return;
    for (var i = 0; i < arr.length; i++) {
      var p = arr[i];
      if (!p || typeof p !== "object") continue;
      if (typeof p.title === "string") p.title = _pdxFixPromiseText(p.title);
      if (typeof p.detail === "string") p.detail = _pdxFixPromiseText(p.detail);
    }
  }
  function _pdxFixPromiseWording(obj) {
    try {
      if (!obj) return obj;
      _pdxFixPromiseList(obj.promises);
      if (Array.isArray(obj.sections)) {
        for (var i = 0; i < obj.sections.length; i++) {
          if (obj.sections[i]) _pdxFixPromiseList(obj.sections[i].promises);
        }
      }
    } catch (e) {}
    return obj;
  }
  window._pdxFixPromiseWording = _pdxFixPromiseWording;
  try {
    if (window.CMP_DATA) {
      for (var _pdxCmpId in window.CMP_DATA) {
        if (Object.prototype.hasOwnProperty.call(window.CMP_DATA, _pdxCmpId)) {
          _pdxFixPromiseWording(window.CMP_DATA[_pdxCmpId]);
        }
      }
    }
  } catch (e) {}


  // ══════════════════════════════════════════════════════════════════════════
  // FAST FIRST LOAD — lightweight directory index + lazy full profiles
  // ──────────────────────────────────────────────────────────────────────────
  // The page used to block on db.collection("politicians").get() — every full
  // document (promises, voting records, Spotlight, detailed positions, …) had to
  // arrive before the first meaningful render. On mobile that meant a long blank
  // wait while megabytes of data the visitor doesn't need yet downloaded.
  //
  // Instead we now fetch only a LIGHTWEIGHT INDEX first: just the fields the
  // cards, filtering, search and "Best Match" need (name, photo, office,
  // district, scores, party, key issues, stances…). This uses the Firestore REST
  // API's field mask, which the compat client SDK can't do, so the payload is a
  // fraction of the size. The full document for any one politician is fetched on
  // demand — only when their medium modal or full profile is opened — and cached
  // in memory so the second open is instant. If anything about the lightweight
  // path fails, we transparently fall back to the original full-collection load,
  // so the page can never end up worse off than before.
  // ══════════════════════════════════════════════════════════════════════════

  // Ids whose FULL document is already in PROFILES (vs. just the lite stub), and
  // in-flight lazy fetches keyed by id so concurrent opens share one request.
  window._pdxFullIds = window._pdxFullIds || new Set();
  window._pdxFullPending = window._pdxFullPending || {};

  // The only fields pulled in the first (lightweight) pass. Everything heavy
  // (promises, sections/voting_record, spotlight, detailed positions, news…) is
  // deliberately omitted and lazy-loaded per profile. Requesting a field a given
  // document doesn't have is harmless — the mask simply omits it.
  var _PDX_LIGHT_FIELDS = [
    'name','office','district','state','party','score','kept','broken','pending',
    'tier','rank','icon','iconBg','iconBorder','photo','bio','issues','keyIssues',
    'stances','quote','tagline','summary','termStart','termEnd','accountability',
    'status','profileStatus','depth','color','candidate','incumbent','updatedAt'
  ];

  // Convert one Firestore REST "typed value" into a plain JS value.
  function _pdxRestVal(v) {
    if (v == null) return null;
    if ('stringValue' in v) return v.stringValue;
    if ('integerValue' in v) { var n = parseInt(v.integerValue, 10); return isNaN(n) ? v.integerValue : n; }
    if ('doubleValue' in v) return v.doubleValue;
    if ('booleanValue' in v) return v.booleanValue;
    if ('nullValue' in v) return null;
    if ('timestampValue' in v) return v.timestampValue;
    if ('mapValue' in v) {
      var o = {}, f = (v.mapValue && v.mapValue.fields) || {};
      for (var k in f) o[k] = _pdxRestVal(f[k]);
      return o;
    }
    if ('arrayValue' in v) return ((v.arrayValue && v.arrayValue.values) || []).map(_pdxRestVal);
    if ('geoPointValue' in v) return v.geoPointValue;
    if ('referenceValue' in v) return v.referenceValue;
    return null;
  }

  // Resolve an auth token the same way the client SDK would, so the REST call is
  // authorized identically to the old .get() (which waited for anonymous sign-in
  // before issuing the read). We wait for the FIRST signed-in user — anonymous or
  // real — rather than the first null state, then read its ID token. A safety
  // timeout means we never block the page indefinitely; on timeout we fall
  // through with no token (works if the collection is publicly readable, and the
  // full-collection fallback covers the case where it isn't).
  function _pdxAuthToken() {
    return new Promise(function (resolve) {
      var done = false;
      function fin(t) { if (!done) { done = true; resolve(t || null); } }
      try {
        if (auth.currentUser) { auth.currentUser.getIdToken().then(fin, function () { fin(null); }); return; }
        var unsub = auth.onAuthStateChanged(function (u) {
          if (u) { try { unsub(); } catch (e) {} u.getIdToken().then(fin, function () { fin(null); }); }
        });
        setTimeout(function () { fin(null); }, 5000);
      } catch (e) { fin(null); }
    });
  }

  function _pdxIndexUrl(pageToken) {
    var base = 'https://firestore.googleapis.com/v1/projects/' +
      firebaseConfig.projectId + '/databases/(default)/documents/politicians';
    var params = ['pageSize=300', 'key=' + encodeURIComponent(firebaseConfig.apiKey)];
    _PDX_LIGHT_FIELDS.forEach(function (f) { params.push('mask.fieldPaths=' + encodeURIComponent(f)); });
    if (pageToken) params.push('pageToken=' + encodeURIComponent(pageToken));
    return base + '?' + params.join('&');
  }

  // ══════════════════════════════════════════════════════════════════════════
  // THE HOMEPAGE'S PATCH IS NOT A DEPENDENCY OF THIS FILE
  // ──────────────────────────────────────────────────────────────────────────
  // index.html, person.html, issue.html and me.html each open with the same
  // block: it replaces document.addEventListener so DOMContentLoaded listeners
  // can be held back until Firestore answers, keeps the real function in the
  // bare global `_originalAddEventListener`, and releases the queue through
  // `_checkAndTrigger`. This file read both by name.
  //
  // Those are BARE reads, not window properties, so on a shell that loads
  // firebase-boot.js without that block they are ReferenceErrors, and one of
  // them was thrown at top level. /evidence is that shell: the throw landed
  // above auth.onAuthStateChanged, so the document never signed in
  // anonymously, _pdxLoadDirectoryIndex() was never kicked, and the Evidence
  // Locker was left waiting on a roster nothing had asked for.
  //
  // So the dependency inverts and this file fails closed. Both helpers resolve
  // the homepage's function at CALL time and do the honest thing without it:
  //
  //  · _pdxAtDomReady falls back to document's own addEventListener, which on
  //    an unpatched shell IS the undeferred one this call wants. It also runs
  //    the callback straight away when readyState is already past 'loading',
  //    because a deferred script that lands after DOMContentLoaded would
  //    otherwise register for an event that has been and gone.
  //  · _pdxReleaseDeferred does nothing when there is no queue to release,
  //    which is the correct answer on a document that never deferred anything
  //    — rather than throwing midway through a roster callback and leaving the
  //    rest of it, _pdxRenderRosterStatus() included, unrun.
  //
  // A shell that DOES install the block is unaffected: the typeof check finds
  // the real function and the deferred gate works exactly as it always did.
  // ══════════════════════════════════════════════════════════════════════════
  function _pdxAtDomReady(fn) {
    try {
      if (document.readyState && document.readyState !== 'loading') { fn(); return; }
      var ael = (typeof _originalAddEventListener === 'function')
        ? _originalAddEventListener : document.addEventListener;
      ael.call(document, 'DOMContentLoaded', fn);
    } catch (e) {
      try { fn(); } catch (e2) {}
    }
  }
  function _pdxReleaseDeferred() {
    try {
      if (typeof _checkAndTrigger === 'function') _checkAndTrigger();
    } catch (e) {
      console.error('Deferred DOMContentLoaded release failed:', e && e.message);
    }
  }

  // ══════════════════════════════════════════════════════════════════════════
  // READ BUDGET — the roster index is cached in this browser, and a quota or
  // outage answer never turns into a second, bigger read.
  // ──────────────────────────────────────────────────────────────────────────
  // Firestore bills one read per document returned, and the field mask above
  // only shrinks the bytes, not the bill. This index used to be re-read in full
  // on every page view of every page that loads this file, with nothing kept
  // between views, and when that read failed the code fell back to reading the
  // whole collection again through the SDK. So a quota answer (HTTP 429) was
  // met with a bigger read, and each page view cost the roster size twice.
  //
  // Now:
  //  · A successful index is kept in IndexedDB for _PDX_INDEX_TTL_MS. A page view
  //    inside that window reads zero documents. The cache only ever holds what
  //    Firestore answered; it is never edited, merged or seeded from bundled
  //    data, and it is dropped on its own once it ages out.
  //  · When the live read fails with a quota or server answer (429 / 5xx) or
  //    dies half way through the pages, the last good cache is used if there is
  //    one (marked stale in the console), and the existing "Couldn’t load the
  //    roster · Retry" line shows if there is not. The full-collection fallback
  //    is kept for the other failures it was written for (a blocked or
  //    unauthorised REST call) and is skipped for these.
  //  · Open the page with ?nocache=1 to skip the cache for one view.
  //  · BEFORE any of that, the page asks /api/roster-index for the DAILY SNAPSHOT
  //    of this same lightweight index (netlify/functions/roster-snapshot-cron.mts
  //    reads Firestore once a day, on the server, and keeps the answer as one
  //    file). A good snapshot costs zero Firestore reads and is HTTP-cached. The
  //    order is: snapshot, then the browser's saved copy while it is fresh, then
  //    Firestore itself. A missing, empty, malformed or more-than-3-days-old
  //    snapshot (for example before FIREBASE_SERVICE_ACCOUNT is set in Netlify)
  //    is simply skipped, so the page behaves exactly as it did without it.
  //
  // IndexedDB can be missing (private windows, blocked storage). Every call here
  // is wrapped so that case behaves exactly like a cache miss.
  // ══════════════════════════════════════════════════════════════════════════
  var _PDX_INDEX_TTL_MS = 30 * 60 * 1000;
  var _PDX_IDB_NAME = 'pdx-roster-cache', _PDX_IDB_STORE = 'kv', _PDX_IDB_KEY = 'politicians-lite-v1';
  function _pdxIdb() {
    return new Promise(function (resolve, reject) {
      try {
        if (typeof indexedDB === 'undefined' || !indexedDB) { reject(new Error('no indexedDB')); return; }
        var rq = indexedDB.open(_PDX_IDB_NAME, 1);
        rq.onupgradeneeded = function () { try { rq.result.createObjectStore(_PDX_IDB_STORE); } catch (e) {} };
        rq.onsuccess = function () { resolve(rq.result); };
        rq.onerror = function () { reject(rq.error || new Error('idb open failed')); };
        rq.onblocked = function () { reject(new Error('idb blocked')); };
      } catch (e) { reject(e); }
    });
  }
  function _pdxCacheGet() {
    return _pdxIdb().then(function (idb) {
      return new Promise(function (resolve) {
        try {
          var rq = idb.transaction(_PDX_IDB_STORE, 'readonly').objectStore(_PDX_IDB_STORE).get(_PDX_IDB_KEY);
          rq.onsuccess = function () {
            var v = rq.result;
            resolve(v && v.docs && typeof v.t === 'number' && v.n > 0 ? v : null);
            try { idb.close(); } catch (e) {}
          };
          rq.onerror = function () { resolve(null); try { idb.close(); } catch (e) {} };
        } catch (e) { resolve(null); }
      });
    }).catch(function () { return null; });
  }
  function _pdxCachePut(docs, n, t) {
    _pdxIdb().then(function (idb) {
      try {
        var tx = idb.transaction(_PDX_IDB_STORE, 'readwrite');
        tx.objectStore(_PDX_IDB_STORE).put({ t: typeof t === 'number' ? t : Date.now(), n: n, docs: docs }, _PDX_IDB_KEY);
        tx.oncomplete = tx.onerror = tx.onabort = function () { try { idb.close(); } catch (e) {} };
      } catch (e) { try { idb.close(); } catch (e2) {} }
    }).catch(function () {});
  }
  function _pdxNoCacheAsked() {
    try { return /[?&]nocache=1(&|$)/.test(location.search); } catch (e) { return false; }
  }

  // ── Two different people named Stephen Miller ────────────────────────────
  // stephen_miller is the White House official. The Firestore document stored
  // under that id recorded the Utah House District 41 candidate, who is now
  // stephen_miller_ut. Every live source (daily snapshot, browser cache, REST
  // and SDK reads) passes through this mapping.
  function _pdxIsLegacyUtahMiller(id, obj) {
    return id === 'stephen_miller' && !!obj && /^(utah|ut)$/i.test(String(obj.state || '').trim());
  }
  function _pdxLivePid(id, obj) {
    return _pdxIsLegacyUtahMiller(id, obj) ? 'stephen_miller_ut' : id;
  }
  function _pdxSplitLiveDocs(docs) {
    if (!docs || !_pdxIsLegacyUtahMiller('stephen_miller', docs.stephen_miller)) return docs;
    var out = {};
    var hasNew = Object.prototype.hasOwnProperty.call(docs, 'stephen_miller_ut');
    Object.keys(docs).forEach(function (id) {
      if (id === 'stephen_miller') {
        if (!hasNew) out.stephen_miller_ut = docs[id];
      } else out[id] = docs[id];
    });
    return out;
  }
  window.PDXLiveRosterPid = _pdxLivePid;
  window.PDXSplitLiveRoster = _pdxSplitLiveDocs;

  // Ids the index says exist. A document the index did not list does not exist,
  // so asking for it one by one would be a billed read that can only answer
  // "not found". _pdxEnsureFullProfile consults this (only once a complete index
  // has loaded) before it spends a read.
  window._pdxIndexIds = window._pdxIndexIds || null;

  // Put one lite record into PROFILES. A full document that already landed (a
  // person file opened while this index was still paging) is never replaced by
  // its lite stub: that file has painted off the full record and must stay on it.
  function _pdxApplyLite(id, obj) {
    if (window._pdxFullIds.has(id) && PROFILES[id]) return;
    obj.__lite = true;
    PROFILES[id] = _pdxFixPhoto(id, obj);
  }
  function _pdxIndexDone(count, how) {
    console.log('📥 Loaded lightweight politician index (' + how + '). Count:', count);
    window._pdxRosterState = 'done';
    _pdxRenderRosterStatus();
    _firestoreLoaded = true;
    _pdxReleaseDeferred();
  }
  // The error a REST page throws, carrying its HTTP status.
  function _pdxHttpErr(status) { var e = new Error('HTTP ' + status); e.status = status; return e; }
  // Quota or server trouble: reading more, or reading it all again, cannot help.
  function _pdxIsQuotaOrOutage(err) {
    var st = err && err.status;
    return st === 429 || (typeof st === 'number' && st >= 500) || !!(err && err.midPages);
  }

  // Fetch the lightweight index (paginated). Populates PROFILES with lite stubs
  // (flagged __lite) and flips _firestoreLoaded as soon as it's all in.
  // The daily snapshot (see READ BUDGET above). Resolves to { docs, n, t } or
  // null; never rejects and never waits longer than _PDX_SNAPSHOT_WAIT_MS.
  var _PDX_SNAPSHOT_URL = '/api/roster-index';
  var _PDX_SNAPSHOT_MAX_AGE_MS = 72 * 3600 * 1000;
  var _PDX_SNAPSHOT_WAIT_MS = 6000;
  function _pdxFetchSnapshot() {
    return new Promise(function (resolve) {
      var done = false;
      function fin(v) { if (!done) { done = true; resolve(v || null); } }
      try {
        if (typeof fetch !== 'function') { fin(null); return; }
        setTimeout(function () { fin(null); }, _PDX_SNAPSHOT_WAIT_MS);
        fetch(_PDX_SNAPSHOT_URL, _pdxNoCacheAsked() ? { cache: 'reload' } : {}).then(function (r) {
          if (!r.ok) throw new Error('HTTP ' + r.status);
          return r.json();
        }).then(function (s) {
          var t = s && Date.parse(s.asOf);
          var n = s && s.docs && typeof s.docs === 'object' ? Object.keys(s.docs).length : 0;
          if (!s || s.v !== 1 || !n || s.count !== n || !isFinite(t)) throw new Error('not a usable snapshot');
          if (Date.now() - t > _PDX_SNAPSHOT_MAX_AGE_MS || t > Date.now() + 86400000) throw new Error('snapshot is out of date');
          fin({ docs: s.docs, n: n, t: t });
        }).catch(function (e) {
          console.log('ℹ️ Roster snapshot not used (' + (e && e.message) + ').');
          fin(null);
        });
      } catch (e) { fin(null); }
    });
  }

  function _pdxLoadDirectoryIndex() {
    window._pdxRosterState = 'loading';
    _pdxRenderRosterStatus();
    _pdxFetchSnapshot().then(function (snap) {
      if (!snap) { _pdxLoadIndexFromCacheOrServer(); return; }
      var ids = {}, c = 0;
      // A pristine copy for the saved cache, before PROFILES adds its flags.
      var snapDocs = _pdxSplitLiveDocs(snap.docs);
      var raw = JSON.parse(JSON.stringify(snapDocs));
      Object.keys(snapDocs).forEach(function (id) { ids[id] = 1; _pdxApplyLite(id, snapDocs[id]); c++; });
      window._pdxIndexIds = ids;
      // Keep it in this browser too, stamped with the snapshot's own time, so a
      // later outage still has a saved copy to fall back on.
      _pdxCachePut(raw, c, snap.t);
      _pdxIndexDone(c, 'daily snapshot from ' + Math.round((Date.now() - snap.t) / 3600000) + ' h ago, 0 reads');
    });
  }

  function _pdxLoadIndexFromCacheOrServer() {
    var cachedP = _pdxNoCacheAsked() ? Promise.resolve(null) : _pdxCacheGet();
    cachedP.then(function (cached) {
      if (cached && (Date.now() - cached.t) < _PDX_INDEX_TTL_MS && cached.t <= Date.now() + 60000) {
        var ids = {}, c = 0;
        cached.docs = _pdxSplitLiveDocs(cached.docs);
        Object.keys(cached.docs).forEach(function (id) { ids[id] = 1; _pdxApplyLite(id, cached.docs[id]); c++; });
        window._pdxIndexIds = ids;
        _pdxIndexDone(c, 'cached ' + Math.round((Date.now() - cached.t) / 60000) + ' min ago, 0 reads');
        return;
      }
      return _pdxLoadIndexFromServer(cached);
    });
  }

  function _pdxLoadIndexFromServer(stale) {
    return _pdxAuthToken().then(function (tok) {
      var headers = tok ? { Authorization: 'Bearer ' + tok } : {};
      var count = 0, pages = 0, raw = {}, legacyUtah = false;
      function page(token) {
        return fetch(_pdxIndexUrl(token), { headers: headers }).then(function (r) {
          if (!r.ok) throw _pdxHttpErr(r.status);
          return r.json();
        }).then(function (data) {
          pages++;
          (data.documents || []).forEach(function (doc) {
            var id = doc.name.split('/').pop();
            var fields = doc.fields || {};
            var obj = {};
            for (var k in fields) obj[k] = _pdxRestVal(fields[k]);
            // Keep a pristine copy for the cache before PROFILES adds its flags.
            var live = (id === 'stephen_miller' && _pdxIsLegacyUtahMiller(id, obj)) ? 'stephen_miller_ut' : id;
            if (live !== id) {
              if (Object.prototype.hasOwnProperty.call(raw, live)) return;
              legacyUtah = true;
            } else if (id === 'stephen_miller_ut' && legacyUtah) {
              // An explicit document under the new id outranks the legacy one.
              raw[id] = JSON.parse(JSON.stringify(obj));
              if (!window._pdxFullIds.has(id) || !PROFILES[id]) {
                obj.__lite = true;
                PROFILES[id] = _pdxFixPhoto(id, obj);
              }
              legacyUtah = false;
              return;
            }
            raw[live] = JSON.parse(JSON.stringify(obj));
            _pdxApplyLite(live, obj);
            count++;
          });
          if (data.nextPageToken) return page(data.nextPageToken).catch(function (e) {
            // Some pages were already read and billed. Do not start over.
            if (e && typeof e === 'object') e.midPages = true;
            throw e;
          });
        });
      }
      return page(null).then(function () {
        if (count === 0) throw new Error('empty index');
        var ids = {}; Object.keys(raw).forEach(function (id) { ids[id] = 1; });
        window._pdxIndexIds = ids;
        _pdxCachePut(raw, count);
        _pdxIndexDone(count, 'live, ' + pages + ' page' + (pages === 1 ? '' : 's'));
      });
    }).catch(function (err) {
      if (_pdxIsQuotaOrOutage(err)) {
        window._pdxQuotaHit = true;
        if (stale && stale.docs) {
          var ids = {}, c = 0;
          stale.docs = _pdxSplitLiveDocs(stale.docs);
          Object.keys(stale.docs).forEach(function (id) { ids[id] = 1; _pdxApplyLite(id, stale.docs[id]); c++; });
          window._pdxIndexIds = ids;
          console.warn('⚠️ Roster read failed (' + (err && err.message) + '); using the saved copy from ' +
            Math.round((Date.now() - stale.t) / 60000) + ' min ago. No fallback read.');
          _pdxIndexDone(c, 'stale');
          return;
        }
        console.warn('⚠️ Roster read failed (' + (err && err.message) + '); not retrying with a full read.');
        window._pdxRosterState = 'error'; _pdxRenderRosterStatus();
        _firestoreLoaded = true; _pdxReleaseDeferred();
        return;
      }
      console.warn('⚠️ Lightweight index unavailable, falling back to full load:', err && err.message);
      _pdxLoadFullCollection();
    });
  }

  // Fallback: the original behavior — fetch the entire collection via the client
  // SDK. Every doc that arrives this way is already complete, so it's marked full
  // and never lazy-fetched again.
  function _pdxLoadFullCollection() {
    if (typeof db === 'undefined' || !db.collection) {
      window._pdxRosterState = 'error'; _pdxRenderRosterStatus();
      _firestoreLoaded = true; _pdxReleaseDeferred();
      return;
    }
    db.collection('politicians').get().then(function (querySnapshot) {
      console.log('📥 Fetched full politicians collection (fallback). Count:', querySnapshot.size);
      var liveDocs = {};
      querySnapshot.forEach(function (doc) { liveDocs[doc.id] = doc.data(); });
      liveDocs = _pdxSplitLiveDocs(liveDocs);
      Object.keys(liveDocs).forEach(function (id) {
        PROFILES[id] = _pdxFixPhoto(id, liveDocs[id]);
        window._pdxFullIds.add(id);
      });
      window._pdxRosterState = 'done'; _pdxRenderRosterStatus();
      _firestoreLoaded = true;
      _pdxReleaseDeferred();
    }).catch(function (error) {
      console.error('❌ Error loading politicians from Firestore:', error);
      window._pdxRosterState = 'error'; _pdxRenderRosterStatus();
      _firestoreLoaded = true;
      _pdxReleaseDeferred();
    });
  }

  // Lazy-load (and cache) the FULL document for one politician. Returns a promise
  // that resolves to the full profile object. Safe to call repeatedly: already-
  // full ids resolve immediately, concurrent calls share one request, and a
  // failed fetch resolves to whatever (stub) data we already have so the caller
  // never dead-ends.
  window._pdxEnsureFullProfile = function (id) {
    if (!id) return Promise.resolve(null);
    if (window._pdxFullIds.has(id)) return Promise.resolve(PROFILES[id] || null);
    if (window._pdxFullPending[id]) return window._pdxFullPending[id];
    if (typeof db === 'undefined' || !db.collection) {
      window._pdxFullIds.add(id);
      return Promise.resolve(PROFILES[id] || null);
    }
    // READ BUDGET (see the note above _pdxLoadDirectoryIndex). Two cases where a
    // billed read cannot change the answer, so none is made:
    //  · a quota or outage answer was already seen on this page: reading one more
    //    document would fail the same way, so hand back the lite stub as a failed
    //    fetch does, and leave the id open for a later try;
    //  · a complete index loaded and does not list this id: the document does not
    //    exist, which is exactly what the read below would conclude, so take the
    //    same "not found" exit without asking.
    if (window._pdxQuotaHit) return Promise.resolve(PROFILES[id] || null);
    if (window._pdxIndexIds && !window._pdxIndexIds[id]) {
      window._pdxFullIds.add(id);
      if (typeof window.PDXDataChanged === 'function') window.PDXDataChanged();
      return Promise.resolve(PROFILES[id] || null);
    }
    var col = db.collection('politicians');
    var read = col.doc(id).get();
    if (id === 'stephen_miller_ut') {
      // Before the stored Utah document is moved, it is still filed under the
      // legacy id. The explicit document under the new id always wins.
      read = read.then(function (doc) {
        if (doc.exists) return doc;
        return col.doc('stephen_miller').get().then(function (old) {
          if (old.exists && !_pdxIsLegacyUtahMiller('stephen_miller', old.data())) {
            return { exists: false, data: function () { return null; } };
          }
          return old;
        });
      });
    } else if (id === 'stephen_miller') {
      read = read.then(function (doc) {
        if (doc.exists && _pdxIsLegacyUtahMiller(id, doc.data())) {
          return { exists: false, data: function () { return null; } };
        }
        return doc;
      });
    }
    var pr = read.then(function (doc) {
      if (doc.exists) {
        var full = doc.data() || {};
        var merged = Object.assign({}, PROFILES[id] || {}, full);
        delete merged.__lite;
        // Mirror the issues normalization done for the bulk load so renderers
        // that expect p.issues to be an array never crash.
        var rawIssues = merged.issues || merged.keyIssues || [];
        if (!Array.isArray(rawIssues)) {
          merged.issues = (typeof rawIssues === 'string')
            ? rawIssues.split(',').map(function (s) { return s.trim(); }).filter(Boolean)
            : [];
        } else {
          merged.issues = rawIssues;
        }
        PROFILES[id] = _pdxFixPhoto(id, merged);
        if (typeof CMP_DATA !== 'undefined') {
          // A RETIRED ID MAY NOT BECOME A ROSTER ENTRY.
          //
          // This line is where one Scott Chew became two. `scott_chew` has no
          // cmp-data.js record — it is the slug of chew_h68's display name, and
          // PDX_PROFILE_ALIAS has said so the whole time. But it DOES have a
          // Firestore document, so the first surface to lazy-load it (the
          // Evidence Locker warms every Utah legislator it finds in PROFILES)
          // landed here, found no CMP_DATA entry, and created one. From that
          // moment the retired key was in the roster itself, and every
          // Object.keys(CMP_DATA) list in the app — the browse grid, the compare
          // add-column, the state filter, My Team, the ballot breakdown — was
          // correctly rendering what it had been handed: a second officeholder
          // for Utah House District 68.
          //
          // So the roster stays closed to ids the app has already ruled are
          // addresses. The document is NOT discarded: PROFILES[id] above still
          // holds it, /p/scott_chew still opens chew_h68's file, and every read
          // that goes through PDXProfilePid still finds it. What it can no longer
          // do is enter the roster and be counted as a person.
          //
          // Updating an id that IS already in CMP_DATA is untouched — that branch
          // is a live roster record receiving its own full document, which is the
          // whole point of this function.
          // A blank never overwrites a curated field; see _pdxMergeRosterRecord.
          if (CMP_DATA[id]) {
            if (typeof _pdxMergeRosterRecord === 'function') _pdxMergeRosterRecord(CMP_DATA[id], full);
            else Object.assign(CMP_DATA[id], full);
          } else if (!(typeof window.PDXRetiredPid === 'function' && window.PDXRetiredPid(id))) {
            CMP_DATA[id] = merged;
          }
        }
      }
      window._pdxFullIds.add(id);
      delete window._pdxFullPending[id];
      // Newly arrived depth invalidates the memoized search text. It used to
      // invalidate window._acctMatchCacheBust too — the memo behind the retired
      // Accountability of Truth composite, which ranked the browse roster. That
      // memo and its buster are gone; see alignment-tool.js.
      if (typeof window._pdxClearHayCache === 'function') window._pdxClearHayCache();
      // …and every derived read of this profile. One of the two places the data
      // under the scoring lanes can actually change; see THE DERIVATION EPOCH in
      // stance-helpers.js. Bumped even when the doc did not exist, because
      // _pdxFullIds just changed and a caller may branch on it.
      if (typeof window.PDXDataChanged === 'function') window.PDXDataChanged();
      return PROFILES[id] || null;
    }).catch(function (e) {
      delete window._pdxFullPending[id];
      if (e && e.code === 'resource-exhausted') window._pdxQuotaHit = true;
      console.warn('Lazy profile load failed for', id, e && e.message);
      return PROFILES[id] || null; // fall back to the lite stub
    });
    window._pdxFullPending[id] = pr;
    return pr;
  };

  // ── Roster loading / error status pill ───────────────────────────────────
  // A small, unobtrusive status line. Driven entirely by this loader (not by any
  // section renderer) so it's reliable regardless of which grids exist yet. It
  // renders lazily once <body> is available; the loader and the real
  // DOMContentLoaded both call the renderer, whichever wins.
  window._pdxRosterState = 'loading';
  // One exception to the pill, and it is about honesty rather than polish. A
  // judge file is served entirely from judicial-data.js, which ships with the
  // page: nothing on /p/<a judge> is waiting on the legislator roster, so a
  // "Loading the latest roster…" spinner over it is a promise of a record that
  // is never coming. Worse, it reads as though the file is half-built and the
  // missing half is a voting history — the exact inference the whole judicial
  // surface exists to prevent. So the loading pill is suppressed while a
  // judicial pid is open. The error pill is NOT: "couldn't load the roster" is
  // a true report about the rest of the app, and its Retry button still works.
  function _pdxJudicialFileOpen() {
    try {
      var pid = '';
      var m = String(location.pathname || '').match(/^\/p\/([^\/?#]+)/);
      if (m) pid = decodeURIComponent(m[1]);
      if (!pid) pid = String(window._pdxCurrentProfileId || '');
      if (!pid) return false;
      var J = window.PDXJudicial;
      if (J && typeof J.isJudge === 'function') return !!J.isJudge(pid);
      var raw = window.PDX_JUDICIAL && window.PDX_JUDICIAL.JUDGES;
      return !!(raw && raw[pid]);
    } catch (e) { return false; }
  }
  // THE LOADING PILL IS BOUNDED. It is a fixed, bottom-centre overlay at
  // z-index 9000, so for as long as it is up it sits on top of whatever the
  // reader has scrolled to. That was a fair trade while the front page's own
  // content waited on this roster: the spinner explained the wait. It stopped
  // being fair when the homepage stopped waiting — the ballot band and the issue
  // strip are static markup and paint from the shell, so a reader looking at
  // either of them is not waiting for anything the pill describes, and a slow or
  // stalled directory fetch left a spinner parked over content that had already
  // arrived. So the spinner now retires itself after a grace period.
  //
  // WHAT IS NOT BOUNDED, DELIBERATELY. The ERROR pill. "Couldn't load the
  // roster" is a true report about the rest of the app and it carries the Retry
  // button, so it stays until the roster loads or the reader acts. Retiring the
  // spinner does not cancel, fail or alter the load either — nothing about
  // _pdxRosterState changes here, so whichever way the fetch resolves still
  // repaints normally. This only stops the WAITING from being shown forever.
  var ROSTER_PILL_MS = 6000;
  var _rosterPillTimer = null;
  var _rosterPillRetired = false;
  function _pdxRenderRosterStatus() {
    if (!document || !document.body) return;
    var el = document.getElementById('pdx-roster-status');
    var st = window._pdxRosterState;
    if (st === 'loading' && _pdxJudicialFileOpen()) {
      if (el && el.parentNode) el.parentNode.removeChild(el);
      return;
    }
    // Nor on the person document. The file there waits on its own spinner and
    // then paints once; a "Loading the latest roster…" overlay on top of that
    // wait was half of the flash readers saw before the correct profile settled.
    // The error pill still shows, for the same reason as above.
    if (st === 'loading' && window.__PDX_PERSON_DOC === true) {
      if (el && el.parentNode) el.parentNode.removeChild(el);
      return;
    }
    // Two different reasons to take the spinner down, kept as two checks: the
    // one above is "this reader is not waiting on the roster at all", and this
    // one is "they were, and it has been long enough that saying so is no longer
    // information".
    if (st === 'loading' && _rosterPillRetired) {
      if (el && el.parentNode) el.parentNode.removeChild(el);
      return;
    }
    if (st === 'loading') {
      if (!el) {
        el = document.createElement('div');
        el.id = 'pdx-roster-status';
        document.body.appendChild(el);
      }
      el.className = 'pdx-roster-status';
      el.innerHTML = '<span class="pdx-roster-spin" aria-hidden="true"></span>' +
        '<span>Loading the latest roster…</span>';
      if (_rosterPillTimer === null) {
        _rosterPillTimer = setTimeout(function () {
          _rosterPillTimer = null;
          _rosterPillRetired = true;
          if (window._pdxRosterState === 'loading') _pdxRenderRosterStatus();
        }, ROSTER_PILL_MS);
      }
    } else if (st === 'error') {
      if (!el) {
        el = document.createElement('div');
        el.id = 'pdx-roster-status';
        document.body.appendChild(el);
      }
      el.className = 'pdx-roster-status is-error';
      el.innerHTML = '<span>⚠️ Couldn’t load the roster.</span>' +
        '<button type="button" onclick="window._pdxRetryRoster()">Retry</button>';
    } else {
      if (el && el.parentNode) el.parentNode.removeChild(el);
    }
  }
  // Exposed so the judge file can re-run the decision after it takes over the
  // address: the pill may already be on screen from the boot path, and the
  // judicial registry is deferred, so the first call can happen before either
  // the pid or PDXJudicial exists.
  window._pdxRenderRosterStatus = _pdxRenderRosterStatus;
  window._pdxRetryRoster = function () {
    window._pdxRosterState = 'loading';
    // A retry is the reader asking for this load, so the spinner is theirs again
    // and gets a fresh grace period rather than being suppressed by the earlier
    // one's expiry.
    if (_rosterPillTimer !== null) { clearTimeout(_rosterPillTimer); _rosterPillTimer = null; }
    _rosterPillRetired = false;
    _pdxRenderRosterStatus();
    _pdxLoadDirectoryIndex();
  };

  // Skeleton placeholder cards shown in the main "Relevant to Me" grid while the
  // index loads, so the page reads as alive-and-loading rather than empty. The
  // real render replaces the grid's innerHTML, clearing these automatically.
  function _pdxSkeletonCardsHtml(n) {
    var cards = '';
    for (var i = 0; i < (n || 6); i++) {
      cards += '<div class="pdx-skel-card">' +
          '<div class="pdx-skel-row"><span class="pdx-skel skeleton pdx-skel-ava"></span>' +
            '<span class="pdx-skel-lines"><span class="pdx-skel skeleton pdx-skel-line w70"></span>' +
            '<span class="pdx-skel skeleton pdx-skel-line w40"></span></span></div>' +
          '<span class="pdx-skel skeleton pdx-skel-bar"></span>' +
          '<span class="pdx-skel skeleton pdx-skel-line w90"></span>' +
          '<span class="pdx-skel skeleton pdx-skel-line w60"></span>' +
        '</div>';
    }
    return '<div class="pdx-skel-grid">' + cards + '</div>';
  }
  function _pdxInjectSkeletons() {
    if (window._pdxRosterState !== 'loading') return;
    var grid = document.getElementById('relevant-browse-grid');
    if (grid && !grid.children.length) grid.innerHTML = _pdxSkeletonCardsHtml(6);
  }
  // Use the ORIGINAL (non-deferred) addEventListener so this fires at real DOM
  // ready, before the data-gated deferred renderers run.
  _pdxAtDomReady(function () {
    _pdxRenderRosterStatus();
    _pdxInjectSkeletons();
  });

  // Kick off the fast path.
  _pdxLoadDirectoryIndex();

  var _fbAuthResolve;
  var _fbAuthReady = new Promise(function(resolve) {
    _fbAuthResolve = resolve;
  });

  // Cache the latest non-anonymous user so the nav account indicator can be
  // re-rendered reliably even if Firebase resolves the auth state before
  // updateNavAuth() is defined further down the page (avoids a blank nav).
  var _lastAuthUser = null;

  // ── WHAT AN ANNOUNCEMENT IS ALLOWED TO COST ──────────────────────────────
  // This function IS the Firebase callback, so everything it does inline is
  // done before the browser is allowed to paint again. Exactly three things
  // qualify, and all three are the reader's own answer rather than the app's
  // bookkeeping:
  //
  //   · publish the state, so no later reader has to guess it;
  //   · remember the identity for the NEXT cold start's 'unknown' chip;
  //   · paint the bar.
  //
  // Everything else — the account pull, the local rehydrate, the sync switch,
  // the votes listener, the comment counts, and every other module's listener —
  // is a job, one task each, through the bus. The callback returns in
  // microseconds and the tab keeps painting while the work lands behind it.
  function _pdxAuthAnnounce(user) {
    // A NEW ANSWER RETIRES THE OLD ONE'S QUEUE. Bumped before anything else so
    // every job still waiting from the previous announcement — including this
    // file's own — is stale from this line onward.
    _authEpoch++;
    PDXAuth.known = true;
    PDXAuth.user = user || null;
    PDXAuth.state = (user && !user.isAnonymous) ? 'in' : 'out';
    _lastAuthUser = (PDXAuth.state === 'in') ? user : null;
    try {
      if (typeof window.PDXRememberAccount === 'function') window.PDXRememberAccount(_lastAuthUser);
    } catch (e) {}
    try {
      if (typeof updateNavAuth === 'function') updateNavAuth(PDXAuth.user, PDXAuth.state);
    } catch (e) {}
    try { if (typeof _fbAuthResolve === 'function') _fbAuthResolve(); } catch (e) {}
    try { if (window.PDXPostAuth) window.PDXPostAuth.refresh(); } catch (e) {}

    var jobs = _pdxAuthOwnJobs(user);
    _authSubs.slice().forEach(function (rec) {
      jobs.push(function () { if (!rec.off) rec.cb(user); });
    });
    _authFanOut(jobs);
  }

  // This file's OWN reaction to a session, as a list of jobs rather than one
  // straight line. Every step is the step it always was, with the same guards
  // in the same order; the only change is that each gets a task of its own so
  // no single one of them can hold the frame. _loadLocalUserData in particular
  // rebuilds three grids, refreshes every heart on the page and re-filters the
  // whole directory — that is the sync walk the report was about, and it is no
  // longer on the click.
  function _pdxAuthOwnJobs(user) {
    var jobs = [];
    if (user) {
      if (user.isAnonymous) {
        jobs.push(function () {
          console.log("Firebase signed in anonymously:", user.uid);
          // Guest/anonymous visitors have no saved cloud profile, so their My Team,
          // Favorites and Watching lists live entirely in this browser's
          // localStorage. Reading the (empty) anonymous Firestore profile here would
          // overwrite a team the visitor already built on this device — the bug that
          // made "My Team" appear to reset on every refresh. Load from localStorage
          // instead so selections persist across refreshes and browser sessions.
          if (typeof window._loadLocalUserData === 'function') window._loadLocalUserData();
        });
        jobs.push(function () {
          // Anonymous = local-only for PDX sync too: an anonymous uid is per-browser
          // and ephemeral, so we never sync it (the server rejects it anyway).
          try { if (window.PDXStore) window.PDXStore.disableAccountSync(); } catch (e) {}
        });
      } else {
        jobs.push(function () {
          console.log("Firebase signed in as user:", user.uid, user.email);
          if (typeof syncUserDataFromFirestore === 'function') syncUserDataFromFirestore(user.uid);
        });
        jobs.push(function () {
          // Real account → turn on authenticated cross-device sync of 'saved'.
          // getToken returns a fresh Firebase ID token for the Authorization header;
          // getIdToken() transparently refreshes it when it's near expiry.
          try {
            if (window.PDXStore) window.PDXStore.enableAccountSync({
              userId: user.uid,
              getToken: function () {
                var u = auth.currentUser;
                return u ? u.getIdToken().catch(function () { return null; })
                         : Promise.resolve(null);
              }
            });
          } catch (e) {}
        });
      }
    } else {
      jobs.push(function () {
        console.log("No user, signing in anonymously...");
        // Signed out → back to local-only until a real account signs in again.
        try { if (window.PDXStore) window.PDXStore.disableAccountSync(); } catch (e) {}
        try {
          auth.signInAnonymously().catch(function (e) {
            console.warn("Firebase anon auth failed:", e && e.message);
          });
        } catch (e) {}
      });
    }
    jobs.push(function () { if (typeof _startVotesListener === 'function') _startVotesListener(); });
    jobs.push(function () { if (typeof _loadCommentCounts === 'function') _loadCommentCounts(); });
    return jobs;
  }

  // THE ONE REAL LISTENER. Everything else in the app registers against the bus
  // installed at the top of this file, which is why this is the only call to the
  // SDK's own onAuthStateChanged left anywhere.
  if (_rawOnAuth) {
    _rawOnAuth(function (user) { _pdxAuthAnnounce(user); });
  } else {
    // No SDK at all (init threw, or firebase never loaded). That is a genuine
    // "nobody is signed in" rather than an unknown, and saying so is what keeps
    // the chrome from parking on "Checking account…" forever.
    _pdxAuthAnnounce(null);
  }

  // UGC safety: Block buttons, the blocked-members list on /me, and early
  // content-filter feedback. Loaded here because every signed-in page loads
  // this file. The server stays the authority for filtering and blocking.
  try {
    if (!document.querySelector('script[data-pdx-ugc-safety]')) {
      var ugc = document.createElement('script');
      ugc.src = '/ugc-safety.js';
      ugc.defer = true;
      ugc.setAttribute('data-pdx-ugc-safety', '1');
      (document.head || document.documentElement).appendChild(ugc);
    }
  } catch (e) {}

// Shared sign-in gate for public comments, evidence submissions and votes.
// The server verifies every write; this only decides what the page shows.
(function () {
  var callbacks = [];
  var expired = false;
  var gates = {};
  var hidden = new Map();
  var RETURN_KEY = 'pdx_comment_signin_return';

  function user() {
    try {
      var u = (typeof auth !== 'undefined' && auth && auth.currentUser) ||
        (window.firebase && firebase.auth && firebase.auth().currentUser);
      return u && !u.isAnonymous ? u : null;
    } catch (e) { return null; }
  }
  function checking() {
    return !expired && !!window.PDXAuth && window.PDXAuth.state === 'unknown';
  }
  function notify() {
    Object.keys(gates).forEach(function (id) { gates[id](); });
    callbacks.forEach(function (cb) { try { cb(); } catch (e) { console.warn(e); } });
  }
  function hide(el, off) {
    if (!el) return;
    if (off) {
      if (!hidden.has(el)) hidden.set(el, {
        value: el.style.getPropertyValue('display'),
        priority: el.style.getPropertyPriority('display')
      });
      el.style.setProperty('display', 'none', 'important');
    } else if (hidden.has(el)) {
      var prev = hidden.get(el);
      hidden.delete(el);
      el.style.removeProperty('display');
      if (prev.value) el.style.setProperty('display', prev.value, prev.priority);
    }
  }
  function safeReturn(raw) {
    if (typeof raw !== 'string' || raw.charAt(0) !== '/' || raw.slice(0, 2) === '//' || raw.indexOf('\\') !== -1) return '';
    try {
      var u = new URL(raw, location.origin);
      return u.origin === location.origin ? u.pathname + u.search + u.hash : '';
    } catch (e) { return ''; }
  }
  function open() {
    var overlay = document.getElementById('auth-overlay');
    if (overlay && typeof window.openAuthModal === 'function') {
      // Keep the sign-in sheet above the comment and evidence sheets and the Compass welcome.
      overlay.style.zIndex = '2147483010';
      window.openAuthModal();
      return;
    }
    try { sessionStorage.setItem(RETURN_KEY, location.pathname + location.search + location.hash); } catch (e) {}
    location.assign('/?comment_signin=1');
  }
  function requireUser() {
    if (user()) return true;
    open();
    notify();
    return false;
  }
  function post(url, body) {
    var u = user();
    if (!u) {
      open();
      notify();
      return Promise.reject(new Error('Sign in to do that.'));
    }
    return Promise.resolve().then(function () { return u.getIdToken(); }).then(function (t) {
      if (!t) throw new Error('Sign in to do that.');
      return fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', Authorization: 'Bearer ' + t },
        body: JSON.stringify(body)
      });
    }).then(function (res) {
      if (res.status === 401) open();
      return res;
    });
  }

  function composer(id, opts) {
    if (gates[id]) { gates[id](); return; }
    var anchor = document.getElementById(opts.anchor);
    if (!anchor) return;
    anchor = opts.container ? opts.container(anchor) : anchor;
    var targets = opts.targets();
    var prompt = document.createElement('div');
    prompt.id = id;
    prompt.className = 'pdx-comment-signin';
    prompt.setAttribute('role', 'status');
    prompt.style.cssText = 'display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;padding:14px 16px;border:1px solid rgba(255,255,255,.12);border-radius:12px;background:rgba(255,255,255,.03);color:#e2e8f0;font-size:14px;';
    var message = document.createElement('p');
    message.style.cssText = 'margin:0;flex:1 1 200px;line-height:1.4;';
    var button = document.createElement('button');
    button.type = 'button';
    button.textContent = opts.label || 'Sign in to comment';
    button.style.cssText = 'padding:9px 18px;border:0;border-radius:999px;background:#2563eb;color:#fff;font-weight:700;cursor:pointer;';
    button.addEventListener('click', open);
    prompt.appendChild(message);
    prompt.appendChild(button);
    anchor.parentNode.insertBefore(prompt, anchor);

    gates[id] = function () {
      var u = user();
      targets.forEach(function (t) { hide(t, !u); });
      prompt.style.display = !u && !(opts.suppress && opts.suppress()) ? 'flex' : 'none';
      message.textContent = checking() ? 'Checking your account…' :
        (opts.message || 'Anyone can read this discussion. Sign in with a free account to join it.');
      button.hidden = checking();
      if (u && opts.name) {
        var input = document.getElementById(opts.name);
        if (input && !input.value) {
          input.value = u.displayName || 'Member';
          if (opts.onName) opts.onName();
        }
      }
    };
    gates[id]();
  }

  var pendingReturn = null;
  function settled() {
    if (pendingReturn === null) return false;
    var back = pendingReturn;
    pendingReturn = null;
    try { sessionStorage.removeItem(RETURN_KEY); } catch (e) {}
    if (!back) return false;
    location.assign(back);
    return true;
  }

  window.PDXPostAuth = {
    user: user,
    requireUser: requireUser,
    open: open,
    post: post,
    composer: composer,
    subscribe: function (cb) { callbacks.push(cb); },
    refresh: notify,
    settled: settled
  };

  setTimeout(function () {
    if (window.PDXAuth && window.PDXAuth.state === 'unknown') { expired = true; notify(); }
  }, 6000);

  // Pages without their own sign-in sheet send the reader to the homepage one.
  try {
    var params = new URLSearchParams(location.search);
    if ((location.pathname === '/' || location.pathname === '/index.html') && params.get('comment_signin') === '1') {
      pendingReturn = safeReturn(sessionStorage.getItem(RETURN_KEY));
      var start = function () {
        var waited = 0;
        (function attempt() {
          var ready = typeof window.openAuthModal === 'function' && document.getElementById('auth-overlay');
          if (!ready || (checking() && waited < 6000)) {
            waited += 100;
            if (waited <= 8000) setTimeout(attempt, 100);
            return;
          }
          var cleanUrl = new URL(location.href);
          cleanUrl.searchParams.delete('comment_signin');
          history.replaceState(history.state, '', cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
          if (user()) { settled(); return; }
          open();
          // Once they finish signing in, send them back to the page (and chosen tier) they came from.
          try {
            var aR = (typeof auth !== 'undefined' && auth) || (window.firebase && firebase.auth && firebase.auth());
            if (aR && typeof aR.onAuthStateChanged === 'function') {
              aR.onAuthStateChanged(function (u) { if (u && !u.isAnonymous) settled(); });
            }
          } catch (eRet) {}
        })();
      };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
      else start();
    }
  } catch (e) {}
})();
