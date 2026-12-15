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
        "scorable": 6,
        "word": 6,
        "actionIssues": 0
      },
      "_attention": {
        "rank": 1,
        "views": 6871194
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
        "scorable": 41,
        "word": 57,
        "actionIssues": 0
      },
      "_attention": {
        "rank": 3,
        "views": 3305619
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
        "scorable": 17,
        "word": 18,
        "actionIssues": 0
      },
      "_attention": {
        "rank": 2,
        "views": 4140329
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
        "rank": 9,
        "views": 1540077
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
        "views": 2952950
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
        "rank": 12,
        "views": 1425478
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
        "views": 1817580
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
        "scorable": 10,
        "word": 11,
        "actionIssues": 0
      },
      "_attention": {
        "rank": 18,
        "views": 1111612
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
        "rank": 7,
        "views": 1683226
      }
    },
    {
      "pid": "mcconnell",
      "name": "Mitch McConnell",
      "office": "U.S. Senator · Kentucky",
      "party": {
        "label": "R",
        "color": "#f87171"
      },
      "_coverage": {
        "scorable": 6,
        "word": 9,
        "actionIssues": 0
      },
      "_attention": {
        "rank": 20,
        "views": 1061778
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
        "scorable": 9,
        "word": 14,
        "actionIssues": 0
      },
      "_attention": {
        "rank": 14,
        "views": 1404751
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
        "rank": 25,
        "views": 962296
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
        "scorable": 7,
        "word": 10,
        "actionIssues": 0
      },
      "_attention": {
        "rank": 15,
        "views": 1170746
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
        "scorable": 8,
        "word": 11,
        "actionIssues": 0
      },
      "_attention": {
        "rank": 29,
        "views": 880579
      }
    },
    {
      "pid": "van_hollen",
      "name": "Chris Van Hollen",
      "office": "U.S. Senator · Maryland",
      "party": {
        "label": "D",
        "color": "#60a5fa"
      },
      "_coverage": {
        "scorable": 6,
        "word": 8,
        "actionIssues": 0
      },
      "_attention": {
        "rank": 24,
        "views": 973115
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
        "scorable": 28,
        "word": 44,
        "actionIssues": 2
      }
    },
    {
      "pid": "gavin_newsom",
      "name": "Gavin Newsom",
      "office": "Governor · California",
      "party": {
        "label": "D",
        "color": "#60a5fa"
      },
      "_coverage": {
        "scorable": 7,
        "word": 11,
        "actionIssues": 0
      },
      "_attention": {
        "rank": 26,
        "views": 933312
      }
    },
    {
      "pid": "lee",
      "name": "Mike Lee",
      "office": "U.S. Senator · Utah",
      "party": {
        "label": "R",
        "color": "#f87171"
      },
      "_coverage": {
        "scorable": 15,
        "word": 22,
        "actionIssues": 1
      }
    }
  ];
  // Where "Most talked about" comes from (scripts/gen-most-talked-about.mjs).
  window.PDX_HERO_ATTENTION = {"label":"Wikipedia pageviews, 90 days","start":"20260915","end":"20261213"};
})();
