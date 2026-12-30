import { SystemMessage, HumanMessage } from '@langchain/core/messages';
import { createAgent } from 'langchain';
import { createDiagramTools } from './diagramTools.js';
import {
  appendLanguageInstruction,
  appendProseLanguageInstruction,
  MATCH_USER_LANGUAGE_RULE
} from '@archislop/shared';
import { redactSecrets } from '../utils/redactSecrets.js';
import { createDiagramAgentMiddleware } from './agentGraphConfig.js';
import { recordAgentTurn } from '../metrics/agentTurnMetrics.js';
import { invokeMermaidWithRepair } from './mermaidInvokeWithRepair.js';
import { extractTextContent } from '../utils/extractTextContent.js';
import {
  captureMessagesFromStreamEvent,
  extractFinalMessage,
  normalizeAgentStreamEvent,
  streamChatModelToClient,
  toLangChainMessages
} from './_lib/diagramAgentHelpers.js';
import {
  resolveInvokeKeepaliveIntervalMs,
  runInvokeWithStreamingKeepalive
} from './_lib/diagramAgentStreaming.js';
import { createDiagramAgentCache } from './_lib/diagramAgentCache.js';
import { createLazyAgentService } from './_lib/createLazyAgentService.js';
export {
  createCurrentDiagramContextMessage,
  createPeerInfographicContextMessage,
  extractMermaidFromAssistantResult,
  formatAgentInvokeFailure
} from './mermaidUserContentPrompts.js';

export {
  shouldAttemptSyntaxRepair,
  buildSyntaxRepairInstruction,
  buildPatchRequiredInstruction,
  buildDiagramMutationSystemMessage,
  buildSyntaxGuidanceSystemMessage
} from './mermaidRepairPrompts.js';

export {
  captureMessagesFromStreamEvent,
  extractFinalMessage,
  normalizeAgentStreamEvent,
  resolveInvokeKeepaliveIntervalMs,
  runInvokeWithStreamingKeepalive,
  toLangChainMessages
};

export { extractLastAttemptedMermaidSource } from './mermaidInvokeWithRepair.js';

import {
  createLlmChatModel,
  createOpenRouterModel,
  normalizeModelProfile,
  resolveLlmBackend,
  resolveModelId,
  resolveOpenRouterModelId
} from './llmProvider.js';

export {
  createDeepSeekChatModel,
  createOpenRouterModel,
  createVertexChatModel,
  DEFAULT_DEEPSEEK_MODEL_FAST,
  DEFAULT_DEEPSEEK_MODEL_QUALITY,
  DEFAULT_OPENROUTER_MODEL_FAST,
  DEFAULT_OPENROUTER_MODEL_QUALITY,
  DEFAULT_VERTEX_MODEL_FAST,
  DEFAULT_VERTEX_MODEL_QUALITY,
  isLlmConfigured,
  LlmNotConfiguredError,
  normalizeModelProfile,
  resolveDeepSeekModelId,
  resolveDecorativeModelLabel,
  resolveLlmBackend,
  resolveLlmModelLabel,
  resolveModelId,
  resolveOpenRouterModelId,
  resolveVertexModelId
} from './llmProvider.js';
const INTENT_PROFILE_DEFAULTS = {
  temperature: 0.7,
  topP: 1,
  maxNodes: 25,
  styleGuide: 'balanced',
  persona: 'creative architect'
};

import {
  isTransformMode,
  buildFocusScopeInstructions,
  buildAnalyzeFocusInstructions,
  clampRussDepth,
  buildTransformUserContent,
  buildAdvisorSuggestionBlock,
  ANALYSIS_SYSTEM_PROMPT,
  ANALYSIS_CRITIQUE_SYSTEM_APPEND,
  ANALYSIS_EXPLAIN_SYSTEM_APPEND,
  buildCritiqueTask,
  buildExplainTask
} from './mermaidAnalysisPrompts.js';

export {
  TRANSFORM_MODEL_LIMITS,
  RUSS_TRANSFORM_MAX_TOKENS,
  isTransformMode,
  buildFocusScopeInstructions,
  buildAnalyzeFocusInstructions,
  clampRussDepth,
  russTransformModelOptions,
  transformModeModelOptions,
  buildTransformUserContent
} from './mermaidAnalysisPrompts.js';

export { inferMermaidTopKeyword } from '@archislop/shared';

async function withTransformContext(stateStore, context, fn) {
  stateStore.setTransformContext(context);
  try {
    return await fn();
  } finally {
    stateStore.clearTransformContext();
  }
}

const SYSTEM_PROMPT = `You are ArchiSlop, an agent that helps edit Mermaid diagrams.

When the user asks for a diagram change:
- Prefer the injected current diagram context; call get_diagram_state at most once if you truly need to confirm revision or state.
- Produce complete Mermaid source, not a partial diff.
- For a satisfied request: call apply_mermaid_patch once with the full updated diagram, then briefly summarize what changed in prose only — do not call tools again after an accepted patch (unless the tool returned accepted:false and you must repair).
- Keep valid Mermaid syntax and preserve useful existing nodes unless the user asks to replace them.
- The user cannot call tools. Never ask the user to call get_diagram_state or apply_mermaid_patch.
- Do not mention internal tool names in user-facing replies.
- Short requests like "simplify it", "make it clearer", or "current diagram" refer to the current diagram.

Mode boundary (Mermaid is for relationships and flow):
- Mermaid is the right fit for flowcharts, sequence diagrams, class/state diagrams, ER diagrams, journeys, timelines, gantt, agentflow-beta (agentic/multi-agent pipelines with tools, decisions, failure paths), and usecase-beta (actors vs a system boundary) — anything where nodes-and-edges or ordered steps carry the meaning; both beta types need the -beta suffix in the keyword.
- If the user is asking for a *data visualization* (bar chart, line chart, scatter, heatmap, etc.), the chart mode (Vega-Lite) is the better fit; you may briefly say so in prose, but still answer in Mermaid if the user explicitly stayed in this mode.
- If the user is asking for a *narrative infographic* (hero numbers, KPI tiles, summary panels), the infographic mode is the better fit; same guidance.

${MATCH_USER_LANGUAGE_RULE}
- When the user's request is in Chinese (or another non-English language), keep all diagram labels, node text, and prose summaries in that same language — never translate unprompted.

When the user asks a general question, answer concisely.`;

function defaultChatModelFactory(env, options) {
  return createLlmChatModel(env, options);
}

import {
  STREAM_ERROR_NO_MUTATION_REVISION,
  emitIntentTransformStreamResult
} from './_lib/diagramAgentStreamResult.js';

export { STREAM_ERROR_NO_MUTATION_REVISION, emitIntentTransformStreamResult };

/** God funnels.test.mjs requires recordAgentTurn( to stay in this hub file. */
async function invokeWithRepair(
  agent,
  messages,
  {
    requirePatch = false,
    emit,
    mode,
    profile,
    modelLabel,
    stableAgent,
    resolveRepairAgent = null,
    peerContext,
    abortSignal,
    focusNode = null
  } = {},
  stateStore,
  env
) {
  return invokeMermaidWithRepair(
    agent,
    messages,
    {
      requirePatch,
      emit,
      mode,
      profile,
      modelLabel,
      stableAgent,
      resolveRepairAgent,
      peerContext,
      abortSignal,
      focusNode
    },
    {
      stateStore,
      env,
      onAgentTurnComplete: (turn) => recordAgentTurn(turn, { env })
    }
  );
}

export function createMermaidLangChainAgent({
  stateStore,
  env = process.env,
  createAgentImpl = createAgent,
  chatModelFactory = defaultChatModelFactory
}) {
  const tools = createDiagramTools({ stateStore });
  const cache = createDiagramAgentCache({
    env,
    systemPrompt: SYSTEM_PROMPT,
    tools,
    chatModelFactory,
    createAgentImpl,
    middleware: createDiagramAgentMiddleware(env)
  });

  /** Prompt-bar Go (`applyIntent`) and generic `invoke` — does not use transform/Russ sampling. */
  const getDefaultAgent = cache.getDefaultAgent;

  /** Shape buttons Gilfoyle / Erlich / Russ / Align — hotter tiers apply only to Russ via `russTransformModelOptions`. */
  function getTransformAgent(mode, profile = 'fast', russDepth) {
    const safeMode = isTransformMode(mode) ? mode : 'gilfoyle';
    return cache.getTransformAgent(safeMode, profile, russDepth);
  }

  const getAnalysisModel = cache.getAnalysisModel;
  const resolveModelLabel = cache.resolveModelLabel;

  async function invokeMutation(agent, userMessages, opts, emit) {
    return invokeWithRepair(agent, userMessages, { ...opts, emit }, stateStore, env);
  }

  return {
    async invoke({ messages, modelProfile }) {
      const agent = getDefaultAgent(modelProfile);
      return invokeWithRepair(
        agent,
        messages,
        {
          mode: 'invoke',
          profile: normalizeModelProfile(modelProfile),
          modelLabel: resolveModelLabel(modelProfile)
        },
        stateStore,
        env
      );
    },

    async applyIntent({
      prompt,
      settings,
      focusNode,
      modelProfile,
      emit,
      peerContext,
      abortSignal,
      uiLocale
    }) {
      const resolvedSettings = { ...INTENT_PROFILE_DEFAULTS, ...settings };
      const focusScope = buildFocusScopeInstructions(focusNode);

      const userContent = appendLanguageInstruction(
        `Interpret and apply the user's requested diagram change strictly according to their wording.

Broad or short requests (for example a single topic name) still require a concrete diagram now: choose a sensible default overview (main entities and flows) instead of asking the user for clarification.

Settings (response shaping only):
- temperature: ${resolvedSettings.temperature}
- topP: ${resolvedSettings.topP}
- maxNodes: ${resolvedSettings.maxNodes}
- styleGuide: ${resolvedSettings.styleGuide}
- persona: ${resolvedSettings.persona}

User request:
${prompt}${focusScope}`,
        prompt,
        stateStore.getSlot('mermaid').diagramSource,
        { uiLocale }
      );

      const agent = getDefaultAgent(modelProfile);
      return invokeMutation(
        agent,
        [{ role: 'user', content: userContent }],
        {
          requirePatch: true,
          mode: 'go',
          profile: normalizeModelProfile(modelProfile),
          modelLabel: resolveModelLabel(modelProfile),
          stableAgent: getDefaultAgent('fast'),
          resolveRepairAgent: (profile) => getDefaultAgent(profile),
          peerContext,
          abortSignal,
          focusNode
        },
        emit
      );
    },

    async applyTransformIntent({
      mode,
      focusNode,
      modelProfile,
      emit,
      russDepth,
      abortSignal,
      advisorPrompt,
      uiLocale
    }) {
      const depth = mode === 'russ' ? clampRussDepth(russDepth ?? 1) : null;
      return withTransformContext(stateStore, { mode, russDepth: depth }, async () => {
        const currentState = stateStore.getSlot('mermaid');
        const transformAgent = getTransformAgent(mode, modelProfile, russDepth);
        const focusScope = buildFocusScopeInstructions(focusNode);

        return invokeMutation(
          transformAgent,
          [
            {
              role: 'user',
              content: appendLanguageInstruction(
                buildTransformUserContent({
                  mode,
                  diagramSource: currentState.diagramSource,
                  focusScope,
                  russDepth,
                  advisorPrompt
                }),
                currentState.lastUserPrompt,
                currentState.diagramSource,
                advisorPrompt,
                { uiLocale }
              )
            }
          ],
          {
            requirePatch: true,
            mode,
            profile: normalizeModelProfile(modelProfile),
            modelLabel: resolveModelLabel(modelProfile),
            // Hot Russ (and Erlich at temp 0.82) agents can produce prose-without-patch or
            // high-entropy token soup at deeper tiers. Fall back to the stable fast non-transform
            // agent for the patch_retry turn so we're not just rolling the same dice twice.
            stableAgent: getDefaultAgent('fast'),
            resolveRepairAgent: (profile) => getDefaultAgent(profile),
            abortSignal,
            focusNode
          },
          emit
        );
      });
    },

    async applyStyleIntent({ prompt, settings, abortSignal }) {
      const resolvedSettings = { ...INTENT_PROFILE_DEFAULTS, ...settings };
      const currentState = stateStore.getSlot('mermaid');

      return invokeWithRepair(
        getDefaultAgent('fast'),
        [
          {
            role: 'user',
            content: `Apply a visual styling update to the current Mermaid diagram.\n\nHard requirements:\n- Preserve the diagram structure and all semantic nodes and edges unless the user explicitly asks to change them.\n- You MUST keep or add a top Mermaid init directive in this exact supported form: %%{init: {...}}%%.\n- Use valid JSON inside the init directive.\n- You may update theme, look, themeVariables, themeCSS, and flowchart.curve.\n- You may add Mermaid classDef and class lines only for visual styling.\n- You MUST call apply_mermaid_patch with the full Mermaid source.\n- Do not return only text; apply the style patch.\n\nCurrent committed diagram:\n\`\`\`mermaid\n${currentState.diagramSource}\n\`\`\`\n\nCurrent style config:\n${JSON.stringify(currentState.styleConfig)}\n\nRespect these settings for response style only:\n- temperature: ${resolvedSettings.temperature}\n- topP: ${resolvedSettings.topP}\n- maxNodes: ${resolvedSettings.maxNodes}\n- styleGuide: ${resolvedSettings.styleGuide}\n- persona: ${resolvedSettings.persona}\n\nUser style request:\n${prompt}`
          }
        ],
        {
          requirePatch: true,
          mode: 'style',
          profile: 'fast',
          modelLabel: resolveModelLabel('fast'),
          resolveRepairAgent: (profile) => getDefaultAgent(profile),
          abortSignal
        },
        stateStore,
        env
      );
    },

    async applyAnalyzeIntent({ kind, focusNode, modelProfile, emit, advisorPrompt, uiLocale }) {
      const state = stateStore.getSlot('mermaid');
      const focusScope = buildAnalyzeFocusInstructions(focusNode, kind);
      const stakeholderBlock = buildAdvisorSuggestionBlock(advisorPrompt);
      const task =
        kind === 'jared'
          ? buildCritiqueTask(focusNode, focusScope, state.diagramSource)
          : buildExplainTask(focusNode, focusScope, state.diagramSource);
      const scopedTask = stakeholderBlock ? `${task}${stakeholderBlock}` : task;
      const humanPrefix = focusNode?.id ? `${focusScope.trim()}\n\n` : '';
      const diagramBlock = `\`\`\`mermaid\n${state.diagramSource}\n\`\`\``;
      const analysisBody = appendProseLanguageInstruction(
        `${humanPrefix}${scopedTask}\n\n${diagramBlock}`,
        state.lastUserPrompt,
        state.diagramSource,
        advisorPrompt,
        { uiLocale }
      );

      const profile = normalizeModelProfile(modelProfile);
      const backend = resolveLlmBackend(env, profile);
      const modelId = resolveModelId(env, profile, backend);
      let analysisModel = getAnalysisModel(backend, modelId, kind);

      const analysisSystem =
        kind === 'jared'
          ? `${ANALYSIS_SYSTEM_PROMPT}${ANALYSIS_CRITIQUE_SYSTEM_APPEND}`
          : `${ANALYSIS_SYSTEM_PROMPT}${ANALYSIS_EXPLAIN_SYSTEM_APPEND}`;
      const messages = [new SystemMessage(analysisSystem), new HumanMessage(analysisBody)];

      if (typeof emit === 'function') {
        emit({ type: 'phase', id: 'analyze_stream', label: 'Streaming analysis…' });
        try {
          const fullText = await streamChatModelToClient(analysisModel, messages, emit, {
            modelId,
            callId: `analyze-mermaid-${kind}`
          });
          return { message: fullText.trim() || 'Done.', raw: null };
        } catch (error) {
          emit({
            type: 'error',
            message: redactSecrets(error instanceof Error ? error.message : String(error))
          });
          if (backend === 'vertex' && env.OPENROUTER_API_KEY) {
            const orModel = resolveOpenRouterModelId(env, profile);
            analysisModel = createOpenRouterModel(env, {
              model: orModel,
              temperature: kind === 'jared' ? 0.52 : 0.42,
              maxTokens: 1800
            });
            try {
              const fallbackText = await streamChatModelToClient(analysisModel, messages, emit, {
                modelId: orModel,
                callId: `analyze-mermaid-${kind}-fallback`
              });
              return { message: fallbackText.trim() || 'Done.', raw: null };
            } catch {
              // fall through to invoke attempts
            }
          }
          const fallback = await analysisModel.invoke(messages).catch(() => null);
          const text = fallback ? extractTextContent(fallback.content) : '';
          return { message: text || 'Analysis failed.', raw: null };
        }
      }

      const response = await analysisModel.invoke(messages);
      return {
        message: extractTextContent(response.content).trim() || 'Done.',
        raw: response
      };
    }
  };
}

/**
 * Lazy wrapper that defers agent construction until the first call.
 * Satisfies {@link import('@archislop/shared').DiagramAgentService} with
 * `invoke` and `applyStyleIntent` — both mermaid-only optional methods.
 */
export function createLazyMermaidAgentService({ stateStore, env = process.env }) {
  return createLazyAgentService({
    contentType: 'mermaid',
    stateStore,
    env,
    buildService: () => createMermaidLangChainAgent({ stateStore, env }),
    streamLabels: {
      analyze: 'Analyzing diagram…',
      intent: 'Applying your request…',
      transform: 'Transforming diagram…'
    },
    transformExtraFields: ['advisorPrompt'],
    analyzeExtraFields: ['advisorPrompt'],
    supportsInvoke: true,
    supportsStyleIntent: true
  });
}

export { INTENT_PROFILE_DEFAULTS };
