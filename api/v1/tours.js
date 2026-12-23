// GET /api/v1/tours
// Search and retrieve verified VIETANA tours & experiences (43 products, 107 variants)

import { verifyGatewayAuth } from './_lib/auth.js';
import { enforceRateLimit } from './_lib/rateLimiter.js';
import { formatSuccessResponse, formatErrorResponse } from './_lib/sanitizer.js';
import { getTours } from './_lib/dataLoader.js';

export default async function handler(req, res) {
  if (!verifyGatewayAuth(req, res)) return;
  if (!enforceRateLimit(req, res, 'read')) return;

  if (req.method !== 'GET') {
    return res.status(405).json(formatErrorResponse('METHOD_NOT_ALLOWED', 'Only GET method is allowed.'));
  }

  try {
    const { id, destination, category, duration, dietary, format, query } = req.query;
    const allTours = getTours();

    // Direct lookup by ID or slug
    if (id && id.trim()) {
      const targetId = id.trim().toLowerCase();
      const tour = allTours.find(t => t.id.toLowerCase() === targetId || t.slug.toLowerCase() === targetId);
      if (!tour) {
        return res.status(404).json(formatErrorResponse('NOT_FOUND', `Tour with ID '${id}' was not found.`));
      }
      return res.status(200).json(formatSuccessResponse(tour));
    }

    let list = allTours;

    if (query && query.trim()) {
      const q = query.toLowerCase().trim();
      const qNorm = q.replace(/\s+/g, '');
      list = list.filter(t => 
        t.title.toLowerCase().includes(q) ||
        t.title.toLowerCase().replace(/\s+/g, '').includes(qNorm) ||
        t.description.toLowerCase().includes(q) ||
        t.description.toLowerCase().replace(/\s+/g, '').includes(qNorm) ||
        t.destination.toLowerCase().includes(q) ||
        t.destination.toLowerCase().replace(/\s+/g, '').includes(qNorm) ||
        (t.highlights && t.highlights.some(h => h.toLowerCase().includes(q) || h.toLowerCase().replace(/\s+/g, '').includes(qNorm)))
      );
    }

    if (destination && destination.trim() && destination.toUpperCase() !== 'ALL') {
      const d = destination.toLowerCase().trim();
      list = list.filter(t => 
        t.destination.toLowerCase().includes(d) ||
        (t.destinations && t.destinations.some(city => city.toLowerCase().includes(d)))
      );
    }

    if (category && category.trim() && category.toUpperCase() !== 'ALL') {
      const c = category.toLowerCase().trim();
      list = list.filter(t => t.category.toLowerCase().includes(c));
    }

    if (duration && duration.trim() && duration.toUpperCase() !== 'ALL') {
      const dur = duration.toLowerCase().trim();
      list = list.filter(t => 
        t.duration_type === dur || 
        t.duration.toLowerCase().includes(dur)
      );
    }

    if (dietary && dietary.trim() && dietary.toUpperCase() !== 'ANY') {
      const diet = dietary.toLowerCase().trim();
      if (diet === 'jain') {
        list = list.filter(t => t.dietary.jain_available);
      } else if (diet === 'vegetarian') {
        list = list.filter(t => t.dietary.vegetarian_available || t.dietary.pure_veg_available);
      }
    }

    if (format && format.trim() && format.toUpperCase() !== 'ALL') {
      const f = format.toLowerCase().trim();
      list = list.filter(t => 
        t.variants && t.variants.some(v => v.format === f || v.name.toLowerCase().includes(f))
      );
    }

    return res.status(200).json(formatSuccessResponse({
      total: list.length,
      tours: list.map(t => ({
        id: t.id,
        slug: t.slug,
        title: t.title,
        destination: t.destination,
        category: t.category,
        duration: t.duration,
        highlights: t.highlights,
        dietary: t.dietary,
        pricing: t.pricing,
        inclusions: t.inclusions.slice(0, 5),
        exclusions: t.exclusions.slice(0, 3),
        variants_count: t.variants.length,
        hero_image: t.hero_image
      }))
    }));
  } catch (error) {
    console.error('Error in /api/v1/tours:', error);
    return res.status(500).json(formatErrorResponse('INTERNAL_ERROR', error.message));
  }
}
