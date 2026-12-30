-- 20270101001116_sides_flip_backwards_directions.sql
-- Owner decision, Dec 29, 2026. With a defined side on each of the 16 former
-- no-side topics, 28 stored directions pointed the wrong way. Each is set to
-- its reviewed direction, only while it still holds the old one. The same
-- changes are in db/exec-action-seed.json and db/vr-issue-seed.json.
-- Stale "no side is read" clauses are dropped from these topics' rationales.

-- Executive Order 14287 on states_federal_power
UPDATE vr_measure_issues SET support_meaning = 'yea_opposes'
 WHERE issue_key = 'states_federal_power' AND support_meaning = 'yea_supports'
   AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14287')
   AND NOT EXISTS (SELECT 1 FROM vr_measure_issues x WHERE x.measure_id = vr_measure_issues.measure_id AND x.issue_key = 'states_federal_power' AND x.support_meaning = 'yea_opposes');
UPDATE vr_measure_provisions SET support_meaning = 'yea_opposes' WHERE issue_key = 'states_federal_power' AND support_meaning = 'yea_supports' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14287');
UPDATE bill_section_issues SET direction = 'opposes' WHERE issue_key = 'states_federal_power' AND direction = 'supports' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14287'));

-- Executive Order 14226 on tariffs_authority
UPDATE vr_measure_issues SET support_meaning = 'yea_opposes'
 WHERE issue_key = 'tariffs_authority' AND support_meaning = 'yea_supports'
   AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14226')
   AND NOT EXISTS (SELECT 1 FROM vr_measure_issues x WHERE x.measure_id = vr_measure_issues.measure_id AND x.issue_key = 'tariffs_authority' AND x.support_meaning = 'yea_opposes');
UPDATE vr_measure_provisions SET support_meaning = 'yea_opposes' WHERE issue_key = 'tariffs_authority' AND support_meaning = 'yea_supports' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14226');
UPDATE bill_section_issues SET direction = 'opposes' WHERE issue_key = 'tariffs_authority' AND direction = 'supports' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14226'));

-- Executive Order 14227 on tariffs_authority
UPDATE vr_measure_issues SET support_meaning = 'yea_opposes'
 WHERE issue_key = 'tariffs_authority' AND support_meaning = 'yea_supports'
   AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14227')
   AND NOT EXISTS (SELECT 1 FROM vr_measure_issues x WHERE x.measure_id = vr_measure_issues.measure_id AND x.issue_key = 'tariffs_authority' AND x.support_meaning = 'yea_opposes');
UPDATE vr_measure_provisions SET support_meaning = 'yea_opposes' WHERE issue_key = 'tariffs_authority' AND support_meaning = 'yea_supports' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14227');
UPDATE bill_section_issues SET direction = 'opposes' WHERE issue_key = 'tariffs_authority' AND direction = 'supports' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14227'));

-- Executive Order 14197 on tariffs_authority
UPDATE vr_measure_issues SET support_meaning = 'yea_opposes'
 WHERE issue_key = 'tariffs_authority' AND support_meaning = 'yea_supports'
   AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14197')
   AND NOT EXISTS (SELECT 1 FROM vr_measure_issues x WHERE x.measure_id = vr_measure_issues.measure_id AND x.issue_key = 'tariffs_authority' AND x.support_meaning = 'yea_opposes');
UPDATE vr_measure_provisions SET support_meaning = 'yea_opposes' WHERE issue_key = 'tariffs_authority' AND support_meaning = 'yea_supports' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14197');
UPDATE bill_section_issues SET direction = 'opposes' WHERE issue_key = 'tariffs_authority' AND direction = 'supports' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14197'));

-- Executive Order 14198 on tariffs_authority
UPDATE vr_measure_issues SET support_meaning = 'yea_opposes'
 WHERE issue_key = 'tariffs_authority' AND support_meaning = 'yea_supports'
   AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14198')
   AND NOT EXISTS (SELECT 1 FROM vr_measure_issues x WHERE x.measure_id = vr_measure_issues.measure_id AND x.issue_key = 'tariffs_authority' AND x.support_meaning = 'yea_opposes');
UPDATE vr_measure_provisions SET support_meaning = 'yea_opposes' WHERE issue_key = 'tariffs_authority' AND support_meaning = 'yea_supports' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14198');
UPDATE bill_section_issues SET direction = 'opposes' WHERE issue_key = 'tariffs_authority' AND direction = 'supports' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14198'));

-- Proclamation 11000 on tariffs_prices
UPDATE vr_measure_issues SET support_meaning = 'yea_supports', rationale = 'Delays for an additional year the duty increases that Proclamation 10976 had set for January 1, 2026, holding down the cost of the covered imported products.'
 WHERE issue_key = 'tariffs_prices' AND support_meaning = 'yea_opposes'
   AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Proclamation 11000')
   AND NOT EXISTS (SELECT 1 FROM vr_measure_issues x WHERE x.measure_id = vr_measure_issues.measure_id AND x.issue_key = 'tariffs_prices' AND x.support_meaning = 'yea_supports');
UPDATE vr_measure_provisions SET support_meaning = 'yea_supports' WHERE issue_key = 'tariffs_prices' AND support_meaning = 'yea_opposes' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Proclamation 11000');
UPDATE bill_section_issues SET direction = 'supports' WHERE issue_key = 'tariffs_prices' AND direction = 'opposes' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Proclamation 11000'));

-- Proclamation 11000 on tariffs_growth
UPDATE vr_measure_issues SET support_meaning = 'yea_opposes', rationale = 'Amends Proclamation 10976 to delay for an additional year, from January 1, 2026 to January 1, 2027, the increase in the clause 2 duty to 30 percent and the clause 3 duty to 50 percent.'
 WHERE issue_key = 'tariffs_growth' AND support_meaning = 'yea_supports'
   AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Proclamation 11000')
   AND NOT EXISTS (SELECT 1 FROM vr_measure_issues x WHERE x.measure_id = vr_measure_issues.measure_id AND x.issue_key = 'tariffs_growth' AND x.support_meaning = 'yea_opposes');
UPDATE vr_measure_provisions SET support_meaning = 'yea_opposes' WHERE issue_key = 'tariffs_growth' AND support_meaning = 'yea_supports' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Proclamation 11000');
UPDATE bill_section_issues SET direction = 'opposes' WHERE issue_key = 'tariffs_growth' AND direction = 'supports' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Proclamation 11000'));

-- H.Con.Res. 86 (119) on iran_policy
UPDATE vr_measure_issues SET support_meaning = 'yea_opposes'
 WHERE issue_key = 'iran_policy' AND support_meaning = 'yea_supports'
   AND measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.Con.Res. 86')
   AND NOT EXISTS (SELECT 1 FROM vr_measure_issues x WHERE x.measure_id = vr_measure_issues.measure_id AND x.issue_key = 'iran_policy' AND x.support_meaning = 'yea_opposes');
UPDATE vr_measure_provisions SET support_meaning = 'yea_opposes' WHERE issue_key = 'iran_policy' AND support_meaning = 'yea_supports' AND measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.Con.Res. 86');
UPDATE bill_section_issues SET direction = 'opposes' WHERE issue_key = 'iran_policy' AND direction = 'supports' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.Con.Res. 86'));

-- H.Con.Res. 93 (119) on iran_policy
UPDATE vr_measure_issues SET support_meaning = 'yea_opposes'
 WHERE issue_key = 'iran_policy' AND support_meaning = 'yea_supports'
   AND measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.Con.Res. 93')
   AND NOT EXISTS (SELECT 1 FROM vr_measure_issues x WHERE x.measure_id = vr_measure_issues.measure_id AND x.issue_key = 'iran_policy' AND x.support_meaning = 'yea_opposes');
UPDATE vr_measure_provisions SET support_meaning = 'yea_opposes' WHERE issue_key = 'iran_policy' AND support_meaning = 'yea_supports' AND measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.Con.Res. 93');
UPDATE bill_section_issues SET direction = 'opposes' WHERE issue_key = 'iran_policy' AND direction = 'supports' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.Con.Res. 93'));

-- H.Con.Res. 89 (119) on iran_policy
UPDATE vr_measure_issues SET support_meaning = 'yea_opposes'
 WHERE issue_key = 'iran_policy' AND support_meaning = 'yea_supports'
   AND measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.Con.Res. 89')
   AND NOT EXISTS (SELECT 1 FROM vr_measure_issues x WHERE x.measure_id = vr_measure_issues.measure_id AND x.issue_key = 'iran_policy' AND x.support_meaning = 'yea_opposes');
UPDATE vr_measure_provisions SET support_meaning = 'yea_opposes' WHERE issue_key = 'iran_policy' AND support_meaning = 'yea_supports' AND measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.Con.Res. 89');
UPDATE bill_section_issues SET direction = 'opposes' WHERE issue_key = 'iran_policy' AND direction = 'supports' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.Con.Res. 89'));

-- S.J.Res. 104 (119) on iran_policy
UPDATE vr_measure_issues SET support_meaning = 'yea_opposes'
 WHERE issue_key = 'iran_policy' AND support_meaning = 'yea_supports'
   AND measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S.J.Res. 104')
   AND NOT EXISTS (SELECT 1 FROM vr_measure_issues x WHERE x.measure_id = vr_measure_issues.measure_id AND x.issue_key = 'iran_policy' AND x.support_meaning = 'yea_opposes');
UPDATE vr_measure_provisions SET support_meaning = 'yea_opposes' WHERE issue_key = 'iran_policy' AND support_meaning = 'yea_supports' AND measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S.J.Res. 104');
UPDATE bill_section_issues SET direction = 'opposes' WHERE issue_key = 'iran_policy' AND direction = 'supports' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S.J.Res. 104'));

-- S.J.Res. 118 (119) on iran_policy
UPDATE vr_measure_issues SET support_meaning = 'yea_opposes'
 WHERE issue_key = 'iran_policy' AND support_meaning = 'yea_supports'
   AND measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S.J.Res. 118')
   AND NOT EXISTS (SELECT 1 FROM vr_measure_issues x WHERE x.measure_id = vr_measure_issues.measure_id AND x.issue_key = 'iran_policy' AND x.support_meaning = 'yea_opposes');
UPDATE vr_measure_provisions SET support_meaning = 'yea_opposes' WHERE issue_key = 'iran_policy' AND support_meaning = 'yea_supports' AND measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S.J.Res. 118');
UPDATE bill_section_issues SET direction = 'opposes' WHERE issue_key = 'iran_policy' AND direction = 'supports' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S.J.Res. 118'));

-- S.J.Res. 116 (119) on iran_policy
UPDATE vr_measure_issues SET support_meaning = 'yea_opposes'
 WHERE issue_key = 'iran_policy' AND support_meaning = 'yea_supports'
   AND measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S.J.Res. 116')
   AND NOT EXISTS (SELECT 1 FROM vr_measure_issues x WHERE x.measure_id = vr_measure_issues.measure_id AND x.issue_key = 'iran_policy' AND x.support_meaning = 'yea_opposes');
UPDATE vr_measure_provisions SET support_meaning = 'yea_opposes' WHERE issue_key = 'iran_policy' AND support_meaning = 'yea_supports' AND measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S.J.Res. 116');
UPDATE bill_section_issues SET direction = 'opposes' WHERE issue_key = 'iran_policy' AND direction = 'supports' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S.J.Res. 116'));

-- S.J.Res. 123 (119) on iran_policy
UPDATE vr_measure_issues SET support_meaning = 'yea_opposes'
 WHERE issue_key = 'iran_policy' AND support_meaning = 'yea_supports'
   AND measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S.J.Res. 123')
   AND NOT EXISTS (SELECT 1 FROM vr_measure_issues x WHERE x.measure_id = vr_measure_issues.measure_id AND x.issue_key = 'iran_policy' AND x.support_meaning = 'yea_opposes');
UPDATE vr_measure_provisions SET support_meaning = 'yea_opposes' WHERE issue_key = 'iran_policy' AND support_meaning = 'yea_supports' AND measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S.J.Res. 123');
UPDATE bill_section_issues SET direction = 'opposes' WHERE issue_key = 'iran_policy' AND direction = 'supports' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S.J.Res. 123'));

-- S.J.Res. 114 (119) on iran_policy
UPDATE vr_measure_issues SET support_meaning = 'yea_opposes'
 WHERE issue_key = 'iran_policy' AND support_meaning = 'yea_supports'
   AND measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S.J.Res. 114')
   AND NOT EXISTS (SELECT 1 FROM vr_measure_issues x WHERE x.measure_id = vr_measure_issues.measure_id AND x.issue_key = 'iran_policy' AND x.support_meaning = 'yea_opposes');
UPDATE vr_measure_provisions SET support_meaning = 'yea_opposes' WHERE issue_key = 'iran_policy' AND support_meaning = 'yea_supports' AND measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S.J.Res. 114');
UPDATE bill_section_issues SET direction = 'opposes' WHERE issue_key = 'iran_policy' AND direction = 'supports' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S.J.Res. 114'));

-- S.J.Res. 184 (119) on iran_policy
UPDATE vr_measure_issues SET support_meaning = 'yea_opposes'
 WHERE issue_key = 'iran_policy' AND support_meaning = 'yea_supports'
   AND measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S.J.Res. 184')
   AND NOT EXISTS (SELECT 1 FROM vr_measure_issues x WHERE x.measure_id = vr_measure_issues.measure_id AND x.issue_key = 'iran_policy' AND x.support_meaning = 'yea_opposes');
UPDATE vr_measure_provisions SET support_meaning = 'yea_opposes' WHERE issue_key = 'iran_policy' AND support_meaning = 'yea_supports' AND measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S.J.Res. 184');
UPDATE bill_section_issues SET direction = 'opposes' WHERE issue_key = 'iran_policy' AND direction = 'supports' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S.J.Res. 184'));

-- S.J.Res. 163 (119) on iran_policy
UPDATE vr_measure_issues SET support_meaning = 'yea_opposes'
 WHERE issue_key = 'iran_policy' AND support_meaning = 'yea_supports'
   AND measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S.J.Res. 163')
   AND NOT EXISTS (SELECT 1 FROM vr_measure_issues x WHERE x.measure_id = vr_measure_issues.measure_id AND x.issue_key = 'iran_policy' AND x.support_meaning = 'yea_opposes');
UPDATE vr_measure_provisions SET support_meaning = 'yea_opposes' WHERE issue_key = 'iran_policy' AND support_meaning = 'yea_supports' AND measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S.J.Res. 163');
UPDATE bill_section_issues SET direction = 'opposes' WHERE issue_key = 'iran_policy' AND direction = 'supports' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S.J.Res. 163'));

-- S.J.Res. 185 (119) on iran_policy
UPDATE vr_measure_issues SET support_meaning = 'yea_opposes'
 WHERE issue_key = 'iran_policy' AND support_meaning = 'yea_supports'
   AND measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S.J.Res. 185')
   AND NOT EXISTS (SELECT 1 FROM vr_measure_issues x WHERE x.measure_id = vr_measure_issues.measure_id AND x.issue_key = 'iran_policy' AND x.support_meaning = 'yea_opposes');
UPDATE vr_measure_provisions SET support_meaning = 'yea_opposes' WHERE issue_key = 'iran_policy' AND support_meaning = 'yea_supports' AND measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S.J.Res. 185');
UPDATE bill_section_issues SET direction = 'opposes' WHERE issue_key = 'iran_policy' AND direction = 'supports' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S.J.Res. 185'));

-- S.J.Res. 172 (119) on iran_policy
UPDATE vr_measure_issues SET support_meaning = 'yea_opposes'
 WHERE issue_key = 'iran_policy' AND support_meaning = 'yea_supports'
   AND measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S.J.Res. 172')
   AND NOT EXISTS (SELECT 1 FROM vr_measure_issues x WHERE x.measure_id = vr_measure_issues.measure_id AND x.issue_key = 'iran_policy' AND x.support_meaning = 'yea_opposes');
UPDATE vr_measure_provisions SET support_meaning = 'yea_opposes' WHERE issue_key = 'iran_policy' AND support_meaning = 'yea_supports' AND measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S.J.Res. 172');
UPDATE bill_section_issues SET direction = 'opposes' WHERE issue_key = 'iran_policy' AND direction = 'supports' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S.J.Res. 172'));

-- S.J.Res. 180 (119) on iran_policy
UPDATE vr_measure_issues SET support_meaning = 'yea_opposes'
 WHERE issue_key = 'iran_policy' AND support_meaning = 'yea_supports'
   AND measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S.J.Res. 180')
   AND NOT EXISTS (SELECT 1 FROM vr_measure_issues x WHERE x.measure_id = vr_measure_issues.measure_id AND x.issue_key = 'iran_policy' AND x.support_meaning = 'yea_opposes');
UPDATE vr_measure_provisions SET support_meaning = 'yea_opposes' WHERE issue_key = 'iran_policy' AND support_meaning = 'yea_supports' AND measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S.J.Res. 180');
UPDATE bill_section_issues SET direction = 'opposes' WHERE issue_key = 'iran_policy' AND direction = 'supports' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S.J.Res. 180'));

-- S.J.Res. 181 (119) on iran_policy
UPDATE vr_measure_issues SET support_meaning = 'yea_opposes'
 WHERE issue_key = 'iran_policy' AND support_meaning = 'yea_supports'
   AND measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S.J.Res. 181')
   AND NOT EXISTS (SELECT 1 FROM vr_measure_issues x WHERE x.measure_id = vr_measure_issues.measure_id AND x.issue_key = 'iran_policy' AND x.support_meaning = 'yea_opposes');
UPDATE vr_measure_provisions SET support_meaning = 'yea_opposes' WHERE issue_key = 'iran_policy' AND support_meaning = 'yea_supports' AND measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S.J.Res. 181');
UPDATE bill_section_issues SET direction = 'opposes' WHERE issue_key = 'iran_policy' AND direction = 'supports' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S.J.Res. 181'));

-- S.J. Res. 68 (116) on iran_policy
UPDATE vr_measure_issues SET support_meaning = 'yea_opposes'
 WHERE issue_key = 'iran_policy' AND support_meaning = 'yea_supports'
   AND measure_id IN (SELECT id FROM vr_measures WHERE congress = 116 AND number = 'S.J. Res. 68')
   AND NOT EXISTS (SELECT 1 FROM vr_measure_issues x WHERE x.measure_id = vr_measure_issues.measure_id AND x.issue_key = 'iran_policy' AND x.support_meaning = 'yea_opposes');
UPDATE vr_measure_provisions SET support_meaning = 'yea_opposes' WHERE issue_key = 'iran_policy' AND support_meaning = 'yea_supports' AND measure_id IN (SELECT id FROM vr_measures WHERE congress = 116 AND number = 'S.J. Res. 68');
UPDATE bill_section_issues SET direction = 'opposes' WHERE issue_key = 'iran_policy' AND direction = 'supports' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 116 AND number = 'S.J. Res. 68'));

-- S.J.Res. 59 (119) on iran_policy
UPDATE vr_measure_issues SET support_meaning = 'yea_opposes'
 WHERE issue_key = 'iran_policy' AND support_meaning = 'yea_supports'
   AND measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S.J.Res. 59')
   AND NOT EXISTS (SELECT 1 FROM vr_measure_issues x WHERE x.measure_id = vr_measure_issues.measure_id AND x.issue_key = 'iran_policy' AND x.support_meaning = 'yea_opposes');
UPDATE vr_measure_provisions SET support_meaning = 'yea_opposes' WHERE issue_key = 'iran_policy' AND support_meaning = 'yea_supports' AND measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S.J.Res. 59');
UPDATE bill_section_issues SET direction = 'opposes' WHERE issue_key = 'iran_policy' AND direction = 'supports' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S.J.Res. 59'));

-- H.Amdt. 252 (119) on ukraine_policy
UPDATE vr_measure_issues SET support_meaning = 'yea_opposes'
 WHERE issue_key = 'ukraine_policy' AND support_meaning = 'yea_supports'
   AND measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.Amdt. 252')
   AND NOT EXISTS (SELECT 1 FROM vr_measure_issues x WHERE x.measure_id = vr_measure_issues.measure_id AND x.issue_key = 'ukraine_policy' AND x.support_meaning = 'yea_opposes');
UPDATE vr_measure_provisions SET support_meaning = 'yea_opposes' WHERE issue_key = 'ukraine_policy' AND support_meaning = 'yea_supports' AND measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.Amdt. 252');
UPDATE bill_section_issues SET direction = 'opposes' WHERE issue_key = 'ukraine_policy' AND direction = 'supports' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'H.Amdt. 252'));

-- Executive Order 14384 on ukraine_policy
UPDATE vr_measure_issues SET support_meaning = 'yea_opposes', rationale = 'Section 2 ends, effective February 7, 2026, the additional duty imposed on articles of India under Executive Order 14329 over Russian oil imports, easing that pressure on Russia.'
 WHERE issue_key = 'ukraine_policy' AND support_meaning = 'yea_supports'
   AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14384')
   AND NOT EXISTS (SELECT 1 FROM vr_measure_issues x WHERE x.measure_id = vr_measure_issues.measure_id AND x.issue_key = 'ukraine_policy' AND x.support_meaning = 'yea_opposes');
UPDATE vr_measure_provisions SET support_meaning = 'yea_opposes' WHERE issue_key = 'ukraine_policy' AND support_meaning = 'yea_supports' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14384');
UPDATE bill_section_issues SET direction = 'opposes' WHERE issue_key = 'ukraine_policy' AND direction = 'supports' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14384'));

-- S.J. Res. 7 (116) on yemen_policy
UPDATE vr_measure_issues SET support_meaning = 'yea_opposes'
 WHERE issue_key = 'yemen_policy' AND support_meaning = 'yea_supports'
   AND measure_id IN (SELECT id FROM vr_measures WHERE congress = 116 AND number = 'S.J. Res. 7')
   AND NOT EXISTS (SELECT 1 FROM vr_measure_issues x WHERE x.measure_id = vr_measure_issues.measure_id AND x.issue_key = 'yemen_policy' AND x.support_meaning = 'yea_opposes');
UPDATE vr_measure_provisions SET support_meaning = 'yea_opposes' WHERE issue_key = 'yemen_policy' AND support_meaning = 'yea_supports' AND measure_id IN (SELECT id FROM vr_measures WHERE congress = 116 AND number = 'S.J. Res. 7');
UPDATE bill_section_issues SET direction = 'opposes' WHERE issue_key = 'yemen_policy' AND direction = 'supports' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 116 AND number = 'S.J. Res. 7'));

-- S.J.Res. 90 (119) on venezuela_policy
UPDATE vr_measure_issues SET support_meaning = 'yea_opposes'
 WHERE issue_key = 'venezuela_policy' AND support_meaning = 'yea_supports'
   AND measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S.J.Res. 90')
   AND NOT EXISTS (SELECT 1 FROM vr_measure_issues x WHERE x.measure_id = vr_measure_issues.measure_id AND x.issue_key = 'venezuela_policy' AND x.support_meaning = 'yea_opposes');
UPDATE vr_measure_provisions SET support_meaning = 'yea_opposes' WHERE issue_key = 'venezuela_policy' AND support_meaning = 'yea_supports' AND measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S.J.Res. 90');
UPDATE bill_section_issues SET direction = 'opposes' WHERE issue_key = 'venezuela_policy' AND direction = 'supports' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S.J.Res. 90'));

-- S.J.Res. 98 (119) on venezuela_policy
UPDATE vr_measure_issues SET support_meaning = 'yea_opposes'
 WHERE issue_key = 'venezuela_policy' AND support_meaning = 'yea_supports'
   AND measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S.J.Res. 98')
   AND NOT EXISTS (SELECT 1 FROM vr_measure_issues x WHERE x.measure_id = vr_measure_issues.measure_id AND x.issue_key = 'venezuela_policy' AND x.support_meaning = 'yea_opposes');
UPDATE vr_measure_provisions SET support_meaning = 'yea_opposes' WHERE issue_key = 'venezuela_policy' AND support_meaning = 'yea_supports' AND measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S.J.Res. 98');
UPDATE bill_section_issues SET direction = 'opposes' WHERE issue_key = 'venezuela_policy' AND direction = 'supports' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE congress = 119 AND number = 'S.J.Res. 98'));

UPDATE vr_measure_issues SET rationale = replace(replace(replace(replace(replace(replace(replace(rationale, '; no side is read on this key.', '.'), '; this key carries no pole, so no side is read on it.', '.'), '; this key names a country and carries no pole, so no side is read on it.', '.'), ' The key names a country, so no side is read on it; the direction field records the resolution, as on the rows above.', ''), ' The key names a country, so no side is read on it; the direction field records the order’s own action.', ''), ' The key names a country, so no side is read on it.', ''), ' No side is read on this key.', '')
 WHERE issue_key IN ('guard_authority', 'states_federal_power', 'tariffs_authority', 'civil_service_control', 'state_standing', 'homeless', 'medical_freedom', 'crypto_cbdc', 'datacenter_water', 'datacenter_power', 'tariffs_prices', 'tariffs_growth', 'iran_policy', 'ukraine_policy', 'yemen_policy', 'venezuela_policy') AND rationale ILIKE '%no side is read%';
