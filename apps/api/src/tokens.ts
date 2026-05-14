import { createHmac } from "node:crypto";

export interface AccessTokenPayload {
  sub: string;
  projectId: string;
  email: string;
  exp: number;
}

function base64url(input: string | Buffer): string {
  return Buffer.from(input).toString("base64url");
}

function sign(input: string, secret: string): string {
  return createHmac("sha256", secret).update(input).digest("base64url");
}

export function createAccessToken(payload: AccessTokenPayload, secret: string): string {
  const header = base64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = base64url(JSON.stringify(payload));
  const signature = sign(`${header}.${body}`, secret);
  return `${header}.${body}.${signature}`;
}

export function verifyAccessToken(token: string, secret: string): AccessTokenPayload | undefined {
  const [header, body, signature] = token.split(".");

  if (!header || !body || !signature) {
    return undefined;
  }

  if (sign(`${header}.${body}`, secret) !== signature) {
    return undefined;
  }

  const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as AccessTokenPayload;

  if (!payload.sub || !payload.projectId || !payload.email || payload.exp < Math.floor(Date.now() / 1000)) {
    return undefined;
  }

  return payload;
}
