# Visual verification experiments

The central question is whether ordered evidence and measured observations help agents detect defects without raising false alarms.

## What to compare

1. Hold the task and renderer fixed and change only the evidence. Compare final versus sequence on dynamic examples, then compare sequence versus augmented on the same cases.
2. Use fresh sessions and disallow access to labels. Record the provider, model, CLI version, budget and errors. Preserve explicit unknowns. A correct final reading cannot certify a multi-step history.
3. Report recall, false-positive rate, coverage, invalid replies, latency and token usage by family. Grade evidence separately. An unsupported answer scores 0, a localized observation scores 1, and a correct rule comparison or justified abstention scores 2.
4. Introduce new renderers, harmless theme changes and deliberately conflicting measurements before generalizing beyond the pilot.

## Reproducible checks

The suite verifies matched controls and injected failures against declared rules, checks image digests and asserts that every broken pair differs in at least one frame. In four families the last frame is identical across each pair. The state example instead loses a message in the last frame.

The separate 15-render SVG test uses three target heights and five conditions. Clean and compensated bars should pass. Short, stretched and covered bars should fail. Local bounds miss stretches and occlusion and misclassify compensation. Viewport bounds still miss occlusion. These are constructed examples of different measurement semantics.

## Related work

- [VisAudit](https://arxiv.org/abs/2610.02399) explores chart diagnosis, repair and verification.
- [ChartMimic](https://arxiv.org/abs/2406.09961) evaluates chart reconstruction at multiple levels.
- [DashboardQA](https://arxiv.org/abs/2508.17398) studies questions about interactive dashboards.
- [PhysBench](https://arxiv.org/abs/2501.16411) examines physical reasoning.
- [Playwright](https://playwright.dev/) provides browser automation and screenshots.

No third-party task data or production traces are included.
