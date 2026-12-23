#!/usr/bin/env node
// VIETANA AI Travel Assistant — Model Context Protocol (MCP) Server
// Implements JSON-RPC 2.0 stdio interface for the MCP standard.
// Reuses verified VIETANA data, business logic, sanitizers, pricing engine, and itinerary assembler.

import readline from 'readline';
import { getDestinations, getTours, getAttractions, getPackages, getFood } from './_lib/dataLoader.js';
import { buildItinerary } from './_lib/itineraryAssembler.js';
import { calculateTripEstimate } from './_lib/pricing.js';
import { sanitizeOutput } from './_lib/sanitizer.js';

// Tool Definitions for MCP
const TOOLS = [
  {
    name: 'search_destinations',
    description: 'Search VIETANA destination catalogue for Vietnam cities, highlights, attractions, and optimal travel seasons.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Search keyword (e.g. "Hanoi", "Halong Bay", "Da Nang", "beaches")' },
        region: { type: 'string', description: 'Filter by region: "North Vietnam", "Central Vietnam", "South Vietnam"' }
      }
    }
  },
  {
    name: 'search_tours',
    description: 'Search verified VIETANA day tours, experiences, and cruise packages with official retail pricing.',
    inputSchema: {
      type: 'object',
      properties: {
        destination: { type: 'string', description: 'City/Region (e.g. "Hanoi", "Ha Long Bay", "Da Nang", "Hoi An", "Ho Chi Minh City")' },
        category: { type: 'string', description: 'Category: "City Tour", "Cruise", "Cultural", "Nature", "Adventure"' },
        duration: { type: 'string', description: 'Duration: "half_day", "full_day", "multi_day"' },
        dietary: { type: 'string', description: 'Dietary preference filter: "vegetarian", "jain", "any"' },
        format: { type: 'string', description: 'Format filter: "join_group", "private"' },
        query: { type: 'string', description: 'Keyword search' }
      }
    }
  },
  {
    name: 'search_attractions',
    description: 'Search official VIETANA entrance tickets, cable cars, theme parks, and passes.',
    inputSchema: {
      type: 'object',
      properties: {
        destination: { type: 'string', description: 'Destination city (e.g. "Da Nang", "Sapa", "Phu Quoc", "Nha Trang")' },
        category: { type: 'string', description: 'Category: "Theme Park", "Cable Car", "Cultural Site", "Entertainment"' },
        query: { type: 'string', description: 'Keyword search (e.g. "Ba Na Hills", "Fansipan")' }
      }
    }
  },
  {
    name: 'search_packages',
    description: 'Search curated multi-day Vietnam holiday packages (Family, Honeymoon, Highlights, Jain/Vegetarian friendly).',
    inputSchema: {
      type: 'object',
      properties: {
        destination: { type: 'string', description: 'Destination city or region' },
        travel_style: { type: 'string', description: 'Travel style: "honeymoon", "family", "luxury", "budget", "cultural"' },
        duration: { type: 'string', description: 'Duration filter (e.g. "5 days", "7 days")' },
        dietary: { type: 'string', description: 'Dietary suitability: "vegetarian", "jain", "any"' },
        query: { type: 'string', description: 'Keyword search' }
      }
    }
  },
  {
    name: 'search_food',
    description: 'Search verified Indian, pure vegetarian, and strict Jain restaurants across Vietnam.',
    inputSchema: {
      type: 'object',
      properties: {
        city: { type: 'string', description: 'City (e.g. "Hanoi", "Ho Chi Minh City", "Da Nang", "Hoi An")' },
        cuisine: { type: 'string', description: 'Cuisine type: "Indian", "Vietnamese Vegetarian", "Pure Vegetarian", "Jain"' },
        dietary: { type: 'string', description: 'Dietary filter: "jain", "pure_veg", "vegetarian"' },
        query: { type: 'string', description: 'Keyword search' }
      }
    }
  },
  {
    name: 'create_itinerary',
    description: 'Construct a day-by-day customized Vietnam travel itinerary using verified VIETANA products and business rules.',
    inputSchema: {
      type: 'object',
      required: ['duration_days'],
      properties: {
        duration_days: { type: 'number', description: 'Number of trip days (3 to 21)' },
        travellers: {
          type: 'object',
          properties: {
            adults: { type: 'number', default: 2 },
            children: { type: 'array', items: { type: 'number' }, description: 'Ages of traveling children' }
          }
        },
        destinations: { type: 'array', items: { type: 'string' }, description: 'Target cities (e.g. ["Hanoi", "Ha Long Bay", "Da Nang"])' },
        travel_style: { type: 'string', enum: ['budget', 'comfort', 'premium', 'luxury'], default: 'comfort' },
        dietary_preference: { type: 'string', enum: ['all', 'vegetarian', 'jain'], default: 'all' },
        interests: { type: 'array', items: { type: 'string' } },
        budget: { type: 'number', description: 'Total or per-person budget target in INR or USD' },
        pace: { type: 'string', enum: ['relaxed', 'balanced', 'fast_paced'], default: 'balanced' }
      }
    }
  },
  {
    name: 'calculate_trip_estimate',
    description: 'Calculate an itemized ballpark planning estimate in INR with components for flights, hotels, meals, and visas.',
    inputSchema: {
      type: 'object',
      properties: {
        duration_days: { type: 'number', default: 5 },
        pax_adults: { type: 'number', default: 2 },
        pax_children: { type: 'number', default: 0 },
        travel_style: { type: 'string', enum: ['budget', 'comfort', 'premium', 'luxury'], default: 'comfort' },
        destinations: { type: 'array', items: { type: 'string' }, default: ['Hanoi', 'Ha Long Bay'] },
        flight_type: { type: 'string', enum: ['round', 'oneway', 'none'], default: 'round' },
        visa_type: { type: 'string', enum: ['single', 'multiple', 'none'], default: 'single' },
        food_preference: { type: 'string', enum: ['all', 'vegetarian', 'jain'], default: 'all' }
      }
    }
  },
  {
    name: 'create_customer_inquiry',
    description: 'Create an official VIETANA booking inquiry and generate an instant WhatsApp Concierge handoff link.',
    inputSchema: {
      type: 'object',
      required: ['name', 'phone'],
      properties: {
        name: { type: 'string', description: 'Traveler full name' },
        phone: { type: 'string', description: 'Traveler WhatsApp/phone with international country code (e.g. "+919876543210")' },
        email: { type: 'string', description: 'Contact email' },
        travel_dates: { type: 'string', description: 'Travel dates or travel month' },
        travelers: { type: 'string', description: 'Number and composition of travelers' },
        summary_message: { type: 'string', description: 'Summary of agreed itinerary, hotels, or preferences' },
        estimated_budget_inr: { type: 'number', description: 'Agreed indicative budget estimate' }
      }
    }
  }
];

// Tool Execution Handlers
function handleToolCall(name, args = {}) {
  switch (name) {
    case 'search_destinations': {
      const all = getDestinations();
      let list = all;
      if (args.query && args.query.trim()) {
        const q = args.query.toLowerCase().trim();
        list = list.filter(d => 
          (d.name && d.name.toLowerCase().includes(q)) || 
          (d.description && d.description.toLowerCase().includes(q))
        );
      }
      if (args.season && args.season.trim()) {
        const s = args.season.toLowerCase().trim();
        list = list.filter(d => d.best_time_to_visit && d.best_time_to_visit.toLowerCase().includes(s));
      }
      return sanitizeOutput({
        total: list.length,
        destinations: list
      });
    }

    case 'search_tours': {
      const all = getTours();
      let list = all;
      if (args.query && args.query.trim()) {
        const q = args.query.toLowerCase().trim();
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
      if (args.destination && args.destination.trim() && args.destination.toUpperCase() !== 'ALL') {
        const d = args.destination.toLowerCase().trim();
        list = list.filter(t => 
          t.destination.toLowerCase().includes(d) ||
          (t.destinations && t.destinations.some(c => c.toLowerCase().includes(d)))
        );
      }
      if (args.category && args.category.trim() && args.category.toUpperCase() !== 'ALL') {
        const c = args.category.toLowerCase().trim();
        list = list.filter(t => t.category.toLowerCase().includes(c));
      }
      if (args.dietary && args.dietary.trim() && args.dietary.toUpperCase() !== 'ANY') {
        const diet = args.dietary.toLowerCase().trim();
        if (diet === 'jain') {
          list = list.filter(t => t.dietary?.jain_available);
        } else if (diet === 'vegetarian') {
          list = list.filter(t => t.dietary?.vegetarian_available || t.dietary?.pure_veg_available);
        }
      }
      return sanitizeOutput({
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
          inclusions: t.inclusions ? t.inclusions.slice(0, 5) : [],
          exclusions: t.exclusions ? t.exclusions.slice(0, 3) : []
        }))
      });
    }

    case 'search_attractions': {
      const all = getAttractions();
      let list = all;
      if (args.query && args.query.trim()) {
        const q = args.query.toLowerCase().trim();
        list = list.filter(a => 
          a.name.toLowerCase().includes(q) ||
          a.destination.toLowerCase().includes(q) ||
          a.description.toLowerCase().includes(q)
        );
      }
      if (args.destination && args.destination.trim() && args.destination.toUpperCase() !== 'ALL') {
        const d = args.destination.toLowerCase().trim();
        list = list.filter(a => a.destination.toLowerCase().includes(d));
      }
      return sanitizeOutput({
        total: list.length,
        attractions: list.map(a => ({
          id: a.id,
          name: a.name,
          destination: a.destination,
          category: a.category,
          pricing: a.pricing,
          operating_hours: a.operating_hours,
          highlights: a.highlights,
          inclusions: a.inclusions
        }))
      });
    }

    case 'search_packages': {
      const all = getPackages();
      let list = all;
      if (args.query && args.query.trim()) {
        const q = args.query.toLowerCase().trim();
        list = list.filter(p => 
          p.title.toLowerCase().includes(q) ||
          p.destination.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q)
        );
      }
      if (args.dietary && (args.dietary.toLowerCase() === 'vegetarian' || args.dietary.toLowerCase() === 'jain')) {
        list = list.filter(p => p.jain_friendly || p.vegetarian_friendly);
      }
      return sanitizeOutput({
        total: list.length,
        packages: list.map(p => ({
          id: p.id,
          title: p.title,
          destination: p.destination,
          duration: p.duration,
          style: p.style,
          pricing: p.pricing,
          jain_friendly: p.jain_friendly,
          vegetarian_friendly: p.vegetarian_friendly,
          highlights: p.highlights
        }))
      });
    }

    case 'search_food': {
      const all = getFood();
      let list = all;
      if (args.city && args.city.trim() && args.city.toUpperCase() !== 'ALL') {
        const c = args.city.toLowerCase().trim();
        list = list.filter(f => f.city.toLowerCase().includes(c));
      }
      if (args.dietary && args.dietary.trim() && args.dietary.toUpperCase() !== 'ANY') {
        const diet = args.dietary.toLowerCase().trim();
        if (diet === 'jain') {
          list = list.filter(f => f.jain_options);
        } else if (diet === 'pure_veg') {
          list = list.filter(f => f.pure_veg);
        }
      }
      return sanitizeOutput({
        total: list.length,
        restaurants: list
      });
    }

    case 'create_itinerary': {
      const durationDays = parseInt(args.duration_days) || 5;
      let travellers = args.travellers || { adults: 2, children: 0 };
      if (typeof travellers === 'number') travellers = { adults: travellers, children: 0 };

      const destinations = Array.isArray(args.destinations) && args.destinations.length > 0 
        ? args.destinations 
        : ['Hanoi', 'Ha Long Bay'];

      const travelStyle = ['budget', 'comfort', 'premium', 'luxury'].includes(args.travel_style)
        ? args.travel_style 
        : 'comfort';

      const dietaryPreference = ['vegetarian', 'jain'].includes(args.dietary_preference)
        ? args.dietary_preference 
        : 'all';

      const plan = buildItinerary({
        duration_days: durationDays,
        travellers,
        destinations,
        travel_style: travelStyle,
        dietary_preference: dietaryPreference,
        interests: args.interests || [],
        budget: args.budget || null,
        pace: args.pace || 'balanced'
      });

      return sanitizeOutput(plan);
    }

    case 'calculate_trip_estimate': {
      const estimate = calculateTripEstimate({
        duration_days: parseInt(args.duration_days || 5),
        pax_adults: parseInt(args.pax_adults || 2),
        pax_children: parseInt(args.pax_children || 0),
        travel_style: args.travel_style || 'comfort',
        destinations: Array.isArray(args.destinations) ? args.destinations : ['Hanoi', 'Ha Long Bay'],
        flight_type: args.flight_type || 'round',
        visa_type: args.visa_type || 'single',
        food_preference: args.food_preference || 'all'
      });
      return sanitizeOutput(estimate);
    }

    case 'create_customer_inquiry': {
      const name = (args.name || '').trim();
      const phone = (args.phone || '').trim();
      const travelDates = args.travel_dates || 'Not specified';
      const travelers = args.travelers || '2 Travelers';
      const leadId = `VT-LEAD-${Date.now().toString().slice(-6)}`;
      const cleanPhoneForWa = "84902434006"; // VIETANA Ground Desk
      const waText = encodeURIComponent(`Xin chào VIETANA, I have submitted an inquiry via AI Assistant (Lead ID: ${leadId}). Name: ${name}. Dates: ${travelDates}. Please share my customized quotation.`);
      const whatsappUrl = `https://wa.me/${cleanPhoneForWa}?text=${waText}`;

      return sanitizeOutput({
        inquiry_id: leadId,
        lead_id: leadId,
        status: 'received',
        booking_confirmed: false,
        requires_confirmation: true,
        traveler_name: name,
        travel_dates: travelDates,
        travelers: travelers,
        message: 'Your inquiry has been successfully lodged with VIETANA Ho Chi Minh City operations desk. This is an inquiry, not a finalized booking.',
        next_steps: [
          'A dedicated VIETANA travel specialist will review room availability and route feasibility within 2 business hours.',
          'You will be contacted via WhatsApp/Email with an official quotation.'
        ],
        whatsapp_direct_link: whatsappUrl,
        support_contact: '+84 902434006 (Chayan Soni / VIETANA Operations Desk)'
      });
    }

    default:
      throw new Error(`Tool "${name}" is not implemented.`);
  }
}

// JSON-RPC stdio Transport
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
  terminal: false
});

function sendResponse(id, result, error = null) {
  const response = {
    jsonrpc: '2.0',
    id
  };
  if (error) {
    response.error = error;
  } else {
    response.result = result;
  }
  process.stdout.write(JSON.stringify(response) + '\n');
}

rl.on('line', (line) => {
  if (!line || !line.trim()) return;

  let request;
  try {
    request = JSON.parse(line.trim());
  } catch (err) {
    sendResponse(null, null, { code: -32700, message: 'Parse error: invalid JSON' });
    return;
  }

  const { id, method, params } = request;

  // Handle Notifications (no ID)
  if (id === undefined || id === null) {
    if (method === 'notifications/initialized') {
      // Client handshake complete
    }
    return;
  }

  // Handle Requests
  switch (method) {
    case 'initialize': {
      sendResponse(id, {
        protocolVersion: '2024-11-05',
        capabilities: {
          tools: {}
        },
        serverInfo: {
          name: 'vietana-ai-gateway',
          version: '1.0.0'
        }
      });
      break;
    }

    case 'ping': {
      sendResponse(id, {});
      break;
    }

    case 'tools/list': {
      sendResponse(id, {
        tools: TOOLS
      });
      break;
    }

    case 'tools/call': {
      try {
        const { name, arguments: toolArgs } = params || {};
        if (!name) {
          sendResponse(id, null, { code: -32602, message: 'Missing tool name in params' });
          return;
        }

        const result = handleToolCall(name, toolArgs);
        sendResponse(id, {
          content: [
            {
              type: 'text',
              text: JSON.stringify(result, null, 2)
            }
          ]
        });
      } catch (toolError) {
        sendResponse(id, {
          isError: true,
          content: [
            {
              type: 'text',
              text: `Error executing tool "${params?.name}": ${toolError.message}`
            }
          ]
        });
      }
      break;
    }

    default: {
      sendResponse(id, null, { code: -32601, message: `Method "${method}" not found` });
      break;
    }
  }
});
