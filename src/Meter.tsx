/** A thin level bar. The text beside it carries the same facts. */
export default function Meter({
  value,
  tone = "",
}: {
  value: number;
  tone?: "" | "low" | "over";
}) {
  const share = Math.max(0, Math.min(1, value));
  return (
    <span className={"meter " + tone} aria-hidden="true">
      <span style={{ transform: `scaleX(${share})` }} />
    </span>
  );
}
