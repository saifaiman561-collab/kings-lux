import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  analyzeProductBatchWithGemini,
  analyzeProductImagesWithGemini,
  parseGeminiRateLimitInfo,
  type AnalyzeCategoryInput,
  type AnalyzeImageInput,
  type BatchAnalyzeItemInput,
} from './src/server/geminiAnalyze.ts';

const APP_VERSION = '2.1.1';
const ADMIN_ALLOWED_EMAIL = 'saifaiman561@gmail.com';
const PORT = Number(process.env.PORT || 3000);
const IS_PRODUCTION = process.env.NODE_ENV === 'production';
const CREDENTIALS_DIR = path.resolve(process.cwd(), '.data');
const CREDENTIALS_FILE = path.join(CREDENTIALS_DIR, 'admin-credentials.json');
const SESSION_COOKIE_NAME = 'kl_admin_session';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

function readFirebaseApiKey(): string {
  try {
    const raw = fs.readFileSync(path.resolve(process.cwd(), 'firebase-applet-config.json'), 'utf8');
    const parsed = JSON.parse(raw) as { apiKey?: string };
    return typeof parsed?.apiKey === 'string' ? parsed.apiKey.trim() : '';
  } catch {
    return '';
  }
}

// Salted scrypt digest of the initial admin passcode (never stores plaintext passcode in code)
const INITIAL_CREDENTIAL = {
  salt: '7a9d3f21e80b4c65a1129f40d8c73e55',
  hash: 'fa436fc1c468a04dd415c39b7c624338465bd30bbe9c2c4b08d53594ab723f8e7575ee11149285f52fb1de281b5227596904aa143e6c0630caf214d052d04cfd',
};

const SERVER_HMAC_SECRET =
  process.env.ADMIN_SESSION_SECRET && process.env.ADMIN_SESSION_SECRET.length >= 16
    ? process.env.ADMIN_SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

interface StoredCredential {
  salt: string;
  hash: string;
  updatedAt?: string;
}

interface SessionRecord {
  jti: string;
  expiresAt: number;
}

const activeSessions = new Map<string, SessionRecord>();
const loginRateLimiter = new Map<string, { count: number; resetAt: number }>();

function hashPasscode(passcode: string, saltHex: string): string {
  return crypto.scryptSync(passcode, saltHex, 64).toString('hex');
}

function timingSafeHexEqual(aHex: string, bHex: string): boolean {
  try {
    const aBuf = Buffer.from(aHex, 'hex');
    const bBuf = Buffer.from(bHex, 'hex');
    if (aBuf.length === 0 || aBuf.length !== bBuf.length) return false;
    return crypto.timingSafeEqual(aBuf, bBuf);
  } catch {
    return false;
  }
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const aDigest = crypto.createHash('sha256').update(a, 'utf8').digest();
  const bDigest = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(aDigest, bDigest);
}

function loadPersistedCredential(): StoredCredential | null {
  try {
    if (!fs.existsSync(CREDENTIALS_FILE)) return null;
    const raw = fs.readFileSync(CREDENTIALS_FILE, 'utf8');
    const parsed = JSON.parse(raw) as StoredCredential;
    if (
      typeof parsed?.salt === 'string' &&
      typeof parsed?.hash === 'string' &&
      parsed.salt.length >= 16 &&
      parsed.hash.length >= 64
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function savePersistedCredential(passcode: string): void {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = hashPasscode(passcode, salt);
  fs.mkdirSync(CREDENTIALS_DIR, { recursive: true, mode: 0o700 });
  const payload: StoredCredential = {
    salt,
    hash,
    updatedAt: new Date().toISOString(),
  };
  fs.writeFileSync(CREDENTIALS_FILE, JSON.stringify(payload, null, 2), { mode: 0o600 });
}

function normalizePasscodeInput(raw: string): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06F0))
    .trim();
}

function verifyAdminPasscode(candidate: string): boolean {
  const normalized = normalizePasscodeInput(candidate);
  if (!normalized || normalized.length > 128) {
    return false;
  }
  const persisted = loadPersistedCredential();
  if (persisted) {
    const candidateHash = hashPasscode(normalized, persisted.salt);
    return timingSafeHexEqual(candidateHash, persisted.hash);
  }
  const initialHash = hashPasscode(normalized, INITIAL_CREDENTIAL.salt);
  if (timingSafeHexEqual(initialHash, INITIAL_CREDENTIAL.hash)) {
    return true;
  }
  const envPasscode = normalizePasscodeInput(process.env.ADMIN_PASSCODE || '');
  if (envPasscode && envPasscode.length > 0) {
    return timingSafeStringEqual(normalized, envPasscode);
  }
  return false;
}

function signSessionToken(jti: string, expiresAt: number): string {
  const payload = `${jti}.${expiresAt}`;
  const sig = crypto
    .createHmac('sha256', SERVER_HMAC_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string | undefined | null): SessionRecord | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [jti, expStr, sig] = parts;
  if (!jti || !expStr || !sig) return null;
  const expiresAt = Number(expStr);
  if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) {
    activeSessions.delete(jti);
    return null;
  }
  const expectedSig = crypto
    .createHmac('sha256', SERVER_HMAC_SECRET)
    .update(`${jti}.${expStr}`)
    .digest('base64url');
  if (!timingSafeStringEqual(sig, expectedSig)) return null;
  const record = activeSessions.get(jti);
  if (!record || record.expiresAt <= Date.now()) {
    activeSessions.delete(jti);
    return null;
  }
  return record;
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

function extractSessionToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  const cookies = parseCookies(req.headers.cookie);
  return cookies[SESSION_COOKIE_NAME] || null;
}

function isHttpsRequest(req: Request): boolean {
  if (req.secure) return true;
  const forwarded = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  return forwarded.includes('https');
}

function setSessionCookie(req: Request, res: Response, token: string): void {
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAgeSec}`,
  ];
  if (isHttpsRequest(req)) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'Max-Age=0',
  ];
  if (isHttpsRequest(req)) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function checkRateLimit(ip: string): { allowed: boolean; retryAfterSec?: number } {
  const now = Date.now();
  if (loginRateLimiter.size > 200) {
    for (const [key, item] of loginRateLimiter.entries()) {
      if (item.resetAt <= now) loginRateLimiter.delete(key);
    }
  }
  const windowMs = 10 * 60 * 1000;
  const maxAttempts = 10;
  const entry = loginRateLimiter.get(ip);
  if (!entry || entry.resetAt <= now) {
    loginRateLimiter.set(ip, { count: 1, resetAt: now + windowMs });
    return { allowed: true };
  }
  if (entry.count >= maxAttempts) {
    return { allowed: false, retryAfterSec: Math.ceil((entry.resetAt - now) / 1000) };
  }
  entry.count += 1;
  return { allowed: true };
}

function requireCsrfHeader(req: Request, res: Response, next: NextFunction): void {
  const customHeader = req.headers['x-requested-with'];
  if (customHeader === 'KingsLux') {
    next();
    return;
  }
  const origin = req.headers.origin;
  const host = req.headers.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) {
        next();
        return;
      }
    } catch {
      // fall through
    }
  }
  res.status(403).json({ ok: false, error: 'طلب غير مصرح به (تحقق الأمان).' });
}

function requireAdminSession(req: Request, res: Response, next: NextFunction): void {
  const token = extractSessionToken(req);
  const session = verifySessionToken(token);
  if (!session) {
    res.status(401).json({ ok: false, error: 'انتهت جلسة الأدمن أو غير مصرح بها.' });
    return;
  }
  (req as Request & { adminSession?: SessionRecord }).adminSession = session;
  next();
}

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC32_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

const EXPORT_EXCLUDED_DIRS = new Set([
  'node_modules',
  '.git',
  '.data',
  '.aistudio',
  '.firebase',
  'coverage',
  'dev-dist',
  'dist',
  '.playwright-cli',
]);

const EXPORT_EXCLUDED_FILES = new Set([
  '.env',
  '.env.local',
  '.env.production',
  '.env.development',
]);

function collectProjectFiles(rootDir: string, currentDir = rootDir): string[] {
  const entries = fs.readdirSync(currentDir, { withFileTypes: true });
  const results: string[] = [];
  for (const entry of entries) {
    if (entry.isSymbolicLink()) continue;
    if (entry.isDirectory()) {
      if (EXPORT_EXCLUDED_DIRS.has(entry.name)) continue;
      results.push(...collectProjectFiles(rootDir, path.join(currentDir, entry.name)));
    } else if (entry.isFile()) {
      if (
        EXPORT_EXCLUDED_FILES.has(entry.name) ||
        entry.name.endsWith('.zip') ||
        entry.name.endsWith('.keystore')
      ) {
        continue;
      }
      results.push(path.join(currentDir, entry.name));
    }
  }
  return results;
}

function buildProjectZipBuffer(rootDir: string): Buffer {
  const files = collectProjectFiles(rootDir);
  const localChunks: Buffer[] = [];
  const centralChunks: Buffer[] = [];
  let offset = 0;

  for (const absPath of files) {
    const relPath = path.relative(rootDir, absPath).split(path.sep).join('/');
    const nameBuf = Buffer.from(relPath, 'utf8');
    const rawBuf = fs.readFileSync(absPath);
    const compressedBuf = zlib.deflateRawSync(rawBuf, { level: 6 });
    const fileCrc = crc32(rawBuf);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHeader.writeUInt16LE(8, 8); // deflate
    localHeader.writeUInt16LE(0, 10); // mod time
    localHeader.writeUInt16LE(0x5421, 12); // mod date
    localHeader.writeUInt32LE(fileCrc, 14);
    localHeader.writeUInt32LE(compressedBuf.length, 18);
    localHeader.writeUInt32LE(rawBuf.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28); // extra length

    localChunks.push(localHeader, nameBuf, compressedBuf);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8); // UTF-8 flag
    centralHeader.writeUInt16LE(8, 10); // deflate
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0x5421, 14);
    centralHeader.writeUInt32LE(fileCrc, 16);
    centralHeader.writeUInt32LE(compressedBuf.length, 20);
    centralHeader.writeUInt32LE(rawBuf.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralChunks.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + compressedBuf.length;
  }

  const centralSize = centralChunks.reduce((acc, b) => acc + b.length, 0);
  const endRecord = Buffer.alloc(22);
  endRecord.writeUInt32LE(0x06054b50, 0);
  endRecord.writeUInt16LE(0, 4);
  endRecord.writeUInt16LE(0, 6);
  endRecord.writeUInt16LE(files.length, 8);
  endRecord.writeUInt16LE(files.length, 10);
  endRecord.writeUInt32LE(centralSize, 12);
  endRecord.writeUInt32LE(offset, 16);
  endRecord.writeUInt16LE(0, 20);

  return Buffer.concat([...localChunks, ...centralChunks, endRecord]);
}

const COMPRESSIBLE_CONTENT_TYPE_RE =
  /^(?:text\/|application\/(?:javascript|x-javascript|json|manifest\+json|xml)|image\/svg\+xml)/i;

function createCompressionMiddleware() {
  return (req: Request, res: Response, next: NextFunction) => {
    if (req.method === 'HEAD' || req.path === '/api/admin/export-project') {
      next();
      return;
    }

    const acceptEncoding = String(req.headers['accept-encoding'] || '').toLowerCase();
    const encoding: 'br' | 'gzip' | null = acceptEncoding.includes('br')
      ? 'br'
      : acceptEncoding.includes('gzip')
        ? 'gzip'
        : null;

    if (!encoding) {
      next();
      return;
    }

    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);
    let compressor: zlib.BrotliCompress | zlib.Gzip | null = null;
    let decided = false;

    const shouldCompressResponse = (firstChunkLen: number): boolean => {
      if (decided) return compressor !== null;
      decided = true;
      if (res.statusCode === 204 || res.statusCode === 304) return false;
      if (res.getHeader('Content-Encoding')) return false;
      const contentType = String(res.getHeader('Content-Type') || '');
      if (!COMPRESSIBLE_CONTENT_TYPE_RE.test(contentType)) return false;
      const rawLength = Number(res.getHeader('Content-Length'));
      const effectiveLen = Number.isFinite(rawLength) && rawLength > 0 ? rawLength : firstChunkLen;
      if (effectiveLen > 0 && effectiveLen < 1024) return false;

      res.removeHeader('Content-Length');
      res.setHeader('Content-Encoding', encoding);
      res.vary('Accept-Encoding');

      compressor =
        encoding === 'br'
          ? zlib.createBrotliCompress({
              params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 4 },
            })
          : zlib.createGzip({ level: 6 });

      compressor.on('data', (compressedChunk: Buffer) => {
        origWrite(compressedChunk);
      });
      compressor.on('end', () => {
        origEnd();
      });
      res.on('close', () => {
        if (compressor && !compressor.destroyed) {
          compressor.destroy();
        }
      });
      return true;
    };

    res.write = ((
      chunk: unknown,
      encOrCb?: BufferEncoding | (() => void),
      cb?: () => void
    ): boolean => {
      const bufLen =
        typeof chunk === 'string'
          ? Buffer.byteLength(chunk, typeof encOrCb === 'string' ? encOrCb : 'utf8')
          : Buffer.isBuffer(chunk) || chunk instanceof Uint8Array
            ? chunk.byteLength
            : 0;
      if (shouldCompressResponse(bufLen || 2048) && compressor) {
        if (typeof encOrCb === 'function') {
          return compressor.write(chunk as Buffer, encOrCb);
        }
        return compressor.write(chunk as string | Buffer, encOrCb as BufferEncoding, cb);
      }
      if (typeof encOrCb === 'function') {
        return origWrite(chunk as Buffer, encOrCb);
      }
      return origWrite(chunk as string | Buffer, encOrCb as BufferEncoding, cb);
    }) as Response['write'];

    res.end = ((
      chunk?: unknown,
      encOrCb?: BufferEncoding | (() => void),
      cb?: () => void
    ): Response => {
      if (typeof chunk === 'function') {
        if (compressor) {
          compressor.end(chunk);
          return res;
        }
        return origEnd(chunk);
      }
      const bufLen =
        typeof chunk === 'string'
          ? Buffer.byteLength(chunk, typeof encOrCb === 'string' ? encOrCb : 'utf8')
          : Buffer.isBuffer(chunk) || chunk instanceof Uint8Array
            ? chunk.byteLength
            : 0;
      if (shouldCompressResponse(bufLen) && compressor) {
        if (chunk !== undefined) {
          if (typeof encOrCb === 'string') {
            compressor.write(chunk as string, encOrCb);
          } else {
            compressor.write(chunk as Buffer);
          }
        }
        if (typeof encOrCb === 'function') {
          compressor.end(encOrCb);
        } else {
          compressor.end(cb);
        }
        return res;
      }
      if (typeof encOrCb === 'function') {
        return origEnd(chunk as Buffer, encOrCb);
      }
      return origEnd(chunk as string | Buffer, encOrCb as BufferEncoding, cb);
    }) as Response['end'];

    next();
  };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(createCompressionMiddleware());
  const smallJsonParser = express.json({ limit: '64kb' });
  app.use((req, res, next) => {
    if (
      req.path === '/api/admin/analyze-product-images' ||
      req.path === '/api/admin/analyze-product-batch'
    ) {
      next();
      return;
    }
    smallJsonParser(req, res, next);
  });

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'kings-lux-store', version: APP_VERSION });
  });

  function issueAdminSession(req: Request, res: Response) {
    const now = Date.now();
    for (const [existingJti, existingRecord] of activeSessions.entries()) {
      if (existingRecord.expiresAt <= now) {
        activeSessions.delete(existingJti);
      }
    }
    const jti = crypto.randomBytes(24).toString('hex');
    const expiresAt = now + SESSION_TTL_MS;
    activeSessions.set(jti, { jti, expiresAt });
    const token = signSessionToken(jti, expiresAt);
    setSessionCookie(req, res, token);
    return { token, expiresAt };
  }

  app.post('/api/admin/login', (req, res) => {
    const clientIp = req.ip || 'unknown';
    const rate = checkRateLimit(clientIp);
    if (!rate.allowed) {
      res.status(429).json({
        ok: false,
        error: `تم تجاوز الحد المسموح من المحاولات. يرجى الانتظار ${rate.retryAfterSec} ثانية.`,
      });
      return;
    }

    const passcode = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!verifyAdminPasscode(passcode)) {
      res.status(401).json({
        ok: false,
        error: 'كلمة مرور لوحة الأدمن غير صحيحة.',
      });
      return;
    }

    loginRateLimiter.delete(clientIp);
    const { token, expiresAt } = issueAdminSession(req, res);

    res.json({
      ok: true,
      authenticated: true,
      token,
      expiresAt,
    });
  });

  app.post('/api/admin/login-google', requireCsrfHeader, async (req, res) => {
    const clientIp = req.ip || 'unknown';
    const rate = checkRateLimit(clientIp);
    if (!rate.allowed) {
      res.status(429).json({
        ok: false,
        error: `تم تجاوز الحد المسموح من المحاولات. يرجى الانتظار ${rate.retryAfterSec} ثانية.`,
      });
      return;
    }

    const idToken = typeof req.body?.idToken === 'string' ? req.body.idToken.trim() : '';
    if (!idToken || idToken.length < 32 || idToken.length > 8192) {
      res.status(400).json({
        ok: false,
        error: 'رمز المصادقة من Google غير صالح.',
      });
      return;
    }

    const firebaseApiKey = readFirebaseApiKey();
    if (!firebaseApiKey) {
      res.status(500).json({
        ok: false,
        error: 'إعدادات Firebase Auth غير متوفرة على الخادم.',
      });
      return;
    }

    try {
      const verifyResp = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ idToken }),
        }
      );
      if (!verifyResp.ok) {
        res.status(401).json({
          ok: false,
          error: 'تعذر التحقق من جلسة Google عبر Firebase Auth.',
        });
        return;
      }

      const data = (await verifyResp.json()) as {
        users?: Array<{ email?: string; emailVerified?: boolean; localId?: string }>;
      };
      const user = data?.users?.[0];
      const userEmail = String(user?.email || '').trim().toLowerCase();
      if (!user || !user.emailVerified || userEmail !== ADMIN_ALLOWED_EMAIL) {
        res.status(403).json({
          ok: false,
          error: `غير مصرح لهذا الحساب (${user?.email || 'غير معروف'}) بدخول لوحة التحكم. المسموح فقط: ${ADMIN_ALLOWED_EMAIL}`,
        });
        return;
      }

      loginRateLimiter.delete(clientIp);
      const { token, expiresAt } = issueAdminSession(req, res);
      res.json({
        ok: true,
        authenticated: true,
        email: user.email,
        token,
        expiresAt,
      });
    } catch {
      res.status(500).json({
        ok: false,
        error: 'تعذر الاتصال بخدمة التحقق من حساب Google حالياً.',
      });
    }
  });

  app.get('/api/admin/session', (req, res) => {
    const token = extractSessionToken(req);
    const session = verifySessionToken(token);
    if (!session) {
      res.json({ ok: true, authenticated: false });
      return;
    }
    res.json({
      ok: true,
      authenticated: true,
      expiresAt: session.expiresAt,
    });
  });

  app.post('/api/admin/change-password', requireCsrfHeader, requireAdminSession, (req, res) => {
    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = normalizePasscodeInput(
      typeof req.body?.newPassword === 'string' ? req.body.newPassword : ''
    );

    if (!verifyAdminPasscode(currentPassword)) {
      res.status(400).json({
        ok: false,
        error: 'كلمة المرور الحالية غير صحيحة.',
      });
      return;
    }

    if (newPassword.length < 6 || newPassword.length > 128) {
      res.status(400).json({
        ok: false,
        error: 'كلمة المرور الجديدة يجب أن تكون بين 6 و 128 حرفاً.',
      });
      return;
    }

    savePersistedCredential(newPassword);

    // Revoke previous sessions and issue a fresh session for current admin
    const currentSession = (req as Request & { adminSession?: SessionRecord }).adminSession;
    activeSessions.clear();
    const nextJti = currentSession?.jti || crypto.randomBytes(24).toString('hex');
    const expiresAt = Date.now() + SESSION_TTL_MS;
    activeSessions.set(nextJti, { jti: nextJti, expiresAt });
    const nextToken = signSessionToken(nextJti, expiresAt);
    setSessionCookie(req, res, nextToken);

    res.json({
      ok: true,
      message: 'تم تحديث كلمة مرور لوحة الأدمن وحفظها بتشفير آمن بنجاح.',
      token: nextToken,
      expiresAt,
    });
  });

  app.post('/api/admin/logout', (req, res) => {
    const token = extractSessionToken(req);
    const session = verifySessionToken(token);
    if (session) {
      activeSessions.delete(session.jti);
    }
    clearSessionCookie(req, res);
    res.json({ ok: true, authenticated: false });
  });

  app.get('/api/admin/export-project', requireAdminSession, (_req, res) => {
    try {
      const zipBuffer = buildProjectZipBuffer(process.cwd());
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="kings-lux-store-v${APP_VERSION}-release.zip"`
      );
      res.setHeader('Cache-Control', 'no-store');
      res.send(zipBuffer);
    } catch (err) {
      console.error('Project export error:', err);
      res.status(500).json({ ok: false, error: 'تعذر تجهيز ملف المشروع المضغوط.' });
    }
  });

  const validateImageList = (rawImages: unknown[]): { images?: AnalyzeImageInput[]; error?: string } => {
    const validImages: AnalyzeImageInput[] = [];
    for (const item of rawImages) {
      const obj = item as { mimeType?: unknown; data?: unknown } | null;
      const mimeType = typeof obj?.mimeType === 'string' ? obj.mimeType.trim() : '';
      const data = typeof obj?.data === 'string' ? obj.data.trim() : '';
      if (!/^image\/(jpeg|jpg|png|webp|gif)$/i.test(mimeType)) {
        return { error: 'صيغة الصورة غير مدعومة للتحليل.' };
      }
      if (!data || data.length > 2_000_000) {
        return { error: 'حجم الصورة المرسلة للتحليل غير صالح أو كبير جداً.' };
      }
      validImages.push({ mimeType, data });
    }
    return { images: validImages };
  };

  const normalizeCategoriesInput = (rawCategories: unknown): AnalyzeCategoryInput[] => {
    const list = Array.isArray(rawCategories) ? rawCategories : [];
    return list
      .slice(0, 40)
      .filter((c: unknown): c is AnalyzeCategoryInput => {
        const obj = c as { id?: unknown; name?: unknown } | null;
        return Boolean(obj && typeof obj.id === 'string' && typeof obj.name === 'string');
      })
      .map((c: AnalyzeCategoryInput) => ({
        id: c.id.slice(0, 128),
        name: c.name.slice(0, 120),
      }));
  };

  const sendGeminiAnalyzeError = (res: Response, err: unknown) => {
    const rateInfo = parseGeminiRateLimitInfo(err);
    if (rateInfo.isRateLimit) {
      console.warn(`Gemini rate limit reached (429); retry in ${rateInfo.retryAfterSeconds}s`);
      res.status(429).json({
        ok: false,
        code: 'RATE_LIMITED',
        retryAfterSeconds: rateInfo.retryAfterSeconds,
        error: `تم الوصول للحد المجاني المؤقت لطلبات الذكاء الاصطناعي. انتظر ${rateInfo.retryAfterSeconds} ثانية ثم أعد المحاولة، أو أكمل التعديل يدوياً.`,
      });
      return;
    }

    const errObj = err as { status?: number; message?: string } | null;
    const status = typeof errObj?.status === 'number' ? errObj.status : 500;
    let code = 'ANALYZE_FAILED';
    let errorMsg =
      errObj?.message && /[\u0600-\u06FF]/.test(errObj.message)
        ? errObj.message
        : 'تعذر تحليل صور المنتج عبر الذكاء الاصطناعي. يمكنك تعديل الحقول يدوياً أو إعادة المحاولة.';

    if (status === 401 || status === 403) {
      code = 'INVALID_API_KEY';
      errorMsg = 'مفتاح GEMINI_API_KEY غير صالح أو يفتقر للصلاحيات في إعدادات الأسرار.';
    } else if (status === 502) {
      code = 'INVALID_AI_RESPONSE';
    } else if (status === 503) {
      code = 'SERVICE_UNAVAILABLE';
      errorMsg = 'نموذج الذكاء الاصطناعي مزدحم مؤقتاً. أعد المحاولة بعد ثوانٍ أو أكمل البيانات يدوياً.';
    }
    console.warn('Gemini analyze failed:', status, code);
    res.status(status >= 400 && status < 600 ? status : 500).json({
      ok: false,
      code,
      ...(status === 503 ? { retryAfterSeconds: 4 } : {}),
      error: errorMsg,
    });
  };

  app.post(
    '/api/admin/analyze-product-images',
    express.json({ limit: '6mb' }),
    requireCsrfHeader,
    requireAdminSession,
    async (req, res) => {
      const apiKey = process.env.GEMINI_API_KEY?.trim();
      if (!apiKey) {
        res.status(500).json({
          ok: false,
          error:
            'مفتاح الذكاء الاصطناعي GEMINI_API_KEY غير مُعد على الخادم. يرجى إضافته من إعدادات المشروع ثم المحاولة مجدداً.',
        });
        return;
      }

      const rawImages = Array.isArray(req.body?.images) ? req.body.images : [];
      if (rawImages.length === 0 || rawImages.length > 8) {
        res.status(400).json({
          ok: false,
          error: 'يرجى إرسال من صورة واحدة إلى 8 صور صالحة للمنتج.',
        });
        return;
      }

      const validated = validateImageList(rawImages);
      if (validated.error || !validated.images) {
        res.status(400).json({ ok: false, error: validated.error || 'بيانات الصور غير صالحة.' });
        return;
      }

      const categories = normalizeCategoriesInput(req.body?.categories);

      try {
        const suggestion = await analyzeProductImagesWithGemini({
          apiKey,
          images: validated.images,
          categories,
        });
        res.json({ ok: true, suggestion });
      } catch (err: unknown) {
        sendGeminiAnalyzeError(res, err);
      }
    }
  );

  app.post(
    '/api/admin/analyze-product-batch',
    express.json({ limit: '14mb' }),
    requireCsrfHeader,
    requireAdminSession,
    async (req, res) => {
      const apiKey = process.env.GEMINI_API_KEY?.trim();
      if (!apiKey) {
        res.status(500).json({
          ok: false,
          error:
            'مفتاح الذكاء الاصطناعي GEMINI_API_KEY غير مُعد على الخادم. يرجى إضافته من إعدادات المشروع ثم المحاولة مجدداً.',
        });
        return;
      }

      const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
      if (rawItems.length === 0 || rawItems.length > 6) {
        res.status(400).json({
          ok: false,
          error: 'يرجى إرسال من 1 إلى 6 منتجات في الدفعة الواحدة.',
        });
        return;
      }

      const validItems: BatchAnalyzeItemInput[] = [];
      for (const rawItem of rawItems) {
        const obj = rawItem as { index?: unknown; images?: unknown } | null;
        const idx = typeof obj?.index === 'number' && Number.isFinite(obj.index)
          ? Math.round(obj.index)
          : validItems.length;
        const rawImages = Array.isArray(obj?.images) ? obj.images : [];
        if (rawImages.length === 0 || rawImages.length > 4) {
          res.status(400).json({
            ok: false,
            error: 'كل منتج في الدفعة يجب أن يحتوي على 1 إلى 4 صور.',
          });
          return;
        }
        const validated = validateImageList(rawImages);
        if (validated.error || !validated.images) {
          res.status(400).json({ ok: false, error: validated.error || 'بيانات الصور غير صالحة.' });
          return;
        }
        validItems.push({ index: idx, images: validated.images });
      }

      const categories = normalizeCategoriesInput(req.body?.categories);

      try {
        const suggestions = await analyzeProductBatchWithGemini({
          apiKey,
          items: validItems,
          categories,
        });
        res.json({ ok: true, suggestions });
      } catch (err: unknown) {
        sendGeminiAnalyzeError(res, err);
      }
    }
  );

  app.use('/api', (_req, res) => {
    res.status(404).json({ ok: false, error: 'طلب غير موجود.' });
  });

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) {
          next();
          return;
        }
        const safeCode = result.code.replace(
          'transport.connect(createHMRHandler(handleMessage));',
          '/* HMR WebSocket disabled */'
        );
        res.setHeader('Content-Type', 'application/javascript');
        res.send(safeCode);
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const assetsDir = path.join(distDir, 'assets');
    const indexHtmlPath = path.join(distDir, 'index.html');
    if (fs.existsSync(assetsDir)) {
      app.use(
        '/assets',
        express.static(assetsDir, {
          maxAge: '365d',
          immutable: true,
        })
      );
    }
    if (fs.existsSync(distDir)) {
      app.use(
        express.static(distDir, {
          maxAge: '1h',
          setHeaders: (res, filePath) => {
            if (
              filePath.endsWith('index.html') ||
              filePath.endsWith('sw.js') ||
              filePath.endsWith('manifest.webmanifest')
            ) {
              res.setHeader('Cache-Control', 'no-cache, must-revalidate');
            }
          },
        })
      );
    } else {
      console.warn('Warning: dist directory not found in production mode:', distDir);
    }
    app.get('*', (_req, res, next) => {
      if (!fs.existsSync(indexHtmlPath)) {
        res.status(503).json({
          ok: false,
          error: 'تعذر العثور على ملفات الواجهة المبنية (dist). يرجى إعادة بناء التطبيق.',
        });
        return;
      }
      res.setHeader('Cache-Control', 'no-cache, must-revalidate');
      res.sendFile(indexHtmlPath, (err) => {
        if (err) next(err);
      });
    });
  }

  app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
    const errObj = err as { type?: string; status?: number; message?: string } | null;
    if (res.headersSent) return;
    if (errObj?.type === 'entity.too.large') {
      res.status(413).json({ ok: false, error: 'حجم البيانات المرسلة أكبر من الحد المسموح.' });
      return;
    }
    if (errObj?.type === 'entity.parse.failed' || err instanceof SyntaxError) {
      res.status(400).json({ ok: false, error: 'تنسيق البيانات المرسلة (JSON) غير صالح.' });
      return;
    }
    console.error('Unhandled Express error:', errObj?.message || err);
    if (req.path.startsWith('/api')) {
      res.status(500).json({ ok: false, error: 'حدث خطأ غير متوقع في الخادم.' });
      return;
    }
    res.status(500).send('Internal Server Error');
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Kings Lux Store server running at http://0.0.0.0:${PORT}`);
  });
}

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled promise rejection:', reason);
});

startServer().catch((err) => {
  console.error('Failed to start Kings Lux server:', err);
  process.exit(1);
});
