/** Wire: Mermaid repair + mutation prompt builders (extracted from mermaidLangChainAgent). */

import { isMermaidTransformConstraintError } from '@archislop/shared';
import { isSyntaxValidationError } from './mermaidReliabilitySkill.js';
import { inferDiagramType } from './inferDiagramType.js';
import { getRulePack } from '../prompts/mermaidSyntaxGuard.js';
import { toLangChainMessages } from './_lib/diagramAgentHelpers.js';

const REPAIR_ERROR_PATTERN =
  /not valid mermaid|validation failed|parser rejected|missing known diagram type/i;

export function shouldAttemptSyntaxRepair(errorMessage) {
  if (!errorMessage) return false;
  return (
    REPAIR_ERROR_PATTERN.test(errorMessage) ||
    isSyntaxValidationError(errorMessage) ||
    isMermaidTransformConstraintError(errorMessage)
  );
}

export function buildSyntaxRepairInstruction({
  messages,
  errorMessage,
  brokenSource,
  previousAttempts
}) {
  const originalRequest = toLangChainMessages(messages)
    .filter((message) => message.role === 'user')
    .map((message) => message.content)
    .join('\n\n')
    .trim();

  const diagramType = inferDiagramType(brokenSource ?? '');
  const rulePack = getRulePack(diagramType);
  const typeHint = diagramType
    ? `Detected diagram type: ${diagramType}.`
    : 'Diagram type unknown — pick a fitting Mermaid type.';
  const brokenBlock = brokenSource
    ? `\n\nBroken Mermaid source from your previous attempt:\n\`\`\`mermaid\n${brokenSource.trim()}\n\`\`\``
    : '';
  const priorBlock =
    Array.isArray(previousAttempts) && previousAttempts.length > 0
      ? `\n\nPrior failed attempts in this repair loop (don't repeat the same mistake — try a different fix):\n${previousAttempts
          .slice(-2)
          .map((entry, index) => {
            const err = (entry?.error ?? '').toString().trim().slice(0, 300);
            const src = (entry?.source ?? '').toString().trim();
            return `Attempt ${index + 1} (error: ${err}):\n\`\`\`mermaid\n${src}\n\`\`\``;
          })
          .join('\n\n')}`
      : '';

  return {
    role: 'user',
    content: `Your previous patch failed Mermaid validation.

Validator error:
${errorMessage}

${typeHint}

${rulePack}
Repair instructions:
- Apply the smallest change that fixes the error while preserving the user's intent.
- Call apply_mermaid_patch with complete, valid Mermaid source.
- Do not mention tool names in your final user-facing summary.${brokenBlock}${priorBlock}

Original user request:
${originalRequest || '(No explicit user request provided.)'}`
  };
}

export function buildPatchRequiredInstruction({ messages }) {
  const originalRequest = toLangChainMessages(messages)
    .filter((message) => message.role === 'user')
    .map((message) => message.content)
    .join('\n\n')
    .trim();

  return {
    role: 'user',
    content: `Your previous response did not apply a diagram patch.\n\nRepair instructions:\n- You MUST call apply_mermaid_patch now once with complete, valid Mermaid source, then summarize in prose only (no further tool calls after acceptance).\n- Do not ask the user for more details or scope questions; infer a minimal valid diagram that matches the stated topic or request, then call apply_mermaid_patch.\n- Keep the update smaller if needed so it remains valid.\n- Do not return prose only.\n- Do not mention tool names in your final user-facing summary.\n\nOriginal user request:\n${originalRequest || '(No explicit user request provided.)'}`
  };
}

/** Prepended to agent input when the app requires a diagram patch (prompt-bar Go, transforms, style). Exported for tests. */
export function buildDiagramMutationSystemMessage() {
  return {
    role: 'system',
    content: `Diagram mutation mode (app-enforced):
- The user's message is always an instruction to create or change the Mermaid diagram on the canvas. It is not a request for a tutoring session or a clarification questionnaire unless the text is literally empty or unintelligible gibberish.
- If the request is broad (for example a single topic name), infer a reasonable default scope and diagram type and implement it. Do not refuse or stall by asking the user for more detail instead of drawing.
- Your first successful action is calling apply_mermaid_patch with complete valid Mermaid source. After acceptance, add a brief prose summary only (no further tool calls).
- Even when unsure, prefer a minimal valid overview diagram over prose-only clarification.`
  };
}

/**
 * Builds an advisory system message that injects the active diagram type's rule pack BEFORE the
 * first agent turn — so common foot-guns (style A,B,C; reserved words; ER attr order; classDef on
 * [*]) are warned against on initial generation, not only after a parse failure.
 *
 * For modes that may switch diagram type (erlich / russ), the rules are marked advisory so the
 * agent doesn't anchor on the wrong type.
 *
 * Exported for tests.
 *
 * @param {{ stateStore: { getSlot: (kind: string) => { diagramSource?: string } }, mode?: string | null }} args
 * @returns {{ role: 'system', content: string } | null}
 */
export function buildSyntaxGuidanceSystemMessage({ stateStore, mode }) {
  const source = stateStore?.getSlot?.('mermaid')?.diagramSource ?? '';
  const detected = inferDiagramType(source);
  if (!detected) return null;
  const rulePack = getRulePack(detected);
  const mayChangeType = mode === 'erlich' || mode === 'russ';
  const lead = mayChangeType
    ? `Active diagram type: ${detected}. The rules below apply IF you keep this type. If you switch types (allowed in this mode), the rules below no longer apply — use the target type's syntax instead.`
    : `Active diagram type: ${detected}. Apply these rules when generating the patch (don't wait for a parser failure):`;
  return {
    role: 'system',
    content: `${lead}

${rulePack}`
  };
}
