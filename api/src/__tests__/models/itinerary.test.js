import { describe, expect, it } from 'vitest';
import { Itinerary } from '../../models/itinerary.js';

const baseRow = {
  id: 'abc-123',
  user_id: 'user-1',
  title: 'Trip to Japan',
  description: 'An amazing trip',
  location_name: 'Tokyo',
  location_label: 'Tokyo, Japan',
  location_country_code: 'JP',
  latitude: 35.6895,
  longitude: 139.6917,
  start_date: new Date('2025-04-01'),
  end_date: new Date('2025-04-10'),
  total_days: 10,
  created_at: new Date('2025-01-01'),
  updated_at: new Date('2025-01-02'),
  photo_url: 'https://example.com/photo.jpg',
  photo_public_id: 'cloudinary-id-123',
  budget: 2000,
  number_of_people: 2,
  likes_count: 5,
  comments_count: 3,
  category: 'Adventure',
  currency: 'EUR',
};

describe('Itinerary model', () => {
  describe('fromDb()', () => {
    it('maps all database fields correctly', () => {
      const itinerary = Itinerary.fromDb(baseRow);

      expect(itinerary.id).toBe('abc-123');
      expect(itinerary.userId).toBe('user-1');
      expect(itinerary.title).toBe('Trip to Japan');
      expect(itinerary.description).toBe('An amazing trip');
      expect(itinerary.location).toEqual({
        name: 'Tokyo',
        countryCode: 'JP',
        label: 'Tokyo, Japan',
        lat: 35.6895,
        lon: 139.6917,
      });
      expect(itinerary.photoUrl).toBe('https://example.com/photo.jpg');
      expect(itinerary.photoPublicId).toBe('cloudinary-id-123');
      expect(itinerary.budget).toBe(2000);
      expect(itinerary.numberOfPeople).toBe(2);
      expect(itinerary.likesCount).toBe(5);
      expect(itinerary.commentsCount).toBe(3);
      expect(itinerary.currency).toBe('EUR');
    });

    it('lowercases the category', () => {
      const itinerary = Itinerary.fromDb(baseRow);
      expect(itinerary.category).toBe('adventure');
    });

    it('initializes places as empty array', () => {
      const itinerary = Itinerary.fromDb(baseRow);
      expect(itinerary.places).toEqual([]);
    });

    it('uses an on-brand placeholder image when photo_url is null, not an external host', () => {
      const itinerary = Itinerary.fromDb({ ...baseRow, photo_url: null });
      expect(itinerary.photoUrl).toMatch(/^data:image\/svg\+xml;base64,/);
    });

    // Regression: told apart from a photo only by its URL, the placeholder showed its logo
    // behind the trip's title and as a cover that could be changed or removed.
    it('tells whether the trip has a cover photo of its own or the placeholder', () => {
      expect(Itinerary.fromDb({ ...baseRow, photo_url: '' }).toDTO().hasPhoto).toBe(false);
      expect(Itinerary.fromDb({ ...baseRow, photo_url: 'https://res.cloudinary.com/x/cover.jpg' }).toDTO().hasPhoto).toBe(true);
    });
  });

  describe('addPlace()', () => {
    it('appends a place to the places array', () => {
      const itinerary = Itinerary.fromDb(baseRow);
      const place = { id: 'place-1', toDTO: () => ({ id: 'place-1' }) };

      itinerary.addPlace(place);

      expect(itinerary.places).toHaveLength(1);
      expect(itinerary.places[0]).toBe(place);
    });

    it('can add multiple places', () => {
      const itinerary = Itinerary.fromDb(baseRow);
      itinerary.addPlace({ id: 'p1', toDTO: () => ({}) });
      itinerary.addPlace({ id: 'p2', toDTO: () => ({}) });

      expect(itinerary.places).toHaveLength(2);
    });
  });

  describe('toDTO()', () => {
    // Postgres gives a DATE as local midnight: serialized as a timestamp, a
    // server east of Greenwich sent the day before ("2026-04-30T22:00:00Z"),
    // and every save from the edit form moved the trip back a day.
    it('sends the trip dates as the calendar days they are, whatever the server timezone', () => {
      const itinerary = Itinerary.fromDb({ ...baseRow, start_date: new Date(2026, 4, 1), end_date: new Date(2026, 4, 10) });

      expect(JSON.parse(JSON.stringify(itinerary.toDTO()))).toMatchObject({ startDate: '2026-05-01', endDate: '2026-05-10' });
    });

    it('sends an experience planned without a date by its days alone', () => {
      const itinerary = Itinerary.fromDb({ ...baseRow, source: 'experience', start_date: null, end_date: null, total_days: 5 });

      expect(itinerary.toDTO()).toMatchObject({ startDate: null, endDate: null, tripDates: null, tripTotalDays: 5 });
    });

    it('returns the expected shape', () => {
      const itinerary = Itinerary.fromDb(baseRow);
      const dto = itinerary.toDTO();

      expect(dto).toHaveProperty('id', 'abc-123');
      expect(dto).toHaveProperty('userId', 'user-1');
      expect(dto).toHaveProperty('title', 'Trip to Japan');
      expect(dto).toHaveProperty('location');
      expect(dto).toHaveProperty('places');
      expect(dto).toHaveProperty('tripTotalDays', 10);
      expect(dto).toHaveProperty('tripDates');
      expect(dto).toHaveProperty('budget', 2000);
      expect(dto).toHaveProperty('category', 'adventure');
    });

    it('maps places via their toDTO method', () => {
      const itinerary = Itinerary.fromDb(baseRow);
      const place = { toDTO: () => ({ id: 'place-1', name: 'Shibuya' }) };
      itinerary.addPlace(place);

      const dto = itinerary.toDTO();
      expect(dto.places).toEqual([{ id: 'place-1', name: 'Shibuya' }]);
    });
  });

  describe('toSimpleDTO()', () => {
    it('returns only the simplified fields', () => {
      const itinerary = Itinerary.fromDb(baseRow);
      const dto = itinerary.toSimpleDTO();

      expect(dto).toHaveProperty('id');
      expect(dto).toHaveProperty('title');
      expect(dto).toHaveProperty('photoUrl');
      expect(dto).toHaveProperty('likesCount');
      expect(dto).toHaveProperty('commentsCount');
      expect(dto).not.toHaveProperty('budget');
      expect(dto).not.toHaveProperty('currency');
    });
  });

  describe('kind of vehicle', () => {
    it('reads the kind of vehicle the trip was slept in, and none by default', () => {
      expect(Itinerary.fromDb({ ...baseRow, vehicle_type: 'car' }).vehicleType).toBe('car');
      expect(Itinerary.fromDb(baseRow).vehicleType).toBeNull();
    });

    it('shows it on the full trip and on the card of the list', () => {
      const itinerary = Itinerary.fromDb({ ...baseRow, vehicle_type: 'motorhome' });

      expect(itinerary.toDTO().vehicleType).toBe('motorhome');
      expect(itinerary.toSimpleDTO().vehicleType).toBe('motorhome');
    });
  });
});
