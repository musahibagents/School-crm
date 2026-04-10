"use client";

import { SessionProvider } from "next-auth/react";

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider
      // Re-fetch session every 4 minutes to keep the JWT cookie alive
      refetchInterval={4 * 60}
      // Also refetch when the browser tab regains focus
      refetchOnWindowFocus={true}
    >
      {children}
    </SessionProvider>
  );
}
