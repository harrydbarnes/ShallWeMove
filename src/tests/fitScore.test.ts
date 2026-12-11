import { describe, it, expect } from 'vitest';
import { calculateFitScore, evaluateCriterion } from '../lib/scoring/fitScore';
import { generateAutoSuggestions } from '../lib/scoring/autoSuggestions';
import { SAMPLE_CURRENT_HOUSE } from '../lib/parser/sampleListings';
import { WantCriterion } from '../types/wants';
import fixtureVictorian from './fixtures/01-victorian-semi.json';
import fixtureApartment from './fixtures/02-modern-leasehold-flat.json';
import { parseListingInput } from '../lib/parser/index';

describe('Fit Score and Wants Evaluation Engine', () => {
  const propVictorian = parseListingInput(fixtureVictorian, 'sample').property;
  const propApartment = parseListingInput(fixtureApartment, 'sample').property;

  it('calculates weighted score accurately based on importance levels', () => {
    const wants: WantCriterion[] = [
      {
        id: 'w1',
        group: 'general',
        title: '3 Bedrooms',
        importance: 'must_have', // weight 5
        valueType: 'min_number',
        targetValue: 3,
        fieldKey: 'bedrooms',
      },
      {
        id: 'w2',
        group: 'general',
        title: 'South Facing Garden',
        importance: 'important', // weight 3
        valueType: 'enum',
        targetValue: 'south_or_west',
        fieldKey: 'gardenOrientation',
      },
      {
        id: 'w3',
        group: 'general',
        title: 'EV Charger',
        importance: 'nice_to_have', // weight 1
        valueType: 'boolean',
        targetValue: true,
        fieldKey: 'hasEvCharger',
      },
    ];

    // Bedrooms and garden are confirmed, EV charging is unconfirmed and excluded.
    const score = calculateFitScore(propVictorian, wants);
    expect(score.overallScore).toBe(100);
    expect(score.knownCount).toBe(2);
    expect(score.coveragePercent).toBe(89);
    expect(score.isDealBreakerHit).toBe(false);
    expect(score.mustHavesMetCount).toBe(1);
    expect(score.mustHavesTotalCount).toBe(1);
  });

  it('flags deal breakers and identifies triggered deal breakers', () => {
    const wants: WantCriterion[] = [
      {
        id: 'db1',
        group: 'general',
        title: 'Must have private garden',
        importance: 'deal_breaker',
        valueType: 'boolean',
        targetValue: true,
        fieldKey: 'hasGarden',
      },
      {
        id: 'db2',
        group: 'general',
        title: 'Must have at least 3 bedrooms',
        importance: 'deal_breaker',
        valueType: 'min_number',
        targetValue: 3,
        fieldKey: 'bedrooms',
      },
    ];

    // Apartment has no garden and only 2 bedrooms -> both deal breakers hit!
    const score = calculateFitScore(propApartment, wants);
    expect(score.isDealBreakerHit).toBe(true);
    expect(score.dealBreakersTriggered.length).toBe(2);
    expect(score.plainEnglishVerdict).toContain('Deal breaker triggered');
  });

  it('keeps unconfirmed features distinct from confirmed failures', () => {
    const criterion: WantCriterion = { id: 'garden', group: 'general', title: 'Garden', importance: 'must_have', valueType: 'boolean', targetValue: true, fieldKey: 'hasGarden' };
    const property = { ...propVictorian, hasGarden: false, gardenOrientation: 'unknown' as const };
    const result = calculateFitScore(property, [criterion]);
    expect(result.evaluations[0].status).toBe('unknown');
    expect(result.plainEnglishVerdict).toContain('Not enough confirmed');
    expect(result.knownCount).toBe(0);
    expect(result.coveragePercent).toBe(0);
  });

  it('uses actual feature text as evidence for a matching keyword', () => {
    const criterion: WantCriterion = { id: 'word', group: 'general', title: 'Office', importance: 'important', valueType: 'text_match', targetValue: 'office', fieldKey: 'customKeywords' };
    const property = { ...propVictorian, keyFeatures: ['Garden office'], descriptionText: 'A lovely home.' };
    expect(evaluateCriterion(criterion, property).evidence).toBe('Garden office');
  });

  it('excludes unknown priorities but counts confirmed failures and weights coverage', () => {
    const wants: WantCriterion[] = [
      { id: 'beds', group: 'general', title: 'Three bedrooms', importance: 'must_have', valueType: 'min_number', targetValue: 3, fieldKey: 'bedrooms' },
      { id: 'bath', group: 'general', title: 'Two bathrooms', importance: 'important', valueType: 'min_number', targetValue: 2, fieldKey: 'bathrooms' },
      { id: 'charger', group: 'general', title: 'EV charger', importance: 'nice_to_have', valueType: 'boolean', targetValue: true, fieldKey: 'hasEvCharger' },
    ];
    const property = { ...propVictorian, bedrooms: 3, bathrooms: 1, hasEvCharger: false };
    const score = calculateFitScore(property, wants);
    expect(score.evaluations.map((e) => e.status)).toEqual(['met', 'failed', 'unknown']);
    expect(score.overallScore).toBe(63); // 5 of 8 known weighted points
    expect(score.coveragePercent).toBe(89); // 8 of 9 possible weighted points
    expect(score.knownCount).toBe(2);
    expect(score.totalCount).toBe(3);
  });

  it('does not compare different sets of known priorities as a score delta', () => {
    const wants: WantCriterion[] = [
      { id: 'beds', group: 'general', title: 'Three bedrooms', importance: 'must_have', valueType: 'min_number', targetValue: 3, fieldKey: 'bedrooms' },
      { id: 'parking', group: 'general', title: 'Parking', importance: 'must_have', valueType: 'min_number', targetValue: 1, fieldKey: 'parkingSpaces' },
    ];
    const result = calculateFitScore(propVictorian, wants, SAMPLE_CURRENT_HOUSE);
    expect(result.scoreDelta).toBeUndefined();
  });

  it('recognises confirmed chain-free homes and an existing chain', () => {
    const criterion: WantCriterion = { id: 'chain', group: 'general', title: 'No onward chain', importance: 'important', valueType: 'boolean', targetValue: true, fieldKey: 'chainStatus' };
    expect(evaluateCriterion(criterion, { ...propVictorian, chainStatus: 'chain_free' }).status).toBe('met');
    expect(evaluateCriterion(criterion, { ...propVictorian, chainStatus: 'no_onward_chain' }).status).toBe('met');
    expect(evaluateCriterion(criterion, { ...propVictorian, chainStatus: 'chain_in_progress' }).status).toBe('failed');
    expect(evaluateCriterion(criterion, { ...propVictorian, chainStatus: 'unknown' }).status).toBe('unknown');
  });

  it('generates tailored auto-suggestions from current house profile', () => {
    const suggestions = generateAutoSuggestions(SAMPLE_CURRENT_HOUSE);

    expect(suggestions.length).toBeGreaterThanOrEqual(4);

    // Current house has 2 beds -> should suggest 3 beds
    const bedSuggestion = suggestions.find((s) => s.fieldKey === 'bedrooms');
    expect(bedSuggestion).toBeDefined();
    expect(bedSuggestion?.targetValue).toBe(3);

    // Current house has 0 parking spaces -> should suggest off-street parking
    const parkingSuggestion = suggestions.find((s) => s.fieldKey === 'parkingSpaces');
    expect(parkingSuggestion).toBeDefined();

    // Current house has north garden -> should suggest sunny garden
    const gardenSuggestion = suggestions.find((s) => s.fieldKey === 'gardenOrientation');
    expect(gardenSuggestion).toBeDefined();

    // Current house has EPC D -> should suggest EPC C or above
    const epcSuggestion = suggestions.find((s) => s.fieldKey === 'epcRating');
    expect(epcSuggestion).toBeDefined();
  });

  it('computes comparative score delta against baseline current house', () => {
    const wants: WantCriterion[] = [
      {
        id: 'w1',
        group: 'general',
        title: 'At least 3 bedrooms',
        importance: 'must_have',
        valueType: 'min_number',
        targetValue: 3,
        fieldKey: 'bedrooms',
      },
      {
        id: 'w2',
        group: 'general',
        title: 'Off-street parking',
        importance: 'must_have',
        valueType: 'min_number',
        targetValue: 2,
        fieldKey: 'parkingSpaces',
      },
    ];

    // Current house has 2 beds and one known parking space: neither target is met.
    // Victorian semi has 3 beds (5 pts) and 2 spaces (5 pts) -> 100
    const result = calculateFitScore(propVictorian, wants, { ...SAMPLE_CURRENT_HOUSE, parkingSpaces: 1 });
    expect(result.overallScore).toBe(100);
    expect(result.baselineScore).toBe(0);
    expect(result.scoreDelta).toBe(100);
    expect(result.plainEnglishVerdict).toContain('Substantial upgrade');
  });
});
