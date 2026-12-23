// VIETANA Pure Pricing Calculation Engine
// Computes itemized travel estimates based on verified baseline tariffs.

import { getPricingBaselines } from './dataLoader.js';

export function calculateTripEstimate({
  duration_days = 5,
  pax_adults = 2,
  pax_children = 0,
  travel_style = 'comfort',
  destinations = ['Hanoi', 'Ha Long Bay'],
  flight_type = 'round',
  visa_type = 'single',
  food_preference = 'all'
}) {
  const baselines = getPricingBaselines();
  const totalTravelers = Math.max(1, (Number(pax_adults) || 1) + (Number(pax_children) || 0));
  const style = ['budget', 'comfort', 'premium', 'luxury'].includes(travel_style) ? travel_style : 'comfort';
  const duration = Math.max(1, Math.min(30, Number(duration_days) || 5));

  // 1. Flights
  let flightCost = 0;
  if (flight_type === 'round' || flight_type === 'oneway') {
    const flightTariff = baselines.flights_inr[flight_type]?.[style] || baselines.flights_inr.round.comfort;
    flightCost = flightTariff * totalTravelers;
  }

  // 2. Visa Support
  let visaCost = 0;
  if (visa_type === 'single' || visa_type === 'multiple') {
    const visaFee = baselines.visa_inr[visa_type] || baselines.visa_inr.single;
    visaCost = visaFee * totalTravelers;
  }

  // 3. Airport Transfers
  const transferTariff = baselines.transfers_inr[style] || baselines.transfers_inr.comfort;
  const transferCost = transferTariff * totalTravelers;

  // 4. Daily Accommodation, Food, Sightseeing
  const dailyConfig = baselines.daily_rates_inr[style] || baselines.daily_rates_inr.comfort;

  const hotelTotal = dailyConfig.hotels * duration * totalTravelers;

  // Food Allowance (apply 15% discount modifier for Vegetarian / Jain profile)
  const isVegOrJain = food_preference === 'vegetarian' || food_preference === 'jain';
  const foodRate = isVegOrJain ? Math.round(dailyConfig.food * 0.85) : dailyConfig.food;
  const foodTotal = foodRate * duration * totalTravelers;

  const transportTotal = dailyConfig.transport * duration * totalTravelers;
  const experiencesTotal = dailyConfig.experiences * duration * totalTravelers;

  const totalBase = flightCost + visaCost + transferCost + hotelTotal + foodTotal + transportTotal + experiencesTotal;
  const minTotal = Math.round(totalBase * 0.97);
  const maxTotal = Math.round(totalBase * 1.03);
  const perPerson = Math.round(totalBase / totalTravelers);

  return {
    price_status: 'budget_estimate',
    requires_confirmation: true,
    currency: 'INR',
    estimated_total_range: {
      min_inr: minTotal,
      max_inr: maxTotal
    },
    per_person_inr: perPerson,
    parameters_applied: {
      duration_days: duration,
      total_travelers: totalTravelers,
      travel_style: style,
      food_preference: food_preference,
      flight_type: flight_type,
      visa_type: visa_type,
      destinations: destinations
    },
    breakdown: [
      {
        component: 'International Flights (Round-trip)',
        estimated_inr: flightCost,
        status: flightCost > 0 ? 'budget_estimate' : 'excluded',
        detail: flightCost > 0 ? `Indicative fare baseline for ${totalTravelers} traveler(s) from Indian metro` : 'Excluded by user preference'
      },
      {
        component: `Accommodation (${style.charAt(0).toUpperCase() + style.slice(1)} Tier)`,
        estimated_inr: hotelTotal,
        status: 'budget_estimate',
        detail: `${duration} nights accommodation for ${totalTravelers} traveler(s)`
      },
      {
        component: 'Meals & Dining',
        estimated_inr: foodTotal,
        status: 'budget_estimate',
        detail: `Daily breakfast & dinner allowance (${isVegOrJain ? food_preference.toUpperCase() + ' curated menus' : 'standard local & international'})`
      },
      {
        component: 'Airport & City Transfers',
        estimated_inr: transferCost,
        status: 'budget_estimate',
        detail: `Private vehicle greeting and terminal transfers (${style})`
      },
      {
        component: 'Local Sightseeing & Experiences',
        estimated_inr: transportTotal + experiencesTotal,
        status: 'budget_estimate',
        detail: 'Guided day excursions, entrance tickets, and local transit'
      },
      {
        component: 'Government E-Visa Support',
        estimated_inr: visaCost,
        status: visaCost > 0 ? 'budget_estimate' : 'excluded',
        detail: visaCost > 0 ? `Official processing and documentation fee (${visa_type} entry)` : 'Excluded by user preference'
      }
    ],
    terms_disclaimer: 'This is an indicative planning estimate based on VIETANA seasonal tariffs. Final contractual quotes are locked upon date and room confirmation by a VIETANA travel specialist.'
  };
}
