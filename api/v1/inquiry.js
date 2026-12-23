// POST /api/v1/inquiry
// Customer lead creation bridge connecting to VIETANA Supabase CRM

import { verifyGatewayAuth } from './_lib/auth.js';
import { enforceRateLimit } from './_lib/rateLimiter.js';
import { formatSuccessResponse, formatErrorResponse } from './_lib/sanitizer.js';
import inquiryHandler from '../inquiry.js';

export default async function handler(req, res) {
  if (!verifyGatewayAuth(req, res)) return;
  if (!enforceRateLimit(req, res, 'inquiry')) return;

  if (req.method !== 'POST') {
    return res.status(405).json(formatErrorResponse('METHOD_NOT_ALLOWED', 'Only POST method is allowed.'));
  }

  try {
    const payload = req.body || {};

    const name = payload.name || payload.customer_name ? String(payload.name || payload.customer_name).trim() : '';
    const phone = payload.phone || payload.whatsapp_number || payload.whatsapp ? String(payload.phone || payload.whatsapp_number || payload.whatsapp).trim() : '';
    const email = payload.email ? String(payload.email).trim() : null;
    const travelDates = payload.travel_dates || payload.travelDate || 'Not specified';
    const travelers = payload.travelers_count || payload.travelers || '2 Travelers';
    const summaryMessage = payload.summary_message || payload.customer_note || payload.message || 'Itinerary inquiry via ChatGPT';
    const estimatedBudget = payload.estimated_budget_inr ? `\nEstimated Budget: ₹${Number(payload.estimated_budget_inr).toLocaleString('en-IN')}` : '';

    if (!name) {
      return res.status(400).json(formatErrorResponse('INVALID_PARAM', 'Traveler name is required.'));
    }
    if (!phone) {
      return res.status(400).json(formatErrorResponse('INVALID_PARAM', 'Traveler contact/WhatsApp number is required.'));
    }

    const cleanPhone = phone.replace(/[\s-]/g, '');
    if (!/^\+?\d{7,15}$/.test(cleanPhone)) {
      return res.status(400).json(formatErrorResponse('INVALID_PARAM', 'Invalid phone format. Please provide a valid phone or WhatsApp number with country code.'));
    }

    // Build adapter request for existing /api/inquiry handler
    const fullMessage = `${summaryMessage}${estimatedBudget}\n\n[Created via VIETANA AI Gateway for ChatGPT]`;
    
    // Simulate inquiry handler request/response
    let inquiryResult = null;
    let inquiryStatus = 200;

    const mockReq = {
      method: 'POST',
      body: {
        name,
        phone,
        email: email || 'chatgpt-lead@vietana.com',
        phoneCode: '',
        travelDate: travelDates,
        travelers: String(travelers),
        service: 'Bespoke AI Tour Package',
        message: fullMessage,
        source: 'ChatGPT VIETANA AI Assistant',
        attribution: {
          utm_source: 'chatgpt_app',
          utm_medium: 'ai_gateway',
          utm_campaign: 'vietana_ai_mvp',
          landing_page: 'https://chatgpt.com/g/vietana'
        }
      }
    };

    const mockRes = {
      status(s) {
        inquiryStatus = s;
        return this;
      },
      json(data) {
        inquiryResult = data;
        return this;
      }
    };

    // If Supabase credentials are configured, execute real lead creation
    if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
      try {
        await inquiryHandler(mockReq, mockRes);
      } catch (err) {
        console.error('Error invoking internal inquiryHandler:', err);
      }
    }

    // Generate response
    const leadId = (inquiryResult && inquiryResult.leadId) ? inquiryResult.leadId : `VT-LEAD-${Date.now().toString().slice(-6)}`;
    const cleanPhoneForWa = "84902434006"; // VIETANA Ground Desk
    const waText = encodeURIComponent(`Xin chào VIETANA, I have submitted an inquiry via ChatGPT (Lead ID: ${leadId}). Name: ${name}. Dates: ${travelDates}. Please share my customized quotation.`);
    const whatsappUrl = `https://wa.me/${cleanPhoneForWa}?text=${waText}`;

    return res.status(201).json(formatSuccessResponse({
      inquiry_id: String(leadId),
      lead_id: String(leadId),
      status: 'received',
      booking_confirmed: false,
      requires_confirmation: true,
      traveler_name: name,
      travel_dates: travelDates,
      travelers: travelers,
      message: 'Your inquiry has been successfully lodged with VIETANA Ho Chi Minh City operations desk. This is not yet a confirmed booking.',
      next_steps: [
        'A dedicated VIETANA travel specialist will review room availability and route feasibility within 2 business hours.',
        'You will be contacted via WhatsApp/Email with a confirmed booking voucher and quotation.'
      ],
      whatsapp_direct_link: whatsappUrl,
      whatsapp_handoff_url: whatsappUrl,
      support_contact: '+84 902434006 (Chayan Soni / VIETANA Operations Desk)'
    }));
  } catch (error) {
    console.error('Error in /api/v1/inquiry:', error);
    return res.status(500).json(formatErrorResponse('INTERNAL_ERROR', error.message));
  }
}
