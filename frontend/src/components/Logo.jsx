// Brand mark from the redesign. `light` is for dark/photo backgrounds;
// `tagline` renders the small translated line under the wordmark.
export default function Logo({ light = false, tagline = null }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span className="relative w-9 h-9 rounded-xl bg-gradient-to-br from-hills-light to-hills-dark flex items-center justify-center shadow-soft shrink-0">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/><path d="M8 10.5l1.8 1.8L13.2 9"/></svg>
        <span className="absolute -right-0.5 -top-0.5 w-2.5 h-2.5 rounded-full bg-sun ring-2 ring-white" />
      </span>
      <span className="leading-tight">
        <span className={`block text-xl font-extrabold tracking-tight ${light ? 'text-white' : 'text-ink'}`}>MIZERO</span>
        {tagline && <span className={`block text-[10px] font-medium ${light ? 'text-white/75' : 'text-ink/45'}`}>{tagline}</span>}
      </span>
    </span>
  );
}
