const Logo = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="13" cy="15" r="9" fill="#2563eb" /><circle cx="24.5" cy="9" r="5" fill="#8b93a1" /><circle cx="24" cy="23.5" r="5.5" fill="#f08a24" /></svg>
);

/** Owner sign-in with an email magic link. People opening a share link never see this. */
export default function SignIn() {
  return (
    <section id="signin" className="screen" hidden aria-labelledby="siT">
      <header className="hh"><div className="brand"><Logo /><span>Interactive Bubble Map</span></div></header>
      <div className="scard-wrap">
        <div className="scard">
          <div id="siAsk">
            <h1 id="siT">Sign in to your maps</h1>
            <p className="ssub">Enter your email and we’ll send you a sign-in link. No password needed.</p>
            <form id="siForm" className="newmap" autoComplete="on" noValidate>
              <input id="siEmail" type="email" name="email" inputMode="email" autoComplete="email" placeholder="you@example.com" aria-label="Email address" required maxLength={254} />
              <button className="btn pri" id="siSend" type="submit">Send link</button>
            </form>
          </div>
          <div id="siSent" hidden>
            <h1>Check your email</h1>
            <p className="ssub">We sent a sign-in link to <b id="siSentTo"></b>. Open it <b>in this browser</b> to continue. You can close this tab.</p>
            <button className="link" id="siAgain" type="button">Use a different email or send again</button>
          </div>
          <p className="shmsg err" id="siErr" role="alert" hidden></p>
          <p className="sfoot">People you share a map with don’t need to sign in. · <a href="#status">Connection check</a></p>
        </div>
      </div>
    </section>
  );
}
