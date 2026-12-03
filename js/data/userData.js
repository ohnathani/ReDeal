import { hydrateFavorites } from '../utils/favorites.js';
import { hydrateCart } from './cart.js';
import { hydrateSettings } from './settings.js';
import { reportSyncError } from './sync.js';

export async function hydrateUserData(user) {
  if (!user || user.isDemo) return;

  const tasks = [
    ['Favorites', () => hydrateFavorites(user.id)],
    ['Cart', () => hydrateCart(user.id)],
    ['Settings', () => hydrateSettings(user.id)],
  ];

  await Promise.all(tasks.map(async ([label, run]) => {
    try {
      await run();
    } catch (error) {
      reportSyncError(label, error);
    }
  }));
}
