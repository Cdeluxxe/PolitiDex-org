# Issue-key proposals — six subjects the Utah passes kept refusing

**Status: DECIDED. Three of the six are applied; three are refused in writing.**
Vocab wave V1 (2026-08) re-derived each proposal against the refusal ledgers
rather than accepting the recommendation at the bottom of this file, and split
them 3–3:

| Proposal | Decision | Where it lives now |
| --- | --- | --- |
| `sound_money` | **APPLIED** | `ISSUE_MAP`, `db/issue-keys.json`, migration `20261010000000_vr_vocab_wave_v1` |
| `tobacco_nicotine` | **APPLIED** (vocabulary only — no rows yet) | `ISSUE_MAP`, `db/issue-keys.json`, curator ledgers |
| `dev_district_finance` | **APPLIED** | `ISSUE_MAP`, `db/issue-keys.json`, migration `20261010000000_vr_vocab_wave_v1` |
| `family_parental_rights` | **REFUSED** — recurrence | nowhere; the bills stay refused |
| `disability_rights` | **REFUSED** — recurrence and polarity | nowhere; the bills stay refused |
| `road_safety_nonmotorized` | **REFUSED** — recurrence and boundary | nowhere; the bills stay refused |

Each proposal below keeps its original text unedited and carries a **Decision**
block stating what happened and why. The three refusals are not deferrals of a
decision — they are the decision, and re-opening one needs new bills, not a new
argument. The key count went 118 → 121.

## Why these six and not others

Every Utah curator pass ran on a standing instruction to refuse rather than
invent: a bill with no home in the shipped vocabulary is written down as refused,
with prose, and left out. That worked — 118 keys, unchanged across four waves —
but the refusal ledgers are now long enough to show *pattern*. (Wave V1 has since
taken the count to 121; the sentence above records the state that produced this
file.) Most refusals are
one-off: a bill whose text picks no direction, a repeal-and-add hybrid, a local
revenue authorization. These six are different. Each one is a subject the
Legislature returns to across sessions, with bills whose direction is not
ambiguous — the refusal in each case says some version of *"the direction is
clear but has no home."* That is the signature of a vocabulary gap rather than a
mapping judgment, and it is the only thing that should ever open one.

Each proposal below gives the key name, one scope sentence, the polarity, and the
refused bills that would have had somewhere to go. The example bills are quoted
from `db/vr-utah-committee-bills-{2024GS,2025GS}.json`'s `_refused` arrays, which
is where the reasoning already lives.

---

### 1. `family_parental_rights`

> **Decision: REFUSED (vocab wave V1).** Fails the recurrence test: one usable
> bill, no usable sibling. 2024GS H.B. 198 is the only instrument in the corpus
> with clean polarity, and it is not a landmark. Every sibling this file names
> fails polarity by the ledger's own words — H.B. 129 "opens and closes the same
> records in one bill", H.B. 532 repeals bodies *and* creates duties, 2025GS
> H.B. 112's text "does not say which" direction it takes so `edu_parental` would
> have to import one, and 2023GS S.B. 100 is a title-versus-text conflict. A sweep
> of all five Utah ledgers for parental-rights, termination, custody, foster,
> juvenile-court, adoption, paternity and child-welfare language surfaced no
> further candidate. One bill is a coincidence; the key would ship describing it.
> Re-open when a second session produces a directional instrument.

**Scope.** Whether a court, an agency, or the state must defer to a parent's
authority over their own child — the standard of proof and the process before
parental rights are limited or terminated, and who bears the burden when a
government entity is the moving party.

**Polarity.** `support` = raise the bar the state must clear before displacing a
parent. `oppose` = keep or widen the state's latitude to intervene on the child's
behalf.

**Boundaries.** IN: termination and limitation of parental rights, juvenile-court
process and findings, custody standards as against the state, parental consent
where the state is the counterparty. OUT: schooling and curriculum, which is
`edu_parental` and already scoped that way in writing; household economics of
raising a child, which is `family_support`; adoption and vital records, which is
its own unresolved subject (see HB0129 below) and should NOT be folded in here.

**Refused bills this would cover.**
- 2024GS H.B. 198 — requires the juvenile court to give "serious consideration to
  the fundamental right of a parent" and heightened findings when a governmental
  entity moves to terminate. Refused verbatim as *"the direction is clear but has
  no home."*
- 2024GS H.B. 532 — partially; the criminal-and-juvenile-justice data duties in
  it are a separate provision and the bill would still be a hybrid.
- 2025GS H.B. 129 — adoption-record access with a counter-petition to keep records
  sealed. **Named as a near miss, not as coverage:** this bill opens and closes the
  same records, and adoption records are not parental-rights process. It stays
  refused even if this key ships.

---

### 2. `sound_money`

> **Decision: APPLIED (vocab wave V1).** Three instruments across two sessions,
> one direction. The scope sentence shipped as written; the polarity shipped as
> `yea_supports` = the vote widened the monetary role of specie; the OUT-of-scope
> argument against `crypto_cbdc` shipped verbatim into the boundary comment above
> the entry in `alignment-tool.js`, joined by `audit_spending`, `lower_taxes` and
> `national_debt`. The key carries **no `lean`**: the state-level sound-money
> coalition and the treasury-practice objection to it both run inside one party
> here. Label 🥇 Gold & Sound Money, category `gov`.
>
> Bills homed: **2024GS H.B. 348** (weight 80, floor, in the migration), **2025GS
> H.B. 67** (weight 40, floor, in the migration — a third instrument this file had
> not yet found), **2025GS H.B. 528** (weight 70, committee ledger only — no rows
> until the minutes bucket exists).

**Scope.** Whether the state treats gold and silver as money — accepting them for
state obligations, holding them as reserves, or exempting them from tax — as
distinct from digital assets.

**Polarity.** `support` = widen the monetary role of specie in state finance.
`oppose` = keep state money management in conventional instruments.

**Boundaries.** IN: legal-tender and specie-payment statutes, precious-metals
authority in state investment and reserve law, bullion tax treatment. OUT:
`crypto_cbdc`, which is scoped to digital assets and central bank digital
currency. This distinction is the whole reason the key is proposed rather than
the bills being mapped: filing a gold-remittance statute under `crypto_cbdc`
would score a member's crypto position off a mining severance tax.

**Refused bills this would cover.**
- 2025GS H.B. 528 — lets severance and income tax be paid in gold, with a reduced
  severance rate and a credit for operators who pay in gold.
- 2024GS H.B. 348 — exempts part of the budget reserve accounts from the State
  Money Management Act and authorizes the treasurer to invest reserves in
  precious metals.

Both refusals name `crypto_cbdc` explicitly and decline it.

---

### 3. `tobacco_nicotine`

> **Decision: APPLIED (vocab wave V1), vocabulary only.** Two instruments across
> two sessions, both tightening, each refusal cross-referencing the other. Scope,
> polarity and the OUT-of-scope argument against `medical_freedom` shipped as
> written, joined by `health_mental`, `healthcare`, `healthcare_costs` and
> `cannabis_reform`. No `lean`: retail-freedom and youth-protection arguments both
> run inside the majority party here. Label 🚭 Tobacco & Vaping Rules, category
> `health`.
>
> Bills homed in the curator ledgers: **2024GS S.B. 61** (weight 80) and **2025GS
> S.B. 186** (weight 80). Both are committee-only, so the key has **no database
> rows** and no chip with an act behind it until the committee wave lands its
> minutes roster. That is deliberate: attributing a committee vote without the
> roster means guessing who was in the room.

**Scope.** How tightly the state regulates the sale of tobacco and nicotine
products — flavor bans, product registries, nicotine limits, retailer permitting
and the penalties attached.

**Polarity.** `support` = tighter restriction on sale and product composition.
`oppose` = lighter restriction, or defence of retailer latitude.

**Boundaries.** IN: flavored-product bans, nicotine content limits, market-
authorization requirements, retailer registries, permit fees and sale penalties.
OUT: `health_mental` and `healthcare` generally; `medical_freedom`, which is
about mandates on a person's own medical decisions, not about what a retailer may
stock. A tobacco *tax* rate change is a revenue bill and belongs with the tax
keys unless the text is plainly about consumption.

**Refused bills this would cover.**
- 2025GS S.B. 186 — tobacco and e-cigarette enforcement: registry, flavored-
  product penalties, higher permit fees, amended criminal penalties.
- 2024GS S.B. 61 — bans flavored e-cigarette products, codifies a nicotine limit,
  requires federal market authorization, creates a registry.

The 2024 refusal already cross-references the 2025 one, which is the pattern this
proposal exists to name.

---

### 4. `disability_rights`

> **Decision: REFUSED (vocab wave V1).** Fails recurrence *and* polarity, exactly
> as the caveat below predicted. 2024GS H.B. 197, 2025GS H.B. 334 and 2025GS
> S.B. 199 each expand and subordinate the same autonomy in one text, so a key
> would house them without giving them a direction. That leaves 2024GS S.B. 82 as
> the only clean instrument, and it is refused for a second, independent reason:
> its entire highlighted provision is "clarifies the scope" of the public
> accommodation act, a one-line summary naming neither what is added nor what is
> removed. A key with one bill, and that bill unmappable on characterisation
> grounds, is a chip with nothing behind it.

**Scope.** The legal autonomy and access rights of people with disabilities —
guardianship and supported decision-making, and whether public-accommodation
duties reach a given setting.

**Polarity.** `support` = more autonomy retained by the individual and wider
accommodation duties. `oppose` = more authority to a guardian or a court, and
narrower accommodation duties.

**Boundaries.** IN: guardianship and conservatorship standards, supported
decision-making agreements, public-accommodation and accessibility obligations,
service-animal and access provisions. OUT: benefit eligibility and program
funding, which is `family_support` or `healthcare`; employment discrimination
generally, which is `econ_workers`.

**Caveat this key does not fix.** Three of the four bills below expand and
subordinate the same autonomy *in one text* — they enact supported
decision-making agreements and then condition their use on the guardian's
permission. A key gives them a home; it does not give them a direction. They
would very likely still be refused for picking neither side, and that is the
correct outcome. Only S.B. 82 has a clean direction.

**Refused bills this would cover.**
- 2024GS S.B. 82 — carves business website accessibility out of the state public
  accommodation act. Clean direction; refused only for lack of a key.
- 2025GS H.B. 334, 2025GS S.B. 199, 2024GS H.B. 197 — guardianship and supported
  decision-making. Home yes, direction no.

---

### 5. `road_safety_nonmotorized`

> **Decision: REFUSED (vocab wave V1).** Fails recurrence *and* the
> not-a-cousin-of-a-shipped-key test. The corpus does hold a second bicycle-safety
> measure — 2025GS H.B. 290, "Bicycle Lane Safety Amendments" — but it is **already
> mapped to `transit` at weight 50, primary**, and wave V1 ran under a standing
> rule against restuffing old maps. So the key would ship with the single 2024GS
> H.B. 449 example this file already calls the thinnest of the six. That `transit`
> absorbed a bike-lane bill without anyone objecting is also the empirical answer
> to the boundary question below: the line against the shipped chip is not clean.

**Scope.** Whether the state requires design and rules that protect people
outside a vehicle — pedestrians, cyclists, and other non-motorized road users.

**Polarity.** `support` = stronger standards and duties protecting non-motorized
users. `oppose` = fewer such requirements, or priority to vehicle throughput.

**Boundaries.** IN: crosswalk and pedestrian-facility standards, bicycle
provisions in traffic code, vulnerable-user protections, e-bike and scooter rules
where the claim is about safety. OUT: `transit`, which is about public
transportation service; `infrastructure`, which is about the built network and
its funding. Both were considered and rejected in the refusal prose — a crosswalk
standard is neither a bus route nor a capital program.

**Refused bills this would cover.**
- 2024GS H.B. 449 — extends the Pedestrian Safety and Facilities Act to
  bicyclists and adds safety measures for both.

**Thinnest of the six.** One bill across two sessions. A key with one example is a
key that may be describing a coincidence, and this one should probably wait for a
second session's evidence.

---

### 6. `dev_district_finance`

> **Decision: APPLIED (vocab wave V1).** Five instruments across two sessions,
> every one of them creating or widening the mechanism. Scope and polarity shipped
> as written; the OUT-of-scope argument against `property_tax`, `prop_tax`,
> `housing_build` and `econ_growth` shipped into the boundary comment, joined by
> `housing_support` and `infrastructure`. No `lean`: stadium and convention-centre
> finance split both parties between the deal's boosters and its fiscal critics.
> Label 🏟 Development Districts & Public Financing, category `econ`.
>
> Bills homed: **2025GS S.B. 336** (75), **S.B. 316** (70) and **S.B. 26** (60) on
> the floor ledger and in the migration; **2024GS H.B. 562** (80) in the committee
> ledger only. The hybrid worry at the end of this section was the right one and it
> cost one bill: **2025GS S.B. 337** (Beehive Development Agency) is **still
> refused**, because its district-finance provisions sit inside an institutional
> omnibus whose housing, economic-development and governance changes pull in
> different directions, and admitting a whole-instrument vote on a narrow
> non-primary link would put it behind a key the instrument is not about. The
> housing provisions in S.B. 26 and S.B. 316 are left unmapped for the same reason.

**Scope.** Whether the state creates or empowers a special development district
that can tax, bond, capture property-tax differential, or fund a stadium or
venue — the finance instrument, not the project.

**Polarity.** `support` = create or widen district taxing and bonding authority.
`oppose` = restrain it, or keep the authority with general-purpose government.

**Boundaries.** IN: development authorities and districts as political
subdivisions, public infrastructure districts, tax-differential capture, privilege
taxes on state land, district authority to own or help build a venue. OUT:
`property_tax` and `prop_tax`, which are about rates households pay;
`housing_build`, which is about supply; `econ_growth`, which would flatten a
governance-and-finance question into a sentiment about growth.

**Refused bills this would cover.**
- 2024GS H.B. 562 — creates the Fairpark Area Investment and Restoration District
  with new local taxes, a privilege tax on state land, impact fee prohibitions,
  enhanced property tax revenue, and authority to help build a qualified stadium.
- 2025GS S.B. 336 — Fairpark district modifications: taxing authority, land use
  authority, a public infrastructure district empowered to levy and bond.
- 2025GS S.B. 337 — creates the Beehive Development Agency with a revolving loan
  fund, public infrastructure district authority and property tax differential.
- 2025GS S.B. 316 — Military Installation Development Authority and development
  zone finance, same instrument family.

The strongest of the six by volume, and the one whose scope sentence is hardest to
write: several of these bills also repeal boards, rename offices, and adjust resort
community taxes in the same text, so a key would admit the district-finance
provision and leave the rest of the bill's hybrid character intact.

---

## What adding a key actually costs

Listed here because the six sentences above are the easy part and the reason this
file is a proposal rather than a diff.

1. **A key is a permanent public label**, not an internal bucket. It appears on
   alignment cards, in the compare surfaces, and in a member's issue list.
   `gov_regulation`'s scope comment in `alignment-tool.js` is the record of what
   happens when one key holds two opposite meanings: a member's own authored
   position read as contradicting his own vote.
2. **A new key needs a colour, a category and a lean**, and `lean` on several of
   these is genuinely contested — `sound_money` and `dev_district_finance` do not
   sort cleanly onto a party.
3. **It needs a stance side.** A key with a formal record and no cited stance
   cards produces the one-sided read the publication floor and the Word-vs-Action
   surfaces already have to handle. Six keys with votes and no words would add six
   half-rows per affected member.
4. **It is retroactive.** Every prior session's refusal ledger has to be re-read
   against the new key, or the key silently means "bills after the date we added
   it", which is the kind of quiet inconsistency the ledgers exist to prevent.
5. **Two of the six should probably not ship.** `road_safety_nonmotorized` has one
   example. `disability_rights` would give three of its four bills a home and
   still refuse them for direction, which is a real gain in honesty and a small
   gain in coverage.

Recommendation, for whoever decides: `tobacco_nicotine` and `sound_money` are the
cleanest — recurring, directional, and refused for exactly one stated reason each.
`family_parental_rights` and `dev_district_finance` are worth doing and need their
boundary prose argued, not just written. The other two should wait.

## What wave V1 actually paid

The recommendation above got two of its four calls right. Against the five costs:

1. **A permanent public label** — accepted for three keys, and the boundary prose
   is where the cost was paid: each new entry in `alignment-tool.js` carries a
   scope paragraph, the instruments that forced it, and a named refusal of every
   nearby chip, because `gov_regulation` is the record of what happens without one.
2. **Colour, category and lean** — categories are `gov`, `health` and `econ`; the
   colour follows the category. **All three carry no `lean`**, which is the honest
   answer this file predicted for two of them and turned out to be the right answer
   for the third as well.
3. **A stance side** — unpaid, and disclosed rather than hidden. All three ship
   with empty `stanceKeys`, so they have a formal record and no cited words. Three
   half-rows, not six.
4. **Retroactive re-reading** — paid. All five Utah ledgers were re-read against
   the three new keys, and only bills whose refusal note was already "clear
   direction, no key" were moved. Nine bills were remapped; no existing mapping
   was touched, restuffed or re-weighted.
5. **Two of the six should probably not ship** — three did not. The two this file
   named are both refused above, and `family_parental_rights` joined them on
   recurrence grounds the file had not tested.

Still proposed: **nothing.** All six rows are resolved. The next vocabulary wave
starts from the refusal ledgers again, not from this file.

---

## Federal wave F4 (2026-08): one vocabulary finding, not shipped

**Status: PROPOSED. Nothing applied. `keysAdded 0`.**

The federal census F4 ran to rank keys by how many senator rows they leave unread
turned up one vocabulary problem, and it is the opposite shape from everything in
this file above. The six proposals at the top are subjects the record kept voting
on that the vocabulary had no chip for. This one is a chip the vocabulary already
publishes that the record has stopped voting on.

### `america_first` — a bundling artefact, not a mapping gap

`america_first` sits near the top of the unread-row ranking: **97 unread senator
rows, all of them `incidental`**, and exactly one Senate-reachable act to promote —
H.R. 4 (the Rescissions Act of 2025) at weight 60, one title of an eight-key
package. On volume alone it was a tempting target for F4's promote, and it was
refused, because promoting one title of a rescissions package to argue a key whose
chip reads *"Put American interests first in trade, immigration and foreign
policy"* would be exactly the package-restuffing the wave's doctrine refuses.

But the refusal exposed something the ranking cannot say by itself. The key's
foreign-policy limb was **already superseded in August 2026** by `america_first_fp`,
whose scope note narrows to *what the United States funds and commits to abroad*
and explicitly OUTs military posture. What is left inside `america_first` is a
three-subject bundle — trade, immigration, foreign policy — each of which now has
a better-scoped home: `econ_trade` and `tariffs_authority` for the first,
`immigration_reform`, `border_security` and `deportations` for the second,
`america_first_fp` and `restraint` for the third.

So the 97 rows are not a mapping gap that a wave can close by finding the right
bill. They are an artefact of the bundling. There is no instrument that earns a
three-subject bundle at PRIMARY weight, and if one existed, mapping it would make
the key less readable rather than more.

**Why it is not shipped, against the V1 bar.** The bar asks for recurrence,
polarity, not-a-cousin, a readable chip, **and at least two instruments to map**.
This finding fails the last test in the direction that matters: there is nothing
to map it to. It also is not a *new* key at all — it is a retirement or a
re-scoping, which moves rows that are already published. That belongs in a
vocabulary pass with its own drift measurement, not inside a densification wave
whose entire acceptance test is byte-identity on everything it did not admit.

**What a decision would need.** Whoever takes this up needs three numbers this
file does not have: how many *live mappings* carry `america_first` (not how many
member rows read it), how many of those would land cleanly on one of the seven
successor keys named above, and how many would land nowhere. If the third number
is small the key can be retired by remapping. If it is large, the honest move is
to narrow the chip to trade-and-immigration and let `america_first_fp` keep the
rest — but that re-scoping has to be argued against the published chip, and every
affected dossier re-read, the way V1 paid cost 4 above.

Still proposed: **this one.** Nothing else changed.

## More keys pass (2026-12): 26 keys applied

Applied. Colt approved the list; each key was checked against the four tests in `ISSUE_KEYS.md`
(recurs, clear direction, an edge, one family). Eighteen sit under a parent in the same family;
eight are standalone. No key was refused.

- **Under a parent:** medicare (social_security), medicaid (healthcare), aca_subsidies
  (healthcare_costs), minimum_wage and union_rights (econ_workers), ai_regulation and
  kids_online_safety (tech_balance), taiwan_support and tiktok_ban (china_policy), nato_commitment
  (foreign_balance), daca_dreamers (immigration_reform), asylum_rules (border_security), h1b_visas
  (immig_legal), proof_of_citizenship (election_integrity), mail_voting (voting_access),
  ev_mandates (climate_action), death_penalty (tough_on_crime), trans_athletes (lgbtq_rights).
- **Standalone:** ivf_access, debt_ceiling, section_230, china_policy, russia_sanctions,
  electoral_college, nuclear_power, police_reform. Each is a separate key because a member can
  hold either side on it without that saying anything about a nearby key (for example, raising the
  debt limit is not a step toward a smaller debt, and backing police funding does not settle
  police conduct rules).
- **Re-tagged bills:** none in this PR. 17 candidate rows are drafted and held back (see the PR body): they would move 33 published formal reads.
- **Not done here:** a `RULES_VERSION` bump, so old Evidence Locker items are not re-read for the
  new keys until the owner says so.


## Batch 2 (26 keys, stacked on batch 1)

- **Under a parent:** child_tax_credit (family_support), snap_benefits (gov_services), postal_service (gov_services), antitrust_big_tech (econ_corp_account), insulin_costs (healthcare_costs), opioid_crisis (health_mental), mifepristone (pro_choice), federal_workforce_cuts (cut_spending), usaid_foreign_aid (america_first_fp), scotus_ethics (scotus_reform), foreign_election_interference (election_integrity), same_sex_marriage (lgbtq_rights).
- **Standalone:** chips_manufacturing, retirement_savings, food_safety, contraception_access, congress_pay, dc_statehood, puerto_rico_status, ranked_choice_voting, cartel_strikes, cybersecurity, north_korea_policy, military_draft, english_official_language, flag_burning. Each is separate because a member can hold either side without that saying anything about a nearby key (for example, cartel strikes are not the same as fentanyl policy or war powers; contraception and DC statehood can cross a parent's direction).
- **Direction note:** usaid_foreign_aid supports closing or cutting aid, matching america_first_fp's direction.
- **Re-tagged bills:** none in this PR; vote rows are held back for the same reason as batch 1.
- **Not done here:** a `RULES_VERSION` bump.


## Batch 3 (26 keys, straight to main)

- **Under a parent:** no_tax_on_tips (tax_middle_class), estate_tax (wealth_inequality_tax_fairness), corporate_tax_rate (wealth_inequality_tax_fairness), right_to_repair (econ_corp_account), noncompete_agreements (econ_workers), gig_worker_rights (econ_workers), medical_debt (healthcare_costs), border_wall (border_security), sanctuary_cities (border_security), e_verify (border_security), bail_reform (justice_reform), civil_asset_forfeiture (justice_reform), private_prisons (justice_reform), lobbying_revolving_door (gov_transparency), pardon_power (checks_balances), school_library_books (edu_parental), foreign_farmland_ownership (china_policy).
- **Standalone:** irs_funding, ai_jobs_automation, long_term_care, pandemic_preparedness, institutional_homebuyers, ai_deepfakes_elections, government_shutdowns, school_safety, net_neutrality. Each is separate because a member can hold either side without that saying anything about a nearby key (for example, IRS funding is not a tax-rate vote, and backing light AI rules does not settle AI job protections).
- **Direction note:** sanctuary_cities and school_library_books point the same way as their parents (end sanctuary policies; more parent and school-board say). The support side is the enforcement or parent-say side.
- **Re-tagged bills:** none in this PR; vote rows are held back for the same reason as batches 1 and 2.
- **Not done here:** a `RULES_VERSION` bump.


## Tagger batch 9 (1 key)

- **Under a parent:** doge (gov_waste). The owner asked for its own key on Dec 8, 2026, so DOGE bills stop landing on gov_waste: a bill against the DOGE office is not a vote against cutting waste.
- **Direction note:** 'support' = create, fund, keep or codify DOGE or its orders; 'oppose' = defund, repeal or end them. Report, audit and disclosure bills are neither side.
- **Re-tagged bills:** H.R. 2601 and H.R. 1535 (Opposes), H.R. 1847, H.R. 3072 and H.R. 2006 (Supports), in 20270101000600_vr_tagger_batch9_sides.sql, which also adds `doge` to dd_issue_keys.
- **Not done here:** a `RULES_VERSION` bump.


## Key sweep, batch 1 (4 keys)

- **Under a parent:** dc_home_rule (dc_statehood), pesticide_rules (public_health_vs_chemical_liability), farm_programs (rural_ag). **Standalone parent:** food_drug_safety, with the existing food_safety (dyes and additives) now its child. The owner asked on Dec 8, 2026 for every subject bills touch to get a key, and said one-bill keys are fine.
- **Direction note:** 'support' on dc_home_rule = leave D.C.'s own laws and Home Rule Act to its elected government (so it points the same way as D.C. statehood); on pesticide_rules = stricter or timelier federal review and keeping makers answerable in court; on farm_programs = renew or fund the farm programs.
- **Label fix:** public_health_vs_chemical_liability is now "Chemical & Pesticide Maker Liability" (all four of its bills are about pesticides).
- **Food key move:** H.R. 5371's topic tag (USDA's Office of the Under Secretary for Food Safety) and the reviewed correction rows for 118 H.R. 4366 and 119 H.R. 3944 (FDA and food-inspection funding) move from food_safety (dyes) to food_drug_safety. Spending bills have no side.
- **Re-tagged bills:** dc_home_rule Opposes on 118 H.R. 192, H.R. 884, 2056, 4922, 5140, 5214, S. 440 and H.R. 1089; pesticide_rules Supports on H.R. 9528, 9807, 10144, S. 2324 and H.Amdt. 196; farm_programs Supports on H.R. 7567 and H.R. 1, in 20270101000900_vr_key_sweep_batch1.sql.
- **Left out on purpose:** H.R. 7567 on pesticide_rules (its passed text delays pesticide registration review to 2031 and adds species-protection steps, so it cuts both ways); H.R. 3850 (takes D.C. out of the federal religious-freedom law, not a D.C. law); H.R. 3877 (return D.C. to Maryland, already on dc_statehood).
- **Not done here:** a `RULES_VERSION` bump.


## Batch 10 (2 keys)

- **nuclear_waste_storage (child of nuclear_power):** where spent nuclear fuel and high-level waste is stored or buried, and the licenses that decide it. 'support' = license, fund or build storage and disposal sites, the same direction as backing nuclear power, so the parent fallback reads right. 'oppose' = bar those licenses or end a repository proceeding. The owner approved the child placement and this polarity on Dec 9, 2026. The nuclear_power scope line no longer lists waste storage.
- **immigrant_benefits (no parent):** who qualifies for federal and state public benefits when immigration status decides it. 'support' = bar or narrow benefits by status; 'oppose' = widen or restore eligibility. No parent: border_security reads enforcement capacity, not who qualifies for aid.
- **Mapped bills (119th, introduced only, no roll call):** H.R. 6665 and H.R. 10143 nuclear_waste_storage Opposes; H.R. 10225 immigrant_benefits Supports and housing_support Opposes; H.R. 191 (repeal of the Inflation Reduction Act of 2022) 11 topics, the sides of H.R. 5376 turned around. Migration 20270101001003_vr_batch10_hr191_waste_benefits.sql.
- **Resolved (owner, Dec 10, 2026):** H.R. 10225 is scored on housing_support as Opposes. Sec. 2(a) and (d) bar federal housing aid (rental aid, vouchers, mortgage help) for people unlawfully present, and that key's support side is funding housing assistance.
- **Open close calls:** H.R. 191 lower_taxes, energy_production and national_debt cut both ways and are scored as mirrors of H.R. 5376.
- **Not done here:** a `RULES_VERSION` bump. No bills already on file needed a re-tag (none had waste-storage or benefit-eligibility text).

## Big-bill deep mapping, batch 1A (3 keys)

- **Standalone, no parent:** military_pay_families, nuclear_weapons, military_cyber_ai. Parent borrowing is live, and each can point a different way from strong_defense (a member can back troop pay or arms control and still vote against a defense bill). The owner approved three new keys on Dec 9, 2026.
- **Direction note:** 'support' on military_pay_families = raise, widen or fund pay, allowances and military family programs; on nuclear_weapons = build, modernize or fund U.S. nuclear forces ('oppose' includes putting arms-control limits first); on military_cyber_ai = build up Cyber Command, cyber forces and military AI.
- **Reused, not new:** defense network-defense sections go on the existing cybersecurity key, which already covers federal networks and incident reporting. ai_regulation (AI safety rules for the public) does not fit military AI adoption, so military AI sits on military_cyber_ai.
- **Re-tagged bills:** H.R. 8800 and S. 2296 (119th), in 20270101001002_vr_batch1a_ndaa_deep_map.sql, which also adds the three keys to dd_issue_keys.
- **Not done here:** stance-vocab entries (ISSUE_KEYS.md step 6, needs the owner's OK) and a `RULES_VERSION` bump.

## Key sweep, batch 2 (10 keys)

- **Under a parent:** offshore_drilling (lands_energy), ai_content_labels (tech_balance), building_appliance_efficiency (climate_action). **Standalone:** line_item_veto, one_subject_rule (the plan's single `bill_process_reform` was split because a member can back one and not the other), civics_education, fisa_surveillance, daylight_saving_time, travel_tourism, financial_regulation. The owner asked on Dec 8, 2026 for every subject bills touch to get a key, and said one-bill and weak keys are fine; on Dec 11, 2026 he left the close calls to the mapping review.
- **Direction note:** 'support' on offshore_drilling = allow, hold or widen offshore oil and gas leasing; on line_item_veto = give the President a line-item veto or expedited cancellation power; on one_subject_rule = one subject per bill; on civics_education = require, fund or expand civics teaching; on ai_content_labels = require labels on AI-made content; on fisa_surveillance = renew, extend or widen Section 702 (a bill that renews 702 and also adds query limits is scored by what a yea keeps alive); on building_appliance_efficiency = set, keep or fund efficiency standards and rebates; on daylight_saving_time = make daylight saving time permanent; on travel_tourism = promote, fund or ease travel and tourism; on financial_regulation = ease or tailor bank and financial-firm rules.
- **Families:** daylight_saving_time, travel_tourism, financial_regulation and ai_content_labels sit under Economy, Cost of Living & Infrastructure; fisa_surveillance under Civil Rights, Culture & DEI; line_item_veto and one_subject_rule under Checks, Balances & Government Reform; civics_education under Education & Parental Rights; offshore_drilling and building_appliance_efficiency under Climate, Energy & Land.
- **Refused or left out:** fisheries (S. 283, one bill, no topic). H.R. 1 benefit and offshore sections stay with the big-bill deep-mapping track. S. 146 (TAKE IT DOWN) is about taking down intimate images, not labels, so it is not on ai_content_labels.
- **Not done here:** a `RULES_VERSION` bump. Near-unanimous House votes (H.R. 8897, H.R. 7128, H.R. 2478) are mapped with the normal side; whatever the site does for not-counted votes is unchanged.

## Key batch 11 (4 keys)

- **Under a parent:** tribal_water_rights (tribal_consultation). **Standalone:** disability_services, cancer_screening, illegal_fishing. Added under the owner's Dec 8, 2026 rule that every subject bills touch gets a key and one-bill keys are fine.
- **Direction note:** 'support' on disability_services = expand or extend services, coverage, benefits or work options for people with disabilities; on cancer_screening = fund, extend or widen cancer screening and early-detection programs; on tribal_water_rights = approve, fund or carry out Tribal water rights settlements; on illegal_fishing = tighten or fund enforcement against illegal fishing and seafood fraud.
- **Not disability_rights:** the vocab wave V1 refusal stands. That key was about guardianship and public-accommodation duties; disability_services covers benefits, coverage and work programs, with new bills on file (H.R. 8884, H.R. 2304, Utah H.B. 105 (2023), H.B. 137 (2024), H.B. 310 (2025)).
- **Families:** disability_services and cancer_screening sit under Healthcare Costs & Access; tribal_water_rights and illegal_fishing under Climate, Energy & Land.
- **Dropped after the body check:** Utah S.B. 204 (2023) on disability_services (its text covers autism treatment under Medicaid and does not speak of disability; it stays on healthcare). A traffic and driving key (Utah H.B. 309 and H.B. 323 of 2024, H.B. 392 of 2025): the bodies are about concealed-carry permits, window-tint stops and penalties, already on gun_rights, justice_reform and tough_on_crime. Federal contracting (H.R. 1118) and federal workers' compensation (H.R. 8823): no clear two-sided direction.
- **Tag-only:** H.R. 2304 (worker pay rules, not services). Utah H.B. 105 (2023), H.B. 137 (2024) and H.B. 310 (2025) are tag-only for now: Utah rows are written through the Utah mapping seeds, not this migration; their side is left for that path.
- **Not done here:** a `RULES_VERSION` bump.

## GMO key (Dec 2026): gmo_rules

- **New key:** gmo_rules, GMO Labeling & Safety Rules, standalone (no parent), family Healthcare. Added at the owner's request on Dec 11, 2026.
- **Direction note:** 'support' = require or strengthen labeling and safety review of GMO foods and keep states free to set their own rules; 'oppose' = loosen or end that labeling or review, or bar states from setting different rules. Same direction as pesticide_rules and food_drug_safety. No parent: food_drug_safety is about funding and inspection, so the direction is not clean.
- **Bills (all already on file):** H.R. 5371 (119th) Div. B Title VII Sec. 761 Supports; H.R. 4366 (118th) Div. B Title VII Sec. 781 Supports; H.R. 7567 (119th) Sec. 10201(b) Opposes. Weight 20 each (one provision inside a large bill).
- **Left out on purpose:** H.R. 7567 Secs. 10006 and 10213 (lab organisms and a coordinating office); the LABEL Act (fish origin labeling); H.R. 8385; S. 5836 and S. 2692 (biotechnology coordination). H.R. 8646 (same salmon rule, House roll 205, 213-210) is not on file and needs a bill-record and roll-call ingest.

## Key batch 12 (2 keys)

- **Standalone, no parent:** balanced_budget_amendment, health_price_transparency. A parent would borrow its direction, and each of these can point a different way from the nearest key (a member can back balancing the budget by law and still oppose changing the Constitution; back market healthcare and not a price-posting rule). Added under the owner's Dec 8, 2026 rule that every subject bills touch gets a key.
- **Direction note:** 'support' on balanced_budget_amendment = propose or pass a balanced budget amendment to the Constitution; on health_price_transparency = require or strengthen the publishing of prices and billing details.
- **Families:** balanced_budget_amendment under Government Spending, Debt & Waste; health_price_transparency under Healthcare Costs & Access.
- **Bills (all already on file; rows added next to the bill's existing rows):** balanced_budget_amendment H.J.Res. 10, H.J.Res. 17, H.J.Res. 139, S.J.Res. 97; health_price_transparency H.R. 267, H.R. 5582, S. 2355, H.R. 9393. All Supports.
- **Held back:** grid_reliability (H.R. 1047, 3616, 3628, 3632), because energy_production already reads "kept generation online"; Colt can ask for it later.
- **Not built (existing key already covers it):** qualified_immunity (police_reform names qualified immunity in its chip and polarity), state_ai_laws (ai_regulation already covers who sets AI rules and a moratorium on state AI laws), occupational_licensing (econ_smallbiz), telemedicine and prior authorization (healthcare), AI chatbots and minors (kids_online_safety). H.R. 8947 (utility rate tracker) stays on gov_transparency and out of grid_reliability.
- **Not done here:** a `RULES_VERSION` bump.

## Key batch 13 (1 key)

- **Standalone, no parent:** grid_reliability. Held back from batch 12 because energy_production already reads "kept generation online"; added at the owner's request. A parent would make every reliability vote also count as support for more oil, gas and nuclear production, which these bills do not say.
- **Direction note:** 'support' = add rules or steps meant to keep steady power available (reliability checks, priority hookups for on-demand plants, notice before plants close).
- **Family:** Climate, Energy & Environment.
- **Bills (all already on file with House roll calls; rows added next to each bill's energy_production row):** H.R. 1047 (216-206), H.R. 3616 (225-203), H.R. 3628 (218-207), H.R. 3632 (222-202). All Supports, weight 100, not primary.
- **Not built (no gap left with 4 or more focused bills on file):** critical minerals and hardrock mining (3 bills, and lands_energy names mining), wildfire (disaster_resilience), regulatory review (gov_regulation), police cameras (2 bills), crime victims, college athletes, gambling and animal welfare (0 to 2 federal bills on file). H.R. 8947 stays on gov_transparency.

## Air quality key (1 key)

- **Standalone, no parent:** air_quality. Added at the owner's request (Dec 14, 2026). No existing key covers air quality: climate_action's written scope is programmes, subsidies and rules that cut emissions (mostly greenhouse gases and clean energy), and enviro_balance is the all-of-the-above stewardship framing. A parent under climate_action would make every air-pollution vote also read as a climate vote, which these rules do not say.
- **Direction note:** 'support' = set, keep or tighten limits on air pollution, or fund steps that cut it. 'oppose' = repeal, cancel, weaken or exempt sources from those limits.
- **Family:** Climate, Energy & Land.
- **Bills:** none mapped in this change. Candidates for a later mapping pass: H.J.Res. 210 and H.J.Res. 213 (in open PR #1656), H.J.Res. 89 (Omnibus Low NOx rule), H.Amdt. 207 and H.R. 7567 (farm-equipment exemption from Clean Air Act engine standards), Utah 2025GS H.B. 420 (halogen emissions).
- **Not done here:** no migration. The key is not yet in dd_issue_keys, so district threads, polls, voice posts and letters on this topic would be refused by the database until a later migration adds it.

## Congressional Accountability key (1 key)

- **Standalone, no parent:** congress_accountability. Added at the owner's request (Dec 16, 2026, PD-339). No existing key covers how Congress polices its own staff and offices: congress_pay is member pay only, gov_transparency is disclosure and ethics law aimed at officials generally, and congress_oversight is Congress checking the executive.
- **Direction note:** 'support' = add, keep or tighten checks, disclosure or rules that apply to Congress, its members or its staff. 'oppose' = drop, loosen or block them.
- **Family:** Checks, Balances & Government Reform.
- **Bills:** H.Res. 1696 (House staff background checks and foreign-ties disclosure; failed under suspension 220-202, Dec 15, 2026, roll 362), in migration 20270101001039.
- **Database:** the key goes into dd_issue_keys in the same migration, so district threads, polls, voice posts and letters on this topic are accepted.

## Prior Authorization Reform key (1 key)

- **Standalone, no parent:** prior_auth_reform. Added at the owner's request (Dec 16, 2026, PD-339). No existing key covers prior authorization: medicare is the program itself, healthcare_costs and healthcare_market are prices and coverage, and ai_regulation is AI rules in general.
- **Direction note:** 'support' = add, keep or tighten rules on how plans use prior authorization (faster decisions, public reporting, clinician review of denials). 'oppose' = repeal, loosen or block those rules.
- **Family:** Healthcare Costs & Access.
- **Bills:** H.R. 2290 Division A, Sec. 222 (prior authorization requirements for Medicare Advantage plans), carried by H.Res. 1697 (agreed 358-6, Dec 14, 2026, roll 356), in migration 20270101001039.
- **Database:** the key goes into dd_issue_keys in the same migration, so district threads, polls, voice posts and letters on this topic are accepted.

## Drug & Vaccine Liability key (1 key)

- **Standalone, no parent:** pharma_liability. Added at the owner's request (Dec 18, 2026). No existing key covers pharmaceutical, vaccine and medical-product liability shields: medical_freedom covers mandates and personal medical choice, health_drug_prices covers pricing and PBMs, and econ_corp_account covers broader corporate governance.
- **Direction note:** 'support' = end, repeal or narrow pharmaceutical, vaccine or medical-product liability shields and restore patients' right to sue in court. 'oppose' = preserve, expand or add those liability shields, damages caps or tort preemption.
- **Family:** Healthcare Costs & Access.
- **Bills:** H.R. 4388 (PREP Repeal Act), S. 3853 and H.R. 4668 (End the Vaccine Carveout Act), H.R. 1432 (LIABLE Act), H.R. 9672 (Vaccine Injury Compensation Modernization Act of 2026, Sec. 3(d) PREP Act liability preservation), and H.R. 8840 (Fair Care Act of 2026, Sec. 383 & Sec. 386), in migration 20270101001051.
- **Database:** the key goes into dd_issue_keys in the same migration, so district threads, polls, voice posts and letters on this topic are accepted.

## Federal Role in Child Care key (1 key)

- **Parent: child_care (Affordable Child Care):** federal_childcare_role. Added at the owner's request (Dec 27, 2026) for Thomas Massie's Dec 31, 2025 X post questioning the federal government's role in providing daycare. child_care tracks support or oppose for specific subsidized childcare programs, costs and pre-K access; this key tracks whether the federal government should fund or provide childcare services at all.
- **Direction note:** 'support' = the federal government should fund or provide childcare. 'oppose' = it should not. 'mixed' = questions or conditions the federal role without taking a side.
- **Family:** Economy, Cost of Living & Infrastructure.
- **Bills:** none mapped.
- **Database:** the key goes into dd_issue_keys and issue_nodes in migration 20270101001065.

## SNAP Nutrition Rules key (1 key)

- **Parent: snap_benefits (SNAP Food Assistance):** snap_nutrition_rules. Added at the owner's request (Dec 27, 2026) for Thomas Massie's X posts calling for sugary drinks to be cut from SNAP (MAHA nutrition rules). snap_benefits tracks SNAP funding, benefit size, state cost-sharing and who qualifies; this key tracks what SNAP benefits may be spent on.
- **Direction note:** 'support' = restrict what SNAP can buy or add nutrition rules (for example, no sugary drinks). 'oppose' = keep SNAP purchases unrestricted.
- **Family:** Government Spending, Debt & Waste.
- **Bills:** none mapped.
- **Database:** the key goes into dd_issue_keys and issue_nodes in migration 20270101001066.

## Long-Term Mortgages key (1 key)

- **Parent: housing (Housing Affordability):** housing_long_term_mortgages. Added at the owner's request (Dec 27, 2026) for Thomas Massie's X post criticizing 50-year mortgages. housing_first_time tracks help for first-time and young buyers; this key tracks very long mortgage terms, such as 50-year mortgages.
- **Direction note:** 'support' = offer, back or expand 50-year or other very long mortgage terms. 'oppose' = reject or criticize 50-year or other very long mortgage terms.
- **Family:** Economy, Cost of Living & Infrastructure.
- **Bills:** none mapped.
- **Database:** the key goes into dd_issue_keys and issue_nodes in migration 20270101001067.

## Corporate bailouts and Department of Education keys (2 keys)

Added Jan 1, 2027 at the owner's request. Canonical definitions for reuse by later backfills. Neither key has a parent. disaster_resilience already exists and remains unchanged.

- **corporate_bailouts (No Taxpayer Bailouts):** taxpayer rescues of corporations, including bank, auto and later industry bailouts. 'support' = oppose taxpayer bailouts. 'oppose' = support providing those bailouts. Family: Economy, Cost of Living & Infrastructure. Ordinary spending cuts stay on cut_spending; antitrust stays on econ_corp_account.
- **education_dept (Keep the Department of Education):** whether the U.S. Department of Education should continue as a federal department. 'support' = keep the Department of Education. 'oppose' = close it and return education to the states. Family: Education & Parental Rights. School funding stays on public_schools.
- **Bills:** none mapped in this change. Mapping bailout votes is a separate follow-up recorded with the owner's decision.
- **Database:** both keys go into dd_issue_keys and issue_nodes in migration 20270101001217.
