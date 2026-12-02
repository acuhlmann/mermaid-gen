import { randomUUID } from 'node:crypto';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';

import { sanitizeSessionId } from '../state/sessionServices.js';
import { resolvePublicBaseUrl } from '../utils/publicBaseUrl.js';
import { verifyInviteToken } from '../utils/inviteToken.js';
import { buildMcpServer } from './mcpServerBuild.js';
import { createMcpSessionRegistry } from './mcpSessionRegistry.js';

/**
 * Express handler that terminates the MCP Streamable HTTP transport at /mcp.
 *
 * Maintains one McpServer + Transport per MCP transport-session. The ArchiSlop
 * application session id may be set on `initialize` via ?pairing= or ?token=, or later
 * via the join_session tool (stable /mcp URL without query params).
 */
export function createMcpHandler({
  sessionRegistry,
  pairingCodeStore,
  agentTokenStore,
  mcpRateLimiter
}) {
  const mcpRegistry = createMcpSessionRegistry();
  const transportsByMcpSessionId = new Map();
  const serversByMcpSessionId = new Map();
  const getPublicBaseUrl = () => resolvePublicBaseUrl(null);

  async function handle(req, res) {
    if (mcpRateLimiter?.isLimited(req)) {
      res.status(429).json({
        jsonrpc: '2.0',
        error: { code: -32000, message: 'Too many failed pairing attempts. Try again later.' },
        id: null
      });
      return;
    }

    const headerSessionId = req.headers['mcp-session-id'];
    const mcpSessionId = Array.isArray(headerSessionId) ? headerSessionId[0] : headerSessionId;

    // Initialize requests are POSTs without an mcp-session-id header.
    if (req.method === 'POST' && !mcpSessionId && isInitializeRequest(req.body)) {
      const queryAppSessionId = await resolveAppSessionIdForMcpInitialize(req, pairingCodeStore, {
        mcpRateLimiter
      });
      const clientInfo = readClientInfo(req);
      const clientIp = mcpRateLimiter?.clientKey(req) ?? null;

      // mutable ref so tool closures see the current mcpSessionId (it's not known yet here).
      const mcpSessionIdRef = { current: null };

      const transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: () => randomUUID(),
        onsessioninitialized: (newMcpSessionId) => {
          mcpSessionIdRef.current = newMcpSessionId;
          transportsByMcpSessionId.set(newMcpSessionId, transport);
          mcpRegistry.bind(newMcpSessionId, {
            appSessionId: queryAppSessionId,
            clientInfo,
            clientIp
          });
          if (queryAppSessionId) mcpRateLimiter?.reset(req);
        }
      });

      transport.onclose = () => {
        const id = transport.sessionId;
        if (!id) return;
        // Clean up presence on disconnect so the UI stops showing a ghost agent.
        const entry = mcpRegistry.get(id);
        if (entry?.appSessionId && entry?.agentId) {
          const services = sessionRegistry.getSessionServices(entry.appSessionId);
          services.presenceStore.remove(entry.agentId);
          agentTokenStore?.clearBinding(entry.appSessionId, entry.agentId);
          services.eventBus.publish(entry.appSessionId, {
            type: 'presence_update',
            payload: services.presenceStore.list()
          });
        }
        transportsByMcpSessionId.delete(id);
        serversByMcpSessionId.delete(id);
        mcpRegistry.remove(id);
      };

      const server = buildMcpServer({
        mcpRegistry,
        sessionRegistry,
        pairingCodeStore,
        agentTokenStore,
        mcpRateLimiter,
        mcpSessionIdRef,
        getPublicBaseUrl
      });
      await server.connect(transport);
      serversByMcpSessionId.set(transport.sessionId ?? mcpSessionIdRef.current, server);
      await transport.handleRequest(req, res, req.body);
      return;
    }

    if (!mcpSessionId || !transportsByMcpSessionId.has(mcpSessionId)) {
      res.status(400).json({
        jsonrpc: '2.0',
        error: { code: -32000, message: 'No active MCP session. Send initialize first.' },
        id: null
      });
      return;
    }
    const transport = transportsByMcpSessionId.get(mcpSessionId);
    await transport.handleRequest(req, res, req.body);
  }

  return (req, res, next) => {
    handle(req, res).catch(next);
  };
}

function readClientInfo(req) {
  const userAgent = req.headers['user-agent'];
  return typeof userAgent === 'string' ? userAgent.slice(0, 200) : undefined;
}

function isInitializeRequest(body) {
  if (!body) return false;
  if (Array.isArray(body)) return body.some((m) => m?.method === 'initialize');
  return body?.method === 'initialize';
}

/**
 * @param {import('express').Request} req
 * @param {ReturnType<import('../state/pairingCodeStore.js').createPairingCodeStore>} pairingCodeStore
 * @param {{ mcpRateLimiter?: ReturnType<import('./mcpRateLimit.js').createMcpRateLimiter> }} [options]
 * @returns {Promise<string | null>}
 */
async function resolveAppSessionIdForMcpInitialize(req, pairingCodeStore, { mcpRateLimiter } = {}) {
  const tokenQuery = typeof req.query?.token === 'string' ? req.query.token.trim() : '';
  if (tokenQuery) {
    const verified = verifyInviteToken(tokenQuery);
    if (verified?.sessionId) {
      return sanitizeSessionId(verified.sessionId);
    }
    mcpRateLimiter?.recordFailure(req);
    return null;
  }

  const pairingQuery = typeof req.query?.pairing === 'string' ? req.query.pairing.trim() : '';
  if (pairingQuery) {
    const resolved = await Promise.resolve(
      pairingCodeStore.resolveDetailed(pairingQuery, { consumeUse: true })
    );
    if (resolved.ok) return resolved.sessionId;
    mcpRateLimiter?.recordFailure(req);
    return null;
  }
  return null;
}
