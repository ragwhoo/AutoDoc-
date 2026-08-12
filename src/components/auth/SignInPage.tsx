"use client";
import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { motion, type Variants } from "motion/react";
import { useToast } from "@/components/ui/Toast";

const GoogleIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" {...props}>
    <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
    <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.16v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
    <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.16C1.43 8.55 1 10.22 1 12s.43 3.45 1.16 4.93l3.68-2.84z" fill="#FBBC05" />
    <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.16 7.07l3.68 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
  </svg>
);

export function SignInPage() {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const { toast } = useToast();

  const containerVariants: Variants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { staggerChildren: 0.1, delayChildren: 0.2 } },
  };

  const itemVariants: Variants = {
    hidden: { opacity: 0, y: 15 },
    visible: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 300, damping: 24 } },
  };

  const google = () => signIn("google", { callbackUrl: "/" });

  const submit = async () => {
    if (!email || !password) return;
    setBusy(true);
    try {
      if (mode === "signup") {
        if (!name.trim()) {
          toast("error", "Please enter your name");
          setBusy(false);
          return;
        }
        const res = await fetch("/api/auth/signup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, email, password }),
        });
        const data = await res.json().catch(() => null);
        if (!res.ok) throw new Error(data?.error ?? "Sign up failed");
      }
      const result = await signIn("credentials", { email, password, redirect: false });
      if (result?.error) throw new Error("Invalid email or password");
      router.push("/");
    } catch (e) {
      toast("error", e instanceof Error ? e.message : "Authentication failed");
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen w-full flex-col bg-white font-sans text-neutral-950 antialiased lg:flex-row">
      {/* Left Image Panel */}
      <div className="relative flex min-h-[40vh] w-full flex-col justify-between overflow-hidden p-8 md:p-12 lg:min-h-screen lg:w-1/2">
        <img src="/auth.png" alt="AutoDoc" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-black/20" />

        <div className="relative z-10 flex items-center justify-between">
          <span className="flex items-center gap-2 text-xl font-semibold tracking-tight text-white">
            <img src="/autodoc_without_text.svg" alt="AutoDoc logo" className="h-8 w-8 object-contain" />
            AutoDoc
          </span>
          <Link href="/" className="flex items-center gap-2 text-sm font-medium text-white/90 transition-colors hover:text-white">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15,18 9,12 15,6" />
            </svg>
            Back to Website
          </Link>
        </div>

        <div className="relative z-10 mt-12 lg:mt-0">
          <h1 className="mb-4 max-w-xl text-4xl font-medium leading-[1.1] tracking-tight text-white sm:text-5xl lg:text-6xl">
            Create beautiful
            <br />
            documents, faster.
          </h1>
          <p className="max-w-md text-base leading-relaxed text-white/90 sm:text-lg">
            Draft, design, and export professional documents with AI assistance.
          </p>
        </div>
      </div>

      {/* Right Form Panel */}
      <div className="flex w-full flex-col items-center justify-center p-6 sm:p-12 lg:w-1/2">
        <motion.div variants={containerVariants} initial="hidden" animate="visible" className="w-full max-w-md md:max-w-lg xl:max-w-xl">
          <motion.div variants={itemVariants} className="mb-6">
            <div className="flex p-1 bg-neutral-100 rounded-lg mb-6 w-fit">
              <button
                onClick={() => setMode("signin")}
                className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${
                  mode === "signin" ? "bg-white shadow-sm text-neutral-900" : "text-neutral-500"
                }`}
              >
                Sign in
              </button>
              <button
                onClick={() => setMode("signup")}
                className={`px-4 py-1.5 text-sm font-medium rounded-md transition-all ${
                  mode === "signup" ? "bg-white shadow-sm text-neutral-900" : "text-neutral-500"
                }`}
              >
                Sign up
              </button>
            </div>
            <h2 className="mb-2 text-3xl font-medium tracking-tight text-neutral-900">
              {mode === "signin" ? "Welcome back" : "Create your account"}
            </h2>
            <p className="text-[15px] text-neutral-500">
              {mode === "signin"
                ? "Sign in to access your documents"
                : "Let's get started with your documents"}
            </p>
          </motion.div>

          <motion.div variants={itemVariants} className="mb-6">
            <button
              type="button"
              onClick={google}
              className="flex w-full items-center justify-center gap-3 rounded-lg border border-neutral-200 bg-white py-3 text-sm font-medium text-neutral-700 transition-colors hover:bg-neutral-50 active:bg-neutral-100"
            >
              <GoogleIcon className="text-lg" />
              Login with Google
            </button>
          </motion.div>

          <motion.div variants={itemVariants} className="relative mb-6 flex items-center">
            <div className="grow border-t border-neutral-200" />
            <span className="px-4 text-[13px] text-neutral-400">or</span>
            <div className="grow border-t border-neutral-200" />
          </motion.div>

          <div className="flex flex-col gap-4">
            {mode === "signup" && (
              <motion.div variants={itemVariants} className="flex flex-col gap-1.5">
                <label htmlFor="name" className="text-sm font-medium text-neutral-900">Name</label>
                <input
                  id="name"
                  type="text"
                  placeholder="Enter your name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-lg border border-neutral-200 bg-white px-4 py-3 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-[#F45B3C] focus:outline-none focus:ring-1 focus:ring-[#F45B3C]"
                />
              </motion.div>
            )}

            <motion.div variants={itemVariants} className="flex flex-col gap-1.5">
              <label htmlFor="email" className="text-sm font-medium text-neutral-900">Email</label>
              <input
                id="email"
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-lg border border-neutral-200 bg-white px-4 py-3 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-[#F45B3C] focus:outline-none focus:ring-1 focus:ring-[#F45B3C]"
              />
            </motion.div>

            <motion.div variants={itemVariants} className="flex flex-col gap-1.5">
              <label htmlFor="password" className="text-sm font-medium text-neutral-900">Password</label>
              <input
                id="password"
                type="password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-neutral-200 bg-white px-4 py-3 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-[#F45B3C] focus:outline-none focus:ring-1 focus:ring-[#F45B3C]"
              />
            </motion.div>

            <motion.div variants={itemVariants} className="mt-2">
              <button
                type="button"
                onClick={submit}
                disabled={busy}
                className="w-full rounded-lg bg-[#F45B3C] py-3.5 text-sm font-medium text-white shadow-sm transition-all hover:bg-[#E94B32] active:scale-[0.98] disabled:opacity-60"
              >
                {busy ? "Please wait…" : mode === "signin" ? "Sign in" : "Create account"}
              </button>
            </motion.div>
          </div>

          <motion.div variants={itemVariants} className="mt-6 text-[13px] text-neutral-600">
            {mode === "signin" ? (
              <>
                Don&apos;t have an account?{" "}
                <button onClick={() => setMode("signup")} className="font-semibold text-neutral-900 hover:underline">
                  Sign up
                </button>
              </>
            ) : (
              <>
                Already have an account?{" "}
                <button onClick={() => setMode("signin")} className="font-semibold text-neutral-900 hover:underline">
                  Log in
                </button>
              </>
            )}
          </motion.div>
        </motion.div>
      </div>
    </div>
  );
}
