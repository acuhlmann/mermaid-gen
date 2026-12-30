/** Wire: Mermaid invoke + syntax-repair loop (extracted from mermaidLangChainAgent). */

import { computeLineDiffStats } from '../utils/patchLineStats.js';
import { classifyAgentTurnError } from '../metrics/agentTurnMetrics.js';
import { repairMermaidWithFixer, isSyntaxFixerAvailable } from './mermaidSyntaxFixer.js';
import { emitPlanBeat, emitServerMutationPlanBeats } from './planBeatMessages.js';
import {
  emitSyntaxFixerResult,
  emitSyntaxFixerStart,
  emitSyntaxFixerModelCall
} from './syntaxFixerTelemetry.js';
import {
  extractFinalMessage,
  extractLastAttemptedToolSource,
  extractToolFailureError,
  toLangChainMessages
} from './_lib/diagramAgentHelpers.js';
import { runAgentTurn } from './_lib/diagramAgentStreaming.js';
import {
  shouldAttemptSyntaxRepair,
  buildSyntaxRepairInstruction,
  buildPatchRequiredInstruction,
  buildDiagramMutationSystemMessage,
  buildSyntaxGuidanceSystemMessage
} from './mermaidRepairPrompts.js';
import {
  createCurrentDiagramContextMessage,
  createPeerInfographicContextMessage,
  extractMermaidFromAssistantResult,
  formatAgentInvokeFailure
} from './mermaidUserContentPrompts.js';
import {
  appendLastValidationError,
  buildAgentRunBudgetExceededMessage,
  isMermaidTransformConstraintError,
  MIN_AGENT_REPAIR_TURN_BUDGET_MS,
  MIN_SYNTAX_FIXER_BUDGET_MS,
  resolveAgentRepairAttemptProfile,
  resolveAgentRepairMaxAttempts,
  resolveAgentRunBudgetMs
} from '@archislop/shared';
import { createRunDeadlineSignal } from './_lib/agentRunDeadline.js';
import { normalizeModelProfile, resolveLlmBackend, resolveModelId } from './llmProvider.js';

/** Mermaid-specialized lookup of the last patch source attempted in this run. */
export function extractLastAttemptedMermaidSource(result) {
  return extractLastAttemptedToolSource(result, 'apply_mermaid_patch');
}

/** Above this combined line count the O(M*N) LCS diff gets noticeable; we still emit the artifact but skip the per-line tally. */
const PATCH_SUMMARY_DIFF_MAX_LINES = 800;

function emitPatchSummaryArtifact(emit, stateStore, beforeRevision, beforeSource) {
  if (typeof emit !== 'function') return;
  const after = stateStore.getSlot('mermaid');
  if (after.revisionId === beforeRevision) return;
  const afterSource = after.diagramSource;
  const beforeLineCount = typeof beforeSource === 'string' ? beforeSource.split('\n').length : 0;
  const afterLineCount = typeof afterSource === 'string' ? afterSource.split('\n').length : 0;
  let linesAdded = 0;
  let linesRemoved = 0;
  if (beforeLineCount + afterLineCount <= PATCH_SUMMARY_DIFF_MAX_LINES) {
    const stats = computeLineDiffStats(beforeSource, afterSource);
    linesAdded = stats.linesAdded;
    linesRemoved = stats.linesRemoved;
  }
  emit({
    type: 'artifact',
    kind: 'patch_summary',
    revisionId: after.revisionId,
    linesAdded,
    linesRemoved
  });
}

export async function invokeMermaidWithRepair(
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
  { stateStore, env, onAgentTurnComplete }
) {
  const initialSnap = stateStore.getSlot('mermaid');
  const beforeRevision = initialSnap.revisionId;
  const beforeSource = initialSnap.diagramSource;
  const peerInfographicPreface =
    peerContext?.contentType === 'infographic' && typeof peerContext.diagramSource === 'string'
      ? [createPeerInfographicContextMessage(peerContext.diagramSource)]
      : [];
  const syntaxGuidance = requirePatch
    ? buildSyntaxGuidanceSystemMessage({ stateStore, mode })
    : null;
  const baseMessages = [
    ...(requirePatch ? [buildDiagramMutationSystemMessage()] : []),
    ...(syntaxGuidance ? [syntaxGuidance] : []),
    ...peerInfographicPreface,
    createCurrentDiagramContextMessage(stateStore),
    ...toLangChainMessages(messages)
  ];

  const turnStarted = Date.now();
  const runProfile = normalizeModelProfile(profile);
  const runBudgetMs = resolveAgentRunBudgetMs(runProfile, env, mode);
  // Every model turn shares this deadline-capped signal so an in-flight call cannot
  // overrun the run budget; `abortSignal` stays untouched for user-stop detection.
  const runSignal = createRunDeadlineSignal({
    abortSignal,
    budgetMs: runBudgetMs,
    startedAt: turnStarted
  });
  let repairAttempts = 0;
  /** @param {{accepted: boolean, validator?: string | null, errorClass?: string | null}} sample */
  const finishTurn = (sample) => {
    onAgentTurnComplete({
      contentType: 'mermaid',
      mode: mode ?? 'unknown',
      model: modelLabel ?? null,
      profile: runProfile,
      durationMs: Date.now() - turnStarted,
      accepted: sample.accepted,
      validator: sample.validator ?? null,
      repairAttempts,
      sanitizerHits: 0,
      errorClass: sample.errorClass ?? null
    });
  };

  /**
   * @param {number} [minRemainingMs] Stop early when less than this much budget remains —
   * starting a unit of work that cannot finish inside the budget only delays the failure.
   */
  const stopReason = (minRemainingMs = 0) => {
    if (abortSignal?.aborted) {
      return {
        code: 'run_aborted',
        message: 'Agent run was stopped before completion.',
        errorClass: 'run-aborted'
      };
    }
    if (Date.now() - turnStarted >= runBudgetMs - minRemainingMs) {
      return {
        code: 'run_budget_exceeded',
        message: buildAgentRunBudgetExceededMessage(runProfile, runBudgetMs),
        errorClass: 'budget-exceeded'
      };
    }
    return null;
  };

  const finishStoppedRun = (reason, raw = null, lastValidationError = null) => {
    // Carry the last validator diagnostic into the failure message so the UI can show
    // WHY the run ran out of time (what was invalid), not just that it timed out.
    const message = appendLastValidationError(reason.message, lastValidationError);
    if (typeof emit === 'function' && reason.code === 'run_budget_exceeded') {
      emit({ type: 'error', code: reason.code, message });
    }
    finishTurn({ accepted: false, errorClass: reason.errorClass });
    return { message, raw, metadata: { error: lastValidationError ?? null, code: reason.code } };
  };

  const initialStop = stopReason();
  if (initialStop) {
    return finishStoppedRun(initialStop);
  }

  if (typeof emit === 'function') {
    emitServerMutationPlanBeats({
      emit,
      stateStore,
      mode,
      messages,
      focusNode,
      peerContext,
      contentType: 'mermaid'
    });
    emit({ type: 'phase', id: 'agent_run', label: 'Planning and executing tools…' });
  }

  let firstResult;
  try {
    firstResult = await runAgentTurn({
      agent,
      inputMessages: baseMessages,
      emit,
      env,
      abortSignal: runSignal,
      patchToolName: 'apply_mermaid_patch',
      contentType: 'mermaid',
      emitDraftPreview: false,
      modelFallback: modelLabel ?? ''
    });
  } catch (error) {
    const stop = stopReason();
    if (stop) return finishStoppedRun(stop);
    finishTurn({ accepted: false, errorClass: 'invoke-error' });
    return formatAgentInvokeFailure(error, env);
  }

  let firstMessage = extractFinalMessage(firstResult);
  const afterFirstRevision = stateStore.getSlot('mermaid').revisionId;
  let firstError = extractToolFailureError(firstResult);

  if (afterFirstRevision !== beforeRevision) {
    emitPatchSummaryArtifact(emit, stateStore, beforeRevision, beforeSource);
    finishTurn({ accepted: true, validator: 'first-try' });
    return {
      message: firstMessage,
      raw: firstResult
    };
  }

  // Prose recovery — the same salvage every other diagram agent does: when the model
  // pasted the diagram into prose instead of calling apply_mermaid_patch, route that
  // source through the normal validation pipeline before paying a full patch-retry
  // model turn. A rejected candidate still helps: it seeds the syntax fixer / repair
  // loop with a concrete broken source instead of re-rolling the same dice.
  let proseBrokenSource = null;
  if (requirePatch && !firstError) {
    const proseMermaid = extractMermaidFromAssistantResult(firstResult);
    if (proseMermaid) {
      const applied = await stateStore.applyDiagramSource({
        contentType: 'mermaid',
        diagramSource: proseMermaid,
        reason: 'prose-mermaid recovery'
      });
      if (applied?.accepted) {
        emitPatchSummaryArtifact(emit, stateStore, beforeRevision, beforeSource);
        finishTurn({ accepted: true, validator: 'prose-mermaid-recovery' });
        return {
          message: firstMessage,
          raw: firstResult,
          metadata: { validator: 'prose-mermaid-recovery' }
        };
      }
      firstError = applied?.error ?? 'Mermaid validation failed.';
      proseBrokenSource = proseMermaid;
    }
  }

  if (requirePatch && !firstError) {
    // When the first agent turn produces prose without calling apply_mermaid_patch (or, worse,
    // produces incoherent high-temperature token soup as Russ sometimes does at deeper tiers),
    // re-running the same hot agent against the same prompt usually just produces the same
    // failure. Fall back to a stable agent (typically the fast non-transform agent at sane
    // temperature) when one was provided. This is the no-patch analogue of the syntax fixer.
    const retryAgent = stableAgent ?? agent;
    const usingStable = retryAgent !== agent;
    try {
      const retryStop = stopReason(MIN_AGENT_REPAIR_TURN_BUDGET_MS);
      if (retryStop) return finishStoppedRun(retryStop, firstResult);
      if (typeof emit === 'function') {
        emitPlanBeat(
          emit,
          usingStable
            ? 'First pass did not land a patch — retrying with a steadier model to apply your diagram change.'
            : 'First pass did not land a patch — retrying to apply your diagram change.',
          'server'
        );
        emit({ type: 'phase', id: 'patch_retry', label: 'Retrying diagram patch…' });
        emit({
          type: 'status',
          text: usingStable
            ? 'Retrying with stable model: diagram patch required…'
            : 'Retrying: diagram patch required…'
        });
      }
      const patchRetryResult = await runAgentTurn({
        agent: retryAgent,
        inputMessages: [...baseMessages, buildPatchRequiredInstruction({ messages })],
        emit,
        env,
        abortSignal: runSignal,
        patchToolName: 'apply_mermaid_patch',
        contentType: 'mermaid',
        emitDraftPreview: false,
        modelFallback: modelLabel ?? ''
      });
      if (stateStore.getSlot('mermaid').revisionId !== beforeRevision) {
        emitPatchSummaryArtifact(emit, stateStore, beforeRevision, beforeSource);
        finishTurn({
          accepted: true,
          validator: usingStable ? 'patch-retry-stable' : 'patch-retry'
        });
        return {
          message: extractFinalMessage(patchRetryResult),
          raw: patchRetryResult
        };
      }
      const patchRetryError = extractToolFailureError(patchRetryResult);
      if (patchRetryError && shouldAttemptSyntaxRepair(patchRetryError)) {
        // A patch landed on the retry turn but failed validation — seed the syntax
        // fixer / quality-escalation loop instead of stopping as "no patch".
        firstError = patchRetryError;
        firstResult = patchRetryResult;
        firstMessage = extractFinalMessage(patchRetryResult);
        const retryBroken = extractLastAttemptedMermaidSource(patchRetryResult);
        if (retryBroken) proseBrokenSource = retryBroken;
      } else {
        finishTurn({
          accepted: false,
          errorClass: patchRetryError ? classifyAgentTurnError(patchRetryError) : 'no-patch'
        });
        return {
          message: extractFinalMessage(patchRetryResult),
          raw: patchRetryResult,
          metadata: { error: patchRetryError ?? null }
        };
      }
    } catch (error) {
      const stop = stopReason();
      if (stop) return finishStoppedRun(stop, firstResult);
      finishTurn({ accepted: false, errorClass: 'invoke-error' });
      return formatAgentInvokeFailure(error, env);
    }
  }

  if (!shouldAttemptSyntaxRepair(firstError)) {
    finishTurn({ accepted: false, errorClass: classifyAgentTurnError(firstError) });
    return {
      message: firstError ? `Diagram update failed: ${firstError}` : firstMessage,
      raw: firstResult,
      metadata: { error: firstError ?? null }
    };
  }

  let latestError = firstError;
  let latestResult = firstResult;
  let brokenSource = extractLastAttemptedMermaidSource(firstResult) ?? proseBrokenSource;
  const originalRequest = toLangChainMessages(messages)
    .filter((m) => m.role === 'user')
    .map((m) => m.content)
    .join('\n\n')
    .trim();

  // Tool-less single-shot fixer using a cheap fast model. Independent of the intent/transform
  // model so repair runs on a small model regardless of caller profile. If the fixer accepts,
  // apply through the same patch pipeline (which re-validates and runs the sanitizer once more
  // for safety) and short-circuit the agent loop. Transform-policy rejections (e.g. Russ
  // tier ≥3 "switch diagram type") are semantic constraints the low-temperature syntax fixer
  // cannot satisfy — routing them there is guaranteed wasted budget, so those go straight to
  // the full-agent repair turn.
  if (
    brokenSource &&
    isSyntaxFixerAvailable(env) &&
    !isMermaidTransformConstraintError(latestError)
  ) {
    try {
      const fixerStop = stopReason(MIN_SYNTAX_FIXER_BUDGET_MS);
      if (fixerStop) return finishStoppedRun(fixerStop, firstResult, latestError);
      repairAttempts += 1;
      emitSyntaxFixerStart(emit, { contentType: 'mermaid', triggerError: latestError });
      const fixerOutcome = await repairMermaidWithFixer({
        brokenSource,
        parseError: latestError,
        originalRequest,
        env,
        abortSignal: runSignal,
        onModelCall: (usage) => emitSyntaxFixerModelCall(emit, usage)
        // No previousAttempts on first fixer call — this is the first repair pass.
      });
      if (fixerOutcome.accepted && fixerOutcome.diagramSource) {
        const applied = await stateStore.applyDiagramSource({
          contentType: 'mermaid',
          diagramSource: fixerOutcome.diagramSource,
          reason: 'syntax-fixer repair'
        });
        if (applied?.accepted) {
          emitSyntaxFixerResult(emit, {
            contentType: 'mermaid',
            outcome: 'repaired',
            detail: 'Repaired invalid diagram source and applied the patch.'
          });
          emitPatchSummaryArtifact(emit, stateStore, beforeRevision, beforeSource);
          finishTurn({ accepted: true, validator: 'syntax-fixer' });
          return {
            message: firstMessage || 'Done.',
            raw: firstResult,
            metadata: {
              repairedBy: 'syntax-fixer',
              diagramType: fixerOutcome.metadata?.diagramType ?? null
            }
          };
        }
        // Fixer's source was valid in isolation but the state store rejected it (unlikely);
        // fall through to the full-agent repair loop with that error as new context.
        latestError = applied?.error ?? latestError;
        emitSyntaxFixerResult(emit, {
          contentType: 'mermaid',
          outcome: 'store_rejected',
          error: applied?.error ?? 'Diagram validation failed after syntax fixer.'
        });
      } else if (fixerOutcome.error) {
        // Use the fixer's diagnostic to better seed the full-agent repair on fallback.
        latestError = `${latestError}\nFixer diagnostic: ${fixerOutcome.error}`;
        emitSyntaxFixerResult(emit, {
          contentType: 'mermaid',
          outcome: 'fixer_failed',
          error: fixerOutcome.error
        });
      } else {
        emitSyntaxFixerResult(emit, {
          contentType: 'mermaid',
          outcome: 'fixer_failed',
          error: 'Syntax fixer could not repair the diagram source.'
        });
      }
    } catch (error) {
      // Telemetry only — fixer failures must never break the repair fallback.
      const exceptionMessage = error instanceof Error ? error.message : String(error);
      latestError = `${latestError}\nFixer exception: ${exceptionMessage}`;
      emitSyntaxFixerResult(emit, {
        contentType: 'mermaid',
        outcome: 'fixer_failed',
        error: exceptionMessage
      });
    }
  }

  const maxRepairAttempts = resolveAgentRepairMaxAttempts(runProfile, env, 'mermaid');

  const repairHistory = [];
  for (let attempt = 1; attempt <= maxRepairAttempts; attempt += 1) {
    repairAttempts += 1;
    const repairProfile = resolveAgentRepairAttemptProfile(runProfile, attempt);
    // Attempt 1+ climbs to Quality regardless of Brain (see resolveAgentRepairAttemptProfile).
    let repairAgent = stableAgent ?? agent;
    if (typeof resolveRepairAgent === 'function') {
      const escalated = resolveRepairAgent(repairProfile, attempt);
      if (escalated) repairAgent = escalated;
    } else if (repairProfile === 'quality' && stableAgent && stableAgent !== agent) {
      // No resolver — stay on the incoming agent when climbing isn't possible.
      repairAgent = agent;
    }
    const repairBackend = resolveLlmBackend(env, repairProfile);
    const repairModelFallback = repairBackend
      ? `${repairBackend}:${resolveModelId(env, repairProfile, repairBackend)}`
      : (modelLabel ?? '');
    let retryResult;
    try {
      const repairStop = stopReason(MIN_AGENT_REPAIR_TURN_BUDGET_MS);
      if (repairStop) return finishStoppedRun(repairStop, latestResult, latestError);
      if (typeof emit === 'function') {
        const tierNote = repairProfile === 'quality' ? ' (quality model)' : '';
        emitPlanBeat(
          emit,
          `Repairing invalid Mermaid while keeping your intent (attempt ${attempt} of ${maxRepairAttempts})${tierNote}.`,
          'server'
        );
        emit({
          type: 'phase',
          id: 'syntax_repair',
          label: `Syntax repair (attempt ${attempt} of ${maxRepairAttempts})…`
        });
        emit({
          type: 'status',
          text: `Repairing Mermaid syntax (attempt ${attempt} of ${maxRepairAttempts})${tierNote}…`
        });
      }
      retryResult = await runAgentTurn({
        agent: repairAgent,
        inputMessages: [
          ...baseMessages,
          buildSyntaxRepairInstruction({
            messages,
            errorMessage: latestError,
            brokenSource,
            previousAttempts: repairHistory.slice(-2)
          })
        ],
        emit,
        env,
        abortSignal: runSignal,
        patchToolName: 'apply_mermaid_patch',
        contentType: 'mermaid',
        emitDraftPreview: false,
        modelFallback: repairModelFallback
      });
    } catch (error) {
      const stop = stopReason();
      if (stop) return finishStoppedRun(stop, latestResult, latestError);
      finishTurn({ accepted: false, errorClass: 'invoke-error' });
      return formatAgentInvokeFailure(error, env);
    }
    latestResult = retryResult;

    const currentRevision = stateStore.getSlot('mermaid').revisionId;
    if (currentRevision !== beforeRevision) {
      emitPatchSummaryArtifact(emit, stateStore, beforeRevision, beforeSource);
      finishTurn({ accepted: true, validator: `repair-attempt-${attempt}` });
      return {
        message: extractFinalMessage(retryResult),
        raw: retryResult
      };
    }

    const retryError = extractToolFailureError(retryResult);
    if (!shouldAttemptSyntaxRepair(retryError)) {
      // Keep the freshest diagnostic (e.g. a transform-constraint or stale-revision error)
      // so the exhausted-run message below reports the real blocker.
      if (retryError) latestError = retryError;
      break;
    }
    // Record this failed attempt before moving on so the next iteration's prompt
    // can show the agent what it already tried.
    repairHistory.push({ source: brokenSource ?? '', error: latestError ?? '' });
    latestError = retryError;
    const nextBroken = extractLastAttemptedMermaidSource(retryResult);
    if (nextBroken) brokenSource = nextBroken;
  }

  finishTurn({ accepted: false, errorClass: classifyAgentTurnError(latestError) });
  // Repair attempts exhausted — return the validator's root cause instead of the model's
  // prose so the UI (and chat reply) shows exactly what was invalid in the DSL.
  return {
    message: latestError
      ? `Diagram update failed: ${latestError}`
      : extractFinalMessage(latestResult),
    raw: latestResult,
    metadata: { error: latestError ?? null }
  };
}
