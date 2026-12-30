jest.mock('react-native-maps', () => {
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: ({ children, initialRegion }) => <View testID="map" initialRegion={initialRegion}>{children}</View>,
    Marker: ({ children, title }) => <View testID="pin" title={title}>{children}</View>,
    Polyline: () => <View testID="road" />,
  };
});
jest.mock('@tobeatraveller/shared', () => ({
  COLORS: jest.requireActual('../../../../shared/src/utils/constants/colors.js').COLORS,
}));

import { render, screen } from '@testing-library/react-native';
import ItineraryMap from '../../screens/itinerary/ItineraryMap';

const SAGRES = { name: 'Sagres', latitude: '37.008000', longitude: '-8.943000', dayNumber: 1 };
const LAGOS = { name: 'Lagos', latitude: '37.102000', longitude: '-8.674000', dayNumber: 2 };
const TYPED_BY_HAND = { name: 'Una cala', latitude: '0.000000', longitude: '0.000000', dayNumber: 1 };

// Regression: the API sends the coordinates as text, so a stop with none got a pin in the sea off
// Africa, and the map moved away from the trip to show it.
it('leaves a stop without a place out of the map', () => {
  render(<ItineraryMap places={[SAGRES, TYPED_BY_HAND, LAGOS]} roads={null} t={(key) => key} />);

  expect(screen.getAllByTestId('pin').map(({ props }) => props.title)).toEqual(['Sagres', 'Lagos']);
  expect(screen.getByTestId('map').props.initialRegion.latitude).toBeCloseTo(37.055);
});
