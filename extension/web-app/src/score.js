/**
 * Weighted scoring formula, ported from backup/apartments-scraper/score.py
 *
 * score = 0.2*(1-norm_price) + 0.4*norm_rating + 0.2*norm_reviews + 0.2*(1-norm_distance)
 *
 * All metrics are min-max normalized across the full listing set.
 * Listings missing a field are scored without that component (weights re-proportioned).
 */

const WEIGHTS = { price: 0.2, rating: 0.4, reviews: 0.2, distance: 0.2 };
const INVERTED = new Set(['price', 'distance']); // lower value = better

export function scoreListings(listings) {
  if (listings.length < 2) {
    return listings.map((l) => ({ ...l, score: null }));
  }

  // Compute min/max per field, ignoring nulls and zeros
  const ranges = {};
  for (const field of Object.keys(WEIGHTS)) {
    const values = listings.map((l) => l[field]).filter((v) => v != null && v > 0);
    if (values.length < 2) { ranges[field] = null; continue; }
    const min = Math.min(...values);
    const max = Math.max(...values);
    ranges[field] = min === max ? null : { min, max };
  }

  return listings.map((listing) => {
    let weightSum = 0;
    let scoreSum = 0;

    for (const [field, weight] of Object.entries(WEIGHTS)) {
      const val = listing[field];
      const range = ranges[field];
      if (val == null || val <= 0 || range == null) continue;

      let norm = (val - range.min) / (range.max - range.min);
      if (INVERTED.has(field)) norm = 1 - norm;

      scoreSum += norm * weight;
      weightSum += weight;
    }

    return {
      ...listing,
      score: weightSum > 0 ? scoreSum / weightSum : null,
    };
  });
}
