export function SignalBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {/* Deep midnight navy gradient foundation */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, #060b16 0%, #091122 48%, #0b1222 100%)",
        }}
      />

      {/* Subtle command grid with static radial vignette mask */}
      <div
        className="portal-signal-grid absolute inset-0 opacity-70"
        style={{
          maskImage:
            "radial-gradient(ellipse 80% 65% at 50% 25%, #000 35%, transparent 100%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 80% 65% at 50% 25%, #000 35%, transparent 100%)",
        }}
      />

      {/* Drifting radial signal orbs (GPU transform + opacity only, zero filter blur animation) */}
      <div
        className="portal-orb-drift absolute -top-36 -left-32 h-[540px] w-[540px] rounded-full"
        style={{
          background:
            "radial-gradient(circle, rgba(34,211,238,0.22) 0%, rgba(34,211,238,0.06) 45%, transparent 72%)",
        }}
      />
      <div
        className="portal-orb-drift-alt absolute top-[22%] -right-40 h-[620px] w-[620px] rounded-full"
        style={{
          background:
            "radial-gradient(circle, rgba(59,130,246,0.2) 0%, rgba(59,130,246,0.05) 48%, transparent 72%)",
        }}
      />
      <div
        className="portal-orb-drift absolute -bottom-44 left-1/3 h-[520px] w-[520px] rounded-full"
        style={{
          background:
            "radial-gradient(circle, rgba(34,211,238,0.14) 0%, rgba(59,130,246,0.04) 48%, transparent 74%)",
        }}
      />

      {/* Concentric radar pulse rings & rotating orbital telemetry arc */}
      <div className="absolute top-[28%] left-1/2 h-0 w-0">
        <div className="absolute top-0 left-0 h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2">
          <div className="portal-ring-pulse h-full w-full rounded-full border border-cyan-400/20" />
        </div>
        <div className="absolute top-0 left-0 h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2">
          <div className="portal-ring-pulse-delayed h-full w-full rounded-full border border-blue-400/15" />
        </div>

        <div className="absolute top-0 left-0 h-[680px] w-[680px] -translate-x-1/2 -translate-y-1/2">
          <svg
            viewBox="0 0 680 680"
            className="portal-orbit-spin h-full w-full opacity-30"
            fill="none"
          >
            <circle
              cx="340"
              cy="340"
              r="290"
              stroke="rgba(34, 211, 238, 0.24)"
              strokeWidth="1"
              strokeDasharray="8 14"
            />
            <circle
              cx="340"
              cy="340"
              r="220"
              stroke="rgba(59, 130, 246, 0.2)"
              strokeWidth="1"
              strokeDasharray="16 24"
            />
            <circle cx="340" cy="50" r="4" fill="#22d3ee" />
            <circle cx="560" cy="340" r="3.5" fill="#3b82f6" />
          </svg>
        </div>
      </div>
    </div>
  );
}
