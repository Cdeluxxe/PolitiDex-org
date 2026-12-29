/* ─────────────────────────────────────────────────────────────────────────────
   PolitiDex — /money tab registry
   ─────────────────────────────────────────────────────────────────────────────
   HOW TO ADD A LANE (state lobbying, dark money, stock trades, contracts):
   1. Write one module and register it:
        PDXMoneyRegistry.register({
          id: "trades",
          label: "Stock trades",
          adapter: { load: function () { return fetch("/api/money-index?tab=trades").then(r => r.json()); } },
          filters: ["search", "level", "state", "party"],
          sorts: [{ id: "recent", label: "Most recent", value: function (row) { return row.date; } }],
          quickViews: [{ id: "recent", label: "Most recent", sort: "recent" }],
          card: function (row) { return "<article>...</article>"; }
        });
   2. The adapter loads records through an API or a generated JS file. Never fetch /db/.
   3. Rows are joined by pid (people) or billId (bills), so a later profile or
      bill page can link to the same record.
   4. The registry draws the tabs, filter bar, quick views, 12-card pages and
      the "Showing X of N" count. A new lane does not rewrite the page.
   Funding, Wealth over time, and Lobbying are the three modules registered below.
   ───────────────────────────────────────────────────────────────────────────── */
(function () {
  "use strict";
  var PAGE = 12;
  var modules = [];
  var registry = {
    register: function (mod) {
      if (!mod || !mod.id) return;
      modules = modules.filter(function (m) { return m.id !== mod.id; });
      modules.push(mod);
    },
    list: function () { return modules.slice(); }
  };
  window.PDXMoneyRegistry = registry;

  var STATES = {AL:"Alabama",AK:"Alaska",AZ:"Arizona",AR:"Arkansas",CA:"California",CO:"Colorado",CT:"Connecticut",DE:"Delaware",DC:"District of Columbia",FL:"Florida",GA:"Georgia",HI:"Hawaii",ID:"Idaho",IL:"Illinois",IN:"Indiana",IA:"Iowa",KS:"Kansas",KY:"Kentucky",LA:"Louisiana",ME:"Maine",MD:"Maryland",MA:"Massachusetts",MI:"Michigan",MN:"Minnesota",MS:"Mississippi",MO:"Missouri",MT:"Montana",NE:"Nebraska",NV:"Nevada",NH:"New Hampshire",NJ:"New Jersey",NM:"New Mexico",NY:"New York",NC:"North Carolina",ND:"North Dakota",OH:"Ohio",OK:"Oklahoma",OR:"Oregon",PA:"Pennsylvania",RI:"Rhode Island",SC:"South Carolina",SD:"South Dakota",TN:"Tennessee",TX:"Texas",UT:"Utah",VT:"Vermont",VA:"Virginia",WA:"Washington",WV:"West Virginia",WI:"Wisconsin",WY:"Wyoming"};

  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function money(n) {
    if (n == null || !isFinite(n)) return "Not on file";
    var a = Math.abs(n);
    if (a >= 1e9) return "$" + (n / 1e9).toFixed(1).replace(/\.0$/, "") + "B";
    if (a >= 1e6) return "$" + (n / 1e6).toFixed(1).replace(/\.0$/, "") + "M";
    if (a >= 1e3) return "$" + Math.round(n / 1e3) + "K";
    return "$" + Math.round(n).toLocaleString("en-US");
  }
  function pct(n) {
    if (n == null || !isFinite(n)) return "Not on file";
    if (n > 1) return "Not comparable";
    return Math.round(n * 1000) / 10 + "%";
  }
  function personHref(pid) {
    try {
      if (window.PDXPersonLink && typeof window.PDXPersonLink.href === "function") return window.PDXPersonLink.href(pid) || "";
    } catch (e) {}
    return pid ? "/p/" + encodeURIComponent(pid) : "";
  }
  function stateName(raw) {
    var s = String(raw || "").trim();
    if (!s) return "";
    if (STATES[s.toUpperCase()]) return STATES[s.toUpperCase()];
    var names = Object.keys(STATES).map(function (k) { return STATES[k]; });
    for (var i = 0; i < names.length; i++) if (names[i].toLowerCase() === s.toLowerCase()) return names[i];
    return "";
  }
  function savedState() {
    try {
      var parsed = JSON.parse(localStorage.getItem("politidex_voter_location") || "null");
      if (!parsed || typeof parsed !== "object" || !String(parsed.state || "").trim()) return "";
      var chosen = parsed.src === "set" || String(parsed.district || "").trim() || String(parsed.stateHouseDistrict || "").trim() || String(parsed.stateSenateDistrict || "").trim() || parsed.mapSelected || (parsed.city && parsed.county && String(parsed.city).toLowerCase() !== String(parsed.county).toLowerCase());
      if (parsed.src && parsed.src !== "set") return "";
      if (!chosen) return "";
      return stateName(parsed.state);
    } catch (e) { return ""; }
  }

  function sourceLabel(row) {
    if (row.raisedSource === "committee-contributions") return "Committee contributions";
    if (row.raisedSource === "hand-reviewed") return "Hand-reviewed";
    return "Raised";
  }

  function compactFunding(row) {
    var href = personHref(row.pid);
    var bits = [];
    bits.push("<div class=\"mb-fig\"><b>" + esc(money(row.raised)) + "</b><span>" + esc(sourceLabel(row)) + (row.raisedCycle ? " · " + esc(row.raisedCycle) + " cycle" : "") + "</span></div>");
    bits.push("<div class=\"mb-fig\"><b>" + esc(pct(row.pacShare)) + "</b><span>PAC share</span></div>");
    bits.push("<div class=\"mb-fig\"><b>" + esc(pct(row.smallShare)) + "</b><span>Small-dollar share</span></div>");
    bits.push("<div class=\"mb-fig\"><b>" + esc(money(row.cashOnHand)) + "</b><span>Cash on hand</span></div>");
    return "<a class=\"mb-card\" href=\"" + esc(href ? href + "#money" : "#") + "\">" +
      "<div class=\"mb-card-top\"><strong>" + esc(row.name) + "</strong>" + (row.rich ? "<em>Hand-reviewed detail</em>" : "") + "</div>" +
      "<div class=\"mb-sub\">" + esc(row.office || "") + (row.state ? " · " + esc(row.state) : "") + "</div>" +
      "<div class=\"mb-figs\">" + bits.join("") + "</div></a>";
  }

  var WEALTH_DOC_PHOTOS = {
    aoc: "https://raw.githubusercontent.com/unitedstates/images/gh-pages/congress/450x550/O000172.jpg",
    bmoore: "https://raw.githubusercontent.com/unitedstates/images/gh-pages/congress/450x550/M001213.jpg",
    jeffries: "https://raw.githubusercontent.com/unitedstates/images/gh-pages/congress/450x550/J000294.jpg",
    jim_jordan: "https://raw.githubusercontent.com/unitedstates/images/gh-pages/congress/450x550/J000289.jpg",
    mike_johnson: "https://raw.githubusercontent.com/unitedstates/images/gh-pages/congress/450x550/J000299.jpg",
    scalise: "https://raw.githubusercontent.com/unitedstates/images/gh-pages/congress/450x550/S001176.jpg"
  };

  function disclosureWealthCard(row) {
    var href = personHref(row.pid);
    var photo = WEALTH_DOC_PHOTOS[row.pid] || WEALTH_DOC_PHOTOS[row.cardId] || "";
    var img = photo
      ? "<img loading=\"lazy\" decoding=\"async\" src=\"" + esc(photo) + "\" alt=\"" + esc(row.name) + "\" style=\"width:100%;height:100%;object-fit:cover;object-position:top;\">"
      : "<div style=\"display:flex;align-items:center;justify-content:center;height:100%;font-size:1.5rem;\">🏛</div>";
    var link = href ? href + "#money" : "#";
    return "<div class=\"mb-rich\"><a class=\"dir-card card-holo bg-gradient-to-br from-navy-700 to-navy-800 rounded-2xl border border-white/8 overflow-hidden\" href=\"" + esc(link) + "\" style=\"display:block;text-decoration:none;color:inherit;cursor:pointer;\">" +
      "<div style=\"height:3px;background:linear-gradient(90deg,#1e3a5f,#7596c0);\"></div>" +
      "<div class=\"px-4 pt-4 pb-3 sm:px-5 sm:pt-5 border-b border-white/5\">" +
        "<div style=\"display:flex;gap:0.75rem;margin-bottom:0.75rem;align-items:flex-start;\">" +
          "<div style=\"width:56px;height:56px;border-radius:50%;overflow:hidden;flex-shrink:0;border:2px solid rgba(255,255,255,0.14);background:rgba(30,53,96,0.5);box-shadow:0 4px 14px rgba(0,0,0,0.4);\">" + img + "</div>" +
          "<div style=\"flex:1;min-width:0;\">" +
            "<div class=\"font-display text-xl sm:text-2xl tracking-wider text-white leading-tight\">" + esc(row.name) + "</div>" +
            "<div style=\"font-family:'Barlow Condensed',sans-serif;font-size:0.68rem;letter-spacing:0.09em;text-transform:uppercase;color:#7596c0;margin-top:0.15rem;\">" + esc(row.office || "") + (row.state ? " · " + esc(row.state) : "") + "</div>" +
          "</div>" +
        "</div>" +
        "<div style=\"display:flex;flex-wrap:wrap;gap:0.35rem;align-items:center;\">" +
          "<span style=\"display:inline-flex;align-items:center;gap:0.25rem;background:rgba(159,180,212,0.12);border:1px solid rgba(159,180,212,0.32);color:#c9d8ee;font-family:'Barlow Condensed',sans-serif;font-weight:700;font-size:0.6rem;letter-spacing:0.1em;text-transform:uppercase;padding:0.18rem 0.5rem;border-radius:999px;\">Disclosure on file</span>" +
        "</div>" +
      "</div>" +
      "<div class=\"px-4 py-3 sm:px-5 sm:py-4\">" +
        "<div style=\"background:rgba(10,15,30,0.5);border:1px solid rgba(255,255,255,0.06);border-radius:0.625rem;padding:0.7rem 0.75rem;margin-bottom:0.75rem;\">" +
          "<div style=\"font-family:'Barlow Condensed',sans-serif;font-size:0.55rem;letter-spacing:0.1em;text-transform:uppercase;color:#7596c0;margin-bottom:0.25rem;\">Wealth Trend</div>" +
          "<div style=\"font-family:'Barlow',sans-serif;font-size:0.82rem;color:#c9d8ee;line-height:1.45;\">No estimate yet, disclosure on file</div>" +
        "</div>" +
        "<div style=\"display:flex;gap:0.5rem;align-items:stretch;\">" +
          "<span style=\"flex:1;min-width:0;background:rgba(192,21,42,0.85);color:white;font-family:'Barlow Condensed',sans-serif;font-weight:700;font-size:0.7rem;letter-spacing:0.12em;text-transform:uppercase;padding:0.6rem;border-radius:0.625rem;text-align:center;\">View Full Profile →</span>" +
        "</div>" +
      "</div>" +
    "</a></div>";
  }

  function compactWealth(row) {
    if (!row.estimate) return disclosureWealthCard(row);
    var href = personHref(row.pid);
    var unit = row.unit === "B" ? "B" : "M";
    var body = "<div class=\"mb-figs\"><div class=\"mb-fig\"><b>$" + esc(row.before) + unit + "</b><span>Before office</span></div>" +
      "<div class=\"mb-fig\"><b>$" + esc(row.current) + unit + "</b><span>Latest estimate</span></div>" +
      "<div class=\"mb-fig\"><b>" + esc(row.pctChange == null ? "Not on file" : Math.round(row.pctChange) + "%") + "</b><span>Change</span></div></div>" +
      "<p class=\"mb-note\">Estimate, not a filed net-worth figure.</p>";
    return "<a class=\"mb-card\" href=\"" + esc(href ? href + "#money" : "#") + "\"><div class=\"mb-card-top\"><strong>" + esc(row.name) + "</strong></div>" +
      "<div class=\"mb-sub\">" + esc(row.office || "") + (row.state ? " · " + esc(row.state) : "") + "</div>" + body + "</a>";
  }

  function lobbyBars(items, labelKey, valueKey, color) {
    var rows = (items || []).slice(0, 3);
    if (!rows.length) return "";
    var max = 0;
    rows.forEach(function (it) {
      var v = Number(it[valueKey]);
      if (isFinite(v) && v > max) max = v;
    });
    if (!max) max = 1;
    return "<div class=\"mb-bars\">" + rows.map(function (it) {
      var v = Number(it[valueKey]);
      if (!isFinite(v)) v = 0;
      var pctw = Math.max(8, Math.round((v / max) * 100));
      var shown = v ? v.toLocaleString("en-US") : "";
      return "<div class=\"mb-bar\"><span class=\"mb-bar-name\">" + esc(it[labelKey] || "") + "</span>" +
        "<span class=\"mb-bar-track\"><span class=\"mb-bar-fill\" style=\"width:" + pctw + "%;background:" + color + "\"></span></span>" +
        "<span class=\"mb-bar-val\">" + esc(shown) + "</span></div>";
    }).join("") + "</div>";
  }

  function compactLobbyPerson(row) {
    var href = personHref(row.pid);
    var n = Number(row.reports);
    var count = isFinite(n) ? n.toLocaleString("en-US") : "0";
    var noun = n === 1 ? "lobbying report names" : "lobbying reports name";
    var clients = row.clients || [];
    var clientBars = lobbyBars(clients.map(function (c) {
      return { name: c.name, value: c.reports != null ? c.reports : c.amount };
    }), "name", "value", "#7aa2ff");
    var issueBars = lobbyBars(row.issues || [], "label", "reports", "#c9992f");
    var topIssue = (row.issues || [])[0];
    var story = topIssue && topIssue.label
      ? esc(topIssue.label) + " is the issue listed most often on these reports."
      : "These reports name lobbyists whose covered position was in this office.";
    return "<a class=\"mb-card mb-lobby\" href=\"" + esc(href ? href + "#money" : "#") + "\">" +
      "<div class=\"mb-card-top\"><strong>" + esc(row.name) + "</strong></div>" +
      "<div class=\"mb-sub\">" + esc(row.office || "") + (row.state ? " · " + esc(row.state) : "") + "</div>" +
      "<p class=\"mb-lobby-count\"><b>" + esc(count) + "</b> " + noun + " a lobbyist whose covered position was in this office</p>" +
      (clientBars ? "<div class=\"mb-bar-label\">Top clients</div>" + clientBars : "") +
      (issueBars ? "<div class=\"mb-bar-label\">Top issues</div>" + issueBars : "") +
      "<p class=\"mb-story\">" + story + "</p></a>";
  }

  function compactLobbyBill(row) {
    var clients = (row.topClients || []).map(esc).join(" · ");
    return "<a class=\"mb-card\" href=\"" + esc(row.href || "#") + "\"><div class=\"mb-card-top\"><strong>" + esc(row.number) + "</strong><em>" + esc(row.congress) + "th Congress</em></div>" +
      "<div class=\"mb-figs\"><div class=\"mb-fig\"><b>" + esc(row.reports) + "</b><span>Lobbying reports that name this bill</span></div>" +
      "<div class=\"mb-fig\"><b>" + esc(row.clients == null ? "Not on file" : row.clients) + "</b><span>Clients</span></div></div>" +
      (clients ? "<p class=\"mb-note\">Clients: " + clients + "</p>" : "") +
      (row.partial ? "<p class=\"mb-note\">This bill's list is partial.</p>" : "") + "</a>";
  }

  function getJson(url) {
    var req;
    if (url === "/api/money-index?tab=funding" && window.PDXMoneyFirst) {
      req = window.PDXMoneyFirst;
      window.PDXMoneyFirst = null;
    } else {
      req = fetch(url, { headers: { accept: "application/json" } });
    }
    return req.then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    });
  }

  registry.register({
    id: "funding",
    label: "Who funds them",
    filters: ["search", "level", "state", "party", "sector"],
    sorts: [
      { id: "raised", label: "Total raised", value: function (r) { return r.raised; } },
      { id: "pac", label: "PAC share", value: function (r) { return r.pacShare; } },
      { id: "small", label: "Small-dollar share", value: function (r) { return r.smallShare; } },
      { id: "cash", label: "Cash on hand", value: function (r) { return r.cashOnHand; } }
    ],
    quickViews: [
      { id: "top", label: "Top fundraisers", sort: "raised" },
      { id: "pac", label: "Most PAC money", sort: "pac" },
      { id: "small", label: "Most small-dollar donors", sort: "small" },
      { id: "pharma", label: "Most pharma money", sort: "pharma" }
    ],
    adapter: {
      load: function () {
        return getJson("/api/money-index?tab=funding").then(function (d) {
          return { rows: d.rows || [], asOf: d.asOf || null, note: "Campaign totals from FEC filings. Small-dollar means individual contributions of $200 or less, where the FEC summary reports them. Pharma money is the pharmaceutical PAC money among each person's largest committee contributions on file." };
        });
      }
    },
    card: compactFunding
  });

  registry.register({
    id: "wealth",
    label: "Wealth over time",
    filters: ["search", "level", "state", "party"],
    sorts: [
      { id: "growth", label: "Wealth growth", value: function (r) { return r.dollarChangeM; } },
      { id: "pct", label: "Percent change", value: function (r) { return r.pctChange; } }
    ],
    quickViews: [
      { id: "growth", label: "Biggest wealth growth", sort: "growth" }
    ],
    adapter: {
      load: function () {
        return getJson("/api/money-index?tab=wealth").then(function (d) {
          return { rows: d.rows || [], note: "These are estimated net worth figures, and a change in wealth alone does not show wrongdoing.", details: "The wealth board uses hand-entered estimates for people who have them. A disclosure document on file is listed without a growth figure, because the forms do not print a net-worth total. Net worth change alone does not prove integrity or corruption." };
        });
      }
    },
    card: compactWealth
  });

  registry.register({
    id: "lobbying",
    label: "Lobbying",
    views: [
      { id: "people", label: "By politician" },
      { id: "bills", label: "By bill" }
    ],
    filters: ["search", "level", "state", "party"],
    sorts: [
      { id: "reports", label: "Most reports", value: function (r) { return r.reports; } },
      { id: "clients", label: "Most clients", value: function (r) { return r.clients; } }
    ],
    quickViews: [
      { id: "reports", label: "Most lobbying reports", sort: "reports" }
    ],
    adapter: {
      load: function () {
        return getJson("/api/money-index?tab=lobbying").then(function (d) {
          return {
            rows: (d.people && d.people.people) || [],
            bills: (d.bills && d.bills.bills) || [],
            peopleMeta: d.people || {},
            billMeta: d.bills || {},
            note: "Follow the connections between lawmakers, bills, and the organizations lobbying on them.", details: "By politician: lobbying reports that name a lobbyist whose covered position was in that member's office. This shows a connection in the filing, not money to the member. By bill: lobbying reports whose issue text names the bill. These filings do not show every contact, and a missing record is missing data, not proof of zero lobbying."
          };
        });
      }
    },
    card: compactLobbyPerson,
    billCard: compactLobbyBill
  });

  var richFunding = {};
  var richWealth = {};
  function captureRich() {
    var map = { bking: "brian_king", gleich: "caroline_gleich" };
    function pidOf(card) {
      var live = card.querySelector("[data-ftm-live]");
      if (live && live.getAttribute("data-ftm-live")) {
        var liveId = live.getAttribute("data-ftm-live");
        return map[liveId] || liveId;
      }
      var oc = card.getAttribute("onclick") || "";
      var m = /(?:openMediumModal|showProfile)\(\s*'([^']+)'/.exec(oc);
      if (m) return map[m[1]] || m[1];
      var linked = card.getAttribute("data-pdx-money-href") || "";
      var lm = /\/p\/([^?#]+)/.exec(linked);
      if (!lm) return "";
      var id = lm[1];
      try { id = decodeURIComponent(id); } catch (e) {}
      return map[id] || id;
    }
    // The original cards are the only copies; recapture when their live figures change.
    document.querySelectorAll("#ftm-grid .dir-card").forEach(function (card) {
      var pid = pidOf(card);
      if (pid) richFunding[pid] = card;
    });
    document.querySelectorAll("#wl-grid .dir-card").forEach(function (card) {
      var pid = pidOf(card);
      if (pid) richWealth[pid] = card;
    });
  }

  function richSignature() {
    return ["ftm-grid", "wl-grid"].map(function (id) {
      var g = document.getElementById(id);
      if (!g) return "";
      var heads = g.querySelectorAll("[data-ftm-live]");
      var s = String(g.children.length);
      for (var i = 0; i < heads.length; i++) s += "|" + heads[i].textContent;
      return s;
    }).join("#");
  }

  var state = {
    tab: "funding",
    view: "people",
    q: "",
    level: "",
    place: "",
    party: "",
    sector: "all",
    sort: "raised",
    shown: PAGE,
    cache: {}
  };

  function currentModule() {
    return modules.filter(function (m) { return m.id === state.tab; })[0] || modules[0];
  }

  function rowsFor(mod, data) {
    if (mod.id === "lobbying" && state.view === "bills") return data.bills || [];
    return data.rows || [];
  }

  function applyFilters(mod, rows) {
    var q = state.q.trim().toLowerCase();
    return rows.filter(function (r) {
      if (q) {
        var hay = ((r.name || "") + " " + (r.number || "") + " " + (r.office || "")).toLowerCase();
        if (hay.indexOf(q) < 0) return false;
      }
      if (mod.id === "lobbying" && state.view === "bills") return true;
      if (state.level && r.level !== state.level) return false;
      if (state.place && r.state !== state.place) return false;
      if (state.party && r.party !== state.party) return false;
      if (state.sector && state.sector !== "all" && mod.id === "funding") {
        var secs = r.sectors || [];
        if (state.sector === "others") {
          if (!secs.length) return false;
        } else if (secs.indexOf(state.sector) < 0) return false;
      }
      return true;
    });
  }

  function sortRows(mod, rows) {
    var spec = (mod.sorts || []).filter(function (s) { return s.id === state.sort; })[0];
    if (state.sort === "pharma") spec = { value: function (r) { return r.pharma; } };
    if (!spec) return rows;
    return rows.slice().sort(function (a, b) {
      var av = spec.value(a), bv = spec.value(b);
      var an = av == null || !isFinite(av), bn = bv == null || !isFinite(bv);
      if (an && bn) return String(a.name || a.number || "").localeCompare(String(b.name || b.number || ""));
      if (an) return 1;
      if (bn) return -1;
      return bv - av || String(a.name || a.number || "").localeCompare(String(b.name || b.number || ""));
    });
  }


  function oldWealthCard(row) {
    var api = window.PDXWealthCards;
    if (!api || typeof api.html !== "function" || typeof api.ranked !== "function") return "";
    var ranked = api.ranked();
    var id = row.cardId || row.pid;
    var idx = -1;
    for (var i = 0; i < ranked.length; i++) {
      if (ranked[i].id === id || ranked[i].id === row.pid) { idx = i; break; }
    }
    if (idx < 0) return "";
    var wrap = document.createElement("div");
    wrap.innerHTML = api.html(ranked[idx], idx);
    var node = wrap.firstElementChild;
    if (!node) return "";
    var href = personHref(row.pid);
    node.removeAttribute("onclick");
    node.classList.remove("animate-on-scroll");
    node.style.opacity = "1";
    node.style.transform = "none";
    if (href) {
      node.setAttribute("data-pdx-money-href", href + "#money");
      node.setAttribute("role", "link");
      node.setAttribute("tabindex", "0");
    }
    node.querySelectorAll("[onclick]").forEach(function (el) {
      var oc = el.getAttribute("onclick") || "";
      if (oc.indexOf("showProfile") >= 0 && href) {
        el.removeAttribute("onclick");
        el.setAttribute("data-pdx-money-href", href + "#money");
      }
    });
    return "<div class=\"mb-rich\">" + node.outerHTML + "</div>";
  }

  function cardHtml(mod, row) {
    if (mod.id === "funding" && row.rich && richFunding[row.pid]) {
      var node = richFunding[row.pid].cloneNode(true);
      var href = personHref(row.pid);
      node.removeAttribute("onclick");
      if (href) node.setAttribute("data-pdx-money-href", href + "#money");
      var headline = node.querySelector("[data-ftm-live]");
      if (headline) {
        var shownCycle = /(\d{4})\s*cycle/.exec(headline.textContent || "");
        var shownNum = shownCycle ? Number(shownCycle[1]) : 0;
        if (!shownNum || Number(row.raisedCycle || 0) > shownNum || (Number(row.raisedCycle || 0) === shownNum && row.raisedSource === "hand-reviewed")) {
          headline.innerHTML = "<div style=\"font-family:'Bebas Neue',sans-serif;font-size:1.7rem;line-height:1;color:#4ade80;\">" + esc(money(row.raised)) + "</div>" +
            "<div class=\"mb-note\">" + esc(sourceLabel(row)) + (row.raisedCycle ? " · " + esc(row.raisedCycle) + " cycle" : "") + "</div>";
        }
      }
      node.querySelectorAll("span").forEach(function (badge) {
        var txt = badge.textContent || "";
        if (badge.children.length === 0 && /RAISED\s*$/.test(txt)) {
          badge.textContent = "💰 " + money(row.raised) + " raised" + (row.raisedCycle ? " · " + row.raisedCycle + " cycle" : "");
        } else if (badge.children.length === 0 && /BY FUNDING\s*$/.test(txt)) {
          badge.hidden = true;
          badge.style.display = "none";
        }
      });
      if (href) { node.setAttribute("role", "link"); node.setAttribute("tabindex", "0"); }
      return "<div class=\"mb-rich\">" + node.outerHTML + "</div>";
    }
    if (mod.id === "wealth" && row.estimate) {
      var built = oldWealthCard(row);
      if (built) return built;
    }
    if (mod.id === "wealth" && row.rich && richWealth[row.cardId || row.pid]) {
      var w = richWealth[row.cardId || row.pid].cloneNode(true);
      var wh = personHref(row.pid);
      w.removeAttribute("onclick");
      if (wh) w.setAttribute("data-pdx-money-href", wh + "#money");
      w.classList.remove("animate-on-scroll");
      w.style.opacity = "1";
      w.style.transform = "none";
      return "<div class=\"mb-rich\">" + w.outerHTML + "</div>";
    }
    if (mod.id === "lobbying" && state.view === "bills") return mod.billCard(row);
    return mod.card(row);
  }

  function skeleton() {
    var cards = "";
    for (var i = 0; i < 3; i++) {
      cards += "<div class=\"mb-skel-card\"><span></span><span></span><span></span></div>";
    }
    return "<div class=\"mb-skel\" role=\"status\" aria-live=\"polite\" aria-label=\"Loading\"><div class=\"mb-skel-spin\" aria-hidden=\"true\"></div>" + cards + "</div>";
  }

  function render() {
    captureRich();
    var root = document.getElementById("pdx-money-browser");
    if (!root) return;
    var mod = currentModule();
    var data = state.cache[mod.id];
    var tabIcons = {
      funding: "💰",
      wealth: "<svg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"currentColor\" aria-hidden=\"true\"><rect x=\"3\" y=\"13\" width=\"4\" height=\"8\" rx=\"1\"/><rect x=\"10\" y=\"8\" width=\"4\" height=\"13\" rx=\"1\"/><rect x=\"17\" y=\"3\" width=\"4\" height=\"18\" rx=\"1\"/></svg>",
      lobbying: "<svg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" aria-hidden=\"true\"><path d=\"M3 21h18M5 21V10m4.5 11V10m5 11V10M19 21V10M3 10l9-6 9 6\"/></svg>"
    };
    var tabs = modules.map(function (m) {
      var ico = tabIcons[m.id] || "";
      return "<button type=\"button\" role=\"tab\" class=\"mb-tab mb-tab-" + m.id + "\" data-tab=\"" + m.id + "\" aria-selected=\"" + (m.id === mod.id) + "\"><span class=\"mb-tab-ico\" aria-hidden=\"true\">" + ico + "</span><span class=\"mb-tab-label\">" + esc(m.label) + "</span></button>";
    }).join("");
    if (!data) {
      root.innerHTML = "<div class=\"mb-tabs\" role=\"tablist\">" + tabs + "</div>" + skeleton() + "";
      return;
    }
    var rows = sortRows(mod, applyFilters(mod, rowsFor(mod, data)));
    var shown = Math.min(state.shown, rows.length);
    var levels = [["", "All offices"], ["exec", "President / Exec"], ["senate", "Senate"], ["house", "House"], ["governor", "Governor"], ["state", "State legislature"]];
    var places = {};
    rowsFor(mod, data).forEach(function (r) { if (r.state) places[r.state] = 1; });
    var placeOpts = "<option value=\"\">All states</option>" + Object.keys(places).sort().map(function (s) {
      return "<option value=\"" + esc(s) + "\"" + (state.place === s ? " selected" : "") + ">" + esc(s) + "</option>";
    }).join("");
    var parties = ["", "Democrat", "Republican", "Independent", "Other"];
    var partyOpts = parties.map(function (p) {
      return "<option value=\"" + esc(p) + "\"" + (state.party === p ? " selected" : "") + ">" + (p || "All parties") + "</option>";
    }).join("");
    var sorts = (mod.sorts || []).map(function (s) {
      return "<option value=\"" + s.id + "\"" + (state.sort === s.id ? " selected" : "") + ">" + esc(s.label) + "</option>";
    }).join("");
    if (mod.id === "funding") sorts += "<option value=\"pharma\"" + (state.sort === "pharma" ? " selected" : "") + ">Pharma PAC money</option>";
    var views = "";
    if (mod.views) {
      views = "<div class=\"mb-views\">" + mod.views.map(function (v) {
        return "<button type=\"button\" class=\"mb-chip\" data-view=\"" + v.id + "\" aria-pressed=\"" + (state.view === v.id) + "\">" + esc(v.label) + "</button>";
      }).join("") + "</div>";
    }
    var quick = (mod.quickViews || []).map(function (q) {
      return "<button type=\"button\" class=\"mb-tile\" data-quick=\"" + q.sort + "\">" + esc(q.label) + "</button>";
    }).join("");
    var sectors = "";
    if ((mod.filters || []).indexOf("sector") >= 0) {
      sectors = "<div class=\"mb-chips\" aria-label=\"Sector\">" + [["all","All sectors"],["tech","Tech"],["finance","Finance"],["realestate","Real estate"],["energy","Energy"],["pharma","Pharma"],["defense","Defense"],["others","Other sectors"]].map(function (s) {
        return "<button type=\"button\" class=\"mb-chip\" data-sector=\"" + s[0] + "\" aria-pressed=\"" + (state.sector === s[0]) + "\">" + s[1] + "</button>";
      }).join("") + "</div>";
    }
    var billView = mod.id === "lobbying" && state.view === "bills";
    var filters = "<div class=\"mb-filters\">" +
      "<label>Search<input id=\"mb-q\" type=\"search\" value=\"" + esc(state.q) + "\" placeholder=\"Name\" autocomplete=\"off\"></label>" +
      (billView ? "" : "<div class=\"mb-chips\" aria-label=\"Office\">" + levels.map(function (l) {
        return "<button type=\"button\" class=\"mb-chip\" data-level=\"" + l[0] + "\" aria-pressed=\"" + (state.level === l[0]) + "\">" + l[1] + "</button>";
      }).join("") + "</div>") +
      (billView ? "" : "<label>State<select id=\"mb-state\">" + placeOpts + "</select></label>") +
      (billView ? "" : "<label>Party<select id=\"mb-party\">" + partyOpts + "</select></label>") +
      "<label>Sort<select id=\"mb-sort\">" + sorts + "</select></label>" +
      "</div>" + sectors;
    var cards = rows.slice(0, shown).map(function (r) { return cardHtml(mod, r); }).join("");
    var more = shown < rows.length ? "<button type=\"button\" class=\"mb-more\" id=\"mb-more\">Show more</button>" : "";
    var count = "Showing " + shown + " of " + rows.length;
    var legend = "";
    if (mod.id === "wealth") {
      legend = "<div class=\"mb-legend\" aria-label=\"Wealth growth legend\">" +
        "<span><i style=\"background:#f87171\"></i>Red Flag (High Growth)</span>" +
        "<span><i style=\"background:#fb923c\"></i>Watch (Moderate)</span>" +
        "<span><i style=\"background:#4ade80\"></i>Low / Declining Growth</span></div>";
    }
    root.innerHTML = "<div class=\"mb-tabs\" role=\"tablist\">" + tabs + "</div>" + views + legend + 
      "<div class=\"mb-quick\"><span>Quick views</span>" + quick + "</div>" + filters +
      "<p class=\"mb-count\" id=\"mb-count\">" + count + "</p>" +
      (data.note ? "<div class=\"mb-note\"><p style=\"margin:0\">" + esc(data.note) + "</p>" + (data.details ? "<details class=\"mb-how\"><summary>How this works</summary><p>" + esc(data.details) + "</p></details>" : "") + "</div>" : "") +
      "<div class=\"mb-grid\" id=\"mb-grid\">" + (cards || "<p class=\"mb-note\">No matches.</p>") + "</div>" + more;
  }

  var pending = {};
  function loadTab(id) {
    var mod = modules.filter(function (m) { return m.id === id; })[0];
    if (!mod) return;
    if (state.cache[id]) { render(); return; }
    render();
    if (pending[id]) return;
    pending[id] = true;
    mod.adapter.load().then(function (data) {
      pending[id] = false;
      state.cache[id] = data;
      if (state.tab === id) render();
    }).catch(function () {
      pending[id] = false;
      state.cache[id] = { rows: [], bills: [], note: "This list could not be loaded." };
      if (state.tab === id) render();
    });
  }

  function onClick(ev) {
    var t = ev.target;
    if (!t || !t.closest) return;
    var tab = t.closest("[data-tab]");
    if (tab) {
      state.tab = tab.getAttribute("data-tab");
      state.shown = PAGE;
      state.view = "people";
      state.sector = "all";
      var mod = currentModule();
      state.sort = (mod.sorts && mod.sorts[0] && mod.sorts[0].id) || "raised";
      loadTab(state.tab);
      return;
    }
    var view = t.closest("[data-view]");
    if (view) { state.view = view.getAttribute("data-view"); state.shown = PAGE; render(); return; }
    var quick = t.closest("[data-quick]");
    if (quick) { state.sort = quick.getAttribute("data-quick"); state.shown = PAGE; render(); return; }
    var level = t.closest("[data-level]");
    if (level) { state.level = level.getAttribute("data-level") || ""; state.shown = PAGE; render(); return; }
    var sector = t.closest("[data-sector]");
    if (sector) { state.sector = sector.getAttribute("data-sector") || "all"; state.shown = PAGE; render(); return; }
    if (t.id === "mb-more" || (t.closest && t.closest("#mb-more"))) { state.shown += PAGE; render(); }
  }

  function onChange(ev) {
    var t = ev.target;
    if (!t) return;
    if (t.id === "mb-state") { state.place = t.value; state.shown = PAGE; render(); }
    if (t.id === "mb-party") { state.party = t.value; state.shown = PAGE; render(); }
    if (t.id === "mb-sort") { state.sort = t.value; state.shown = PAGE; render(); }
  }
  function onInput(ev) {
    if (ev.target && ev.target.id === "mb-q") {
      state.q = ev.target.value;
      state.shown = PAGE;
      var pos = ev.target.selectionStart;
      render();
      var again = document.getElementById("mb-q");
      if (again) { again.focus(); try { again.setSelectionRange(pos, pos); } catch (e) {} }
    }
  }

  function injectCss() {
    if (document.getElementById("mb-css")) return;
    var st = document.createElement("style");
    st.id = "mb-css";
    st.textContent = "#pdx-money-browser{max-width:72rem;margin:0 auto 1.5rem;padding:0}" +
      ".mb-tabs{display:flex;gap:.4rem;position:sticky;top:0;z-index:5;background:#07111f;padding:.6rem 0}" +
      ".mb-quick{flex-wrap:nowrap;overflow-x:auto}.mb-chip,.mb-tile,.mb-more{min-height:44px;border-radius:999px;border:1px solid rgba(201,153,47,.45);background:transparent;color:#e3c176;font:700 .78rem 'Barlow Condensed',sans-serif;letter-spacing:.06em;text-transform:uppercase;padding:.45rem .8rem;cursor:pointer}" +
      ".mb-chip{flex:0 0 auto;white-space:nowrap}.mb-filters label{min-width:0}.mb-filters .mb-chips{grid-column:1/-1}#follow-the-money{padding-top:1.5rem!important}#follow-the-money>.text-center{margin-bottom:1rem!important}.mb-tab{flex:1 1 0;padding-left:.3rem;padding-right:.3rem;letter-spacing:.02em}" +
      ".mb-chip[aria-pressed=true]{background:rgba(201,153,47,.2)}" +
      ".mb-tabs{gap:.55rem;padding:.7rem 0 .85rem}" +
      ".mb-tab{flex:1 1 0;min-height:76px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.2rem;border-radius:.9rem;border:2px solid rgba(255,255,255,.18);background:#0c1a2e;color:#d5e2f4;font:700 .82rem 'Barlow Condensed',sans-serif;letter-spacing:.06em;text-transform:uppercase;padding:.55rem .3rem;cursor:pointer;box-shadow:0 6px 16px rgba(0,0,0,.28)}" +
      ".mb-tab-ico{font-size:1.45rem;line-height:1;display:flex;align-items:center;justify-content:center;min-height:24px}" +
      ".mb-tab-ico svg{display:block}" +
      ".mb-tab-label{line-height:1.05;text-align:center}" +
      ".mb-tab-funding{border-color:#c9992f;color:#e3c176;background:linear-gradient(180deg,rgba(201,153,47,.16),rgba(12,26,46,.95))}" +
      ".mb-tab-wealth{border-color:#34d399;color:#6ee7b7;background:linear-gradient(180deg,rgba(16,185,129,.16),rgba(12,26,46,.95))}" +
      ".mb-tab-lobbying{border-color:#7aa2ff;color:#b9ccff;background:linear-gradient(180deg,rgba(96,140,255,.18),rgba(12,26,46,.95))}" +
      ".mb-tab-funding[aria-selected=true]{background:linear-gradient(180deg,#c9992f,#8d6a1c);color:#1a1204;border-color:#f0d48a;box-shadow:0 0 0 2px rgba(240,212,138,.35)}" +
      ".mb-tab-wealth[aria-selected=true]{background:linear-gradient(180deg,#34d399,#0f7a55);color:#042016;border-color:#a7f3d0;box-shadow:0 0 0 2px rgba(167,243,208,.35)}" +
      ".mb-tab-lobbying[aria-selected=true]{background:linear-gradient(180deg,#7aa2ff,#3457b8);color:#06102a;border-color:#d6e2ff;box-shadow:0 0 0 2px rgba(214,226,255,.35)}" +
      ".mb-quick,.mb-chips,.mb-views{display:flex;flex-wrap:wrap;gap:.4rem;padding:.35rem 0;-webkit-overflow-scrolling:touch}" +
      ".mb-quick span{align-self:center;color:#9fb4d4;font:700 .7rem 'Barlow Condensed',sans-serif;letter-spacing:.08em;text-transform:uppercase;white-space:nowrap}" +
      ".mb-tile{border-radius:.8rem;white-space:nowrap;flex:0 0 auto}" +
      ".mb-filters{display:grid;grid-template-columns:1fr 1fr;gap:.5rem;margin:.4rem 0}.mb-filters>label:first-child{grid-column:1/-1}" +
      ".mb-filters label{display:flex;flex-direction:column;gap:.2rem;color:#9fb4d4;font:600 .72rem 'Barlow',sans-serif}" +
      ".mb-filters input,.mb-filters select{min-height:44px;border-radius:.6rem;border:1px solid rgba(159,180,212,.35);background:#0c1a2e;color:#e8eef8;padding:.4rem .6rem;font-size:16px}" +
      ".mb-count{color:#e3c176;font:700 .85rem 'Barlow Condensed',sans-serif;letter-spacing:.06em;text-transform:uppercase}" +
      ".mb-note{color:#9fb4d4;font:400 .78rem/1.45 'Barlow',sans-serif;margin:.25rem 0}" +
      ".mb-grid{display:grid;grid-template-columns:1fr;gap:.7rem}" +
      ".mb-card{display:block;text-decoration:none;color:inherit;background:rgba(10,22,40,.85);border:1px solid rgba(255,255,255,.08);border-radius:1rem;padding:.8rem .9rem}" +
      ".mb-card-top{display:flex;justify-content:space-between;gap:.5rem;align-items:baseline}" +
      ".mb-card-top strong{color:#fff;font:600 1.15rem 'Barlow Condensed',sans-serif}" +
      ".mb-card-top em{color:#e3c176;font-style:normal;font-size:.68rem}" +
      ".mb-sub{color:#9fb4d4;font-size:.75rem;margin:.15rem 0 .45rem}" +
      ".mb-figs{display:grid;grid-template-columns:1fr 1fr;gap:.35rem}" +
      ".mb-fig b{display:block;color:#e3c176;font:400 1.25rem 'Bebas Neue',sans-serif}" +
      ".mb-fig span{color:#9fb4d4;font-size:.68rem}" +
      ".mb-more{display:block;margin:.8rem auto;padding:.6rem 1.2rem}" +
      ".mb-rich{grid-column:1/-1}" +
      "@media(min-width:720px){.mb-filters{grid-template-columns:2fr 1fr 1fr 1fr}.mb-grid{grid-template-columns:1fr 1fr}.mb-rich{grid-column:1/-1}}" +
      "@media(min-width:1040px){.mb-grid{grid-template-columns:1fr 1fr 1fr}.mb-rich{grid-column:1/-1}}" +
      "#follow-the-money .mb-old,#wealth-leaderboard.mb-old,#wealth-leaderboard .mb-old,#pdx-money-coverage.mb-old{display:none!important}" +
      ".mb-how{margin:.2rem 0 .55rem}.mb-how summary{display:inline-block;cursor:pointer;color:#c9d8ee;font-size:.75rem;text-decoration:underline;text-underline-offset:2px;padding:.25rem 0}.mb-how p{margin:.35rem 0 0;line-height:1.45}.mb-legend{display:flex;flex-wrap:wrap;justify-content:center;gap:.55rem 1rem;margin:.35rem 0 .55rem}" +
      ".mb-legend span{display:inline-flex;align-items:center;gap:.35rem;color:#9fb4d4;font:700 .68rem 'Barlow Condensed',sans-serif;letter-spacing:.08em;text-transform:uppercase}" +
      ".mb-legend i{display:inline-block;width:.7rem;height:.7rem;border-radius:999px}" +
      ".mb-lobby-count{color:#d5e2f4;font:500 .92rem/1.35 'Barlow',sans-serif;margin:.15rem 0 .55rem}" +
      ".mb-lobby-count b{color:#b9ccff;font:400 1.55rem 'Bebas Neue',sans-serif;margin-right:.2rem}" +
      ".mb-bar-label{color:#9fb4d4;font:700 .62rem 'Barlow Condensed',sans-serif;letter-spacing:.1em;text-transform:uppercase;margin:.35rem 0 .2rem}" +
      ".mb-bars{display:flex;flex-direction:column;gap:.28rem}" +
      ".mb-bar{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1.4fr) auto;gap:.4rem;align-items:center}" +
      ".mb-bar-name{color:#e8eef8;font:600 .72rem/1.2 'Barlow',sans-serif;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
      ".mb-bar-track{display:block;height:.48rem;border-radius:999px;background:rgba(255,255,255,.08);overflow:hidden}" +
      ".mb-bar-fill{display:block;height:100%;border-radius:999px}" +
      ".mb-bar-val{color:#9fb4d4;font:700 .68rem 'Barlow Condensed',sans-serif;min-width:1.6rem;text-align:right}" +
      ".mb-story{color:#c9d8ee;font:500 .8rem/1.4 'Barlow',sans-serif;margin:.55rem 0 0}" +
      ".mb-skel{min-height:28rem;display:flex;flex-direction:column;gap:.7rem;padding:.4rem 0 1rem}" +
      ".mb-skel-spin{width:1.6rem;height:1.6rem;margin:.4rem auto .2rem;border-radius:999px;border:3px solid rgba(201,153,47,.25);border-top-color:#e3c176;animation:mb-spin .8s linear infinite}" +
      "@keyframes mb-spin{to{transform:rotate(360deg)}}" +
      ".mb-skel-card{height:7.2rem;border-radius:1rem;border:1px solid rgba(255,255,255,.08);background:rgba(10,22,40,.85);padding:.9rem;display:flex;flex-direction:column;gap:.55rem}" +
      ".mb-skel-card span{display:block;height:.7rem;border-radius:999px;background:linear-gradient(90deg,rgba(159,180,212,.12),rgba(159,180,212,.28),rgba(159,180,212,.12));background-size:200% 100%;animation:mb-shimmer 1.2s ease-in-out infinite}" +
      ".mb-skel-card span:nth-child(1){width:46%}" +
      ".mb-skel-card span:nth-child(2){width:72%}" +
      ".mb-skel-card span:nth-child(3){width:58%}" +
      "@keyframes mb-shimmer{0%{background-position:100% 0}100%{background-position:-100% 0}}";
    document.head.appendChild(st);
  }

  function mount() {
    var main = document.getElementById("money-room") || document.querySelector("main");
    if (!main || document.getElementById("pdx-money-browser")) return;
    var host = document.createElement("div");
    host.id = "pdx-money-browser";
    var first = document.getElementById("follow-the-money");
    var grid = document.getElementById("ftm-grid");
    if (grid && grid.parentNode) grid.parentNode.insertBefore(host, grid);
    else if (first && first.parentNode) first.parentNode.insertBefore(host, first);
    else main.insertBefore(host, main.firstChild);
    ["ftm-grid", "wl-grid", "wl-controls-bar", "ftm-count", "wl-count"].forEach(function (id) {
      var g = document.getElementById(id);
      if (g) g.classList.add("mb-old");
    });
    var sec = document.getElementById("ftm-sec-all");
    var box = sec;
    for (var up = 0; box && up < 4; up++) box = box.parentNode;
    if (box && box.classList) box.classList.add("mb-old");
    var gain = document.getElementById("wl-tab-gainers");
    if (gain && gain.parentNode) gain.parentNode.classList.add("mb-old");

    var wealthSec = document.getElementById("wealth-leaderboard");
    if (wealthSec) wealthSec.classList.add("mb-old");
    document.querySelectorAll("#follow-the-money details").forEach(function (d) {
      if (/What the money lane reports/i.test(d.textContent || "")) d.classList.add("mb-old");
    });
    var cov = document.getElementById("pdx-money-coverage");
    if (cov) cov.classList.add("mb-old");
    injectCss();
    state.place = savedState();
    host.addEventListener("click", onClick);
    host.addEventListener("change", onChange);
    host.addEventListener("input", onInput);
    host.addEventListener("keydown", function (ev) {
      if (ev.key !== "Enter" && ev.key !== " ") return;
      var t = ev.target;
      if (t && t.matches && t.matches('.mb-rich [role="link"][data-pdx-money-href]')) {
        ev.preventDefault();
        location.assign(t.getAttribute("data-pdx-money-href"));
      }
    });
    captureRich();
    loadTab("funding");
    var refreshTimer = null;
    function refreshRich() {
      if (state.tab !== "funding" && state.tab !== "wealth") return;
      if (document.activeElement && document.activeElement.id === "mb-q") return;
      if (!state.cache[state.tab]) return;
      render();
    }
    // Several hidden source grids can change during startup. Draw the visible tab once.
    function scheduleRefresh(tab) {
      if (state.tab !== tab) return;
      if (refreshTimer) return;
      refreshTimer = setTimeout(function () {
        refreshTimer = null;
        refreshRich();
      }, 80);
    }
    var gridWatch = document.getElementById("wl-grid");
    if (gridWatch && window.MutationObserver) {
      new MutationObserver(function () { scheduleRefresh("wealth"); }).observe(gridWatch, { childList: true, subtree: true });
    }
    var fundWatch = document.getElementById("ftm-grid");
    if (fundWatch && window.MutationObserver) {
      new MutationObserver(function () { scheduleRefresh("funding"); }).observe(fundWatch, { childList: true, subtree: true });
    }
    var tries = 0;
    var waitWealth = setInterval(function () {
      tries += 1;
      if (window.PDXWealthCards || tries > 40) {
        clearInterval(waitWealth);
        if (window.PDXWealthCards && state.tab === "wealth" && !wealthReadyAtMount) refreshRich();
      }
    }, 150);
    var wealthReadyAtMount = !!window.PDXWealthCards;
    var lastRich = richSignature();
    [400, 1500, 3500, 7000].forEach(function (ms) {
      setTimeout(function () {
        var sig = richSignature();
        if (sig === lastRich) return;
        lastRich = sig;
        if (state.tab === "funding" || state.tab === "wealth") {
          if (document.activeElement && document.activeElement.id === "mb-q") return;
          render();
        }
      }, ms);
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();
})();
