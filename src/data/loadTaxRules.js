import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Единый источник истины по налогам — data/tax-rules-2026.json.
// Грузим из файла, чтобы не дублировать ставки в коде.
const url = new URL('../../data/tax-rules-2026.json', import.meta.url);

let cached = null;

export function loadTaxRules() {
  if (!cached) {
    cached = JSON.parse(readFileSync(fileURLToPath(url), 'utf8'));
  }
  return cached;
}
