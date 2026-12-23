// GET /api/v1/attractions
// Search and retrieve verified VIETANA attraction & theme park tickets (228 products)

import { verifyGatewayAuth } from './_lib/auth.js';
import { enforceRateLimit } from './_lib/rateLimiter.js';
import { formatSuccessResponse, formatErrorResponse } from './_lib/sanitizer.js';
import { getAttractions } from './_lib/dataLoader.js';

export default async function handler(req, res) {
  if (!verifyGatewayAuth(req, res)) return;
  if (!enforceRateLimit(req, res, 'read')) return;

  if (req.method !== 'GET') {
    return res.status(405).json(formatErrorResponse('METHOD_NOT_ALLOWED', 'Only GET method is allowed.'));
  }

  try {
    const { id, destination, venue, productType, query } = req.query;
    const allAttractions = getAttractions();

    // Direct lookup by ID
    if (id && id.trim()) {
      const targetId = id.trim().toLowerCase();
      const ticket = allAttractions.find(a => a.product_id.toLowerCase() === targetId);
      if (!ticket) {
        return res.status(404).json(formatErrorResponse('NOT_FOUND', `Attraction product with ID '${id}' was not found.`));
      }
      return res.status(200).json(formatSuccessResponse(ticket));
    }

    let list = allAttractions;

    if (query && query.trim()) {
      const q = query.toLowerCase().trim();
      list = list.filter(a => 
        a.product_name.toLowerCase().includes(q) ||
        a.venue.toLowerCase().includes(q) ||
        a.destination.toLowerCase().includes(q) ||
        (a.inclusions.included_description && a.inclusions.included_description.toLowerCase().includes(q))
      );
    }

    if (destination && destination.trim() && destination.toUpperCase() !== 'ALL') {
      const d = destination.toLowerCase().trim();
      list = list.filter(a => 
        a.destination.toLowerCase().includes(d) ||
        a.city_province.toLowerCase().includes(d)
      );
    }

    if (venue && venue.trim() && venue.toUpperCase() !== 'ALL') {
      const v = venue.toLowerCase().trim();
      list = list.filter(a => a.venue.toLowerCase().includes(v));
    }

    if (productType && productType.trim() && productType.toUpperCase() !== 'ALL') {
      const pt = productType.toLowerCase().trim();
      list = list.filter(a => a.product_type.toLowerCase().includes(pt));
    }

    return res.status(200).json(formatSuccessResponse({
      total: list.length,
      tickets: list.map(a => ({
        product_id: a.product_id,
        venue: a.venue,
        product_name: a.product_name,
        destination: a.destination,
        product_type: a.product_type,
        pricing: a.pricing,
        height_requirement: a.requirements.height_requirement,
        validity: a.requirements.validity,
        cable_car_included: a.inclusions.cable_car_included,
        food_buffet_included: a.inclusions.food_buffet_included,
        cancellation_policy: a.policies.cancellation_policy
      }))
    }));
  } catch (error) {
    console.error('Error in /api/v1/attractions:', error);
    return res.status(500).json(formatErrorResponse('INTERNAL_ERROR', error.message));
  }
}
