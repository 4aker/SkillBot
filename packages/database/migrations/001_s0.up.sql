CREATE TABLE skillbot_s0.guest_sessions (
  id uuid PRIMARY KEY,
  token_digest bytea NOT NULL UNIQUE CHECK (octet_length(token_digest) = 32),
  created_at timestamptz NOT NULL CHECK (isfinite(created_at)),
  updated_at timestamptz NOT NULL CHECK (isfinite(updated_at) AND updated_at >= created_at),
  expires_at timestamptz NOT NULL CHECK (isfinite(expires_at) AND expires_at > created_at),
  revoked_at timestamptz CHECK (isfinite(revoked_at) AND revoked_at >= created_at)
);
CREATE TABLE skillbot_s0.selected_skill_refs (
  id text COLLATE "C" NOT NULL CHECK (char_length(id) BETWEEN 9 AND 128 AND id LIKE 'fixture:%' AND btrim(id) <> ''),
  revision text COLLATE "C" NOT NULL CHECK (char_length(revision) BETWEEN 1 AND 128 AND btrim(revision) <> ''),
  fixture boolean NOT NULL CHECK (fixture IS TRUE),
  origin text NOT NULL CHECK (origin = 'SYNTHETIC_FIXTURE'),
  created_at timestamptz NOT NULL CHECK (isfinite(created_at)),
  PRIMARY KEY (id, revision)
);
CREATE TABLE skillbot_s0.target_selections (
  id uuid PRIMARY KEY,
  fixture boolean NOT NULL CHECK (fixture IS TRUE),
  product text NOT NULL CHECK (product = 'S0_MOCK'),
  surface text NOT NULL CHECK (surface = 'TEST_SURFACE'),
  method text NOT NULL CHECK (method = 'MOCK'),
  created_at timestamptz NOT NULL CHECK (isfinite(created_at)),
  UNIQUE (product, surface, method)
);
CREATE TABLE skillbot_s0.journeys (
  id uuid PRIMARY KEY,
  owner_session_id uuid NOT NULL REFERENCES skillbot_s0.guest_sessions(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  entry_path text NOT NULL,
  input_kind text NOT NULL,
  input_text text NOT NULL CHECK (char_length(input_text) BETWEEN 1 AND 2000 AND btrim(input_text) <> ''),
  selected_skill_id text COLLATE "C",
  selected_skill_revision text COLLATE "C",
  target_selection_id uuid REFERENCES skillbot_s0.target_selections(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  created_at timestamptz NOT NULL CHECK (isfinite(created_at)),
  updated_at timestamptz NOT NULL CHECK (isfinite(updated_at) AND updated_at >= created_at),
  UNIQUE (id, owner_session_id),
  CHECK ((entry_path = 'A' AND input_kind = 'INTENT') OR (entry_path = 'B' AND input_kind IN ('KNOWN_IDENTITY', 'KNOWN_URL'))),
  FOREIGN KEY (selected_skill_id, selected_skill_revision) REFERENCES skillbot_s0.selected_skill_refs(id, revision) MATCH FULL ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE INDEX journeys_owner_restore ON skillbot_s0.journeys(owner_session_id, updated_at, id);
CREATE TABLE skillbot_s0.consent_receipts (
  id uuid PRIMARY KEY,
  journey_id uuid NOT NULL,
  owner_session_id uuid NOT NULL,
  selected_skill_id text COLLATE "C" NOT NULL,
  selected_skill_revision text COLLATE "C" NOT NULL,
  target_selection_id uuid NOT NULL REFERENCES skillbot_s0.target_selections(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  actor text NOT NULL CHECK (actor = 'MOCK'),
  action text NOT NULL CHECK (action = 'MOCK_CONNECT'),
  policy_version text NOT NULL CHECK (char_length(policy_version) BETWEEN 1 AND 128 AND btrim(policy_version) <> ''),
  granted_at timestamptz NOT NULL CHECK (isfinite(granted_at)),
  expires_at timestamptz NOT NULL CHECK (isfinite(expires_at) AND expires_at > granted_at),
  UNIQUE (id, journey_id, owner_session_id, action),
  FOREIGN KEY (journey_id, owner_session_id) REFERENCES skillbot_s0.journeys(id, owner_session_id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  FOREIGN KEY (selected_skill_id, selected_skill_revision) REFERENCES skillbot_s0.selected_skill_refs(id, revision) ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE INDEX consent_journey ON skillbot_s0.consent_receipts(journey_id, owner_session_id);
CREATE TABLE skillbot_s0.attempts (
  id uuid PRIMARY KEY,
  journey_id uuid NOT NULL,
  owner_session_id uuid NOT NULL,
  consent_receipt_id uuid NOT NULL,
  action text NOT NULL CHECK (action = 'MOCK_CONNECT'),
  idempotency_key text COLLATE "C" NOT NULL CHECK (char_length(idempotency_key) BETWEEN 1 AND 128 AND idempotency_key !~ '[^A-Za-z0-9_-]'),
  request_fingerprint bytea NOT NULL CHECK (octet_length(request_fingerprint) = 32),
  operation_state text NOT NULL CHECK (operation_state IN ('QUEUED', 'RUNNING', 'USER_ACTION_PENDING', 'FINISHED', 'FAILED', 'OUTCOME_UNKNOWN')),
  created_at timestamptz NOT NULL CHECK (isfinite(created_at)),
  updated_at timestamptz NOT NULL CHECK (isfinite(updated_at) AND updated_at >= created_at),
  mock_effect_recorded_at timestamptz CHECK (isfinite(mock_effect_recorded_at) AND mock_effect_recorded_at >= created_at),
  UNIQUE (owner_session_id, action, idempotency_key),
  FOREIGN KEY (consent_receipt_id, journey_id, owner_session_id, action) REFERENCES skillbot_s0.consent_receipts(id, journey_id, owner_session_id, action) ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE INDEX attempts_journey ON skillbot_s0.attempts(journey_id, owner_session_id, created_at, id);
CREATE TABLE skillbot_s0.outbox_events (
  id uuid PRIMARY KEY,
  attempt_id uuid NOT NULL REFERENCES skillbot_s0.attempts(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  event_type text NOT NULL CHECK (event_type = 'MOCK_ATTEMPT_REQUESTED'),
  delivery_state text NOT NULL CHECK (delivery_state IN ('PENDING', 'LEASED', 'DELIVERED', 'HELD_UNKNOWN', 'FAILED')),
  delivery_count integer NOT NULL CHECK (delivery_count >= 0),
  available_at timestamptz NOT NULL CHECK (isfinite(available_at)),
  lease_token uuid,
  leased_at timestamptz CHECK (isfinite(leased_at)),
  lease_expires_at timestamptz CHECK (isfinite(lease_expires_at)),
  created_at timestamptz NOT NULL CHECK (isfinite(created_at)),
  updated_at timestamptz NOT NULL CHECK (isfinite(updated_at) AND updated_at >= created_at),
  delivered_at timestamptz CHECK (isfinite(delivered_at) AND delivered_at >= created_at),
  UNIQUE (attempt_id, event_type),
  CHECK ((delivery_state = 'LEASED' AND lease_token IS NOT NULL AND leased_at IS NOT NULL AND lease_expires_at IS NOT NULL AND leased_at >= created_at AND lease_expires_at > leased_at)
    OR (delivery_state <> 'LEASED' AND lease_token IS NULL AND leased_at IS NULL AND lease_expires_at IS NULL)),
  CHECK ((delivery_state = 'DELIVERED' AND delivered_at IS NOT NULL) OR (delivery_state <> 'DELIVERED' AND delivered_at IS NULL))
);
CREATE INDEX outbox_pending ON skillbot_s0.outbox_events(available_at, id) WHERE delivery_state = 'PENDING';
CREATE INDEX outbox_leases ON skillbot_s0.outbox_events(lease_expires_at, id) WHERE delivery_state = 'LEASED';
CREATE TABLE skillbot_s0.evidence_records (
  id uuid PRIMARY KEY,
  attempt_id uuid NOT NULL REFERENCES skillbot_s0.attempts(id) ON DELETE RESTRICT ON UPDATE RESTRICT,
  source text NOT NULL CHECK (source = 'MOCK_ADAPTER'),
  claim text NOT NULL CHECK (claim IN ('ATTEMPT_RECORDED', 'MOCK_EFFECT_RECORDED', 'OUTCOME_UNKNOWN')),
  qualification text NOT NULL CHECK (qualification = 'UNVERIFIED'),
  occurred_at timestamptz NOT NULL CHECK (isfinite(occurred_at)),
  recorded_at timestamptz NOT NULL CHECK (isfinite(recorded_at) AND occurred_at <= recorded_at)
);
CREATE INDEX evidence_attempt ON skillbot_s0.evidence_records(attempt_id, recorded_at, id);

CREATE FUNCTION skillbot_s0.reject_mutation() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $$
BEGIN
  RAISE EXCEPTION 'immutable S0 record' USING ERRCODE = '23514';
END;
$$;
CREATE FUNCTION skillbot_s0.guard_columns() RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog AS $$
DECLARE column_name text;
BEGIN
  FOREACH column_name IN ARRAY TG_ARGV LOOP
    IF (to_jsonb(NEW) -> column_name) IS DISTINCT FROM (to_jsonb(OLD) -> column_name) THEN
      RAISE EXCEPTION 'immutable S0 field' USING ERRCODE = '23514';
    END IF;
  END LOOP;
  IF TG_TABLE_NAME = 'attempts' THEN
    IF OLD.mock_effect_recorded_at IS NOT NULL AND NEW.mock_effect_recorded_at IS DISTINCT FROM OLD.mock_effect_recorded_at THEN
      RAISE EXCEPTION 'write-once mock marker' USING ERRCODE = '23514';
    END IF;
  END IF;
  IF TG_TABLE_NAME = 'outbox_events' THEN
    IF OLD.lease_token IS NOT NULL AND NEW.lease_token IS NOT DISTINCT FROM OLD.lease_token AND NEW.leased_at IS DISTINCT FROM OLD.leased_at THEN
      RAISE EXCEPTION 'fixed lease start' USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER guest_identity_guard BEFORE UPDATE ON skillbot_s0.guest_sessions FOR EACH ROW EXECUTE FUNCTION skillbot_s0.guard_columns('id','created_at');
CREATE TRIGGER skill_immutable BEFORE UPDATE OR DELETE ON skillbot_s0.selected_skill_refs FOR EACH ROW EXECUTE FUNCTION skillbot_s0.reject_mutation();
CREATE TRIGGER target_immutable BEFORE UPDATE OR DELETE ON skillbot_s0.target_selections FOR EACH ROW EXECUTE FUNCTION skillbot_s0.reject_mutation();
CREATE TRIGGER consent_immutable BEFORE UPDATE OR DELETE ON skillbot_s0.consent_receipts FOR EACH ROW EXECUTE FUNCTION skillbot_s0.reject_mutation();
CREATE TRIGGER evidence_immutable BEFORE UPDATE OR DELETE ON skillbot_s0.evidence_records FOR EACH ROW EXECUTE FUNCTION skillbot_s0.reject_mutation();
CREATE TRIGGER journey_guard BEFORE UPDATE ON skillbot_s0.journeys FOR EACH ROW EXECUTE FUNCTION skillbot_s0.guard_columns('id','owner_session_id','entry_path','input_kind','input_text','created_at');
CREATE TRIGGER attempt_guard BEFORE UPDATE ON skillbot_s0.attempts FOR EACH ROW EXECUTE FUNCTION skillbot_s0.guard_columns('id','owner_session_id','journey_id','consent_receipt_id','action','idempotency_key','request_fingerprint','created_at');
CREATE TRIGGER outbox_guard BEFORE UPDATE ON skillbot_s0.outbox_events FOR EACH ROW EXECUTE FUNCTION skillbot_s0.guard_columns('id','attempt_id','event_type','created_at');
REVOKE ALL ON FUNCTION skillbot_s0.reject_mutation() FROM PUBLIC;
REVOKE ALL ON FUNCTION skillbot_s0.guard_columns() FROM PUBLIC;
