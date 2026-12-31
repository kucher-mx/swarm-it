# Engineering Review Passes

Load only the sections selected by `review/SKILL.md` after classifying the changed surfaces.

## Contents

- Protocol and data contracts
- Client runtime
- React component composition
- Reuse and styling contracts
- User-accessible page SEO
- Backend and server runtime

## Protocol And Data Contracts

Run this pass before implementation-detail review when the change affects APIs, server responses, client payloads, schemas, storage, generated types, database structure, migrations, cache/search/index data, or integration payloads.

### Reconstruct the intended protocol

- Use task scope, parent context, local docs, current route/API/schema code, generated artifacts, and existing consumers.
- Identify producer, consumer, authoritative owner, validation layer, persistence layer, generated contract, and documentation source of truth.
- Separate current, intended, migration, and unsupported behavior.

### Review request and response shape

- Check status and error codes, validation, optional and required fields, enum changes, backwards compatibility, pagination, sorting, filtering, permissions, auth, and tenant/customer scope.
- Flag overfetching when consumers receive fields they do not need, especially personal, payment, customer, permission, internal-note, operational, token, or secret data.
- Match frontend state to backend semantics such as missing versus null versus empty, stale versus loading, and partial versus complete.
- Check nullability against lifecycle states such as draft, unpublished, partial, published, imported, and legacy. Do not tighten a base schema to publish-only completeness unless the task/docs change that contract.
- Check empty-string versus null normalization in client-generated payloads against server validation and generated schemas.

### Review storage and database shape

- Check ownership, normalization/denormalization fit, indexes, nullability, uniqueness, foreign keys, retention, migration/backfill requirements, and lifecycle.
- Recommend a different table or storage structure only when the selected changes create a concrete integrity, performance, privacy, or maintainability risk.
- Verify existing invariants remain intact unless the task explicitly changes them.

### Review generated and documented contracts

- Verify OpenAPI, schema, generated types, fixtures, and mocks match runtime behavior.
- Verify local project documentation still matches or requires an update.
- Treat generated and documentation changes as claims to verify, not proof.

## Client Runtime

Run this pass for `.ts` or `.tsx` changes in client, frontend, mobile, shared TypeScript, or server-rendered UI surfaces. Keep it cross-project: discover local contracts before applying any framework-specific judgment.

### Discover local contracts

- Read nearest `AGENTS.md`, PR template when relevant, architecture docs, module neighbors, `package.json`, lockfile, scripts, route helpers, generated schemas, API client/provider patterns, and test/mocking conventions.
- Identify local loading/error/empty states, API schemas, navigation, platform boundaries, analytics, styling, generated-file, and testing conventions.
- Identify installed framework/library versions and use locally available APIs and patterns. Do not browse online docs.
- Treat caller-supplied GitHub discussion as a clue, not truth.

### Review state and mutation semantics

- Trace loading, success, empty, error, retry, stale, and cancellation paths.
- Ensure failure paths clear loading and do not silently render successful-empty behavior unless that is the product contract.
- Verify optimistic state rolls back or is replaced by API-confirmed state.
- Enforce the touched domain's missing/null/empty model, not a universal sentinel preference.

### Review user input and browser controls

- Trace DOM, form, route/query, drag/drop, and upload values through trimming, parsing, casting, empty-to-null conversion, defaults, state, schemas, requests, links, cache keys, and analytics.
- Validate post-normalized values. Catch accepted input becoming `""`, `null`, `NaN`, an out-of-range number, unknown enum, malformed payload, or broken link.
- For files/media, verify labels and IDs, same-file retry, cleanup/reset, accepted types, locally enforced size/dimensions, and wrong-target upload risks.
- For params, tabs, filters, sorts, and enum-like UI state, verify allowlists and fallback behavior before rendering, navigating, or requesting.

### Review hooks, effects, and side effects

- Check effects, subscriptions, timers, visibility, storage, browser/native bridges, and analytics for cleanup, stale closures/refs, and dependencies.
- Verify ref-based guards reset when event identity or payload changes.
- Keep side effects at the project-appropriate boundary rather than in pure/shared domain code.

### Review async loading and reliability

- Compare sequential/parallel requests with the local client's abort, dedupe, cache, retry, and rate-limit behavior.
- Validate failure semantics and ordering for chunking, fan-out, `Promise.all`, and `Promise.allSettled` rather than treating any as inherently correct.
- Check whether concurrent calls to one endpoint template require allowlist or cache-key changes.

### Review route freshness and save races

- On route/entity-key changes, prevent stale prior-entity rendering unless explicitly allowed.
- Ensure selectors, context, cache entries, and loaded entities carry the key they represent and render gates compare it with current route state.
- Detect full stale-entity saves when navigation or repeated saves remain enabled during a mutation; require narrow updates, refreshed state, a global mutation lock, or optimistic merge when appropriate.
- For provider/context/hook migrations, search all consumers. Type aliases do not preserve removed runtime methods.

### Review ownership and generated contracts

- Prevent shared/core code from importing platform-specific web, mobile, server, or UI modules unless that is the local boundary.
- Do not hand-edit generated files; follow the repository's source-of-truth chain.
- Prefer local generated types, schema aliases, provider/context types, and entity types over duplicate shapes.
- When a provider/context/hook shape changes, migrate every consumer or preserve explicit compatibility.

### Review navigation, analytics, and user-visible contracts

- Use local route/navigation abstractions when they exist; report manual strings only when they bypass or break those contracts.
- Verify new/changed links and redirects resolve to registered routes for supported locales, segments, and feature flags.
- Verify analytics, notification, haptic, media, and visibility events across reuse, payload changes, pause/unmount, and errors.
- Follow local i18n extraction/compile expectations.

### Review hot paths and negative scenarios

- Check render/list/viewport hot paths for repeated parsing, nested lookups, expensive route matching, and avoidable allocations.
- Report reducer/hook complexity only when it creates concrete correctness or maintenance risk or violates a local rule.
- For loading, errors, timers, visibility, notifications, media, storage, routes, forms, uploads, analytics, and fan-out, inspect relevant negative scenarios in tests, mocks, or verification notes.
- Do not demand tests mechanically; connect missing verification to introduced risk and local expectations.

## React Component Composition

Run for new or substantially changed React components, reusable UI primitives, layouts, controls, overlays, lists/tables, slots, render props, providers, coordinated hooks, or APIs with multiple consumers.

Do not require compound components everywhere. Prefer compounds, slots, headless hooks, or explicit child APIs only when they improve reuse, accessibility, ownership, or API stability under local patterns.

### Discover the local composition model

- Search shared and nearby UI for compound components, static subcomponents, slot/asChild APIs, render props, headless hooks, controlled/uncontrolled props, providers, layout primitives, and design-system variants.
- Identify feature-local versus shared composition, generated forms, route-level components, server/client splits, and component-library conventions.

### Review API shape

- Check boolean-prop explosion, nested config props, rigid child order, duplicate variants, branch-heavy components, and hidden parent/child coupling.
- Consider a compound API, slot, headless hook plus presentation, or smaller primitive only when it solves a demonstrated problem.
- Verify names, exports, prop types, defaults, controlled/uncontrolled behavior, and ref forwarding.
- Report only when the API blocks reuse, forces risky duplication, breaks accessibility, or cannot express expected states.

### Review state and child coordination

- Keep shared UI state at the correct level; avoid duplicated child state or unnecessary global state.
- For compounds, verify context scope, nesting, stable IDs, child registration, cleanup, keyboard/focus behavior, and required-child failure behavior.
- Check every consumer when context/provider/hook APIs change.
- Treat brittle `cloneElement`, child-type inspection, implicit order, and untyped children contracts skeptically unless locally established and safe.

### Review boundaries and styling

- Keep generic primitives independent of feature data, routes, analytics payloads, and backend DTOs unless the design-system contract says otherwise.
- Preserve tokens, themes, responsiveness, SSR/client boundaries, and accessibility semantics.
- Prefer a narrow correction such as a headless hook, named slots, existing primitive, or domain wrapper around a generic component.

## Reuse And Styling Contracts

Run when the change introduces or substantially modifies functions, selectors, predicates, projectors, hooks, components, services, mappers, validators, schemas, queries, constants, formatters, styles, themes, tokens, or CSS custom properties.

### Check semantic duplication

- Search using domain nouns, exported names, routes/entities, UI labels, query keys, schemas, selector/predicate/projector names, mappers, formatters, component names, and CSS variables.
- Inspect barrels, shared packages, component libraries, hooks, service/client layers, generated schemas/types, utilities, design systems, and local Storybook/docs.
- Compare meaning and ownership, not text similarity.
- Search for repeated deep traversal, fallbacks, normalization, conversion, and domain interpretation even when syntax differs.
- Report missed reuse only when rebuilding an existing abstraction creates contract drift, inconsistent UX, duplicated bug/validation surface, or concrete maintenance risk.
- Do not recommend reuse that creates wrong dependency direction or for superficial similarity and shallow one-off access.

### Check UI primitive reuse

- Look for existing controls, modal/layout/list primitives, loading/error/empty states, icon/link wrappers, analytics wrappers, and accessibility helpers.
- Check whether new props, state, or styling bypass existing variants.
- Report duplicates when they would diverge in accessibility, keyboard behavior, responsiveness, analytics, localization, validation, or error/loading behavior.

### Check variables and design tokens

- Identify the local styling contract first: CSS properties, themes, token maps, Tailwind/theme config, modules, Sass, styled-system, or component variants.
- Check hardcoded colors, spacing, typography, radii, shadows, borders, breakpoints, z-index, opacity, animation timing, status colors, and layout constants against that contract.
- Verify new variables are semantic, correctly scoped, have intentional fallbacks, and cover supported themes.
- Detect unexpected global redefinition, unrelated shadowing, private-variable leakage, and raw-value bypasses.
- Report only concrete theme, accessibility, consistency, or maintenance impact.

## User-Accessible Page SEO

Run when the change affects a page, route, layout, template, public content model, metadata generator, sitemap, robots, redirect, canonical, structured data, media, localization, or rendering mode.

Do not perform a full SEO audit. Report only change-introduced regressions or missing behavior required by task scope, local docs, product contract, or existing conventions. Do not browse online docs or invent keyword/ranking strategy.

Choose the highest applicable depth while applying lower levels too:

- `SEO-0`: no user-accessible/indexable surface. Record the reason internally.
- `SEO-1`: check title, description when used locally, canonical, robots/noindex, status/redirect, primary heading, meaningful content-image alt text, semantic links, and maintained social metadata.
- `SEO-2`: for indexable route changes, check stable URLs/slugs, canonical parameters/duplicates, sitemap and robots behavior, internal discovery, pagination/facets, redirects, 404/410, locale alternates, and expected SSR/SSG renderability.
- `SEO-3`: for structured public content, check visible-content alignment, stable IDs/URLs, state freshness, and unsupported price/stock/author/rating/address/date/identity claims.
- `SEO-4`: for rendering/media/performance changes, check likely LCP, CLS, INP, crawl cost, bundle growth, dimensions/responsive images, priority, fonts, scripts, and client waterfalls. Measure locally only when a candidate cannot otherwise be validated.

## Backend And Server Runtime

Run for backend/server handlers, routing/config, OpenAPI/generated schemas, migrations/seeds/backfills, models/data access, workers/queues/cron/timers, external integrations, cache/search/feed behavior, deployment/runtime config, or server tests.

Keep it cross-project. Discover framework, schema, queue, deployment, and integration conventions locally.

### Discover local contracts

- Read nearest rules, architecture docs, module neighbors, routing/config, schema source-of-truth, migration conventions, workers/queues, integration clients, scripts, and tests/mocks.
- Identify ownership across handlers/controllers, services, repositories/models, factories/serializers, validators, jobs, generated files, and deployment config.
- Treat supplied discussion as a clue, not proof.

### Review API and validation

- Compare endpoint/payload/response/status/error/header/auth changes across implementation, validation, schema/OpenAPI, generated artifacts, tests/mocks, and consumers.
- Validate normalized/casted input, unknown enums, whitespace, missing IDs, partial updates, and lifecycle-specific requirements server-side.
- Check OpenAPI/schema semantics and structure: nesting, parameters versus request bodies, responses, refs/components, and actual runtime behavior.

### Review persistence

- Check migrations, seeds, backfills, destructive changes, indexes, defaults, rollback intent, transaction boundaries, and production assumptions.
- Keep model/repository/factory/serializer shapes, casts, defaults, nullability, and cached/generated forms consistent.
- For queries, check authorization/tenant scope, filters, ordering, pagination, and realistic cost.

### Review workers and deployment

- Verify registration, scheduling, queues/routing, retry, ack/nack, idempotency, dedupe, and failure visibility.
- Distinguish timers, one-off jobs, and consumers before applying heartbeat or long-running rules.
- Keep config consistent across required environments and prevent test/local flags leaking to production.

### Review integrations

- Trace request construction, retries, timeouts, rate limits, idempotency keys, callback verification, error mapping, and partial failures.
- Prevent secret, token, payment, personal, and customer data leakage while retaining safe diagnostic context.
- Assess latency/failure impact of synchronous external calls in user-facing paths and local async conventions.

### Review cache, search, and hot paths

- Check invalidation, keys, staleness, mappings, feed assumptions, fan-out, batching, memory pressure, and query-in-loop behavior.
- Verify cleanup, pool return, and empty/duplicate/malformed input behavior for hot or long-running paths.

### Review shapes and temporary code

- Check missing/null/empty, casts, JSON, optional fields, defaults, enum expansion, and old-client/stored-data compatibility.
- Treat small serialization, validation, registration, migration, or integration diffs as potentially high risk.
- Flag runtime debug output, commented logic, temporary switches, local-only settings, and workarounds when they can affect behavior or maintainability.
- Tie missing verification to concrete API, migration, worker, integration, auth/data, cache, or search risk rather than demanding tests mechanically.
