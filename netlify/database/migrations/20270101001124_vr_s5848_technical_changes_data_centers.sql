-- S. 5848 (119th): technical changes to the Bipartisan American Affordability and Jobs Act of 2026
-- (Public Law 119-155). Passed the Senate by unanimous consent Dec. 3, 2026, passed the House by
-- voice vote Dec. 9, 2026, and presented to the President Dec. 18, 2026. Not signed as of Dec. 30, 2026
-- (GovInfo BILLSTATUS, latest action "Presented to President.").
--
-- Legislators only: neither chamber held a recorded vote, so no member vote is scored from it.
-- It is NOT added to the executive action record, so it does not count for Trump until it is signed.
--
-- Sections (enrolled text, GovInfo BILLS-119s5848enr):
--   Sec. 1(f)  federal authorizations and permits under the Act must be made public -> gov_transparency (yea_supports)
--   Sec. 1(g)  transmission permits: written landowner notice, land restoration paid by the permit holder,
--              and a standard of conduct for talking with affected landowners -> property_rights (yea_supports),
--              infrastructure (yea_supports)
--   Sec. 1(h)-(k) narrow "computational load site" so internet access, cable and phone providers, and
--              computing that only supports another business, are not treated as data centers under the
--              ratepayer, data collection and community assistance sections -> datacenter_power (yea_supports),
--              cost_living (yea_supports)
--   Sec. 1(l)  historic preservation: Transportation projects with more than $10M in federal aid stay under
--              historic review; Historic Preservation Fund raised from $200M to $300M -> national_monuments_heritage (yea_supports)
--   Sec. 1(a)-(e) citation and wording fixes only; not mapped.
-- pack-generation: derived

DO $$
DECLARE m_id integer;
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE measure_type = 'bill' AND chamber = 'senate' AND congress = 119 AND number = 'S. 5848'
   LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, introduced_at, status, source_url, source_label, external_ids)
    VALUES ('bill', 119, 'senate', 'S. 5848', 'A bill to make technical changes to the Bipartisan American Affordability and Jobs Act of 2026 and the amendments made by that Act, and for other purposes.',
      'Technical changes to the Bipartisan American Affordability and Jobs Act of 2026', 'Makes federal permits under the affordability and jobs law public, adds landowner notice and land restoration rules for transmission permits, narrows which sites count as data centers under its ratepayer rules, and raises Historic Preservation Fund funding. Passed both chambers and presented to the President; not yet law.', DATE '2026-12-03', 'passed_both',
      'https://www.congress.gov/bill/119th-congress/senate-bill/5848', 'Congress.gov',
      jsonb_build_object('congressGovUrl', 'https://www.congress.gov/bill/119th-congress/senate-bill/5848', 'billStatusUrl', 'https://www.govinfo.gov/bulkdata/BILLSTATUS/119/s/BILLSTATUS-119s5848.xml', 'mappingTextUrl', 'https://www.govinfo.gov/content/pkg/BILLS-119s5848enr/html/BILLS-119s5848enr.htm'))
    RETURNING id INTO m_id;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_power') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_power', true, 'yea_supports', 'Enrolled text, Sec. 1(h) and 1(i): rewrites the exclusion from "computational load site" in the FERC transmission pricing policy and the ratepayer protection section added by Sec. 2107 of Public Law 119-155, so internet access, cable and telecommunications providers and computing that only supports another business are not treated as data centers. The rule that data center owners and operators bear the full cost of the service and infrastructure built for them stays in place.', 'https://www.govinfo.gov/content/pkg/BILLS-119s5848enr/html/BILLS-119s5848enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'cost_living') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'cost_living', false, 'yea_supports', 'Enrolled text, Sec. 1(h) and 1(i): keeps the requirement that data centers pay the full cost of the power and grid upgrades built for them, while clarifying that internet, cable and phone providers are outside it, so those costs stay off other customers, including households.', 'https://www.govinfo.gov/content/pkg/BILLS-119s5848enr/html/BILLS-119s5848enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'gov_transparency') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'gov_transparency', false, 'yea_supports', 'Enrolled text, Sec. 1(f)(2): adds Sec. 1403(h) to Public Law 119-155, requiring any action that is a federal authorization or permit to be made public unless other law provides otherwise.', 'https://www.govinfo.gov/content/pkg/BILLS-119s5848enr/html/BILLS-119s5848enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'property_rights') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'property_rights', false, 'yea_supports', 'Enrolled text, Sec. 1(g): defines landowner input for transmission permits, lets FERC require the permit holder to restore land and pay for corrective action, and requires applicants to keep a log of landowner contacts, avoid coercive communications and hold public meetings in each affected county.', 'https://www.govinfo.gov/content/pkg/BILLS-119s5848enr/html/BILLS-119s5848enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'infrastructure') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'infrastructure', false, 'yea_supports', 'Enrolled text, Sec. 1(g): sets landowner notice, land restoration and communication rules for federal permits to build or modify electric transmission facilities.', 'https://www.govinfo.gov/content/pkg/BILLS-119s5848enr/html/BILLS-119s5848enr.htm');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'national_monuments_heritage') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'national_monuments_heritage', false, 'yea_supports', 'Enrolled text, Sec. 1(l): treats Transportation Department projects receiving more than $10,000,000 in federal aid as under that department''s control for historic preservation review, and raises Historic Preservation Fund funding from $200,000,000 to $300,000,000.', 'https://www.govinfo.gov/content/pkg/BILLS-119s5848enr/html/BILLS-119s5848enr.htm');
  END IF;
END $$;
