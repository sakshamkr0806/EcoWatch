const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const dotenv = require('dotenv');

const DEFAULT_DEV_ORIGINS = ['http://localhost:3000', 'http://127.0.0.1:3000'];
const MIN_PROD_JWT_SECRET_BYTES = 32;
const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;
const SKIP_API_LIMITER_PATHS = new Set(['/health', '/auth/login', '/auth/register']);

function parseCorsOrigins(rawOrigin, nodeEnv = process.env.NODE_ENV) {
  const isProd = nodeEnv === 'production';
  if (rawOrigin === undefined || rawOrigin === null || String(rawOrigin).trim() === '') {
    if (isProd) {
      throw new Error('CORS_ORIGIN must be set in production');
    }
    return [...DEFAULT_DEV_ORIGINS];
  }

  const entries = String(rawOrigin).split(',').map((entry) => entry.trim());
  if (!entries.length || entries.some((entry) => !entry)) {
    throw new Error('CORS_ORIGIN contains an empty origin entry');
  }

  const normalized = [];
  for (const entry of entries) {
    if (entry === '*' || entry.includes('*')) {
      throw new Error('CORS_ORIGIN cannot contain wildcard origins');
    }
    let parsed;
    try {
      parsed = new URL(entry);
    } catch {
      throw new Error(`CORS_ORIGIN contains an invalid URL: ${entry}`);
    }
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      throw new Error('CORS_ORIGIN entries must use http or https');
    }
    if (parsed.origin !== entry) {
      throw new Error('CORS_ORIGIN entries must be exact origins without paths, queries, or trailing slashes');
    }
    normalized.push(parsed.origin);
  }
  return [...new Set(normalized)];
}

function validateConfig(env = process.env) {
  const jwtSecret = typeof env.JWT_SECRET === 'string' ? env.JWT_SECRET : '';
  if (!jwtSecret.trim()) {
    throw new Error('JWT_SECRET must be configured');
  }
  if (env.NODE_ENV === 'production' && Buffer.byteLength(jwtSecret, 'utf8') < MIN_PROD_JWT_SECRET_BYTES) {
    throw new Error(`JWT_SECRET must be at least ${MIN_PROD_JWT_SECRET_BYTES} UTF-8 bytes in production`);
  }

  const allowedOrigins = parseCorsOrigins(env.CORS_ORIGIN, env.NODE_ENV);
  return { allowedOrigins };
}

function createLimiter({ windowMs, max, skip }) {
  return rateLimit({
    windowMs,
    limit: max,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip,
    handler: (req, res) => res.status(429).json({ error: 'Too many requests, please try again later' }),
  });
}

function createApp(options = {}) {
  const env = options.env || process.env;
  const { allowedOrigins } = validateConfig(env);
  const app = express();

  app.set('trust proxy', options.trustProxy ?? 1);
  app.use(helmet());
  app.use(cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      const error = new Error('CORS origin not allowed');
      error.status = 403;
      return callback(error);
    },
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: false,
  }));
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  const rlOpts = options.rateLimit || {};
  const windowMs = rlOpts.windowMs ?? FIFTEEN_MINUTES_MS;
  const loginLimiter = createLimiter({ windowMs, max: rlOpts.loginMax ?? 20 });
  const registerLimiter = createLimiter({ windowMs, max: rlOpts.registerMax ?? 20 });
  const apiLimiter = createLimiter({
    windowMs,
    max: rlOpts.apiMax ?? 300,
    skip: (req) => SKIP_API_LIMITER_PATHS.has(req.path.replace(/\/+$/, '') || '/'),
  });

  app.use('/api/auth/login', loginLimiter);
  app.use('/api/auth/register', registerLimiter);
  app.use('/api', apiLimiter);

  const authRoutes = require('./routes/auth');
  const stationRoutes = require('./routes/stations');
  const airRoutes = require('./routes/air');
  const waterRoutes = require('./routes/water');
  const measurementRoutes = require('./routes/measurements');
  const alertRoutes = require('./routes/alerts');
  const reportRoutes = require('./routes/reports');

  app.use('/api/auth', authRoutes);
  app.use('/api/stations', stationRoutes);
  app.use('/api/air', airRoutes);
  app.use('/api/water', waterRoutes);
  app.use('/api/measurements', measurementRoutes);
  app.use('/api/alerts', alertRoutes);
  app.use('/api/reports', reportRoutes);

  app.use((req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err?.type === 'entity.too.large' || err?.status === 413) {
      return res.status(413).json({ error: 'Request payload too large' });
    }
    if (err instanceof SyntaxError && err?.status === 400 && 'body' in err) {
      return res.status(400).json({ error: 'Invalid JSON payload' });
    }
    if (err?.status === 403 && err?.message === 'CORS origin not allowed') {
      return res.status(403).json({ error: 'CORS origin not allowed' });
    }
    console.error('Unhandled request error:', err?.message || 'Unknown error');
    const status = Number.isInteger(err?.status) && err.status >= 400 && err.status < 500 ? err.status : 500;
    return res.status(status).json({
      error: status < 500 ? err.message : 'Internal server error',
    });
  });

  return app;
}

function createShutdownHandler({ server, prisma, exit = process.exit, logger = console, timeoutMs = 10000 }) {
  let shuttingDown = false;

  return async function shutdown(signal, exitCode = 0) {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.log(`Shutdown initiated (${signal})`);

    const forceTimer = setTimeout(() => {
      logger.error('Shutdown timed out; forcing exit');
      exit(1);
    }, timeoutMs);
    if (typeof forceTimer.unref === 'function') forceTimer.unref();

    let finalCode = exitCode;
    try {
      await new Promise((resolve, reject) => {
        if (!server || typeof server.close !== 'function') return resolve();
        return server.close((err) => (err ? reject(err) : resolve()));
      });
      if (prisma && typeof prisma.$disconnect === 'function') {
        await prisma.$disconnect();
      }
      logger.log('Shutdown complete');
    } catch (error) {
      logger.error('Error during shutdown:', error?.message || 'Unknown error');
      finalCode = 1;
    } finally {
      clearTimeout(forceTimer);
      exit(finalCode);
    }
  };
}

function startServer() {
  dotenv.config();
  const app = createApp();
  const prisma = require('./config');
  const PORT = process.env.PORT || 3001;
  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });

  const shutdown = createShutdownHandler({ server, prisma });
  process.once('SIGTERM', () => { void shutdown('SIGTERM', 0); });
  process.once('SIGINT', () => { void shutdown('SIGINT', 0); });
  process.once('unhandledRejection', (reason) => {
    console.error('Unhandled promise rejection:', reason?.message || 'Unknown rejection');
    void shutdown('unhandledRejection', 1);
  });
  process.once('uncaughtException', (error) => {
    console.error('Uncaught exception:', error?.message || 'Unknown exception');
    void shutdown('uncaughtException', 1);
  });

  return server;
}

if (require.main === module) {
  startServer();
}

module.exports = {
  createApp,
  startServer,
  validateConfig,
  parseCorsOrigins,
  createShutdownHandler,
};
