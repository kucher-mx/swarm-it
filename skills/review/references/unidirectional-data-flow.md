# Unidirectional Data Flow

Use this reference when the selected changes create or modify mutable state, derived state, context/providers, client stores, API caches, persistence, synchronization, optimistic updates, events, or data crossing ownership boundaries.

Treat unidirectional data flow as an ownership rule, not a claim that every byte travels in only one physical direction:

1. An authoritative owner publishes state downstream to selectors, derived models, DTOs, components, clients, or other consumers.
2. Consumers express change intent upstream through explicit commands, actions, events, or mutations instead of directly mutating the owner's state.
3. The owner validates and applies the change, then publishes the resulting state downstream again.

Keep the representation graph as small as the actual boundaries and consumers allow. A database entity, domain model, DTO, form draft, event payload, cache entry, and view model may legitimately differ, but each additional representation must have a concrete purpose and must not become another authority for the same fact.

## Entity Selector Policy

Create or reuse a shared entity selector when:

- the same derived read is reused across multiple call sites, or the changed contract clearly establishes multiple consumers; and
- it hides a deep, external, or unstable entity structure, or owns normalization, fallback, unit conversion, or domain interpretation.

Keep selectors pure, deterministic, and free of IO, mutation, caching, logging, or hidden environment dependencies. Accept canonical entities and explicit execution context as inputs, then compute the result on demand.

Do not create selectors for shallow direct field access, single-use aliases, or expressions that add no domain meaning. Before adding one, search for an existing selector, predicate, projector, formatter, mapper, or equivalent domain helper.

Treat every fallback as domain policy. Do not silently collapse missing, invalid, or unavailable data into a legitimate zero or empty value unless the repository contract explicitly defines them as equivalent. Use `undefined`, a result or discriminated-union shape, or an explicit error when consumers must distinguish absence from zero or empty data.

## Review Checks

- Identify the authoritative writable owner for each changed business value or state slice.
- Inventory each introduced or changed representation of the same business data and require a concrete boundary, lifecycle, or consumer purpose for it.
- Trace downstream reads from that owner through derived state to every changed consumer.
- Trace upstream change intent back to the owner and verify validation, authorization, persistence, side effects, and error handling occur at the intended boundary.
- Flag multiple independently writable sources of truth, reciprocal synchronization effects/listeners, or copied state that can drift from its owner.
- Prefer canonical types and direct boundary mappings over hand-written duplicate shapes or chains of objects that only rename, regroup, or repackage the same fields.
- Compute cheap deterministic values at use time from canonical inputs and execution context instead of storing or propagating intermediate fields. For example, derive a simple `displayPrice` with one shared pure formatter or selector rather than copying it into entities, DTOs, stores, contexts, or caches.
- When a cheap derivation is reused, centralize the pure function or selector rather than materializing its result as another source of truth.
- For entity reads, apply the selector decision rule: reuse across call sites plus deep/unstable structure or normalization/fallback/unit/domain semantics. Keep shallow one-off reads inline.
- Verify selector fallbacks preserve missing-versus-zero and unavailable-versus-empty distinctions required by consumers, payloads, metrics, or reports.
- Flag stored derived data when it can be computed cheaply, has no snapshot/audit or boundary-contract requirement, lacks a measured performance justification, or can diverge from the source state.
- For caches, optimistic state, replicas, search indexes, and external providers, identify the primary owner and verify refresh, rollback, conflict, and reconciliation behavior.
- Check that lower-level consumers do not bypass public commands or mutate another module's state/storage directly.
- Treat request/response, callbacks, event acknowledgements, and feedback loops as compatible with unidirectional flow when each edge has explicit ownership and only the authoritative owner commits the state transition.
- Do not recompute a value locally when its semantics belong to an authoritative external or server boundary, such as promotion, tax, permission, or regulated pricing decisions; reuse that contract and derive only presentation that the consumer owns.

## Finding Bar

Report a finding only when the selected changes introduce a concrete correctness, stale-data, race, lost-update, invalidation, unnecessary transformation, redundant or missing selector abstraction, ambiguous fallback semantics, coupling, testability, or maintainability risk. Name the authoritative owner, redundant representation or duplicated policy-bearing read, competing/bypassing write path, hidden absence state when relevant, failure mode, and narrow correction.
