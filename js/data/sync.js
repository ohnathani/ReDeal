import { showToast } from '../utils/toast.js';

export function reportSyncError(label, error) {
  console.error(`${label} could not be synced:`, error);
  showToast(`${label} could not be synced. It is saved only in this browser.`);
}
