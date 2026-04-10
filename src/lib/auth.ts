import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import type { UserRole } from "@prisma/client";

// Only include Google provider if credentials are configured
const providers: any[] = [
  Credentials({
    credentials: {
      uniqueId: { label: "School ID", type: "text" },
      password: { label: "Password", type: "password" },
      rememberMe: { label: "Remember Me", type: "text" },
    },
    async authorize(credentials) {
      const uniqueId = credentials?.uniqueId as string | undefined;
      const password = credentials?.password as string | undefined;

      if (!uniqueId || !password) return null;

      const user = await prisma.user.findUnique({
        where: { uniqueId },
        include: { tenant: { select: { slug: true } } },
      });

      if (!user || !user.isActive) {
        // Log failed login attempt
        await prisma.auditLog.create({
          data: {
            action: "auth.login_failed",
            entityType: "User",
            entityId: user?.id ?? undefined,
            tenantId: user?.tenantId ?? undefined,
            newData: {
              uniqueId,
              reason: !user ? "user_not_found" : "account_disabled",
            },
          },
        }).catch(() => {}); // don't block auth on audit failure
        return null;
      }

      const valid = await bcrypt.compare(password, user.passwordHash);
      if (!valid) {
        // Log failed password attempt
        await prisma.auditLog.create({
          data: {
            action: "auth.login_failed",
            entityType: "User",
            entityId: user.id,
            userId: user.id,
            tenantId: user.tenantId,
            newData: { uniqueId, reason: "invalid_password" },
          },
        }).catch(() => {});
        return null;
      }

      // Update last login + log successful login
      await Promise.all([
        prisma.user.update({
          where: { id: user.id },
          data: { lastLoginAt: new Date() },
        }),
        prisma.auditLog.create({
          data: {
            action: "auth.login_success",
            entityType: "User",
            entityId: user.id,
            userId: user.id,
            tenantId: user.tenantId,
            newData: { uniqueId, role: user.role },
          },
        }),
      ]);

      const rememberMe = credentials?.rememberMe as string | undefined;

      return {
        id: user.id,
        uniqueId: user.uniqueId,
        name: user.name,
        email: user.email ?? undefined,
        image: user.photoUrl ?? undefined,
        role: user.role as UserRole,
        tenantId: user.tenantId,
        tenantSlug: user.tenant?.slug ?? null,
        branchId: user.branchId,
        mustChangePassword: user.mustChangePassword,
        rememberMe: rememberMe === "true",
      };
    },
  }),
];

// Conditionally add Google OAuth if credentials are present
if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  providers.push(
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    })
  );
}

export const isGoogleAuthEnabled = !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers,

  callbacks: {
    async signIn({ user, account }) {
      // Google OAuth: link to existing user by email
      if (account?.provider === "google" && user.email) {
        const existing = await prisma.user.findUnique({
          where: { email: user.email },
        });
        if (!existing) {
          await prisma.auditLog.create({
            data: {
              action: "auth.google_login_failed",
              entityType: "User",
              newData: { email: user.email, reason: "no_account" },
            },
          }).catch(() => {});
          return "/login?error=NoAccount";
        }
        if (!existing.isActive) {
          await prisma.auditLog.create({
            data: {
              action: "auth.google_login_failed",
              entityType: "User",
              entityId: existing.id,
              tenantId: existing.tenantId,
              newData: { email: user.email, reason: "account_disabled" },
            },
          }).catch(() => {});
          return "/login?error=AccountDisabled";
        }
        // Sync Google ID if first time
        if (!existing.googleId) {
          await prisma.user.update({
            where: { id: existing.id },
            data: { googleId: account.providerAccountId },
          });
        }
        // Log successful Google login
        await prisma.auditLog.create({
          data: {
            action: "auth.google_login_success",
            entityType: "User",
            entityId: existing.id,
            userId: existing.id,
            tenantId: existing.tenantId,
            newData: { email: user.email, role: existing.role },
          },
        }).catch(() => {});
      }
      return true;
    },

    async jwt({ token, user }) {
      if (user) {
        token.role = user.role;
        token.tenantId = user.tenantId;
        token.tenantSlug = user.tenantSlug;
        token.branchId = user.branchId;
        token.uniqueId = user.uniqueId;
        token.mustChangePassword = user.mustChangePassword;
        // Extend session to 30 days if "Remember Me" was checked
        if (user.rememberMe) {
          token.maxAge = 30 * 24 * 60 * 60; // 30 days
        }
      }
      return token;
    },

    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.sub!;
        session.user.role = token.role as UserRole;
        session.user.tenantId = token.tenantId as string | null;
        session.user.tenantSlug = token.tenantSlug as string | null;
        session.user.branchId = token.branchId as string | null;
        session.user.uniqueId = token.uniqueId as string;
        session.user.mustChangePassword = token.mustChangePassword as boolean;
      }
      // Extend session expiry if rememberMe was set
      if (token.maxAge) {
        (session as any).expires = new Date(Date.now() + (token.maxAge as number) * 1000).toISOString();
      }
      return session;
    },
  },

  pages: {
    signIn: "/login",
    error: "/login",
  },

  session: {
    strategy: "jwt",
    maxAge: 8 * 60 * 60, // 8 hours (school day)
    updateAge: 5 * 60, // Refresh JWT every 5 minutes of activity
  },
});
