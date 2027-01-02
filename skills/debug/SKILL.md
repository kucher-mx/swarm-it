---
name: debug
description: Investigate an unexplained failure or intermittent result and identify what the evidence supports.
---

# Debug

Stay within the investigation scope. Leave product code, tests and configuration unchanged during diagnosis. Use existing evidence and permitted probes. Avoid destructive resets, sensitive logs and live data changes.

## Narrow the cause

1. Record the expected behavior, actual symptom, input, version and relevant conditions. Keep the original failure, including any useful error message.
2. Find the smallest safe reproduction. Compare a failing case with a known good one when available. Trace the first point where the observed value differs from the expected value.
3. List plausible causes and what each predicts. Consider the product, the test, input data and the environment. Choose the cheapest check that separates them. Change one condition at a time.
4. For intermittent failures, bound retries by cost and risk. Record failures and attempts with their conditions. A passing retry cannot explain an earlier failure.
5. Stop when evidence explains the symptom or no safe check can narrow it further. State which explanation remains uncertain and the smallest missing observation.

For example, if old search results replace new ones, compare request order, response order and the displayed query. A late response alone does not prove the UI accepted stale data.

## Hand back the result

Give the reproduction, decisive observation, confirmed cause or open hypotheses, and remaining risk. Suggest a check that would catch a regression.
The main agent routes authorized fixes to implement and verification to test. For investigation only, stop after reporting. A diagnosis does not expand permission to edit.
