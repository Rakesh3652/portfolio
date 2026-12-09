/** Temporary card for sections that later lessons will build. */
export default function Placeholder({ lesson }) {
  return (
    <div className="rounded-2xl border border-dashed border-line bg-card/60 p-10 text-center font-mono text-sm text-muted">
      Coming in Lesson {lesson}
    </div>
  );
}