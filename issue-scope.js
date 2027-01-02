/* ════════════════════════════════════════════════════════════════════════════
   PolitiDex — THE ISSUE KEY, EXPLAINED  ·  window.PDXIssueScope
   ════════════════════════════════════════════════════════════════════════════

   WHAT THIS IS. A reader on a profile is shown "🦺 Stronger Gun Safety Laws —
   Mostly advances · 7 advanced · 0 against" and has no way to find out what that
   title covers. Does it include suppressor deregulation? Does a vote on
   trafficking enforcement land here or under gun rights? What did "advanced"
   mean on this particular issue? Every one of those answers has been written
   down for years — in the source comments over ISSUE_MAP, where the scope of each
   key was argued out and then locked — and none of it was ever on a page. This
   module is that prose, transcribed, and one small control that opens it.

   WHAT IT IS NOT, AND THIS IS THE WHOLE DESIGN CONSTRAINT.

   1. IT IS NOT GENERATED COPY. Every sentence below is transcribed from the
      shipped comment block over the key it describes in alignment-tool.js, or is
      the key's own ISSUE_MAP `label` / `chip`. Nothing here was written to fill a
      slot. A key whose scope was never argued out in a comment has NO entry, and
      the reader is told exactly that — "No definition on file yet" — because a
      plausible-sounding scope note invented for a key the ingest classifier does
      not actually follow is worse than a blank: it is a rule the product does not
      obey, printed as though it did.

      THE SECOND PLACE A SCOPE IS ARGUED, ADDED SEPTEMBER 2026. Some keys were
      never given a comment over ISSUE_MAP and had their boundary argued out
      instead in the per-mapping rationales in consistency.js — the `did` / `why`
      / `more` lines a reader already opens on the measure row. That is the same
      authority by wall item 2's own words ("the argument still lives at the
      mapping site, and where the two could disagree the mapping wins"), so an
      entry may be transcribed from it, under one extra condition: the rationales
      have to argue a BOUNDARY and not just a filing. A single measure's `why`
      says why THAT act landed on the key; it does not say where the key ends, and
      printing it as though it did would be wall item 1's failure in a new place.
      An entry sourced this way names its rows in a comment above it, so the next
      editor can check the copy against the argument without hunting for it.

   2. IT IS NOT A SECOND DEFINITION. The prose is a copy of the argument, but the
      argument still lives at the mapping site, and where the two could disagree
      the mapping wins. That is why the entries are excerpts of scope and polarity
      only — what is IN, what is OUT and which way "advanced" points — and never
      restate a floor, a tier, a threshold or a count. If a scope narrows in
      alignment-tool.js, this file is wrong until it is edited, and the test suite
      pins the keys it covers so that edit cannot be silently skipped.

   3. IT MAKES NO CLAIM ABOUT A PERSON. Nothing in here reads a pid, a record, a
      vote or a stance. It answers "what does this issue key mean", which is the
      same answer for every politician on the site, and it is mounted next to the
      record rather than inside it for exactly that reason. No score, no
      percentage, no party frame, no lean — `lean` is in ISSUE_MAP and is
      deliberately not read here; it is branding-disambiguation data for
      word-action.js and printing it would turn a scope note into a party label.

   THE POLARITY LINE, AND WHY IT IS ONE SENTENCE RATHER THAN A TABLE. stance-helpers.js
   already settled this and its wall over _RD_NO_POLE states the rule: the ISSUE_MAP
   label is itself a curated directional proposition ("✂️ Cut Federal Red Tape",
   "🛢 Expand Domestic Energy Production"), so "5 advanced it" resolves against the
   heading the reader just read, and a second gloss table would be a second place
   for the polarity of an issue to be stated — and therefore a place for it to
   disagree. So the poled keys get the rule, once, pointing at the title above it;
   only the keys whose shipped comment spells out its own polarity carry that
   sentence too, in the comment's own words.

   AND THE KEYS WITH NO POLE AT ALL. The `*_balance` family and the thirteen
   subject keys in _RD_NO_POLE name a subject or a contested authority rather than
   a proposition, and the pattern engine is required to refuse them. Those keys say
   so here instead of borrowing a direction word — the same refusal, in the reader's
   words rather than the engine's.
   ════════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.PDXIssueScope) return; // idempotent

  // ── THE LOCKED TABLE ────────────────────────────────────────────────────────
  // One entry per key whose scope was argued out and locked in a comment over
  // ISSUE_MAP. Fields, all optional and all excerpts:
  //   inn   what the key covers
  //   out   what it deliberately does not, and which cousin key holds it instead
  //   pole  what a vote counted as "advanced" did, where the comment states it
  //   note  the one thing about the key a reader would otherwise get wrong
  // A key absent from this table is not an error and must not be filled in from
  // the label. See wall item 1.
  var SCOPE = {
    gov_regulation: {
      inn: 'How many federal rules there are, what they cost to comply with, and the process by which they are written and repealed: Congressional Review Act disapprovals, REINS-style congressional approval of major rules, regulatory budgets, caps and sunset clauses, cost-benefit and paperwork requirements, and how much deference agencies get in writing rules at all.',
      out: 'What a particular rule should SAY. A claim that one sector needs tighter or looser rules belongs to that sector’s key — antitrust and consumer finance, data and platform duties, digital assets. Also out: federal environmental review of projects (Faster Permits & Reviews), personnel classification, headcount and telework, and preemption fights over whether a STATE may set its own rule where a federal one exists — that is a question about who decides, not about how heavy the rulebook is.',
      pole: 'Advanced = fewer and cheaper federal rules, and more procedural hurdles before new ones take effect. Against = defends federal rulemaking capacity and the existing stock of rules.',
      note: 'Narrowed in August 2026. It used to take in anything with the word “regulation” in it, so each side of it mixed two opposite meanings.'
    },
    sound_money: {
      inn: 'What the treasury may HOLD and what the state will ACCEPT as payment — precious-metals reserves, remitting tax in gold, legal-tender and money-management statutes.',
      out: 'Digital assets and a central bank digital currency (Cryptocurrency Rules & Digital Dollar) — filing a gold-remittance statute there would move a member’s Bitcoin percentage on a vote about bullion. Also out: auditing the Fed, income and severance tax rates, and the national debt.',
      pole: 'Every instrument on file widens the role of specie; none narrows it. Advanced = the vote widened it.'
    },
    tobacco_nicotine: {
      inn: 'The rules on selling tobacco and nicotine products — what may be sold (flavour bans, nicotine caps, market-authorization requirements), who may sell it (permits, permit fees, a product registry), and what happens when they sell it anyway (retailer and criminal penalties).',
      out: 'Government mandates on a person’s own medical care (Medical Freedom) — a flavour ban is a product-market rule, not a mandate on a patient. Also out: mental health and the opioid crisis, coverage and price, and cannabis.',
      pole: 'Every instrument on file tightens; none loosens. Advanced = the vote tightened the rules.'
    },
    dev_district_finance: {
      inn: 'The special-purpose district and its money: draw a boundary, seat a board, and let it capture sales-tax and property-tax increment — or levy its own, or issue bonds — to pay for a stadium, a convention centre, a resort zone or a project area.',
      out: 'Federal business deregulation, which is the opposite posture — a tax-increment district is a targeted public subsidy, not a rollback. Also out: what a household pays in property tax (a district levy is a new taxing body, and filing it there would read as “voted for property tax relief”), housing supply, and the built infrastructure itself rather than the district that finances it.',
      pole: 'Every instrument on file creates or widens the mechanism; none contracts it. Advanced = the vote created or widened a capture district.'
    },
    permitting_reform: {
      inn: 'How long a federal review of a PROJECT takes and who may challenge it: the scope of environmental review, statutory page and deadline limits on it, lead-agency and one-federal-decision consolidation, and the window in which a completed permit may be sued over.',
      out: 'Whether the project itself is a good idea (energy production, climate action, infrastructure); local zoning and housing approvals; occupational licensing and small-business paperwork; and the size of the federal rulebook generally (Cut Federal Red Tape).',
      pole: 'Advanced = narrower review and firm deadlines. Against = keeps the current scope of review and the ability to challenge a permit.',
      note: 'Split out of Cut Federal Red Tape in August 2026. Supporters and opponents come from both parties, a sign that it is a real issue of its own and not just another name for cutting red tape.'
    },
    america_first_fp: {
      inn: 'What the United States funds and commits to abroad: foreign aid levels and conditions, funding for a specific partner or conflict, assessed contributions to multilateral bodies, and the wind-down of an open-ended commitment.',
      out: 'Whether CONGRESS must authorise the use of force — that is a claim about who decides, and it is held by members on both sides of the aid question. Also out: whether to intervene at all (Diplomacy & Restraint), countering China and military posture toward adversaries, and aid to Israel specifically, which has carried its own key since July 2026.',
      pole: 'Advanced = cut, condition or wind down U.S. funding and commitments abroad. Against = keeps or increases them.',
      note: 'Narrowed in August 2026. The old wording bundled three unrelated claims, so two politicians who fully held their positions could each look as if they half contradicted them.'
    },
    israel_support: {
      inn: 'U.S. support for Israel itself — security assistance, weapons transfers and co-development, sanctions on its adversaries, and floor attempts to cut, block or condition that support.',
      out: 'Domestic antisemitism measures: those are civil-rights and campus-speech questions and belong to the rights and free-speech keys.',
      pole: 'Advanced = the vote favoured continued U.S. backing for Israel. A share under this key means “this share of their judged votes favoured that backing” — not “this share agreed with a process”.',
      note: 'Not tied to either party, on purpose: both supporters of Israel and their critics come from both parties, so labeling it Democratic or Republican would be misleading.'
    },
    iran_policy: {
      inn: 'Measures whose own text names Iran as the subject: hostilities and strikes against Iran, sanctions on Iran, the nuclear agreement, and war-powers resolutions directed at hostilities with Iran.',
      out: 'A war-powers resolution about another theatre, or naming none, even though it sits on the same chips (Congress and War Powers, Diplomacy & Restraint, Peace Through Strength). Also out: an Israel measure that names Iran only as an adversary, which stays on Support for Israel.',
      note: 'Added in September 2026 alongside the restraint, war powers and defense topics, not in place of them, so every action here still counts on those topics too. Since December 2026 the name states the side this topic measures.',
      pole: 'Supports = sanctions, pressure or military action against Iran’s government. Opposes = ease sanctions and pressure on Iran, engage with it, or end U.S. hostilities against it.'
    },
    ukraine_policy: {
      inn: 'Measures whose own text names Ukraine as the subject: security assistance and supplemental appropriations for Ukraine, bars on that assistance, and executive acts that tighten or ease pressure on Russia over Ukraine.',
      out: 'A defense bill or appropriation that carries a Ukraine line among many others, and the Israel supplemental offered as the alternative to the Ukraine package. Those keep their Peace Through Strength, Strategic Engagement and Diplomacy & Restraint readings and get no Ukraine row.',
      note: 'Added in September 2026 alongside Congress and War Powers, Diplomacy & Restraint, Peace Through Strength and Iran, not in place of any of them. Since December 2026 the name states the side this topic measures.',
      pole: 'Supports = aid to Ukraine and sanctions on Russia. Opposes = cut or block aid to Ukraine, or ease pressure on Russia.'
    },
    yemen_policy: {
      inn: 'Measures whose own text names Yemen as the subject: military action and pressure against the Houthis, hostilities in Yemen, and war-powers resolutions directed at them.',
      out: 'A war-powers resolution about another theatre, or naming none, even though it sits on the same chips. The Iran war-powers resolution (S.J. Res. 68) stays on Iran.',
      note: 'Added in September 2026 alongside Congress and War Powers, Diplomacy & Restraint, Peace Through Strength and Iran, not in place of any of them. Since December 2026 the name states the side this topic measures.',
      pole: 'Supports = U.S. military action and pressure against the Houthis. Opposes = end or oppose U.S. military action and pressure against the Houthis.'
    },
    venezuela_policy: {
      inn: 'Acts whose own text names Venezuela as the subject: war-powers resolutions directed at hostilities within or against Venezuela, sanctions on the government and its institutions, and duties on countries that import Venezuelan oil.',
      out: 'A war-powers resolution naming no theatre, a cartel proclamation covering the whole hemisphere, and a defense or appropriations bill that carries a Venezuela line among many. Those keep their Congress and War Powers, Diplomacy & Restraint and Peace Through Strength readings and get no Venezuela row.',
      note: 'Added in October 2026 alongside Congress and War Powers, Diplomacy & Restraint, Peace Through Strength, America First and Congress Controls Tariffs, not in place of any of them. Since December 2026 the name states the side this topic measures.',
      pole: 'Supports = sanctions, pressure or military action against Venezuela’s government and its institutions, including the state oil company PDVSA, the central bank, the military and state officials, not only Maduro personally. Opposes = ease sanctions and pressure, or end U.S. military action, against Venezuela’s government and its institutions.'
    },
    election_security: {
      inn: 'Safeguards on who votes and how ballots are handled: eligibility verification (documentary proof of citizenship, ID), voter-roll maintenance, ballot chain-of-custody and handling rules, post-election audits and audit conditions on election funding, and enforcement against fraud or non-citizen voting.',
      out: 'Campaign finance, redistricting, certification of results and Electoral Count Act questions — those are not administration of the ballot.',
      pole: 'The title states the pro-safeguard direction, so advanced = the vote favoured tighter verification and ballot-handling safeguards.',
      note: 'One of two separate election questions. A record can support both ballot safeguards and voting access, oppose both, or split them; nothing ties this topic to Expand Voting Access.'
    },
    voting_access: {
      inn: 'How easy it is to register and to cast a ballot — registration ease, early voting, mail ballots and drop boxes.',
      pole: 'The title states the pro-access direction, so advanced = the vote backed easier registration and more ways to cast a ballot; against = backed narrowing them.',
      note: 'The other half of the pair of election topics, counted separately from Election Security & Ballot Safeguards.'
    },
    gun_rights: {
      inn: 'The scope of the individual right to acquire, keep and carry: concealed and constitutional carry, interstate reciprocity, carry on federal land, protections against registry, purchase-tracking and licensing burdens, and category bans on commonly-owned firearms or magazines.',
      out: 'Screening, removal and storage rules aimed at misuse, which are the other facet (Stronger Gun Safety Laws). Suppressor deregulation and ATF-rule repeal touch this key alone.',
      pole: 'The title states the pro-rights direction, so a share here means “this share of their judged votes widened, or refused to narrow, the right”.',
      note: 'Gun policy is two separate questions, not one, and they are counted separately. A record can support both, oppose both, or one of each. A percentage on one says nothing about the other.'
    },
    gun_safety: {
      inn: 'Screening, removal and storage rules aimed at misuse: background-check expansion, red-flag and extreme-risk orders, assault-style and high-capacity-magazine restrictions, safe-storage requirements, and trafficking and straw-purchase enforcement.',
      out: 'The scope of the right to acquire, keep and carry, which is the other facet (Protect Gun Rights). Trafficking-enforcement funding and safe-storage grants touch this key alone.',
      pole: 'The title states the pro-regulation direction, so a share here means “this share of their judged votes tightened rules aimed at misuse”.',
      note: 'Gun rights and gun safety are not opposites. When a bill does both in opposite directions, like the 2022 Bipartisan Safer Communities Act, which expanded background checks while writing a no-registry guarantee into law, it counts on both topics rather than being forced into one verdict.'
    },
    gun_balance: {
      inn: 'A composite position: keep legal gun ownership but require universal background checks and red-flag laws.',
      note: 'Not one of the two gun questions, and deliberately not counted as one. It states a position on both gun rights and gun safety at once, so it is kept only for politicians whose stated position really is that blend. It does not count toward either gun topic.'
    },
    states_federal_power: {
      inn: 'The preemption question only: when federal and state authority reach the same subject, whose rule governs. State AI and privacy laws, the California vehicle waiver, a state bank charter, state insurance and hemp rules, western water, who runs the schools.',
      out: 'Whether a state may sue or enforce against the federal government (States Suing Washington) and who commands the Guard or may direct state officers (Keep the National Guard Under the Governor). Both were filed here and both are separate questions — a member can want the state’s rule to govern and still oppose giving state attorneys general a new cause of action. Also out: transferring federal LAND decisions to states and counties, which has its own key.',
      note: 'Narrowed in August 2026 to one question: whether federal law overrides state law. It used to answer three different questions at once. The title names a direction on purpose, because a neutral “draw a clear line” wording would read as agreement with something both sides of the question support.',
      pole: 'Supports = when federal and state rules cover the same subject, the state’s rule stands. Opposes = the federal rule overrides the state’s rule.'
    },
    civil_service_control: {
      inn: 'One mechanism: the legal classification of executive-branch employees — which positions sit in the competitive service, which are excepted from it, and what removal and adverse-action protections attach to them. An instrument that creates, restores, expands or restricts an at-will, excepted or policy-influencing personnel CATEGORY, or changes the civil-service protections attached to one.',
      out: 'Agency reorganisations with no classification core; headcount cuts and reductions in force, which are about how many people work there rather than what protections the ones who remain hold; hiring-process reform, including probationary periods; federal-sector collective bargaining and union time, which are labour relations under a different chapter; and “drain the swamp” rhetoric with no formal mechanism behind it.',
      note: 'The title names the direction that expands presidential control, such as moving career policy jobs out of the competitive civil service and its removal protections, because a neutral wording would read as agreement with something both sides of the question support.',
      pole: 'Supports = the President and executive leaders get more power to hire, reassign and remove career government employees. Opposes = career government employees keep their civil-service job protections.'
    },
    checks_balances: {
      inn: 'The general posture only — that Congress and the courts remain a real check on executive power, whoever is president.',
      out: 'Anything with a named mechanism, which belongs to one of the five mechanism keys: war powers, court orders on the executive, the power of the purse, congressional oversight, and states suing Washington.',
      note: 'No roll-call votes are counted here, and none are expected: a general position on checks and balances cannot be settled by any single vote.'
    },
    war_powers: {
      inn: 'Whether a vote of Congress is required before U.S. forces are committed to hostilities — war-powers resolutions, force authorisations, and the privileged resolutions that force the question.',
      out: 'Whether to intervene at all (Diplomacy & Restraint). Members hold the two independently: several who want the U.S. out of a conflict on the merits also vote against the war-powers resolution, and several institutionalists want the vote taken and would then vote yes.',
      pole: 'Advanced = Congress must authorize before U.S. forces are committed to hostilities. Against = the President may commit forces to hostilities without a vote of Congress.'
    },
    judicial_check: {
      inn: 'The reach of a court’s order against the executive branch — nationwide and universal injunctions, contempt, equitable relief, judge-shopping rules.',
      out: 'The ethics and tenure of justices (Supreme Court Reform).'
    },
    power_of_purse: {
      inn: 'Whether the executive must spend what Congress appropriated — impoundment, pocket rescissions, apportionment, funding freezes, reprogramming and transfer authority.'
    },
    congress_oversight: {
      inn: 'Compelling answers FROM the executive branch — subpoenas, document requests, testimony, executive privilege, contempt, inspectors general and notification requirements.',
      out: 'Disclosure BY members — financial disclosure, stock trading and ethics rules — which is Transparency & Anti-Corruption.'
    },
    state_standing: {
      inn: 'Whether states may take the federal government to court over federal enforcement choices that hit them — standing, causes of action, injunctive relief, mandamus.',
      out: 'Whose rule governs where federal and state law meet (Let the State’s Rule Stand) and who commands the Guard.',
      pole: 'Supports = states may sue the federal government over federal enforcement choices that affect them. Opposes = states may not bring those lawsuits.'
    },
    guard_authority: {
      inn: 'Who commands the National Guard — title 32 and title 10 status, federalisation, governor consent, the Insurrection Act, and directing state officers.',
      out: 'Whose rule governs where federal and state law meet, and whether a state may sue the federal government.',
      pole: 'Supports = governors keep command of their National Guard unless the state consents to federal control. Opposes = the President may take command of a state’s National Guard without the governor’s consent.'
    },
    prop_tax: {
      inn: 'Property taxes as a tax-policy question — relief and caps.',
      note: 'Property taxes appear in two places on purpose. This one treats them as tax policy; Lower Property Taxes (Housing) treats the same taxes as a housing affordability question. Both feed the same cost of living picture, and they are not accidental duplicates.'
    },
    property_tax: {
      inn: 'Property taxes as a housing-affordability question — caps that let families and seniors afford to stay in their homes.',
      note: 'The housing side of a deliberate pair. Property Tax Relief treats the same taxes as tax policy.'
    },
    property_rights: {
      inn: 'What a government may do to a parcel its owner holds — take it, or forbid a use of it: eminent domain and condemnation, regulatory takings, the owner’s right to exclude, and local land use regulation aimed at what an owner may do with their own dwelling.',
      out: 'Whether enough housing gets built (Build More Housing) and whether it is affordable (Housing Affordability, Affordable Housing & Renters) — those keys read the same zoning bills for supply and price, not for the owner. Also out: who owns the federal estate, water rights as a farm and ranch interest, and property tax.',
      pole: 'Advanced = the vote strengthened an owner’s hand against the government. Against = it strengthened the government’s.',
      note: 'A vote can count against this topic instead of being left out. Short-term rental licensing and delisting rules limit what an owner may do with their own home, and anyone who cares about property rights deserves to see that vote counted the other way.'
    },
    national_debt: {
      inn: 'The fiscal total — the deficit and the debt taken as a whole: budget resolutions, debt-limit measures, rescissions, and the net fiscal direction of a package.',
      out: 'Which line to cut (Cut Federal Spending & Waste is the programme-cut chip, Audit Spending & the Fed the waste-and-audit one), which tax to change, the balanced-budget framing, and what the money buys.',
      pole: 'Advanced = the vote reduced the deficit. Against = it increased it. Neither direction says anything about whether the underlying programme was worth having; that argument belongs to the programme’s own key.',
      note: 'Judged only from the text that was enacted or reported. When a bill summary lists programs without a total dollar figure, nothing is counted here rather than guessing.'
    },
    border_security: {
      inn: 'Enforcement capacity at and behind the line — agents and support personnel, port-of-entry inspection equipment, surveillance technology, biometric entry and exit, detention, and the state and local cooperation that feeds the federal system.',
      out: 'Mandatory removal itself, which is its own chip (Mass Deportations & Border Security). A bill that does both carries a slice on each with different weights, so neither chip reads as the whole bill. Also out: drug and cartel interdiction, visas and work-based admission, earned status for the long-settled, and criminal sentencing generally.',
      pole: 'Advanced = the vote added enforcement capacity or tightened it.',
      note: 'Tougher penalties for illegal entry and reentry, without more enforcement capacity, count as a smaller connection and weigh less than funding bills: they add no barrier, no agent, no detention bed and no removal authority.'
    },
    immig_fentanyl: {
      inn: 'The drug itself and the organisations that move it: sanctions and anti-money-laundering measures against opioid traffickers, scheduling of fentanyl-related substances, and the narcotics-interdiction share of a border appropriation.',
      out: 'General border staffing and barriers (Strong Border & Enforcement) — an interdiction line inside a border bill is filed here as a secondary slice while the capacity line is filed there, so neither reads as the whole bill. Also out: treatment and the overdose crisis as a health question, drug sentencing in the criminal code, and cannabis.',
      pole: 'Advanced = the vote added sanctions, scheduling or interdiction against fentanyl trafficking. Every instrument on file runs that way; none loosens.'
    },
    deportations: {
      inn: 'Mandatory custody and removal — who the executive must detain and place in removal proceedings, and the money that carries removal out.',
      out: 'Capacity at the line itself: agents, barriers, inspection equipment (Strong Border & Enforcement). The two chips overlap by design on a bill that does both, and a slice is filed on each rather than picking one. Also out: fentanyl and cartel measures, legal admission, and earned status.',
      pole: 'Advanced = the vote widened mandatory detention or removal, or funded it. Every instrument on file runs that way.'
    },
    school_choice: {
      inn: 'Public money spent on schooling outside the district system, and the regulatory room a non-district provider gets: scholarship and voucher accounts spendable at a private school or provider, charter and microschool authorisation, and course-level choice funded outside the district formula.',
      out: 'What the district system is paid (Invest in Public Schools) — the two are scored independently and a record may advance both. Also out: the blended position, who decides what a child is taught (Parental Rights in Schools), and college and trade cost.',
      pole: 'Advanced = the vote created, widened or entrenched a publicly funded option outside the district system, or reduced the regulation of one.',
      note: 'A bill that funds nothing and creates no alternative, and only removes paperwork, counts as a smaller connection, to say exactly that.'
    },
    public_schools: {
      inn: 'The money and staffing of the district system — funding formulas, teacher compensation and supplements, levy protection, and duties the state imposes on and resources through local education agencies.',
      out: 'Money that follows a student out of the district (School Choice & Education Freedom), the blended position, curriculum and parental consent, college cost, and school safety as a firearms question.',
      pole: 'Advanced = the vote funded, staffed or protected the district system. Against = it withdrew a funding protection.',
      note: 'A cut is not treated as a reform. Phasing out “hold harmless” on voted and board levies counts against this topic, because hold harmless is what protects a district’s levy revenue when enrollment or property values fall. Reviewing a program is not treated as a cut: a review bill that reduces no funding counts as smaller support.'
    },
    education_dept: {
      inn: 'Whether the U.S. Department of Education should continue as a federal department.',
      out: 'School funding and staffing (Invest in Public Schools), and state versus federal authority generally (States vs Federal Power).',
      pole: 'Advanced = the vote kept the Department of Education and its federal role. Against = it closed the Department or returned its role to the states.',
    },
    corporate_bailouts: {
      inn: 'Whether taxpayers should rescue corporations, including banks, automakers and other industries.',
      out: 'Ordinary spending cuts and antitrust enforcement (Corporate Accountability).',
      pole: 'Advanced = the vote blocked or ended taxpayer bailouts of corporations. Against = it provided taxpayer bailouts to corporations.',
    },
    edu_parental: {
      inn: 'The parent’s decision rights over their own child’s schooling: consent and notice requirements, the right to inspect or object to instructional material, opt-out rights, and moving the decision to homeschool closer to the parent and further from state review.',
      out: 'How the district system is funded (Invest in Public Schools) and money that follows a student out of it (School Choice & Education Freedom) — a microschool facility bill is filed here only as a secondary slice, because its text is about occupancy codes rather than parental authority. Also out: what the curriculum should say as a rights or speech question.',
      pole: 'Advanced = the vote enlarged what a parent may see, consent to or refuse.',
      note: 'A bill that only changes a curriculum list, without granting a parental right or changing a consent requirement, counts as a smaller connection, to say exactly that.'
    },
    healthcare: {
      inn: 'Whether covered care actually reaches the patient — who is eligible, what is covered, and the plan procedures between the two: eligibility and benefit expansions, telehealth payment parity, preauthorization deadlines and disclosure, and continuity protections on an established prescription.',
      out: 'Price and household cost, the market-competition posture, the blended position, mental health and addiction, rural facilities, mandates on a person’s own care, and the safety net read as a spending question.',
      pole: 'Advanced = the vote widened eligibility or coverage, or removed a procedural barrier to covered care. Against = it contracted them.',
      note: 'A freeze on enrollment and a suspension of payment rates, triggered by a defined Medicaid shortfall and written into law ahead of time, counts against this topic, because a mandatory freeze shrinks coverage.'
    },
    econ_smallbiz: {
      inn: 'The fixed cost of being small — the licence, the permit, the paperwork and the credit line: small-business regulatory budgets, channels for reporting burdensome rules, access to capital, and cheaper routes into a licensed trade.',
      out: 'The size of the federal rulebook generally (Cut Federal Red Tape) and project-level environmental review (Faster Permits & Reviews) — both name occupational licensing and small-business paperwork as out of their own scope, and this is the key they name. Also out: business tax rates and the growth posture, worker-side rules, and large-firm accountability.',
      pole: 'Advanced = the vote lowered the licensing, permitting, paperwork or capital cost a small business carries.'
    },
    transit: {
      inn: 'Moving people without a car, and the money that pays for it: revenue opened to transit capital and service grants, ridership and expenditure accountability, station-area and connectivity planning, transit passes, and protection for a bicycle lane.',
      out: 'Roads, bridges, water systems and the grid; housing supply and the affordability terms inside a housing and transit reinvestment zone — a transit-zone bill whose amendments are about housing terms is filed here only as a secondary slice; the district that captures the tax increment; and vehicle emission rules.',
      pole: 'Advanced = the vote funded, protected or expanded non-car mobility.',
      note: 'A bill that funds nothing and builds nothing counts as only a narrow connection, not as an expansion of service.'
    },
    water: {
      inn: 'The demand side of the water problem — how much is used, by whom, and at what price: landscaping and turf rules on public property, irrigation restrictions, water-efficient landscaping incentives and grants, conservation-based and tiered retail rates, agency water-use reporting and smart controllers, conservation outreach, and a consumption fee that funds water infrastructure.',
      out: 'The supply side — reservoirs, pipelines, recycling and new storage capacity (Water Storage & Infrastructure); drinking-water and wastewater systems as public works (Rebuild Roads & Bridges); a data centre’s cooling water and agricultural water purchases, which have their own guardrail key; and farm and ranch water rights. A vote to build water supply is not a vote to use less of it, and filing one here would print it as a conservation record.',
      pole: 'Advanced = the vote reduced, priced or measured water use. Against = it removed a conservation requirement or its funding.',
      note: 'Every measure on file here is a conservation measure and none goes the other way, so the question is how big the measure is, not which way it goes. A conservation outreach or messaging bill counts as only a narrow connection.'
    },
    climate_action: {
      inn: 'Programmes, subsidies and rules that cut emissions, and their repeal: clean-energy credits, electrification rebates, zero-emission sales mandates and the waivers behind them, international climate finance, state renewable credits and assessments, and emission-reducing equipment credits and procurement.',
      out: 'How much conventional supply there is (Expand Domestic Energy Production) and the all-of-the-above framing. Also out: water conservation, public lands, and how long a project review takes.',
      pole: 'Advanced = the vote created or funded an emissions-reducing programme. Against = it repealed, defunded or taxed one.',
      note: 'A resolution on waiving zero-emission vehicle rules counts here and on Expand Domestic Energy Production in opposite directions, on purpose. A yea removed a limit on conventional vehicle sales and rolled back a state climate rule, and both are true of the same vote.'
    },
    energy_production: {
      inn: 'How much conventional supply and firm generating capacity exists, and how hard it is to retire: leasing and reopened acreage, pipeline authorisation, emergency authorities to expedite production, dispatchable-resource state policy, cost recovery for in-state generation, and the determinations required before an existing plant may close.',
      out: 'Emissions programmes and clean-energy subsidies (Climate Action & Clean Energy), the all-of-the-above framing, who owns the land it happens on, how long the federal review takes (Faster Permits & Reviews), and a data centre’s own power and ratepayer guardrails.',
      pole: 'Advanced = the vote expanded conventional supply or kept generation online. Against = it withdrew an authority or an asset from production.',
      note: 'The mirror image is kept on purpose: ending an energy emergency counts against this topic for the same powers that declaring one counts as advancing it.'
    },
    // ── lands_energy ───────────────────────────────────────────────────────
    // TRANSCRIBED FROM THE MAPPING SITE, same admission as lands_preserve above
    // and the other half of the same mirror. This key has no comment over
    // ISSUE_MAP either; the boundary is argued in consistency.js, in the
    // rationales for 'H.R. 1|119|lands_energy', 'H.J.Res. 131|119|lands_energy',
    // 'H.J.Res. 140|119|lands_energy', 'H.R. 1366|119|lands_energy' and
    // 'H.R. 4090|119|lands_energy', which state the subject in the same words
    // five times ("developing resources on federal land", "mining on the federal
    // estate is the whole of what this chip covers"), state the support direction
    // outright, and name the cousin key that reads the same acreage decision from
    // the other side. No weight, no acreage and no roll count is carried across.
    lands_energy: {
      inn: 'Developing resources on the federal estate: leasing availability on federal acreage, acreage reopened to oil and gas leasing and exploration, royalty rates on it, hardrock mining and the ground a claimant may occupy to work a claim, and a duty on the department holding a mining permit to act on it.',
      out: 'The same acreage decision read for the protection it removes, which is the conservation key — one act, two rows, running opposite ways on purpose. Also out: nullifying an agency rule as a mechanism, which is the red-tape key’s subject wherever striking the rule is the controlling act; how much conventional supply and firm generating capacity exists, which is Expand Domestic Energy Production and takes no view on who owns the ground; and who owns and may transfer the federal estate.',
      pole: 'Advanced = a yea that opened federal acreage to extraction or widened what may be worked on it. Against = a yea that closed or withheld it.',
      note: 'A decision about whether land is open for leasing is this topic’s question in its most direct form. When the action instead removes a protection order, any gain for development is a side effect of that removal, not the action itself.'
    },
    // ── lands_preserve ─────────────────────────────────────────────────────
    // TRANSCRIBED FROM THE MAPPING SITE, NOT FROM A COMMENT OVER ISSUE_MAP: this
    // key has none. The argument is in consistency.js, in the rationales for
    // 'H.J.Res. 78|119|lands_preserve', 'H.J.Res. 131|119|lands_preserve' and
    // 'H.J.Res. 140|119|lands_preserve', which between them state the support
    // direction in as many words, name the cousin key that reads the same acres
    // from the other side, and give the reason a whole category of measure is
    // filed here. Every clause below is a quotation or a close paraphrase of one
    // of those three rows. No weight, no acreage figure and no roll count is
    // carried across — see wall item 2.
    lands_preserve: {
      inn: 'Federal protection kept in place over wild country, and the instruments that remove one: a conservation withdrawal holding acreage back from leasing and exploration, a public land order withdrawing forest land from mineral and geothermal leasing to protect a watershed, an Endangered Species Act listing rule.',
      out: 'The same acres read for what they are opened TO — acreage returned to mineral, geothermal or oil and gas leasing is read on the resource-development key, where the same yea runs the other way, and a reader who thinks one of the two rows must be wrong is reading a mirror pair working as intended. Also out: nullifying an agency rule as a mechanism, which is the red-tape key’s own subject wherever striking the rule is the instrument’s controlling act; emissions programmes and clean-energy subsidies, which name public lands as out of their own scope and point here; and who OWNS and may transfer or manage the federal estate — Keep Public Lands Public, the balance key and local control are three further questions about the public estate, and each keeps its own key, its own chip and its own census.',
      pole: 'Advanced = a federal land or conservation protection kept in place. Against = a yea that strips one — a withdrawal nullified, a listing rule struck.',
      note: 'Wildlife, endangered species, wilderness and watershed measures are all counted here, because there is no separate topic for any of them.'
    },
    housing: {
      inn: 'Affordability as the whole subject — the cost of building and the cost of buying taken together, which is where a bill lands when its own general provisions name housing affordability generally as the subject: density traded for requirements, moderate income housing plans and reporting, parking-requirement limits, ownership-promotion zones, and state housing finance instruments.',
      out: 'Supply mechanics alone (Build More Housing) and subsidy and renter protection alone (Affordable Housing & Renters) — a bill that does two of the three carries a slice on each with different weights rather than one slice here. Also out: the household price basket, property tax, first purchase specifically, homelessness, the owner’s hand against government, and the district that finances a project.',
      pole: 'Advanced = the vote lowered the cost to build or to buy.',
      note: 'A maintenance bill that keeps an existing program workable is given less weight, because keeping a zone workable is a smaller thing than creating it.'
    },
    housing_build: {
      inn: 'Supply mechanics — the regulatory and approval barriers between a parcel and a finished unit: accessory dwelling unit rules and limits on local authority to restrict them, subdivision review and approval, parking-requirement caps, and reporting penalties on a local government that stalls.',
      out: 'Subsidy, tax credits and renter protection (Affordable Housing & Renters), and affordability as a whole (Housing Affordability). Also out: federal environmental review of projects (Faster Permits & Reviews), which names local zoning and housing approvals as out of its own scope and points here; and the owner’s side of the same zoning bill (Private Property Rights).',
      pole: 'Advanced = the vote reduced what a project must satisfy before it may be built, or paid for units to be built.',
      note: 'A bill that deals with only one requirement, such as parking and nothing else, counts as a smaller connection, to say so.'
    },
    housing_support: {
      inn: 'Public money for below-market housing, and the renter’s position in the landlord-tenant code: low-income housing tax credits, housing loan and preservation funds, agency authority to fund income-targeted housing, and notice, termination and increase-freeze duties owed to a tenant.',
      out: 'Making it cheaper or easier to build (Build More Housing) and affordability as a whole (Housing Affordability) — a bill carrying both a subsidy provision and a construction provision is filed on each with different weights. Also out: shelter and services, first purchase, and property tax.',
      pole: 'Advanced = the vote funded below-market housing or added a renter protection.',
      note: 'A housing clause attached as a condition on a transportation tax counts as a smaller connection, because the condition is not the program.'
    },
    tough_on_crime: {
      inn: 'Criminal exposure and time served — what is an offence, at what level, and how long a person or a case stays in the system: offence elements, offence levels, mandatory minimums, sentencing enhancements, and juvenile adjustment and expungement eligibility.',
      out: 'Funding and backing law enforcement itself (Back Law Enforcement), the accountability pairing, sentencing reform in the other direction (Criminal Justice Reform), cannabis, immigration detention and removal, and fentanyl trafficking sanctions.',
      pole: 'Advanced = the vote increased exposure to punishment or time in custody. Every instrument on file runs that way.',
      note: 'A single tougher penalty for one kind of victim is a real but narrow connection.'
    },
    religious_liberty: {
      inn: 'Room for religious exercise and conscience inside a public institution: employment conscience protections and accommodation, recognition for belief-based student organisations that require adherence to their own standards, chaplains, religiously grounded non-participation, prayer and devotional provisions, and observance in public employment.',
      out: 'Equal-treatment law and the balance position, and recognition and anti-discrimination protection (Protect LGBTQ+ Rights) — the two are scored independently and a bill touching both carries a slice on each. Also out: speech and platform censorship, diversity mandates, abortion, and parental consent as a schooling right.',
      pole: 'Advanced = the vote widened protection for religious exercise or conscience. Every instrument on file runs that way.',
      note: 'A single clause sitting beside provisions on another subject counts as a smaller connection, not as what the bill is mainly about.'
    },
    lgbtq_rights: {
      inn: 'Legal recognition and protection on the basis of sexual orientation and gender identity: transition-related care and coverage, custody and housing assignment, pronoun and affirmation duties, participation rules, service eligibility, and statutes that stop assuming an opposite-sex marriage.',
      out: 'Religious exercise and conscience (Religious Liberty Focus), the equal-treatment pairing, diversity mandates, and speech. Also out: parental decision rights over schooling — a parental-affirmation shield is filed here because the protected conduct is defined by refusing a transgender person’s transition, not by parental authority generally.',
      pole: 'Advanced = the vote added or preserved recognition or protection. Against = it subtracted one.',
      note: 'Direction is read from what the bill actually does, whatever purpose it states. Most measures on file go against this topic, and they are included rather than left out.'
    },
    strong_defense: {
      inn: 'What the armed forces are authorised, funded and equipped to do: annual defence authorisations and their end strengths, procurement, military construction and national-security programmes; defence appropriations titles; supply-chain and industrial-base measures; servicemember pay and quality of life; and foreign intelligence collection authority sustained as a counterintelligence tool.',
      out: 'Whether Congress must authorise the use of force, which is a who-decides claim held on both sides of the funding question (Congress and War Powers). Also out: foreign aid and commitments abroad, support for Israel, the restraint and alliance postures, and surveillance seen from the other side (Privacy & Big-Tech Accountability), which carries the mirrored slice.',
      pole: 'Advanced = the vote authorised, funded or equipped the armed forces.',
      note: 'A defense authorization that carries unrelated social policy riders is given less weight than a clean one, because passing it is then not only a vote on defense posture. A spending bill is given less weight than an authorization, because it sets dollar amounts for programs authorized elsewhere and takes no position on force structure or posture.'
    },
    // ── restraint ──────────────────────────────────────────────────────────
    // TRANSCRIBED FROM THE MAPPING SITE. No comment over ISSUE_MAP, and the
    // boundary is argued twice over: in the twelve `restraint` rationales in
    // consistency.js — 'H.Con.Res. 89|119|restraint', 'H.Con.Res. 108|119|restraint',
    // the six Senate withdrawal resolutions of the 119th ('S.J.Res. 83', 90, 98,
    // 104, 163, 184 and 185 on this key), 'H.Amdt. 99|119|restraint', and the
    // appropriations rows 'H.R. 8035|118|restraint' and 'H.R. 815|118|restraint',
    // which state the subject in the same words each time and code both
    // directions of it —
    // and in three entries already in this table, whose `out` lines name this key
    // as the one that holds whether to intervene at all (war_powers,
    // america_first_fp, strong_defense). Clauses below are quotations or close
    // paraphrases of those rows. No weight and no roll count is carried across.
    restraint: {
      inn: 'Whether the United States steps back from military engagement: an order removing U.S. forces from hostilities Congress has not authorised, whether it names a theatre or reaches any of them, and the repeal of a standing authorisation for the use of military force. Read from the other direction, an appropriation that sustains a military engagement already under way.',
      out: 'Whether a vote of CONGRESS is required before forces are committed, which is a claim about who decides and is held by members on both sides of this one (Congress and War Powers) — every withdrawal resolution on file carries a row on each. Also out: what the armed forces are authorised, funded and equipped to do; foreign aid levels and commitments abroad; and support for a specific partner or conflict, which have their own keys.',
      pole: 'Advanced = a yea that ordered forces out of an unauthorised engagement, or narrowed what may be done without asking Congress again. Against = a yea that sustained or deepened one.',
      note: 'An order to withdraw troops and a repeal of a war authorization are not the same thing. A repeal orders no withdrawal and does not affect a conflict already under way, so it counts as one fewer basis for a future deployment, not as a step back from one under way. A funding vote that arms an ally without sending U.S. forces into combat is read just as narrowly.'
    },
    privacy_rights: {
      inn: 'Who may collect, hold, move or act on data about a person: police use of genetic and third-party genomic data, government scoring of individuals, employer collection and device mandates, minors’ default settings and age verification, foreign-adversary limits on sequencing data, camera and tracking systems, and foreign intelligence collection authority.',
      out: 'What a rule should say about a sector as a rulebook question — Cut Federal Red Tape names this key as the holder of data and platform duties. Also out: speech and censorship, digital assets, platform competition and consumer finance, and defence authorisation as a posture question (Peace Through Strength), which carries the mirrored slice on the same collection authority.',
      pole: 'Advanced = the vote constrained collection or use. Against = it extended or mandated it.',
      note: 'Direction is read from what the provision actually does. Turning an optional disclosure of student directory information into a required one counts against this topic, whatever the stated reason for sharing. A renewal that also adds approval and audit requirements for searches is not given full weight, because on balance it expands data collection rather than clearly limiting it.'
    },
    gov_transparency: {
      inn: 'What the public is entitled to be told about officeholders, and about the basis on which a decision was made: release of settlement and ethics records, conflict-of-interest and divestment rules, candidate and earmark disclosure, publication of the factual material relied on in rulemaking, and performance reporting by providers paid with public money.',
      out: 'Campaign and outside money, the member stock trading ban as its own chip, auditing agencies and the Federal Reserve, term limits, the practical-reform blend, and administration of the ballot.',
      pole: 'Advanced = the vote required more disclosure. Against = it required less.',
      note: 'A disclosure requirement that covers only one program’s provider reports counts as a narrow connection, not as a transparency record.'
    },
    // Argued out in alignment-tool.js in September 2026 and transcribed here in the
    // same pass. It is the ordinary source — the comment block over the key — and it
    // was written because the key had none: two federal waves declined to map a
    // measure onto rural_ag in writing, each saying the boundary was not on file.
    rural_ag: {
      inn: 'The operating economics of farming and ranching as a business: commodity programmes, crop insurance and reference prices, the cost and legality of running a herd or repairing the equipment, working-farm and working-animal land kept in production, and farm and ranch water rights, which the private-property and water-conservation comments both send here by name.',
      out: 'Rural broadband and rural infrastructure as public works \u2014 the keyword list carries the phrase, and a keyword match is not a mapping. Also out: an emissions rule that happens to name farm equipment (Climate Action, whose written boundary is emissions, and whose own refusal says the commodity the equipment is used on is not the subject); reducing or pricing water demand (Water Conservation) and building water supply (Water Storage & Infrastructure); a data centre\u2019s agricultural water purchases (Data Centers & Water); what a government may take from a parcel (Private Property Rights); and rural health facilities.',
      pole: 'Advanced = the vote favoured the working farm or ranch \u2014 funded it, cut a cost it carries, or removed a restriction on it. Against = it ran the other way.',
      note: 'Every bill counted on this topic so far supports farmers and ranchers, but that does not guarantee the next one will.'
    },
    cut_spending: {
      inn: 'Taking money back or holding it down, line by line: rescissions of unobligated balances, instructions to find net spending reductions, account-level reduction amendments, eligibility and work-requirement tightening recorded as the reductions they are, and offsets that cancel an existing appropriation.',
      out: 'The fiscal total and whether the deficit moved (Tackle the National Debt), auditing and waste as a process question, the balanced-budget framing, tax rates, and what the money buys — a Medicaid title is filed here for the reduction and on the programme’s own key for the contraction, and the reader is shown both.',
      pole: 'Advanced = the vote cancelled, reduced or held down federal spending.',
      note: 'If the same law’s tax provisions move the overall budget the other way, that is counted on its own topic rather than canceled out here. A reporting requirement counts as a smaller connection with less weight, because it is not a cut.'
    },
    // Air quality key (Dec 2026), transcribed from the SCOPE / POLARITY comment over the key in issue-map.js.
    air_quality: {
      inn: 'Rules, standards and programmes about the pollutants people breathe: soot and fine particles, ozone and smog, nitrogen oxides, engine and ship emission standards under the Clean Air Act, winter inversions, dust from dry lakebeds, and state air-quality permits and plans.',
      out: 'Programmes and credits aimed at greenhouse gases and clean energy (Climate Action & Clean Energy), zero-emission vehicle sales rules (Electric-Vehicle Rules & Credits), a data centre’s own pollution guardrails, lakebed dust as part of saving the Great Salt Lake, and how long a permit review takes.',
      pole: 'Advanced = the vote set, kept or tightened limits on air pollution, or funded steps that cut it. Against = it repealed, cancelled, weakened or exempted sources from those limits.',
    },
    special_prosecutor: {
      inn: "Appoint a special prosecutor to investigate Hillary Clinton.",
      out: "General anti-corruption investigations, which stay under Transparency & Anti-Corruption.",
      pole: "Advanced = the vote advanced this policy: Appoint a special prosecutor to investigate Hillary Clinton. Against = the vote opposed it.",
    },
    legal_immigration_limits: {
      inn: "Limit legal immigration and place stricter controls on visas.",
      out: "Green cards and other pathways for legal immigrants (Modernize Legal Immigration), H-1B visas, and unauthorized border crossings.",
      pole: "Advanced = the vote advanced this policy: Limit legal immigration and place stricter controls on visas. Against = the vote opposed it.",
    },
    drinking_water: {
      inn: "Set and enforce health protections for safe drinking water.",
      out: "Water conservation (Water Conservation) and water storage projects (Water Storage & Infrastructure).",
      pole: "Advanced = the vote advanced this policy: Set and enforce health protections for safe drinking water. Against = the vote opposed it.",
    },
    vaccine_policy: {
      inn: "Support science-based vaccination programs and access to vaccines.",
      out: "Personal choice over medical mandates (Medical Freedom), drug and vaccine liability (Drug & Vaccine Liability), and pandemic preparation (Pandemic Preparedness).",
      pole: "Advanced = the vote advanced this policy: Support science-based vaccination programs and access to vaccines. Against = the vote opposed it.",
    },
    // Congressional Accountability key (Dec 16, 2026, PD-339), transcribed from the SCOPE / POLARITY comment over the key in issue-map.js.
    congress_accountability: {
      inn: 'Rules on how Congress holds its own members, staff and offices to account: criminal background checks for congressional staff, disclosure of staff ties to and payments from foreign governments, and House or Senate rules that apply checks and standards to Congress itself.',
      out: 'Member pay (Congressional Pay), member stock trading and wider ethics and disclosure law (Transparency & Anti-Corruption), and Congress checking the executive branch.',
      pole: 'Advanced = the vote added, kept or tightened checks, disclosure or rules that apply to Congress, its members or its staff. Against = it dropped, loosened or blocked them.',
    },
    // Prior Authorization Reform key (Dec 16, 2026, PD-339), transcribed from the SCOPE / POLARITY comment over the key in issue-map.js.
    prior_auth_reform: {
      inn: 'Rules on how health plans, including Medicare Advantage, Medicaid managed care and private insurers, require approval before they cover care: electronic request systems, decision deadlines, public reporting of approval and denial rates, and limits on denials made by software or artificial intelligence without a clinician\'s review.',
      out: 'Premium tax credits (ACA Premium Tax Credits), the size and benefits of Medicare (Protect Medicare), drug prices, price posting (Health Care Price Transparency) and general rules for artificial intelligence.',
      pole: 'Advanced = the vote added, kept or tightened rules on how plans use prior authorization. Against = it repealed, loosened or blocked them.',
    },
    // Drug & Vaccine Liability key (Dec 18, 2026), transcribed from the SCOPE / POLARITY comment over the key in issue-map.js.
    // Long-Term Mortgages key (Dec 27, 2026), transcribed from the SCOPE / POLARITY comment over the key in issue-map.js.
    housing_long_term_mortgages: {
      inn: 'Very long mortgage terms: 50-year mortgages and other proposals to stretch home loans well past the standard 30 years.',
      out: 'Help for first-time and young buyers such as down payments and starter homes (Help First-Time Buyers), housing supply and zoning (Build More Housing), and affordability as a whole (Housing Affordability).',
      pole: 'Advanced = the vote offered, backed or expanded 50-year or other very long mortgage terms. Against = it rejected, blocked or limited such terms.',
    },
    // SNAP Nutrition Rules key (Dec 27, 2026), transcribed from the SCOPE / POLARITY comment over the key in issue-map.js.
    snap_nutrition_rules: {
      inn: 'What SNAP benefits may be spent on: nutrition rules such as barring sugary drinks, candy or other unhealthy items, and MAHA-style healthy-food rules for SNAP purchases.',
      out: 'SNAP funding, benefit size, state cost-sharing and who qualifies (SNAP Food Assistance), SNAP work requirements (Safety Net Work Requirements) and general food additive or dye rules (Food Safety).',
      pole: 'Advanced = the vote restricted what SNAP can buy or added nutrition rules. Against = it kept SNAP purchases unrestricted or blocked such rules.',
    },
    // Federal Role in Child Care key (Dec 27, 2026), transcribed from the SCOPE / POLARITY comment over the key in issue-map.js.
    bitcoin_crypto_support: {
      inn: 'Whether to back Bitcoin and other cryptocurrencies and support their adoption, use and mining in the United States, including a strategic Bitcoin reserve.',
      out: 'Rules for digital-asset markets, consumer and privacy protections, stablecoins and a government digital dollar (Cryptocurrency Rules & Digital Dollar).',
      pole: 'Advanced = the vote backed Bitcoin or crypto or supported their adoption. Against = it opposed Bitcoin or crypto or worked against their adoption.',
    },
    national_monuments_heritage: {
      inn: 'National monuments, memorials and statues honoring American history, and the historic names of national landmarks.',
      out: 'Protection of public lands and national parks (Protect Public Lands) and civics teaching (Civics Education).',
      pole: 'Advanced = the vote built or funded such monuments or restored historic names. Against = it removed such monuments or dropped historic names.',
    },
    teacher_tenure: {
      inn: 'Tenure protections for public school teachers, and proposals to end tenure or tie pay to merit.',
      out: 'School funding and teacher pay levels (Invest in Public Schools) and school choice (School Choice).',
      pole: 'Advanced = the vote kept or strengthened teacher tenure. Against = it ended or weakened teacher tenure.',
    },
    chronic_disease_research: {
      inn: 'Federal efforts to investigate and address the causes of rising chronic illness.',
      out: 'Food dyes and additives (Food Dyes & Additives), pesticide review (Pesticide Review & Safety Rules) and general FDA oversight (Food Safety & FDA Oversight).',
      pole: 'Advanced = the vote funded or launched federal chronic disease efforts. Against = it cut or blocked them.',
    },
    counterterrorism: {
      inn: 'Defeating ISIS and other terrorist groups, and stopping their recruiting, including online.',
      out: 'Overall military strength (Peace Through Strength), strikes on drug cartels (Military Strikes on Cartels) and military detention (Guantanamo Bay Detention).',
      pole: 'Advanced = the vote acted to defeat those groups or cut off recruiting. Against = it pulled back from those efforts.',
    },
    counter_extremism: {
      inn: 'Federal efforts to identify and counter radical extremist ideology and radicalization inside the United States.',
      out: 'Military campaigns against terrorist groups abroad (Counterterrorism & ISIS) and surveillance powers (FISA Section 702 Surveillance).',
      pole: 'Advanced = the vote created or funded such efforts. Against = it ended or blocked them.',
    },
    hbcu_funding: {
      inn: 'Federal funding and support for historically Black colleges and universities.',
      out: 'College costs and student debt generally (Lower College & Trade Costs).',
      pole: 'Advanced = the vote kept or increased HBCU funding. Against = it cut HBCU funding.',
    },
    guantanamo_detention: {
      inn: 'Whether the detention center at Guantanamo Bay stays open for terrorism suspects.',
      out: 'Military campaigns against terrorist groups (Counterterrorism & ISIS) and criminal justice reform (Criminal Justice Reform).',
      pole: 'Advanced = the vote kept the detention center open. Against = it moved to close it.',
    },
    originalist_judges: {
      inn: 'Appointing judges and justices who interpret the Constitution as originally understood.',
      out: 'Ethics codes and term limits for Supreme Court justices (Supreme Court Reform).',
      pole: 'Advanced = the vote appointed or confirmed such judges. Against = it blocked such judges.',
    },
    cuba_policy: {
      inn: 'U.S. pressure on Cuba\'s government, including sanctions and limits on travel and business.',
      out: 'Policy toward Venezuela (Venezuela) and overall military posture (Peace Through Strength).',
      pole: 'Advanced = the vote kept or increased pressure on Cuba. Against = it eased pressure or opened relations.',
    },
    syria_policy: {
      inn: 'Protecting Syrian civilians and refugees, including safe zones in the region.',
      out: 'Refugee and asylum rules at the U.S. border (Remain in Mexico & End Catch and Release) and diplomacy and restraint generally.',
      pole: 'Advanced = the vote backed safe zones or protection for Syrian civilians. Against = it opposed them.',
    },
    interrogation_policy: {
      inn: 'Whether harsh interrogation methods such as waterboarding may be used on terrorism suspects.',
      out: 'Detention at Guantanamo Bay (Guantanamo Bay Detention) and counterterrorism campaigns.',
      pole: 'Advanced = the vote allowed such methods. Against = it banned such methods.',
    },
    remittance_restrictions: {
      inn: 'Restrictions or bans on money transfers sent from the United States to certain foreign countries.',
      out: 'Deportations (Mass Deportations & Interior Enforcement) and immigrant benefit eligibility.',
      pole: 'Advanced = the vote restricted or banned such transfers. Against = it kept them unrestricted.',
    },
    law_school_accreditation: {
      inn: 'Who accredits law schools, including the American Bar Association\'s role.',
      out: 'College costs (Lower College & Trade Costs) and DEI programs (End DEI Programs).',
      pole: 'Advanced = the vote changed or removed that accreditor role. Against = it kept it.',
    },
    federal_childcare_role: {
      inn: 'Whether the federal government should fund or provide childcare services at all: the federal role itself, including whether federal help reaches family, relative or stay-at-home care.',
      out: 'Support or opposition to specific subsidized childcare programs, child-care costs and access to pre-K and early learning (Affordable Child Care), the child tax credit (Child Tax Credit) and paid family leave (Paid Family & Medical Leave).',
      pole: 'Advanced = the vote had the federal government fund or provide childcare. Against = it ended, cut or barred a federal role in providing childcare.',
    },
    pharma_liability: {
      inn: 'Federal liability shields, lawsuit immunity, damages caps and state tort preemption covering pharmaceutical, vaccine and medical-product manufacturers, distributors or prescribers, including the PREP Act, the 1986 Vaccine Injury Compensation Program civil-lawsuit bar, COVID-19 vaccine immunity and FDA-approved product liability shields.',
      out: 'Vaccine mandates and workplace or school medical requirements (Medical Freedom), prescription drug pricing and PBM rules (Lower Prescription Drug Prices), general corporate governance (Corporate Accountability) and routine FDA approval standards (Food & Drug Safety).',
      pole: 'Advanced = the vote ended, repealed or narrowed pharmaceutical, vaccine or medical-product liability shields to restore patients\' right to sue in court. Against = it preserved, expanded or added those liability shields, damages caps or tort preemption.',
    },
  };

  // The three data-center keys and the three tariff keys were argued out as
  // FAMILIES, in one comment each, and the point of both comments is the same: three
  // flat keys let a record be pro-growth yet cost-skeptical at once, because the
  // tension is the data and not an editorial caveat. So the family note is stored
  // once and stamped onto its members rather than retyped three times.
  var FAMILIES = [
    { keys: ['datacenter_growth', 'datacenter_water', 'datacenter_power'],
      note: 'One of three separate data center topics. Keeping them separate means a record can support data center growth while being skeptical about water or power use. That tension is part of the record, not something to smooth over.' },
    { keys: ['tariffs_growth', 'tariffs_prices', 'tariffs_authority'],
      note: 'One of three separate tariff topics, so a record can support tariffs while being skeptical about their costs or about who has the authority to impose them.' }
  ];
  FAMILIES.forEach(function (f) {
    f.keys.forEach(function (k) {
      var e = SCOPE[k] || (SCOPE[k] = {});
      if (!e.note) e.note = f.note;
    });
  });
  // Sides stated on Dec 29, 2026 for keys that left the no-pole table and have
  // no argued-out scope of their own (their one-line definition stays in DEFS).
  var SIDES_POLES = {
    tariffs_authority: 'Supports = Congress must approve or keep control over tariffs. Opposes = the President may set tariffs on his own without new action by Congress.',
    homeless: 'Supports = fund housing, shelter and treatment services for people experiencing homelessness. Opposes = cut or limit funding for those services.',
    medical_freedom: 'Supports = protect personal choice over vaccines and limit government medical mandates. Opposes = keep or allow government vaccine and medical mandates.',
    crypto_cbdc: 'Supports = back private cryptocurrency with clear federal rules and block a government digital dollar. Opposes = restrict private cryptocurrency or allow a government digital dollar.',
    datacenter_water: 'Supports = require data centers to disclose and limit their water use so local supplies are protected. Opposes = let data centers use water without added disclosure or limits.',
    datacenter_power: 'Supports = make data centers pay for the power and grid upgrades they need so other customers’ bills don’t rise. Opposes = let data centers connect without added rules on who pays.',
    tariffs_prices: 'Supports = cut, exempt or offset tariffs to hold down prices for households and businesses. Opposes = impose or keep tariffs even when they raise prices.',
    tariffs_growth: 'Supports = use tariffs to protect American industry and jobs and gain leverage in trade. Opposes = lower or remove tariffs in favor of freer trade.'
  };
  Object.keys(SIDES_POLES).forEach(function (k) { (SCOPE[k] || (SCOPE[k] = {})).pole = SIDES_POLES[k]; });
  // The five mechanism keys under Congress-as-a-check state their polarity once,
  // together, in the shipped comment: every one of them is a WHO-DECIDES claim, so a
  // member may hold one way on one and the other way on another without any
  // inconsistency — which is exactly the distinction the retired umbrella key could
  // not draw.
  var MECH_POLE = 'A who-decides claim: advanced = the position in the title, against = the executive’s side of the same question. A record may go one way here and the other way on a neighbouring mechanism without inconsistency.';
  // …and only onto the three of the six the engine will read a side on. The list is
  // written out rather than filtered through noPole() at load time on purpose: this
  // file may be parsed before stance-helpers.js publishes its table, and a
  // load-order-dependent stamp is a bug that only shows up in one script order.
  // war_powers, state_standing and guard_authority left that table on Dec 29, 2026
  // and carry their own poles — read() enforces that precedence whatever is stamped here.
  ['judicial_check', 'power_of_purse', 'congress_oversight']
    .forEach(function (k) { if (SCOPE[k] && !SCOPE[k].pole) SCOPE[k].pole = MECH_POLE; });

  // ── THE THREE SENTENCES THAT ARE DOCTRINE, NOT PER-KEY COPY ────────────────
  // These are the rules stated over _RD_NO_POLE in stance-helpers.js, in the
  // reader's words. They are printed for whole CLASSES of key, so they are stated
  // once here — a per-key copy would be a second place for the same rule to live.
  var POLE_DEFAULT = 'The title above is the direction. A vote counted as “advanced” moved toward it; “against” moved away from it.';
  var POLE_BALANCE = 'This key has no for-or-against. It states a blend of two positions, so the record engine will not read a side on it and no pattern is published here — only the inventory of what is on file.';
  var POLE_NONE = 'This key names a subject or a contested authority rather than a proposition, so the record engine will not read a side on it. An arithmetic direction exists in the mappings, but printing it would assert a pole nobody curated.';
  var NO_DEF = 'No definition on file yet.';
  // ONE-LINE DEFINITIONS, for the keys whose argued-out scope (SCOPE above) was never
  // written. Plain, neutral and factual: what the issue is about, not which side is
  // right. The key's own chip is still the position statement; this line says what
  // the topic is. A key whose SCOPE entry has its own sentence (`inn`) ignores this
  // table; a key in neither still gets the honest blank, NO_DEF. Display copy only:
  // nothing here is read by scoring, mapping, direction or promotion.
  var DEFS = {
    lands_balance: "A middle-ground view of federal land: allow some grazing, recreation and limited energy use, while keeping the most sensitive wild areas protected.",
    lands_local: "Whether decisions about federal land should shift from Washington to state and county governments.",
    tribal_consultation: "Whether the federal government must consult tribal governments, and respect their sovereignty, before decisions that affect tribal land, resources and cultural sites.",
    lands_keep_public: "Whether federal public lands should stay in public ownership rather than be sold or transferred to states or private developers.",
    mine_cleanup: "Cleaning up abandoned mines and setting limits on mining waste left on public land.",
    lower_taxes: "Lowering income and business tax rates, with the aim of a smaller government role.",
    tax_middle_class: "Tax cuts aimed at middle-income households, such as credits or a larger standard deduction.",
    wealth_inequality_tax_fairness: "Whether the highest-earning households and largest corporations should pay a larger share of taxes.",
    gov_waste: "Cutting duplicate programs and improper payments before any tax increase.",
    doge: "Whether to keep, fund and write into law the Department of Government Efficiency (DOGE).",
    gov_balance: "A middle-ground view on the federal budget: balance it over time using both spending cuts and closing tax loopholes.",
    gov_services: "Protecting Social Security, Medicaid and other public services, including by raising taxes on top earners if needed.",
    social_security: "Protecting Social Security and Medicare benefits from cuts or privatization.",
    immig_legal: "Expanding and speeding up legal immigration, especially merit-based and employment visas.",
    immig_balance: "A middle-ground view on immigration: strong border security paired with earned legal pathways.",
    immigration_reform: "Whether long-settled immigrants should be able to earn a path to citizenship.",
    birthright_citizenship: "Whether children born on U.S. soil keep automatic citizenship, as the Fourteenth Amendment has long been read.",
    edu_balance: "A middle-ground view on schools: fund public schools fully while letting some funding follow students to other options.",
    edu_college_cost: "Making college and trade school more affordable and reducing student debt.",
    student_debt_college_access: "Relief for student debt and wider access to college for students who might not otherwise attend.",
    child_care: "Lowering child-care costs and expanding pre-K and early learning.",
    paid_leave: "Whether workers should be guaranteed paid time off for a new child or a serious family or medical need.",
    family_support: "Government help with the cost of raising children, such as an expanded child tax credit.",
    healthcare_market: "Lowering health costs through competition and price transparency.",
    health_drug_prices: "Capping or negotiating the prices of prescription drugs.",
    health_balance: "A middle-ground view on health care: keep private insurance and add a public option to compete with it.",
    healthcare_costs: "Bringing down the price of health care, hospital bills and medical services for families.",
    health_mental: "Expanding mental-health care and addressing the opioid and fentanyl crisis.",
    health_rural: "Keeping rural hospitals, maternity wards and emergency care open and funded.",
    safety_net_work_requirements: "Whether adults able to work must work, train or volunteer to keep Medicaid or SNAP benefits.",
    medical_freedom: "Personal choice over vaccines and over government medical mandates.",
    public_health_vs_chemical_liability: "Whether chemical and pesticide makers can be sued over health harm, including state failure-to-warn claims.",
    pesticide_rules: "How strictly pesticides are reviewed and labeled, and whether makers stay answerable in court for the harm they cause.",
    econ_growth: "Rolling back federal business regulation and keeping taxes low to encourage hiring and investment.",
    econ_trade: "Using tariffs and trade rules to defend American manufacturing and jobs.",
    tariffs_china: "Using tariffs to counter China and unfair trade practices.",
    econ_balance: "A middle-ground view on the economy: support business growth while keeping worker protections such as overtime and benefit rules.",
    econ_workers: "Raising the minimum wage and strengthening protections for workers.",
    econ_corp_account: "Using antitrust and anti-price-gouging enforcement to check large corporations.",
    corporate_bailouts: "Whether taxpayers should bail out corporations.",
    education_dept: "Whether the U.S. Department of Education should continue as a federal department.",
    infrastructure: "Public investment in roads, bridges, water systems and the power grid.",
    broadband: "Bringing fast, affordable internet to rural and underserved communities.",
    water_storage: "Building reservoirs, pipelines and water recycling to secure future water supply.",
    great_salt_lake: "Whether to keep the Great Salt Lake from drying up, including water for the lake, dust from the exposed lakebed, and wildlife that depends on it.",
    enviro_balance: "A middle-ground view on environment and the economy: protect clean air and water while keeping farming, energy and other jobs going.",
    enviro_energy: "Relying on a mix of energy sources (gas, nuclear and renewables) to keep power reliable and affordable.",
    disaster_resilience: "Preparing for wildfires, floods and droughts, and speeding recovery afterward.",
    cost_living: "Making lower rent, grocery, gas and utility prices the top economic priority.",
    homeless: "How to respond to homelessness: shelter, mental-health and addiction services, and keeping public spaces clear.",
    housing_first_time: "Helping first-time and younger buyers afford a home.",
    back_police: "Funding police and imposing tougher penalties for violent crime.",
    justice_balance: "A middle-ground view on policing: fund police while adding training, body cameras and accountability for misconduct.",
    justice_reform: "Reforming sentencing and reducing the number of people in prison.",
    cannabis_reform: "Legalizing or decriminalizing cannabis and clearing past low-level convictions.",
    pro_life: "Protecting unborn life through limits on abortion.",
    repro_balance: "A middle-ground view on abortion: allow early-term access with limits and clear exceptions.",
    pro_choice: "Protecting access to abortion and other reproductive health care.",
    rights_balance: "A middle-ground view on civil rights: protect equal treatment in jobs and housing while also protecting religious conscience.",
    free_speech: "Protecting free speech and limiting censorship by government and large technology companies.",
    end_dei: "Ending government and school requirements for diversity and inclusion programs, in favor of merit-based decisions.",
    foreign_balance: "A middle-ground view on foreign policy: keep a strong military but work through NATO and allied diplomacy.",
    no_new_wars: "A pledge that the United States will not start any new wars.",
    america_first: "Putting U.S. interests first and avoiding foreign entanglements.",
    ukraine_aid: "Whether the U.S. should send further aid to Ukraine, through supplemental spending and security or economic assistance.",
    iran_hostilities: "Whether Congress must authorize U.S. military hostilities against Iran, and end any it has not authorized.",
    israel_military_aid: "Whether the U.S. should keep providing military aid and arms sales to Israel.",
    veterans: "Better health care, benefits and support for people who served in the military.",
    tech_innovation: "Letting American technology and AI companies innovate with few regulatory limits.",
    crypto_cbdc: "Setting clear rules for digital assets, and whether to create a government digital dollar.",
    tech_balance: "A middle-ground view on technology: allow innovation but require data-privacy, online-safety and age-verification rules.",
    election_integrity: "Securing elections through measures such as voter ID and audits.",
    voter_id: "Requiring photo ID to vote and tightening safeguards against voter fraud.",
    democracy_balance: "A middle-ground view on voting: require voter ID while keeping early voting and mail ballots widely available.",
    redistricting_gerrymandering: "Whether congressional and legislative maps should be drawn by independent, nonpartisan processes rather than by partisan legislators.",
    term_limits: "Whether members of Congress should face a limit on how long they can serve.",
    epstein_files_transparency: "Whether the federal government must release its Epstein files in full and on the deadline set by law.",
    campaign_finance: "Limiting large donations and super-PAC spending in elections.",
    audit_spending: "Auditing federal agencies and the Federal Reserve and rooting out wasteful spending.",
    fed_independence: "Keeping the Federal Reserve independent, so presidents cannot fire its governors or set interest rates.",
    end_fed: "Abolishing the Federal Reserve.",
    stock_trading_ban: "Banning members of Congress from trading individual stocks while in office.",
    scotus_reform: "Setting an ethics code and term limits for Supreme Court justices.",
    reform_balance: "A middle-ground view on government reform: make government work better through efficiency, ethics and accountability.",
    senate_filibuster: "Whether to keep the Senate rule that most legislation needs 60 votes to advance.",
    tariffs_growth: "Using tariffs to bring manufacturing back to the U.S., protect American jobs and gain leverage in trade disputes.",
    tariffs_prices: "Limiting the effect of tariffs on household prices, such as through exemptions or relief for families.",
    tariffs_authority: "Whether Congress or the President has the power to set tariffs, and how far presidential tariff power should reach.",
    datacenter_growth: "Welcoming data-center and AI investment for the jobs, tax revenue and economic competitiveness it can bring.",
    datacenter_water: "Whether data centers must show that their water use will not strain scarce local water supplies.",
    datacenter_power: "Who pays for the electricity data centers use, and whether they must supply their own power rather than raise utility bills for other customers.",
    // More keys pass (Dec 2026): the 26 keys added to the register.
    medicare: "Whether Medicare benefits and eligibility for seniors and people with disabilities should be protected from cuts or privatization.",
    medicaid: "Whether Medicaid and CHIP funding and eligibility for low-income families, children, seniors and people with disabilities should be kept or widened.",
    aca_subsidies: "Whether to extend the enhanced ACA premium tax credits for eligible households buying marketplace plans. Treasury pays the credit straight to the household’s insurer to lower the monthly premium, not to doctors.",
    insurer_subsidy_distortion: "Whether federal premium subsidies paid straight to health insurers prop up or inflate premiums and distort the insurance market, and should be curbed or replaced.",
    ivf_access: "Whether in vitro fertilization (IVF) and other fertility treatment should be legally protected and easier to afford.",
    minimum_wage: "Whether to raise the federal or state minimum wage, including the minimum for tipped workers.",
    union_rights: "Whether workers’ rights to form unions and bargain collectively should be protected or widened.",
    debt_ceiling: "Whether Congress should raise or suspend the legal limit on federal borrowing so the government can pay bills it already owes.",
    ai_regulation: "Whether to set safety, testing and transparency rules for artificial intelligence, and who should set them.",
    kids_online_safety: "Whether online platforms must take steps to protect children, such as safer default settings, age checks and parent controls.",
    section_230: "Whether to keep the 1996 law that says websites are not treated as the publisher of what their users post.",
    china_policy: "How firm a line the United States should take with China’s government on technology, investment, land and military deterrence.",
    taiwan_support: "Whether the United States should back Taiwan with arms sales, security aid and closer ties.",
    tiktok_ban: "Whether TikTok and other apps controlled by a foreign adversary must be sold to new owners or banned in the United States.",
    russia_sanctions: "Whether the United States should keep and tighten sanctions on Russia’s government, banks and oil trade.",
    nato_commitment: "Whether the United States should stay in NATO and keep its pledge to defend member countries.",
    daca_dreamers: "Whether people brought to the U.S. as children (Dreamers) should keep DACA protection and get a path to legal status.",
    asylum_rules: "How strict the rules should be for people asking for asylum at or inside the U.S. border.",
    h1b_visas: "Whether to keep and expand H-1B visas, which let U.S. employers hire skilled foreign workers.",
    proof_of_citizenship: "Whether people must show documents proving U.S. citizenship to register to vote in federal elections.",
    mail_voting: "Whether voting by mail and absentee ballots should be kept or widened.",
    electoral_college: "Whether to keep the Electoral College or choose the president by national popular vote.",
    nuclear_power: "Whether to build more nuclear power plants, including new small reactors, and keep existing plants running.",
    nuclear_waste_storage: "Whether to license and build places to store or bury spent nuclear fuel and high-level waste, or block them.",
    ev_mandates: "Whether to keep rules and tax credits that push a growing share of new cars and trucks to be electric.",
    death_penalty: "Whether to keep and use the death penalty, and for which crimes.",
    police_reform: "Whether to set national rules on police use of force and misconduct, such as limits on chokeholds and changes to qualified immunity.",
    trans_athletes: "Whether transgender students and athletes may play on sports teams that match their gender identity.",
    // More keys pass, batch 2 (Dec 2026): 26 more keys.
    child_tax_credit: "Whether to keep and expand the federal child tax credit, including for families with low earnings.",
    snap_benefits: "Whether to protect SNAP (food stamp) funding and who is eligible for it.",
    postal_service: "Whether to keep the U.S. Postal Service public and funded, or to privatize it or cut its service.",
    antitrust_big_tech: "Whether to use antitrust law to break up or restrain the largest technology companies.",
    chips_manufacturing: "Whether to keep public grants and tax credits that bring chip plants and other advanced factories to the U.S.",
    retirement_savings: "Whether to expand access to 401(k)s and other retirement savings plans and the tax breaks that go with them.",
    insulin_costs: "Whether to cap what patients pay out of pocket for insulin.",
    opioid_crisis: "Whether to fund treatment, overdose-reversal drugs and prevention to fight the opioid crisis.",
    food_safety: "Whether to limit artificial dyes, additives and ultra-processed ingredients in food.",
    food_drug_safety: "Whether to fund and strengthen federal food and drug safety oversight, including FDA and USDA food inspection.",
    gmo_rules: "Whether to require clear labels and strong safety review for genetically engineered (GMO) foods, and let states set their own rules.",
    mifepristone: "Whether the abortion pill mifepristone should stay available, including by telehealth and mail.",
    contraception_access: "Whether to protect access to birth control, including over-the-counter sales and insurance coverage.",
    federal_workforce_cuts: "Whether to shrink the federal workforce through layoffs, buyouts and hiring freezes.",
    usaid_foreign_aid: "Whether to close or cut back USAID and reduce U.S. foreign aid.",
    congress_pay: "Whether to freeze or limit pay for members of Congress, including docking pay when the budget is late.",
    scotus_ethics: "Whether Supreme Court justices should follow a binding ethics code with gift, disclosure and recusal rules.",
    dc_statehood: "Whether Washington, D.C. should become a state with full representation in Congress.",
    dc_home_rule: "Whether D.C.'s own laws and its Home Rule Act stay with its elected local government, or Congress can override or repeal them.",
    puerto_rico_status: "Whether Puerto Rico should be admitted as a state if its voters choose that.",
    ranked_choice_voting: "Whether states and cities should be allowed to use ranked-choice voting.",
    foreign_election_interference: "Whether to block foreign money, hacking and influence campaigns aimed at U.S. elections.",
    cartel_strikes: "Whether the U.S. military should be used against drug cartels, including strikes at sea or on foreign soil.",
    cybersecurity: "Whether to strengthen cyber defenses for federal systems and critical infrastructure, including attack-reporting rules.",
    military_pay_families: "Whether to raise pay and allowances for people serving in the military and fund child care and support for their families.",
    nuclear_weapons: "Whether to keep and modernize U.S. nuclear forces and the warhead program, or cut them and put arms-control limits first.",
    military_cyber_ai: "Whether to build up the military's cyber forces and bring artificial intelligence into defense work.",
    north_korea_policy: "Whether to keep sanctions and military deterrence in place against North Korea’s nuclear program.",
    military_draft: "Whether the United States should keep draft registration through the Selective Service System.",
    same_sex_marriage: "Whether same-sex couples should keep the legal right to marry and have their marriages recognized.",
    english_official_language: "Whether English should be the official language of the United States.",
    flag_burning: "Whether burning the U.S. flag should be made illegal.",
    // More keys pass, batch 3 (Dec 2026): 26 more keys.
    no_tax_on_tips: "Whether tips should be exempt from federal income tax.",
    estate_tax: "Whether to keep a federal estate tax on very large inheritances.",
    corporate_tax_rate: "Whether to raise the federal corporate income tax rate.",
    irs_funding: "Whether to fund the IRS, including more staff to collect taxes owed and help filers.",
    ai_jobs_automation: "Whether to protect workers from AI job losses with notice, retraining and limits.",
    right_to_repair: "Whether to require makers to sell the parts, tools and manuals people need to repair their own devices.",
    noncompete_agreements: "Whether to ban or sharply limit noncompete agreements.",
    gig_worker_rights: "Whether to give gig and app-based workers employee protections and benefits.",
    medical_debt: "Whether to cancel or limit medical debt, including keeping it off credit reports.",
    long_term_care: "Whether to expand and fund long-term care, including home care and nursing home staffing.",
    pandemic_preparedness: "Whether to fund pandemic preparedness, including stockpiles, disease monitoring and early warning.",
    special_prosecutor: "Appoint a special prosecutor to investigate Hillary Clinton.",
    legal_immigration_limits: "Limit legal immigration and place stricter controls on visas.",
    drinking_water: "Set and enforce health protections for safe drinking water.",
    vaccine_policy: "Support science-based vaccination programs and access to vaccines.",
    institutional_homebuyers: "Whether to limit large investors from buying up single-family homes.",
    border_wall: "Whether to build and finish a physical wall or barrier along the southern border.",
    sanctuary_cities: "Whether to end sanctuary policies and require local police and jails to cooperate with federal immigration agents.",
    e_verify: "Whether to require all employers to check workers’ legal status with E-Verify.",
    immigrant_benefits: "Whether to keep federal benefits, such as housing aid, from people who are in the U.S. unlawfully.",
    offshore_drilling: "Whether to open more U.S. ocean waters to offshore oil and gas leasing and drilling.",
    line_item_veto: "Whether to let the President cancel single items in spending bills, with Congress able to overrule.",
    one_subject_rule: "Whether to limit each bill to a single subject and strike unrelated add-ons.",
    civics_education: "Whether to teach more civics and American history in schools and colleges.",
    ai_content_labels: "Whether to require clear labels on text, images, audio and video made with artificial intelligence.",
    fisa_surveillance: "Whether to renew and keep FISA Section 702, the foreign-intelligence surveillance power.",
    building_appliance_efficiency: "Whether to keep energy-efficiency standards and rebates for federal buildings, homes and appliances.",
    daylight_saving_time: "Whether to make daylight saving time permanent and end the twice-a-year clock changes.",
    travel_tourism: "Whether to promote and ease travel and tourism to and within the United States.",
    financial_regulation: "Whether to ease and tailor the rules on banks and other financial firms.",
    disability_services: "Whether to expand services, health coverage, benefits and work options for people with disabilities.",
    cancer_screening: "Whether to fund and widen cancer screening, early detection and awareness programs.",
    tribal_water_rights: "Whether to approve, fund and carry out water rights settlements with Tribal nations.",
    illegal_fishing: "Whether to crack down on illegal fishing and on seafood sold under a false origin.",
    balanced_budget_amendment: "Whether to amend the Constitution to require a balanced federal budget.",
    health_price_transparency: "Whether to make hospitals, labs and health plans publish their real prices and give patients clear bills.",
    grid_reliability: "Whether to add federal rules meant to keep enough steady power on the grid to prevent blackouts.",
    air_quality: "Whether to limit air pollution, such as soot, smog and engine emissions, so the air is clean and safe to breathe.",
    congress_accountability: "Whether Congress, its members and its staff should face background checks, disclosure and other rules that hold them to account.",
    prior_auth_reform: "Whether to set rules on how health plans use prior authorization, such as decision deadlines, public reporting and limits on automated denials.",
    federal_childcare_role: "Whether the federal government should fund or provide childcare services.",
    snap_nutrition_rules: "Whether to restrict what SNAP benefits can buy, such as sugary drinks and other unhealthy items.",
    housing_long_term_mortgages: "Whether to offer 50-year and other very long-term home mortgages.",
    pharma_liability: "Whether to end or narrow federal lawsuit shields for pharmaceutical, vaccine and medical-product manufacturers so injured patients can sue in court.",
    law_school_accreditation: "Whether to change who accredits law schools, including removing the American Bar Association's role as the accreditor.",
    remittance_restrictions: "Whether to restrict or ban money transfers (remittances) sent from the United States to certain foreign countries.",
    interrogation_policy: "Whether the United States should allow harsh interrogation methods, such as waterboarding, for terrorism suspects.",
    syria_policy: "Whether to protect Syrian civilians, including by building safe zones for refugees in the region, and how far the United States should be involved in Syria.",
    cuba_policy: "Whether to keep pressure on Cuba's government, including sanctions and limits on travel and business, and reverse openings toward it.",
    originalist_judges: "Whether to appoint federal judges and Supreme Court justices who interpret the Constitution as originally understood, such as justices in the mold of Antonin Scalia.",
    guantanamo_detention: "Whether to keep the detention center at U.S. Naval Station Guantanamo Bay open for terrorism suspects.",
    hbcu_funding: "Whether to keep and increase federal funding and support for historically Black colleges and universities (HBCUs).",
    counter_extremism: "Federal efforts to identify and counter radical extremist ideology and radicalization inside the United States.",
    counterterrorism: "Whether to defeat ISIS and other terrorist groups, including plans, international coalitions and efforts to stop terrorists from using the internet to recruit.",
    chronic_disease_research: "Whether the federal government should investigate and address the causes of rising chronic illness, including chronic childhood illness, autism, autoimmune disorders and obesity.",
    teacher_tenure: "Whether public school teachers should keep tenure protections, or tenure should be ended so schools can remove low-performing teachers and reward good ones with merit pay.",
    national_monuments_heritage: "Whether to honor American history with national monuments, memorials and statues, such as a National Garden of American Heroes, and to keep or restore historic names of national landmarks, such as Mount McKinley.",
    bitcoin_crypto_support: "Whether to back Bitcoin and other cryptocurrencies and support their adoption, use and mining in the United States, including a strategic Bitcoin reserve.",
    bail_reform: "Whether to end or limit cash bail so release depends on risk, not money.",
    civil_asset_forfeiture: "Whether to end or restrict police taking property without a criminal conviction.",
    private_prisons: "Whether to end federal contracts with private prisons and detention centers.",
    ai_deepfakes_elections: "Whether to ban or require labels on deceptive AI-made videos, audio and images in election ads.",
    lobbying_revolving_door: "Whether to add longer waiting periods before lawmakers and senior officials can become lobbyists.",
    pardon_power: "Whether to put new limits on the president’s pardon power.",
    government_shutdowns: "Whether to pass a law that keeps the government funded automatically if Congress misses the deadline.",
    school_library_books: "Whether to let parents and school boards review and remove school library books they find inappropriate.",
    school_safety: "Whether to fund school safety, including building security, counselors and threat-assessment teams.",
    net_neutrality: "Whether to require internet providers to treat all lawful web traffic equally.",
    foreign_farmland_ownership: "Whether to limit foreign governments and adversary-linked buyers from owning U.S. farmland.",
    farm_programs: "Whether to renew and fund the farm bill's programs: commodity support, crop insurance and farm aid."
  };

  // The keys the pattern engine refuses a direction on, read from the engine itself
  // rather than copied. A list typed here would go stale the first time the engine's
  // list changed, and the failure mode is the worst one available: a scope note
  // promising a direction the record will never print.
  function noPole(key) {
    try {
      if (/_balance$/.test(String(key || '')) && String(key) !== 'gov_balance') return 'balance';
      var T = window._PDX_RD_NO_POLE;
      if (T && T[key]) return 'nopole';
    } catch (e) {}
    return '';
  }

  function esc(s) {
    if (typeof window._slEsc === 'function') return window._slEsc(String(s == null ? '' : s));
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function imap() { try { return window.ISSUE_MAP || null; } catch (e) { return null; } }

  // ── ONE KEY, READ ──────────────────────────────────────────────────────────
  // Returns null only when the key is not in the issue vocabulary at all, which is
  // a bug in the caller rather than a state to render. A key that IS in the
  // vocabulary always reads: label and chip are shipped curated copy, and `defined`
  // says whether the scope argument was ever written down.
  function read(key) {
    var k = String(key || '');
    if (!k) return null;
    var M = imap();
    var e = (M && M[k]) ? M[k] : null;
    if (!e) return null;
    var s = SCOPE[k] || null;
    var np = noPole(k);
    return {
      key: k,
      label: e.label || k,
      chip: e.chip || '',
      cat: e.cat || '',
      defined: !!s,
      def: (!(s && s.inn) && DEFS[k]) ? DEFS[k] : '',
      inn: s && s.inn ? s.inn : '',
      out: s && s.out ? s.out : '',
      note: s && s.note ? s.note : '',
      pole: np === 'balance' ? POLE_BALANCE
        : np === 'nopole' ? POLE_NONE
        : (s && s.pole) ? s.pole : POLE_DEFAULT,
      poled: !np
    };
  }

  // ── THE CONTROL ────────────────────────────────────────────────────────────
  // A trailing ⓘ, and it is a SIBLING of whatever door the row carries rather than
  // a child of it. That is deliberate and it is the reason there is no
  // stopPropagation anywhere in this file: consistency.js's dossier gateway finds
  // its target with closest('[data-pdxst-dos]'), and from a control mounted outside
  // that element there is no such ancestor to find. Two destinations, two controls,
  // no interception.
  function controlHtml(key) {
    var r = read(key);
    if (!r) return '';
    ensureStyles();
    bind();
    return '<button type="button" class="pdxis-key" data-pdxis-key="' + esc(r.key) + '"' +
      ' aria-haspopup="dialog" aria-expanded="false"' +
      ' aria-label="' + esc('What “' + r.label + '” covers') + '"' +
      ' title="' + esc('What “' + r.label + '” covers') + '">' +
      '<span aria-hidden="true">ⓘ</span></button>';
  }

  function formatScannableBody(body) {
    var txt = String(body || '').trim();
    if (!txt) return '';
    var parts = txt.split(/(?<=[.!?])\s+(?=[A-Z“"])/).map(function (s) { return s.trim(); }).filter(Boolean);
    // "U.S. Postal Service" is one sentence. A period after a single capital is an abbreviation, not a sentence end.
    for (var pi = 0; pi < parts.length - 1; pi++) {
      if (/\b[A-Z]\.$/.test(parts[pi])) {
        parts[pi] = parts[pi] + ' ' + parts[pi + 1];
        parts.splice(pi + 1, 1);
        pi--;
      }
    }
    if (parts.length <= 1) {
      return '<p class="pdxis-sect-b">' + esc(txt) + '</p>';
    }
    return '<ul class="pdxis-list">' + parts.map(function (p) {
      return '<li>' + esc(p) + '</li>';
    }).join('') + '</ul>';
  }
  function sectHtml(lb, body) {
    if (!body) return '';
    return '<div class="pdxis-sect"><div class="pdxis-sect-h">' + esc(lb) + '</div>' +
      formatScannableBody(body) + '</div>';
  }
  function cardHtml(r) {
    // ORDER IS THE ARGUMENT. The label and its position statement first, because
    // that is what the reader tapped and it is the only part that is guaranteed to
    // exist. Then what "advanced" means, because the row they came from printed a
    // count of exactly that. Then the boundary — in, then out — because "what this
    // is not" is only readable after "what this is".
    return '<div class="pdxis-hd">' +
        '<span class="pdxis-hd-lb">' + esc(r.label) + '</span>' +
        '<span class="pdxis-hd-tag">Issue key</span>' +
        '<button type="button" class="pdxis-x" data-pdxis-close="1" aria-label="Close">' +
          '<span aria-hidden="true">✕</span></button>' +
      '</div>' +
      (r.chip ? '<p class="pdxis-chip">' + esc(r.chip) + '</p>' : '') +
      sectHtml('What a count here means', r.pole) +
      (r.defined
        ? (r.inn ? sectHtml('What it covers', r.inn) : sectHtml('What it covers', r.def)) + sectHtml('What it does not', r.out) + sectHtml('Worth knowing', r.note)
        // THE HONEST BLANK. See wall item 1: a key whose scope was never argued out
        // gets told on, not filled in.
        : r.def
          // A plain one-line definition, written for keys with no argued-out scope.
          ? sectHtml('What it covers', r.def)
          : '<div class="pdxis-sect"><div class="pdxis-sect-h">What it covers</div>' +
            '<p class="pdxis-sect-b pdxis-off">' + esc(NO_DEF) + '</p></div>') +
      billsDoorHtml(r.key) +
      '<p class="pdxis-wall">Same definition on every profile — does not score this politician.</p>';
  }

  // ── THE ONE DOOR THIS CARD CARRIES ─────────────────────────────────────────
  // The ⓘ is mounted beside EVERY issue row on the site, and it is the one control
  // that is already about the KEY rather than about the person whose row it sits
  // in. That makes it the right place — and, on a stance-tree leaf whose own door
  // must keep opening that member's dossier, the only place — for the jump to the
  // key's own page: every measure formally mapped to it.
  //   OFFERED ONLY WHEN IT EXISTS. issue-page.js is a guest here exactly like this
  // module is a guest on the surfaces that mount it: no page module on the page, or
  // a key it will not take, and the card renders as it always did rather than
  // promising a destination that is not there.
  var BILLS_DOOR = 'See all bills on this issue';
  function billsDoorHtml(key) {
    try {
      var IP = window.PDXIssuePage;
      if (!key || !IP || typeof IP.has !== 'function' || !IP.has(key)) return '';
    } catch (e) { return ''; }
    return '<button type="button" class="pdxis-bills" data-pdxis-bills="' + esc(key) + '">' +
      '<span class="pdxis-bills-t">' + esc(BILLS_DOOR) + '</span>' +
      '<span class="pdxis-bills-go" aria-hidden="true">→</span>' +
    '</button>';
  }

  var _card = null, _scrim = null, _trigger = null, _openKey = '';

  function ensureCard() {
    if (_card) return _card;
    _scrim = document.createElement('div');
    _scrim.className = 'pdxis-scrim';
    _scrim.hidden = true;
    _scrim.setAttribute('data-pdxis-close', '1');
    _card = document.createElement('div');
    _card.className = 'pdxis-card';
    _card.id = 'pdxis-card';
    _card.setAttribute('role', 'dialog');
    _card.setAttribute('aria-modal', 'true');
    _card.setAttribute('aria-label', 'What this issue key covers');
    _card.setAttribute('tabindex', '-1');
    _card.hidden = true;
    document.body.appendChild(_scrim);
    document.body.appendChild(_card);
    return _card;
  }

  var _pushedHistory = false;
  var _closingFromPop = false;
  function open(key, trigger) {
    var r = read(key);
    if (!r || !document.body) return false;
    ensureStyles();
    var c = ensureCard();
    var wasHidden = c.hidden;
    if (_trigger && _trigger !== trigger) _trigger.setAttribute('aria-expanded', 'false');
    c.innerHTML = cardHtml(r);
    c.scrollTop = 0;
    _scrim.hidden = false;
    c.hidden = false;
    _openKey = r.key;
    _trigger = trigger || null;
    if (_trigger) {
      _trigger.setAttribute('aria-expanded', 'true');
      _trigger.setAttribute('aria-controls', 'pdxis-card');
    }
    if (wasHidden) _savedScroll = readScroll();
    if (wasHidden && !_pushedHistory) {
      try {
        if (window.history && typeof window.history.pushState === 'function') {
          window.history.pushState({ pdxisOpen: true }, '');
          _pushedHistory = true;
        }
      } catch (e) {}
    }
    if (window.requestAnimationFrame) {
      window.requestAnimationFrame(function () { if (_card) _card.classList.add('is-open'); });
    } else { c.classList.add('is-open'); }
    try { c.focus({ preventScroll: true }); } catch (e) {}
    return true;
  }

  // SCROLL POSITION. Closing pushes nothing, but it does pop the history entry
  // open() added, and that popstate reaches the profile's jump-and-return handler,
  // which sent the reader back to the Word vs Action card (the top of the file)
  // whenever they had used a Jump button earlier. Remember where the reader was
  // when the card opened and put them back there after the close, on mobile and
  // desktop alike.
  var _savedScroll = null;
  function readScroll() {
    var mb = null;
    try { mb = document.getElementById('modal-body'); } catch (e) {}
    return {
      mb: mb,
      mbTop: mb ? (mb.scrollTop || 0) : 0,
      mbLeft: mb ? (mb.scrollLeft || 0) : 0,
      winY: window.scrollY || window.pageYOffset || 0,
      winX: window.scrollX || window.pageXOffset || 0
    };
  }
  function restoreScroll(sv) {
    if (!sv) return;
    var apply = function () {
      try {
        if (sv.mb && sv.mb.isConnected !== false && Math.abs((sv.mb.scrollTop || 0) - sv.mbTop) > 1) sv.mb.scrollTop = sv.mbTop;
        if (sv.mb && Math.abs((sv.mb.scrollLeft || 0) - sv.mbLeft) > 1) sv.mb.scrollLeft = sv.mbLeft;
        if (Math.abs((window.scrollY || window.pageYOffset || 0) - sv.winY) > 1 && typeof window.scrollTo === 'function') window.scrollTo(sv.winX, sv.winY);
      } catch (e) {}
    };
    apply();
    if (window.requestAnimationFrame) window.requestAnimationFrame(apply);
    [0, 60, 180, 400, 800].forEach(function (ms) { setTimeout(apply, ms); });
  }

  function close(restoreFocus) {
    if (!_card || _card.hidden) return;
    var sv = _savedScroll;
    _savedScroll = null;
    _card.classList.remove('is-open');
    _card.hidden = true;
    if (_scrim) _scrim.hidden = true;
    var t = _trigger;
    _trigger = null; _openKey = '';
    if (_pushedHistory && !_closingFromPop) {
      _pushedHistory = false;
      try {
        if (window.history && typeof window.history.back === 'function') {
          // The popstate this causes is our own dismissal, not the reader pressing
          // Back out of a jump, so the profile must not treat it as "return to top".
          try { window._pdxSuppressNextJumpPop = true; } catch (eS) {}
          window.history.back();
        }
      } catch (e) {}
    }
    restoreScroll(sv);
    if (t) {
      t.setAttribute('aria-expanded', 'false');
      t.removeAttribute('aria-controls');
      if (restoreFocus !== false) { try { t.focus({ preventScroll: true }); } catch (e) {} }
    }
  }

  var _bound = false;
  function bind() {
    if (_bound || !document.addEventListener) return;
    _bound = true;
    document.addEventListener('click', function (e) {
      if (!e.target || !e.target.closest) return;
      // Checked before the close control, because the door is INSIDE the card and
      // a reader who taps it means the page, not the dismissal.
      var bd = e.target.closest('[data-pdxis-bills]');
      if (bd) {
        e.preventDefault();
        var bk = bd.getAttribute('data-pdxis-bills') || '';
        var IP = window.PDXIssuePage;
        // Focus follows the reader onto the page, so it is not restored to the ⓘ.
        if (IP && typeof IP.open === 'function' && IP.open(bk)) close(false);
        return;
      }
      var x = e.target.closest('[data-pdxis-close]');
      if (x) { e.preventDefault(); close(true); return; }
      var b = e.target.closest('[data-pdxis-key]');
      if (!b) {
        // A tap anywhere outside an open card closes it, and does NOT swallow the
        // tap — the reader who reaches past this card for the row behind it meant
        // to reach it.
        if (_card && !_card.hidden && !e.target.closest('.pdxis-card')) close(false);
        return;
      }
      var k = b.getAttribute('data-pdxis-key') || '';
      e.preventDefault();
      if (_openKey === k && _card && !_card.hidden) { close(true); return; }
      open(k, b);
    }, false);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && _card && !_card.hidden) { close(true); }
    }, false);
    if (window.addEventListener) {
      window.addEventListener('popstate', function () {
        if (_card && !_card.hidden) {
          _closingFromPop = true;
          _pushedHistory = false;
          close(true);
          _closingFromPop = false;
        }
      }, false);
    }
  }

  // ── STYLES, INJECTED ───────────────────────────────────────────────────────
  // Same pattern as consistency.js's ensureStyles(): the module carries its own
  // skin so a surface can mount the control without a stylesheet edit, and a page
  // that never renders one pays nothing.
  var _styled = false;
  function ensureStyles() {
    if (_styled) return;
    if (!document.head || !document.createElement) return;
    if (document.getElementById('pdx-issue-scope-css')) { _styled = true; return; }
    var st = document.createElement('style');
    st.id = 'pdx-issue-scope-css';
    st.textContent = [
      /* The control. 2.75rem of thumb, 1rem of ink — the target is padding, so it
         never grows the row it sits in. */
      '.pdxis-key{flex:0 0 auto;display:inline-flex;align-items:center;justify-content:center;',
        'min-width:2.75rem;min-height:2.75rem;margin:-0.5rem -0.35rem -0.5rem 0;padding:0;',
        'background:none;border:0;border-radius:999px;color:#7596c0;font-size:0.95rem;line-height:1;cursor:pointer;}',
      '.pdxis-key:hover,.pdxis-key:focus-visible{color:#9fdbff;background:rgba(127,180,255,0.12);}',
      '.pdxis-key[aria-expanded="true"]{color:#9fdbff;background:rgba(127,180,255,0.16);}',
      '.pdxis-scrim{position:fixed;inset:0;z-index:2147483099;background:rgba(4,8,18,0.72);}',
      '.pdxis-card{position:fixed;z-index:2147483100;left:50%;transform:translate(-50%,8px);',
        'bottom:max(0.75rem,env(safe-area-inset-bottom));width:min(30rem,calc(100vw - 1.5rem));',
        'max-height:min(82vh,36rem);overflow:auto;-webkit-overflow-scrolling:touch;',
        'background:linear-gradient(180deg,#101a2e,#0b1220);border:1px solid rgba(159,180,212,0.28);',
        'border-radius:14px;box-shadow:0 18px 48px rgba(0,0,0,0.55);padding:0 1rem calc(84px + env(safe-area-inset-bottom,0px));',
        'opacity:0;transition:opacity 0.16s ease,transform 0.16s ease;}',
      '.pdxis-card.is-open{opacity:1;transform:translate(-50%,0);}',
      '@media (min-width:40rem){.pdxis-card{bottom:auto;top:50%;transform:translate(-50%,calc(-50% + 8px));}',
        '.pdxis-card.is-open{transform:translate(-50%,-50%);}}',
      '.pdxis-hd{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:0.5rem;',
        'margin:0 -1rem 0.5rem;padding:0.75rem 1rem 0.65rem;background:#101a2e;',
        'border-bottom:1px solid rgba(159,180,212,0.18);}',
      '.pdxis-hd-lb{flex:1 1 auto;min-width:0;font-family:\'Barlow Condensed\',sans-serif;font-weight:700;',
        'font-size:1.05rem;line-height:1.2;color:#eef4ff;overflow-wrap:break-word;}',
      '.pdxis-hd-tag{flex:0 0 auto;font-family:\'Barlow Condensed\',sans-serif;font-weight:700;font-size:0.56rem;',
        'letter-spacing:0.12em;text-transform:uppercase;color:#7596c0;border:1px solid rgba(159,180,212,0.28);',
        'border-radius:999px;padding:0.15rem 0.4rem;}',
      '.pdxis-x{flex:0 0 auto;width:36px;height:36px;min-width:36px;min-height:36px;margin:0;padding:0;',
        'display:inline-flex;align-items:center;justify-content:center;border-radius:999px;',
        'background:rgba(255,255,255,0.12);border:1px solid rgba(226,232,240,0.35);',
        'color:#ffffff;font-size:1.1rem;font-weight:700;line-height:1;cursor:pointer;}',
      '.pdxis-x:hover,.pdxis-x:focus-visible{background:rgba(255,255,255,0.22);color:#ffffff;outline:2px solid #9fdbff;outline-offset:1px;}',
      '.pdxis-chip{margin:0.4rem 0 0.2rem;font-size:0.84rem;line-height:1.5;color:#c9d8ee;}',
      '.pdxis-sect{margin-top:0.7rem;}',
      '.pdxis-sect-h{font-family:\'Barlow Condensed\',sans-serif;font-weight:700;font-size:0.58rem;',
        'letter-spacing:0.11em;text-transform:uppercase;color:#7596c0;margin-bottom:0.2rem;}',
      '.pdxis-sect-b{margin:0;font-size:0.78rem;line-height:1.5;color:#b9cae3;overflow-wrap:break-word;}',
      '.pdxis-list{margin:0.15rem 0 0;padding-left:1.05rem;font-size:0.78rem;line-height:1.45;color:#b9cae3;}',
      '.pdxis-list li{margin:0.22rem 0;overflow-wrap:break-word;}',
      '.pdxis-off{color:#7596c0;font-style:italic;}',
      '.pdxis-bills{display:flex;align-items:center;gap:0.4rem;width:100%;margin:0.85rem 0 0;',
        'padding:0.55rem 0.65rem;background:rgba(127,180,255,0.08);border:1px solid rgba(159,180,212,0.22);',
        'border-radius:10px;color:#eef4ff;font-family:\'Barlow Condensed\',sans-serif;font-weight:700;',
        'font-size:0.86rem;letter-spacing:0.02em;cursor:pointer;text-align:left;}',
      '.pdxis-bills:hover,.pdxis-bills:focus-visible{background:rgba(127,180,255,0.16);border-color:rgba(159,180,212,0.4);}',
      '.pdxis-bills-t{flex:1 1 auto;min-width:0;}',
      '.pdxis-bills-go{flex:0 0 auto;color:#9fdbff;}',
      '.pdxis-wall{margin:0.85rem 0 0;padding-top:0.55rem;border-top:1px solid rgba(159,180,212,0.14);',
        'font-size:0.7rem;line-height:1.5;color:#7596c0;}'
    ].join('');
    document.head.appendChild(st);
    _styled = true;
  }

  // ── SELF TEST ──────────────────────────────────────────────────────────────
  // Cheap enough to run in a headless sandbox: every key in the locked table is a
  // real key in the issue vocabulary, and no entry promises a direction on a key
  // the record engine is required to refuse one on.
  function selfTest() {
    var bad = [];
    var M = imap();
    Object.keys(SCOPE).forEach(function (k) {
      if (!M || !M[k]) bad.push('not in ISSUE_MAP: ' + k);
      if (SCOPE[k].pole && noPole(k)) bad.push('pole stated on a no-pole key: ' + k);
      var r = read(k);
      if (r && noPole(k) && r.pole !== POLE_BALANCE && r.pole !== POLE_NONE) {
        bad.push('no-pole key published a direction: ' + k);
      }
    });
    return { ok: !bad.length, problems: bad, keys: Object.keys(SCOPE).length };
  }

  // ── PLAIN-LANGUAGE DIRECTION PHRASES, PER KEY ─────────────────────────────
  // A bare "Supports" or "Opposes" can confuse: on Epstein Files Transparency,
  // "Opposes" reads as opposing the files themselves. A key listed here gets a
  // plain phrase for each direction instead, on its stance timeline and wherever
  // the timeline shows a direction. Add a key here to extend the pattern.
  var DIRECTION_PHRASES = {
    corporate_bailouts: { support: 'Against taxpayer bailouts of corporations', oppose: 'Backs taxpayer bailouts of corporations' },
    education_dept: { support: 'Supports keeping the Department of Education', oppose: 'Supports closing the Department of Education' },
    vaccine_policy: {"support": "Supports vaccination programs and vaccine access", "oppose": "Against vaccination programs"},
    drinking_water: {"support": "Supports drinking water protections", "oppose": "Against drinking water protections"},
    legal_immigration_limits: {"support": "Supports limits on legal immigration", "oppose": "Against limits on legal immigration"},
    special_prosecutor: {"support": "Supports a special prosecutor for Hillary Clinton", "oppose": "Opposes a special prosecutor for Hillary Clinton"},
    daca_dreamers: {"support": "Supports protecting DACA and Dreamers", "oppose": "Against protecting DACA and Dreamers"},
    tiktok_ban: {"support": "Supports banning TikTok or forcing a sale", "oppose": "Supports saving TikTok"},
    bitcoin_crypto_support: { support: 'Backs Bitcoin and crypto', oppose: 'Against Bitcoin and crypto' },
    national_monuments_heritage: { support: 'Backs monuments and historic names honoring American history', oppose: 'Against monuments and historic names honoring American history' },
    teacher_tenure: { support: 'Supports keeping teacher tenure', oppose: 'Supports ending teacher tenure' },
    chronic_disease_research: { support: 'Backs federal efforts on chronic disease', oppose: 'Against federal efforts on chronic disease' },
    counterterrorism: { support: 'Backs defeating ISIS and terrorist groups', oppose: 'Against campaigns to defeat ISIS and terrorist groups' },
    counter_extremism: { support: 'Backs efforts to counter radical extremism', oppose: 'Against efforts to counter radical extremism' },
    hbcu_funding: { support: 'Backs funding for HBCUs', oppose: 'Against funding for HBCUs' },
    guantanamo_detention: { support: 'Supports keeping Guantanamo open', oppose: 'Supports closing Guantanamo' },
    originalist_judges: { support: 'Backs appointing originalist judges', oppose: 'Against appointing originalist judges' },
    cuba_policy: { support: 'Backs pressure on Cuba\'s government', oppose: 'Backs easing pressure on Cuba' },
    syria_policy: { support: 'Backs safe zones for Syrian refugees', oppose: 'Against safe zones for Syrian refugees' },
    interrogation_policy: { support: 'Backs harsh interrogation such as waterboarding', oppose: 'Against harsh interrogation such as waterboarding' },
    remittance_restrictions: { support: 'Backs restricting money transfers abroad', oppose: 'Against restricting money transfers abroad' },
    law_school_accreditation: { support: 'Backs changing law school accreditation', oppose: 'Supports keeping current law school accreditation' },
    epstein_files_transparency: { support: 'Wants the files released', oppose: 'Against forcing the files out' }
  };
  function directionPhrase(key, direction) {
    var e = key && DIRECTION_PHRASES[key];
    return (e && e[direction]) || '';
  }

  window.PDXIssueScope = {
    // `cardHtml` is published for the same reason pdx-learn.js publishes its markup
    // primitives: the copy in it is the deliverable, and a test that can only reach
    // it through a real popover is a test that does not check the copy.
    read: read, controlHtml: controlHtml, cardHtml: function (key) {
      var r = read(key);
      return r ? cardHtml(r) : '';
    }, open: open, close: close,
    SCOPE: SCOPE, DEFS: DEFS, DIRECTION_PHRASES: DIRECTION_PHRASES, directionPhrase: directionPhrase, NO_DEF: NO_DEF, BILLS_DOOR: BILLS_DOOR,
    POLE_DEFAULT: POLE_DEFAULT, POLE_BALANCE: POLE_BALANCE, POLE_NONE: POLE_NONE,
    selfTest: selfTest
  };

  try {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
    else bind();
  } catch (e) {}
})();
