import { handlers } from "@/lib/auth";
import { withRateLimit } from "@/lib/rate-limit-middleware";
import { authLimiter } from "@/lib/rate-limit";

const { GET, POST: authPost } = handlers;
export { GET };
export const POST = withRateLimit(authLimiter, authPost);
