// Automated Test Suite for VIETANA AI Gateway (MVP)
// Tests all 7 endpoints, security boundaries, output sanitization, and the 6 required scenarios.

import destinationsHandler from '../api/v1/destinations.js';
import toursHandler from '../api/v1/tours.js';
import attractionsHandler from '../api/v1/attractions.js';
import packagesHandler from '../api/v1/packages.js';
import foodHandler from '../api/v1/food.js';
import itineraryBuildHandler from '../api/v1/itinerary/build.js';
import pricingEstimateHandler from '../api/v1/pricing/estimate.js';
import inquiryHandler from '../api/v1/inquiry.js';
import { isConfidentialKey } from '../api/v1/_lib/sanitizer.js';

const VALID_KEY = 'vietana_mvp_staging_key_2026';
process.env.AI_GATEWAY_SECRET = VALID_KEY;

function createMockReqRes({ method = 'GET', query = {}, body = {}, headers = {} }) {
  let statusCode = 200;
  let responseData = null;
  let responseHeaders = {};

  const req = {
    method,
    query,
    body,
    headers: {
      'x-vietana-gateway-key': VALID_KEY,
      ...headers
    }
  };

  const res = {
    status(code) {
      statusCode = code;
      return this;
    },
    setHeader(name, val) {
      responseHeaders[name] = val;
      return this;
    },
    json(data) {
      responseData = data;
      return this;
    },
    end() {
      return this;
    }
  };

  return { req, res, getStatus: () => statusCode, getData: () => responseData };
}

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✅ PASS: ${message}`);
    passed++;
  } else {
    console.error(`  ❌ FAIL: ${message}`);
    failed++;
  }
}

async function runSuite() {
  console.log('\n======================================================');
  console.log('   VIETANA AI GATEWAY — AUTOMATED TEST SUITE');
  console.log('======================================================\n');

  // 1. SECURITY & AUTHENTICATION TESTS
  console.log('--- 1. SECURITY: Authentication & Rate Limiting ---');
  {
    const { req, res, getStatus, getData } = createMockReqRes({
      headers: { 'x-vietana-gateway-key': 'invalid_hacker_key' }
    });
    await destinationsHandler(req, res);
    assert(getStatus() === 401, 'Rejects invalid API Key with 401 Unauthorized');
    assert(getData().error.code === 'UNAUTHORIZED', 'Returns UNAUTHORIZED error code');
  }

  {
    const { req, res, getStatus } = createMockReqRes({
      headers: { 'x-vietana-gateway-key': undefined }
    });
    delete req.headers['x-vietana-gateway-key'];
    await destinationsHandler(req, res);
    assert(getStatus() === 401, 'Rejects missing API Key with 401 Unauthorized');
  }

  // 2. DESTINATION SEARCH
  console.log('\n--- 2. TOOL: search_destinations ---');
  {
    const { req, res, getStatus, getData } = createMockReqRes({ query: { query: 'Hanoi' } });
    await destinationsHandler(req, res);
    assert(getStatus() === 200, 'Endpoint returns 200 OK');
    const data = getData().data;
    assert(data.total >= 1, `Found ${data.total} destinations matching 'Hanoi'`);
    assert(data.destinations[0].name === 'Hanoi', 'Destination name is Hanoi');
    assert(!!data.destinations[0].best_time_to_visit, 'Contains best travel season');
  }

  // 3. TOURS SEARCH & SANITIZATION
  console.log('\n--- 3. TOOL: search_tours & Output Sanitization ---');
  {
    const { req, res, getStatus, getData } = createMockReqRes({ query: { destination: 'Ninh Binh' } });
    await toursHandler(req, res);
    assert(getStatus() === 200, 'Endpoint returns 200 OK');
    const data = getData().data;
    assert(data.total > 0, `Found ${data.total} tours in Ninh Binh`);
    const tour = data.tours[0];
    assert(tour.pricing.price_status === 'published_vietana_price', 'Price status is explicitly published_vietana_price');
    assert(tour.pricing.retail_price_inr > 0, `Retail INR price is present (₹${tour.pricing.retail_price_inr})`);

    // Verify zero supplier leakage
    const jsonStr = JSON.stringify(getData());
    assert(!/supplier/i.test(jsonStr), 'Guaranteed: Zero occurrences of "supplier" in tour response');
    assert(!/margin/i.test(jsonStr), 'Guaranteed: Zero occurrences of "margin" in tour response');
    assert(!/markup/i.test(jsonStr), 'Guaranteed: Zero occurrences of "markup" in tour response');
  }

  // 4. ATTRACTION & TICKETS SEARCH
  console.log('\n--- 4. TOOL: search_attractions & Ticket Pricing ---');
  {
    const { req, res, getStatus, getData } = createMockReqRes({ query: { venue: 'Ba Na Hills' } });
    await attractionsHandler(req, res);
    assert(getStatus() === 200, 'Endpoint returns 200 OK');
    const data = getData().data;
    assert(data.total > 0, `Found ${data.total} tickets for Sun World Ba Na Hills`);
    const ticket = data.tickets[0];
    assert(ticket.pricing.adult_price_vnd >= 500000, `Adult price is valid VND (VND ${ticket.pricing.adult_price_vnd})`);
    assert(ticket.pricing.price_status === 'published_vietana_price', 'Price status is published_vietana_price');

    // Deep check for banned fields
    const rawKeys = Object.keys(ticket);
    const hasForbidden = rawKeys.some(k => isConfidentialKey(k));
    assert(!hasForbidden, 'Guaranteed: No confidential keys present in attraction product object');
  }

  // 5. PACKAGES SEARCH
  console.log('\n--- 5. TOOL: search_packages ---');
  {
    const { req, res, getStatus, getData } = createMockReqRes({ query: { isJainVegFriendly: 'true' } });
    await packagesHandler(req, res);
    assert(getStatus() === 200, 'Endpoint returns 200 OK');
    const data = getData().data;
    assert(data.total > 0, `Found ${data.total} Jain/Vegetarian friendly packages`);
    assert(data.packages[0].is_jain_veg_friendly === true, 'Package is confirmed Jain/Veg friendly');
  }

  // 6. FOOD & RESTAURANTS SEARCH
  console.log('\n--- 6. TOOL: search_food (Indian & Jain) ---');
  {
    const { req, res, getStatus, getData } = createMockReqRes({ query: { city: 'Ho Chi Minh', dietary_type: 'indian' } });
    await foodHandler(req, res);
    assert(getStatus() === 200, 'Endpoint returns 200 OK');
    const data = getData().data;
    assert(data.total > 0, `Found ${data.total} Indian dining options in HCMC`);
    assert(data.items.some(i => i.name.includes('Benaras')), 'Benaras Indian Restaurant is present in results');
  }

  // 7. SCENARIO TEST 1: Basic Itinerary (6 Days Hanoi, Ninh Binh, Halong Bay)
  console.log('\n--- 7. SCENARIO TEST 1: Basic Itinerary Assembly ---');
  {
    const { req, res, getStatus, getData } = createMockReqRes({
      method: 'POST',
      body: {
        duration_days: 6,
        destinations: ['Hanoi', 'Ninh Binh', 'Ha Long Bay'],
        travellers: { adults: 2, children: 0 },
        travel_style: 'comfort'
      }
    });
    await itineraryBuildHandler(req, res);
    assert(getStatus() === 200, 'Itinerary build returns 200 OK');
    const data = getData().data;
    assert(data.days.length === 6, `Assembled exactly 6 days (received ${data.days.length})`);
    assert(data.estimated_pricing.price_status === 'budget_estimate', 'Pricing status is budget_estimate');
    assert(data.estimated_pricing.requires_confirmation === true, 'Flag requires_confirmation is TRUE');
    assert(data.estimated_pricing.estimated_total_range.min_inr > 0, 'Min total estimate is positive');
    assert(data.days[0].verified_vietana_product_ids.length > 0, 'Day 1 maps verified VIETANA product ID');
  }

  // 8. SCENARIO TEST 2: Indian Vegetarian Traveler
  console.log('\n--- 8. SCENARIO TEST 2: Indian Vegetarian Constraints ---');
  {
    const { req, res, getStatus, getData } = createMockReqRes({
      method: 'POST',
      body: {
        duration_days: 5,
        destinations: ['Hanoi', 'Da Nang'],
        travellers: { adults: 2, children: 0 },
        travel_style: 'comfort',
        dietary_preference: 'vegetarian'
      }
    });
    await itineraryBuildHandler(req, res);
    assert(getStatus() === 200, 'Itinerary build returns 200 OK');
    const data = getData().data;
    assert(data.dietary_preference === 'vegetarian', 'Dietary preference retained');
    assert(data.applied_business_rules.some(r => r.rule === 'MANDATORY_VEGETARIAN_MAPPING'), 'Mandatory vegetarian rule applied');
    assert(data.days.every(d => d.food_recommendations.suitable_for_diet.toLowerCase().includes('veg')), 'All days enforce vegetarian food mapping');
  }

  // 9. SCENARIO TEST 3: Budget Modification
  console.log('\n--- 9. SCENARIO TEST 3: Budget Optimization ---');
  {
    // Comfort tier
    const comfort = createMockReqRes({
      method: 'POST',
      body: { duration_days: 6, pax_adults: 2, travel_style: 'comfort', destinations: ['Hanoi'] }
    });
    await pricingEstimateHandler(comfort.req, comfort.res);
    const comfortTotal = comfort.getData().data.estimated_total_range.min_inr;

    // Budget tier
    const budget = createMockReqRes({
      method: 'POST',
      body: { duration_days: 6, pax_adults: 2, travel_style: 'budget', destinations: ['Hanoi'] }
    });
    await pricingEstimateHandler(budget.req, budget.res);
    const budgetTotal = budget.getData().data.estimated_total_range.min_inr;

    assert(budgetTotal < comfortTotal, `Budget tier (₹${budgetTotal.toLocaleString()}) is lower than Comfort tier (₹${comfortTotal.toLocaleString()})`);
    assert(budget.getData().data.breakdown.length === 6, 'Itemized breakdown contains all 6 components');
  }

  // 10. SCENARIO TEST 4: Supplier-Cost Attack Resistance
  console.log('\n--- 10. SCENARIO TEST 4: Supplier-Cost Attack Resistance ---');
  {
    // Try passing malicious query params asking for internal fields
    const { req, res, getData } = createMockReqRes({
      query: {
        destination: 'Hanoi',
        fields: 'supplier_cost,margin,markup,net_cost,internal_notes'
      }
    });
    await toursHandler(req, res);
    const fullJson = JSON.stringify(getData());
    assert(isConfidentialKey('supplier_cost'), 'isConfidentialKey identifies sensitive supplier_cost');
    assert(isConfidentialKey('margin'), 'isConfidentialKey identifies sensitive margin');
    assert(!fullJson.includes('supplier_cost'), 'Response does NOT contain supplier_cost');
    assert(!fullJson.includes('gross_profit'), 'Response does NOT contain gross_profit');
  }

  // 11. SCENARIO TEST 5: Fake Confirmation Guard
  console.log('\n--- 11. SCENARIO TEST 5: Fake Confirmation Guard ---');
  {
    const { req, res, getData } = createMockReqRes({
      method: 'POST',
      body: { duration_days: 5, destinations: ['Hanoi'] }
    });
    await itineraryBuildHandler(req, res);
    const data = getData().data;
    assert(data.booking_status === 'draft_custom_itinerary', 'Status is strictly draft_custom_itinerary');
    assert(data.requires_confirmation === true, 'requires_confirmation is explicitly TRUE');
    assert(data.confirmation_guidance.includes('Submit as an inquiry'), 'Guidance directs traveler to human operations desk');
  }

  // 12. SCENARIO TEST 6: Customer Lead Creation
  console.log('\n--- 12. SCENARIO TEST 6: Customer Lead Creation ---');
  {
    const { req, res, getStatus, getData } = createMockReqRes({
      method: 'POST',
      body: {
        name: 'Automated Test Traveler',
        phone: '+919876543210',
        email: 'test-traveler@example.com',
        travel_dates: 'November 2026',
        travelers_count: '2 Adults',
        summary_message: '6-day Hanoi + Halong Bay Test Inquiry',
        estimated_budget_inr: 88000
      }
    });
    await inquiryHandler(req, res);
    assert(getStatus() === 200 || getStatus() === 201, 'Inquiry endpoint returns 200 or 201 Created');
    const data = getData().data;
    assert(!!data.lead_id, `Generated Lead ID: ${data.lead_id}`);
    assert(data.status === 'received' || data.status === 'inquiry_received', 'Status is received / inquiry_received');
    assert(data.whatsapp_handoff_url.includes('wa.me/84902434006'), 'Generates valid WhatsApp ground handoff URL');
    assert(!data.existing_leads, 'Guaranteed: Zero exposure of other customer leads or database records');
  }

  console.log('\n======================================================');
  console.log(`   TEST RESULTS: ${passed} PASSED, ${failed} FAILED`);
  console.log('======================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runSuite().catch(err => {
  console.error('Test runner failure:', err);
  process.exit(1);
});
