import { useEffect, useRef, useState } from "react";
import { defaultDelivery, isCountedLine, lineDollars, linePcs, packLabel } from "../calc";
import { blankLine } from "../factories";
import { DELIVERY_OPTIONS, PACK_OPTIONS } from "../labels";
import { formatMoney, parsePrice } from "../money";
import { findLatestLine, stylesForShow } from "../recent";
import type { Delivery, Lead, OrderLine, RecentStyle } from "../types";

export function StyleLines({
  lead,
  leads,
  recentStyles,
  onChange,
  onRemember,
}: {
  lead: Lead;
  leads: Lead[];
  recentStyles: RecentStyle[];
  onChange: (lines: OrderLine[]) => void;
  onRemember: (styleNumber: string) => void;
}) {
  const endRef = useRef<HTMLDivElement>(null);
  const count = useRef(lead.lines.length);
  const catalog = stylesForShow(leads, recentStyles, lead.showId);
  const recent = recentStyles
    .filter((item) => item.showId === lead.showId)
    .sort((a, b) => b.lastUsed - a.lastUsed)
    .map((item) => item.styleNumber)
    .slice(0, 8);

  useEffect(() => {
    if (lead.lines.length > count.current) endRef.current?.scrollIntoView({ block: "nearest" });
    count.current = lead.lines.length;
  }, [lead.lines.length]);

  function update(id: string, patch: Partial<OrderLine>) {
    onChange(lead.lines.map((line) => (line.id === id ? { ...line, ...patch } : line)));
  }

  function applyStyle(line: OrderLine, styleNumber: string) {
    const previous = findLatestLine(leads, lead.showId, styleNumber, line.id);
    update(line.id, {
      styleNumber,
      color: line.color.trim() ? line.color : (previous?.color ?? line.color),
      unitPrice: line.unitPrice > 0 ? line.unitPrice : (previous?.unitPrice ?? line.unitPrice),
    });
    onRemember(styleNumber);
  }

  return (
    <div className="styles">
      {lead.lines.map((line, index) => (
        <StyleLine
          key={line.id}
          line={line}
          index={index}
          catalog={catalog}
          recent={recent}
          canRemove={lead.lines.length > 1 || isCountedLine(line)}
          onChange={(patch) => update(line.id, patch)}
          onApply={(styleNumber) => applyStyle(line, styleNumber)}
          onRemember={onRemember}
          onRemove={() => {
            const next = lead.lines.filter((item) => item.id !== line.id);
            onChange(next.length ? next : [blankLine(defaultDelivery(lead.intent))]);
          }}
        />
      ))}
      <div ref={endRef} />
      <button
        type="button"
        className="btn btn-secondary"
        onClick={() => onChange([...lead.lines, blankLine(defaultDelivery(lead.intent))])}
      >
        Add style
      </button>
    </div>
  );
}

function StyleLine({
  line,
  index,
  catalog,
  recent,
  canRemove,
  onChange,
  onApply,
  onRemember,
  onRemove,
}: {
  line: OrderLine;
  index: number;
  catalog: string[];
  recent: string[];
  canRemove: boolean;
  onChange: (patch: Partial<OrderLine>) => void;
  onApply: (styleNumber: string) => void;
  onRemember: (styleNumber: string) => void;
  onRemove: () => void;
}) {
  const base = `line-${line.id}`;
  const [styleFocus, setStyleFocus] = useState(false);
  const query = line.styleNumber.trim().toLowerCase();
  const chips = recent.filter((style) => !query || style.toLowerCase().includes(query));
  const matches = query
    ? catalog.filter((style) => style.toLowerCase().includes(query) && style.toLowerCase() !== query).slice(0, 6)
    : [];
  const counted = isCountedLine(line);

  return (
    <article className="style-card">
      <div className="style-card-head">
        <h3>Style {index + 1}</h3>
        {canRemove ? (
          <button type="button" className="text-btn" onClick={onRemove} aria-label={`Remove style line ${index + 1}`}>
            Remove
          </button>
        ) : null}
      </div>
      <div className="field">
        <label htmlFor={`${base}-style`}>Style #</label>
        <input
          id={`${base}-style`}
          value={line.styleNumber}
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          placeholder="BM2410"
          onFocus={() => setStyleFocus(true)}
          onBlur={(event) => {
            setStyleFocus(false);
            if (event.currentTarget.value.trim()) onRemember(event.currentTarget.value);
          }}
          onChange={(event) => onChange({ styleNumber: event.target.value })}
        />
        {chips.length > 0 ? (
          <div className="chips" aria-label="Recent styles">
            {chips.map((style) => (
              <button key={style} type="button" className="chip" onMouseDown={(event) => event.preventDefault()} onClick={() => onApply(style)}>
                {style}
              </button>
            ))}
          </div>
        ) : null}
        {styleFocus && matches.length > 0 ? (
          <ul className="suggest" role="listbox" aria-label="Matching styles">
            {matches.map((style) => (
              <li key={style}>
                <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => onApply(style)}>
                  {style}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <div className="field">
        <label htmlFor={`${base}-color`}>Color</label>
        <input
          id={`${base}-color`}
          value={line.color}
          autoCapitalize="words"
          placeholder="Blush"
          onChange={(event) => onChange({ color: event.target.value })}
        />
      </div>
      <div className="field">
        <span className="field-label" id={`${base}-pack`}>
          Pack type
        </span>
        <div className="pack-grid" role="group" aria-labelledby={`${base}-pack`}>
          {PACK_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              className="pack-btn"
              aria-pressed={line.packId === option.id}
              onClick={() =>
                onChange({
                  packId: option.id,
                  customPcs: option.id === "custom" && line.customPcs < 1 ? 6 : line.customPcs,
                })
              }
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>
      {line.packId === "custom" ? (
        <Stepper
          id={`${base}-custom`}
          label="Pcs per pack"
          value={line.customPcs}
          min={1}
          max={99}
          onChange={(customPcs) => onChange({ customPcs })}
        />
      ) : null}
      <div className="pair">
        <Stepper id={`${base}-packs`} label="# of Packs" value={line.packs} min={1} max={500} onChange={(packs) => onChange({ packs })} />
        <PriceField id={`${base}-price`} value={line.unitPrice} onChange={(unitPrice) => onChange({ unitPrice })} />
      </div>
      <div className="field">
        <span className="field-label" id={`${base}-delivery`}>
          Delivery
        </span>
        <div className="segment" role="group" aria-labelledby={`${base}-delivery`}>
          {DELIVERY_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={line.delivery === option.id}
              onClick={() => onChange({ delivery: option.id as Delivery })}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>
      <p className="line-total">
        {counted ? (
          <>
            <span>{packLabel(line)}</span>
            <strong>
              {linePcs(line)} pcs · {formatMoney(lineDollars(line))}
            </strong>
          </>
        ) : (
          <span>Add a style # to count this line</span>
        )}
      </p>
    </article>
  );
}

function Stepper({
  id,
  label,
  value,
  min,
  max,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  const [text, setText] = useState(String(value));
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setText(String(value));
  }, [value]);

  function commit(raw: string) {
    const parsed = Number(raw);
    const next = Number.isFinite(parsed) ? Math.min(max, Math.max(min, Math.round(parsed))) : min;
    onChange(next);
    setText(String(next));
  }

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="stepper">
        <button type="button" aria-label={label === "# of Packs" ? "Fewer packs" : `Decrease ${label}`} onClick={() => onChange(Math.max(min, value - 1))}>
          −
        </button>
        <input
          id={id}
          inputMode="numeric"
          value={text}
          onFocus={() => {
            focused.current = true;
          }}
          onBlur={() => {
            focused.current = false;
            commit(text);
          }}
          onChange={(event) => {
            const next = event.target.value;
            if (!/^\d{0,3}$/.test(next)) return;
            setText(next);
            if (next) commit(next);
          }}
        />
        <button type="button" aria-label={label === "# of Packs" ? "More packs" : `Increase ${label}`} onClick={() => onChange(Math.min(max, value + 1))}>
          +
        </button>
      </div>
    </div>
  );
}

function PriceField({ id, value, onChange }: { id: string; value: number; onChange: (value: number) => void }) {
  const [text, setText] = useState(value ? String(value) : "");
  const focused = useRef(false);
  useEffect(() => {
    if (!focused.current) setText(value ? String(value) : "");
  }, [value]);
  return (
    <div className="field">
      <label htmlFor={id}>Unit Show Price ($)</label>
      <div className="money-input">
        <span aria-hidden="true">$</span>
        <input
          id={id}
          inputMode="decimal"
          autoComplete="off"
          placeholder="0"
          value={text}
          onFocus={() => {
            focused.current = true;
          }}
          onBlur={() => {
            focused.current = false;
            const next = parsePrice(text);
            onChange(next);
            setText(next ? String(next) : "");
          }}
          onChange={(event) => {
            const next = event.target.value;
            if (!/^\d*\.?\d{0,2}$/.test(next)) return;
            setText(next);
            onChange(parsePrice(next));
          }}
        />
      </div>
    </div>
  );
}
