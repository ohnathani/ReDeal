import React, { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { consumeLegacyMigrationNotice, restoreSession } from '../js/data/auth.js';
import { applySettings } from '../js/data/settings.js';
import { showToast } from '../js/utils/toast.js';
import HomePage from './HomePage.jsx';

function notifyLegacyAccountMigration() {
  if (consumeLegacyMigrationNotice()) {
    showToast('Old local accounts were signed out. Their profile details were kept, but passwords were removed. Create a new account to use online listings.');
  }
}

restoreSession()
  .then(notifyLegacyAccountMigration)
  .catch((error) => {
    console.error('Could not restore the account on the homepage:', error);
    notifyLegacyAccountMigration();
  });
applySettings();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <HomePage />
  </StrictMode>,
);

// The React homepage renders its own cart link + badge (CartNavLink in
// HomePage.jsx), so no DOM injection is needed here — injecting into
// React-managed markup made the cart link vanish on re-renders.
