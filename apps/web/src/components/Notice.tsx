export function Notice({
  tone = "bad",
  children,
}: {
  tone?: "bad" | "good";
  children: React.ReactNode;
}) {
  const color = tone === "bad" ? "border-bad text-bad" : "border-good text-good";
  return (
    <div role={tone === "bad" ? "alert" : "status"} className={`border-l-2 pl-4 py-1 ${color}`}>
      {children}
    </div>
  );
}
