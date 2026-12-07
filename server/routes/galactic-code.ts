/**
 * Galactic Code API Route
 *
 * POST /api/galactic-code/generate
 * GET /api/galactic-code/:profileId
 */

import type { Express } from 'express';
import type { GalacticCodeInput } from '../../shared/galactic-code/types';

export function registerGalacticCodeRoutes(app: Express): void {
  // Generate or regenerate Galactic Code
  app.post('/api/galactic-code/generate', async (req, res) => {
    try {
      const input: GalacticCodeInput = req.body;

      // Validate required fields
      if (!input.profileId) {
        return res.status(400).json({ error: 'profileId is required' });
      }

      if (!input.astrology || !input.humanDesign || !input.numerology || !input.behavior) {
        return res.status(400).json({
          error: 'astrology, humanDesign, numerology, and behavior objects are required',
        });
      }

      // Direct request bodies are not an evidence authority. Galactic Code
      // generation is blocked here until a server-owned adapter reconstructs
      // the input from trusted profile/evidence records.
      return res.status(409).json({
        error: 'trusted_evidence_required',
        message:
          'Galactic Code can only be generated from server-attested verified/deterministic evidence; client-supplied verification labels are not trusted.',
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown error';
      console.error('[GalacticCode] Generation error:', message);
      res.status(400).json({ error: message });
    }
  });

  // Deprecated legacy retrieval route
  app.get('/api/galactic-code/:profileId', async (_req, res) => {
    return res.status(410).json({
      error: 'endpoint_deprecated',
      message:
        'GET /api/galactic-code/:profileId is deprecated. Use POST /api/profiles/:id/galactic-code instead.',
    });
  });

  console.log('[GalacticCode] Routes registered: POST /api/galactic-code/generate, GET /api/galactic-code/:profileId');
}
