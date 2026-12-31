import { ZodError } from 'zod';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type UserRole = 'ADMIN' | 'TEACHER' | 'STUDENT';

export interface AuthContext {
  userId: number;
  firebaseUid: string;
  fullName: string;
  email: string | null;
  role: UserRole;
  teacherId: number | null;
  studentId: number | null;
}

export interface Env {
  DB: D1Database;
  ENVIRONMENT?: string;
  AUTH_REQUIRED?: string;
  FIREBASE_PROJECT_ID?: string;
  WHATSAPP_OUTBOUND_ENABLED?: string;
}

// ---------------------------------------------------------------------------
// HTTP & Error Envelopes
// ---------------------------------------------------------------------------

export class AppError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function jsonOk<T>(data: T, meta: Record<string, unknown> = {}, status = 200): Response {
  return new Response(JSON.stringify({ data, meta }), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

export function jsonError(err: unknown): Response {
  if (err instanceof AppError) {
    return new Response(
      JSON.stringify({
        error: {
          code: err.code,
          message: err.message,
          ...(err.details !== undefined ? { details: err.details } : {}),
        },
      }),
      { status: err.status, headers: { 'Content-Type': 'application/json; charset=utf-8' } },
    );
  }

  if (err instanceof ZodError) {
    return new Response(
      JSON.stringify({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Request validation failed',
          details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
        },
      }),
      { status: 400, headers: { 'Content-Type': 'application/json; charset=utf-8' } },
    );
  }

  const message = err instanceof Error ? err.message : 'Internal server error';
  return new Response(
    JSON.stringify({ error: { code: 'INTERNAL_ERROR', message } }),
    { status: 500, headers: { 'Content-Type': 'application/json; charset=utf-8' } },
  );
}

export async function parseJsonBody(request: Request): Promise<unknown> {
  const contentType = request.headers.get('content-type') ?? '';
  if (!contentType.toLowerCase().includes('application/json')) {
    throw new AppError(400, 'INVALID_CONTENT_TYPE', 'Content-Type must be application/json');
  }
  try {
    return await request.json();
  } catch {
    throw new AppError(400, 'INVALID_JSON', 'Malformed JSON request body');
  }
}

// ---------------------------------------------------------------------------
// Asia/Kolkata Dates & UTC Timestamps
// ---------------------------------------------------------------------------

const kolkataDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function getKolkataDateString(date: Date = new Date()): string {
  return kolkataDateFormatter.format(date);
}

export function isoToKolkataDateString(isoTimestamp: string): string {
  const parsed = new Date(isoTimestamp);
  return Number.isNaN(parsed.getTime()) ? isoTimestamp.slice(0, 10) : getKolkataDateString(parsed);
}

export function nowUtcIso(): string {
  return new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
}

export function addMinutesUtcIso(isoTimestamp: string, minutes: number): string {
  const ms = Date.parse(isoTimestamp);
  if (Number.isNaN(ms)) throw new Error(`Invalid ISO timestamp: ${isoTimestamp}`);
  return new Date(ms + minutes * 60_000).toISOString().replace(/\.\d{3}Z$/, 'Z');
}

export function minutesBetween(fromIso: string, toIso: string): number {
  const fromMs = Date.parse(fromIso);
  const toMs = Date.parse(toIso);
  if (Number.isNaN(fromMs) || Number.isNaN(toMs)) return Number.POSITIVE_INFINITY;
  return (toMs - fromMs) / 60_000;
}

// ---------------------------------------------------------------------------
// Auth & RBAC (Firebase optional; defaults to local dev actor when AUTH_REQUIRED !== 'true')
// ---------------------------------------------------------------------------

interface GoogleJwk extends JsonWebKey {
  kid: string;
}

const GOOGLE_JWK_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
let jwkCache: { keys: Map<string, GoogleJwk>; expiresAt: number } | null = null;

function base64UrlToUint8Array(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(input.length / 4) * 4, '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function getGooglePublicKey(kid: string): Promise<GoogleJwk> {
  const now = Date.now();
  if (jwkCache && now < jwkCache.expiresAt) {
    const cached = jwkCache.keys.get(kid);
    if (cached) return cached;
  }
  const response = await fetch(GOOGLE_JWK_URL);
  if (!response.ok) throw new AppError(401, 'AUTH_JWKS_UNAVAILABLE', 'Unable to fetch Firebase public keys');

  const maxAgeMatch = (response.headers.get('cache-control') ?? '').match(/max-age=(\d+)/i);
  const maxAgeMs = (maxAgeMatch ? Number(maxAgeMatch[1]) : 3600) * 1000;
  const body = (await response.json()) as { keys?: GoogleJwk[] };
  const keys = new Map<string, GoogleJwk>();
  for (const key of body.keys ?? []) if (key.kid) keys.set(key.kid, key);
  jwkCache = { keys, expiresAt: now + maxAgeMs };

  const matched = keys.get(kid);
  if (!matched) throw new AppError(401, 'AUTH_INVALID_KID', 'Token key ID is not recognized');
  return matched;
}

async function verifyFirebaseIdToken(token: string, projectId?: string): Promise<string> {
  const parts = token.split('.');
  if (parts.length !== 3) throw new AppError(401, 'AUTH_MALFORMED_TOKEN', 'Malformed Firebase ID token');

  const [headerSeg, payloadSeg, sigSeg] = parts;
  let header: { alg?: string; kid?: string };
  let payload: { sub?: string; aud?: string; iss?: string; exp?: number; iat?: number };

  try {
    header = JSON.parse(new TextDecoder().decode(base64UrlToUint8Array(headerSeg)));
    payload = JSON.parse(new TextDecoder().decode(base64UrlToUint8Array(payloadSeg)));
  } catch {
    throw new AppError(401, 'AUTH_MALFORMED_TOKEN', 'Unable to decode token payload');
  }

  if (header.alg !== 'RS256' || !header.kid) {
    throw new AppError(401, 'AUTH_INVALID_HEADER', 'Unsupported token signing algorithm');
  }
  const nowSec = Math.floor(Date.now() / 1000);
  if (!payload.exp || payload.exp <= nowSec) throw new AppError(401, 'AUTH_TOKEN_EXPIRED', 'Token expired');
  if (payload.iat && payload.iat > nowSec + 300) throw new AppError(401, 'AUTH_TOKEN_NOT_YET_VALID', 'Token invalid iat');
  if (!payload.sub) throw new AppError(401, 'AUTH_MISSING_SUBJECT', 'Token missing subject');
  if (projectId) {
    if (payload.aud !== projectId) throw new AppError(401, 'AUTH_INVALID_AUDIENCE', 'Token audience mismatch');
    if (payload.iss !== `https://securetoken.google.com/${projectId}`) {
      throw new AppError(401, 'AUTH_INVALID_ISSUER', 'Token issuer mismatch');
    }
  }

  const jwk = await getGooglePublicKey(header.kid);
  const cryptoKey = await crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify'],
  );
  const valid = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    cryptoKey,
    base64UrlToUint8Array(sigSeg),
    new TextEncoder().encode(`${headerSeg}.${payloadSeg}`),
  );
  if (!valid) throw new AppError(401, 'AUTH_INVALID_SIGNATURE', 'Token signature verification failed');
  return payload.sub;
}

function mapDbRole(roleName: string): UserRole {
  const normalized = roleName.trim().toLowerCase();
  if (normalized === 'admin') return 'ADMIN';
  if (normalized === 'teacher') return 'TEACHER';
  if (normalized === 'student') return 'STUDENT';
  throw new AppError(403, 'ROLE_UNSUPPORTED', `Unsupported role: ${roleName}`);
}

async function loadUserContext(
  db: D1Database,
  whereClause: string,
  param: string | number,
  enforceActive: boolean,
): Promise<AuthContext> {
  const user = await db
    .prepare(
      `SELECT u.id, u.firebase_uid, u.full_name, u.email, u.status, r.name AS role_name
       FROM users u JOIN roles r ON r.id = u.role_id
       WHERE ${whereClause} LIMIT 1`,
    )
    .bind(param)
    .first<{
      id: number;
      firebase_uid: string | null;
      full_name: string;
      email: string | null;
      status: string;
      role_name: string;
    }>();

  if (!user) throw new AppError(401, 'USER_NOT_FOUND', 'No institute user matches these credentials');
  if (enforceActive && user.status !== 'active') {
    throw new AppError(403, 'ACCOUNT_INACTIVE', `User account is ${user.status}`);
  }

  const role = mapDbRole(user.role_name);
  let teacherId: number | null = null;
  let studentId: number | null = null;

  if (role === 'TEACHER') {
    const t = await db.prepare('SELECT id FROM teachers WHERE user_id = ? LIMIT 1').bind(user.id).first<{ id: number }>();
    teacherId = t?.id ?? null;
  } else if (role === 'STUDENT') {
    const s = await db.prepare('SELECT id FROM students WHERE user_id = ? LIMIT 1').bind(user.id).first<{ id: number }>();
    studentId = s?.id ?? null;
  }

  return {
    userId: user.id,
    firebaseUid: user.firebase_uid ?? '',
    fullName: user.full_name,
    email: user.email,
    role,
    teacherId,
    studentId,
  };
}

export async function authenticateRequest(request: Request, env: Env): Promise<AuthContext> {
  const authRequired = env.AUTH_REQUIRED === 'true';

  if (!authRequired) {
    const devUserIdHeader = request.headers.get('x-dev-user-id');
    const targetId = devUserIdHeader ? Number(devUserIdHeader) : 1;
    if (!Number.isInteger(targetId) || targetId <= 0) {
      throw new AppError(400, 'INVALID_DEV_HEADER', 'X-Dev-User-Id must be a positive integer');
    }
    try {
      return await loadUserContext(env.DB, 'u.id = ?', targetId, false);
    } catch (err) {
      // Fallback if DB has no user row 1 yet
      if (err instanceof AppError && err.code === 'USER_NOT_FOUND' && !devUserIdHeader) {
        return {
          userId: 1,
          firebaseUid: 'local-dev-admin',
          fullName: 'Local Dev Admin',
          email: 'admin@local.dev',
          role: 'ADMIN',
          teacherId: null,
          studentId: null,
        };
      }
      throw err;
    }
  }

  const authHeader = request.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new AppError(401, 'AUTH_MISSING_TOKEN', 'Missing Authorization: Bearer <token> header');
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const firebaseUid = await verifyFirebaseIdToken(token, env.FIREBASE_PROJECT_ID);
  return loadUserContext(env.DB, 'u.firebase_uid = ?', firebaseUid, true);
}

export function requireRole(auth: AuthContext, ...allowedRoles: UserRole[]): void {
  if (!allowedRoles.includes(auth.role)) {
    throw new AppError(403, 'FORBIDDEN', `Role ${auth.role} is not authorized for this action`);
  }
}

// ---------------------------------------------------------------------------
// Lightweight Router
// ---------------------------------------------------------------------------

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface RouteContext {
  request: Request;
  env: Env;
  ctx: ExecutionContext;
  params: Record<string, string>;
  query: URLSearchParams;
  auth: AuthContext;
}

export type RouteHandler = (context: RouteContext) => Promise<Response>;

export class Router {
  private routes: Array<{
    method: HttpMethod;
    segments: string[];
    handler: RouteHandler;
    skipAuth: boolean;
  }> = [];

  add(method: HttpMethod, pattern: string, handler: RouteHandler, skipAuth = false): void {
    this.routes.push({ method, segments: pattern.split('/').filter(Boolean), handler, skipAuth });
  }

  get(pattern: string, handler: RouteHandler, skipAuth = false): void {
    this.add('GET', pattern, handler, skipAuth);
  }
  post(pattern: string, handler: RouteHandler): void {
    this.add('POST', pattern, handler);
  }
  put(pattern: string, handler: RouteHandler): void {
    this.add('PUT', pattern, handler);
  }
  patch(pattern: string, handler: RouteHandler): void {
    this.add('PATCH', pattern, handler);
  }
  delete(pattern: string, handler: RouteHandler): void {
    this.add('DELETE', pattern, handler);
  }

  async handle(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    if (request.method === 'OPTIONS') return withCors(new Response(null, { status: 204 }));

    const url = new URL(request.url);
    const pathSegments = url.pathname.split('/').filter(Boolean);
    const method = request.method.toUpperCase();

    for (const route of this.routes) {
      if (route.method !== method || route.segments.length !== pathSegments.length) continue;

      const params: Record<string, string> = {};
      let matched = true;
      for (let i = 0; i < route.segments.length; i += 1) {
        const expected = route.segments[i];
        const actual = pathSegments[i];
        if (expected.startsWith(':')) {
          params[expected.slice(1)] = decodeURIComponent(actual);
        } else if (expected !== actual) {
          matched = false;
          break;
        }
      }
      if (!matched) continue;

      try {
        const auth = route.skipAuth
          ? { userId: 0, firebaseUid: '', fullName: 'Public', email: null, role: 'ADMIN' as const, teacherId: null, studentId: null }
          : await authenticateRequest(request, env);
        const response = await route.handler({ request, env, ctx, params, query: url.searchParams, auth });
        return withCors(response);
      } catch (err) {
        return withCors(jsonError(err));
      }
    }

    return withCors(
      jsonError(new AppError(404, 'ROUTE_NOT_FOUND', `No route matches ${method} ${url.pathname}`)),
    );
  }
}

export function withCors(response: Response): Response {
  const headers = new Headers(response.headers);
  headers.set('Access-Control-Allow-Origin', '*');
  headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
  headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Dev-User-Id');
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
