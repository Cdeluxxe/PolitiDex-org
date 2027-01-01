-- pack-generation: derived
-- -----------------------------------------------------------------------------
-- Cox GOEO 2021 incentives: minority-board correction
-- -----------------------------------------------------------------------------
-- 1156 stored the four 2021 GOEO incentives as 9-of-9 majority approvals 
-- September 1 date. Official GOED / Go Utah board minutes show otherwise.
--
-- March 17, 2021 GOED announcement: the board had 15 members, and Gov. Cox
-- nominated Tanner Ainge, Kira Slawson and Geri Gamber. June 10, 2021 minutes:
-- those three took the oath of office.
--
-- Armscor Precision International was approved May 13, 2021
-- (https://www.utah.gov/pmn/files/728751.pdf), before those three were sworn in,
-- and they are listed as visitors. No Cox appointee voted, so Armscor is removed.
--
-- TaxBit, Inc. and Barnes Bullets were approved July 8, 2021
-- (https://www.utah.gov/pmn/files/748735.pdf). Lumio Inc. was approved
-- September 9, 2021 (https://www.utah.gov/pmn/files/767565.pdf).
-- Both meetings list Ainge, Slawson and Gamber as present, and each motion
-- "carried unanimously", so each of the three Cox appointees voted yes.
-- Cox had appointed 3 of 15 sitting members, a minority, so only those three
-- appointees' yes votes count.
-- Idempotent.
-- -----------------------------------------------------------------------------

DELETE FROM vr_measures
 WHERE chamber = 'executive' AND number = 'GOEO-2021-ARMSCOR';

UPDATE vr_measures
   SET source_url = 'https://www.utah.gov/pmn/files/748735.pdf',
       source_label = 'Utah Public Notice Website · Go Utah Board minutes, July 8, 2021',
       external_ids = COALESCE(external_ids, '{}'::jsonb) || jsonb_build_object(
         'governorAppointedMajority', '3 of 15 voting members',
         'boardRule', jsonb_build_object(
           'governor', 'Gov. Cox',
           'boardName', 'GOEO Economic Opportunity Board',
           'sittingVoting', 15,
           'governorAppointed', 3,
           'vote', 'carried unanimously',
           'boardApproved', true,
           'appointeeVotes', jsonb_build_array(
             jsonb_build_object('name', 'Tanner Ainge', 'vote', 'yes'),
             jsonb_build_object('name', 'Kira Slawson', 'vote', 'yes'),
             jsonb_build_object('name', 'Geri Gamber', 'vote', 'yes')
           ),
           'note', 'July 8, 2021 minutes: motion carried unanimously, and Tanner Ainge, Kira Slawson and Geri Gamber were present. Cox had appointed 3 of 15, a minority, so only those three yes votes count.'
         )
       )
 WHERE chamber = 'executive' AND number IN ('GOEO-2021-TAXBIT', 'GOEO-2021-BARNES-BULLETS');

UPDATE vr_measures
   SET source_url = 'https://www.utah.gov/pmn/files/767565.pdf',
       source_label = 'Utah Public Notice Website · Go Utah Board minutes, September 9, 2021',
       external_ids = COALESCE(external_ids, '{}'::jsonb) || jsonb_build_object(
         'governorAppointedMajority', '3 of 15 voting members',
         'boardRule', jsonb_build_object(
           'governor', 'Gov. Cox',
           'boardName', 'GOEO Economic Opportunity Board',
           'sittingVoting', 15,
           'governorAppointed', 3,
           'vote', 'carried unanimously',
           'boardApproved', true,
           'appointeeVotes', jsonb_build_array(
             jsonb_build_object('name', 'Tanner Ainge', 'vote', 'yes'),
             jsonb_build_object('name', 'Kira Slawson', 'vote', 'yes'),
             jsonb_build_object('name', 'Geri Gamber', 'vote', 'yes')
           ),
           'note', 'September 9, 2021 minutes: motion carried unanimously, and Tanner Ainge, Kira Slawson and Geri Gamber were present. Cox had appointed 3 of 15, a minority, so only those three yes votes count.'
         )
       )
 WHERE chamber = 'executive' AND number = 'GOEO-2021-LUMIO';

UPDATE vr_positions p
   SET acted_at = TIMESTAMPTZ '2021-07-08T00:00:00Z',
       source_url = 'https://www.utah.gov/pmn/files/748735.pdf',
       note = 'Go Utah Board approved this incentive on July 8, 2021, and the motion carried unanimously. Gov. Cox had appointed 3 of 15 sitting members (Tanner Ainge, Kira Slawson and Geri Gamber), a minority, and all three were present and voted yes, so only those appointees'' votes count.'
  FROM vr_measures m
 WHERE p.measure_id = m.id
   AND p.politician_id = 'cox'
   AND p.action_type = 'board_approved'
   AND m.chamber = 'executive'
   AND m.number IN ('GOEO-2021-TAXBIT', 'GOEO-2021-BARNES-BULLETS');

UPDATE vr_positions p
   SET acted_at = TIMESTAMPTZ '2021-09-09T00:00:00Z',
       source_url = 'https://www.utah.gov/pmn/files/767565.pdf',
       note = 'Go Utah Board approved this incentive on September 9, 2021, and the motion carried unanimously. Gov. Cox had appointed 3 of 15 sitting members (Tanner Ainge, Kira Slawson and Geri Gamber), a minority, and all three were present and voted yes, so only those appointees'' votes count.'
  FROM vr_measures m
 WHERE p.measure_id = m.id
   AND p.politician_id = 'cox'
   AND p.action_type = 'board_approved'
   AND m.chamber = 'executive'
   AND m.number = 'GOEO-2021-LUMIO';

UPDATE vr_measure_issues i
   SET source_url = 'https://www.utah.gov/pmn/files/748735.pdf'
  FROM vr_measures m
 WHERE i.measure_id = m.id
   AND m.chamber = 'executive'
   AND m.number IN ('GOEO-2021-TAXBIT', 'GOEO-2021-BARNES-BULLETS');

UPDATE vr_measure_issues i
   SET source_url = 'https://www.utah.gov/pmn/files/767565.pdf'
  FROM vr_measures m
 WHERE i.measure_id = m.id
   AND m.chamber = 'executive'
   AND m.number = 'GOEO-2021-LUMIO';
