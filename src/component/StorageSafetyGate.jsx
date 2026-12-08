import { useState } from 'react';
import {
  buildRawStorageRescue,
  startStorageSession,
} from '../utils/storageSafety.js';

export default function StorageSafetyGate({ children }) {
  const [session, setSession] = useState(
    () => startStorageSession()
  );

  const [message, setMessage] = useState('');

  const retry = () => {
    setMessage('');
    setSession(startStorageSession());
  };

  const download = () => {
    setMessage('');

    try {
      const content = JSON.stringify(
        buildRawStorageRescue(session),
        null,
        2
      );

      const url = URL.createObjectURL(
        new Blob(
          [content],
          { type: 'application/json' }
        )
      );

      const link = document.createElement('a');

      try {
        link.href = url;
        link.download =
          `mypnl-lens-raw-storage-rescue-${Date.now()}.json`;

        document.body.appendChild(link);
        link.click();
      } finally {
        link.remove();

        setTimeout(
          () => URL.revokeObjectURL(url),
          1000
        );
      }

      setMessage(
        'Rescue download requested. Check Downloads. Unreadable entries cannot be recovered by this download; retry reading after restoring browser access. This is not a Settings-restorable backup.'
      );
    } catch {
      setMessage(
        'The rescue file could not be prepared. Do not clear site data. Keep this page open and report the error.'
      );
    }
  };

  if (session.ready) return children;

  return (
    <main
      style={{
        maxWidth: '820px',
        margin: '40px auto',
        padding: '24px',
        fontFamily: 'sans-serif',
        overflowWrap: 'anywhere',
      }}
    >
      <section
        role="alert"
        aria-label="Saved data protection"
      >
        <h1>Your saved data needs attention</h1>

        <p>
          The journal has not opened because saved data is
          damaged or browser storage could not be read.
          We have not loaded empty defaults into the journal.
        </p>

        <p>
          Automatic journal saves are blocked. Existing raw
          values are retained; a legacy copy may have been
          attempted, but legacy originals are never deleted.
        </p>

        <ul>
          {session.issues.map((issue, index) => (
            <li key={index}>
              <strong>{issue.key}:</strong>{' '}
              {issue.message}
            </li>
          ))}
        </ul>
      </section>

      <p>
        <strong>
          Do not clear site data, reset the app, or paste a
          new value into browser storage.
        </strong>
      </p>

      <p>
        Download a raw rescue copy first. Keep it private:
        it may contain trades, settings, notes and support
        records. It is not a normal backup and cannot be
        imported through Settings restore.
      </p>

      <div
        style={{
          display: 'flex',
          gap: '12px',
          flexWrap: 'wrap',
        }}
      >
        <button
          type="button"
          onClick={download}
        >
          Download raw storage rescue
        </button>

        <button
          type="button"
          onClick={retry}
        >
          Retry reading saved data
        </button>
      </div>

      <p>
        Retry rereads storage. It does not erase damaged
        records or replace them with defaults. If the problem
        remains, keep the rescue copy and request assisted
        recovery using a known-good full backup.
      </p>

      {message && (
        <p role="status">{message}</p>
      )}
    </main>
  );
}