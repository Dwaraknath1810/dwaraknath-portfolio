/** Driven by the shared scroll director, with no second animation loop. */
export function ScrollProgress() {
  return <div className="film-reading-progress" aria-hidden="true"><div className="film-reading-progress-bar" style={{ transform: 'scaleX(var(--story-progress, 0))' }}/></div>
}
