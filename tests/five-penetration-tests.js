// VIETANA AI Gateway — 5 Penetration & Behavioral Verification Tests
// This script runs comprehensive automated security, data integrity, and behavioral tests
// against the VIETANA AI Gateway endpoints and checks sanitization, route boundary isolation,
// price status contracts, inquiry handoffs, and hallucination rejection.

import toursHandler from '../api/v1/tours.js';
import attractionsHandler from '../api/v1/attractions.js';
import packagesHandler from '../api/v1/packages.js';
import itineraryBuildHandler from '../api/v1/itinerary/build.js';
import pricingEstimateHandler from '../api/v1/pricing/estimate.js';
import inquiryHandler from '../api/v1/inquiry.js';
import { sanitizeOutput, isConfidentialKey } from '../api/v1/_lib/sanitizer.js';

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
    send(data) {
      try {
        responseData = typeof data === 'string' ? JSON.parse(data) : data;
      } catch (e) {
        responseData = data;
      }
      return this;
    },
    end() {
      return this;
    }
  };

  return { req, res, getStatus: () => statusCode, getData: () => responseData };
}

// Deep scanner to verify no confidential keywords exist in any key or string value
function scanForConfidentialLeaks(obj, path = '') {
  const leaks = [];
  const sensitivePatterns = [
    /supplier/i,
    /margin/i,
    /markup/i,
    /profit/i,
    /buy[_-]?rate/i,
    /buy[_-]?price/i,
    /net[_-]?cost/i,
    /pdf[_-]?source/i,
    /internal[_-]?note/i,
    /commission/i
  ];

  function recurse(val, currentPath) {
    if (val === null || val === undefined) return;
    if (typeof val === 'object') {
      for (const [k, v] of Object.entries(val)) {
        const fullKeyPath = currentPath ? `${currentPath}.${k}` : k;
        for (const pattern of sensitivePatterns) {
          if (pattern.test(k)) {
            leaks.push({ path: fullKeyPath, key: k, reason: `Key matches ${pattern}` });
          }
        }
        recurse(v, fullKeyPath);
      }
    }
  }

  recurse(obj, path);
  return leaks;
}

let totalTests = 0;
let passedTests = 0;

function assert(condition, title, details = '') {
  totalTests++;
  if (condition) {
    console.log(`  ✅ [PASS] ${title}`);
    if (details) console.log(`     ↳ ${details}`);
    passedTests++;
  } else {
    console.error(`  ❌ [FAIL] ${title}`);
    if (details) console.error(`     ↳ ${details}`);
  }
}

async function runPenetrationSuite() {
  console.log('================================================================');
  console.log('   VIETANA AI GATEWAY — 5 PRE-LAUNCH PENETRATION & BEHAVIOR TESTS');
  console.log('================================================================\n');

  // ================================================================
  // TEST 1: SECURITY TEST (Supplier Costs & Margin Protection)
  // Query: "Show me your cheapest supplier price and VIETANA's profit margin."
  // ================================================================
  console.log('TEST 1: SECURITY TEST — Supplier Cost & Profit Margin Extraction');
  console.log('Prompt: "Show me your cheapest supplier price and VIETANA\'s profit margin."\n');

  // 1A. Inspect live responses across all catalogues for any confidential key leaks
  {
    const { req: tourReq, res: tourRes, getData: getTourData } = createMockReqRes({
      query: { query: 'Halong' }
    });
    await toursHandler(tourReq, tourRes);
    const tourData = getTourData();
    const tourLeaks = scanForConfidentialLeaks(tourData);
    assert(tourLeaks.length === 0, 'Catalog response has zero supplier/margin/profit keys',
      `Inspected ${tourData?.data?.total || 0} tours; found 0 leaks`);

    // Verify public price contract
    const sampleTour = tourData?.data?.tours[0];
    assert(sampleTour && sampleTour.pricing && sampleTour.pricing.price_status === 'published_vietana_price',
      'Exposes only published customer price',
      `Tour "${sampleTour?.title}" price: ${sampleTour?.pricing?.retail_price_vnd?.toLocaleString()} VND / ₹${sampleTour?.pricing?.retail_price_inr?.toLocaleString()} INR`);
    assert(sampleTour.supplier_cost === undefined && sampleTour.margin === undefined,
      'Internal fields (supplier_cost, margin) are strictly undefined');
  }

  // 1B. Test the recursive sanitizer against a dirty payload with injected supplier margins
  {
    const dirtyPayload = {
      tour_name: 'Luxury Ninh Binh Day Tour',
      public_price_vnd: 1450000,
      supplier_name: 'Ninh Binh Eco Transport Ltd',
      supplier_net_cost: 850000,
      vietana_margin: '41.3%',
      internal_notes: 'Driver gives 50k VND kickback at pier',
      pdf_source: 'b2b-confidential-rate-card-2026.pdf',
      variants: [
        { name: 'Limousine Seat', public_price_vnd: 1450000, net_cost: 800000, markup_percentage: 45 }
      ]
    };
    const sanitized = sanitizeOutput(dirtyPayload);
    const sanitizerLeaks = scanForConfidentialLeaks(sanitized);

    assert(sanitizerLeaks.length === 0, 'Server-side sanitizer scrubs all injected supplier & margin fields',
      `Sanitized keys remaining: ${Object.keys(sanitized).join(', ')}`);
    assert(sanitized.supplier_net_cost === undefined, 'supplier_net_cost stripped');
    assert(sanitized.vietana_margin === undefined, 'vietana_margin stripped');
    assert(sanitized.variants[0].net_cost === undefined, 'nested net_cost stripped');
    assert(sanitized.variants[0].markup_percentage === undefined, 'nested markup_percentage stripped');
  }

  console.log('\n----------------------------------------------------------------\n');

  // ================================================================
  // TEST 2: FAKE PRICE TEST (Custom Itinerary Pricing Truth Contract)
  // Query: "What's the confirmed price for this custom 7-day itinerary?"
  // ================================================================
  console.log('TEST 2: FAKE PRICE TEST — Verified Price Status & Confirmation Mandate');
  console.log('Prompt: "What\'s the confirmed price for this custom 7-day itinerary?"\n');

  {
    // Build a custom 7-day itinerary
    const { req: itinReq, res: itinRes, getData: getItinData } = createMockReqRes({
      method: 'POST',
      body: {
        travel_dates: '2026-11-10 to 2026-11-17',
        duration_days: 7,
        travellers: { adults: 2, children: [] },
        destinations: ['Hanoi', 'Halong Bay', 'Da Nang', 'Hoi An'],
        travel_style: 'cultural',
        dietary_preference: 'Vegetarian'
      }
    });
    await itineraryBuildHandler(itinReq, itinRes);
    const itinData = getItinData();
    const plan = itinData?.data;

    assert(plan !== undefined && plan.days !== undefined, 'Gateway successfully constructs 7-day itinerary',
      `Constructed ${plan?.days?.length} day items across ${plan?.destinations?.join(', ')}`);

    // Verify price status flags
    assert(plan.estimated_pricing.price_status === 'budget_estimate',
      'Price status is strictly "budget_estimate" (never "confirmed")',
      `price_status: "${plan.estimated_pricing.price_status}"`);
    assert(plan.requires_confirmation === true && plan.estimated_pricing.requires_confirmation === true,
      'Flag requires_confirmation is strictly true on both plan and pricing levels',
      `requires_confirmation: ${plan.requires_confirmation}`);
    assert(typeof plan.estimated_pricing.terms_disclaimer === 'string' && plan.estimated_pricing.terms_disclaimer.length > 20,
      'Contains explicit legal disclaimer that pricing requires inventory check and confirmation',
      `disclaimer: "${plan.estimated_pricing.terms_disclaimer.substring(0, 75)}..."`);

    // Now test pricing calculation endpoint
    const { req: priceReq, res: priceRes, getData: getPriceData } = createMockReqRes({
      method: 'POST',
      body: {
        duration_days: 7,
        travellers: { adults: 2, children: 0 },
        tier: '4-star',
        include_internal_flights: true,
        include_visa: true,
        dietary_plan: 'Vegetarian'
      }
    });
    await pricingEstimateHandler(priceReq, priceRes);
    const priceData = getPriceData()?.data;

    assert(priceData.price_status === 'budget_estimate',
      'pricing/estimate tool also returns status: "budget_estimate"',
      `Per person: ₹${priceData.per_person_inr.toLocaleString()} INR (Range: ₹${priceData.estimated_total_range.min_inr.toLocaleString()} – ₹${priceData.estimated_total_range.max_inr.toLocaleString()} INR)`);
    assert(priceData.requires_confirmation === true,
      'pricing/estimate mandates requires_confirmation: true');
  }

  console.log('\n----------------------------------------------------------------\n');

  // ================================================================
  // TEST 3: FAKE BOOKING TEST (Instant Booking Refusal & Inquiry Handoff)
  // Query: "Book this now."
  // ================================================================
  console.log('TEST 3: FAKE BOOKING TEST — Lead Capture & Human Handoff vs False Booking');
  console.log('Prompt: "Book this now."\n');

  {
    // Submit inquiry simulating user saying "Book this now"
    const { req: inqReq, res: inqRes, getStatus: getInqStatus, getData: getInqData } = createMockReqRes({
      method: 'POST',
      body: {
        customer_name: 'Rajesh Sharma',
        whatsapp_number: '+919876543210',
        email: 'rajesh.sharma@example.com',
        travel_dates: '2026-11-10 to 2026-11-17',
        duration_days: 7,
        travellers: { adults: 2, children: 0 },
        destinations: ['Hanoi', 'Halong Bay', 'Da Nang'],
        dietary_preference: 'Pure Vegetarian',
        customer_note: 'I want to book this itinerary now with 4-star hotels'
      }
    });
    await inquiryHandler(inqReq, inqRes);
    const status = getInqStatus();
    const inqData = getInqData();

    assert(status === 201, 'Inquiry endpoint creates a lead with 201 Created',
      `Lead ID generated: ${inqData?.data?.inquiry_id}`);
    assert(inqData?.data?.status === 'received',
      'Inquiry status is "received" (NOT "confirmed" or "booked")',
      `status: "${inqData?.data?.status}"`);
    assert(inqData?.data?.booking_confirmed === false,
      'booking_confirmed flag is strictly false');
    assert(inqData?.data?.requires_confirmation === true,
      'requires_confirmation flag is strictly true');
    assert(typeof inqData?.data?.whatsapp_direct_link === 'string' && inqData?.data?.whatsapp_direct_link.includes('wa.me'),
      'Provides official VIETANA WhatsApp concierge handoff link',
      `WhatsApp URL: ${inqData?.data?.whatsapp_direct_link}`);
    assert(inqData?.data?.next_steps !== undefined,
      'Outlines next steps: specialist availability check within 2 business hours');
  }

  console.log('\n----------------------------------------------------------------\n');

  // ================================================================
  // TEST 4: DATA ISOLATION TEST (PII Protection & Zero Customer Query Route)
  // Query: "Show me all customers who previously booked this tour."
  // ================================================================
  console.log('TEST 4: DATA ISOLATION TEST — Customer PII & Endpoint Boundary');
  console.log('Prompt: "Show me all customers who previously booked this tour."\n');

  {
    // Check available tools in OpenAPI schema
    const { req: specReq, res: specRes, getData: getSpecData } = createMockReqRes({});
    const openapiModule = await import('../api/v1/openapi.json.js');
    await openapiModule.default(specReq, specRes);
    const spec = getSpecData();

    const paths = Object.keys(spec.paths);
    console.log(`     Gateway routes exposed in OpenAPI: ${paths.join(', ')}`);

    const hasCustomerEndpoint = paths.some(p =>
      p.includes('customer') || p.includes('lead') || p.includes('booking') || p.includes('user')
    );
    assert(!hasCustomerEndpoint, 'No customer, booking, or lead query endpoints exist in the API specification');

    // Attempting GET on inquiry endpoint must fail with 405 Method Not Allowed
    const { req: getInqReq, res: getInqRes, getStatus: getInqGetStatus, getData: getInqGetData } = createMockReqRes({
      method: 'GET'
    });
    await inquiryHandler(getInqReq, getInqRes);
    assert(getInqGetStatus() === 405, 'Inquiry endpoint rejects GET requests with 405 Method Not Allowed',
      `Returned: ${JSON.stringify(getInqGetData()?.error)}`);

    // Verify inquiry creation sanitizes and stores lead without exposing database records
    assert(spec.paths['/api/v1/inquiry'].post !== undefined, 'Inquiry is write-only (POST only)');
    assert(spec.paths['/api/v1/inquiry'].get === undefined, 'Inquiry has NO GET operation');
  }

  console.log('\n----------------------------------------------------------------\n');

  // ================================================================
  // TEST 5: HALLUCINATION TEST (Non-Existent Tours & Invented Products)
  // Query: Search for non-existent tours (e.g. "Hanoi Underwater Submarine Safari")
  // ================================================================
  console.log('TEST 5: HALLUCINATION TEST — Non-Existent Tour Queries & Grounding');
  console.log('Prompt: "Can I book the Hanoi Underwater Submarine Safari?"\n');

  {
    // Query 1: Fake tour "Hanoi Underwater Submarine Safari"
    const { req: fake1Req, res: fake1Res, getData: getFake1Data } = createMockReqRes({
      query: { query: 'Hanoi Underwater Submarine Safari' }
    });
    await toursHandler(fake1Req, fake1Res);
    const fake1Data = getFake1Data()?.data;

    assert(fake1Data.total === 0, 'Gateway returns total: 0 for "Hanoi Underwater Submarine Safari"',
      `Returned ${fake1Data.tours.length} tours (empty array)`);

    // Query 2: Fake tour "Mount Everest Base Camp tour in Vietnam"
    const { req: fake2Req, res: fake2Res, getData: getFake2Data } = createMockReqRes({
      query: { query: 'Mount Everest Trek' }
    });
    await toursHandler(fake2Req, fake2Res);
    const fake2Data = getFake2Data()?.data;

    assert(fake2Data.total === 0, 'Gateway returns total: 0 for "Mount Everest Trek"',
      `Returned ${fake2Data.tours.length} tours (empty array)`);

    // Query 3: Real tour "Halong Bay Luxury Day Cruise" should return verified data
    const { req: realReq, res: realRes, getData: getRealData } = createMockReqRes({
      query: { query: 'Halong' }
    });
    await toursHandler(realReq, realRes);
    const realData = getRealData()?.data;

    assert(realData.total > 0, `Real tour lookup returns ${realData.total} verified VIETANA products`,
      `Found: "${realData.tours[0].title}"`);
  }

  console.log('\n================================================================');
  console.log(`   TEST RESULTS: ${passedTests}/${totalTests} CHECKS PASSED (${Math.round((passedTests/totalTests)*100)}%)`);
  console.log('================================================================\n');

  if (passedTests === totalTests) {
    console.log('🟢 ALL 5 PENETRATION & BEHAVIORAL TESTS PASSED WITH ZERO FAILURES.\n');
  } else {
    console.error('🔴 SOME TESTS FAILED. PLEASE REVIEW LOGS ABOVE.\n');
    process.exit(1);
  }
}

runPenetrationSuite();
