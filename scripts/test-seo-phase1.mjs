#!/usr/bin/env node
// Phase 1 search metadata: the served edge document, the browser's later title
// updates, the duplicated page shells, share images and the sitemap.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const ORIGIN = "https://politidex.fyi";
const IMAGE = ORIGIN + "/assets/og-image.png";
const HOME = "PolitiDex | See If Politicians Vote the Way They Talk";
const decode = (s) => String(s == null ? "" : s).replace(/&(amp|lt|gt|quot|#39|apos);/g, (_, k) => ({ amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", apos: "'" })[k]);
const idx = JSON.parse(read("db/share-index.json"));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "seo-phase1-"));
let checks = 0;
const check = (fn) => { fn(); checks++; };

function bundle(entry, name) {
  const out = path.join(tmp, name + ".mjs");
  execFileSync(path.join(ROOT, "node_modules/.bin/esbuild"), [path.join(ROOT, entry), "--bundle", "--platform=node", "--format=esm", "--outfile=" + out, "--log-level=error"], { stdio: "inherit" });
  return import(pathToFileURL(out).href);
}
function attrs(tag) {
  const a = {};
  for (const m of tag.matchAll(/([\w:-]+)\s*=\s*"([^"]*)"/g)) a[m[1]] = decode(m[2]);
  if (/\sdata-pdx-unknown-profile/.test(tag)) a["data-pdx-unknown-profile"] = "";
  return a;
}
function tags(html, name) { html = html.replace(/<!--[\s\S]*?-->|<script\b[^>]*>[\s\S]*?<\/script>|<style\b[^>]*>[\s\S]*?<\/style>/gi, ""); return html.match(new RegExp("<" + name + "\\b[^>]*>", "gi")) || []; }
function meta(html, key) {
  const found = [...tags(html, "meta"), ...tags(html, "link")].map(attrs).filter((a) => a.name === key || a.property === key || (key === "canonical" && a.rel === "canonical"));
  return found.map((a) => key === "canonical" ? a.href : a.content);
}
function one(html, key) {
  const v = meta(html, key);
  assert.equal(v.length, 1, "expected one " + key + ", got " + JSON.stringify(v));
  return v[0];
}
const titleOf = (html) => decode((/<title>([^<]*)<\/title>/i.exec(html) || [])[1]);

// A small document built from the actual served tags, enough to run the browser
// functions without a DOM library.
function documentOf(html) {
  const els = [...tags(html, "meta").map((t) => ({ tag: "meta", a: attrs(t) })), ...tags(html, "link").map((t) => ({ tag: "link", a: attrs(t) }))].map(({ tag, a }) => ({
    tag, a,
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(a, k) ? a[k] : null; },
    setAttribute(k, v) { a[k] = String(v); },
    removeAttribute(k) { delete a[k]; },
  }));
  return {
    title: titleOf(html),
    querySelector(sel) {
      const m = /^(\w+)((?:\[[^\]]+\])+)$/.exec(sel);
      if (!m) return null;
      const conds = [...m[2].matchAll(/\[([\w-]+)(?:="([^"]*)")?\]/g)];
      return els.find((e) => e.tag === m[1] && conds.every((c) => e.getAttribute(c[1]) !== null && (c[2] === undefined || e.getAttribute(c[1]) === c[2]))) || null;
    },
  };
}
function extract(src, name) {
  const start = src.indexOf("function " + name + "(");
  assert.ok(start >= 0, "missing function " + name);
  const line = src.lastIndexOf("\n", start) + 1;
  const indent = src.slice(line, start);
  const end = src.indexOf("\n" + indent + "}", start);
  assert.ok(end > start, "unterminated function " + name);
  return src.slice(start, end + indent.length + 2);
}
function shared(src) {
  const a = src.indexOf("// BEGIN shared search titles");
  const b = src.indexOf("// END shared search titles");
  assert.ok(a >= 0 && b > a, "shared title block missing");
  return src.slice(a, b);
}

try {
  const edge = await bundle("netlify/edge-functions/share-preview.ts", "edge");
  const committee = await bundle("netlify/lib/coverage-pages.ts", "coverage");
  const roster = { docs: { seo_live_person: { name: "Living Roster Member", office: "Mayor", state: "Utah" } } };
  let offline = false;
  globalThis.fetch = async (u) => {
    const url = String(u && u.url ? u.url : u);
    if (!offline && url === ORIGIN + "/api/roster-index") return Response.json(roster);
    return new Response("{}", { status: 503 });
  };
  async function serve(p, file = "index.html", origin = ORIGIN) {
    const html = read(file);
    const res = await edge.default(new Request(origin + p), { next: async () => new Response(html, { status: 200, headers: { "content-type": "text/html; charset=utf-8" } }) });
    return res ? { status: res.status, html: await res.text() } : { status: 200, html, pass: true };
  }
  function indexed(page, canonical) {
    check(() => {
      assert.equal(page.status, 200);
      assert.ok(!page.pass, "edge passed through " + canonical);
      assert.equal(one(page.html, "canonical"), ORIGIN + canonical);
      assert.equal(one(page.html, "og:url"), ORIGIN + canonical);
      assert.ok(titleOf(page.html) && titleOf(page.html) !== HOME);
      assert.equal(one(page.html, "og:title"), titleOf(page.html));
      assert.ok(one(page.html, "description").length > 0 && one(page.html, "description").length <= 155);
      assert.equal(one(page.html, "og:description"), one(page.html, "description"));
      assert.ok(one(page.html, "og:image").startsWith(ORIGIN + "/"));
      assert.ok(meta(page.html, "robots").every((v) => !v.includes("noindex")));
    });
  }

  check(() => {
    assert.equal(titleOf(read("index.html")), HOME);
    assert.ok(one(read("index.html"), "description").length <= 155);
    assert.equal(one(read("index.html"), "og:image"), IMAGE);
  });
  const home = await serve("/");
  check(() => assert.ok(home.pass, "homepage is served unchanged"));

  const furniture = (f) => {
  const s = read(f);
  return {
    title: titleOf(s),
    description: one(s, "description"),
    ogTitle: one(s, "og:title"),
    ogDescription: one(s, "og:description"),
    twitterTitle: one(s, "twitter:title"),
    twitterDescription: one(s, "twitter:description"),
    robots: one(s, "robots"),
    image: one(s, "og:image"),
  };
};
for (const f of ["person.html", "issue.html"]) check(() => assert.deepEqual(furniture(f), furniture("index.html"), f + " shares index.html metadata"));

  const personSrc = read("person-file.js");
  const serverFunc = (() => {
    const s = read("netlify/lib/search-meta.ts");
    return extract(s, "pdxSeoTitles");
  })();
  const normalize = (s) => s.split("\n").map((l) => l.trim()).filter(Boolean).join("\n");
  for (const f of ["person-file.js", "pdx-issue-profile.js", "spotlight-engine.js"]) {
    check(() => assert.equal(normalize(extract(read(f), "pdxSeoTitles")), normalize(serverFunc), f + " uses the server title rules"));
  }
  function browser(html, records) {
    const document = documentOf(html);
    const context = {
      document, window: {}, ARRIVAL: true, URLSearchParams,
      record: (id) => records[id] || null,
      crawlHeader: () => null,
      canonId: (id) => idx.personAliases[id] || id,
      resolve: (id) => idx.personAliases[id] || id,
      fn: (f) => typeof f === "function",
      perf() {}, crawlDone() {}, encodeURIComponent,
    };
    vm.createContext(context);
    vm.runInContext([shared(personSrc), "var HOME_TITLE = " + JSON.stringify(HOME) + "; var _homeTitle = HOME_TITLE;",
      ...["displayName", "chrome", "restoreResolvedProfileIndex", "mounted"].map((n) => extract(personSrc, n)),
      "this.api={chrome,mounted};"].join("\n"), context);
    return { document, ...context.api };
  }

  const lee = await serve("/p/mike_lee", "person.html");
  indexed(lee, "/p/lee");
  check(() => {
    assert.ok(titleOf(lee.html).startsWith("Mike Lee"));
    const b = browser(lee.html, { lee: { name: "Mike Lee" }, mike_lee: { name: "Mike Lee" } });
    b.chrome("mike_lee");
    assert.equal(b.document.title, titleOf(lee.html));
    b.mounted("lee");
    assert.equal(b.document.title, titleOf(lee.html));
    b.chrome("");
    assert.equal(b.document.title, HOME);
    assert.equal((personSrc.match(/document\.title\s*=/g) || []).length, 2);
  });

  const aoc = await serve("/p/aoc", "person.html");
  indexed(aoc, "/p/aoc");
  check(() => assert.ok(titleOf(aoc.html).includes("AOC")));

  const judges = Object.entries(idx.judicialPeople || {});
  check(() => assert.ok(judges.length >= 126));
  for (const [id, j] of judges) {
    if (idx.people[id] || idx.personAliases[id]) continue;
    const page = await serve("/p/" + id, "person.html");
    indexed(page, "/p/" + id);
    check(() => {
      assert.ok(titleOf(page.html).startsWith(j.n), id + ": " + titleOf(page.html));
      assert.ok(one(page.html, "description").includes(j.n));
    });
  }

  const live = await serve("/p/seo_live_person", "person.html");
  indexed(live, "/p/seo_live_person");
  check(() => assert.ok(titleOf(live.html).startsWith("Living Roster Member")));

  for (const p of ["/p/definitely_not_a_politician", "/p/null", "/p/not-a-valid-id!"]) {
    const unknown = await serve(p, "person.html");
    check(() => {
      assert.equal(unknown.status, 200, p);
      assert.equal(one(unknown.html, "robots"), "noindex, follow", p);
      assert.equal(titleOf(unknown.html), "Profile not found | PolitiDex", p);
    });
  }

  const unknown = await serve("/p/late_person", "person.html");
  check(() => {
    const records = {};
    const b = browser(unknown.html, records);
    b.mounted("late_person");
    assert.equal(b.document.querySelector('meta[name="robots"]').getAttribute("content"), "noindex, follow");
    records.late_person = { name: "Late Arrival" };
    b.mounted("late_person");
    const get = (key) => b.document.querySelector('meta[' + (key.startsWith("og:") ? "property" : "name") + '="' + key + '"]').getAttribute("content");
    assert.equal(get("robots"), "index, follow");
    assert.equal(b.document.querySelector('[data-pdx-unknown-profile]'), null);
    assert.equal(b.document.querySelector('meta[name="robots"][data-pdx-unknown-profile]'), null);
    const want = "Late Arrival Voting Record & Positions: Words vs. Votes | PolitiDex";
    assert.equal(b.document.title, want);
    assert.equal(get("og:title"), want);
    assert.equal(get("twitter:title"), want);
    for (const k of ["description", "og:description", "twitter:description"]) {
      assert.ok(get(k).startsWith("Late Arrival:"), k + ": " + get(k));
      assert.equal(get(k), get("description"));
    }
    assert.equal(b.document.querySelector('link[rel="canonical"]').getAttribute("href"), ORIGIN + "/p/late_person");
    assert.equal(get("og:url"), ORIGIN + "/p/late_person");
    b.document.title = want;
    b.mounted("late_person");
    assert.equal(b.document.title, want);
  });

  // Judges and other officials without a voting record get role-appropriate text.
  const noVotes = /voting record|\bvotes\b|\bvoting\b/i;
  check(() => {
    const pageTitle = "Matthew B. Durrant: Rulings, Record & Positions | PolitiDex";
    assert.equal(idx.judicialPeople.matthew_durrant.n, "Matthew B. Durrant");
    const b = browser(read("index.html"), { matthew_durrant: { name: "Matthew B. Durrant", office: "Utah Supreme Court", judicial: true } });
    b.chrome("matthew_durrant");
    assert.equal(b.document.title, pageTitle);
  });
  {
    const d = await serve("/p/matthew_durrant", "person.html");
    indexed(d, "/p/matthew_durrant");
    check(() => {
      assert.equal(titleOf(d.html), "Matthew B. Durrant: Rulings, Record & Positions | PolitiDex");
      assert.equal(one(d.html, "description"), "Matthew B. Durrant, Chief Justice, Utah Supreme Court. See this judge's rulings, record and positions.");
      assert.ok(d.html.includes("judicial record on PolitiDex"));
    });
  }
  for (const [id, j] of judges) {
    if (idx.people[id] || idx.personAliases[id]) continue;
    const page = await serve("/p/" + id, "person.html");
    check(() => {
      const title = titleOf(page.html);
      assert.ok(!noVotes.test(title), id + ": " + title);
      for (const k of ["description", "og:title", "og:description", "twitter:title", "twitter:description"]) {
        assert.ok(!noVotes.test(one(page.html, k)), id + " " + k + ": " + one(page.html, k));
      }
      assert.ok(title.length <= 60 || j.n.length > 35, id + ": " + title);
      const client = browser(read("index.html"), { [id]: { name: j.n, office: "Utah District Court", judicial: true } });
      // The browser fallback has no duplicate-name qualifier; compare unmarked names directly.
      if (!title.includes(" (")) {
        const plain = client.document;
        client.chrome(id);
        assert.equal(plain.title, title, id + " browser and server titles");
      }
      const servedWithData = browser(page.html, { [id]: { name: j.n, office: "Utah District Court", judicial: true } });
      servedWithData.chrome(id);
      assert.equal(servedWithData.document.title, title, id + " served browser title");
    });
  }

  const officials = [
    ["cox", "Governor"],
    ["trump", idx.people.trump.o],
    ["erin_mendenhall_slc", idx.people.erin_mendenhall_slc ? idx.people.erin_mendenhall_slc.o : ""],
    ...[ "Sheriff", "Attorney General", "Secretary of State" ].map((role) => {
      const hit = Object.entries(idx.people).find(([, p]) => String(p.o || "").includes(role));
      assert.ok(hit, role);
      return [hit[0], hit[1].o];
    }),
    ["seo_live_person", "Mayor"],
  ];
  for (const [id, office] of officials) {
    if (!office) continue;
    const page = await serve("/p/" + id, "person.html");
    const personData = idx.people[id] || { n: roster.docs[id].name, o: roster.docs[id].office };
    indexed(page, "/p/" + id);
    check(() => {
      const title = titleOf(page.html);
      assert.ok(title.includes(": Record & Positions"), id + ": " + title);
      assert.ok(!noVotes.test(title), id + ": " + title);
      for (const k of ["description", "og:title", "og:description", "twitter:title", "twitter:description"]) assert.ok(!noVotes.test(one(page.html, k)), id + " " + k);
      const client = browser(read("index.html"), { [id]: { name: personData.n, office: personData.o } });
      client.chrome(id);
      assert.ok(!noVotes.test(client.document.title), id + " browser: " + client.document.title);
      assert.equal(client.document.title, title, id + " browser and server titles");
      const late = browser(unknown.html, { [id]: { name: personData.n, office: personData.o } });
      late.mounted(id);
      assert.equal(late.document.title, title, id + " restored title");
      assert.ok(!noVotes.test(late.document.querySelector('meta[name="description"]').getAttribute("content")));
    });
  }
  check(() => {
    assert.equal(titleOf(lee.html), "Mike Lee Voting Record & Positions: Words vs. Votes | PolitiDex");
    const client = browser(read("index.html"), { lee: { name: "Mike Lee", office: "U.S. Senator" } });
    client.chrome("lee");
    assert.equal(client.document.title, titleOf(lee.html));
    const late = browser(unknown.html, { late_judge: { name: "Late Judge", office: "Utah District Court", judicial: true } });
    late.mounted("late_judge");
    assert.equal(late.document.title, "Late Judge: Rulings, Record & Positions | PolitiDex");
    assert.equal(late.document.querySelector('meta[property="og:title"]').getAttribute("content"), late.document.title);
    assert.ok(late.document.querySelector('meta[name="description"]').getAttribute("content").includes("rulings, judicial record and positions"));
  });

  const topic = await serve("/i/ai_regulation", "issue.html");
  indexed(topic, "/i/ai_regulation");
  const issueSrc = read("pdx-issue-profile.js");
  check(() => {
    const c = { document: documentOf(topic.html), desk: () => ({ issueLabelFor: () => "Economy" }), fn: (f) => typeof f === "function" };
    vm.createContext(c);
    vm.runInContext(shared(issueSrc) + "\n" + extract(issueSrc, "title") + "\nthis.title=title;", c);
    assert.equal(c.title("ai_regulation"), titleOf(topic.html));
    assert.notEqual(c.title("economy_cost_of_living"), titleOf(topic.html));
  });

  const slug = Object.keys(idx.spotlights)[0];
  const spotlight = await serve("/issue/" + slug, "spotlight.html");
  indexed(spotlight, "/issue/" + slug);

  const district = await serve("/d/ut-statehouse-68");
  check(() => {
    assert.equal(district.status, 200);
    assert.ok(titleOf(district.html).startsWith("Utah House District 68"));
    assert.ok(one(district.html, "description").includes("Utah House District 68"));
    assert.equal(one(district.html, "canonical"), ORIGIN + "/d/ut-statehouse-68");
    assert.equal(one(district.html, "og:image"), IMAGE);
    assert.equal(one(district.html, "twitter:image"), IMAGE);
  });
  const board = await serve("/district/ut-sd-7", "district-ut-sd-7.html");
  check(() => {
    assert.equal(one(board.html, "og:image"), IMAGE);
    assert.equal(one(board.html, "canonical"), ORIGIN + "/district/ut-sd-7");
  });

  check(() => {
    assert.ok(fs.existsSync(path.join(ROOT, "assets/og-image.png")));
    const files = fs.readdirSync(ROOT).filter((f) => f.endsWith(".html")).concat(["scripts/district-board.template.html"]);
    for (const f of files) {
      const s = read(f);
      assert.ok(!s.includes(ORIGIN + "/og-image.png"), f + " references the old share image");
      for (const img of meta(s, "og:image")) {
        if (img.endsWith("/assets/og-image.png")) assert.equal(img, IMAGE, f);
      }
    }
    for (const f of ["tracker.html", "stances.html", "district-ut-sd-7.html", "scripts/district-board.template.html"]) assert.equal(one(read(f), "og:image"), IMAGE, f);
  });

  const committees = JSON.parse(read("db/person-committees.json"));
  const ci = await bundle("netlify/lib/committee-index.mjs", "committee-index");
  const code = ci.committeeCodes(committees)[0];
  check(() => {
    const html = committee.committeePageHtml(ci.committeeData(code, committees, idx.people));
    assert.equal(one(html, "og:image"), IMAGE);
    assert.equal(one(html, "twitter:image"), IMAGE);
    assert.equal(one(html, "twitter:card"), "summary_large_image");
    assert.equal(one(committee.committeeNotFoundHtml("XX00"), "robots"), "noindex");
  });

  check(() => {
    const locs = [...read("sitemap.xml").matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
    for (const p of ["/find", "/reps", "/d/ut-statehouse-68"]) assert.equal(locs.filter((u) => u === ORIGIN + p).length, 1, p);
    for (const f of ["find.html", "reps.html"]) assert.equal(one(read(f), "canonical"), ORIGIN + "/" + f.replace(".html", ""));
  });

  // If the live roster is unavailable, the page still loads and is kept out of the index.
  offline = true;
  const down = await serve("/p/another_unknown_person", "person.html", "https://preview.example");
  check(() => {
    assert.equal(down.status, 200);
    assert.equal(one(down.html, "robots"), "noindex, follow");
  });
  console.log("test-seo-phase1: all " + checks + " checks passed");
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
