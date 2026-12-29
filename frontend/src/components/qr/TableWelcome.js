import React, { useEffect } from 'react';

/** Full-screen greeting after a scan; tap anywhere to open menu immediately. */
function TableWelcome({ theme, name, table, text, onDone }) {
  useEffect(() => {
    const id = setTimeout(onDone, 2400);
    return () => clearTimeout(id);
  }, [onDone]);

  return (
    <button type="button" onClick={onDone} className={`qrw qrw-${theme}`} aria-label="Open menu">
      {theme === 'funky' &&
        ['🍕', '☕', '🍩', '🍟', '🥤', '🧁'].map((e, i) => (
          <span
            key={e}
            className="qrw-float"
            aria-hidden="true"
            style={{ left: `${8 + i * 16}%`, animationDelay: `${i * 0.14}s` }}
          >
            {e}
          </span>
        ))}
      <span className="qrw-small">{text || (theme === 'luxury' ? 'A table awaits you at' : 'Welcome to')}</span>
      <span className="qrw-name">{name}</span>
      {table && (
        <span className="qrw-ring">
          <span className="qrw-small">TABLE</span>
          <span className="qrw-number">{table.tableNumber}</span>
        </span>
      )}
      <span className="qrw-hint">Tap anywhere to browse menu</span>
    </button>
  );
}

export default TableWelcome;
