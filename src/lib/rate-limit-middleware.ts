import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";

type RateLimiter = {
  check(key: string): {
    success: boolean;
    remaining: number;
    reset: number;
    limit: number;
  };
};

type RouteHandler = (
  req: NextRequest,
  context?: unknown
) => Promise<NextResponse | Response>;

/**
 * Wrap a Next.js API route handler with rate limiting.
 *
 * Key format:
 *   - Authenticated requests: `${userId}:${pathname}`
 *   - Unauthenticated requests: `${ip}:${pathname}`
 *
 * On limit exceeded returns 429 with Retry-After header.
 * On success adds X-RateLimit-* headers to the response.
 */
export function withRateLimit(
  limiter: RateLimiter,
  handler: RouteHandler
): RouteHandler {
  return async (req: NextRequest, context?: unknown) => {
    // Build rate-limit key
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
      req.headers.get("x-real-ip") ??
      "unknown";
    const pathname = req.nextUrl.pathname;

    // Try to get user ID from session (best-effort, don't fail if unavailable)
    let userId: string | undefined;
    try {
      const session = await auth();
      userId = session?.user?.id;
    } catch {
      // Session lookup failed — fall back to IP-based limiting
    }

    const key = userId ? `${userId}:${pathname}` : `${ip}:${pathname}`;
    const result = limiter.check(key);

    if (!result.success) {
      const retryAfter = Math.max(1, result.reset - Math.floor(Date.now() / 1000));

      return NextResponse.json(
        {
          error: "Too many requests. Please try again later.",
          retryAfter,
        },
        {
          status: 429,
          headers: {
            "Retry-After": String(retryAfter),
            "X-RateLimit-Limit": String(result.limit),
            "X-RateLimit-Remaining": "0",
            "X-RateLimit-Reset": String(result.reset),
          },
        }
      );
    }

    // Call the actual handler
    const response = await handler(req, context);

    // Attach rate-limit headers to the response
    // NextResponse allows setting headers; plain Response does not have the
    // same API, so we construct a new NextResponse if needed.
    const headers = new Headers(response.headers);
    headers.set("X-RateLimit-Limit", String(result.limit));
    headers.set("X-RateLimit-Remaining", String(result.remaining));
    headers.set("X-RateLimit-Reset", String(result.reset));

    return new NextResponse(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });
  };
}
