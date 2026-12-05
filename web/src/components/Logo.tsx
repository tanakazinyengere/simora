type LogoProps = {
  size?: number;
  className?: string;
  /** Staggered intro. Disable for static in-app use. */
  animate?: boolean;
  delay?: number;
  /** Solid white lockup for dark grounds and the opening sequence. */
  variant?: 'brand' | 'white';
};

const LETTERS = ['s', 'i', 'm', 'o', 'r', 'a'];

/**
 * The SIMORA lockup: a geometric lowercase wordmark with the satellite tick
 * over the i — two signal bars and the observation point. Rendered as type +
 * vector so it stays crisp at any size and can animate on open.
 */
export default function Logo({ size = 64, className = '', animate = true, delay = 0, variant = 'brand' }: LogoProps) {
  return (
    <span
      className={`logo-mark select-none ${variant === 'white' ? 'logo-mark--white' : ''} ${className}`}
      style={{ fontSize: size }}
      role="img"
      aria-label="SIMORA"
    >
      {LETTERS.map((letter, index) => {
        const style = animate
          ? { animationDelay: `${delay + index * 0.055}s` }
          : { opacity: 1, transform: 'none', animation: 'none' };
        if (letter === 'i') {
          return (
            <span key={letter} className="logo-mark__i" style={{ marginLeft: '0.005em' }}>
              <span
                className="logo-mark__tick"
                style={animate ? { animationDelay: `${delay + 0.1}s` } : { animation: 'none' }}
                aria-hidden="true"
              >
                <span
                  className="logo-mark__bar"
                  style={animate ? { animationDelay: `${delay + 0.42}s` } : { width: '0.16em', animation: 'none' }}
                />
                <span
                  className="logo-mark__dot"
                  style={animate ? { animationDelay: `${delay + 0.36}s` } : { transform: 'scale(1)', animation: 'none' }}
                />
                <span
                  className="logo-mark__bar"
                  style={animate ? { animationDelay: `${delay + 0.46}s` } : { width: '0.16em', animation: 'none' }}
                />
              </span>
              {/* dotless i: the tick replaces the tittle */}
              <span className="logo-mark__letter" style={style}>
                ı
              </span>
            </span>
          );
        }
        return (
          <span key={letter} className="logo-mark__letter" style={style}>
            {letter}
          </span>
        );
      })}
    </span>
  );
}
