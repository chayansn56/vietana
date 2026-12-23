// POST /api/v1/itinerary/build
// Deterministic custom itinerary assembler using verified VIETANA catalog and rules

import { verifyGatewayAuth } from '../_lib/auth.js';
import { enforceRateLimit } from '../_lib/rateLimiter.js';
import { formatSuccessResponse, formatErrorResponse } from '../_lib/sanitizer.js';
import { buildItinerary } from '../_lib/itineraryAssembler.js';

export default async function handler(req, res) {
  if (!verifyGatewayAuth(req, res)) return;
  if (!enforceRateLimit(req, res, 'calculate')) return;

  if (req.method !== 'POST') {
    return res.status(405).json(formatErrorResponse('METHOD_NOT_ALLOWED', 'Only POST method is allowed.'));
  }

  try {
    const payload = req.body || {};

    // Input validation
    const durationDays = parseInt(payload.duration_days || payload.duration);
    if (!durationDays || durationDays < 1) {
      return res.status(400).json(formatErrorResponse('INVALID_PARAM', 'Field duration_days is required and must be at least 1.'));
    }

    let travellers = payload.travellers || payload.travelers || { adults: 2, children: 0 };
    if (typeof travellers === 'number') {
      travellers = { adults: travellers, children: 0 };
    }

    const destinations = Array.isArray(payload.destinations) && payload.destinations.length > 0 
      ? payload.destinations 
      : ['Hanoi', 'Ha Long Bay'];

    const travelStyle = ['budget', 'comfort', 'premium', 'luxury'].includes(payload.travel_style) 
      ? payload.travel_style 
      : 'comfort';

    const dietaryPreference = ['vegetarian', 'jain'].includes(payload.dietary_preference)
      ? payload.dietary_preference
      : 'all';

    const result = buildItinerary({
      duration_days: durationDays,
      travellers: travellers,
      destinations: destinations,
      travel_style: travelStyle,
      dietary_preference: dietaryPreference,
      interests: payload.interests || [],
      budget: payload.budget || null,
      pace: payload.pace || 'balanced'
    });

    return res.status(200).json(formatSuccessResponse(result));
  } catch (error) {
    console.error('Error in /api/v1/itinerary/build:', error);
    return res.status(500).json(formatErrorResponse('INTERNAL_ERROR', error.message));
  }
}
