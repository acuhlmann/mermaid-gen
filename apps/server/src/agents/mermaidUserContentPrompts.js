/** Wire: diagram context messages, invoke failure formatting, assistant prose recovery (Mermaid LangChain agent). */

import { looksLikeMermaid } from './mermaidReliabilitySkill.js';
import { extractTextContent } from '../utils/extractTextContent.js';
import { redactSecrets } from '../utils/redactSecrets.js';
import { resolveLlmBackend } from './llmProvider.js';

/**
 * First non-blank, non-`%%` line of a candidate source. Init directives
 * (%%{init: …}%%) and %% comments legally precede the diagram declaration,
 * so the type check has to skip past them.
 */
function firstMeaningfulMermaidLine(text) {
  for (const line of String(text ?? '').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('%%')) continue;
    return trimmed;
  }
  return '';
}

const FENCED_BLOCK_PATTERN = /```([A-Za-z0-9_-]*)[^\S\n]*\n([\s\S]*?)```/g;

/**
 * Some models emit the diagram as a fenced block in prose instead of calling
 * apply_mermaid_patch — the dominant failure of hot transform turns (Russ).
 * Salvage that source so the caller can route it through the normal validation pipeline
 * instead of paying a full patch-retry model turn.
 */
export function extractMermaidFromAssistantResult(result) {
  const messages = result?.messages ?? [];
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const m = messages[i];
    const isAssistant =
      m?._getType?.() === 'ai' ||
      m?.type === 'ai' ||
      m?.role === 'assistant' ||
      m?.kwargs?.role === 'assistant';
    if (!isAssistant) continue;
    const raw = extractTextContent(m?.content ?? m?.kwargs?.content ?? '');
    if (!raw?.trim()) continue;
    for (const match of raw.matchAll(FENCED_BLOCK_PATTERN)) {
      const lang = (match[1] ?? '').toLowerCase();
      if (lang && lang !== 'mermaid') continue;
      const body = (match[2] ?? '').trim();
      if (body && looksLikeMermaid(firstMeaningfulMermaidLine(body))) return body;
    }
    const bare = raw.trim();
    if (!bare.includes('```') && looksLikeMermaid(firstMeaningfulMermaidLine(bare))) {
      return bare;
    }
  }
  return null;
}

export function createCurrentDiagramContextMessage(stateStore) {
  const state = stateStore.getSlot('mermaid');

  return {
    role: 'system',
    content: `Current diagram context:
- revisionId: ${state.revisionId}
- styleConfig: ${JSON.stringify(state.styleConfig)}
- diagramSource:
\`\`\`mermaid
${state.diagramSource}
\`\`\`

Use this as the current diagram when the user's request is short or refers to "it".`
  };
}

/** When switching from Infographic mode, steer the model to translate the peer DSL instead of guessing from topic alone. */
export function createPeerInfographicContextMessage(peerDiagramSource) {
  return {
    role: 'system',
    content: `Mode switch / cross-format: the authoritative content to mirror is the peer Infographic DSL below (not the topic text alone). Reproduce the same entities, relationships, steps, and labels as a valid Mermaid diagram. Call apply_mermaid_patch with complete Mermaid source. Preserve a supported init directive when the current diagram already has one.

Peer Infographic DSL:
\`\`\`
${peerDiagramSource}
\`\`\``
  };
}

export function formatAgentInvokeFailure(error, env = process.env) {
  const detail = redactSecrets(error instanceof Error ? error.message : String(error));
  const regionHint = /region|not available in your country|unsupported_country/i.test(detail)
    ? '\n\nIf this is a **region / model availability** issue, set `DEEPSEEK_MODEL*` / `OPENROUTER_MODEL*` / `VERTEX_MODEL*` tier env vars in your server `.env` (for example OpenRouter `qwen/qwen3-32b` or DeepSeek `deepseek-v4-flash`), then restart the API server.\n'
    : '';
  const toolsHint = /tool|tools|function[_ ]?call|parallel_tool|unsupported/i.test(detail)
    ? '\n\nIf failures mention tools or function calling, pick an OpenRouter model that reliably supports agent tool use in your region (for example `qwen/qwen3-30b-a3b` or `qwen/qwen3-32b`).\n'
    : '';
  const vertexHint =
    resolveLlmBackend(env) === 'vertex' && /permission|403|forbidden|iam|aiplatform/i.test(detail)
      ? '\n\nIf you are on **Cloud Run** with Vertex, confirm the runtime service account has `roles/aiplatform.user` and that `aiplatform.googleapis.com` is enabled (see `docs/deploy/gcp.md`).\n'
      : '';
  return {
    message: `**Model request failed**\n\n${detail}${regionHint}${toolsHint}${vertexHint}`,
    raw: null
  };
}
