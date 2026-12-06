import { watchDayRollover } from './dayRollover';
import { hydratePreferences } from './preferences';
import { hydrateProfile } from './profile';
import { registerPushDevice } from './push';
import { getSessionSnapshot, restoreSession } from './session';
import { loadSyncState, syncNow, watchSyncConnectivity } from './sync';
import { hydrateTasks } from './tasks';
import { hydrateWorkspaces } from './workspace';

/**
 * One-time app bootstrap: restore the saved session, load the workspace list,
 * then pull profile, preference, and task data. Accounts with no workspaces
 * are routed to the first-space setup screen by the root layout.
 */
let bootstrapping = null;

export function bootstrapData() {
  if (bootstrapping) return bootstrapping;

  bootstrapping = (async () => {
    await restoreSession();
    await loadSyncState();
    await hydrateWorkspaces();
    await Promise.all([
      hydrateProfile(),
      hydratePreferences(),
      hydrateTasks({ force: true }),
    ]);

    void registerPushDevice(getSessionSnapshot());
    watchDayRollover();
    watchSyncConnectivity();
    void syncNow();

    return true;
  })().catch(() => false);

  return bootstrapping;
}
