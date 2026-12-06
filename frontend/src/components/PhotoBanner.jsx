// Rounded photo with a dark gradient overlay and a place-name caption.
// Children render on top of the photo (bottom-left), e.g. a page title.
export default function PhotoBanner({
  src, alt, caption, children = null, className = 'h-56 md:h-72', eager = false, position = 'center',
}) {
  return (
    <figure className={`relative overflow-hidden rounded-3xl shadow-lift bg-ink ${className}`}>
      <img
        src={src}
        alt={alt}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        className="absolute inset-0 w-full h-full object-cover"
        style={{ objectPosition: position }}
      />
      <div className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/35 to-ink/5" />
      {children && <div className="absolute inset-x-0 bottom-0 p-6 md:p-8 text-white">{children}</div>}
      {caption && (
        <figcaption className="absolute top-3 right-3 inline-flex items-center gap-1.5 max-w-[80%] text-[11px] font-semibold text-white bg-ink/55 backdrop-blur px-2.5 py-1 rounded-full">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="shrink-0" aria-hidden="true"><path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>
          <span className="truncate">{caption}</span>
        </figcaption>
      )}
    </figure>
  );
}
