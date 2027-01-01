-- -----------------------------------------------------------------------------
-- Forward correction: Proclamation 10887 (January 6 pardons) on pardon_power.
-- pardon_power is about limiting the pardon power. Granting sweeping pardons uses
-- that power, so the action works against limiting it. Proclamation 10989 (the
-- 2020-election pardons) is already recorded as opposes; this brings 10887 in line.
-- Wave 31 is applied and frozen, so the correction is a guarded forward UPDATE.
-- -----------------------------------------------------------------------------
UPDATE vr_measure_issues SET support_meaning = 'yea_opposes',
       rationale = 'The proclamation commutes the sentences of named individuals, including Stewart Rhodes, to time served, and grants a full, complete and unconditional pardon to all other individuals convicted of offenses related to events at or near the United States Capitol on January 6, 2021. pardon_power is about limiting the pardon power; granting these sweeping pardons uses that power, so the action works against limiting it and is recorded as opposes (owner decision, December 2026).'
 WHERE issue_key = 'pardon_power' AND support_meaning = 'yea_supports'
   AND measure_id IN (SELECT id FROM vr_measures WHERE chamber = 'executive' AND number = 'Proclamation 10887');
