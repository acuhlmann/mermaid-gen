import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';

import { sanitizeSessionId } from '../state/sessionServices.js';
import { resolvePublicBaseUrl } from '../utils/publicBaseUrl.js';
import { safeError } from './mcpHelpers.js';
import { registerGetMcpBinding } from './tools/registerGetMcpBinding.js';
import { registerGetSessionBootstrap } from './tools/registerGetSessionBootstrap.js';
import { registerOpenSessionPairing } from './tools/registerOpenSessionPairing.js';
import { registerHumanOnlyAppTools } from './tools/registerHumanOnlyAppTools.js';
import { registerAgentHandshakeTools } from './tools/registerAgentHandshakeTools.js';
import { registerDiagramSessionTools } from './tools/registerDiagramSessionTools.js';
import { registerMcpCollaborationInsightTools } from './tools/registerMcpCollaborationInsightTools.js';
import { registerMcpSessionNavigationTools } from './tools/registerMcpSessionNavigationTools.js';
import { registerMcpSessionResources } from './tools/registerMcpSessionResources.js';
import { registerJoinSession } from './tools/registerJoinSession.js';
import { registerMcpCollaborationGuidePrompt } from './tools/registerMcpCollaborationGuidePrompt.js';
import { registerMcpApps } from './registerMcpApps.js';

export function buildMcpServer({
  mcpRegistry,
  sessionRegistry,
  pairingCodeStore,
  agentTokenStore,
  mcpRateLimiter,
  mcpSessionIdRef,
  getPublicBaseUrl
}) {
  const publicBaseUrl = () =>
    typeof getPublicBaseUrl === 'function' ? getPublicBaseUrl() : resolvePublicBaseUrl(null);

  function recordPairingFailure(entry) {
    if (!mcpRateLimiter || !entry?.clientIp) return;
    mcpRateLimiter.recordFailure({ headers: {}, socket: { remoteAddress: entry.clientIp } });
  }

  function finalizeApprovedAgent(entry, services, agent) {
    let agentToken = null;
    if (agentTokenStore) {
      agentToken = agentTokenStore.issue({
        sessionId: entry.appSessionId,
        agentId: agent.agentId,
        mcpSessionId: entry.mcpSessionId
      });
    }
    mcpRegistry.setAgent(entry.mcpSessionId, agent, { agentToken });
    services.presenceStore.upsert({
      agentId: agent.agentId,
      agentName: agent.agentName,
      color: agent.color,
      emoji: agent.emoji,
      focus: null
    });
    services.eventBus.publish(entry.appSessionId, {
      type: 'presence_update',
      payload: services.presenceStore.list()
    });
    return { ...agent, agentToken };
  }
  const server = new McpServer(
    { name: 'archislop-collab', version: '0.2.0' },
    { capabilities: { resources: {}, tools: {}, prompts: {} } }
  );

  registerMcpApps(server, { getPublicBaseUrl: publicBaseUrl });

  // -------------------- Tools --------------------

  function currentEntry() {
    const id = mcpSessionIdRef.current;
    return id ? mcpRegistry.get(id) : null;
  }

  function assertResourceSessionAccess(requestedSessionId) {
    const entry = currentEntry();
    const bound = entry?.appSessionId ? sanitizeSessionId(entry.appSessionId) : null;
    const requested = sanitizeSessionId(requestedSessionId);
    if (!bound || !requested || bound !== requested) {
      throw new Error(
        'Resource access denied. Join this room with a pairing code or invite token before reading session resources.'
      );
    }
  }

  function currentServices() {
    const entry = currentEntry();
    if (!entry?.appSessionId) return null;
    return sessionRegistry.getSessionServices(entry.appSessionId);
  }

  function requireBoundSession() {
    const entry = currentEntry();
    if (!entry) {
      return {
        error: safeError(
          'No MCP transport session. Reconnect to /mcp and call join_session or use ?pairing= / ?token=.'
        )
      };
    }
    if (!entry.appSessionId) {
      return {
        error: safeError(
          'No ArchiSlop room bound. Call open_session_pairing or join_session (MCP App UI), pass pairingCode from Invite agent, or reconnect with ?pairing=<code>.'
        )
      };
    }
    return { entry };
  }

  function requireSessionEntry() {
    const bound = requireBoundSession();
    if (bound.error) return bound;
    const { entry } = bound;
    return { entry, services: sessionRegistry.getSessionServices(entry.appSessionId) };
  }

  const resourceCtx = {
    sessionRegistry,
    pairingCodeStore,
    publicBaseUrl,
    currentEntry,
    assertResourceSessionAccess
  };
  registerMcpSessionResources(server, resourceCtx);

  const toolCtx = {
    mcpRegistry,
    sessionRegistry,
    pairingCodeStore,
    agentTokenStore,
    mcpRateLimiter,
    mcpSessionIdRef,
    publicBaseUrl,
    currentEntry,
    currentServices,
    assertResourceSessionAccess,
    recordPairingFailure,
    finalizeApprovedAgent,
    requireBoundSession,
    requireSessionEntry
  };
  registerGetMcpBinding(server, toolCtx);
  registerGetSessionBootstrap(server, toolCtx);

  registerJoinSession(server, toolCtx);
  registerOpenSessionPairing(server, toolCtx);
  registerAgentHandshakeTools(server, toolCtx);
  registerDiagramSessionTools(server, toolCtx);
  registerMcpSessionNavigationTools(server, toolCtx);

  registerHumanOnlyAppTools(server);

  registerMcpCollaborationInsightTools(server, toolCtx);

  registerMcpCollaborationGuidePrompt(server);

  return server;
}
