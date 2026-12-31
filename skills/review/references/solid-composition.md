# SOLID And Functional Composition

Use this reference when reviewing non-trivial code structure. Treat SOLID as practical pressure-testing for change risk, not as a ceremonial checklist.

## Review Rules

- Start from the selected task, current repo architecture, and local ownership boundaries.
- Report a SOLID issue only when the selected changes introduce concrete maintenance, correctness, testability, extension, coupling, or reuse risk.
- Prefer small functional composition fixes when they reduce state, mutation, branching, or dependency direction problems.
- Do not demand classes, inheritance, repositories, factories, or abstract interfaces when simple functions and local composition are clearer.
- Do not demand functional style everywhere; use it where pure transforms, validators, mappers, policies, or pipelines make dependencies and tests simpler.

## SOLID Checks

1. Single Responsibility
   - Check whether a function, component, hook, service, or class now has multiple reasons to change, such as UI rendering plus data fetching plus mapping plus persistence plus analytics.
   - Prefer splitting pure transformation, validation, policy decisions, side effects, and presentation into composable units when the combined code obscures behavior or creates repeated changes.
   - Watch for "god" hooks, route components, services, controllers, repositories, or reducers that absorb unrelated responsibilities.

2. Open/Closed
   - Check whether the PR adds another branch to a central switch, enum ladder, route-specific if-chain, or provider-specific conditional where the repo already uses strategy maps, registries, polymorphic handlers, or configuration-driven composition.
   - Recommend extension through a strategy object, mapping table, composable pipeline step, or local plugin/handler registration only when that matches the existing architecture and avoids repeated future edits.
   - Do not introduce abstraction for a single unstable case without evidence that more variants exist or the current variant already duplicates a pattern.

3. Liskov Substitution
   - Check whether subclasses, interface implementations, adapters, React component variants, service providers, repository implementations, or strategy handlers still honor the contract expected by callers.
   - Flag implementations that throw for valid base-contract inputs, ignore required fields, narrow accepted values, return incompatible null/empty/error shapes, or require callers to special-case the subtype.
   - For TypeScript, verify structural compatibility is semantic compatibility, not only assignability.

4. Interface Segregation
   - Check whether callers are forced to pass or depend on methods, props, context fields, DTO fields, or service dependencies they do not use.
   - Flag broad context/provider APIs, bloated component prop bags, kitchen-sink service interfaces, generic "options" objects, or full-entity saves when a narrower command/update shape would reduce accidental coupling.
   - Recommend smaller interfaces, derived view models, command objects, focused hooks, or separate read/write capabilities when that follows local patterns.

5. Dependency Inversion
   - Check whether high-level policy/domain/use-case code imports concrete transport, storage, framework, UI, analytics, vendor SDK, environment, or infrastructure details.
   - Prefer passing dependencies as interfaces/functions/adapters, or composing concrete dependencies at the boundary, when it improves testability and prevents domain code from depending on implementation details.
   - Do not add indirection around stable local helpers unless the dependency direction is actually wrong or likely to block testing/reuse.

## Functional Composition Recommendations

- Extract pure transforms for mapping, normalization, validation, filtering, sorting, grouping, formatting, and payload construction.
- Compose a pipeline such as `parse -> normalize -> validate -> authorize -> map -> persist -> emit side effects` when mixed imperative code hides ordering or error behavior.
- Keep side effects at the boundary: network calls, storage, analytics, navigation, timers, DOM/browser APIs, file IO, logging, and mutations should not be buried inside pure domain helpers.
- Prefer small predicate/mapper/validator functions over repeated inline conditionals when the same decision appears in multiple places.
- Prefer a pure entity selector when a reused read hides deep structure or centralizes normalization, fallback, units, or domain interpretation. Keep shallow one-off field access inline.
- Prefer explicit return shapes such as discriminated unions, result objects, or typed errors when exceptions/nulls/booleans make caller behavior ambiguous.
- Prefer passing dependencies as arguments to pure or near-pure functions when that removes hidden globals, singleton coupling, or hard-to-test imports.
- In React, compose headless hooks and presentational components when state/effects and rendering variants are tangled.

## Finding Shape

For each SOLID/composition finding, state:

- the violated principle or composition problem;
- the concrete change-introduced risk;
- the existing local pattern or nearby code that supports the recommendation, when available;
- the narrow fix, such as extracting a pure function, splitting a hook/service, narrowing a prop/interface, replacing a switch with a strategy map, or moving infrastructure behind an adapter.
