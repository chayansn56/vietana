import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

import { MAP_DESTINATIONS } from '../src/data/destinations.ts';
import { TOURS_EXPERIENCES_DATA } from '../src/data/toursExperiencesData.ts';
import { ITINERARIES_DATABASE } from '../src/data/packagesData.ts';
import { ALL_CATEGORIES } from '../src/data/foodConcierge.ts';
import * as foodData from '../src/data/food.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const outDir = path.resolve(__dirname, '../api/v1/_data');

if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

console.log('Building gateway data assets into:', outDir);

// 1. Destinations
const destinations = MAP_DESTINATIONS.map(d => ({
  name: d.name,
  best_time_to_visit: d.time,
  description: d.desc,
  coordinates: { lat: d.lat, lng: d.lng },
  hero_image: d.img,
  gallery: d.images || []
}));
fs.writeFileSync(path.join(outDir, 'destinations.json'), JSON.stringify(destinations, null, 2));
console.log(`Wrote ${destinations.length} destinations.`);

// 2. Tours & Experiences (strictly scrub internal supplier info)
const tours = TOURS_EXPERIENCES_DATA.map(t => {
  const sanitizedVariants = (t.variants || []).map(v => ({
    id: v.id,
    name: v.name,
    format: v.format,
    vehicle_type: v.vehicleType || null,
    group_size: v.groupSize || null,
    inclusions_addon: v.inclusionsAddon || [],
    notes: v.notes || null,
    price_vnd: v.priceVND || null,
    price_inr: v.priceINR || null
  }));

  return {
    id: t.id,
    slug: t.slug,
    title: t.title,
    short_title: t.shortTitle,
    destination: t.destination,
    destinations: t.destinations && t.destinations.length > 0 ? t.destinations : [t.destination],
    region: t.region,
    category: t.category,
    duration: t.duration,
    duration_type: t.durationType,
    departure_city: t.departureCity,
    departure_details: t.departureDetails,
    destination_details: t.destinationDetails,
    description: t.description,
    highlights: t.highlights || [],
    itinerary: (t.itinerary || []).map(i => ({
      time: i.time || null,
      title: i.title,
      description: i.description
    })),
    inclusions: t.inclusions || [],
    exclusions: t.exclusions || [],
    optional_items: t.optionalItems || [],
    pickup_information: t.pickupInformation,
    dropoff_information: t.dropoffInformation,
    child_policy: t.childPolicy,
    cancellation_policy: t.cancellationPolicy,
    important_notes: t.importantNotes || [],
    advisory: t.advisory || null,
    dietary: {
      standard: t.dietaryInformation?.standard || 'Standard local meal',
      vegetarian_available: !!t.dietaryInformation?.vegetarianAvailable,
      jain_available: !!t.dietaryInformation?.jainAvailable,
      pure_veg_available: !!t.dietaryInformation?.pureVegAvailable,
      notes: t.dietaryInformation?.notes || ''
    },
    guide_languages: t.languages || ['English'],
    pricing: {
      retail_price_vnd: t.priceVND || 0,
      retail_price_inr: t.priceINR || 0,
      price_status: 'published_vietana_price'
    },
    variants: sanitizedVariants,
    hero_image: t.heroImage
  };
});
fs.writeFileSync(path.join(outDir, 'tours.json'), JSON.stringify(tours, null, 2));
console.log(`Wrote ${tours.length} tours.`);

// 3. Attractions (scrub raw master.json of supplier costs, margins, markups, pdf sources)
const rawMaster = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../src/data/attractions/master.json'), 'utf-8'));
const rawProducts = rawMaster.products || [];
const parseNum = (val) => {
  if (val === null || val === undefined) return null;
  const str = String(val).trim();
  if (str === '' || str === '-' || str.toLowerCase() === 'none') return null;
  const n = Number(str);
  return isNaN(n) ? null : n;
};
const parseBool = (val) => {
  if (!val) return false;
  const str = String(val).trim().toLowerCase();
  return str === 'yes' || str === 'true' || str === '1' || str === 'included';
};

const attractions = rawProducts.map(p => {
  const vAdult = parseNum(p['FINAL VIETANA Adult Price']) || parseNum(p['Supplier Adult Price']);
  const vChild = parseNum(p['FINAL VIETANA Child Price']) || parseNum(p['Supplier Child Price']);
  const vSenior = parseNum(p['FINAL VIETANA Senior Price']) || parseNum(p['Supplier Senior Price']);
  const vLocal = parseNum(p['FINAL VIETANA Local Price']) || parseNum(p['Supplier Local Price']);
  const adultPrice = vAdult !== null ? vAdult : vLocal;

  return {
    product_id: p['Product ID'],
    venue: p['Attraction/Venue'],
    product_name: p['Product Name'],
    destination: p['Destination'],
    city_province: p['City/Province'],
    region: p['Region'],
    product_type: p['Product Type'],
    pricing: {
      adult_price_vnd: adultPrice,
      adult_price_inr: adultPrice ? Math.round(adultPrice * 0.0037) : null,
      child_price_vnd: vChild,
      child_price_inr: vChild ? Math.round(vChild * 0.0037) : null,
      senior_price_vnd: vSenior,
      senior_price_inr: vSenior ? Math.round(vSenior * 0.0037) : null,
      price_status: 'published_vietana_price'
    },
    requirements: {
      age_requirement: p['Age Requirement'] || null,
      height_requirement: p['Height Requirement'] || null,
      validity: p['Validity'] || null,
      visit_date_requirement: p['Visit Date Requirement'] || null,
      time_slot_requirement: p['Time Slot Requirement'] || null,
      booking_cutoff: p['Booking Cut-off'] || null
    },
    inclusions: {
      food_buffet_included: parseBool(p['Food/Buffet Included']),
      show_included: parseBool(p['Show Included']),
      cable_car_included: parseBool(p['Cable Car Included']),
      transport_included: parseBool(p['Transport Included']),
      included_description: p['Included'] || '',
      excluded_description: p['Excluded'] || '',
      combo_details: p['Combo Details'] || ''
    },
    policies: {
      cancellation_policy: p['Cancellation Policy'] || 'Non-refundable once confirmed',
      refund_policy: p['Refund Policy'] || 'No refund'
    }
  };
});
fs.writeFileSync(path.join(outDir, 'attractions.json'), JSON.stringify(attractions, null, 2));
console.log(`Wrote ${attractions.length} attractions.`);

// 4. Packages (from src/data/packagesData.ts)
const packages = ITINERARIES_DATABASE.map(pkg => ({
  id: pkg.id,
  category: pkg.category,
  title: pkg.title,
  duration: pkg.duration,
  badge: pkg.badge || null,
  destinations: pkg.destinations || [],
  hotels: pkg.hotels || [],
  description: pkg.desc,
  inclusions: pkg.inclusions || [],
  exclusions: pkg.exclusions || [],
  is_jain_veg_friendly: !!pkg.isJainVegFriendly,
  days: (pkg.days || []).map(d => ({
    day: d.day,
    title: d.title,
    description: d.description,
    activities: d.activities || [],
    food: d.food || []
  })),
  pricing: {
    price_status: 'budget_estimate',
    requires_confirmation: true,
    indicative_note: 'Customizable. Exact quotation confirmed by VIETANA travel specialist based on season and group size.'
  }
}));
fs.writeFileSync(path.join(outDir, 'packages.json'), JSON.stringify(packages, null, 2));
console.log(`Wrote ${packages.length} packages.`);

// 5. Food (curated Indian, Jain, and Vietnamese dining items)
const foodItems = [];
ALL_CATEGORIES.forEach(cat => {
  cat.collections.forEach(col => {
    col.items.forEach(item => {
      if ('cuisine' in item) {
        // Restaurant
        foodItems.push({
          id: item.id,
          name: item.name,
          type: 'restaurant',
          city: item.city,
          cuisine: item.cuisine,
          price_range: item.priceRange,
          rating: item.rating,
          description: item.shortDesc,
          vietana_notes: item.vietanaNotes,
          tags: item.tags || [],
          suitable_for: item.suitableFor || [],
          google_maps_url: item.googleMapsUrl || null
        });
      }
    });
  });
});

// Also add signature dishes
foodData.INDIAN_VEG_ITEMS.forEach(dish => {
  foodItems.push({
    id: dish.id,
    name: dish.name,
    type: 'dish',
    category: 'Indian Vegetarian',
    description: dish.desc,
    tags: dish.tags
  });
});

foodData.VIETNAMESE_VEG_ITEMS.forEach(dish => {
  foodItems.push({
    id: dish.id,
    name: dish.name,
    type: 'dish',
    category: 'Vietnamese Vegetarian',
    description: dish.desc,
    tags: dish.tags
  });
});

fs.writeFileSync(path.join(outDir, 'food.json'), JSON.stringify(foodItems, null, 2));
console.log(`Wrote ${foodItems.length} food items.`);

// 6. Pricing Baselines
const flightPrices = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../src/pricing/flight_prices.json'), 'utf-8'));
const hotelCategories = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../src/pricing/hotel_categories.json'), 'utf-8'));
const visaPrices = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../src/pricing/visa_prices.json'), 'utf-8'));
const airportTransfer = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../src/pricing/airport_transfer.json'), 'utf-8'));

const pricingBaselines = {
  flights_inr: flightPrices,
  daily_rates_inr: hotelCategories,
  visa_inr: visaPrices,
  transfers_inr: airportTransfer
};
fs.writeFileSync(path.join(outDir, 'pricingBaselines.json'), JSON.stringify(pricingBaselines, null, 2));
console.log('Wrote pricing baselines.');

console.log('All gateway data assets successfully generated!');
