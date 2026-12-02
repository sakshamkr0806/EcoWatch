const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { OAuth2Client } = require('google-auth-library');
const prisma = require('../config');
const authMiddleware = require('../middleware/auth');

const router = express.Router();
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const TOKEN_LIFETIME = '7d';
const ROLE_PRIORITY = ['ADMIN', 'OPERATOR'];
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_EMAIL_LENGTH = 254;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_BYTES = 72;

function getJwtSecret() {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not configured');
  }
  return process.env.JWT_SECRET;
}

async function verifyGoogleIdToken(idToken) {
  if (!GOOGLE_CLIENT_ID || !idToken) {
    throw new Error('Missing client ID or id token');
  }
  
  const ticket = await new OAuth2Client(GOOGLE_CLIENT_ID).verifyIdToken(idToken);
  
  const payload = { ...ticket.getPayload(), email: ticket.getPayload().email };
  
  if (payload.sub) {
    payload.userId = payload.sub;
  } else {
    throw new Error('Invalid token: missing subject');
  }

  if (payload.iss !== 'https://accounts.google.com') {
    throw new Error('Invalid token: invalid issuer');
  }

  const expectedAudience = process.env.GOOGLE_CLIENT_ID;
  if (!payload.aud || payload.aud !== expectedAudience) {
    throw new Error('Invalid token: invalid audience');
  }

  if (payload.exp && Date.now() / 1000 > payload.exp) {
    throw new Error('Invalid token: expired');
  }

  if (!payload.email || typeof payload.email !== 'string') {
    throw new Error('Invalid token: missing email claim');
  }

  if (payload.email_verified !== true) {
    throw new Error('Invalid token: email not verified');
  }

  return payload;
}

function rolesForUser(user) {
  return [...new Set((user.userroles || []).map(({ role }) => role?.name).filter(Boolean))]
    .sort((left, right) => ROLE_PRIORITY.indexOf(left) - ROLE_PRIORITY.indexOf(right));
}

function publicUser(user, roles = rolesForUser(user)) {
  return {
    id: user.id,
    name: user.fullname,
    email: user.email,
    role: roles[0] || null,
  };
}

function issueToken(user, role, secret = getJwtSecret()) {
  return jwt.sign(
    { userId: user.id, role },
    secret,
    { algorithm: 'HS256', expiresIn: TOKEN_LIFETIME }
  );
}

function mapUniqueViolation(error) {
  return error?.code === 'P2002';
}

router.post('/register', async (req, res) => {
  const { name: fullname, email, password } = req.body || {};
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!normalizedEmail || normalizedEmail.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(normalizedEmail)) {
    return res.status(400).json({ error: 'A valid email address (max 254 characters) is required' });
  }
  if (typeof password !== 'string' || !password.trim() || password.length < MIN_PASSWORD_LENGTH || Buffer.byteLength(password, 'utf8') > MAX_PASSWORD_BYTES) {
    return res.status(400).json({ error: 'Password must be at least 8 non-whitespace characters and at most 72 bytes' });
  }

  try {
    const jwtSecret = getJwtSecret();
    const existingUser = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existingUser) {
      return res.status(409).json({ error: 'User already exists' });
    }

    // Self-service registration is limited to the least-privileged canonical role.
    const viewerRole = await prisma.role.findFirst({ where: { name: 'VIEWER' } });
    if (!viewerRole) {
      return res.status(503).json({ error: 'Registration is not configured' });
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const user = await prisma.$transaction(async (transaction) => {
      const createdUser = await transaction.user.create({
        data: {
          fullname: typeof fullname === 'string' && fullname.trim() ? fullname.trim() : null,
          email: normalizedEmail,
          password: hashedPassword,
          updatedat: new Date(),
        },
      });
      await transaction.userRoles.create({
        data: { userid: createdUser.id, roleid: viewerRole.id },
      });
      return createdUser;
    });

    const token = issueToken(user, 'VIEWER', jwtSecret);
    return res.status(201).json({ ...publicUser(user, ['VIEWER']), token });
  } catch (error) {
    if (mapUniqueViolation(error)) {
      return res.status(409).json({ error: 'User already exists' });
    }
    if (error.message === 'JWT_SECRET is not configured') {
      return res.status(500).json({ error: 'Authentication is not configured' });
    }
    console.error('Registration failed:', error.message);
    return res.status(500).json({ error: 'Unable to register user' });
  }
});

router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) {
    return res.status(400).json({ error: 'Email and password required' });
  }

  try {
    const jwtSecret = getJwtSecret();
    const user = await prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
      include: { userroles: { include: { role: true } } },
    });
    if (!user || !user.password || !user.isactive) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const passwordMatches = await bcrypt.compare(password, user.password);
    if (!passwordMatches) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const roles = rolesForUser(user);
    if (!roles.length) {
      return res.status(403).json({ error: 'User has no assigned role' });
    }

    const role = roles[0];
    return res.json({ ...publicUser(user, roles), token: issueToken(user, role, jwtSecret) });
  } catch (error) {
    if (error.message === 'JWT_SECRET is not configured') {
      return res.status(500).json({ error: 'Authentication is not configured' });
    }
    console.error('Login failed:', error.message);
    return res.status(500).json({ error: 'Unable to log in' });
  }
});

router.post('/google', async (req, res) => {
  try {
    const idToken = req.body.idToken;
    if (!idToken || typeof idToken !== 'string') {
      return res.status(400).json({ error: 'Id token is required' });
    }

    const payload = await verifyGoogleIdToken(idToken);
    
    const existingOAuthAccount = await prisma.oauthaccount.findUnique({
      where: {
        provider_provideraccountid: [payload.provider, payload.userId],
      },
    });

    if (existingOAuthAccount) {
      const user = await prisma.user.findUnique({
        where: { id: existingOAuthAccount.userid },
        include: { userroles: { include: { role: true } } },
      });

      if (!user || !user.isactive) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }

      const roles = rolesForUser(user);
      const jwtSecret = getJwtSecret();
      const token = issueToken(user, roles[0], jwtSecret);

      return res.json({ ...publicUser(user, roles), token });
    }

    const existingUserByEmail = await prisma.user.findUnique({
      where: { email: payload.email },
      include: { userroles: { include: { role: true } } },
    });

    if (existingUserByEmail) {
      return res.status(409).json({ error: 'Account already exists with this email' });
    }

    const viewerRole = await prisma.role.findFirst({ where: { name: 'VIEWER' } });
    if (!viewerRole) {
      return res.status(503).json({ error: 'Registration is not configured' });
    }

    const [user, oAuthAccount, userRole] = await prisma.$transaction([
      prisma.user.create({
        data: {
          email: payload.email,
          fullname: typeof payload.name === 'string' ? payload.name : null,
          avatarurl: payload.picture || null,
          isactive: true,
          updatedat: new Date(),
        },
      }),
      prisma.oauthaccount.create({
        data: {
          userid: user.id,
          provider: payload.provider || 'GOOGLE',
          provideraccountid: payload.userId,
          createdat: new Date(),
        },
      }),
      prisma.userRoles.create({
        data: { userid: user.id, roleid: viewerRole.id, assignedat: new Date() },
      }),
    ]);

    const roles = rolesForUser(user);
    const jwtSecret = getJwtSecret();
    const token = issueToken(user, roles[0], jwtSecret);

    return res.status(201).json({ ...publicUser(user, roles), token });
  } catch (error) {
    if (error.message === 'JWT_SECRET is not configured') {
      return res.status(500).json({ error: 'Authentication is not configured' });
    }
    console.error('Google sign-in failed:', error.message);
    return res.status(500).json({ error: 'Unable to authenticate with Google' });
  }
});

router.get('/me', authMiddleware, (req, res) => {
  const { id, name, email, role } = req.user;
  return res.json({ id, name, email, role });
});

module.exports = router;
