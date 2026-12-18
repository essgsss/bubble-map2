/** Connection check (open with #status): confirms that this deployment is connected to a
 *  correctly set-up Supabase project, and says exactly what to fix when it isn't. */
export default function StatusPage() {
  return (
    <section id="status" className="screen" hidden aria-labelledby="stT">
      <header className="hh">
        <div className="brand">
          <svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="13" cy="15" r="9" fill="#2563eb" /><circle cx="24.5" cy="9" r="5" fill="#8b93a1" /><circle cx="24" cy="23.5" r="5.5" fill="#f08a24" /></svg>
          <span>Interactive Bubble Map</span>
        </div>
      </header>
      <div className="scard-wrap">
        <div className="scard wide">
          <h1 id="stT">Connection check</h1>
          <p className="ssub" id="stSub">Checks this site’s Supabase connection, database setup and sharing rules.</p>
          <ul id="stList" className="stlist" aria-live="polite"></ul>
          <div className="row"><button className="btn pri" id="stRun" type="button">Run again</button><a className="btn" id="stBack" href="./">Back to the app</a></div>
        </div>
      </div>
    </section>
  );
}
