import React, { useState } from 'react';
import CrewStage from './CrewStage';

// Two halves: the existing form, and the crew reacting to it.
function AuthShell({ mode, restaurantName, hired, showPw, error, success, children }) {
  const [secret, setSecret] = useState(false);
  const mood = success ? 'happy' : showPw ? 'peek' : secret ? 'shy' : error ? 'sad' : 'idle';

  return (
    <div
      className="sd-light sd-auth sd-split"
      onFocus={(e) => setSecret(Boolean(e.target.dataset?.secret))}
      onBlur={() => setSecret(false)}
    >
      <main className="sd-split-form">{children}</main>
      <CrewStage mode={mode} restaurantName={restaurantName} hired={hired} mood={mood} />
    </div>
  );
}

export default AuthShell;
