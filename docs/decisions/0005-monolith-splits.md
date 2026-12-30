# ADR-0005: Splitting monolithic files for agent-friendly editing

**Status:** In progress (extraction underway)

## Context

A handful of files in `apps/web` and `apps/server` have grown into 1 000–4 000 LOC
monoliths. Concretely, before this ADR landed:

| File                                              | LOC   | Shape                                                               |
| ------------------------------------------------- | ----- | ------------------------------------------------------------------- |
| `apps/web/src/App.jsx`                            | 4 292 | One component with 143 hooks + 38 inline helpers + 4 000 LOC of JSX |
| `apps/server/src/mcp/mcpServer.js`                | 1 551 | One closure registering 14 tools + 4 resources inline               |
| `apps/web/src/components/InsightsPane.jsx`        | 1 475 | Single component                                                    |
| `apps/server/src/agents/mermaidLangChainAgent.js` | 1 350 | Agent loop + repair flow + finalize in one module                   |
| `apps/web/src/components/DiagramCanvas.jsx`       | 1 376 | Renderer + selection + diff + highlight                             |

For coding agents, these are bottleneck files: every feature in the area requires
a long-context edit, and unrelated work serializes through the same file.

## Decision

Split each monolith along seams that already exist in the code. Always preserve
wire contracts; the integration test suites (`copilotRoute.test.js`,
`mcpServer.test.js`, web Vitest suite) catch regressions.

The default extraction pattern is **closure-helper-to-sibling-module**: pure helpers
move to a co-located `*Helpers.{js,ts}` module, then per-feature blocks move to
their own files that import from the shared helpers + take a `ctx` argument when
they need access to outer-closure state.

## Progress

### `mcpServer.js` / `mcpServerBuild.js` (~1 542 → ~157 LOC in `mcpServerBuild.js`)

- ✅ Helpers extracted to `apps/server/src/mcp/mcpHelpers.js`
  (`textResult`, `jsonResult`, `safeError`, `humanOnlyMcpToolBlocked`,
  `originFromMcpEntry`, `requireRegisteredAgent`, `pairingFailureMessage`).
- ✅ Binding snapshot extracted to `apps/server/src/mcp/mcpBindingSnapshot.js`.
- ✅ Per-tool modules under `apps/server/src/mcp/tools/`:
  `registerGetMcpBinding`, `registerGetSessionBootstrap`,
  `registerOpenSessionPairing`, `registerAgentHandshakeTools` (agent registration,
  handshake polling, session-event subscribe/wait), `registerDiagramSessionTools`
  (`get_session_state`, `open_diagram_canvas`, `propose_diagram_edit`),
  `registerMcpCollaborationInsightTools` (insights, proposals, focus, react),
  `registerMcpSessionNavigationTools` (welcome, events, dashboard, proposal/handshake
  review MCP Apps, web companion, focus picker, compose insight),
  `registerHumanOnlyAppTools`
  (four human-only stubs), `registerMcpSessionResources` (four session resources),
  `registerJoinSession` (`join_session` MCP App tool), and
  `registerMcpCollaborationGuidePrompt`.
- ✅ Streamable HTTP transport (`createMcpHandler`, initialize/close plumbing) →
  `apps/server/src/mcp/mcpStreamableHttpHandler.js`. Tool composition →
  `mcpServerBuild.js`; `mcpServer.js` is a barrel re-exporting both for existing imports.

### Shared repair ladder (agent maintainability)

- ✅ `invokePatchAgentWithRepair` in
  `apps/server/src/agents/_lib/invokePatchAgentWithRepair.js` — immutable-transcript
  repair loop shared by chart, metaphor3d, anything, and forms agents.
  Mermaid and Infographic keep bespoke loops (stable-agent fallback) until they
  converge on the same helper.

### `App.jsx` / `ArchiSlop.jsx` (4 292 → 12 LOC entry + ~1 031 LOC shell, -~3 250 LOC total)

- ✅ Module-scope helpers extracted to `apps/web/src/utils/app*.js`
  (`appConfetti`, `appToolLabels`, `appStreamDebug`, `appInsightHelpers`,
  `appSessionLocation`, `appActionPersonas`).
- ✅ Icon components extracted to `apps/web/src/components/AppIcons.jsx`.
- ✅ Action-persona UI bits extracted to
  `apps/web/src/components/ActionPersonaBits.jsx`.
- ✅ `AiCornerControlsInner` (~115 LOC) extracted to its own file.
- ✅ `useSyncVisualViewportHeight` extracted to
  `apps/web/src/hooks/useSyncVisualViewportHeight.js`.
- ✅ **Entry split:** `App.jsx` is now a 12-line `UiLocaleProvider` wrapper;
  the shell lives in `apps/web/src/ArchiSlop.jsx`.
- ✅ **Feature hooks:** `useVoiceInput`, `useStyleEdits`, `useSubmitIntent`, `useAnalyzeFlow` under `hooks/`.
- ✅ **Feature modules:** `features/insights/InsightsSlot.jsx` (Thinking pane
  wiring + `useCritiqueActionableUi`), `features/ceremony/CeremonyOverlaysSlot.jsx`,
  `features/session/` (`useSessionCollaboration`, `useSessionHydrate`,
  `SessionCollaborationSlot`), `features/prompt/` (`useSlopitectTips`,
  `useRadialMenu`, `useRadialActionHandler`, `SlopitectTipSlot`), `features/advisor/useAdvisorShell`,
  `features/desk/` (`useOfficeBoot`, `useEntryDeskFlow`, `ModeRevealSlot`,
  `DeskBottomActionsSlot`), `features/ceremony/useRunCeremony.js`,
  `features/shell/BrandChromeSlot.jsx`, `features/streaming/useRunStreamingAgent.js`,
  `features/streaming/useAnimateAcceptedSource.js`, `features/canvas/useDiagramAutoFix.js`,
  `features/insights/useDiagramChangeHighlight.js`, `features/insights/useFixFromCritique.js`,
  `features/insights/useExplainDumbDown.js`, `features/insights/useRetryFailedInsight.js`,
  `features/insights/useInsightsAutoClose.js`, `features/canvas/useDiagramManualSync.js`,
  `features/session/useClearDiagram.js`, `features/session/useSessionCacheLifecycle.js`,
  `features/shell/useAppStatus.js`, `features/shell/OfficeLayerSlot.jsx`,
  `features/shell/ShellBottomRowSlot.jsx`, `features/shell/buildAppShellClassName.js`,
  `features/shell/useShellRefSync.js`, `features/prompt/RadialMenuSlot.jsx`,
  `features/advisor/useAdvisorPause.js`, `features/streaming/useLiveRunContext.js`,
  `features/canvas/DiagramCanvasSlot.jsx`, `features/insights/ThinkingPaneSlot.jsx`,
  `features/insights/useCritiqueActionableSelection.js`,
  `features/ceremony/useGamificationPersistence.js`,
  `features/streaming/useAgentRunPipeline.js`, `features/shell/useShellAdvisorContext.js`,
  `features/insights/useThinkingPaneSlot.jsx`, `features/shell/AppWorkspaceSlot.jsx`,
  `features/session/useArchiSlopSessionState.js`, `features/session/useDiagramSessionRuntime.js`,
  `features/session/useCanvasInteractionRuntime.js`, `features/session/usePromptBufferSync.js`,
  `features/session/useTryAgentSound.js`, `features/session/useOfficeCollaborationHandlers.js`,
  `features/ceremony/useCeremonyOverlays.jsx`,
  `components/buildRadialActions.jsx`, `utils/appConstants.js`,
  `utils/formatFormAnswer.js`.
  (JSX that imports `components/` must not live under `utils/` — see
  `web-non-component-no-components` in `.dependency-cruiser.cjs`.)
- ⏳ Larger seam: lift remaining major JSX sections into wrapper components. Target: `ArchiSlop.jsx` < 1 000 LOC, mostly
  layout + composition. **Currently ~1 028 LOC** (upstream feature landings between splits are absorbed by session-hook extractions; target &lt; 1 000 LOC unchanged).

### Other targets

- ✅ **`mermaidLangChainAgent.js` (repair-prompt slice):** analysis/transform prompts
  were already in `mermaidAnalysisPrompts.js`; repair/mutation prompt builders →
  `mermaidRepairPrompts.js`. Hub **~1 156 → ~1 052 LOC**; invoke/repair loop and
  `recordAgentTurn` remain until `scripts/god/funnels.test.mjs` is updated in a human PR.
- ✅ **`mermaidLangChainAgent.js` (user-content slice):** diagram context messages,
  invoke-failure formatting, and assistant prose recovery →
  `apps/server/src/agents/mermaidUserContentPrompts.js`. Hub **~1 050 → ~961 LOC** (post-split
  dead-import cleanup).
- ✅ **`mermaidLangChainAgent.js` (invoke-repair slice):** patch/repair loop and syntax-fixer
  escalation → `apps/server/src/agents/mermaidInvokeWithRepair.js`. Hub **~961 → ~478 LOC**;
  `recordAgentTurn(` stays in the hub for God funnel wiring; service factory remains in the hub.
- ✅ **`infographicLangChainAgent.js` (user-content slice):** intent/analysis user
  message builders and assistant DSL recovery →
  `apps/server/src/agents/infographicUserContentPrompts.js`. Hub **~846 → ~734 LOC**;
  `invokeWithRepair` and service factory remain in the hub.
- ⏳ `InsightsPane.jsx`, `DiagramCanvas.jsx`, `RadialActionMenu.jsx`.
  Same pattern: extract helpers first, then per-feature modules.
- ✅ **`copilot.ts` (diagram REST slice):** blocking intent/transform/analyze/style
  and client state sync → `apps/server/src/routes/copilotDiagramHandlers.ts`;
  `copilotUserEdit.ts` already held user-edit. Router ~1 194 → ~723 LOC.
- ✅ **`copilot.ts` (collaboration slice):** proposals, handshakes, presence, invite,
  join-room, and session-events SSE →
  `apps/server/src/routes/copilotCollaborationRoutes.ts` via
  `registerCopilotCollaborationRoutes`. Router ~717 → ~404 LOC.
- ✅ **`diagramStore.js` (slice 1):** localStorage diagram cache + session wipe helpers
  → `apps/web/src/state/diagramCacheStorage.js`; `diagramStore.js` re-exports.
- ✅ **`diagramStore.js` (slice 2):** six-slot mode-switch peer sync helpers
  → `apps/web/src/state/diagramModeSwitch.js`; `diagramStore.js` re-exports.
- ✅ **`diagramStore.js` (slice 3):** shared HTTP timeouts/helpers →
  `apps/web/src/state/diagramStoreHttp.js`; AG-UI SSE streaming →
  `apps/web/src/state/diagramStoreStreaming.js`; `diagramStore.js` re-exports.
- ✅ **`diagramStore.js` (slice 4):** copilot REST mutations (sync, user-edit, intent/transform/analyze/style, render-error repair) →
  `apps/web/src/state/diagramStoreMutations.js`; `diagramStore.js` re-exports.
  Remaining: REST submitters bundle (see
  [`docs/agents/balanced-coupling-priorities.md`](../agents/balanced-coupling-priorities.md)
  § Next steps for agents). **Currently ~174 LOC** (down from ~945 before slices 1–4).

## Consequences

- Smaller files mean agents can edit one feature without scrolling through
  unrelated code; multiple agents can work in parallel without merge conflicts
  on a single hub file.
- The `ctx` indirection for per-tool / per-feature files adds one level of
  pointer-chasing for human readers; we accept that in exchange for navigability.
- The CLAUDE.md file-size budget table tracks remaining heavy hitters and is
  updated as each split lands.
