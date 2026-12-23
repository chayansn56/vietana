// VIETANA AI Gateway Authentication Middleware

export function verifyGatewayAuth(req, res) {
  // Allow OPTIONS pre-flight
  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-VIETANA-GATEWAY-KEY');
    res.status(200).end();
    return false;
  }

  // Set CORS headers for all responses
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-VIETANA-GATEWAY-KEY');

  const configuredKey = process.env.AI_GATEWAY_SECRET || process.env.VIETANA_GATEWAY_KEY;

  // Fail closed if server secret is not configured
  if (!configuredKey) {
    res.status(500).json({
      success: false,
      error: {
        code: 'SERVER_CONFIGURATION_ERROR',
        message: 'Gateway authentication secret is not configured on the server. Gateway fails closed.'
      }
    });
    return false;
  }
  
  // Extract key from X-VIETANA-GATEWAY-KEY header or Authorization: Bearer <key>
  const customHeaderKey = req.headers['x-vietana-gateway-key'];
  const authHeader = req.headers['authorization'] || '';
  const bearerKey = authHeader.startsWith('Bearer ') ? authHeader.substring(7).trim() : null;

  const providedKey = customHeaderKey || bearerKey;

  if (!providedKey || providedKey !== configuredKey) {
    res.status(401).json({
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Invalid or missing Gateway API Key. Provide valid key in X-VIETANA-GATEWAY-KEY or Authorization: Bearer <key>.'
      }
    });
    return false;
  }

  return true;
}
