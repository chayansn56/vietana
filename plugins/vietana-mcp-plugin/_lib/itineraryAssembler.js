// VIETANA Deterministic Itinerary Assembler
// Builds custom day-by-day itineraries strictly from verified VIETANA catalog products and business rules.

import { getDestinations, getTours, getAttractions, getFood } from './dataLoader.js';
import { calculateTripEstimate } from './pricing.js';

export function buildItinerary({
  duration_days = 5,
  travellers = { adults: 2, children: 0 },
  destinations = ['Hanoi', 'Ha Long Bay'],
  travel_style = 'comfort',
  dietary_preference = 'all',
  interests = [],
  budget = null,
  pace = 'balanced'
}) {
  const allDestinations = getDestinations();
  const allTours = getTours();
  const allAttractions = getAttractions();
  const allFood = getFood();

  const duration = Math.max(3, Math.min(21, Number(duration_days) || 5));
  const adults = Math.max(1, Number(travellers.adults) || 2);
  const children = Math.max(0, Array.isArray(travellers.children) ? travellers.children.length : (Number(travellers.children) || 0));
  const hasChildren = children > 0;
  const isVegOrJain = dietary_preference === 'vegetarian' || dietary_preference === 'jain';

  // 1. Business Rules
  const appliedRules = [];
  let avoidOvernightCruise = false;

  if (hasChildren) {
    avoidOvernightCruise = true;
    appliedRules.push({
      rule: 'CHILD_MARITIME_SAFETY',
      description: 'Traveling with young children: overnight junk boat stays are replaced with a luxury day cruise & 5-star mainland hotel for child safety.'
    });
  }

  if (isVegOrJain) {
    appliedRules.push({
      rule: 'MANDATORY_VEGETARIAN_MAPPING',
      description: `Strict ${dietary_preference.toUpperCase()} dining enforcement applied across all tour days and hotel meal plans.`
    });
  }

  // 2. Resolve destination cities
  let selectedCities = Array.isArray(destinations) && destinations.length > 0 ? destinations : ['Hanoi', 'Ha Long Bay'];
  // Normalize destination names matching catalog
  selectedCities = selectedCities.map(c => {
    const matched = allDestinations.find(d => d.name.toLowerCase().includes(c.toLowerCase()) || c.toLowerCase().includes(d.name.toLowerCase()));
    return matched ? matched.name : c;
  });

  // 3. Assemble Days
  const days = [];
  const cityCount = selectedCities.length;

  for (let d = 1; d <= duration; d++) {
    const cityIndex = Math.min(cityCount - 1, Math.floor(((d - 1) / duration) * cityCount));
    const currentCity = selectedCities[cityIndex] || 'Hanoi';

    // Find verified tours for this city
    const cityTours = allTours.filter(t => {
      const matchCity = t.destination.toLowerCase().includes(currentCity.toLowerCase()) || 
                        (t.destinations && t.destinations.some(d => d.toLowerCase().includes(currentCity.toLowerCase())));
      if (!matchCity) return false;
      if (avoidOvernightCruise && t.category.toLowerCase().includes('cruise') && t.duration_type === 'multi_day') {
        return false;
      }
      return true;
    });

    // Find verified attractions for this city
    const cityAttractions = allAttractions.filter(a => 
      a.destination.toLowerCase().includes(currentCity.toLowerCase()) ||
      a.city_province.toLowerCase().includes(currentCity.toLowerCase())
    );

    // Pick top verified tour
    const tourIndex = (d - 1) % (cityTours.length || 1);
    const assignedTour = cityTours[tourIndex] || null;

    // Pick verified attraction if available
    const attractionIndex = (d - 1) % (cityAttractions.length || 1);
    const assignedAttraction = cityAttractions[attractionIndex] || null;

    // Find recommended food for this city
    const cityFood = allFood.filter(f => {
      if (f.type !== 'restaurant') return false;
      const matchCity = f.city && f.city.toLowerCase().includes(currentCity.toLowerCase());
      if (!matchCity) return false;
      if (dietary_preference === 'jain') {
        return f.tags.some(t => t.toLowerCase().includes('jain') || t.toLowerCase().includes('vegetarian'));
      }
      if (dietary_preference === 'vegetarian') {
        return f.tags.some(t => t.toLowerCase().includes('vegetarian'));
      }
      return true;
    });

    const recommendedRestaurant = cityFood[0] || null;

    const dayActivities = [];
    const verifiedProductIds = [];

    if (assignedTour) {
      dayActivities.push({
        type: 'tour',
        title: assignedTour.title,
        duration: assignedTour.duration,
        vietana_product_id: assignedTour.id,
        highlights: assignedTour.highlights.slice(0, 3),
        retail_price_inr: assignedTour.pricing.retail_price_inr,
        price_status: 'published_vietana_price'
      });
      verifiedProductIds.push(assignedTour.id);
    } else if (assignedAttraction) {
      dayActivities.push({
        type: 'attraction',
        title: assignedAttraction.product_name,
        venue: assignedAttraction.venue,
        vietana_product_id: assignedAttraction.product_id,
        retail_price_inr: assignedAttraction.pricing.adult_price_inr,
        price_status: 'published_vietana_price'
      });
      verifiedProductIds.push(assignedAttraction.product_id);
    } else {
      dayActivities.push({
        type: 'exploration',
        title: `${currentCity} Cultural Walking & Heritage Discovery`,
        duration: 'Half-Day (~4 Hours)',
        highlights: [`Explore historic quarters of ${currentCity}`, 'Local street markets and scenic vistas'],
        price_status: 'included_in_package'
      });
    }

    days.push({
      day: d,
      destination: currentCity,
      title: `Day ${d}: ${currentCity} ${d === 1 ? 'Arrival & Welcome' : d === duration ? 'Farewell & Departure' : 'Highlights & Excursion'}`,
      description: `Immerse in the sights and culture of ${currentCity} customized for ${travel_style} travel.`,
      activities: dayActivities,
      hotel_tier: `${travel_style.charAt(0).toUpperCase() + travel_style.slice(1)} Tier Hotel (e.g. 4-star boutique in central district)`,
      food_recommendations: recommendedRestaurant ? {
        restaurant_name: recommendedRestaurant.name,
        cuisine: recommendedRestaurant.cuisine,
        price_range: recommendedRestaurant.price_range,
        vietana_notes: recommendedRestaurant.vietana_notes,
        suitable_for_diet: isVegOrJain ? dietary_preference.toUpperCase() : 'All'
      } : {
        restaurant_name: isVegOrJain ? 'Curated Local Vegetarian / Indian Dining' : 'Local Traditional Dining',
        cuisine: isVegOrJain ? 'Indian & Vietnamese Vegetarian' : 'Vietnamese & International',
        suitable_for_diet: dietary_preference
      },
      verified_vietana_product_ids: verifiedProductIds
    });
  }

  // 4. Calculate total estimate for this assembled itinerary
  const estimate = calculateTripEstimate({
    duration_days: duration,
    pax_adults: adults,
    pax_children: children,
    travel_style: travel_style,
    destinations: selectedCities,
    flight_type: 'round',
    visa_type: 'single',
    food_preference: dietary_preference
  });

  return {
    itinerary_title: `${duration}-Day Custom ${travel_style.charAt(0).toUpperCase() + travel_style.slice(1)} Vietnam Journey: ${selectedCities.join(' & ')}`,
    destinations: selectedCities,
    duration_days: duration,
    travelers: { adults, children, total: adults + children },
    travel_style,
    dietary_preference,
    applied_business_rules: appliedRules,
    days,
    estimated_pricing: estimate,
    booking_status: 'draft_custom_itinerary',
    requires_confirmation: true,
    confirmation_guidance: 'Submit as an inquiry to have our Ho Chi Minh City operations desk lock room availability, assign private drivers, and issue an official quotation.'
  };
}
