import React, { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { restoreSession } from '../js/data/auth.js';
import HomePage from './HomePage.jsx';

restoreSession();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <HomePage />
  </StrictMode>,
);
