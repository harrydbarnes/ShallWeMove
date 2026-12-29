import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { AreaAmenitiesPanel } from '../components/map/AreaAmenitiesPanel';
import type { Property } from '../types/property';

const lookup = vi.hoisted(() => vi.fn());
vi.mock('../lib/services/amenities', () => ({
  configuredAmenityEndpoint: 'https://example.workers.dev',
  amenityCategories: {supermarkets:'Supermarkets', parks:'Parks'},
  searchAmenities: lookup,
}));
const home = {id: 'sample', displayAddress:'Example road', postcode:'CM2 7AA'} as Property;
vi.mock('../context/AppContext', () => ({
  useApp: () => ({currentHouses: [], listings: [home]}),
}));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

it('requires a user search and shows results with a safe map link', async () => {
  lookup.mockResolvedValueOnce([{name: '<Example Park>', address: 'Example Road'}]);
  render(React.createElement(AreaAmenitiesPanel, {property: home}));
  expect(lookup).not.toHaveBeenCalled();
  expect(screen.getByText(/postcode and category to Treg/i)).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Places'), {target:{value:'parks'}});
  fireEvent.click(screen.getByRole('button', {name:'Find places'}));
  const result = await screen.findByRole('link', {name:'<Example Park>'});
  expect(result.getAttribute('href')).toMatch(/^https:\/\/www\.google\.com\/maps\/search/);
  expect(lookup).toHaveBeenCalledWith('https://example.workers.dev', 'CM2 7AA', 'parks');
});
