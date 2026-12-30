jest.mock('expo-image-picker', () => ({
  requestMediaLibraryPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  launchImageLibraryAsync: jest.fn(async () => ({ assets: [{ uri: 'file:///sagres.jpg' }] })),
}));
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) }));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key) => key, i18n: { language: 'es' } }) }));
jest.mock('@tobeatraveller/shared', () => ({
  ...jest.requireActual('../../../../shared/src/utils/constants/colors.js'),
  ...jest.requireActual('../../../../shared/src/utils/placeName.js'),
  ...jest.requireActual('../../../../shared/src/offline/pendingChanges.js'),
  createOutbox: jest.requireActual('../../../../shared/src/offline/outbox.js').createOutbox,
  executeChange: jest.fn(),
  lifeDiaryEntrySchema: jest.requireActual('../../../../shared/src/utils/schemasValidation.js').lifeDiaryEntrySchema,
  hasSomethingOnThePage: jest.requireActual('../../../../shared/src/utils/lifeDiaryPage.js').hasSomethingOnThePage,
  localCalendarDay: () => '2026-12-10',
  userFacingError: jest.requireActual('../../../../shared/src/utils/apiErrorMessages.js').userFacingError,
  isNetworkError: () => false,
  createRetryEntityId: jest.requireActual('../../../../shared/src/utils/retryEntityId.js').createRetryEntityId,
  createLifeDiaryEntry: jest.fn(),
  updateLifeDiaryEntry: jest.fn(),
  reverseGeocode: jest.fn(),
  searchDestinations: jest.fn(),
}));
jest.mock('../../utils/config', () => ({ GEOAPIFY_KEY: 'key' }));
jest.mock('../../hooks/useCurrentLocation', () => ({ useCurrentLocation: () => ({ getCurrentLocation: jest.fn(), getLocationIfPermitted: jest.fn(), loading: false }) }));
jest.mock('../../hooks/useDiscardGuard', () => ({ useDiscardGuard: () => jest.fn() }));
jest.mock('../../components/DateField', () => () => null);
jest.mock('../../components/UseCurrentLocationButton', () => ({ UseCurrentLocationButton: () => null }));
jest.mock('../../offline/outbox', () => ({ newEntityId: jest.fn(() => 'entry-1'), runOrQueue: jest.fn() }));

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { createLifeDiaryEntry } from '@tobeatraveller/shared';
import { newEntityId, runOrQueue } from '../../offline/outbox';
import LifeDiaryEntryFormScreen from '../../screens/lifeDiary/LifeDiaryEntryFormScreen';

const renderNewPage = () => render(
  <LifeDiaryEntryFormScreen navigation={{ goBack: jest.fn(), setOptions: jest.fn(), addListener: jest.fn(() => jest.fn()) }} route={{ params: {} }} />
);

beforeEach(() => jest.clearAllMocks());

// Regression: a page with nothing written was saved, and earned the "First page" badge;
// offline it would even wait in the queue to be refused once back online.
it('asks to write something or add a photo, and does not save an empty page', () => {
  renderNewPage();

  fireEvent.press(screen.getByText('common.save'));

  expect(screen.getByText('validation.diaryEntryEmpty')).toBeTruthy();
  expect(runOrQueue).not.toHaveBeenCalled();
});

it('saves a page with something written', async () => {
  renderNewPage();
  fireEvent.changeText(screen.getByPlaceholderText('lifeDiary.memoriesPlaceholder'), 'Una noche tranquila junto al lago');

  fireEvent.press(screen.getByText('common.save'));

  await waitFor(() => expect(runOrQueue).toHaveBeenCalled());
});

// Regression: the API's answer was shown as it came, untranslated (e.g. "validation.tooLong").
it('says in the person\'s language why the API refused the page', async () => {
  runOrQueue.mockRejectedValue(Object.assign(new Error('Bad Request'), { apiMessage: 'validation.tooLong' }));
  renderNewPage();
  fireEvent.changeText(screen.getByPlaceholderText('lifeDiary.memoriesPlaceholder'), 'Una noche tranquila junto al lago');

  fireEvent.press(screen.getByText('common.save'));

  expect(await screen.findByText('validation.tooLong')).toBeTruthy();
});

// Regression: the server had saved the entry but its answer was lost, and trying again made a second one.
it('sends an entry with photos again with the same id, so the API does not save it twice', async () => {
  newEntityId.mockReturnValueOnce('first-id').mockReturnValueOnce('second-id');
  createLifeDiaryEntry.mockRejectedValue(new Error('Timeout'));
  const append = jest.spyOn(FormData.prototype, 'append').mockImplementation(() => {});
  renderNewPage();
  await act(async () => { fireEvent.press(screen.getByText('itineraryForm.addMorePhotos')); });

  fireEvent.press(screen.getByText('common.save'));
  await waitFor(() => expect(createLifeDiaryEntry).toHaveBeenCalledTimes(1));
  fireEvent.press(await screen.findByText('common.save'));
  await waitFor(() => expect(createLifeDiaryEntry).toHaveBeenCalledTimes(2));

  const sentIds = append.mock.calls.filter(([field]) => field === 'entry').map(([, entry]) => JSON.parse(entry).id);
  append.mockRestore();
  expect(sentIds).toEqual(['first-id', 'first-id']);
});
