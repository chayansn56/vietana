// GET /api/v1/destinations
// Search and filter VIETANA's 14 core supported destinations

import { verifyGatewayAuth } from './_lib/auth.js';
import { enforceRateLimit } from './_lib/rateLimiter.js';
import { formatSuccessResponse, formatErrorResponse } from './_lib/sanitizer.js';
import { getDestinations } from './_lib/dataLoader.js';

export default async function handler(req, res) {
  if (!verifyGatewayAuth(req, res)) return;
  if (!enforceRateLimit(req, res, 'read')) return;

  if (req.method !== 'GET') {
    return res.status(405).json(formatErrorResponse('METHOD_NOT_ALLOWED', 'Only GET method is allowed.'));
  }

  try {
    const { query, region, season } = req.query;
    let list = getDestinations();

    if (query && query.trim()) {
      const q = query.toLowerCase().trim();
      list = list.filter(d => 
        d.name.toLowerCase().includes(q) || 
        d.description.toLowerCase().includes(q)
      );
    }

    if (season && season.trim()) {
      const s = season.toLowerCase().trim();
      list = list.filter(d => d.best_time_to_visit.toLowerCase().includes(s));
    }

    return res.status(200).json(formatSuccessResponse({
      total: list.length,
      destinations: list
    }));
  } catch (error) {
    console.error('Error in /api/v1/destinations:', error);
    return res.status(500).json(formatErrorResponse('INTERNAL_ERROR', error.message));
  }
}
