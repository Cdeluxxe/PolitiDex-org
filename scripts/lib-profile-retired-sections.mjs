// Shared checks for the profile sections retired in January 2027.
import { readFileSync } from "node:fs";

const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const stripComments = (s) => s.replace(/<!--[\s\S]*?-->/g, "")
  .split("\n").filter((l) => !/^\s*\/\//.test(l)).join("\n");
let sourceFiles = null;
let profileSource = null;

export function retiredProfileProblems(win, pid, rendered = "") {
  const problems = [];
  const check = (c, m) => { if (!c) problems.push(m); };
  if (!sourceFiles) sourceFiles = ["profiles-full.js", "profile-locker.js", "exec-record-ui.js", "voting-record.js"]
    .map((f) => stripComments(read(f))).join("\n");
  const retired = [
    ["Connected Evidence", /_renderEvidenceConnections|_renderEvidenceSummary|class="evd-card\b/],
    ["weaker-signals section", /evdWeakHtml|_pdxEvdWeakToggle|data-evd-locker-weakblock/],
    ["flat formal list", /formalPatternIndexHtml|<details id="pdxsec-formalatlas"|View the flat formal list|class="[^"]*\bpdxfpi-(?:flat|row|list)\b/],
    ["executive actions behind the record", /Executive actions behind this record|class="pdxer-card/],
    ["secondary Jump to bar", /vr-quickjump|data-vr-jump/],
  ];
  for (const [name, re] of retired) {
    check(!re.test(sourceFiles), name + " is absent from the profile");
    check(!re.test(rendered), name + " is absent from the rendered profile sections");
  }

  const profile = profileSource ||= read("profiles-full.js");
  for (const id of ["pdxsec-formalatlas", "pdxsec-evidence"])
    check(profile.includes('<span id="' + id + '" class="pdx-nav-anchor"'), "#" + id + " remains for older links");

  if (win && pid) {
    check(typeof win._renderEvidenceConnections === "undefined" && typeof win._renderEvidenceSummary === "undefined",
      "the Connected Evidence renderers are removed");
    if (win.PDXProfileLocker) check(typeof win.PDXProfileLocker.evdWeakHtml === "undefined", "the weaker-signals renderer is removed");

    const want = "/evidence?pol=" + encodeURIComponent(String(pid));
    const banner = typeof win._pdxEvidenceBanner === "function" ? (win._pdxEvidenceBanner(pid, { archive: true }) || "") : "";
    const targets = [...banner.matchAll(/location\.assign\('([^']+)'\)/g)].map((m) => m[1]);
    check(targets.every((t) => t === want), pid + ": the Evidence banner opens " + want);

    const original = win.location.assign;
    const went = [];
    try {
      win.location.assign = (u) => went.push(u);
      win._pdxJumpEvidence(win._pdxEvAnchor(pid, "healthcare"));
    } finally {
      if (original === undefined) delete win.location.assign;
      else win.location.assign = original;
    }
    check(went.length === 1 && went[0] === want, pid + ": the evidence control opens " + want + " (got " + (went.join(", ") || "nothing") + ")");
  }
  return problems;
}

export function checkRetiredProfile(win, pid, ok, rendered = "") {
  const problems = retiredProfileProblems(win, pid, rendered);
  for (const p of problems) ok(false, p);
  ok(problems.length === 0, "retired profile sections are absent, old anchors remain, and evidence opens /evidence?pol=");
}
