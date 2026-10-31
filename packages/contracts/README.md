# `/api/v1` S0-B contracts

Zod **4.6.7** is exact-pinned, registry verified during implementation. Runtime strict JSON shapes and inferred TS exports; no NestJS endpoints, authorization, sessions, fixture lookup, consent checks, fingerprints/operation handlers or workers implemented. Existing health exports and unwrapped 200/503 bodies remain unchanged. `Idempotency-Key` validator is an extracted header projection; HTTP headers remain case-insensitive in future adapters. Query numbers must be parsed explicitly by a future HTTP boundary; schemas never coerce strings.

See [accepted design matrix](../../work/task-15/S0-B_SCHEMA_DTO_MATRIX.md) for proposed routes/semantics; only health exists. [JSON Schema snapshot](snapshots/api-v1.json) is generated from validators and explicitly lists runtime-only refinements; JSON Schema alone is not a complete replacement for Zod cross-field parsing. [Synthetic examples](snapshots/examples-v1.json) are contract examples, not live endpoint responses.

- `npm run test --workspace @skillbot/contracts`: positive/negative/strict/malicious inputs, bounded-history regression, date ordering, old health, JSON and Node22 ESM/CommonJS package round-trips.
- `npm run snapshot --workspace @skillbot/contracts`: intentional snapshot regeneration after a reviewed contract edit; tests fail on unexplained snapshot divergence.
- Required fields/tighter bounds/enum changes are breaking for strict clients: review a version/coordinated compatibility plan, never coerce unknown values to success.
- All S0 qualifications remain UNVERIFIED; FINISHED is mock workflow completion, not installation. OUTCOME_UNKNOWN is operation state or evidence claim, not qualification. Latest max-20 evidence does not prove global history; older unknown signals may be absent.
- Unknown fixture revisions of correct shape require later authoritative D/E lookup; IDs and consent receipt references are never authorization. Error schemas constrain public shape; future handlers must sanitize messages, correlation IDs/issue paths and never expose raw SQL/validator errors.
- UTC millisecond timestamp strings match existing API output. No vendor/platform entitlement, production TTL or retention policy is selected.
