const RETRYABLE_OPERATIONS = new Set(['intent', 'transform']);
const RETRYABLE_VARIANTS = new Set(['intent', 'gilfoyle', 'dinesh', 'erlich', 'russ', 'barker']);

type RetryModelProfile = 'fast' | 'quality';

export type InsightRetryDescriptor = {
  operation: 'intent' | 'transform';
  variant: string;
  modelProfile: RetryModelProfile;
  topic: string | null;
  focusNode: unknown;
  modeSwitchSync: boolean;
  modeSwitchPeerRevisionId: string | number | null;
  modeSwitchPeerMode: string | null;
  prompt?: string;
  settings?: Record<string, unknown>;
  peerContext?: unknown;
  mode?: string;
  russDepth?: unknown;
};

type BuildDescriptorArgs = {
  operation: string;
  payload?: {
    prompt?: string;
    settings?: Record<string, unknown>;
    peerContext?: unknown;
    focusNode?: unknown;
    mode?: string;
    russDepth?: unknown;
  };
  variant: string;
  topic?: string | null;
  modelProfile?: string;
  modeSwitchSync?: boolean;
  modeSwitchPeerRevisionId?: string | number | null;
  modeSwitchPeerMode?: string | null;
  focusNode?: unknown;
};

/** Snapshot of a stream run so a failed insight can be re-submitted after sync. */
export function buildInsightRetryDescriptor({
  operation,
  payload,
  variant,
  topic,
  modelProfile,
  modeSwitchSync,
  modeSwitchPeerRevisionId,
  modeSwitchPeerMode,
  focusNode
}: BuildDescriptorArgs): InsightRetryDescriptor | null {
  if (!RETRYABLE_OPERATIONS.has(operation) || !RETRYABLE_VARIANTS.has(variant)) {
    return null;
  }
  const descriptor: InsightRetryDescriptor = {
    operation: operation as 'intent' | 'transform',
    variant,
    modelProfile: modelProfile === 'quality' ? 'quality' : 'fast',
    topic: topic ?? null,
    focusNode: focusNode ?? payload?.focusNode ?? null,
    modeSwitchSync: Boolean(modeSwitchSync),
    modeSwitchPeerRevisionId: modeSwitchPeerRevisionId != null ? modeSwitchPeerRevisionId : null,
    modeSwitchPeerMode: modeSwitchPeerMode ?? null
  };
  if (operation === 'intent') {
    if (typeof payload?.prompt !== 'string' || !payload.prompt.trim()) return null;
    descriptor.prompt = payload.prompt;
    descriptor.settings = payload.settings ?? {};
    if (payload.peerContext) descriptor.peerContext = payload.peerContext;
  } else {
    if (!payload?.mode) return null;
    descriptor.mode = payload.mode;
    if (payload.russDepth != null) descriptor.russDepth = payload.russDepth;
  }
  return descriptor;
}

type InsightEntry = {
  status?: string;
  retryDescriptor?: InsightRetryDescriptor | null;
};

export function canRetryInsightEntry(entry: InsightEntry | null | undefined): boolean {
  return entry?.status === 'failed' && entry?.retryDescriptor != null;
}

export function showRetryWithQualityForEntry(entry: InsightEntry | null | undefined): boolean {
  const profile = entry?.retryDescriptor?.modelProfile;
  return canRetryInsightEntry(entry) && profile === 'fast';
}
