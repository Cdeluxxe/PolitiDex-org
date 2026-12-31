-- Allow promise-ledger leads (PolitiFact and tracker promise research) into the
-- pipeline two admin review queue. Review only: rows land with decision 'review'
-- and are never published from this lane without an admin decision.

ALTER TABLE "pdx_pipeline_two_intake" DROP CONSTRAINT IF EXISTS "pdx_pipeline_two_intake_lane_check";
--> statement-breakpoint
ALTER TABLE "pdx_pipeline_two_intake" ADD CONSTRAINT "pdx_pipeline_two_intake_lane_check" CHECK ("source_lane" in ('govinfo_hearing', 'youtube', 'x', 'speech', 'promise_lead'));
