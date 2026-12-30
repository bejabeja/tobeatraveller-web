jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key, vars) => `${key}: ${vars?.credit}` }) }));
jest.mock('@tobeatraveller/shared', () => ({
  ...jest.requireActual('../../../../shared/src/utils/constants/colors.js'),
  ...jest.requireActual('../../../../shared/src/utils/coverPhoto.js'),
}));

import { Linking } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import CoverCredit from '../../components/CoverCredit';

const credit = { author: 'Hervé Simon', license: 'CC BY-SA 2.0', licenseUrl: null, sourceUrl: 'https://commons.wikimedia.org/wiki/File:Tuscany.jpg' };

it('names who took the cover and its licence, and opens the photo page', () => {
  const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
  render(<CoverCredit credit={credit} />);

  fireEvent.press(screen.getByRole('link', { name: 'itinerary.coverCredit: Hervé Simon, CC BY-SA 2.0' }));

  expect(openURL).toHaveBeenCalledWith(credit.sourceUrl);
});

it('shows nothing for a cover the owner uploaded', () => {
  render(<CoverCredit credit={null} />);

  expect(screen.queryByRole('link')).toBeNull();
});
