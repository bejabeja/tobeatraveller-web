import AsyncStorage from '@react-native-async-storage/async-storage';
import { randomUUID } from 'expo-crypto';
import { createOutbox, executeChange } from '@tobeatraveller/shared';
// The global instance src/i18n.js configures; importing that module instead
// would re-run its setup wherever the queue is used.
import i18next from 'i18next';

export { UNCONFIRMED_ERROR_CODE } from '@tobeatraveller/shared';

const outbox = createOutbox({
  storage: AsyncStorage,
  randomId: randomUUID,
  executeChange,
  offlineEditingLockedMessage: () => i18next.t('offline.editingIsPremium'),
});

export const {
  subscribe: subscribeOutbox,
  getState: getOutboxState,
  load: loadOutbox,
  clear: clearOutbox,
  setOfflineEditingEnabled,
  setOnline: setOutboxOnline,
  sync: syncOutbox,
  runOrQueue,
  retryChange,
  retryAllFailedChanges,
  discardChange,
  newEntityId,
} = outbox;
