import type { DefaultSession } from "next-auth";
import type { UserRole } from "@prisma/client";
// Force TS to see jwt module for augmentation
import type {} from "next-auth/jwt";

declare module "next-auth" {
  interface User {
    role: UserRole;
    tenantId: string | null;
    tenantSlug: string | null;
    branchId: string | null;
    uniqueId: string;
    mustChangePassword: boolean;
    rememberMe?: boolean;
  }
  interface Session {
    user: User & DefaultSession["user"];
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    role: UserRole;
    tenantId: string | null;
    tenantSlug: string | null;
    branchId: string | null;
    uniqueId: string;
    mustChangePassword: boolean;
    maxAge?: number;
  }
}
