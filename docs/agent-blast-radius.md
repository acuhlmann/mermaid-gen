# Agent blast radius — wire change checklist

Recipes in [`docs/recipes/`](../docs/recipes/) describe **how** to add a feature. This doc lists **what else must change** when you touch a contract so coding agents do not ship producer-only diffs.

## AG-UI custom stream event (built-in agents)

| Layer                 | Location                                                                                                                                                                                                                                                                      |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Schema / legacy union | [`packages/shared/src/legacyStreamEvents.ts`](../packages/shared/src/legacyStreamEvents.ts), [`agUiWireConstants.ts`](../packages/shared/src/agUiWireConstants.ts)                                                                                                            |
| Emitter               | [`packages/shared/src/agentStreamEmitter.ts`](../packages/shared/src/agentStreamEmitter.ts)                                                                                                                                                                                   |
| Server emit point     | [`apps/server/src/agents/agentStreamAnalyzeFinalize.ts`](../apps/server/src/agents/agentStreamAnalyzeFinalize.ts) or LangChain agent                                                                                                                                          |
| Web translator        | [`apps/web/src/state/agUiTranslator.ts`](../apps/web/src/state/agUiTranslator.ts)                                                                                                                                                                                             |
| Insight reducer       | [`apps/web/src/state/applyAgentStreamInsightEvent.ts`](../apps/web/src/state/applyAgentStreamInsightEvent.ts)                                                                                                                                                                 |
| UI                    | [`apps/web/src/components/InsightsPane.jsx`](../apps/web/src/components/InsightsPane.jsx) or sibling surface                                                                                                                                                                  |
| Tests                 | [`packages/shared/test/wireRoundTrip.test.ts`](../packages/shared/test/wireRoundTrip.test.ts), [`apps/web/test/wireAgUiTranslator.test.js`](../apps/web/test/wireAgUiTranslator.test.js), [`apps/server/test/copilotRoute.test.js`](../apps/server/test/copilotRoute.test.js) |
| Docs                  | [`docs/architecture-ag-ui.md`](../docs/architecture-ag-ui.md), recipe [`add-agent-stream-event.md`](../docs/recipes/add-agent-stream-event.md)                                                                                                                                |

Run: `npm run check:wire`

## Session-events SSE (collaboration)

| Layer                         | Location                                                                                                                                                                               |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Bus schema + publish          | [`apps/server/src/state/sessionEventBus.ts`](../apps/server/src/state/sessionEventBus.ts)                                                                                              |
| Producer (route / MCP / tool) | Matching handler in [`copilot.ts`](../apps/server/src/routes/copilot.ts) or [`mcpServer.js`](../apps/server/src/mcp/mcpServer.js)                                                      |
| Web client                    | [`apps/web/src/state/sessionEventsClient.js`](../apps/web/src/state/sessionEventsClient.js)                                                                                            |
| MCP App bridge (if UI)        | [`apps/server/src/mcp/apps/mcpAppSessionBridge.js`](../apps/server/src/mcp/apps/mcpAppSessionBridge.js) + App HTML bundle                                                              |
| Tests                         | [`apps/server/test/sessionEventBus.test.js`](../apps/server/test/sessionEventBus.test.js), [`apps/web/test/sessionEventsClient.test.js`](../apps/web/test/sessionEventsClient.test.js) |
| Docs                          | [`docs/architecture-external-agents.md`](../docs/architecture-external-agents.md)                                                                                                      |

## Chart validation ladder

| Layer         | Location                                                                                                                                                                                                                                                                    |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shared schema | [`packages/shared/src/chartSchema.ts`](../packages/shared/src/chartSchema.ts)                                                                                                                                                                                               |
| Server tool   | [`apps/server/src/tools/chartDslTool.js`](../apps/server/src/tools/chartDslTool.js)                                                                                                                                                                                         |
| Syntax fixer  | [`apps/server/src/agents/chartSyntaxFixer.js`](../apps/server/src/agents/chartSyntaxFixer.js)                                                                                                                                                                               |
| Tests         | [`packages/shared/test/chartSchema.test.ts`](../packages/shared/test/chartSchema.test.ts), [`apps/server/test/chartDslTool.test.js`](../apps/server/test/chartDslTool.test.js), [`apps/server/test/chartSyntaxFixer.test.js`](../apps/server/test/chartSyntaxFixer.test.js) |

## Forms validation ladder

| Layer             | Location                                                                                                                                                                                                                                                                        |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shared parse gate | [`packages/shared/src/formsA2ui.ts`](../packages/shared/src/formsA2ui.ts)                                                                                                                                                                                                       |
| Server tool       | [`apps/server/src/tools/formsA2uiTool.js`](../apps/server/src/tools/formsA2uiTool.js)                                                                                                                                                                                           |
| Tests             | [`packages/shared/test/formsA2ui.test.ts`](../packages/shared/test/formsA2ui.test.ts), [`apps/server/test/formsA2uiTool.test.js`](../apps/server/test/formsA2uiTool.test.js), [`apps/server/test/formsLangChainAgent.test.js`](../apps/server/test/formsLangChainAgent.test.js) |

## Usage signals and ArchiSlop God (ADR-0019)

The signal schema is a privacy boundary and a prompt-injection boundary at once: every field must stay an enum, a bounded integer or a boolean. Widening it is a product decision, not a refactor.

| Layer          | Location                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shared schemas | [`packages/shared/src/uxSignals.ts`](../packages/shared/src/uxSignals.ts), [`godSchemas.ts`](../packages/shared/src/godSchemas.ts), [`godBudget.ts`](../packages/shared/src/godBudget.ts), [`godIngest.ts`](../packages/shared/src/godIngest.ts) (ingest header constants)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Server intake  | [`apps/server/src/routes/signals.ts`](../apps/server/src/routes/signals.ts), [`apps/server/src/metrics/uxSignalMetrics.js`](../apps/server/src/metrics/uxSignalMetrics.js)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Server funnels | [`apps/server/src/routes/diagramRepair.js`](../apps/server/src/routes/diagramRepair.js) (`render_repair`), [`apps/server/src/routes/copilotUserEdit.ts`](../apps/server/src/routes/copilotUserEdit.ts) (`graph_edit`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Browser client | [`apps/web/src/state/uxSignalsClient.js`](../apps/web/src/state/uxSignalsClient.js) (one call per existing funnel; opt-out in [`usageSignalsStorage.ts`](../apps/web/src/utils/usageSignalsStorage.ts))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Runner         | [`scripts/god/run.mjs`](../scripts/god/run.mjs), [`scripts/god/probe.mjs`](../scripts/god/probe.mjs), [`scripts/god/actDecision.mjs`](../scripts/god/actDecision.mjs), [`scripts/god/godLog.mjs`](../scripts/god/godLog.mjs), [`scripts/god/meterProxy.mjs`](../scripts/god/meterProxy.mjs), [`scripts/god/upstream.mjs`](../scripts/god/upstream.mjs) (wallet switch), [`.github/workflows/god.yml`](../.github/workflows/god.yml)                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Owner view     | [`apps/server/src/god/godLogView.ts`](../apps/server/src/god/godLogView.ts), [`apps/server/src/god/godLiveStore.ts`](../apps/server/src/god/godLiveStore.ts), [`apps/server/src/god/godIngestAuth.ts`](../apps/server/src/god/godIngestAuth.ts), [`apps/server/src/routes/godStatus.ts`](../apps/server/src/routes/godStatus.ts), [`apps/server/src/routes/godLive.ts`](../apps/server/src/routes/godLive.ts), [`apps/server/src/middleware/godWindowGate.js`](../apps/server/src/middleware/godWindowGate.js), [`apps/web/src/features/god/`](../apps/web/src/features/god/) (`/god` route; no usage signals on this path)                                                                                                                                                                                                                                                                                |
| Tests          | [`packages/shared/test/uxSignals.test.ts`](../packages/shared/test/uxSignals.test.ts), [`packages/shared/test/godSchemas.test.ts`](../packages/shared/test/godSchemas.test.ts), [`apps/server/test/signalsRoute.test.js`](../apps/server/test/signalsRoute.test.js), [`apps/server/test/godStatusRoute.test.js`](../apps/server/test/godStatusRoute.test.js), [`apps/server/test/godLiveRoute.test.js`](../apps/server/test/godLiveRoute.test.js), [`apps/server/test/godWindowGate.test.js`](../apps/server/test/godWindowGate.test.js), [`apps/server/test/uxSignalMetrics.test.js`](../apps/server/test/uxSignalMetrics.test.js), [`apps/web/test/uxSignalsClient.test.js`](../apps/web/test/uxSignalsClient.test.js), [`apps/web/test/godWindow.test.jsx`](../apps/web/test/godWindow.test.jsx), [`scripts/god/funnels.test.mjs`](../scripts/god/funnels.test.mjs) (fails if a funnel stops measuring) |
| Docs           | [`docs/guide/archislop-god.md`](guide/archislop-god.md), [`docs/guide/god-window.md`](guide/god-window.md), [`docs/guide/api-endpoints.md`](guide/api-endpoints.md), [`docs/guide/configuration.md`](guide/configuration.md), [`docs/decisions/0019-archislop-god.md`](decisions/0019-archislop-god.md), [`docs/guide/privacy.md`](guide/privacy.md), [`docs/automations/god.md`](automations/god.md)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |

## HTTP / Zod body (intent, transform, analyze, style, user-edit)

| Layer          | Location                                                                                                                                                                                                                                                                                    |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Schema         | [`packages/shared/src/diagramSchema.ts`](../packages/shared/src/diagramSchema.ts)                                                                                                                                                                                                           |
| Inferred types | [`apps/server/src/routes/copilotRouteTypes.ts`](../apps/server/src/routes/copilotRouteTypes.ts)                                                                                                                                                                                             |
| Route handler  | [`apps/server/src/routes/copilot.ts`](../apps/server/src/routes/copilot.ts)                                                                                                                                                                                                                 |
| Dispatcher     | [`apps/server/src/agents/diagramAgentDispatcher.js`](../apps/server/src/agents/diagramAgentDispatcher.js)                                                                                                                                                                                   |
| Web client     | [`apps/web/src/state/diagramStore.js`](../apps/web/src/state/diagramStore.js), [`App.jsx`](../apps/web/src/App.jsx)                                                                                                                                                                         |
| Tests          | [`apps/server/test/copilotRoute.test.js`](../apps/server/test/copilotRoute.test.js), [`apps/server/test/diagramAgentDispatcher.test.js`](../apps/server/test/diagramAgentDispatcher.test.js), [`packages/shared/test/diagramSchema.test.ts`](../packages/shared/test/diagramSchema.test.ts) |

When you change **`uiLocale` on diagram POST bodies**, also run [`apps/web/test/diagramStore.test.js`](../apps/web/test/diagramStore.test.js) (omit/include on intent/transform/analyze) and [`packages/shared/test/promptLanguage.test.ts`](../packages/shared/test/promptLanguage.test.ts).

When you change **which `contentType` values `POST /user-edit` accepts**, add a family adapter in [`apps/web/src/utils/canvasGraphEdit.js`](../apps/web/src/utils/canvasGraphEdit.js), mutator tests, a `copilotRoute.test.js` apply/reject case, and a row in [`docs/canvas-graph-edit.md`](canvas-graph-edit.md). Recipe: [`add-graph-edit-family.md`](recipes/add-graph-edit-family.md).

When you change **parallel-edge disambiguation** for a mermaid family with free edges (flowchart, state), prefer extending [`pickParallelEdgeRef`](../apps/web/src/utils/mermaidEdgeDisambiguation.js) rather than copying the rule — flowchart and state already share it. Update [`mermaidEdgeDisambiguation.test.js`](../apps/web/test/mermaidEdgeDisambiguation.test.js), the family mutator tests, and the trap bullet in [`docs/canvas-graph-edit.md`](canvas-graph-edit.md). Sequence diagrams stay on `findSequenceMessageRange` in [`mermaidSourceLocate.js`](../apps/web/src/utils/mermaidSourceLocate.js) (line-order identity, not per-pair index).

When you change **`createLazyAgentService`** or per-slot `runAgentStream` wiring, run [`apps/server/test/createLazyAgentService.test.js`](../apps/server/test/createLazyAgentService.test.js).

Run: `npm run check:fast` when only shared changed; `npm run check` otherwise.

## MCP tool

| Layer             | Location                                                                                                                                                                                                                            |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tool registration | [`apps/server/src/mcp/tools/register*.js`](../apps/server/src/mcp/tools/) and [`registerMcp*.js`](../apps/server/src/mcp/) composed in [`mcpServerBuild.js`](../apps/server/src/mcp/mcpServerBuild.js) (`mcpServer.js` is a barrel) |
| Optional App HTML | [`apps/server/src/mcp/apps/`](../apps/server/src/mcp/apps/)                                                                                                                                                                         |
| Tests             | [`apps/server/test/mcpServer.test.js`](../apps/server/test/mcpServer.test.js)                                                                                                                                                       |
| Docs              | [`docs/guide/external-agents.md`](../docs/guide/external-agents.md)                                                                                                                                                                 |

## LangChain agent prompt splits (ADR-0005)

Extracted prompt builders must ship prompt-drift regressions in the same diff — same bar as `*DslTool` modules.

| Module           | Tests                                                                                                                                                                                                   |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mermaid user DSL | [`mermaidUserContentPrompts.js`](../apps/server/src/agents/mermaidUserContentPrompts.js) → [`mermaidUserContentPrompts.test.js`](../apps/server/test/mermaidUserContentPrompts.test.js)                 |
| Mermaid repair   | [`mermaidRepairPrompts.js`](../apps/server/src/agents/mermaidRepairPrompts.js) → [`mermaidRepairPrompts.test.js`](../apps/server/test/mermaidRepairPrompts.test.js)                                     |
| Mermaid invoke   | [`mermaidInvokeWithRepair.js`](../apps/server/src/agents/mermaidInvokeWithRepair.js) → [`mermaidInvokeWithRepair.test.js`](../apps/server/test/mermaidInvokeWithRepair.test.js)                         |
| Infographic user | [`infographicUserContentPrompts.js`](../apps/server/src/agents/infographicUserContentPrompts.js) → [`infographicUserContentPrompts.test.js`](../apps/server/test/infographicUserContentPrompts.test.js) |

`check:affected` warns via [`scripts/wire-cochange.mjs`](../scripts/wire-cochange.mjs); `test:affected` always reaches the four suites when any of the producers change.

## Mermaid validation / sanitizer

| Layer            | Location                                                                                                                |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Shared sanitizer | [`packages/shared/src/mermaidSanitizer.ts`](../packages/shared/src/mermaidSanitizer.ts)                                 |
| Server tool      | [`apps/server/src/tools/mermaidDiffTool.js`](../apps/server/src/tools/mermaidDiffTool.js)                               |
| Rule pack        | [`apps/server/src/prompts/mermaidSyntaxGuard.js`](../apps/server/src/prompts/mermaidSyntaxGuard.js)                     |
| Tests            | [`packages/shared/test/mermaidSanitizer.test.ts`](../packages/shared/test/mermaidSanitizer.test.ts), server agent tests |

## Mermaid version bump, or a new diagram type

A Mermaid major release is not one dependency line, and a new diagram type is not one allowlist. Both
have silent failure modes, so the sensor in
[`scripts/verify-mermaid-pins.mjs`](../scripts/verify-mermaid-pins.mjs) checks the version coupling
mechanically; the three gate-level prefix lists below are compared by
[`scripts/verify-mermaid-type-registries.mjs`](../scripts/verify-mermaid-type-registries.mjs)
(`node scripts/verify-mermaid-type-registries.mjs`) — now also compares `CANONICAL_TYPES` values in
[`inferDiagramType.ts`](../apps/server/src/agents/inferDiagramType.ts) to the prefix lists and
`RULE_PACK_TYPES`; the remaining registries are still manual.

| Layer                 | Location                                                                                                                                                                                                                                                                                                      |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| npm range (×3)        | [`package.json`](../package.json), [`apps/web/package.json`](../apps/web/package.json), [`apps/server/package.json`](../apps/server/package.json) — enforced equal by the sensor                                                                                                                              |
| MCP App CDN major     | [`apps/server/src/mcp/apps/mcpAppDiagramPreview.js`](../apps/server/src/mcp/apps/mcpAppDiagramPreview.js) `MERMAID_CDN` — a second copy of the library, fetched over the network by external agents. Lag it and the App renders the old grammar while the server gate accepts the new one                     |
| Type: heuristic gate  | `DIAGRAM_PREFIX_PATTERN` in [`apps/server/src/agents/mermaidReliabilitySkill.js`](../apps/server/src/agents/mermaidReliabilitySkill.js)                                                                                                                                                                       |
| Type: sanitizer       | `KNOWN_DIAGRAM_PREFIXES`, and `STYLE_DIRECTIVE_UNSUPPORTED_TYPES` only if the type genuinely rejects styling lines, in [`packages/shared/src/mermaidSanitizer.ts`](../packages/shared/src/mermaidSanitizer.ts)                                                                                                |
| Type: canonical map   | `CANONICAL_TYPES` in [`apps/server/src/agents/inferDiagramType.ts`](../apps/server/src/agents/inferDiagramType.ts)                                                                                                                                                                                            |
| Type: rule pack       | `RULE_PACKS` in [`apps/server/src/prompts/mermaidSyntaxGuard.js`](../apps/server/src/prompts/mermaidSyntaxGuard.js)                                                                                                                                                                                           |
| Type: persona prompts | type enumerations in [`apps/server/src/agents/mermaidAnalysisPrompts.js`](../apps/server/src/agents/mermaidAnalysisPrompts.js) and `SYSTEM_PROMPT`'s mode boundary in [`apps/server/src/agents/mermaidLangChainAgent.js`](../apps/server/src/agents/mermaidLangChainAgent.js)                                 |
| Type: canvas editing  | `DIAGRAM_DIRECTIVES` in [`apps/web/src/utils/mermaidSourceLocate.js`](../apps/web/src/utils/mermaidSourceLocate.js) + a `canvasGraphEdit.js` adapter + a `GRAPH_EDIT_BLAST_TESTS` entry. Unlisted types degrade to `unknown` — they do not break                                                              |
| Style schema          | `MermaidThemeSchema` / `MermaidLookSchema` / `MermaidLayoutSchema` in [`packages/shared/src/mermaidStyle.ts`](../packages/shared/src/mermaidStyle.ts) — a major often adds theme/look values and changes which is the default                                                                                 |
| Tests / bench         | [`packages/shared/test/mermaidSanitizer.test.ts`](../packages/shared/test/mermaidSanitizer.test.ts), [`apps/server/test/mermaidSyntaxGuard.test.js`](../apps/server/test/mermaidSyntaxGuard.test.js), and new corpus cases in [`apps/server/scripts/benchMermaid.js`](../apps/server/scripts/benchMermaid.js) |

**Verify with the corpus bench, and measure geometry in a real browser.**
`node apps/server/scripts/benchMermaid.js --tag <label>` replays the corpus through the real ladder and
exits non-zero on `expectationMatch` drift — read that, never `acceptRate`, which is a property of the
corpus. jsdom's stubbed `getBBox` inflates viewBoxes by roughly three orders of magnitude (measured on
one flowchart: 204704 px for v12 and 43096 px for v11, against 360 and 239 in Chromium), so it can prove
a diagram parses and renders but never that it is sized sanely.

Run: `npm run verify:mermaid-pins`, `node scripts/verify-mermaid-type-registries.mjs`, then
`npm run test -w packages/shared && npm run test -w apps/server`

## Deliverable format UI (mode picker)

| Layer             | Location                                                                                                                                                                 |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Mode labels       | [`apps/web/src/i18n/locales/controls.en.js`](../apps/web/src/i18n/locales/controls.en.js) `contentModes`                                                                 |
| Option builder    | [`apps/web/src/utils/renderModeAction.js`](../apps/web/src/utils/renderModeAction.js)                                                                                    |
| Empty-state chips | [`apps/web/src/components/EntryRenderAs.jsx`](../apps/web/src/components/EntryRenderAs.jsx)                                                                              |
| Deliverable menu  | [`apps/web/src/components/DeskOsMenuBar.jsx`](../apps/web/src/components/DeskOsMenuBar.jsx)                                                                              |
| Radial picker     | [`apps/web/src/components/RadialActionMenu.jsx`](../apps/web/src/components/RadialActionMenu.jsx)                                                                        |
| Integration       | [`apps/web/test/App.test.jsx`](../apps/web/test/App.test.jsx) (`pickContentMode` helper — menu rows expose label + tech subtitle)                                        |
| Unit              | [`apps/web/test/entryRenderAs.test.jsx`](../apps/web/test/entryRenderAs.test.jsx), [`apps/web/test/renderModeAction.test.js`](../apps/web/test/renderModeAction.test.js) |

`test:affected` pulls `App.test.jsx` when any of the above change (see `scripts/test-affected-lib.mjs`).

## Desk chrome (concentration + bottom row)

| Layer              | Location                                                                                                                                                                                                                                                                                |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rush / Deep toggle | [`apps/web/src/components/DeskConcentrationChip.jsx`](../apps/web/src/components/DeskConcentrationChip.jsx) on the bottom chrome row via [`DeskBottomActionsSlot.jsx`](../apps/web/src/features/desk/DeskBottomActionsSlot.jsx)                                                         |
| Desk comms icons   | [`apps/web/src/components/DeskActionsDock.jsx`](../apps/web/src/components/DeskActionsDock.jsx) — Mail / Chat / Meeting icons; Headphones / Focus live in Admin (`DeskOsMenuBar`)                                                                                                       |
| Thinking pane      | [`apps/web/src/components/InsightsPane.jsx`](../apps/web/src/components/InsightsPane.jsx) still hosts `ConcentrationControl` in the header tools                                                                                                                                        |
| Integration        | [`apps/web/test/App.test.jsx`](../apps/web/test/App.test.jsx) (`sends quality modelProfile after selecting Deep work` — targets `desk-concentration-chip`)                                                                                                                              |
| Unit               | [`apps/web/test/deskBottomActionsSlot.test.jsx`](../apps/web/test/deskBottomActionsSlot.test.jsx), [`apps/web/test/deskActionsDock.test.jsx`](../apps/web/test/deskActionsDock.test.jsx), [`apps/web/test/officeLayerDeskSlot.test.jsx`](../apps/web/test/officeLayerDeskSlot.test.jsx) |

`test:affected` pulls the integration + unit files above when desk chrome or concentration modules change (see `scripts/test-affected-lib.mjs`).

## Office window manager (phone sheets)

| Layer        | Location                                                                                                                                                                                                    |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Presentation | [`apps/web/src/hooks/useWindowPresentation.js`](../apps/web/src/hooks/useWindowPresentation.js), [`apps/web/src/components/FloatingWindow.jsx`](../apps/web/src/components/FloatingWindow.jsx)              |
| Sheet snap   | [`apps/web/src/hooks/useSheetSnap.js`](../apps/web/src/hooks/useSheetSnap.js) (`SHEET_SNAPS`, `DEFAULT_SHEET_SNAP`, gesture thresholds)                                                                     |
| Minimize     | [`apps/web/src/state/overlayStack.js`](../apps/web/src/state/overlayStack.js)                                                                                                                               |
| Design doc   | [`docs/office-window-manager.md`](office-window-manager.md)                                                                                                                                                 |
| Tests        | [`apps/web/test/officeWindowManager.test.jsx`](../apps/web/test/officeWindowManager.test.jsx), [`apps/web/test/useSheetSnap.test.jsx`](../apps/web/test/useSheetSnap.test.jsx), `deskOsFrameStyles.test.js` |

## Office cast + meetings (roster helpers)

| Layer              | Location                                                                                                                                                                                                                                                    |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Wire enums**     | [`packages/shared/src/officeScript.ts`](../packages/shared/src/officeScript.ts) (`MEETING_VENUES`, `MeetingVenueSchema`, attendee caps, `OFFICE_MOMENT_SITUATIONS`) — import here first; re-export from cast/personas only for legacy paths                 |
| Cast + roster APIs | [`apps/web/src/utils/officeCast.js`](../apps/web/src/utils/officeCast.js) (`normalizeMeetingRoster`, `buildMeetingAttendeesFromColleagues`, `pickMeetingAttendees`, chrome copy)                                                                            |
| Server prompts     | [`apps/server/src/agents/officePersonas.js`](../apps/server/src/agents/officePersonas.js) (`isSpokenMomentSituation`, `MOMENT_SITUATION_RULES`, `buildMomentSituationReminder`)                                                                             |
| Meeting route      | [`apps/server/src/routes/office.js`](../apps/server/src/routes/office.js)                                                                                                                                                                                   |
| Meeting UI         | [`MeetingOverlay.jsx`](../apps/web/src/components/MeetingOverlay.jsx), [`CallMeetingPicker.jsx`](../apps/web/src/components/CallMeetingPicker.jsx), [`OfficeLayer.jsx`](../apps/web/src/components/OfficeLayer.jsx)                                         |
| Unit               | [`apps/web/test/castTiers.test.js`](../apps/web/test/castTiers.test.js), [`apps/web/test/officeComponents.test.jsx`](../apps/web/test/officeComponents.test.jsx), [`apps/web/test/officeWireContract.test.js`](../apps/web/test/officeWireContract.test.js) |

`test:affected` pulls `castTiers.test.js` and `officeComponents.test.jsx` when `officeCast.js` or office locale bundles change — basename mirror alone misses roster helpers. Changing `officeScript.ts` venue/attendee constants → shared tests + `officeWireContract.test.js` + `officePersonas.test.js` + `officeRoute.test.js`. Adding a value to `OFFICE_MOMENT_SITUATIONS` is a four-place contract (enum, `isSpokenMomentSituation`, rule block, reminder) — see [`docs/office-continuity.md`](office-continuity.md) for `runWalk`.

**Provoked canned banks.** The dwell / talk / walk-by / email reply banks live in [`apps/web/src/utils/office*Fallbacks.js`](../apps/web/src/utils/) siblings, not in `officeCast.js`. [`apps/web/test/officeCannedBanks.test.js`](../apps/web/test/officeCannedBanks.test.js) is their register/casting sensor; `test:affected` now pulls it when any fallbacks module changes (see `BLAST_RADIUS_RULES` in `scripts/test-affected-lib.mjs`). Until 2026-11-26 there was no rule and no basename mirror — `check:affected` could go green on a bank edit without running the only suite that asserts every `colleagueId` resolves and every slot token is known.

## Desk work order (SlopNextPrompt)

| Layer       | Location                                                                                                          |
| ----------- | ----------------------------------------------------------------------------------------------------------------- |
| Prompt UI   | [`apps/web/src/components/SlopNextPrompt.jsx`](../apps/web/src/components/SlopNextPrompt.jsx)                     |
| Desk row    | [`apps/web/src/features/desk/DeskBottomActionsSlot.jsx`](../apps/web/src/features/desk/DeskBottomActionsSlot.jsx) |
| Unit        | [`apps/web/test/SlopNextPrompt.test.jsx`](../apps/web/test/SlopNextPrompt.test.jsx)                               |
| Integration | [`apps/web/test/App.test.jsx`](../apps/web/test/App.test.jsx) (entry desk idle chrome — mic vs submit visibility) |

`test:affected` pulls `App.test.jsx` when `SlopNextPrompt.jsx` changes — the basename mirror only runs `SlopNextPrompt.test.jsx`.

## Isometric floor (renderer #2)

| Layer              | Location                                                                                                                                                                                                                                                                                                            |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Renderer #2 root   | [`apps/web/src/components/OfficeFloor.jsx`](../../apps/web/src/components/OfficeFloor.jsx), [`officeFloor/`](../../apps/web/src/components/officeFloor/)                                                                                                                                                            |
| Mode toggle        | [`apps/web/src/state/officeViewModeStore.js`](../../apps/web/src/state/officeViewModeStore.js)                                                                                                                                                                                                                      |
| Geometry kernel    | [`apps/web/src/utils/officeFloorPlan.js`](../../apps/web/src/utils/officeFloorPlan.js), [`officeFloorMovement.js`](../../apps/web/src/utils/officeFloorMovement.js), [`officeFloorReach.js`](../../apps/web/src/utils/officeFloorReach.js), [`officeFloorWander.js`](../../apps/web/src/utils/officeFloorWander.js) |
| Mount-one renderer | [`apps/web/src/components/OfficeLayer.jsx`](../../apps/web/src/components/OfficeLayer.jsx) (`onFloor` guards)                                                                                                                                                                                                       |
| Agent test map     | [`docs/agents/isometric-floor-tests.md`](agents/isometric-floor-tests.md)                                                                                                                                                                                                                                           |
| Full floor suite   | `npm run test:floor`                                                                                                                                                                                                                                                                                                |

`test:affected` pulls `ISOMETRIC_FLOOR_BLAST_TESTS` when the diff touches the paths above (see `scripts/test-affected-lib.mjs`). Add new floor tests to that list and the agent doc — `scripts/test-affected.test.mjs` now enforces the list half of that (every `apps/web/test/officeFloor*` suite on disk must be listed), because the instruction alone had silently missed ten of them.

## Office audio (baked assets + playback)

| Layer                       | Location                                                                                                                                                                                                                                                                                                    |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Baked assets                | [`apps/web/src/assets/audio/`](../apps/web/src/assets/audio/) — generated, never hand-edited                                                                                                                                                                                                                |
| Generator                   | [`scripts/generate-office-audio.sh`](../scripts/generate-office-audio.sh) (build-time only; `--dry-run` prints credit cost)                                                                                                                                                                                 |
| Continuous bed              | [`apps/web/src/utils/officeRoomTone.js`](../apps/web/src/utils/officeRoomTone.js), [`hooks/useOfficeRoomTone.js`](../apps/web/src/hooks/useOfficeRoomTone.js)                                                                                                                                               |
| Sampled cues                | [`apps/web/src/utils/officeCueSamples.js`](../apps/web/src/utils/officeCueSamples.js) + [`officeCuePlayers.js`](../apps/web/src/utils/officeCuePlayers.js) (`playOfficeCue` / diegetic `playPropCues`), used by [`useOfficeSoundscape.js`](../apps/web/src/hooks/useOfficeSoundscape.js) and floor prop use |
| Synth cues + shared context | [`apps/web/src/utils/agentChimes.js`](../apps/web/src/utils/agentChimes.js) (exports `getContext`)                                                                                                                                                                                                          |
| Floor→layer cue bridge      | `onFloorCue` in [`officeFloorBridge.js`](../apps/web/src/components/officeFloor/officeFloorBridge.js) → `handleFloorCue` in `OfficeLayer.jsx`; footsteps come from `useWalkAnimation`'s `onLeg`, surface/pan from `floorSurfaceAt` / `stereoPanForTile` in `officeFloorPlan.js`                             |
| Sound gate                  | `tryAgentSound` in [`apps/web/src/ArchiSlop.jsx`](../apps/web/src/ArchiSlop.jsx) — **returns whether it let the call through**; the bed depends on that to stop when muted mid-session                                                                                                                      |
| Docs                        | [`docs/audio-assets.md`](audio-assets.md) (pipeline + licensing), [`docs/office-parody.md`](office-parody.md) §6                                                                                                                                                                                            |

Four coupling traps worth knowing before you touch this:

- **Changing the cue peak ceiling rebalances every cue.** Assets are peak-normalized to −3 dBFS and `officeCueSamples.js` derives each playback gain as the old synth `peakGain` ÷ 0.708. Change `CUE_TARGET_PEAK_DB` in the generator and you must update that gain table too, or every cue silently shifts level.
- **`agentChimes.js` has no test of its own**, so basename matching finds nothing for it. The blast-radius rule covers it explicitly — along with the `.mp3` assets themselves, since a regenerated asset is a behaviour change.
- **A `SAMPLES` row whose `.mp3` does not exist is a build failure, not a fallback.** Vite resolves the `import` at build time. Add the manifest row and generate the asset _first_, wire `officeCueSamples.js` last. Everything else about a new cue (the synth fallback, the trigger, the weight) can land before the asset does — and should, because that keeps the moment audible while the asset is pending.
- **A cue needs a row in `SYNTH_CUE_PLAYERS` or it is silent on first play.** Sampling is best-effort; the fallback is what makes that safe. `officeCuePlayers.test.js` asserts every `SOUNDSCAPE_CUES` and `SAMPLED_CUES` entry has one, and that every `FLOOR_PROP_USES` entry has a `cuesForProp` row — the guard that would have caught the whiteboard being reachable and silent for three slices.

## Metaphor3D (schema → ladder → scenes)

| Layer           | Location                                                                                                                                                                                                                                           |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shared schema   | [`packages/shared/src/metaphorSchema.ts`](../packages/shared/src/metaphorSchema.ts), [`metaphorSanitizer.ts`](../packages/shared/src/metaphorSanitizer.ts)                                                                                         |
| USDA mapping    | [`packages/shared/src/metaphorUsda.ts`](../packages/shared/src/metaphorUsda.ts), [`metaphorUsdaFields.ts`](../packages/shared/src/metaphorUsdaFields.ts)                                                                                           |
| Server ladder   | [`apps/server/src/tools/metaphorDslTool.js`](../apps/server/src/tools/metaphorDslTool.js), [`agents/metaphorSyntaxFixer.js`](../apps/server/src/agents/metaphorSyntaxFixer.js), `prompts/metaphor*`                                                |
| Layouts         | [`apps/web/src/utils/metaphorLayouts/`](../apps/web/src/utils/metaphorLayouts/)                                                                                                                                                                    |
| Scenes + chrome | [`apps/web/src/components/metaphorScenes/`](../apps/web/src/components/metaphorScenes/), [`MetaphorRenderer.jsx`](../apps/web/src/components/MetaphorRenderer.jsx)                                                                                 |
| Bench           | [`apps/server/scripts/benchMetaphor.js`](../apps/server/scripts/benchMetaphor.js) — read `expectationMatch`, not `acceptRate`                                                                                                                      |
| Tests           | `METAPHOR_BLAST_TESTS` in [`scripts/test-affected-lib.mjs`](../scripts/test-affected-lib.mjs) — every metaphor suite across all three workspaces, kept complete for `apps/web/test/` by a reverse-direction test rather than a hand-counted number |
| Docs            | [`docs/guide/validation.md`](guide/validation.md) § Metaphor3D, [`docs/automations/metaphor3d.md`](automations/metaphor3d.md), [`docs/agents/domains/metaphor3d.md`](agents/domains/metaphor3d.md)                                                 |

Adding a **kind** is a ten-place change — the list is in
[`docs/agents/domains/metaphor3d.md`](agents/domains/metaphor3d.md).

> This area had **no** blast-radius rule until 2026-08-30 and relied on the basename mirror alone,
> so editing `metaphorSanitizer.ts` selected `metaphorSanitizer.test.ts` and nothing else — not the
> server contract tests, not any of the 30-odd web suites built on the same schema. Compare
> `mermaidSanitizer`, `chartSchema` and `formsA2ui`, which have carried explicit cross-workspace
> rules from the start.

## Canvas graph edit (one family, four shared seams)

| Layer           | Location                                                                                                                                                                                             |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dispatcher      | `graphEditAdapterFor` in [`apps/web/src/utils/canvasGraphEdit.js`](../apps/web/src/utils/canvasGraphEdit.js)                                                                                         |
| DOM hit-test    | [`apps/web/src/utils/diagramGraphEditNodeResolve.js`](../apps/web/src/utils/diagramGraphEditNodeResolve.js) (mermaid / infographic / mindmap / sequence only)                                        |
| Metaphor bridge | [`apps/web/src/components/metaphorScenes/MetaphorGraphEditBridge.jsx`](../apps/web/src/components/metaphorScenes/MetaphorGraphEditBridge.jsx) — bypasses the DOM resolver; three.js owns hit-testing |
| Family mutators | `apps/web/src/utils/mermaid*Edit.js`, `infographicGraphEdit.js`, `chartGraphEdit.js`, `metaphor*Edit.js`                                                                                             |
| Shared helpers  | `pickParallelEdgeRef` (flowchart / state / class / ER), `findSequenceMessageRange` (a **deliberately** separate third implementation — do not fork a fourth)                                         |
| Tests           | `GRAPH_EDIT_BLAST_TESTS` in [`scripts/test-affected-lib.mjs`](../scripts/test-affected-lib.mjs) (20 files, ~6 s)                                                                                     |
| Docs            | [`docs/canvas-graph-edit.md`](canvas-graph-edit.md), recipe [`add-graph-edit-family.md`](recipes/add-graph-edit-family.md)                                                                           |

`DiagramCanvas.jsx` is on the ratchet at **1864 lines and may not grow** — a new family extracts,
it does not append. The 2026-08-28/29 colon-less-ER defect crossed the `pickParallelEdgeRef` seam
between the ER and class families, which is exactly the class of break the basename mirror cannot
see.

## Agent tooling (diff-scoped tests + verify)

| Layer      | Location                                                                                                                                                                                                                        |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Resolver   | [`scripts/test-affected-lib.mjs`](../scripts/test-affected-lib.mjs) (`resolveAffectedTests`, `BLAST_RADIUS_RULES`, `AGENT_TOOLING_BLAST_TESTS`)                                                                                 |
| Classifier | [`scripts/check-affected-lib.mjs`](../scripts/check-affected-lib.mjs) (`classifyChangedFiles` — any `scripts/` path is `root` → full `npm run check`)                                                                           |
| Runners    | [`scripts/test-affected.mjs`](../scripts/test-affected.mjs), [`scripts/check-affected.mjs`](../scripts/check-affected.mjs), [`scripts/run-server-tests.mjs`](../scripts/run-server-tests.mjs)                                   |
| Tests      | [`scripts/test-affected.test.mjs`](../scripts/test-affected.test.mjs), [`scripts/check-affected.test.mjs`](../scripts/check-affected.test.mjs), [`scripts/verify-agent-infra.test.mjs`](../scripts/verify-agent-infra.test.mjs) |

`npm run test:affected` pulls `AGENT_TOOLING_BLAST_TESTS` when the diff touches the scripts above (see `scripts/test-affected-lib.mjs`). `*-lib.mjs` edits also basename-match the runner `*.test.mjs` (e.g. `test-affected-lib.mjs` → `test-affected.test.mjs`). `check:affected` still runs the full gate for any `scripts/` change — intentional; see [`docs/agents/sensors.md`](agents/sensors.md) § Known flake.

**Strict islands (ADR-0006).** `packages/eslint-config/typeCheckedIsland.js` and `apps/server/tsconfig.strict.json` are the two hand-maintained halves of the same server island, and both select [`scripts/verify-strict-islands.test.mjs`](../scripts/verify-strict-islands.test.mjs). Neither did until 2026-09-02: `packages/eslint-config/` matches no rule, no basename mirror and none of the four fallback prefixes, so it selected **nothing at all**, and the tsconfig fell back to the server workspace, which never runs `scripts/*.test.mjs`. The sensor that watches for drift between them was unreachable from the only two files that can cause it. Note the rule is server-only: the sensor reads `apps/server/tsconfig.strict.json` alone.

## Verification commands (quick reference)

| Scope                         | Command                                                                 |
| ----------------------------- | ----------------------------------------------------------------------- |
| Diff-scoped (agents)          | `npm run check:affected`                                                |
| Diff-scoped tests only        | `npm run test:affected`                                                 |
| Shared only                   | `npm run check:fast`                                                    |
| Default (wire via `npm test`) | `npm run check`                                                         |
| Before PR / local CI parity   | `npm run check:full`                                                    |
| Wire + doc paths only         | `npm run check:wire`                                                    |
| Doc links only                | `npm run verify:doc-paths` (scans `docs/guide/` and `docs/agents/` too) |
| Server strict TS islands      | `npm run typecheck:strict -w apps/server`                               |

See [`docs/guide/coding-agents.md`](guide/coding-agents.md) for the full agent verification table and PR checklist.
