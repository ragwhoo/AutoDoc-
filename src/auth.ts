import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { getServerEnv } from "@/lib/env";
import { ensureSchema, query, type UserRow } from "@/lib/db";

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt" },
  providers: [
    Google({
      clientId: process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.AUTH_GOOGLE_SECRET,
    }),
    Credentials({
      name: "email",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const email = credentials?.email as string | undefined;
        const password = credentials?.password as string | undefined;
        if (!email || !password) return null;

        await ensureSchema();
        const rows = (await query()`
          SELECT id, name, email, password_hash, image FROM users WHERE email = ${email.toLowerCase()}
        `) as unknown as UserRow[];
        const user = rows[0];
        if (!user || !user.password_hash) return null;

        const ok = await bcrypt.compare(password, user.password_hash);
        if (!ok) return null;

        return { id: user.id, name: user.name ?? undefined, email: user.email, image: user.image ?? undefined };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, account }) {
      // On sign-in, persist a stable local user id and claim ownerless projects.
      if (user && user.id) {
        token.sub = user.id;
        token.id = user.id;
      }
      if (account && account.provider === "google" && user?.email) {
        await ensureSchema();
        const rows = (await query()`
          SELECT id FROM users WHERE email = ${(user.email as string).toLowerCase()}
        `) as unknown as Array<{ id: string }>;
        const local = rows[0];
        if (local) {
          token.id = local.id;
          token.sub = local.id;
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user && token.id) {
        (session.user as { id?: string }).id = token.id as string;
      }
      return session;
    },
  },
});

export function getAuthSecret(): string {
  return getServerEnv("AUTH_SECRET");
}
