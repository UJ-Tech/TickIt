const DB_PROBE_TIMEOUT_MS = 6000;
const DB_PROBE_CACHE_MS = 10000;

function getHealth(req, res) {
  res.status(200).json({
    status: 'ok',
  });
}

/**
 * A static health check never touches Supabase, so it cannot detect a paused
 * free-tier project. This probe runs one tiny query and reports 503 when the
 * database is unreachable. Results are cached briefly so uptime monitors
 * cannot turn into a stream of database queries.
 */
function createHealthController({
  supabase,
  timeoutMs = DB_PROBE_TIMEOUT_MS,
  cacheMs = DB_PROBE_CACHE_MS,
} = {}) {
  let cached = null;

  async function getDatabaseHealth(req, res) {
    const now = Date.now();

    if (cached && now - cached.at < cacheMs) {
      return res.status(cached.statusCode).json(cached.body);
    }

    if (!supabase?.from) {
      return res.status(503).json({
        status: 'degraded',
        database: 'not_configured',
      });
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    let statusCode = 200;
    let body;

    try {
      const { error } = await supabase
        .from('workspaces')
        .select('id', { count: 'exact', head: true })
        .limit(1)
        .abortSignal(controller.signal);

      if (error) throw error;

      body = { status: 'ok', database: 'reachable' };
    } catch (error) {
      statusCode = 503;
      body = {
        status: 'degraded',
        database: error?.name === 'AbortError' ? 'timeout' : 'unreachable',
      };
    } finally {
      clearTimeout(timer);
    }

    cached = { at: Date.now(), statusCode, body };
    return res.status(statusCode).json(body);
  }

  return { getHealth, getDatabaseHealth };
}

module.exports = { getHealth, createHealthController };
