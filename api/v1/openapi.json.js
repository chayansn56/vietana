// GET /api/v1/openapi.json
// Serves dynamic OpenAPI 3.1 schema representation for AI clients and tooling

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Content-Type', 'application/json');

  const jsonPath = path.resolve(__dirname, '../../public/openapi.json');
  if (fs.existsSync(jsonPath)) {
    const content = fs.readFileSync(jsonPath, 'utf-8');
    return res.status(200).send(content);
  }

  // Fallback inline basic metadata
  return res.status(200).json({
    openapi: '3.1.0',
    info: {
      title: 'VIETANA AI Travel Gateway API',
      version: '1.0.0'
    },
    message: 'For full specification, visit /openapi.yaml'
  });
}
