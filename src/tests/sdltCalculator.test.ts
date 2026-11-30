import { expect, it } from 'vitest';
import { calculateSdlt } from '../lib/finance/sdltCalculator';
import type { BuyerType } from '../types/finance';

it.each<[BuyerType, number, number]>([
  ['moving_home', 125000, 0],
  ['moving_home', 250000, 2500],
  ['moving_home', 295000, 4750],
  ['moving_home', 925000, 36250],
  ['moving_home', 1500000, 93750],
  ['first_time_buyer', 300000, 0],
  ['first_time_buyer', 500000, 10000],
  ['first_time_buyer', 500001, 15000],
  ['additional_property', 39999, 0],
  ['additional_property', 40000, 2000],
  ['additional_property', 300000, 20000],
])('%s at £%i costs £%i', (buyer, price, tax) => {
  expect(calculateSdlt(price, buyer).totalSdlt).toBe(tax);
});
