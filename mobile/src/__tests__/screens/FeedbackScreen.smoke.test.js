jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key) => key }) }));
jest.mock('@tobeatraveller/shared', () => ({
  COLORS: jest.requireActual('../../../../shared/src/utils/constants/colors.js').COLORS,
  ...jest.requireActual('../../../../shared/src/utils/feedback.js'),
  ...jest.requireActual('../../../../shared/src/utils/apiErrorMessages.js'),
  sendFeedback: jest.fn(),
}));

import { Alert } from 'react-native';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { sendFeedback } from '@tobeatraveller/shared';
import FeedbackScreen from '../../screens/feedback/FeedbackScreen';

const INITIAL_METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

const STACK_FROM_THE_EXPLORE_TAB = {
  index: 1,
  routes: [
    { name: 'Tabs', state: { index: 1, routes: [{ name: 'Home' }, { name: 'Explore' }] } },
    { name: 'Feedback' },
  ],
};

const renderScreen = async (navigationState = STACK_FROM_THE_EXPLORE_TAB) => {
  const navigation = {
    goBack: jest.fn(),
    getState: () => navigationState,
    dispatch: jest.fn(),
    addListener: jest.fn((event, listener) => {
      if (event === 'beforeRemove') navigation.beforeRemove = listener;
      return () => {};
    }),
  };
  render(
    <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
      <FeedbackScreen navigation={navigation} />
    </SafeAreaProvider>
  );
  await act(async () => {});
  return navigation;
};

const submitButton = () => screen.getByRole('button', { name: 'feedback.submit' });

describe('FeedbackScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    sendFeedback.mockResolvedValue({});
  });

  it('cannot be sent until a kind is chosen', async () => {
    await renderScreen();
    fireEvent.changeText(screen.getByPlaceholderText('feedback.messagePlaceholder'), 'The map does not load');

    expect(submitButton()).toBeDisabled();
  });

  it('cannot be sent with only a letter, and says why', async () => {
    await renderScreen();
    fireEvent.press(screen.getByText('feedback.kind.bug'));
    fireEvent.changeText(screen.getByPlaceholderText('feedback.messagePlaceholder'), ' a ');

    expect(submitButton()).toBeDisabled();
    expect(screen.getByText('validation.feedbackTooShort')).toBeTruthy();
  });

  it('sends the kind, the message and the tab the person came from, thanks them and goes back', async () => {
    const navigation = await renderScreen();
    fireEvent.press(screen.getByText('feedback.kind.wish'));
    fireEvent.changeText(screen.getByPlaceholderText('feedback.messagePlaceholder'), 'Offline maps');

    await act(async () => { fireEvent.press(submitButton()); });

    expect(sendFeedback).toHaveBeenCalledWith({ kind: 'wish', message: 'Offline maps', page: 'Explore' });
    expect(Alert.alert).toHaveBeenCalledWith('feedback.title', 'feedback.sent');
    expect(navigation.goBack).toHaveBeenCalled();
  });

  it('names a screen of the stack when it was opened from one', async () => {
    await renderScreen({ index: 2, routes: [{ name: 'Tabs' }, { name: 'Settings' }, { name: 'Feedback' }] });
    fireEvent.press(screen.getByText('feedback.kind.dislike'));
    fireEvent.changeText(screen.getByPlaceholderText('feedback.messagePlaceholder'), 'Too many steps');

    await act(async () => { fireEvent.press(submitButton()); });

    expect(sendFeedback).toHaveBeenCalledWith(expect.objectContaining({ page: 'Settings' }));
  });

  it('stays with what was written when it cannot be sent', async () => {
    sendFeedback.mockRejectedValue(new Error('Network down'));
    const navigation = await renderScreen();
    fireEvent.press(screen.getByText('feedback.kind.bug'));
    fireEvent.changeText(screen.getByPlaceholderText('feedback.messagePlaceholder'), 'The map does not load');

    await act(async () => { fireEvent.press(submitButton()); });

    await waitFor(() => expect(Alert.alert).toHaveBeenCalledWith('errors.somethingWrong', expect.any(String)));
    expect(navigation.goBack).not.toHaveBeenCalled();
    expect(screen.getByDisplayValue('The map does not load')).toBeTruthy();
  });
});

// Regression: a message being written was lost without asking when leaving the screen.
it('asks before throwing away a message being written', async () => {
  const alertSpy = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const navigation = await renderScreen();
  fireEvent.changeText(screen.getByPlaceholderText('feedback.messagePlaceholder'), 'The map does not load');
  const event = { preventDefault: jest.fn(), data: { action: { type: 'GO_BACK' } } };

  navigation.beforeRemove(event);

  expect(event.preventDefault).toHaveBeenCalled();
  expect(alertSpy).toHaveBeenCalledWith('editProfile.discardChanges', 'editProfile.discardChangesDesc', expect.any(Array));
});
