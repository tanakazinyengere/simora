import Logo from './Logo';

/**
 * Opening sequence. Runs on every cold start, independently of data loading,
 * and hands over to the landing page or the mine overview.
 */
export default function Splash() {
  return (
    <div className="boot" aria-hidden="true">
      <svg className="boot__orbit" viewBox="0 0 800 800" aria-hidden="true">
        <ellipse
          cx="400"
          cy="400"
          rx="352"
          ry="132"
          fill="none"
          stroke="rgba(159,216,200,.34)"
          strokeWidth="1"
          transform="rotate(-16 400 400)"
        />
        <circle cx="742" cy="400" r="5" fill="#9fd8c8" />
      </svg>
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
        <Logo size={84} delay={0.15} variant="white" />
        <p className="boot__tagline">Satellite intelligence for mining</p>
        <p className="boot__status">
          <span>Acquiring Sentinel pass</span>
        </p>
      </div>
      <div className="boot__horizon" />
    </div>
  );
}
