// GET /api/v1/food
// Search curated Indian, Jain, and vegetarian dining across Vietnam

import { verifyGatewayAuth } from './_lib/auth.js';
import { enforceRateLimit } from './_lib/rateLimiter.js';
import { formatSuccessResponse, formatErrorResponse } from './_lib/sanitizer.js';
import { getFood } from './_lib/dataLoader.js';

export default async function handler(req, res) {
  if (!verifyGatewayAuth(req, res)) return;
  if (!enforceRateLimit(req, res, 'read')) return;

  if (req.method !== 'GET') {
    return res.status(405).json(formatErrorResponse('METHOD_NOT_ALLOWED', 'Only GET method is allowed.'));
  }

  try {
    const { city, dietary_type, price_range } = req.query;
    let list = getFood();

    if (city && city.trim() && city.toUpperCase() !== 'ALL') {
      const c = city.toLowerCase().trim();
      list = list.filter(item => 
        (item.city && item.city.toLowerCase().includes(c)) ||
        (item.recommended_cities && item.recommended_cities.some(rc => rc.toLowerCase().includes(c)))
      );
    }

    if (dietary_type && dietary_type.trim() && dietary_type.toUpperCase() !== 'ANY') {
      const dt = dietary_type.toLowerCase().trim();
      if (dt === 'jain') {
        list = list.filter(item => 
          item.tags && item.tags.some(t => t.toLowerCase().includes('jain') || t.toLowerCase().includes('veg'))
        );
      } else if (dt === 'pure_veg' || dt === 'vegetarian') {
        list = list.filter(item => 
          (item.tags && item.tags.some(t => t.toLowerCase().includes('vegetarian') || t.toLowerCase().includes('veg'))) ||
          item.category?.toLowerCase().includes('vegetarian')
        );
      } else if (dt === 'indian') {
        list = list.filter(item => 
          (item.cuisine && item.cuisine.toLowerCase().includes('indian')) ||
          item.category?.toLowerCase().includes('indian')
        );
      }
    }

    if (price_range && price_range.trim()) {
      list = list.filter(item => item.price_range === price_range.trim());
    }

    return res.status(200).json(formatSuccessResponse({
      total: list.length,
      items: list
    }));
  } catch (error) {
    console.error('Error in /api/v1/food:', error);
    return res.status(500).json(formatErrorResponse('INTERNAL_ERROR', error.message));
  }
}
