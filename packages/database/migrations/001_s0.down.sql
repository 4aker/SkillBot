-- Destructive to S0 data: disposable test databases only. Never CASCADE.
DROP TABLE skillbot_s0.evidence_records;
DROP TABLE skillbot_s0.outbox_events;
DROP TABLE skillbot_s0.attempts;
DROP TABLE skillbot_s0.consent_receipts;
DROP TABLE skillbot_s0.journeys;
DROP TABLE skillbot_s0.target_selections;
DROP TABLE skillbot_s0.selected_skill_refs;
DROP TABLE skillbot_s0.guest_sessions;
DROP FUNCTION skillbot_s0.guard_columns();
DROP FUNCTION skillbot_s0.reject_mutation();
