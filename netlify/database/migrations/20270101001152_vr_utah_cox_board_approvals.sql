-- ─────────────────────────────────────────────────────────────────────────────
-- vr_measures / vr_measure_issues / vr_positions — Utah Gov. Spencer Cox
-- Board-Approved Lens: Governor-Majority State Board Approvals
-- ─────────────────────────────────────────────────────────────────────────────
-- A board qualifies for the governor Board-approved lens ONLY when official
-- records show the governor appointed (or removed and replaced) a majority of
-- its sitting voting members at the time of the vote:
--   1. MIDA (Military Installation Development Authority): Utah Code 63H-1-302
--      & 63H-1-303 — Governor appoints 5 of 7 voting members and may remove and
--      replace those 5 at any time with or without cause (71.4% majority).
--   2. GOEO Economic Opportunity Board: Utah Code 63N-1a-401 (as in effect on
--      April 9, 2026; business.utah.gov/boards/economic-opportunity-board/) —
--      all 9 voting members appointed by Gov. Cox with Senate confirmation
--      (100% majority).
-- Excluded: Utah Inland Port Authority (UIPA, Google Milford Dec. 28, 2026) —
-- UIPA's sitting voting board has 2 of 5 governor appointees (40%, not a
-- majority).
--
-- No weight field on issue mappings; the board lens weight is a lens-level
-- constant (BOARD_APPROVAL_WEIGHT = 0.5) applied by the scoring engine.
-- Idempotent via NOT EXISTS / ON CONFLICT.
-- ─────────────────────────────────────────────────────────────────────────────

-- 1. MIDA Board · Stratos Project Area Plan (Box Elder County, April 24, 2026)
DO $$
DECLARE m_id integer;
  u_notice text := 'https://www.utah.gov/pmn/sitemap/notice/1075195.html';
    u_mida   text := 'https://www.midaut.org/stratos';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'MIDA-2026-STRATOS' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'MIDA-2026-STRATOS',
      'MIDA Board Approval of the Stratos Project Area Plan (Box Elder County)',
      'Stratos Project Area approval (MIDA)',
      'Approves the roughly 40,000-acre Stratos Project Area in Box Elder County for a large-scale data and energy campus. Under Utah Code 63H-1-302, Gov. Cox appoints 5 of 7 voting MIDA board members and may remove and replace them at any time.',
      'approved', u_notice, 'Utah Public Notice Website · MIDA Board',
      jsonb_build_object(
        'board', 'Military Installation Development Authority (MIDA)',
        'boardStatute', 'Utah Code 63H-1-302',
        'boardStatuteUrl', 'https://le.utah.gov/xcode/Title63H/Chapter1/C63H-1-P3_1800010118000101.pdf',
        'governorAppointedMajority', '5 of 7 voting members',
        'projectUrl', u_mida
      ))
    RETURNING id INTO m_id;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_growth') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_growth', true, 'yea_supports',
      'Approves the 40,000-acre Stratos Project Area in Box Elder County for a hyperscale AI data center and energy campus; MIDA''s seven-member board includes five members appointed and removable by Gov. Cox under Utah Code 63H-1-302.',
      u_mida);
  END IF;

  -- Water, Great Salt Lake and data center water stay unmapped on Stratos. The
  -- April 24, 2026 MIDA minutes describe the project as intended to "use low- or
  -- no-water energy technologies", the Governor's Office FAQ says it uses existing
  -- water rights with lower net consumption than current agricultural use, and the
  -- pending change application a55167 states the project's projected depletion
  -- (986.55 acre-feet a year) is less than depletion under the right's present use.
  -- That application is still protested and undecided, so no primary record shows
  -- a water or lake direction for the approval.

  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'enviro_energy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'enviro_energy', false, 'yea_supports',
      'Approves a 40,000-acre energy generation and data infrastructure project area in Box Elder County designed to expand large-scale power generation in northern Utah.',
      u_mida);
  END IF;

  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2026-04-24T00:00:00Z', u_notice,
    'Approved by the MIDA Board on April 24, 2026. Under Utah Code 63H-1-302, the governor appoints 5 of 7 voting board members and may remove and replace them at any time.')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;

-- 2. GOEO Economic Opportunity Board · Creekstone Energy REDTIF Tax Credit (Millard County, April 9, 2026)
DO $$
DECLARE m_id integer;
  u_goeo text := 'https://www.utah.gov/pmn/files/1416097.pdf';
BEGIN
  SELECT id INTO m_id FROM vr_measures
   WHERE chamber = 'executive' AND number = 'GOEO-2026-CREEKSTONE' LIMIT 1;
  IF m_id IS NULL THEN
    INSERT INTO vr_measures (measure_type, congress, chamber, number, title,
      short_title, summary, status, source_url, source_label, external_ids)
    VALUES ('board_approval', NULL, 'executive', 'GOEO-2026-CREEKSTONE',
      'GOEO Board Approval of Creekstone Energy REDTIF Tax Credit (Millard County)',
      'Creekstone Energy tax credit (GOEO Board)',
      'Awards Creekstone Energy up to $172,190,593 over 20 years in post-performance REDTIF rural development tax credits for a planned 10 GW power and AI data center campus near Delta in Millard County. All 9 voting members of the GOEO Economic Opportunity Board were appointed by Gov. Cox with Senate confirmation.',
      'approved', u_goeo, 'GOEO Board Executive Summary · utah.gov',
      jsonb_build_object(
        'board', 'GOEO Economic Opportunity Board',
        'boardStatute', 'Utah Code 63N-1a-401',
        'boardUrl', 'https://business.utah.gov/boards/economic-opportunity-board/',
        'governorAppointedMajority', '9 of 9 voting members'
      ))
    RETURNING id INTO m_id;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'datacenter_growth') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'datacenter_growth', true, 'yea_supports',
      'Awards Creekstone Energy up to $172,190,593 over 20 years in post-performance REDTIF tax credits for a planned 10 GW AI data center and power campus near Delta in Millard County; all 9 voting members of the GOEO Board were appointed by Gov. Cox.',
      u_goeo);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM vr_measure_issues WHERE measure_id = m_id AND issue_key = 'enviro_energy') THEN
    INSERT INTO vr_measure_issues (measure_id, issue_key, is_primary, support_meaning, rationale, source_url)
    VALUES (m_id, 'enviro_energy', false, 'yea_supports',
      'Awards up to $172,190,593 in state REDTIF tax credits to back Creekstone Energy''s multi-source power generation campus in Millard County, starting with over 300 MW of gas-fired generation toward a planned 10 GW site.',
      u_goeo);
  END IF;

  INSERT INTO vr_positions (measure_id, politician_id, action_type, supports, acted_at, source_url, note)
  VALUES (m_id, 'cox', 'board_approved', true, TIMESTAMPTZ '2026-04-09T00:00:00Z', u_goeo,
    'Approved by the GOEO Economic Opportunity Board on April 9, 2026. All 9 voting board members were appointed by Gov. Cox with Senate confirmation (Utah Code 63N-1a-401).')
  ON CONFLICT (measure_id, politician_id, action_type) DO NOTHING;
END $$;
