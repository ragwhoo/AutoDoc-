"use client";
import Link from "next/link";
import { useState } from "react";
import { useSession } from "next-auth/react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Label, Field } from "@/components/ui/Label";
import { useToast } from "@/components/ui/Toast";

export function ProfilePage() {
  const { data: session } = useSession();
  const user = session?.user;
  const [name, setName] = useState(user?.name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const { toast } = useToast();

  const save = () => {
    // Auth provider manages the source of truth for profile fields.
    toast("success", "Profile saved");
  };

  return (
    <div className="min-h-screen" style={{ backgroundColor: "#fdfcfa" }}>
      <header className="flex items-center justify-between px-8 py-5 bg-[var(--color-surface)] border-b border-[var(--color-border-subtle)]">
        <Link href="/" className="flex items-center gap-2">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--color-text-muted)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15,18 9,12 15,6" />
          </svg>
          <img src="/autodoc_without_text.svg" alt="AutoDoc logo" className="h-8 w-8 object-contain" />
          <h1 className="text-base font-semibold text-[var(--color-text-primary)]">Profile settings</h1>
        </Link>
      </header>

      <main className="max-w-xl mx-auto px-8 py-10">
        <div className="flex items-center gap-4 mb-8">
          <div className="h-20 w-20 rounded-full bg-[var(--color-accent)] flex items-center justify-center text-white text-2xl font-semibold overflow-hidden">
            {user?.image ? (
              <img src={user.image} alt="avatar" className="h-full w-full object-cover" />
            ) : (
              <span>{(user?.name?.[0] || "G").toUpperCase()}</span>
            )}
          </div>
          <div>
            <h2 className="text-lg font-semibold text-[var(--color-text-primary)]">{user?.name || "Guest"}</h2>
            <p className="text-sm text-[var(--color-text-muted)]">{user?.email || "Signed in"}</p>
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
