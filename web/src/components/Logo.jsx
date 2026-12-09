// Carekaki logo: a "C" tilted up, lifting a smiling kaki (the dot).
// It's also the face of Ask Carekaki: the dot bounces while listening and ripples while working.
// state: "idle" | "listening" | "busy"
export function LogoMark({ size = 32, onDark = false, state = "idle", className = "" }) {
  const c = onDark ? "#ffffff" : "#2f6f68";
  const dot = onDark ? "#f2c06b" : "#e8a33d";
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" className={`flex-none overflow-visible ${className}`}>
      <g transform="rotate(-35 50 50)">
        <path d="M76 26 A34 34 0 1 0 76 74" fill="none" stroke={c} strokeWidth="15" strokeLinecap="round" />
      </g>
      {state === "busy" && <circle className="ck-ring" cx="59" cy="43" r="14" fill="none" stroke={dot} strokeWidth="3" />}
      <g className={state === "listening" ? "ck-bounce" : ""}>
        <circle cx="59" cy="43" r="14" fill={dot} />
        <circle cx="54" cy="40" r="1.8" fill="#17302d" />
        <circle cx="64" cy="40" r="1.8" fill="#17302d" />
        {state === "listening" ? (
          <circle cx="59" cy="48" r="2.6" fill="#17302d" />
        ) : (
          <path d="M54 47 Q59 51 64 47" fill="none" stroke="#17302d" strokeWidth="2" strokeLinecap="round" />
        )}
      </g>
    </svg>
  );
}

// Mark + name, for headers and the login screen.
export function Logo({ size = 32, onDark = false, textClass = "text-xl" }) {
  return (
    <span className="inline-flex items-center gap-2">
      <LogoMark size={size} onDark={onDark} />
      <span className={`font-extrabold tracking-tight ${textClass}`}>Carekaki</span>
    </span>
  );
}

// Big faded "C" from the logo, used as a decoration behind dark brand screens.
export function LogoArc({ size = 460, className = "" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" className={`pointer-events-none absolute opacity-[0.12] ${className}`}>
      <g transform="rotate(-35 50 50)">
        <path d="M76 26 A34 34 0 1 0 76 74" fill="none" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" />
      </g>
    </svg>
  );
}
