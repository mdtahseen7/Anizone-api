// Cloudflare Workers Entry Point for AniZone API
// Thin wrapper around the shared request handler

import handleRequest from './index';

export default {
  async fetch(request: Request): Promise<Response> {
    return handleRequest(request);
  },

  async scheduled(_event: ScheduledEvent, _env: unknown, _ctx: ExecutionContext): Promise<void> {
    // Cache cleanup can be triggered by cron
    const { cache } = await import('./cache');
    cache.cleanup();
  },
};
