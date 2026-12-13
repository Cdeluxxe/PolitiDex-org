-- ────────────────────────────────────────────────────────────────────────────
-- Big-bill deep mapping, batch 8 (Dec 2026): H.R. 4776 (119th), H.R. 2377 (117th), H.R. 7910 (117th)
-- ────────────────────────────────────────────────────────────────────────────
-- MERGE ORDER. This is migration 20270101001025. It sorts after 001023 (data center keys, merged). 001024 is held
-- by data center batch 2 (in progress); a migration that sorts before an applied one fails the deploy, so if 001024
-- lands after this one, one of the two must be renumbered.
--
-- WHAT IT ADDS (official texts on GovInfo, the text each recorded vote was on; all three as engrossed in the House):
--   1. vr_measure_provisions rows naming the section each topic rests on, each with a provision weight level
--      (approved Dec 9, 2026: 0 neutral, 1 minor, 2 standard, 4 major) and a one-line reason.
--   2. vr_measure_issues rows (is_primary = false, weight 20).
--   Rule (owner, Dec 9, 2026): a clear supports or opposes side plus a cited section is scored. Tag-only
--   (db/bill-topic-tags.json) is only for incidental mentions with no side or a section that cuts both ways.
--   No new issue keys. No rows on no-pole or *_balance keys. Close calls are NOT in this file; they are listed
--   in the PR for the owner.
--
-- Idempotent: a missing measure raises a NOTICE and is skipped; an existing
-- (measure_id, issue_key, support_meaning) is not inserted twice; each provision is guarded by NOT EXISTS on its label.
-- pack-generation: derived — every inserted vr_measure_issues row moves mappingVersion() in
--   netlify/lib/vr-pack.ts.

-- H.R. 4776 · 119th · H.R. 4776 (SPEED Act; GovInfo BILLS-119hr4776eh)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 119 AND number = 'H.R. 4776' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'batch 8: vr_measures H.R. 4776 (119th) not on file; skipped';
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Courts may only send NEPA decisions back, not block them') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order, weight_level, weight_reason)
    VALUES (m_id, 'Courts may only send NEPA decisions back, not block them', 'Sec. 3 (new NEPA Sec. 110B): Sec. 3 adds a section 110B to the National Environmental Policy Act: when a court holds that a final agency action does not comply with the Act, the only remedy it may order is to remand the action to the agency, without vacatur or injunction, with a deadline of no more than 180 days to fix it, and the action stays in effect meanwhile; claims are barred unless filed within 150 days by a party that commented on the issue and has suffered or will suffer direct harm, and courts must give the agency substantial deference. A yea limits courts'' power to halt agency actions found unlawful under the Act, the opposite of this topic''s side. This follows the batch 4 row on H.R. 471 Sec. 121, which limits when courts may block forest actions.', 'judicial_check', 'yea_opposes', 'https://www.govinfo.gov/content/pkg/BILLS-119hr4776eh/html/BILLS-119hr4776eh.htm', 300, 4, 'Applies to every NEPA claim nationwide: courts may no longer vacate or enjoin a noncompliant agency action, and new filing limits apply.');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'judicial_check' AND support_meaning = 'yea_opposes') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'judicial_check', 20, false, 'yea_opposes', 'Sec. 3 (new NEPA Sec. 110B). Sec. 3 adds a section 110B to the National Environmental Policy Act: when a court holds that a final agency action does not comply with the Act, the only remedy it may order is to remand the action to the agency, without vacatur or injunction, with a deadline of no more than 180 days to fix it, and the action stays in effect meanwhile; claims are barred unless filed within 150 days by a party that commented on the issue and has suffered or will suffer direct harm, and courts must give the agency substantial deference. A yea limits courts'' power to halt agency actions found unlawful under the Act, the opposite of this topic''s side. This follows the batch 4 row on H.R. 471 Sec. 121, which limits when courts may block forest actions. This is the text the House passed (engrossed). Batch 8 section mapping (Dec 2026); weight 20, the same weight the earlier deep-map batches give secondary section rows.', 'https://www.govinfo.gov/content/pkg/BILLS-119hr4776eh/html/BILLS-119hr4776eh.htm');
  END IF;
END $$;

-- H.R. 2377 · 117th · H.R. 2377 (Federal Extreme Risk Protection Order Act of 2021; GovInfo BILLS-117hr2377eh)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 117 AND number = 'H.R. 2377' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'batch 8: vr_measures H.R. 2377 (117th) not on file; skipped';
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'Court orders that bar a person from having guns') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order, weight_level, weight_reason)
    VALUES (m_id, 'Court orders that bar a person from having guns', 'Secs. 2, 3: Sec. 2 adds a section 932 to title 18 letting a family or household member or a law enforcement officer petition a federal district court for an ex parte or long-term extreme risk protection order that bars a person from buying, possessing or receiving a firearm or ammunition, and Sec. 3 makes it unlawful under 18 U.S.C. 922(d) and (g) to sell a firearm to, or for a firearm to be possessed by, a person subject to such an order. A yea adds a new way to take away a person''s gun rights, the opposite of this topic''s side.', 'gun_rights', 'yea_opposes', 'https://www.govinfo.gov/content/pkg/BILLS-117hr2377eh/html/BILLS-117hr2377eh.htm', 300, 2, 'A new federal firearms bar for the limited group of people placed under an extreme risk order.');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gun_rights' AND support_meaning = 'yea_opposes') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'gun_rights', 20, false, 'yea_opposes', 'Secs. 2, 3. Sec. 2 adds a section 932 to title 18 letting a family or household member or a law enforcement officer petition a federal district court for an ex parte or long-term extreme risk protection order that bars a person from buying, possessing or receiving a firearm or ammunition, and Sec. 3 makes it unlawful under 18 U.S.C. 922(d) and (g) to sell a firearm to, or for a firearm to be possessed by, a person subject to such an order. A yea adds a new way to take away a person''s gun rights, the opposite of this topic''s side. This is the text the House passed (engrossed). Batch 8 section mapping (Dec 2026); weight 20, the same weight the earlier deep-map batches give secondary section rows.', 'https://www.govinfo.gov/content/pkg/BILLS-117hr2377eh/html/BILLS-117hr2377eh.htm');
  END IF;
END $$;

-- H.R. 7910 · 117th · H.R. 7910 (Protecting Our Kids Act; GovInfo BILLS-117hr7910eh)
DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'house' AND congress = 117 AND number = 'H.R. 7910' AND measure_type = 'bill'
   ORDER BY id LIMIT 1;
  IF m_id IS NULL THEN
    RAISE NOTICE 'batch 8: vr_measures H.R. 7910 (117th) not on file; skipped';
    RETURN;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_provisions WHERE measure_id = m_id AND label = 'New federal crimes for straw buying and gun trafficking') THEN
    INSERT INTO vr_measure_provisions (measure_id, label, description, issue_key, support_meaning, source_url, sort_order, weight_level, weight_reason)
    VALUES (m_id, 'New federal crimes for straw buying and gun trafficking', 'Title II, Secs. 201, 203: Sec. 201 adds a section 932 to title 18 making it unlawful to knowingly buy or try to buy a firearm for a third party, or to hire or persuade another person to buy one for that purpose (with exceptions for certain gifts and family members), and Sec. 203 sets a penalty of a fine, up to 10 years in prison, or both for knowingly violating section 922(a)(1)(A) or the new section 932.', 'tough_on_crime', 'yea_supports', 'https://www.govinfo.gov/content/pkg/BILLS-117hr7910eh/html/BILLS-117hr7910eh.htm', 300, 2, 'Two new federal offenses with up to 10 years in prison, aimed at straw buyers and gun traffickers.');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'tough_on_crime' AND support_meaning = 'yea_supports') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, weight, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'tough_on_crime', 20, false, 'yea_supports', 'Title II, Secs. 201, 203. Sec. 201 adds a section 932 to title 18 making it unlawful to knowingly buy or try to buy a firearm for a third party, or to hire or persuade another person to buy one for that purpose (with exceptions for certain gifts and family members), and Sec. 203 sets a penalty of a fine, up to 10 years in prison, or both for knowingly violating section 922(a)(1)(A) or the new section 932. This is the text the House passed (engrossed). Batch 8 section mapping (Dec 2026); weight 20, the same weight the earlier deep-map batches give secondary section rows.', 'https://www.govinfo.gov/content/pkg/BILLS-117hr7910eh/html/BILLS-117hr7910eh.htm');
  END IF;
END $$;
