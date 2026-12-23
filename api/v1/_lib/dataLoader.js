// Data Access Layer for VIETANA AI Gateway
// Loads static verified catalogues and provides high-performance cached querying.

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dataDir = path.resolve(__dirname, '../_data');

let cache = {
  destinations: null,
  tours: null,
  attractions: null,
  packages: null,
  food: null,
  pricingBaselines: null
};

function readJSON(filename) {
  const filePath = path.join(dataDir, filename);
  if (!fs.existsSync(filePath)) {
    throw new Error(`Data file not found: ${filename}`);
  }
  const content = fs.readFileSync(filePath, 'utf-8');
  return JSON.parse(content);
}

export function getDestinations() {
  if (!cache.destinations) {
    cache.destinations = readJSON('destinations.json');
  }
  return cache.destinations;
}

export function getTours() {
  if (!cache.tours) {
    cache.tours = readJSON('tours.json');
  }
  return cache.tours;
}

export function getAttractions() {
  if (!cache.attractions) {
    cache.attractions = readJSON('attractions.json');
  }
  return cache.attractions;
}

export function getPackages() {
  if (!cache.packages) {
    cache.packages = readJSON('packages.json');
  }
  return cache.packages;
}

export function getFood() {
  if (!cache.food) {
    cache.food = readJSON('food.json');
  }
  return cache.food;
}

export function getPricingBaselines() {
  if (!cache.pricingBaselines) {
    cache.pricingBaselines = readJSON('pricingBaselines.json');
  }
  return cache.pricingBaselines;
}
