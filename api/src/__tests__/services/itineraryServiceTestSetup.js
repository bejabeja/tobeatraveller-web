import { vi } from 'vitest';
import { ItineraryService } from '../../services/itineraryService.js';

export const makePlace = (id, orderIndex = 0) => ({
  id,
  orderIndex,
  infoPlace: { lat: 40.0, lon: -3.0 },
  toDTO: () => ({ id }),
});

export const makeItinerary = (overrides = {}) => ({
  id: 'itin-1',
  userId: 'user-1',
  isPublic: true,
  title: 'My trip',
  photoUrl: 'https://example.com/photo.jpg',
  photoPublicId: 'public-id-123',
  places: [],
  images: [],
  addPlace: vi.fn(),
  addImage: vi.fn(),
  toDTO: vi.fn(() => ({ id: 'itin-1', title: 'My trip', places: [] })),
  ...overrides,
});

// The service with every repository and service it needs as hand-made mocks, as each test file starts from.
export const buildItineraryServiceWithMocks = () => {
  const itinerariesRepository = {
    findById: vi.fn(),
    findCopyId: vi.fn().mockResolvedValue(null),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    linkPlace: vi.fn(),
    unlinkPlace: vi.fn(),
    updatePlaceOrder: vi.fn(),
    linkImage: vi.fn(),
    unlinkImage: vi.fn(),
    getImagesByItineraryId: vi.fn().mockResolvedValue([]),
    getTotalByUserId: vi.fn(),
  };
  const placesRepository = {
    getPlacesByItineraryId: vi.fn().mockResolvedValue([]),
    findByPlaceAttributes: vi.fn(),
    insertPlace: vi.fn(),
    updatePlace: vi.fn(async (placeData) => ({ id: placeData.id })),
  };
  const userRepository = {};
  const cloudinaryService = {
    uploadImageFromBuffer: vi.fn(),
    deleteImage: vi.fn(),
  };
  const aiService = {
    generateTextPrompt: vi.fn(),
  };

  const service = new ItineraryService(
    itinerariesRepository,
    placesRepository,
    userRepository,
    cloudinaryService,
    aiService
  );
  return { service, itinerariesRepository, placesRepository, userRepository, cloudinaryService, aiService };
};
