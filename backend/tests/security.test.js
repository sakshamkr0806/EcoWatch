const assert = require('node:assert/strict');
const request = require('supertest');

let dbQueryCalls = 0;
const prismaMock = {
  user: {
    async findUnique() {
      dbQueryCalls += 1;
      return null;
    },
  },
  role: {
    async findFirst() {
      dbQueryCalls += 1;
      return null;
    },
  },
  async $disconnect() {
    prismaMock.disconnectCalls += 1;
  },
  disconnectCalls: 0,
};

const configPath = require.resolve('../config');
require.cache[configPath] = {
  id: configPath,
  filename: configPath,
  loaded: true,
  exports: prismaMock,
};

const {
  createApp,
  validateConfig,
  createShutdownHandler,
} = require('../index');

async function run() {
  // Importing ../index must not query the database or connect to Neon.
  assert.equal(dbQueryCalls, 0);

  // 1. Startup / configuration validation
  assert.throws(() => validateConfig({}), /JWT_SECRET/);
  assert.throws(
    () => validateConfig({ NODE_ENV: 'production', JWT_SECRET: 'short-secret', CORS_ORIGIN: 'https://example.com' }),
    /32 UTF-8 bytes/
  );
  assert.throws(
    () => validateConfig({ NODE_ENV: 'production', JWT_SECRET: 'a'.repeat(32) }),
    /CORS_ORIGIN/
  );
  assert.throws(
    () => validateConfig({ NODE_ENV: 'production', JWT_SECRET: 'a'.repeat(32), CORS_ORIGIN: '*' }),
    /wildcard/
  );
  assert.throws(
    () => validateConfig({ NODE_ENV: 'production', JWT_SECRET: 'a'.repeat(32), CORS_ORIGIN: 'ftp://example.com' }),
    /http or https/
  );
  assert.throws(
    () => validateConfig({ NODE_ENV: 'production', JWT_SECRET: 'a'.repeat(32), CORS_ORIGIN: 'not-a-url' }),
    /invalid URL/
  );

  const prodEnv = {
    NODE_ENV: 'production',
    JWT_SECRET: '0123456789abcdef0123456789abcdef',
    CORS_ORIGIN: 'https://app.example.com, https://preview.example.com',
  };
  const parsed = validateConfig(prodEnv);
  assert.deepEqual(parsed.allowedOrigins, ['https://app.example.com', 'https://preview.example.com']);

  // 2. Create isolated app in production mode with deterministic rate limits
  const originalJwtSecret = process.env.JWT_SECRET;
  const originalNodeEnv = process.env.NODE_ENV;
  process.env.JWT_SECRET = prodEnv.JWT_SECRET;
  process.env.NODE_ENV = 'production';

  try {
    const app = createApp({
      env: prodEnv,
      rateLimit: { windowMs: 60_000, loginMax: 2, registerMax: 2, apiMax: 3 },
    });

    // No-Origin request + Helmet headers
    const health = await request(app).get('/api/health');
    assert.equal(health.status, 200);
    assert.deepEqual(health.body, { status: 'ok' });
    assert.equal(health.headers['x-powered-by'], undefined);
    assert.equal(health.headers['x-content-type-options'], 'nosniff');
    assert.ok(health.headers['x-frame-options']);

    // Allowed Origin
    const allowedCors = await request(app)
      .get('/api/health')
      .set('Origin', 'https://app.example.com');
    assert.equal(allowedCors.status, 200);
    assert.equal(allowedCors.headers['access-control-allow-origin'], 'https://app.example.com');

    // Blocked Origin
    const blockedCors = await request(app)
      .get('/api/health')
      .set('Origin', 'https://evil.example.com');
    assert.equal(blockedCors.status, 403);
    assert.equal(blockedCors.headers['access-control-allow-origin'], undefined);
    assert.deepEqual(blockedCors.body, { error: 'CORS origin not allowed' });

    // JSON 404
    const notFound = await request(app).get('/api/does-not-exist');
    assert.equal(notFound.status, 404);
    assert.deepEqual(notFound.body, { error: 'Not found' });

    // Malformed JSON -> 400
    const badJson = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .set('X-Forwarded-For', '203.0.113.10')
      .send('{"broken":');
    assert.equal(badJson.status, 400);
    assert.deepEqual(badJson.body, { error: 'Invalid JSON payload' });

    // Oversized JSON (> 100kb) -> 413
    const bigJson = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .set('X-Forwarded-For', '203.0.113.11')
      .send(JSON.stringify({ email: 'a@b.com', password: 'x'.repeat(110 * 1024) }));
    assert.equal(bigJson.status, 413);
    assert.deepEqual(bigJson.body, { error: 'Request payload too large' });

    // Sanitized 500 response when unexpected error occurs
    const errApp = createApp({
      env: prodEnv,
      rateLimit: { windowMs: 60_000, loginMax: 20, registerMax: 20, apiMax: 300 },
    });
    errApp.get('/api/boom', () => {
      throw new Error('secret-db-string-should-never-leak');
    });
    const boomLayer = errApp._router.stack.pop();
    errApp._router.stack.splice(errApp._router.stack.length - 2, 0, boomLayer);
    const boom = await request(errApp).get('/api/boom');
    assert.equal(boom.status, 500);
    assert.deepEqual(boom.body, { error: 'Internal server error' });

    // 3. Rate limiting + proxy IP isolation
    const loginIp = '198.51.100.1';
    assert.equal((await request(app).post('/api/auth/login').set('X-Forwarded-For', loginIp).send({ email: 'u@test.com', password: 'pw' })).status, 401);
    assert.equal((await request(app).post('/api/auth/login').set('X-Forwarded-For', loginIp).send({ email: 'u@test.com', password: 'pw' })).status, 401);
    const loginLimited = await request(app).post('/api/auth/login').set('X-Forwarded-For', loginIp).send({ email: 'u@test.com', password: 'pw' });
    assert.equal(loginLimited.status, 429);
    assert.deepEqual(loginLimited.body, { error: 'Too many requests, please try again later' });

    // Separate IP via X-Forwarded-For is not rate-limited by loginIp
    const otherLogin = await request(app).post('/api/auth/login').set('X-Forwarded-For', '198.51.100.2').send({ email: 'u@test.com', password: 'pw' });
    assert.equal(otherLogin.status, 401);

    // Registration has separate limiter from login
    const regIp = '198.51.100.3';
    assert.equal((await request(app).post('/api/auth/register').set('X-Forwarded-For', regIp).send({ email: 'bad', password: 'x' })).status, 400);
    assert.equal((await request(app).post('/api/auth/register').set('X-Forwarded-For', regIp).send({ email: 'bad', password: 'x' })).status, 400);
    assert.equal((await request(app).post('/api/auth/register').set('X-Forwarded-For', regIp).send({ email: 'bad', password: 'x' })).status, 429);

    // General API limiter excludes /api/health and enforces apiMax=3 on /api/*
    const apiIp = '198.51.100.4';
    assert.equal((await request(app).get('/api/stations').set('X-Forwarded-For', apiIp)).status, 401);
    assert.equal((await request(app).get('/api/stations').set('X-Forwarded-For', apiIp)).status, 401);
    assert.equal((await request(app).get('/api/stations').set('X-Forwarded-For', apiIp)).status, 401);
    assert.equal((await request(app).get('/api/stations').set('X-Forwarded-For', apiIp)).status, 429);
    for (let i = 0; i < 5; i += 1) {
      assert.equal((await request(app).get('/api/health').set('X-Forwarded-For', apiIp)).status, 200);
    }

    // Trailing-slash normalization on rate-limiter exclusions (isolated app)
    const slashApp = createApp({
      env: prodEnv,
      rateLimit: { windowMs: 60_000, loginMax: 2, registerMax: 2, apiMax: 3 },
    });
    const slashIp = '198.51.100.5';
    assert.equal((await request(slashApp).post('/api/auth/login/').set('X-Forwarded-For', slashIp).send({ email: 'u@test.com', password: 'pw' })).status, 401);
    assert.equal((await request(slashApp).post('/api/auth/login/').set('X-Forwarded-For', slashIp).send({ email: 'u@test.com', password: 'pw' })).status, 401);
    assert.equal((await request(slashApp).post('/api/auth/login/').set('X-Forwarded-For', slashIp).send({ email: 'u@test.com', password: 'pw' })).status, 429);

    assert.equal((await request(slashApp).post('/api/auth/register/').set('X-Forwarded-For', slashIp).send({ email: 'bad', password: 'x' })).status, 400);
    assert.equal((await request(slashApp).post('/api/auth/register/').set('X-Forwarded-For', slashIp).send({ email: 'bad', password: 'x' })).status, 400);
    assert.equal((await request(slashApp).post('/api/auth/register/').set('X-Forwarded-For', slashIp).send({ email: 'bad', password: 'x' })).status, 429);

    // /api/stations quota (3) was NOT consumed by /api/auth/login/ or /api/auth/register/
    assert.equal((await request(slashApp).get('/api/stations').set('X-Forwarded-For', slashIp)).status, 401);
    assert.equal((await request(slashApp).get('/api/stations').set('X-Forwarded-For', slashIp)).status, 401);
    assert.equal((await request(slashApp).get('/api/stations').set('X-Forwarded-For', slashIp)).status, 401);
    assert.equal((await request(slashApp).get('/api/stations').set('X-Forwarded-For', slashIp)).status, 429);
    assert.equal((await request(slashApp).get('/api/health/').set('X-Forwarded-For', slashIp)).status, 200);

    // 4. Graceful shutdown idempotency
    let closeCalls = 0;
    let disconnectCalls = 0;
    const exitCodes = [];
    const shutdown = createShutdownHandler({
      server: {
        close(cb) {
          closeCalls += 1;
          cb();
        },
      },
      prisma: {
        async $disconnect() {
          disconnectCalls += 1;
        },
      },
      exit(code) {
        exitCodes.push(code);
      },
      logger: { log() {}, error() {} },
      timeoutMs: 1000,
    });
    await Promise.all([shutdown('SIGTERM', 0), shutdown('SIGINT', 0)]);
    assert.equal(closeCalls, 1);
    assert.equal(disconnectCalls, 1);
    assert.deepEqual(exitCodes, [0]);

    console.log('Security and production config tests passed.');
  } finally {
    if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalJwtSecret;
    if (originalNodeEnv === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = originalNodeEnv;
  }
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
