import React, { useEffect, useRef, useState } from 'react';
import type { Property } from '../../types/property';
import { useApp } from '../../context/AppContext';
import { homeName } from '../../lib/utils/homePresentation';
import { amenityCategories, configuredAmenityEndpoint, searchAmenities, type Amenity, type AmenityCategory } from '../../lib/services/amenities';

const control = 'rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-white';
const postcodeFor = (home: Property) => home.postcode || home.displayAddress.match(/\b[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}\b/i)?.[0] || '';

export const AreaAmenitiesPanel: React.FC<{ property: Property }> = ({ property }) => {
  const { currentHouses, listings } = useApp();
  const homes = [...currentHouses, ...listings];
  const [homeId, setHomeId] = useState(property.id);
  const selected = homes.find(home => home.id === homeId) || property;
  const [postcode, setPostcode] = useState(postcodeFor(selected));
  const [category, setCategory] = useState<AmenityCategory>('supermarkets');
  const [places, setPlaces] = useState<Amenity[] | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const sequence = useRef(0);
  useEffect(() => { setHomeId(property.id); }, [property.id]);
  useEffect(() => {
    sequence.current++; setPostcode(postcodeFor(selected)); setPlaces(null); setError(''); setLoading(false);
  }, [selected.id]);
  useEffect(() => () => { sequence.current++; }, []);
  if (!configuredAmenityEndpoint) return null;

  const reset = () => { sequence.current++; setPlaces(null); setError(''); setLoading(false); };
  const search = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!configuredAmenityEndpoint) return;
    const id = ++sequence.current;
    setLoading(true); setError(''); setPlaces(null);
    try {
      const result = await searchAmenities(configuredAmenityEndpoint, postcode, category);
      if (id === sequence.current) setPlaces(result);
    } catch (e) {
      if (id === sequence.current) setError(e instanceof Error ? e.message : 'Area search is unavailable.');
    } finally { if (id === sequence.current) setLoading(false); }
  };
  return <section className="space-y-3 rounded-xl border border-stone-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-850" aria-labelledby="amenities-title">
    <h2 id="amenities-title" className="text-lg font-bold">Explore the area</h2>
    <p className="text-sm text-slate-600 dark:text-slate-300">Find useful places around a postcode. Results are approximate, not a measure of walking distance or school admission areas.</p>
    <form onSubmit={search} className="flex flex-wrap items-end gap-3">
      <label className="grid gap-1 text-sm">Home
        <select className={control} value={homeId} onChange={e => setHomeId(e.target.value)}>
          {homes.map(home => <option key={home.id} value={home.id}>{homeName(home)}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-sm">Postcode
        <input className={control} value={postcode} onChange={e => { reset(); setPostcode(e.target.value); }} maxLength={10} required />
      </label>
      <label className="grid gap-1 text-sm">Places
        <select className={control} value={category} onChange={e => { reset(); setCategory(e.target.value as AmenityCategory); }}>
          {Object.entries(amenityCategories).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </label>
      <button type="submit" disabled={loading} className="rounded-lg bg-brand-700 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-800 disabled:opacity-60">{loading ? 'Searching…' : 'Find places'}</button>
    </form>
    <p className="text-xs text-slate-500 dark:text-slate-400">Searching sends the postcode and category to Treg and its search provider. No other home details are sent. Opening a result sends the search to Google Maps.</p>
    {error && <p role="status" className="text-sm text-red-700 dark:text-red-300">{error}</p>}
    {places && <div role="status" className="space-y-2">
      {!places.length && <p className="text-sm">No places found. Try a different category or postcode.</p>}
      {places.map((place, index) => <div key={place.name + place.address + index} className="rounded-lg border border-stone-200 p-3 dark:border-slate-700">
        <a className="font-semibold text-brand-700 underline dark:text-brand-300" target="_blank" rel="noopener noreferrer"
          href={'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent([place.name, place.address, postcode].filter(Boolean).join(' '))}>{place.name}</a>
        {place.address && <p className="text-sm text-slate-600 dark:text-slate-300">{place.address}</p>}
      </div>)}
      <p className="text-xs text-slate-500 dark:text-slate-400">Search results supplied through Treg. Check each place and its location before relying on it.</p>
    </div>}
  </section>;
};
