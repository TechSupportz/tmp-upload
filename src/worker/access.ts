import { createMiddleware } from "hono/factory";
import { createRemoteJWKSet, jwtVerify } from "jose";

let jwks: ReturnType<typeof createRemoteJWKSet> | undefined;

/**
 * Cloudflare Access already gates /app, /api/admin and the MCP hostname at the edge.
 * This re-checks the Access JWT so the Worker never trusts an un-gated request
 * (e.g. if the Access policy is misconfigured).
 */
export const requireOwner = (audience: "ACCESS_AUD" | "ACCESS_MCP_AUD") =>
  createMiddleware<{ Bindings: Env }>(async (c, next) => {
    if (c.env.DEV_BYPASS_ACCESS === "1") return next();

    const { ACCESS_TEAM_DOMAIN: team, [audience]: aud } = c.env;
    const token = c.req.header("cf-access-jwt-assertion");
    if (!team || !aud || !token) return c.json({ error: "unauthorized" }, 401);

    jwks ??= createRemoteJWKSet(new URL(`https://${team}/cdn-cgi/access/certs`));
    try {
      await jwtVerify(token, jwks, { issuer: `https://${team}`, audience: aud });
    } catch {
      return c.json({ error: "unauthorized" }, 401);
    }
    return next();
  });
