/** Animated bars shown on the track that is currently playing. */
export default function Equalizer({ active = true }: { active?: boolean }) {
  return (
    <span className={`eq ${active ? '' : 'eq-paused'}`} aria-hidden="true">
      <i /><i /><i />
    </span>
  );
}
