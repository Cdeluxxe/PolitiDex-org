// ─────────────────────────────────────────────────────────────────────────────
// GENERATED FILE — do not edit by hand.
//   source:    cmp-data.js + the stance bundles + acct-spotlight-data.js,
//              measured through the real PDXWordAction.read()
//   generator: scripts/gen-hero-showcase.mjs
//   gate:      scripts/test-hero-showcase.mjs (fails if this file drifts)
//
// The homepage showcase's INVITATION LIST: who is eligible to appear in the
// rotating summary cards, ranked by the coverage that can be measured without a
// network (people on db/most-talked-about.json lead, in that order), and
// party-interleaved so the rotation cannot open with a run of one party.
//
// THERE ARE NO VERDICTS IN THIS FILE, AND THERE CANNOT BE. A summary card's
// ⚖️ Word vs Action read is pooled across every documented position, and the
// action half of most of those comparisons is the roll-call record — which is
// only warm in a live browser. hero-showcase.js asks PDXProfileCard for the live
// read and drops anyone whose read is not publishable. Being in this list is
// permission to be considered, never permission to be graded.
//
// If this list is empty, missing or malformed, the showcase renders nothing.
// ─────────────────────────────────────────────────────────────────────────────
(function () {
  'use strict';
  // Idempotent, and never clobbers a payload another surface already installed.
  if (window.PDX_HERO_SHOWCASE) return;
  window.PDX_HERO_SHOWCASE = [
    {
      "pid": "abdul_el_sayed",
      "name": "Abdul El-Sayed",
      "office": "U.S. Senate Candidate · Michigan",
      "party": {
        "label": "D",
        "color": "#60a5fa"
      },
      "_coverage": {
        "scorable": 10,
        "word": 10,
        "actionIssues": 0
      },
      "_attention": {
        "rank": 1,
        "views": 6780444
      }
    },
    {
      "pid": "trump",
      "name": "Donald Trump",
      "office": "45th & 47th President · U.S.",
      "party": {
        "label": "R",
        "color": "#f87171"
      },
      "_coverage": {
        "scorable": 157,
        "word": 172,
        "actionIssues": 0
      },
      "_attention": {
        "rank": 3,
        "views": 3239107
      }
    },
    {
      "pid": "james_talarico",
      "name": "James Talarico",
      "office": "U.S. Senate Candidate · Texas",
      "party": {
        "label": "D",
        "color": "#60a5fa"
      },
      "_coverage": {
        "scorable": 19,
        "word": 20,
        "actionIssues": 0
      },
      "_attention": {
        "rank": 2,
        "views": 3997600
      }
    },
    {
      "pid": "hegseth",
      "name": "Pete Hegseth",
      "office": "Secretary of Defense · National",
      "party": {
        "label": "R",
        "color": "#f87171"
      },
      "_coverage": {
        "scorable": 7,
        "word": 9,
        "actionIssues": 0
      },
      "_attention": {
        "rank": 10,
        "views": 1516950
      }
    },
    {
      "pid": "jon_ossoff",
      "name": "Jon Ossoff",
      "office": "U.S. Senator · Georgia",
      "party": {
        "label": "D",
        "color": "#60a5fa"
      },
      "_coverage": {
        "scorable": 6,
        "word": 10,
        "actionIssues": 0
      },
      "_attention": {
        "rank": 4,
        "views": 2922970
      }
    },
    {
      "pid": "vivek_ramaswamy",
      "name": "Vivek Ramaswamy",
      "office": "Governor Candidate · Ohio",
      "party": {
        "label": "R",
        "color": "#f87171"
      },
      "_coverage": {
        "scorable": 10,
        "word": 10,
        "actionIssues": 0
      },
      "_attention": {
        "rank": 14,
        "views": 1386120
      }
    },
    {
      "pid": "gina_hinojosa",
      "name": "Gina Hinojosa",
      "office": "Governor Candidate · Texas",
      "party": {
        "label": "D",
        "color": "#60a5fa"
      },
      "_coverage": {
        "scorable": 8,
        "word": 8,
        "actionIssues": 0
      },
      "_attention": {
        "rank": 5,
        "views": 2514517
      }
    },
    {
      "pid": "rubio",
      "name": "Marco Rubio",
      "office": "U.S. Secretary of State · Florida",
      "party": {
        "label": "R",
        "color": "#f87171"
      },
      "_coverage": {
        "scorable": 23,
        "word": 26,
        "actionIssues": 0
      },
      "_attention": {
        "rank": 18,
        "views": 1123732
      }
    },
    {
      "pid": "haley_stevens",
      "name": "Haley Stevens",
      "office": "U.S. Representative · Michigan · MI-11",
      "party": {
        "label": "D",
        "color": "#60a5fa"
      },
      "_coverage": {
        "scorable": 7,
        "word": 7,
        "actionIssues": 0
      },
      "_attention": {
        "rank": 6,
        "views": 1838651
      }
    },
    {
      "pid": "vance",
      "name": "J.D. Vance",
      "office": "Vice President · Ohio",
      "party": {
        "label": "R",
        "color": "#f87171"
      },
      "_coverage": {
        "scorable": 78,
        "word": 79,
        "actionIssues": 0
      },
      "_attention": {
        "rank": 19,
        "views": 1111876
      }
    },
    {
      "pid": "zohran_mamdani",
      "name": "Zohran Mamdani",
      "office": "Mayor of New York City · New York",
      "party": {
        "label": "D",
        "color": "#60a5fa"
      },
      "_coverage": {
        "scorable": 8,
        "word": 9,
        "actionIssues": 0
      },
      "_attention": {
        "rank": 11,
        "views": 1514549
      }
    },
    {
      "pid": "donalds",
      "name": "Byron Donalds",
      "office": "U.S. Representative · FL-19 · Florida",
      "party": {
        "label": "R",
        "color": "#f87171"
      },
      "_coverage": {
        "scorable": 7,
        "word": 11,
        "actionIssues": 1
      },
      "_attention": {
        "rank": 23,
        "views": 947447
      }
    },
    {
      "pid": "aoc",
      "name": "Alexandria Ocasio-Cortez",
      "office": "U.S. Representative · NY-14 · New York",
      "party": {
        "label": "D",
        "color": "#60a5fa"
      },
      "_coverage": {
        "scorable": 40,
        "word": 43,
        "actionIssues": 0
      },
      "_attention": {
        "rank": 13,
        "views": 1386571
      }
    },
    {
      "pid": "kennedy_john",
      "name": "John Kennedy",
      "office": "U.S. Senator · Louisiana",
      "party": {
        "label": "R",
        "color": "#f87171"
      },
      "_coverage": {
        "scorable": 8,
        "word": 11,
        "actionIssues": 0
      },
      "_attention": {
        "rank": 27,
        "views": 883160
      }
    },
    {
      "pid": "jeffries",
      "name": "Hakeem Jeffries",
      "office": "U.S. House Minority Leader · NY-8 · New York",
      "party": {
        "label": "D",
        "color": "#60a5fa"
      },
      "_coverage": {
        "scorable": 57,
        "word": 60,
        "actionIssues": 0
      },
      "_attention": {
        "rank": 15,
        "views": 1197593
      }
    },
    {
      "pid": "massie",
      "name": "Thomas Massie",
      "office": "U.S. Representative · KY-04",
      "party": {
        "label": "R",
        "color": "#f87171"
      },
      "_coverage": {
        "scorable": 115,
        "word": 129,
        "actionIssues": 2
      },
      "_attention": {
        "rank": 30,
        "views": 830875
      }
    },
    {
      "pid": "schumer",
      "name": "Chuck Schumer",
      "office": "U.S. Senate Minority Leader · New York",
      "party": {
        "label": "D",
        "color": "#60a5fa"
      },
      "_coverage": {
        "scorable": 39,
        "word": 44,
        "actionIssues": 0
      },
      "_attention": {
        "rank": 16,
        "views": 1180649
      }
    },
    {
      "pid": "mike_johnson",
      "name": "Mike Johnson",
      "office": "Speaker of the U.S. House · LA-4 · Louisiana",
      "party": {
        "label": "R",
        "color": "#f87171"
      },
      "_coverage": {
        "scorable": 69,
        "word": 76,
        "actionIssues": 1
      }
    }
  ];
  // Where "Most talked about" comes from (scripts/gen-most-talked-about.mjs).
  window.PDX_HERO_ATTENTION = {"label":"Wikipedia pageviews, 90 days","start":"20261001","end":"20261229"};
})();
