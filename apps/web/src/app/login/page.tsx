"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Sparkles, ArrowRight } from "lucide-react";
import { signInWithPassword, signUpWithPassword } from "@/lib/supabase-studio";
import { Button } from "@/components/ui/Button";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      if (mode === "signin") {
        await signInWithPassword(email.trim(), password);
        router.push("/dashboard");
      } else {
        await signUpWithPassword(email.trim(), password);
        setNotice("Account created. Check your email if confirmation is enabled, or sign in.");
        setMode("signin");
      }
    } catch (err: any) {
      setError(err?.message || "Authentication failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#0A0A0A] flex flex-col items-center justify-center px-4">
      <Link href="/" className="mb-8 flex items-center gap-2.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#C6FF3E] text-[#0A0A0A]">
          <Sparkles className="h-4 w-4 stroke-[2.25]" />
        </div>
        <span className="font-display text-lg font-bold text-[#F4F4F5]">
          BARMO Clip Studio
        </span>
      </Link>

      <div className="w-full max-w-md rounded-xl border border-white/[0.08] bg-[#141414] p-6">
        <h1 className="font-display text-2xl font-semibold text-[#F4F4F5]">
          {mode === "signin" ? "Sign in to your cutting room" : "Create your studio account"}
        </h1>
        <p className="mt-1 text-sm text-[#A1A1AA]">
          Private Supabase storage, RLS-isolated projects, and Remotion MP4 exports.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-md border border-white/[0.08] bg-[#0A0A0A] px-3 py-2 text-sm text-[#F4F4F5] focus:border-[#C6FF3E] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#A1A1AA] mb-1.5">
              Password
            </label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-md border border-white/[0.08] bg-[#0A0A0A] px-3 py-2 text-sm text-[#F4F4F5] focus:border-[#C6FF3E] focus:outline-none"
            />
          </div>

          {error && (
            <div className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-400">
              {error}
            </div>
          )}
          {notice && (
            <div className="rounded-md border border-[#C6FF3E]/30 bg-[#C6FF3E]/10 px-3 py-2 text-xs text-[#C6FF3E]">
              {notice}
            </div>
          )}

          <Button type="submit" variant="primary" className="w-full" disabled={loading}>
            {loading
              ? "Please wait..."
              : mode === "signin"
              ? "Sign in"
              : "Create account"}
            <ArrowRight className="h-4 w-4" />
          </Button>
        </form>

        <div className="mt-5 text-center text-xs text-[#A1A1AA]">
          {mode === "signin" ? (
            <button
              type="button"
              onClick={() => setMode("signup")}
              className="hover:text-[#F4F4F5] underline"
            >
              Need an account? Sign up
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setMode("signin")}
              className="hover:text-[#F4F4F5] underline"
            >
              Already have an account? Sign in
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
