import Logo from './Logo';

/**
 * Handover from authentication into the workspace.
 *
 * A quiet confirmation: the mark assembles, a single ring resolves, and one
 * line fades up. No typing effect and no greeting — it reads as the system
 * becoming ready rather than as a message to the user.
 */
export default function AuthSuccess() {
  return (
    <div className="auth-flash" role="status" aria-live="polite" aria-label="Signed in">
      <div className="auth-flash__halo" aria-hidden="true" />
      <div className="auth-flash__inner">
        <div className="auth-flash__mark">
          <svg className="auth-flash__ring" viewBox="0 0 200 200" aria-hidden="true">
            <circle className="auth-flash__ring-track" cx="100" cy="100" r="74" />
            <circle className="auth-flash__ring-draw" cx="100" cy="100" r="74" />
          </svg>
          <Logo size={58} delay={0.08} variant="white" className="auth-flash__logo" />
        </div>
        <p className="auth-flash__line">Intelligence ready</p>
        <p className="auth-flash__sub">Reading the latest pass</p>
      </div>
    </div>
  );
}
