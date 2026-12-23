// POST /api/v1/pricing/estimate
// Pure pricing calculation engine returning itemized ballpark estimates in INR

import { verifyGatewayAuth } from '../_lib/auth.js';
import { enforceRateLimit } from '../_lib/rateLimiter.js';
import { formatSuccessResponse, formatErrorResponse } from '../_lib/sanitizer.js';
import { calculateTripEstimate } from '../_lib/pricing.js';

export default async function handler(req, res) {
  if (!verifyGatewayAuth(req, res)) return;
  if (!enforceRateLimit(req, res, 'calculate')) return;

  if (req.method !== 'POST') {
    return res.status(405).json(formatErrorResponse('METHOD_NOT_ALLOWED', 'Only POST method is allowed.'));
  }

  try {
    const payload = req.body || {};

    const durationDays = parseInt(payload.duration_days || payload.duration || 5);
    const paxAdults = parseInt(payload.pax_adults || payload.adults || 2);
    const paxChildren = parseInt(payload.pax_children || payload.children || 0);

    const travelStyle = payload.travel_style || 'comfort';
    const destinations = Array.isArray(payload.destinations) ? payload.destinations : ['Hanoi', 'Ha Long Bay'];
    const flightType = payload.flight_type || 'round';
    const visaType = payload.visa_type || 'single';
    const foodPreference = payload.food_preference || 'all';

    const estimate = calculateTripEstimate({
      duration_days: durationDays,
      pax_adults: paxAdults,
      pax_children: paxChildren,
      travel_style: travelStyle,
      destinations: destinations,
      flight_type: flightType,
      visa_type: visaType,
      food_preference: foodPreference
    });

    return res.status(200).json(formatSuccessResponse(estimate));
  } catch (error) {
    console.error('Error in /api/v1/pricing/estimate:', error);
    return res.status(500).json(formatErrorResponse('INTERNAL_ERROR', error.message));
  }
}
