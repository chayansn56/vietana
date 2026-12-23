// GET /api/v1/packages
// Search and retrieve curated pre-built packages (81 packages)

import { verifyGatewayAuth } from './_lib/auth.js';
import { enforceRateLimit } from './_lib/rateLimiter.js';
import { formatSuccessResponse, formatErrorResponse } from './_lib/sanitizer.js';
import { getPackages } from './_lib/dataLoader.js';

export default async function handler(req, res) {
  if (!verifyGatewayAuth(req, res)) return;
  if (!enforceRateLimit(req, res, 'read')) return;

  if (req.method !== 'GET') {
    return res.status(405).json(formatErrorResponse('METHOD_NOT_ALLOWED', 'Only GET method is allowed.'));
  }

  try {
    const { id, duration_days, destination, category, isJainVegFriendly, query } = req.query;
    const allPackages = getPackages();

    // Direct lookup by ID
    if (id && id.trim()) {
      const targetId = id.trim().toLowerCase();
      const pkg = allPackages.find(p => p.id.toLowerCase() === targetId);
      if (!pkg) {
        return res.status(404).json(formatErrorResponse('NOT_FOUND', `Package with ID '${id}' was not found.`));
      }
      return res.status(200).json(formatSuccessResponse(pkg));
    }

    let list = allPackages;

    if (query && query.trim()) {
      const q = query.toLowerCase().trim();
      list = list.filter(p => 
        p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.destinations.some(d => d.toLowerCase().includes(q))
      );
    }

    if (duration_days) {
      const days = parseInt(duration_days);
      if (!isNaN(days)) {
        list = list.filter(p => p.days.length === days || p.duration.includes(`${days} Day`));
      }
    }

    if (destination && destination.trim() && destination.toUpperCase() !== 'ALL') {
      const d = destination.toLowerCase().trim();
      list = list.filter(p => p.destinations.some(city => city.toLowerCase().includes(d)));
    }

    if (category && category.trim() && category.toUpperCase() !== 'ALL') {
      const c = category.toLowerCase().trim();
      list = list.filter(p => p.category.toLowerCase().includes(c));
    }

    if (isJainVegFriendly !== undefined && isJainVegFriendly !== 'false') {
      list = list.filter(p => p.is_jain_veg_friendly);
    }

    return res.status(200).json(formatSuccessResponse({
      total: list.length,
      packages: list.map(p => ({
        id: p.id,
        title: p.title,
        category: p.category,
        duration: p.duration,
        days_count: p.days.length,
        destinations: p.destinations,
        hotels: p.hotels,
        badge: p.badge,
        is_jain_veg_friendly: p.is_jain_veg_friendly,
        pricing: p.pricing
      }))
    }));
  } catch (error) {
    console.error('Error in /api/v1/packages:', error);
    return res.status(500).json(formatErrorResponse('INTERNAL_ERROR', error.message));
  }
}
