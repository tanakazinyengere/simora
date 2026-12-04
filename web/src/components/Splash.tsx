import Logo from './Logo';

/**
 * Opening sequence. Runs on every cold start, independently of data loading,
 * and hands over to the landing page or the mine overview.
 */
export default function Splash() {
  return (
    <div className="boot" aria-hidden="true">
      <svg className="boot__rings" viewBox="0 0 800 800">
        {[120, 200, 280, 360].map((r, i) => (
          <circle
            key={r}
            cx="400"
            cy="400"
            r={r}
            className="boot__ring"
            style={{ animationDelay: `${0.05 + i * 0.12}s` }}
          />
        ))}
        <path
          d="M400 40 V760 M40 400 H760"
          stroke="rgba(255,255,255,.12)"
          strokeWidth="1"
          strokeDasharray="1 10"
        />
        <circle cx="400" cy="400" r="5" fill="#9fd8c8" />
      </svg>
      <div className="boot__sweep" />
      <div className="boot__content">
        <Logo size={84} delay={0.15} className="text-white" />
        <p className="boot__tagline">Satellite intelligence for mining</p>
        <p className="boot__status">
          <span>Acquiring Sentinel pass</span>
        </p>
      </div>
      <div className="boot__horizon" />
    </div>
  );
}
