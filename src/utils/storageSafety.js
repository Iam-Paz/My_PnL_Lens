import { STORAGE_KEYS } from './storageKeys.js';
import { BACKUP_APP, BACKUP_VERSION, validateBackup } from './backup.js';

// Raw sources remain untouched. Old keys are copied only after every effective
// JSON record passes validation; a failed copy never deletes its source.
const ALIASES = {
  tradersstack_accounts: STORAGE_KEYS.accounts,
  tradersstack_active_account: STORAGE_KEYS.activeAccount,
  tradersstack_playbooks: STORAGE_KEYS.playbooks,
  tradersstack_activity_log: STORAGE_KEYS.activityLog,
  tradersstack_default_page: STORAGE_KEYS.defaultPage,
  tradersstack_display_name: STORAGE_KEYS.displayName,
  tradersstack_sidebar_collapsed: STORAGE_KEYS.sidebarCollapsed,
  tradersstack_my_tickets: STORAGE_KEYS.myTickets,
  tradersstack_trades: STORAGE_KEYS.legacyTrades,
  tradersstack_settings: STORAGE_KEYS.legacySettings,
};

const JSON_NAMES = [
  'accounts',
  'playbooks',
  'activityLog',
  'legacyTrades',
  'legacySettings',
  'periodReviews',
  'myTickets',
  'dashboardCustomRange',
  'globalFilter',
  'journalFilters',
  'journalColumns',
];

const VALIDATION_ACCOUNT = {
  id: 'validation-only',
  name: 'Validation only',
  trades: [],
};

let activeSession = null;

export function inspectStorage(storage) {
  const entries = [];
  const issues = [];
  const values = new Map();
  const raw = new Map();
  const sources = new Map();

  const knownKeys = [
    ...Object.values(STORAGE_KEYS),
    ...Object.keys(ALIASES),
  ];

  const keys = new Set([
    ...knownKeys,
    ...knownKeys.map((key) => key + '__corrupt_backup'),
  ]);

  for (const key of keys) {
    try {
      const value = storage.getItem(key);

      raw.set(key, value);

      entries.push({
        key,
        status: value === null ? 'missing' : 'read',
        raw: value,
      });
    } catch (error) {
      issues.push({
        key,
        message:
          'Browser storage could not be read. No default data will be saved.',
      });

      entries.push({
        key,
        status: 'unreadable',
        error: error?.name || 'Error',
      });
    }
  }

  for (const [oldKey, newKey] of Object.entries(ALIASES)) {
    if (
      raw.get(newKey) === null &&
      typeof raw.get(oldKey) === 'string'
    ) {
      sources.set(newKey, oldKey);
    }
  }

  for (const name of JSON_NAMES) {
    const key = STORAGE_KEYS[name];
    const source = sources.get(key) || key;
    const value = raw.get(source);

    if (value === null || value === undefined) continue;

    try {
      const parsed = JSON.parse(value);

      // Reuse the established structural checks. The validation-only
      // account is never loaded into the app or written to storage.
      validateBackup({
        app: BACKUP_APP,
        kind: 'full-backup',
        version: BACKUP_VERSION,
        data: {
          accounts: [VALIDATION_ACCOUNT],
          [name]: parsed,
        },
      });

      values.set(key, parsed);
    } catch (error) {
      issues.push({
        key: source,
        message: `Saved ${name} is invalid. ${error.message}`,
      });
    }
  }

  return {
    storage,
    entries,
    issues,
    values,
    sources,
    raw,
    ready: issues.length === 0,
  };
}

export function startStorageSession(storage) {
  let target;

  try {
    target = storage ?? globalThis.localStorage;
  } catch {
    activeSession = {
      ready: false,
      entries: [],
      values: new Map(),
      issues: [{
        key: 'localStorage',
        message:
          'The browser denied access to storage. No data was loaded or saved.',
      }],
    };

    return activeSession;
  }

  const session = inspectStorage(target);

  // Never migrate when anything is unreadable or invalid.
  // There are deliberately no removeItem calls here.
  if (session.ready) {
    for (const [newKey, oldKey] of session.sources) {
      try {
        // Recheck before copying so another tab's new value
        // is not overwritten during migration.
        if (target.getItem(newKey) !== null) {
          throw new Error(
            'Storage changed during startup. Reload after closing other app tabs.'
          );
        }

        const original = session.raw.get(oldKey);

        target.setItem(newKey, original);

        if (target.getItem(newKey) !== original) {
          throw new Error(
            'Migration copy could not be verified.'
          );
        }
      } catch (error) {
        session.issues.push({
          key: newKey,
          message:
            `Legacy data copy failed. Original ${oldKey} was retained. ${error.message}`,
        });

        session.ready = false;
        break;
      }
    }
  }

  activeSession = session;
  return session;
}

// App initializers use the already-validated startup snapshot,
// not another fallible getItem that could produce fresh defaults.
export function readInitialJSON(key, fallback) {
  if (!activeSession?.ready) {
    throw new Error(
      'Storage safety checks have not passed.'
    );
  }

  return activeSession.values.has(key)
    ? activeSession.values.get(key)
    : fallback;
}

export function assertStorageSessionReady() {
  if (!activeSession?.ready) {
    throw new Error(
      'Saving is blocked until saved-data checks pass.'
    );
  }
}

export function buildRawStorageRescue(session) {
  return {
    app: BACKUP_APP,
    kind: 'raw-storage-rescue',
    version: 1,
    exportedAt: new Date().toISOString(),
    warning:
      'Private raw startup snapshot, not a full backup. Not accepted by Settings restore. Unreadable entries contain no recovered data. Keep for assisted recovery.',
    entries: session.entries,
    issues: session.issues,
  };
}