/* ═══════════════════════════════════════════════════════════════════════════
   mandate-items.js — the People's Mandate reforms, by the topics they touch
   ───────────────────────────────────────────────────────────────────────────
   window.PDX_MANDATE_ITEMS: the same list index.html, align.html and
   tracker.html carry inline (var MANDATE_ITEMS). Those three keep their own
   copy for now, because their Mandate blocks build lookups off it at parse
   time; this file is the copy the topic, bill and profile pages read for the
   "What's next" strip (pdx-loop.js). scripts/test-loop-strip.mjs fails if this
   list and the inline one drift apart.

   Each reform: agendaId (its card on /mandate; the card's anchor is
   #reform-<agendaId without "agenda-">), the primary topic key, and any other
   topic keys it touches. A link, not a rating: no counts and no scores here.
   ═══════════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';
  if (window.PDX_MANDATE_ITEMS) return;
    var MANDATE_ITEMS = [
      { agendaId: 'agenda-termlimits',   title: 'term limits for congress',                                              issueKey: 'term_limits',       icon: '⏳', name: 'Term Limits for Congress' },
      { agendaId: 'agenda-stocks',       title: 'ban congressional stock trading',                                       issueKey: 'stock_trading_ban', issueKeys: ['stock_trading_ban', 'gov_transparency'], icon: '📈', name: 'Ban Congressional Stock Trading' },
      { agendaId: 'agenda-campaign',     title: 'campaign finance reform',                                               issueKey: 'campaign_finance',  issueKeys: ['campaign_finance', 'gov_transparency'], icon: '💸', name: 'Campaign Finance Reform' },
      { agendaId: 'agenda-budget',       title: 'balanced budget amendment',                                             issueKey: 'gov_balance',       issueKeys: ['gov_balance', 'national_debt'], icon: '⚖️', name: 'Balanced Budget Amendment' },
      { agendaId: 'agenda-fed',          title: 'full audit of the federal reserve',                                     issueKey: 'audit_spending',    icon: '🏦', name: 'Audit the Federal Reserve' },
      { agendaId: 'agenda-readbills',    title: 'post bills 72 hrs before any vote',                                     issueKey: 'gov_transparency',  icon: '📜', name: 'Post Bills 72 Hours Before a Vote' },
      { agendaId: 'agenda-omnibus',      title: 'ban omnibus spending bills',                                            issueKey: 'gov_transparency',  issueKeys: ['gov_transparency', 'audit_spending'], icon: '📑', name: 'Ban Omnibus Spending Bills' },
      { agendaId: 'agenda-vets',         title: 'mandatory funding floor for va healthcare',                             issueKey: 'veterans',          issueKeys: ['veterans', 'healthcare'], icon: '🎖', name: 'VA Healthcare Funding Floor' },
      { agendaId: 'agenda-broadband',    title: 'universal rural broadband access by 2027',                              issueKey: 'broadband',         issueKeys: ['broadband', 'infrastructure'], icon: '📶', name: 'Universal Rural Broadband' },
      { agendaId: 'agenda-schoolchoice', title: 'federal education savings accounts',                                    issueKey: 'school_choice',     issueKeys: ['school_choice', 'edu_parental'], icon: '🎓', name: 'Education Savings Accounts' },
      { agendaId: 'agenda-sunset',       title: 'automatic sunset on all new regulations',                               issueKey: 'gov_regulation',    icon: '✂️', name: 'Sunset New Regulations' },
      { agendaId: 'agenda-water',        title: 'protect western water compact rights',                                  issueKey: 'water',             issueKeys: ['water', 'water_storage'], icon: '💧', name: 'Protect Western Water Rights' },
      { agendaId: 'agenda-contracts',    title: 'end no-bid federal contracts over $1m',                                 issueKey: 'gov_transparency',  issueKeys: ['gov_transparency', 'audit_spending'], icon: '📋', name: 'End No-Bid Federal Contracts' },
      { agendaId: 'agenda-healthcare',   title: 'enforce hospital price transparency',                                   issueKey: 'healthcare_market', issueKeys: ['healthcare_market', 'health_drug_prices'], icon: '💊', name: 'Hospital Price Transparency' },
      { agendaId: 'agenda-parents',      title: 'federal parental rights in education act',                              issueKey: 'edu_parental',      issueKeys: ['edu_parental', 'school_choice'], icon: '👪', name: 'Parental Rights in Education' },
      { agendaId: 'agenda-lineitem',     title: 'line-item veto for the president',                                      issueKey: 'gov_waste',         issueKeys: ['gov_waste', 'gov_balance'], icon: '✂️', name: 'Line-Item Veto' },
      { agendaId: 'agenda-foreignaid',   title: 'full audit of all u.s. foreign aid',                                    issueKey: 'audit_spending',    issueKeys: ['audit_spending', 'gov_transparency'], icon: '🧾', name: 'Audit All Foreign Aid' },
      { agendaId: 'agenda-civics',       title: 'mandatory civics & constitution test for high school graduation',      issueKey: 'edu_balance',       icon: '📚', name: 'Civics & Constitution Test' },
      { agendaId: 'agenda-superpac',     title: 'abolish super pacs completely',                                         issueKey: 'campaign_finance',  issueKeys: ['campaign_finance', 'gov_transparency'], icon: '🚫', name: 'Abolish Super PACs' },
      { agendaId: 'agenda-prisondrug',   title: 'decriminalize personal drug possession nationwide',                     issueKey: 'justice_reform',    issueKeys: ['justice_reform', 'cannabis_reform'], icon: '🌿', name: 'Decriminalize Personal Drug Possession' },
      { agendaId: 'agenda-lobbyban',     title: '5-year cooling-off period for former elected officials',                issueKey: 'gov_transparency',  issueKeys: ['gov_transparency', 'campaign_finance'], icon: '🔄', name: '5-Year Lobbying Cooling-Off' },
      { agendaId: 'agenda-militaryaudit',title: 'full department of defense financial audit',                            issueKey: 'audit_spending',    issueKeys: ['audit_spending', 'strong_defense'], icon: '🎖', name: 'Audit the Department of Defense' }
    ];
  window.PDX_MANDATE_ITEMS = MANDATE_ITEMS;
})();
