import { useEffect, useRef, useState } from "react";
import type { Lead, Show } from "../types";
import { Sheet } from "./Sheet";

export function ShowSheet({
  shows,
  leads,
  activeId,
  onSelect,
  onAdd,
  onRemove,
  onClose,
}: {
  shows: Show[];
  leads: Lead[];
  activeId: string;
  onSelect: (id: string) => void;
  onAdd: (name: string) => string | null;
  onRemove: (id: string) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  return (
    <Sheet title="Shows" onClose={onClose}>
      <ul className="show-list">
        {shows.map((show) => {
          const count = leads.filter((lead) => lead.showId === show.id).length;
          const selected = show.id === activeId;
          return (
            <li key={show.id} className={selected ? "is-selected" : undefined}>
              <button type="button" className="show-pick" onClick={() => onSelect(show.id)} aria-pressed={selected}>
                <span className="show-pick-name">{show.name}</span>
                <span className="show-pick-meta">
                  {count} {count === 1 ? "lead" : "leads"}
                  {selected ? " · Open" : ""}
                </span>
              </button>
              {show.custom && count === 0 ? (
                <button type="button" className="text-btn" onClick={() => onRemove(show.id)} aria-label={`Remove ${show.name}`}>
                  Remove
                </button>
              ) : null}
            </li>
          );
        })}
      </ul>
      <form
        className="show-add"
        onSubmit={(event) => {
          event.preventDefault();
          const message = onAdd(draft);
          if (message) {
            setError(message);
            return;
          }
          setDraft("");
          setError(null);
          onClose();
        }}
      >
        <label className="field" htmlFor="custom-show">
          <span className="field-label">Add a show</span>
          <input
            id="custom-show"
            ref={inputRef}
            value={draft}
            maxLength={80}
            placeholder="Custom show name"
            onChange={(event) => {
              setDraft(event.target.value);
              setError(null);
            }}
          />
        </label>
        {error ? (
          <p className="form-error" role="alert">
            {error}
          </p>
        ) : null}
        <button type="submit" className="btn btn-primary">
          Add show
        </button>
      </form>
    </Sheet>
  );
}
