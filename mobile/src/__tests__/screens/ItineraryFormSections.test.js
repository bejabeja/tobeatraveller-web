import { fireEvent, render, screen } from '@testing-library/react-native';
import { BudgetSection, CategorySection, DatesSection, VehicleTypeSection } from '../../screens/itinerary/ItineraryFormShared';

jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key) => key, i18n: { resolvedLanguage: 'es', language: 'es' } }),
}));
jest.mock('../../components/DateField', () => () => null);
jest.mock('@tobeatraveller/shared', () => ({
  ...jest.requireActual('../../../../shared/src/utils/itineraryDraft.js'),
  ...jest.requireActual('../../../../shared/src/utils/formatLocale.js'),
  ...jest.requireActual('../../../../shared/src/utils/analyticsEvents.js'),
  ...jest.requireActual('../../../../shared/src/utils/experienceDates.js'),
  ...jest.requireActual('../../../../shared/src/utils/schemasValidation.js'),
  ...jest.requireActual('../../../../shared/src/utils/constants/constants.js'),
  ...jest.requireActual('../../../../shared/src/utils/constants/colors.js'),
  ...jest.requireActual('../../../../shared/src/utils/vehicle.js'),
  ...jest.requireActual('../../../../shared/src/utils/decimalInput.js'),
  isNetworkError: jest.requireActual('../../../../shared/src/utils/parseError.js').isNetworkError,
  ...jest.requireActual('../../../../shared/src/utils/constants/currencies.js'),
  generateSmartItinerary: jest.fn(),
  isPremiumRequiredError: () => false,
}));

describe('CategorySection', () => {
  it('no longer offers road trip, which only repeated that the trip is by van', () => {
    render(<CategorySection value={null} onChange={jest.fn()} />);

    expect(screen.queryByText('tripCategories.roadtrip')).toBeNull();
    expect(screen.getByText('tripCategories.romantic')).toBeTruthy();
  });

  it('takes the category back when the chosen one is pressed again', () => {
    const onChange = jest.fn();
    render(<CategorySection value="party" onChange={onChange} />);

    fireEvent.press(screen.getByText('tripCategories.party'));

    expect(onChange).toHaveBeenCalledWith(null);
  });
});

describe('VehicleTypeSection', () => {
  it('chooses a kind of van, and clears it when pressed again', () => {
    const onChange = jest.fn();
    const { rerender } = render(<VehicleTypeSection value={null} onChange={onChange} />);

    fireEvent.press(screen.getByText('vehicle.types.converted_van'));
    rerender(<VehicleTypeSection value="converted_van" onChange={onChange} />);
    fireEvent.press(screen.getByText('vehicle.types.converted_van'));

    expect(onChange.mock.calls).toEqual([['converted_van'], [null]]);
  });

  it('says when the kind of van came from the profile', () => {
    render(<VehicleTypeSection value="motorhome" onChange={jest.fn()} fromProfile />);

    expect(screen.getByText('itineraryForm.vehicleTypeFromProfile')).toBeTruthy();
  });

  it('saves the chosen kind in "Mi furgo" and says so', async () => {
    const onSaveToProfile = jest.fn().mockResolvedValue(undefined);
    render(<VehicleTypeSection value="motorhome" onChange={jest.fn()} onSaveToProfile={onSaveToProfile} />);

    fireEvent.press(screen.getByText('itineraryForm.saveVehicleToProfile'));

    expect(await screen.findByText('itineraryForm.vehicleSavedToProfile')).toBeTruthy();
    expect(onSaveToProfile).toHaveBeenCalledWith('motorhome');
  });

  it('stops saying it was saved once another kind is chosen for the trip', async () => {
    const { rerender } = render(<VehicleTypeSection value="motorhome" onChange={jest.fn()} onSaveToProfile={jest.fn().mockResolvedValue(undefined)} />);
    fireEvent.press(screen.getByText('itineraryForm.saveVehicleToProfile'));
    await screen.findByText('itineraryForm.vehicleSavedToProfile');

    rerender(<VehicleTypeSection value="car" onChange={jest.fn()} />);

    expect(screen.queryByText('itineraryForm.vehicleSavedToProfile')).toBeNull();
  });

  it('asks for a connection when saving fails offline', async () => {
    render(<VehicleTypeSection value="motorhome" onChange={jest.fn()} onSaveToProfile={jest.fn().mockRejectedValue(new Error('Network request failed'))} />);

    fireEvent.press(screen.getByText('itineraryForm.saveVehicleToProfile'));

    expect(await screen.findByText('vehicle.needsConnection')).toBeTruthy();
  });

  it('says it could not be saved when saving fails', async () => {
    render(<VehicleTypeSection value="motorhome" onChange={jest.fn()} onSaveToProfile={jest.fn().mockRejectedValue(new Error('down'))} />);

    fireEvent.press(screen.getByText('itineraryForm.saveVehicleToProfile'));

    expect(await screen.findByText('vehicle.saveError')).toBeTruthy();
  });

  it('offers nothing to save without a chosen kind', () => {
    render(<VehicleTypeSection value={null} onChange={jest.fn()} onSaveToProfile={jest.fn()} />);

    expect(screen.queryByText('itineraryForm.saveVehicleToProfile')).toBeNull();
  });
});

describe('BudgetSection', () => {
  it('prices a budget by where the nights are spent, for the trip days', () => {
    const setBudget = jest.fn();
    render(<BudgetSection budget="" setBudget={setBudget} currency="EUR" setCurrency={jest.fn()} travellers={1} tripDays={10} />);

    expect(screen.queryByText('itineraryForm.luxuryPreset')).toBeNull();
    fireEvent.press(screen.getByText('itineraryForm.campsitesPreset'));

    expect(setBudget).toHaveBeenCalledWith('1000');
  });
});

describe('DatesSection', () => {
  it('offers trips of months, as life in a van runs to', () => {
    const onEndChange = jest.fn();
    render(<DatesSection startDate="2026-12-20" endDate="2026-12-20" onStartChange={jest.fn()} onEndChange={onEndChange} />);

    fireEvent.press(screen.getByText('itineraryForm.threeMonths'));

    expect(onEndChange).toHaveBeenCalledWith('2027-03-19');
  });
});
