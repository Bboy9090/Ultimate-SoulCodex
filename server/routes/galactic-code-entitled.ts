import type { Request, Response } from "express";
import { z } from "zod";
import type { GalacticCodeInput } from "../../shared/galactic-code/types";
import type { IStorage } from "../storage";
import { getOrGenerateEntitledGalacticCode } from "../services/galactic-code-cache";
import { generateGalacticCode } from "../services/galactic-code/generator";
import { projectGalacticCodeForTier } from "../lib/galactic-code-response-access";

type GenerateEntitled = typeof getOrGenerateEntitledGalacticCode;

const DEMO_LOCAL_GALACTIC_INPUT: GalacticCodeInput = {
  profileId: "demo-local",
  astrology: {
    coverage: "partial",
    evidenceState: "verified",
    sun: "Virgo",
    moon: "Virgo",
    rising: "Scorpio",
    fieldEvidence: { sun: "verified", moon: "verified", rising: "verified" },
  },
  humanDesign: {
    coverage: "partial",
    evidenceState: "verified",
    type: "Generator",
    strategy: "To Respond",
    authority: "Sacral",
    profile: "6/2",
    fieldEvidence: { type: "verified", strategy: "verified", authority: "verified", profile: "verified" },
  },
  numerology: {
    coverage: "partial",
    evidenceState: "deterministic",
    lifePath: 9,
  },
  behavior: {
    evidenceState: "assessed",
    traits: ["Reflective", "Focused"],
  },
};

/**
 * Production HTTP admission boundary for Galactic Code.
 *
 * It accepts no caller-supplied evidence or birth-data overrides: the profile id
 * is resolved from the URL and all synthesis inputs are reconstructed server-side.
 * Persisted results pass through ownership, revision, version, shape, and current
 * entitlement gates before they can be returned.
 */
export function galacticCodeHandler(dependencies: {
  storage: Pick<IStorage, "getProfile" | "getGalacticCodeRecord" | "upsertGalacticCodeRecord" | "getUser" | "getLatestEntitlementGrant">;
  requireDurableFeature(res: Response): boolean;
  generate?: GenerateEntitled;
}) {
  const generate = dependencies.generate ?? getOrGenerateEntitledGalacticCode;

  return async (req: Request, res: Response) => {
    const isDemoMode = process.env.DEMO_MODE === "true";
    res.setHeader("Cache-Control", "private, no-store, max-age=0");
    if (!isDemoMode && !dependencies.requireDurableFeature(res)) return;

    if (!z.object({}).strict().safeParse(req.body ?? {}).success) {
      return res.status(400).json({
        message: "Galactic Code uses the saved profile only; request overrides are not accepted.",
      });
    }

    const actor = {
      userId: (req as any).session?.userId ?? null,
      sessionId: (req as any).sessionID ?? null,
    };

    try {
      const result = await generate(req.params.id, actor, dependencies.storage);

      if (result.status === "not_found") {
        if (isDemoMode && req.params.id.startsWith("local-")) {
          const fullDemo = generateGalacticCode({
            ...DEMO_LOCAL_GALACTIC_INPUT,
            profileId: req.params.id,
          });
          return res.status(200).json({
            revision: "demo-local-v1",
            tier: "free",
            result: projectGalacticCodeForTier(fullDemo, "free"),
          });
        }
        return res.status(404).json({ message: "Profile not found" });
      }
      if (result.status === "insufficient_verified_evidence") {
        return res.status(422).json({
          code: "insufficient_verified_evidence",
          message: "Galactic Code needs more verified profile evidence before it can be generated.",
        });
      }

      return res.status(200).json({
        revision: result.revision,
        tier: result.tier,
        result: result.result,
      });
    } catch (error) {
      console.error("[GalacticCode] handler failed", error);
      return res.status(503).json({
        message: "Galactic Code is temporarily unavailable.",
      });
    }
  };
}
