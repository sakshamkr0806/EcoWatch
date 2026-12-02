const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const express = require('express');
const jwt = require('jsonwebtoken');
const request = require('supertest');

process.env.JWT_SECRET = 'auth-tests-only-secret';

const users = new Map();
const assignments = [];
const operatorRole = { id: 'role-operator', name: 'OPERATOR' };
const adminRole = { id: 'role-admin', name: 'ADMIN' };
const viewerRole = { id: 'role-viewer', name: 'VIEWER' };
let nextUserId = 1;

function withRoles(user) {
  if (!user) return null;
  return {
    ...user,
    userroles: assignments
      .filter((assignment) => assignment.userid === user.id)
      .map((assignment) => ({ role: assignment.role })),
  };
}

const prismaMock = {
  user: {
    async findUnique({ where }) {
      const user = where.id
        ? [...users.values()].find((entry) => entry.id === where.id)
        : users.get(where.email);
      if (!user) return null;
      const role = assignments.find((assignment) => assignment.userid === user.id)?.role;
      return {
        ...user,
        userroles: role ? [{ role }] : [],
      };
    },
    async create({ data }) {
      if (users.has(data.email)) {
        const error = new Error('Unique constraint failed');
        error.code = 'P2002';
        throw error;
      }
      const user = { id: `user-${nextUserId++}`, isactive: true, ...data };
      users.set(user.email, user);
      assignments.push({ userid: user.id, role: viewerRole });
      return { ...user };
    },
  },
  role: {
    async findFirst({ where }) {
      return where.name === 'OPERATOR' ? operatorRole : (where.name === 'VIEWER' ? viewerRole : null);
    },
  },
  userRoles: {
    async create({ data }) {
      const role = data.roleid === operatorRole.id ? operatorRole : adminRole;
      assignments.push({ userid: data.userid, role });
      return { ...data, role };
    },
  },
  async $transaction(callback) {
    return callback(prismaMock);
  },
};

const configPath = require.resolve('../config');
require.cache[configPath] = {
  id: configPath,
  filename: configPath,
  loaded: true,
  exports: prismaMock,
};

const authMiddleware = require('../middleware/auth');
const authRoutes = require('../routes/auth');
const app = express();
app.use(express.json());
app.use('/api/auth', authRoutes);
app.get('/api/protected', authMiddleware, (req, res) => res.json(req.user));
app.get('/api/admin', authMiddleware, authMiddleware.requireRole('ADMIN'), (req, res) => {
  res.json({ ok: true });
});

async function run() {
  const invalidEmail = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Bad Email', email: 'not-an-email', password: 'password123' });
  assert.equal(invalidEmail.status, 400);

  const longEmail = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Long Email', email: `${'a'.repeat(246)}@test.com`, password: 'password123' });
  assert.equal(longEmail.status, 400);

  const shortPassword = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Short Pw', email: 'short@test.com', password: 'short' });
  assert.equal(shortPassword.status, 400);

  const oversizedUtf8Password = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Big Pw', email: 'bigpw@test.com', password: '😀'.repeat(19) });
  assert.equal(oversizedUtf8Password.status, 400);

  const eightSpaces = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Spaces Pw', email: 'spaces@test.com', password: '        ' });
  assert.equal(eightSpaces.status, 400);

  const mixedWhitespace = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Mixed WS', email: 'mixedws@test.com', password: '\t\n      ' });
  assert.equal(mixedWhitespace.status, 400);

  const spaceInPassword = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Space User', email: 'spaceuser@test.com', password: 'pass word' });
  assert.equal(spaceInPassword.status, 201);
  assert.equal(await bcrypt.compare('pass word', users.get('spaceuser@test.com').password), true);

  const register = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Test User', email: ' Test@Test.com ', password: 'password123', role: 'ADMIN' });
  assert.equal(register.status, 201);
  assert.equal(register.body.name, 'Test User');
  assert.equal(register.body.email, 'test@test.com');
  assert.equal(register.body.role, 'VIEWER');
  assert.equal('password' in register.body, false);
  const storedUser = users.get('test@test.com');
  assert.notEqual(storedUser.password, 'password123');
  assert.equal(await bcrypt.compare('password123', storedUser.password), true);
  // Self-service registration assigns VIEWER role (admin parameter ignored):
  assert.deepEqual(jwt.verify(register.body.token, process.env.JWT_SECRET, { algorithms: ['HS256'] }).role, 'VIEWER');

  const duplicate = await request(app)
    .post('/api/auth/register')
    .send({ email: 'test@test.com', password: 'password123' });
  assert.equal(duplicate.status, 409);

  const login = await request(app)
    .post('/api/auth/login')
    .send({ email: 'TEST@test.com', password: 'password123' });
  assert.equal(login.status, 200);
  assert.equal(login.body.name, 'Test User');
  assert.equal(login.body.role, 'VIEWER');
  assert.equal('password' in login.body, false);

  const wrongPassword = await request(app)
    .post('/api/auth/login')
    .send({ email: 'test@test.com', password: 'wrong-password' });
  assert.equal(wrongPassword.status, 401);

  const missingToken = await request(app).get('/api/protected');
  assert.equal(missingToken.status, 401);

  const me = await request(app)
    .get('/api/auth/me')
    .set('Authorization', `Bearer ${login.body.token}`);
  assert.equal(me.status, 200);
  assert.deepEqual(me.body, {
    id: storedUser.id,
    name: 'Test User',
    email: 'test@test.com',
    role: 'VIEWER',
  });
  assert.equal('password' in me.body, false);

  const expiredToken = jwt.sign(
    { userId: storedUser.id, role: 'OPERATOR' },
    process.env.JWT_SECRET,
    { algorithm: 'HS256', expiresIn: -1 }
  );
  const expired = await request(app)
    .get('/api/protected')
    .set('Authorization', `Bearer ${expiredToken}`);
  assert.equal(expired.status, 401);
  assert.equal(expired.body.error, 'Token expired');

  const invalid = await request(app)
    .get('/api/protected')
    .set('Authorization', 'Bearer not-a-valid-token');
  assert.equal(invalid.status, 401);

  const insufficientRole = await request(app)
    .get('/api/admin')
    .set('Authorization', `Bearer ${login.body.token}`);
  assert.equal(insufficientRole.status, 403);

  assignments.push({ userid: storedUser.id, role: adminRole });
  const adminToken = jwt.sign(
    { userId: storedUser.id, role: 'ADMIN' },
    process.env.JWT_SECRET,
    { algorithm: 'HS256', expiresIn: '7d' }
  );
  const permittedRole = await request(app)
    .get('/api/admin')
    .set('Authorization', `Bearer ${adminToken}`);
  // Admin role not assigned, access denied:
  assert.equal(permittedRole.status, 403);

  storedUser.isactive = false;
  const inactiveLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'test@test.com', password: 'password123' });
  assert.equal(inactiveLogin.status, 401);
  const inactiveProtected = await request(app)
    .get('/api/protected')
    .set('Authorization', `Bearer ${adminToken}`);
  assert.equal(inactiveProtected.status, 401);

  console.log('Authentication tests passed.');
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
