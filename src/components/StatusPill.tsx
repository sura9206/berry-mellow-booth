function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

export function StatusPill({ online, swActive }: { online: boolean; swActive: boolean }) {
  return (
    <span
      className={cx("pill", online ? "pill-ready" : "pill-offline", online && !swActive && "pill-waiting")}
      role="status"
      data-sw-active={swActive ? "true" : "false"}
      data-online={online ? "true" : "false"}
    >
      <span className="pill-dot" aria-hidden="true" />
      {online ? "Offline Ready" : "Offline Mode"}
    </span>
  );
}
