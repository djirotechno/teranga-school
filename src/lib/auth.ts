import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { and, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import * as schema from "@/db/schema";
import { sendEmail } from "@/lib/email";
import { isInternalPhoneEmail } from "@/lib/utils/phone";

const configuredOrigins = [
  process.env.BETTER_AUTH_URL,
  process.env.NEXT_PUBLIC_APP_URL,
].filter((url): url is string => Boolean(url));

const devOrigins =
  process.env.NODE_ENV !== "production"
    ? [
        "http://localhost:3000",
        "http://localhost:3001",
        "http://localhost:3002",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:3001",
      ]
    : [];

export const auth = betterAuth({
  baseURL: process.env.BETTER_AUTH_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
  trustedOrigins: Array.from(new Set([...configuredOrigins, ...devOrigins])),
  secret: process.env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
    },
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    autoSignIn: true,
    async sendResetPassword({ user, url }) {
      if (isInternalPhoneEmail(user.email)) {
        return;
      }
      await sendEmail({
        to: user.email,
        subject: "Réinitialisation de votre mot de passe — Téranga S'cool",
        text: `Bonjour ${user.name},\n\nCliquez sur ce lien pour réinitialiser votre mot de passe : ${url}\n\nCe lien expire dans 1 heure.`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; color: #1F2937;">
            <h2 style="color: #0F3833;">Téranga S'cool</h2>
            <p>Bonjour <strong>${user.name}</strong>,</p>
            <p>Vous avez demandé la réinitialisation de votre mot de passe.</p>
            <p style="margin: 24px 0;">
              <a href="${url}" style="background-color: #E75A24; color: #ffffff; padding: 12px 20px; border-radius: 10px; text-decoration: none; font-weight: bold;">
                Réinitialiser mon mot de passe
              </a>
            </p>
            <p style="font-size: 13px; color: #6B7280;">Si vous n'êtes pas à l'origine de cette demande, ignorez simplement cet e-mail.</p>
          </div>
        `,
      });
    },
  },
  user: {
    additionalFields: {
      role: {
        type: "string",
        required: false,
        defaultValue: "eleve",
        input: false, // Sécurité : un utilisateur ne peut jamais s'auto-attribuer admin ou enseignant
      },
      phone: {
        type: "string",
        required: false,
      },
      niveau: {
        type: "string",
        required: false,
        defaultValue: "Terminale",
      },
      serie: {
        type: "string",
        required: false,
        defaultValue: "L",
      },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 jours
    updateAge: 60 * 60 * 24, // rafraîchit la session toutes les 24h
    cookieCache: {
      enabled: false, // Désactivé pour révoquer instantanément l'ancienne session en cas de connexion concurrente
    },
  },
  advanced: {
    database: {
      generateId: () => crypto.randomUUID(),
    },
    useSecureCookies: process.env.NODE_ENV === "production",
  },
  databaseHooks: {
    user: {
      create: {
        after: async (createdUser) => {
          if (isInternalPhoneEmail(createdUser.email)) {
            await db
              .update(schema.profiles)
              .set({ email: null })
              .where(eq(schema.profiles.id, createdUser.id))
              .catch((err) => {
                console.error("[auth databaseHook] clear internal email:", err);
              });
          }
        },
      },
    },
    session: {
      create: {
        after: async (createdSession) => {
          // 1 seule session active pour les comptes élèves (anti-partage d'abonnement).
          // Les administrateurs et enseignants peuvent rester connectés sur plusieurs appareils/onglets.
          try {
            const [profile] = await db
              .select({ role: schema.profiles.role })
              .from(schema.profiles)
              .where(eq(schema.profiles.id, createdSession.userId))
              .limit(1);

            if (profile?.role !== "eleve") {
              return;
            }

            await db
              .delete(schema.session)
              .where(
                and(
                  eq(schema.session.userId, createdSession.userId),
                  ne(schema.session.id, createdSession.id)
                )
              );
          } catch (err) {
            console.error("[auth databaseHook] revoke previous sessions:", err);
          }
        },
      },
    },
  },
  plugins: [nextCookies()],
});

export type Session = typeof auth.$Infer.Session;
export type AuthUser = typeof auth.$Infer.Session.user;
