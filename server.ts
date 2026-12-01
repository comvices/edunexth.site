import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;

// Session signing key from env with secure random fallback in memory
const SESSION_SECRET =
  process.env.ADMIN_SESSION_SECRET && process.env.ADMIN_SESSION_SECRET.length >= 16
    ? process.env.ADMIN_SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

interface ClaimedAdmin {
  username: string;
  salt: string;
  passwordHashHex: string;
}

interface TokenPayload {
  sub: string;
  jti: string;
  iat: number;
  exp: number;
}

let claimedAdmin: ClaimedAdmin | null = null;
const revokedTokenIds = new Set<string>();
const failedAttempts = new Map<string, { count: number; resetAt: number }>();

function getAuthMode(): 'env' | 'claimed' | 'unclaimed' {
  const envUser = process.env.ADMIN_USERNAME?.trim() || '';
  const envPass = process.env.ADMIN_PASSWORD || '';
  if (envUser.length > 0 && envPass.length > 0) {
    return 'env';
  }
  if (claimedAdmin) {
    return 'claimed';
  }
  return 'unclaimed';
}

function timingSafeTextEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function signAdminToken(username: string): string {
  const now = Date.now();
  const payload: TokenPayload = {
    sub: username,
    jti: crypto.randomBytes(12).toString('hex'),
    iat: now,
    exp: now + SESSION_TTL_MS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');
  return `${payloadB64}.${sig}`;
}

function verifyAdminToken(token: string | undefined): TokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');

  const sigBuf = Buffer.from(sigB64, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as TokenPayload;
    if (!parsed.sub || !parsed.jti || !parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    if (revokedTokenIds.has(parsed.jti)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function extractBearerToken(req: Request): string | undefined {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return undefined;
  return authHeader.slice(7).trim();
}

function getClientIp(req: Request): string {
  const fwd = req.headers['x-forwarded-for'];
  if (typeof fwd === 'string' && fwd.length > 0) {
    return fwd.split(',')[0].trim();
  }
  if (Array.isArray(fwd) && fwd.length > 0) {
    return fwd[0].split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function isRateLimited(ip: string): boolean {
  const entry = failedAttempts.get(ip);
  if (!entry) return false;
  if (Date.now() > entry.resetAt) {
    failedAttempts.delete(ip);
    return false;
  }
  return entry.count >= 15;
}

function recordFailedAttempt(ip: string): void {
  const now = Date.now();
  const entry = failedAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    failedAttempts.set(ip, { count: 1, resetAt: now + 5 * 60 * 1000 });
  } else {
    entry.count += 1;
  }
}

function clearFailedAttempts(ip: string): void {
  failedAttempts.delete(ip);
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/admin/status', (req: Request, res: Response) => {
    const mode = getAuthMode();
    const token = extractBearerToken(req);
    const verified = verifyAdminToken(token);
    res.json({
      configured: mode !== 'unclaimed',
      mode,
      authenticated: Boolean(verified),
      username: verified ? verified.sub : null,
    });
  });

  app.post('/api/admin/setup', (req: Request, res: Response) => {
    const mode = getAuthMode();
    if (mode !== 'unclaimed') {
      res.status(409).json({
        error: 'บัญชีผู้ดูแลระบบถูกตั้งค่าไว้แล้ว กรุณาเข้าสู่ระบบด้วย Username และ Password',
      });
      return;
    }

    const rawUsername = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';

    if (
      rawUsername.length < 3 ||
      rawUsername.length > 64 ||
      !/^[a-zA-Z0-9._@-]+$/.test(rawUsername)
    ) {
      res.status(400).json({
        error: 'Username ต้องมีความยาว 3–64 ตัวอักษร (ภาษาอังกฤษ ตัวเลข . _ @ -)',
      });
      return;
    }

    if (rawPassword.length < 6 || rawPassword.length > 128) {
      res.status(400).json({
        error: 'Password ต้องมีความยาวอย่างน้อย 6 ตัวอักษร',
      });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const derivedKey = crypto.scryptSync(rawPassword, salt, 64).toString('hex');

    claimedAdmin = {
      username: rawUsername,
      salt,
      passwordHashHex: derivedKey,
    };

    const token = signAdminToken(rawUsername);
    res.status(201).json({
      token,
      username: rawUsername,
      mode: 'claimed',
    });
  });

  app.post('/api/admin/login', (req: Request, res: Response) => {
    const ip = getClientIp(req);
    if (isRateLimited(ip)) {
      res.status(429).json({
        error: 'ลองเข้าสู่ระบบผิดพลาดเกินจำนวนที่กำหนด กรุณารอสักครู่แล้วลองใหม่',
      });
      return;
    }

    const mode = getAuthMode();
    if (mode === 'unclaimed') {
      res.status(400).json({
        error: 'ยังไม่ได้ตั้งค่า Username และ Password สำหรับผู้ดูแลระบบ',
      });
      return;
    }

    const rawUsername = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!rawUsername || !rawPassword || rawUsername.length > 128 || rawPassword.length > 128) {
      res.status(400).json({ error: 'กรุณากรอก Username และ Password ให้ครบถ้วน' });
      return;
    }

    let valid = false;
    if (mode === 'env') {
      const envUser = process.env.ADMIN_USERNAME?.trim() || '';
      const envPass = process.env.ADMIN_PASSWORD || '';
      const userOk = timingSafeTextEqual(rawUsername, envUser);
      const passOk = timingSafeTextEqual(rawPassword, envPass);
      valid = userOk && passOk;
    } else if (mode === 'claimed' && claimedAdmin) {
      const userOk = timingSafeTextEqual(rawUsername, claimedAdmin.username);
      const candidateHash = crypto.scryptSync(rawPassword, claimedAdmin.salt, 64);
      const storedHash = Buffer.from(claimedAdmin.passwordHashHex, 'hex');
      const passOk =
        candidateHash.length === storedHash.length &&
        crypto.timingSafeEqual(candidateHash, storedHash);
      valid = userOk && passOk;
    }

    if (!valid) {
      recordFailedAttempt(ip);
      res.status(401).json({ error: 'Username หรือ Password ไม่ถูกต้อง' });
      return;
    }

    clearFailedAttempts(ip);
    const token = signAdminToken(rawUsername);
    res.json({
      token,
      username: rawUsername,
      mode,
    });
  });

  app.post('/api/admin/logout', (req: Request, res: Response) => {
    const token = extractBearerToken(req);
    const verified = verifyAdminToken(token);
    if (verified) {
      revokedTokenIds.add(verified.jti);
    }
    res.json({ ok: true });
  });

  const isProduction =
    process.env.NODE_ENV === 'production' ||
    (process.env.npm_lifecycle_event === 'start' &&
      fs.existsSync(path.resolve(__dirname, 'dist', 'index.html')));

  if (!isProduction) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Not Found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`edunext.site server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
