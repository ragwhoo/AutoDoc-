"use client";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Label, Field } from "@/components/ui/Label";
import { useToast } from "@/components/ui/Toast";

export function ProfilePage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const { toast } = useToast();

  const save = () => {
    // Auth not wired yet; placeholder handler.
    toast("success", "Profile saved");
  };

  return (
    <div className="min-h-screen" style={{ backgroundColor: "#fdfcfa" }}>
      <header className="flex items-center justify-between px-8 py-5 bg-[var(--color-surface)] border-b border-[var(--color-border-subtle)]">
        <Link href="/" className="flex items-center gap-2">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--color-text-muted)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15,18 9,12 15,6" />
          </svg>
          <img src="/forme.svg" alt="Forme logo" className="h-8 w-8 object-contain" />
          <h1 className="text-base font-semibold text-[var(--color-text-primary)]">Profile settings</h1>
        </Link>
      </header>

      <main className="max-w-xl mx-auto px-8 py-10">
        <div className="flex items-center gap-4 mb-8">
          <div className="h-20 w-20 rounded-full bg-[var(--color-accent)] flex items-center justify-center text-white text-2xl font-semibold">
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
          </div>
          <div>
            <h2 className="text-lg font-semibold text-[var(--color-text-primary)]">Guest</h2>
            <p className="text-sm text-[var(--color-text-muted)]">Account settings will be enabled once auth is added.</p>
          </div>
        </div>

        <div className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-[var(--radius-lg)] p-6">
          <Field>
            <Label htmlFor="name">Name</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
            />
          </Field>
          <Field>
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </Field>
          <div className="flex justify-end mt-2">
            <Button variant="primary" size="sm" onClick={save}>
              Save
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
}
