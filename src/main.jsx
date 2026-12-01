import React, { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { restoreSession } from '../js/data/auth.js';
import { applySettings } from '../js/data/settings.js';
import HomePage from './HomePage.jsx';

restoreSession();
applySettings();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <HomePage />
  </StrictMode>,
);

// The React homepage renders its own cart link + badge (CartNavLink in
// HomePage.jsx), so no DOM injection is needed here — injecting into
// React-managed markup made the cart link vanish on re-renders.
