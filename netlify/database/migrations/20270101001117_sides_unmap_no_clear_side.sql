-- 20270101001117_sides_unmap_no_clear_side.sql
-- Owner decision, Dec 29, 2026. These 25 mappings take no clear side under the
-- new topic definitions, so they are removed. A mapping either has a direction
-- or is left out. The measures keep their other topics; where the removed
-- mapping was primary, the next remaining one becomes primary.

DELETE FROM vr_measure_issues WHERE issue_key = 'guard_authority' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14339');
DELETE FROM bill_section_issues WHERE issue_key = 'guard_authority' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14339'));
UPDATE vr_measure_provisions SET issue_key = NULL WHERE issue_key = 'guard_authority' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14339');

DELETE FROM vr_measure_issues WHERE issue_key = 'guard_authority' AND measure_id IN (SELECT id FROM vr_measures WHERE number = 'D.C. Guard deployment (2025)' AND congress IS NULL);
DELETE FROM bill_section_issues WHERE issue_key = 'guard_authority' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE number = 'D.C. Guard deployment (2025)' AND congress IS NULL));
UPDATE vr_measure_provisions SET issue_key = NULL WHERE issue_key = 'guard_authority' AND measure_id IN (SELECT id FROM vr_measures WHERE number = 'D.C. Guard deployment (2025)' AND congress IS NULL);

DELETE FROM vr_measure_issues WHERE issue_key = 'states_federal_power' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14308');
DELETE FROM bill_section_issues WHERE issue_key = 'states_federal_power' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14308'));
UPDATE vr_measure_provisions SET issue_key = NULL WHERE issue_key = 'states_federal_power' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14308');

DELETE FROM vr_measure_issues WHERE issue_key = 'states_federal_power' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14180');
DELETE FROM bill_section_issues WHERE issue_key = 'states_federal_power' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14180'));
UPDATE vr_measure_provisions SET issue_key = NULL WHERE issue_key = 'states_federal_power' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14180');

DELETE FROM vr_measure_issues WHERE issue_key = 'tariffs_authority' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14272');
DELETE FROM bill_section_issues WHERE issue_key = 'tariffs_authority' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14272'));
UPDATE vr_measure_provisions SET issue_key = NULL WHERE issue_key = 'tariffs_authority' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14272');

DELETE FROM vr_measure_issues WHERE issue_key = 'tariffs_authority' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14223');
DELETE FROM bill_section_issues WHERE issue_key = 'tariffs_authority' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14223'));
UPDATE vr_measure_provisions SET issue_key = NULL WHERE issue_key = 'tariffs_authority' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14223');
UPDATE vr_measure_issues SET is_primary = true WHERE issue_key = 'strong_defense' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14223') AND NOT EXISTS (SELECT 1 FROM vr_measure_issues x WHERE x.measure_id = vr_measure_issues.measure_id AND x.is_primary);

DELETE FROM vr_measure_issues WHERE issue_key = 'tariffs_authority' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14220');
DELETE FROM bill_section_issues WHERE issue_key = 'tariffs_authority' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14220'));
UPDATE vr_measure_provisions SET issue_key = NULL WHERE issue_key = 'tariffs_authority' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14220');
UPDATE vr_measure_issues SET is_primary = true WHERE issue_key = 'strong_defense' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14220') AND NOT EXISTS (SELECT 1 FROM vr_measure_issues x WHERE x.measure_id = vr_measure_issues.measure_id AND x.is_primary);

DELETE FROM vr_measure_issues WHERE issue_key = 'civil_service_control' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 90 FR 9581');
DELETE FROM bill_section_issues WHERE issue_key = 'civil_service_control' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 90 FR 9581'));
UPDATE vr_measure_provisions SET issue_key = NULL WHERE issue_key = 'civil_service_control' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 90 FR 9581');
UPDATE vr_measure_issues SET is_primary = true WHERE issue_key = 'union_rights' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 90 FR 9581') AND NOT EXISTS (SELECT 1 FROM vr_measure_issues x WHERE x.measure_id = vr_measure_issues.measure_id AND x.is_primary);

DELETE FROM vr_measure_issues WHERE issue_key = 'civil_service_control' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14356');
DELETE FROM bill_section_issues WHERE issue_key = 'civil_service_control' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14356'));
UPDATE vr_measure_provisions SET issue_key = NULL WHERE issue_key = 'civil_service_control' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14356');

DELETE FROM vr_measure_issues WHERE issue_key = 'civil_service_control' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14343');
DELETE FROM bill_section_issues WHERE issue_key = 'civil_service_control' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14343'));
UPDATE vr_measure_provisions SET issue_key = NULL WHERE issue_key = 'civil_service_control' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14343');

DELETE FROM vr_measure_issues WHERE issue_key = 'civil_service_control' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14251');
DELETE FROM bill_section_issues WHERE issue_key = 'civil_service_control' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14251'));
UPDATE vr_measure_provisions SET issue_key = NULL WHERE issue_key = 'civil_service_control' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14251');

DELETE FROM vr_measure_issues WHERE issue_key = 'civil_service_control' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14170');
DELETE FROM bill_section_issues WHERE issue_key = 'civil_service_control' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14170'));
UPDATE vr_measure_provisions SET issue_key = NULL WHERE issue_key = 'civil_service_control' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14170');
UPDATE vr_measure_issues SET is_primary = true WHERE issue_key = 'end_dei' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14170') AND NOT EXISTS (SELECT 1 FROM vr_measure_issues x WHERE x.measure_id = vr_measure_issues.measure_id AND x.is_primary);

DELETE FROM vr_measure_issues WHERE issue_key = 'homeless' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14252');
DELETE FROM bill_section_issues WHERE issue_key = 'homeless' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14252'));
UPDATE vr_measure_provisions SET issue_key = NULL WHERE issue_key = 'homeless' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14252');

DELETE FROM vr_measure_issues WHERE issue_key = 'homeless' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14321');
DELETE FROM bill_section_issues WHERE issue_key = 'homeless' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14321'));
UPDATE vr_measure_provisions SET issue_key = NULL WHERE issue_key = 'homeless' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14321');
UPDATE vr_measure_issues SET is_primary = true WHERE issue_key = 'tough_on_crime' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14321') AND NOT EXISTS (SELECT 1 FROM vr_measure_issues x WHERE x.measure_id = vr_measure_issues.measure_id AND x.is_primary);

DELETE FROM vr_measure_issues WHERE issue_key = 'medical_freedom' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14174');
DELETE FROM bill_section_issues WHERE issue_key = 'medical_freedom' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14174'));
UPDATE vr_measure_provisions SET issue_key = NULL WHERE issue_key = 'medical_freedom' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14174');

DELETE FROM vr_measure_issues WHERE issue_key = 'medical_freedom' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14148');
DELETE FROM bill_section_issues WHERE issue_key = 'medical_freedom' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14148'));
UPDATE vr_measure_provisions SET issue_key = NULL WHERE issue_key = 'medical_freedom' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14148');

DELETE FROM vr_measure_issues WHERE issue_key = 'datacenter_power' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14318');
DELETE FROM bill_section_issues WHERE issue_key = 'datacenter_power' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14318'));
UPDATE vr_measure_provisions SET issue_key = NULL WHERE issue_key = 'datacenter_power' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14318');

DELETE FROM vr_measure_issues WHERE issue_key = 'datacenter_power' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14299');
DELETE FROM bill_section_issues WHERE issue_key = 'datacenter_power' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14299'));
UPDATE vr_measure_provisions SET issue_key = NULL WHERE issue_key = 'datacenter_power' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14299');

DELETE FROM vr_measure_issues WHERE issue_key = 'datacenter_power' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14301');
DELETE FROM bill_section_issues WHERE issue_key = 'datacenter_power' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14301'));
UPDATE vr_measure_provisions SET issue_key = NULL WHERE issue_key = 'datacenter_power' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14301');

DELETE FROM vr_measure_issues WHERE issue_key = 'datacenter_power' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14262');
DELETE FROM bill_section_issues WHERE issue_key = 'datacenter_power' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14262'));
UPDATE vr_measure_provisions SET issue_key = NULL WHERE issue_key = 'datacenter_power' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14262');

DELETE FROM vr_measure_issues WHERE issue_key = 'tariffs_growth' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Proclamation 11032');
DELETE FROM bill_section_issues WHERE issue_key = 'tariffs_growth' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Proclamation 11032'));
UPDATE vr_measure_provisions SET issue_key = NULL WHERE issue_key = 'tariffs_growth' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Proclamation 11032');
UPDATE vr_measure_issues SET is_primary = true WHERE issue_key = 'econ_trade' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Proclamation 11032') AND NOT EXISTS (SELECT 1 FROM vr_measure_issues x WHERE x.measure_id = vr_measure_issues.measure_id AND x.is_primary);

DELETE FROM vr_measure_issues WHERE issue_key = 'iran_policy' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14204');
DELETE FROM bill_section_issues WHERE issue_key = 'iran_policy' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14204'));
UPDATE vr_measure_provisions SET issue_key = NULL WHERE issue_key = 'iran_policy' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14204');

DELETE FROM vr_measure_issues WHERE issue_key = 'venezuela_policy' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 86 FR 6845');
DELETE FROM bill_section_issues WHERE issue_key = 'venezuela_policy' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 86 FR 6845'));
UPDATE vr_measure_provisions SET issue_key = NULL WHERE issue_key = 'venezuela_policy' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 86 FR 6845');
UPDATE vr_measure_issues SET is_primary = true WHERE issue_key = 'immig_legal' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Presidential Memorandum, 86 FR 6845') AND NOT EXISTS (SELECT 1 FROM vr_measure_issues x WHERE x.measure_id = vr_measure_issues.measure_id AND x.is_primary);

DELETE FROM vr_measure_issues WHERE issue_key = 'venezuela_policy' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Proclamation 10903');
DELETE FROM bill_section_issues WHERE issue_key = 'venezuela_policy' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Proclamation 10903'));
UPDATE vr_measure_provisions SET issue_key = NULL WHERE issue_key = 'venezuela_policy' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Proclamation 10903');

DELETE FROM vr_measure_issues WHERE issue_key = 'venezuela_policy' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14373');
DELETE FROM bill_section_issues WHERE issue_key = 'venezuela_policy' AND bill_section_id IN (SELECT id FROM bill_sections WHERE measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14373'));
UPDATE vr_measure_provisions SET issue_key = NULL WHERE issue_key = 'venezuela_policy' AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Executive Order 14373');
