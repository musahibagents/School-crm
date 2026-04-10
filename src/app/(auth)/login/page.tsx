"use client";

import { useState, useEffect, useCallback } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, Fingerprint, Lock, ShieldCheck, ArrowRight, Eye, EyeOff, RefreshCw } from "lucide-react";

function generateCaptcha() {
  const a = Math.floor(Math.random() * 10) + 1;
  const b = Math.floor(Math.random() * 10) + 1;
  return { question: `${a} + ${b}`, answer: a + b };
}

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") ?? "/";
  const errorParam = searchParams.get("error");

  const [uniqueId, setUniqueId] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [captchaInput, setCaptchaInput] = useState("");
  const [captcha, setCaptcha] = useState(() => generateCaptcha());
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [googleEnabled, setGoogleEnabled] = useState(false);

  // Check if Google auth is available
  useEffect(() => {
    fetch("/api/v1/auth/google-enabled")
      .then((r) => r.json())
      .then((d) => setGoogleEnabled(d.enabled))
      .catch(() => setGoogleEnabled(false));
  }, []);

  // Show error from URL params (e.g. Google OAuth failures)
  useEffect(() => {
    if (errorParam === "NoAccount") {
      setError("No account found with this Google email. Contact your school administrator.");
    } else if (errorParam === "AccountDisabled") {
      setError("Your account has been deactivated. Contact your school administrator.");
    } else if (errorParam === "OAuthAccountNotLinked") {
      setError("This email is linked to a different sign-in method.");
    }
  }, [errorParam]);

  const refreshCaptcha = useCallback(() => {
    setCaptcha(generateCaptcha());
    setCaptchaInput("");
  }, []);

  async function handleCredentialLogin(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    // Validate captcha
    if (parseInt(captchaInput) !== captcha.answer) {
      setError("Incorrect captcha answer. Please try again.");
      refreshCaptcha();
      return;
    }

    setLoading(true);

    try {
      const result = await signIn("credentials", {
        uniqueId,
        password,
        rememberMe: rememberMe ? "true" : "false",
        redirect: false,
        callbackUrl: callbackUrl === "/" ? "/login" : callbackUrl,
      });

      setLoading(false);

      if (!result?.ok || result?.error) {
        setError("Invalid School ID or password. Please try again.");
        refreshCaptcha();
        return;
      }

      // Fetch session to determine role-based redirect
      const sessionRes = await fetch("/api/auth/session");
      const session = await sessionRes.json();

      if (session?.user?.mustChangePassword) {
        router.push("/change-password");
      } else if (session?.user?.role === "SUPER_ADMIN") {
        router.push("/admin/dashboard");
      } else if (session?.user?.role === "PARENT") {
        router.push(`/schools/${session.user.tenantSlug}/parent/dashboard`);
      } else if (session?.user?.tenantSlug) {
        router.push(`/schools/${session.user.tenantSlug}/dashboard`);
      } else {
        router.push("/login");
      }
      router.refresh();
    } catch (err) {
      setLoading(false);
      setError("Something went wrong. Please try again.");
      refreshCaptcha();
    }
  }

  async function handleGoogleLogin() {
    await signIn("google", { callbackUrl });
  }

  return (
    <div className="relative min-h-screen bg-background overflow-hidden flex items-center justify-center p-4">
      {/* Background Animated Blobs */}
      <div className="absolute top-0 -left-10 w-96 h-96 bg-primary/20 rounded-full mix-blend-multiply filter blur-3xl opacity-70 animate-blob"></div>
      <div className="absolute top-0 -right-10 w-96 h-96 bg-accent/30 rounded-full mix-blend-multiply filter blur-3xl opacity-70 animate-blob animation-delay-2000"></div>
      <div className="absolute -bottom-10 left-32 w-96 h-96 bg-blue-300/20 rounded-full mix-blend-multiply filter blur-3xl opacity-70 animate-blob animation-delay-4000"></div>

      <div className="relative w-full max-w-md z-10 animate-fade-in-up">
        {/* Header */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-20 h-20 glass rounded-3xl shadow-lg border-white/20 mb-6 group cursor-default transition-transform hover:scale-105 duration-300">
            <ShieldCheck className="w-10 h-10 text-primary group-hover:text-accent-foreground transition-colors" />
          </div>
          <h1 className="text-4xl font-display font-extrabold tracking-tight text-foreground">
            School <span className="text-primary">CRM</span>
          </h1>
          <p className="text-muted-foreground font-medium mt-3 text-lg">
            Manage your institution seamlessly.
          </p>
        </div>

        {/* Auth Card */}
        <div className="glass rounded-[2rem] p-8 md:p-10 shadow-2xl backdrop-blur-xl border border-white/20">
          <form onSubmit={handleCredentialLogin} className="space-y-5">
            <div className="space-y-2">
              <label htmlFor="uniqueId" className="block text-sm font-semibold text-foreground/80">
                School ID
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Fingerprint className="h-5 w-5 text-muted-foreground" />
                </div>
                <input
                  id="uniqueId"
                  type="text"
                  value={uniqueId}
                  onChange={(e) => setUniqueId(e.target.value.toUpperCase())}
                  placeholder="e.g. 2024CBSE07ADPS001"
                  required
                  autoComplete="username"
                  className="w-full pl-12 pr-4 py-3.5 bg-white/50 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent font-mono tracking-wider transition-all placeholder:text-muted-foreground/60 shadow-inner"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label htmlFor="password" className="block text-sm font-semibold text-foreground/80">
                  Password
                </label>
                <a href="/forgot-password" className="text-xs font-semibold text-primary hover:text-primary/80 transition-colors">
                  Forgot Password?
                </a>
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-muted-foreground" />
                </div>
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  required
                  autoComplete="current-password"
                  className="w-full pl-12 pr-12 py-3.5 bg-white/50 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent transition-all placeholder:text-muted-foreground/60 shadow-inner"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-4 flex items-center text-muted-foreground hover:text-foreground transition-colors"
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                </button>
              </div>
              <p className="text-xs text-muted-foreground/80 font-medium">
                First-time login? Use your date of birth (DDMMYYYY)
              </p>
              <label className="flex items-center gap-2 cursor-pointer mt-2">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary"
                />
                <span className="text-sm font-medium text-foreground/80">Remember me for 30 days</span>
              </label>
            </div>

            {/* Math CAPTCHA */}
            <div className="space-y-2">
              <label htmlFor="captcha" className="block text-sm font-semibold text-foreground/80">
                Security Check
              </label>
              <div className="flex items-center gap-3">
                <div className="flex-shrink-0 bg-muted/80 border border-border/50 rounded-xl px-4 py-3 text-base font-bold font-mono tracking-wider text-foreground select-none">
                  {captcha.question} = ?
                </div>
                <input
                  id="captcha"
                  type="number"
                  value={captchaInput}
                  onChange={(e) => setCaptchaInput(e.target.value)}
                  placeholder="Answer"
                  required
                  className="flex-1 px-4 py-3 bg-white/50 dark:bg-black/20 border border-white/30 dark:border-white/10 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent font-mono transition-all placeholder:text-muted-foreground/60 shadow-inner"
                />
                <button
                  type="button"
                  onClick={refreshCaptcha}
                  className="flex-shrink-0 p-3 rounded-xl hover:bg-muted/50 transition-colors"
                  title="New captcha"
                >
                  <RefreshCw className="h-4 w-4 text-muted-foreground" />
                </button>
              </div>
            </div>

            {error && (
              <div className="bg-destructive/10 border border-destructive/20 text-destructive text-sm font-medium rounded-xl px-4 py-3 animate-in fade-in slide-in-from-top-1">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full relative flex items-center justify-center gap-2 bg-gradient-to-r from-primary to-accent-foreground text-primary-foreground py-4 rounded-xl font-bold text-md hover:shadow-lg hover:shadow-primary/30 active:scale-95 disabled:opacity-70 disabled:active:scale-100 transition-all duration-200 overflow-hidden group"
            >
              {loading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <>
                  <span>Sign In Access</span>
                  <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                </>
              )}
            </button>
          </form>

          {/* Google OAuth — only shown when configured */}
          {googleEnabled && (
            <>
              <div className="relative my-8">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-border/50" />
                </div>
                <div className="relative flex justify-center">
                  <span className="bg-background/80 backdrop-blur-md px-4 text-xs font-semibold text-muted-foreground uppercase tracking-widest rounded-full border border-border/50 py-1">
                    or continue with
                  </span>
                </div>
              </div>

              <button
                onClick={handleGoogleLogin}
                type="button"
                className="w-full flex items-center justify-center gap-3 bg-white/60 dark:bg-black/50 hover:bg-white/80 dark:hover:bg-black/80 border border-white/40 dark:border-white/10 rounded-xl py-3.5 text-sm font-bold text-foreground shadow-sm transition-all active:scale-95 duration-200"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                </svg>
                Google OAuth
              </button>
            </>
          )}
        </div>

        <p className="text-center text-sm font-semibold text-muted-foreground mt-8">
          School CRM — The Future of K-12 Management
        </p>
      </div>
    </div>
  );
}
