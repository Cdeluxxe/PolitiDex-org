-- 20270101001115_issue_nodes_sides_names_and_country_children.sql
-- Owner decision, Dec 29, 2026: the 16 topics that had no published side now
-- carry a name that states the policy they cover, and short_label states the
-- Supports side. iran_hostilities, ukraine_aid and russia_sanctions move under
-- their country topics in the browse tree only (issue_nodes.parent_key, depth 2).
-- ISSUE_MAP.parent is deliberately unchanged: iran_hostilities runs opposite to
-- its parent, so no direction may be inherited through it.

UPDATE "issue_nodes" SET "label" = '🪖 Keep the National Guard Under the Governor', "short_label" = 'Governors keep command of their National Guard unless the state consents to federal control', "updated_at" = now()
WHERE "key" = 'guard_authority';
--> statement-breakpoint

UPDATE "issue_nodes" SET "label" = '🗺 Let the State’s Rule Stand', "short_label" = 'When federal and state rules cover the same subject, the state’s rule stands', "updated_at" = now()
WHERE "key" = 'states_federal_power';
--> statement-breakpoint

UPDATE "issue_nodes" SET "label" = '⚖️ Congress Controls Tariffs', "short_label" = 'Congress must approve or keep control over tariffs', "updated_at" = now()
WHERE "key" = 'tariffs_authority';
--> statement-breakpoint

UPDATE "issue_nodes" SET "label" = '🗂 Presidential Control of the Civil Service', "short_label" = 'The President and executive leaders get more power to hire, reassign and remove career government employees', "updated_at" = now()
WHERE "key" = 'civil_service_control';
--> statement-breakpoint

UPDATE "issue_nodes" SET "label" = '🗽 States Suing Washington', "short_label" = 'States may sue the federal government over federal enforcement choices that affect them', "updated_at" = now()
WHERE "key" = 'state_standing';
--> statement-breakpoint

UPDATE "issue_nodes" SET "label" = '🏕 Fund Homeless Housing and Services', "short_label" = 'Fund housing, shelter and treatment services for people experiencing homelessness', "updated_at" = now()
WHERE "key" = 'homeless';
--> statement-breakpoint

UPDATE "issue_nodes" SET "label" = '🩺 Medical Freedom', "short_label" = 'Protect personal choice over vaccines and limit government medical mandates', "updated_at" = now()
WHERE "key" = 'medical_freedom';
--> statement-breakpoint

UPDATE "issue_nodes" SET "label" = '🪙 Back Private Crypto and Block a Digital Dollar', "short_label" = 'Back private cryptocurrency with clear federal rules and block a government digital dollar', "updated_at" = now()
WHERE "key" = 'crypto_cbdc';
--> statement-breakpoint

UPDATE "issue_nodes" SET "label" = '💧 Limit Data Center Water Use', "short_label" = 'Require data centers to disclose and limit their water use so local supplies are protected', "updated_at" = now()
WHERE "key" = 'datacenter_water';
--> statement-breakpoint

UPDATE "issue_nodes" SET "label" = '⚡ Make Data Centers Pay for Their Power', "short_label" = 'Make data centers pay for the power and grid upgrades they need so other customers’ bills don’t rise', "updated_at" = now()
WHERE "key" = 'datacenter_power';
--> statement-breakpoint

UPDATE "issue_nodes" SET "label" = '💵 Shield Households From Tariff Price Increases', "short_label" = 'Cut, exempt or offset tariffs to hold down prices for households and businesses', "updated_at" = now()
WHERE "key" = 'tariffs_prices';
--> statement-breakpoint

UPDATE "issue_nodes" SET "label" = '🏭 Use Tariffs to Protect American Industry', "short_label" = 'Use tariffs to protect American industry and jobs and gain leverage in trade', "updated_at" = now()
WHERE "key" = 'tariffs_growth';
--> statement-breakpoint

UPDATE "issue_nodes" SET "label" = '🇮🇷 Pressure on Iran’s Government', "short_label" = 'Sanctions, pressure or military action against Iran’s government', "updated_at" = now()
WHERE "key" = 'iran_policy';
--> statement-breakpoint

UPDATE "issue_nodes" SET "label" = '🇺🇦 Aid to Ukraine and Sanctions on Russia', "short_label" = 'Aid to Ukraine and sanctions on Russia', "updated_at" = now()
WHERE "key" = 'ukraine_policy';
--> statement-breakpoint

UPDATE "issue_nodes" SET "label" = '🇾🇪 Military Action and Pressure Against the Houthis', "short_label" = 'U.S. military action and pressure against the Houthis', "updated_at" = now()
WHERE "key" = 'yemen_policy';
--> statement-breakpoint

UPDATE "issue_nodes" SET "label" = '🇻🇪 Pressure on Venezuela’s Government', "short_label" = 'Sanctions, pressure or military action against Venezuela’s government and its institutions, including the state oil company PDVSA, the central bank, the military and state officials, not only Maduro personally', "updated_at" = now()
WHERE "key" = 'venezuela_policy';
--> statement-breakpoint

UPDATE "issue_nodes" SET "parent_key" = 'iran_policy', "depth" = 2, "updated_at" = now()
WHERE "key" = 'iran_hostilities';
--> statement-breakpoint

UPDATE "issue_nodes" SET "parent_key" = 'ukraine_policy', "depth" = 2, "updated_at" = now()
WHERE "key" = 'ukraine_aid';
--> statement-breakpoint

UPDATE "issue_nodes" SET "parent_key" = 'ukraine_policy', "depth" = 2, "updated_at" = now()
WHERE "key" = 'russia_sanctions';
