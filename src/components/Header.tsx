import { ChevronIcon } from "./Icons";
import { StatusPill } from "./StatusPill";

export function Header({
  showName,
  online,
  swActive,
  onShow,
  onExport,
}: {
  showName: string;
  online: boolean;
  swActive: boolean;
  onShow: () => void;
  onExport: () => void;
}) {
  return (
    <header className="header">
      <div className="brand-row">
        <img className="mark" src={`${import.meta.env.BASE_URL}icons/icon-192.png`} alt="" width={40} height={40} />
        <div className="brand-text">
          <p className="eyebrow">Booth book</p>
          <h1 className="wordmark">Berry Mellow</h1>
        </div>
        <StatusPill online={online} swActive={swActive} />
      </div>
      <div className="show-row">
        <button type="button" className="show-switch" onClick={onShow} aria-haspopup="dialog" aria-label={`Show, ${showName}`}>
          <span className="show-copy">
            <span className="show-kicker">Show</span>
            <span className="show-name">{showName}</span>
          </span>
          <ChevronIcon />
        </button>
        <button type="button" className="btn btn-secondary export-btn" onClick={onExport}>
          Export
        </button>
      </div>
    </header>
  );
}
