/** Wire: intent/analysis user message builders + assistant DSL recovery (infographic LangChain agent). */

import { appendProseLanguageInstruction, buildLanguageInstruction } from '@archislop/shared';
import { extractTextContent } from './_lib/diagramAgentHelpers.js';
import { INFOGRAPHIC_INTENT_PERSONA_INSTRUCTIONS } from './infographicTransformPrompts.js';

export function buildIntentUserContent({
  prompt,
  focusScope,
  currentDsl,
  peerMermaid,
  transformPersona,
  uiLocale
}) {
  const peerBlock =
    typeof peerMermaid === 'string' && peerMermaid.trim()
      ? `Cross-format / mode switch: reproduce the same information as the peer Mermaid diagram below as Infographic DSL (entities, flow, labels). Prefer this source over improvising from the topic text alone.

Peer Mermaid:
\`\`\`mermaid
${peerMermaid.trim()}
\`\`\`

`
      : '';
  const languageInstruction = buildLanguageInstruction(prompt, currentDsl, { uiLocale });
  const personaBlock =
    transformPersona && INFOGRAPHIC_INTENT_PERSONA_INSTRUCTIONS[transformPersona]
      ? `\n\n${INFOGRAPHIC_INTENT_PERSONA_INSTRUCTIONS[transformPersona]}`
      : '';
  const preserveBlock =
    currentDsl?.trim() && !peerMermaid
      ? '\n\nWhen the current DSL is non-empty, keep the same `infographic <template>` and main data field unless the user explicitly asks for a different layout.'
      : '';
  return `${peerBlock}Interpret and apply the user's requested infographic change strictly according to their wording.${personaBlock}${preserveBlock}

Broad or short requests (for example a single topic name) still require a concrete infographic now: choose a sensible template and produce real content. Do not ask the user to clarify.

Current committed infographic DSL:
\`\`\`
${currentDsl || '(empty — produce a fresh infographic)'}
\`\`\`

User request:
${prompt}${focusScope}${languageInstruction}`;
}

export function buildAnalysisUserContent({ task, focusScope, currentDsl, advisorPrompt }) {
  const prefix = focusScope ? `${focusScope.trim()}\n\n` : '';
  const trimmed = typeof advisorPrompt === 'string' ? advisorPrompt.trim().slice(0, 400) : '';
  const stakeholderBlock = trimmed
    ? `\n\nStakeholder suggestion to honor (scoped — foreground this in the analysis; do not treat it as a request to rewrite the whole diagram unless the suggestion explicitly requires it):\n"${trimmed}"\n`
    : '';
  return `${prefix}${task}${stakeholderBlock}

\`\`\`
${currentDsl}
\`\`\``;
}

export function buildAnalysisUserContentWithLanguage({
  task,
  focusScope,
  currentDsl,
  advisorPrompt,
  lastUserPrompt,
  uiLocale
}) {
  return appendProseLanguageInstruction(
    buildAnalysisUserContent({ task, focusScope, currentDsl, advisorPrompt }),
    lastUserPrompt,
    currentDsl,
    advisorPrompt,
    { uiLocale }
  );
}

/** Strip a single outer ```…``` wrapper if the whole string is one fenced block. */
export function stripOptionalOuterFencedBlock(text) {
  const t = text.trim();
  const m = t.match(/^```(?:infographic|dsl|text)?\s*\n([\s\S]*?)\n```$/i);
  if (m) return m[1].trim();
  return t;
}

/**
 * Some chat models emit valid AntV Infographic DSL in the assistant message instead of
 * calling apply_infographic_patch. When tool_calls are empty, recover by validating/applying
 * that prose block through the same pipeline as the tool.
 *
 * @param {{ messages?: unknown[] } | null | undefined} result
 * @returns {string | null}
 */
export function extractInfographicDslFromAssistantResult(result) {
  const messages = result?.messages ?? [];
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const m = messages[i];
    const type = m?.type ?? m?.role ?? m?.kwargs?.role ?? '';
    if (type !== 'ai' && type !== 'assistant') continue;
    const raw = extractTextContent(m?.content ?? m?.kwargs?.content ?? '');
    if (!raw?.trim()) continue;
    const cleaned = stripOptionalOuterFencedBlock(raw);
    const lines = cleaned.split('\n');
    let start = -1;
    for (let j = 0; j < lines.length; j += 1) {
      if (/^\s*infographic\s+[\w-]+\s*$/.test(lines[j])) {
        start = j;
        break;
      }
    }
    if (start === -1) continue;
    return lines.slice(start).join('\n').trim();
  }
  return null;
}
