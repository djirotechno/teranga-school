import { sql } from "drizzle-orm";
import { db } from "@/db";

const REFERRAL_CODE_REGEX = /^[A-Z0-9_-]{3,32}$/;

const globalForParrainage = globalThis as unknown as {
  terangaParrainageReady?: Promise<boolean>;
};

function isPermissionDeniedError(err: unknown): boolean {
  const anyErr = err as { code?: string; cause?: { code?: string } } | null;
  return anyErr?.code === "42501" || anyErr?.cause?.code === "42501";
}

export function normalizeReferralCode(raw?: string | null): string | null {
  if (!raw) return null;
  const cleaned = raw.trim().toUpperCase().replace(/\s+/g, "");
  if (!cleaned) return null;
  if (!REFERRAL_CODE_REGEX.test(cleaned)) return null;
  return cleaned;
}

export interface ReferralCodeAvailabilityInput {
  isActive: boolean;
  expiresAt: Date | string | null;
  maxUtilisations: number | null;
  utilisationsCount: number;
}

export interface ReferralCodeAvailabilityResult {
  valid: boolean;
  reason?: string;
}

export function validateReferralCodeAvailability(
  codeRecord: ReferralCodeAvailabilityInput | null | undefined,
  now: Date = new Date()
): ReferralCodeAvailabilityResult {
  if (!codeRecord) {
    return { valid: false, reason: "Ce code de parrainage n'existe pas." };
  }
  if (!codeRecord.isActive) {
    return { valid: false, reason: "Ce code de parrainage est désactivé." };
  }
  if (codeRecord.expiresAt) {
    const exp =
      codeRecord.expiresAt instanceof Date
        ? codeRecord.expiresAt
        : new Date(codeRecord.expiresAt);
    if (!Number.isNaN(exp.getTime()) && exp.getTime() <= now.getTime()) {
      return { valid: false, reason: "Ce code de parrainage a expiré." };
    }
  }
  if (
    codeRecord.maxUtilisations !== null &&
    codeRecord.utilisationsCount >= codeRecord.maxUtilisations
  ) {
    return {
      valid: false,
      reason: "Ce code de parrainage a atteint sa limite d'utilisations.",
    };
  }
  return { valid: true };
}

export async function ensureParrainageSchema(): Promise<boolean> {
  if (!globalForParrainage.terangaParrainageReady) {
    globalForParrainage.terangaParrainageReady = (async () => {
      const check = await db.execute(sql`
        SELECT table_name
        FROM information_schema.tables
        WHERE table_schema = 'public'
          AND table_name IN ('codes_parrainage', 'parrainage_utilisations');
      `);

      if (check.rows.length === 2) {
        return true;
      }

      try {
        await db.execute(sql`
          CREATE TABLE IF NOT EXISTS public.codes_parrainage (
            id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            code                TEXT NOT NULL UNIQUE,
            label               TEXT NOT NULL DEFAULT '',
            description         TEXT NOT NULL DEFAULT '',
            max_utilisations    INTEGER,
            utilisations_count  INTEGER NOT NULL DEFAULT 0,
            is_active           BOOLEAN NOT NULL DEFAULT TRUE,
            expires_at          TIMESTAMPTZ,
            created_by          UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
            created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
            updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
          );
        `);
        await db.execute(sql`
          CREATE INDEX IF NOT EXISTS idx_codes_parrainage_active_created
            ON public.codes_parrainage (is_active, created_at DESC);
        `);
        await db.execute(sql`
          CREATE TABLE IF NOT EXISTS public.parrainage_utilisations (
            id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            code_id    UUID NOT NULL REFERENCES public.codes_parrainage(id) ON DELETE CASCADE,
            eleve_id   UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now()
          );
        `);
        await db.execute(sql`
          CREATE UNIQUE INDEX IF NOT EXISTS parrainage_utilisations_eleve_uidx
            ON public.parrainage_utilisations (eleve_id);
        `);
        await db.execute(sql`
          CREATE INDEX IF NOT EXISTS idx_parrainage_utilisations_code_created
            ON public.parrainage_utilisations (code_id, created_at DESC);
        `);
        return true;
      } catch (err) {
        if (isPermissionDeniedError(err)) {
          console.warn(
            "[ensureParrainageSchema] Droits insuffisants pour créer codes_parrainage. Exécutez db/init/002_schema_updates.sql avec postgres."
          );
          return false;
        }
        throw err;
      }
    })().catch((err) => {
      globalForParrainage.terangaParrainageReady = undefined;
      throw err;
    });
  }
  return globalForParrainage.terangaParrainageReady;
}
