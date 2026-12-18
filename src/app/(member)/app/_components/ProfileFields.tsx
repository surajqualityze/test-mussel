import Image from "next/image";
import { useRef, useState } from "react";

export function Glyph({ name, size = 20 }: { name: string; size?: number }) {
  return <Image src={"/images/member/auth/" + name + ".svg"} width={size} height={size} alt="" />;
}

const field = "flex min-h-[54px] w-full items-center justify-between gap-2 rounded-[16px] border border-border-strong bg-surface-raised px-4 text-start text-glass-body backdrop-blur-[12px]";

export function LockedField({ label, value }: { label: string; value: string }) {
  return <div className="space-y-2">
    <div className="flex flex-wrap items-center justify-between gap-1 text-fg-muted">
      <span className="flex items-center gap-1.5 text-glass-label">{label}<Glyph name="label-lock" size={14} /></span>
      <span className="text-glass-caption text-fg-subtle">Managed by gym administration</span>
    </div>
    <div className={field + " text-fg-muted"}><span className="min-w-0 [overflow-wrap:anywhere]">{value}</span><Glyph name="field-lock" size={18} /></div>
  </div>;
}

type PickerProps = { label: string; value: string; change: (value: string) => void } & ({ choices: readonly string[] } | { today: string });

export function Picker(props: PickerProps) {
  const { label, value, change } = props;
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const date = "today" in props;
  function choose(next: string) {
    change(next);
    dialog.current?.close();
  }
  return <div className="space-y-2">
    <p className="text-glass-label text-fg-muted">{label}</p>
    <button type="button" aria-haspopup="dialog" aria-label={label} className={field} onClick={() => { setOpen(true); dialog.current?.showModal(); }}>
      {date ? (value ? displayDate(value) : "DD / MM / YYYY") : value || "Select"}<Glyph name="down" size={18} />
    </button>
    <dialog ref={dialog} aria-label={label} onClose={() => setOpen(false)}
      onPointerDown={(e) => { if (e.target === e.currentTarget) dialog.current?.close(); }}
      className="fixed inset-x-0 top-auto bottom-0 mx-auto max-h-[90dvh] w-full max-w-[425px] rounded-t-[32px] border border-border-strong bg-bg/70 text-fg backdrop:bg-overlay backdrop:backdrop-blur-[6px]">
      <div className="bg-glass-float px-5 pt-2.5 pb-[max(40px,env(safe-area-inset-bottom))]">
        <button type="button" aria-label="Close" onClick={() => dialog.current?.close()} className="mx-auto -my-4 grid h-11 w-16 place-items-center"><span className="h-[5px] w-10 rounded-full bg-border-strong" /></button>
        <h2 className="my-3.5 text-glass-heading">{label}</h2>
        {open && (date ? <Calendar today={props.today} value={value} choose={choose} /> :
          props.choices.map((option) => <button type="button" key={option} aria-pressed={value === option} onClick={() => choose(option)}
            className="block min-h-[49px] w-full border-b border-border text-start aria-pressed:font-semibold">{option}</button>))}
      </div>
    </dialog>
  </div>;
}

const displayDate = (date: string) => date.split("-").reverse().join(" / ");
const two = (n: number) => String(n).padStart(2, "0");

function Calendar({ today, value, choose }: { today: string; value: string; choose: (date: string) => void }) {
  const [selected, setSelected] = useState(value);
  const [month, setMonth] = useState(() => Number((value || today).slice(0, 4)) * 12 + Number((value || today).slice(5,7)) - 1);
  const year = Math.floor(month / 12);
  const index = month % 12;
  const first = new Date(Date.UTC(year, index, 1));
  const count = new Date(Date.UTC(year, index + 1, 0)).getUTCDate();
  const lastMonth = Number(today.slice(0,4)) * 12 + Number(today.slice(5,7)) - 1;
  return <>
    <div className="flex items-center justify-between">
      <button type="button" aria-label="Previous month" disabled={month <= 1920 * 12} onClick={() => setMonth(month-1)} className="grid size-11 place-items-center rounded-full bg-surface"><Glyph name="previous" /></button>
      <div className="flex items-center gap-1 font-semibold">
        <select aria-label="Month" value={index} className="h-11 appearance-none text-center" onChange={(e) => setMonth(year*12 + Number(e.target.value))}>
          {Array.from({ length: 12 }, (_, i) => <option className="bg-bg" key={i} value={i} disabled={year*12+i>lastMonth}>{new Date(2000,i,1).toLocaleString("en", { month: "long" })}</option>)}
        </select>
        <select aria-label="Year" className="h-11 appearance-none" value={year} onChange={(e) => setMonth(Math.min(lastMonth,Number(e.target.value)*12+index))}>
          {Array.from({ length: Math.floor(lastMonth/12)-1919 }, (_, i) => <option className="bg-bg" key={i}>{1920+i}</option>)}
        </select><Glyph name="months" size={16} />
      </div>
      <button type="button" aria-label="Next month" disabled={month >= lastMonth} onClick={() => setMonth(month+1)} className="grid size-11 place-items-center rounded-full bg-surface"><Glyph name="next" /></button>
    </div>
    <div className="grid grid-cols-7 text-center">
      {Array.from("MTWTFSS", (d,i) => <span key={i} className="py-2 text-glass-caption text-fg-muted">{d}</span>)}
      {Array.from({ length: count }, (_, i) => {
        const date = year+"-"+two(index+1)+"-"+two(i+1);
        return <button type="button" key={date} aria-label={date} aria-pressed={date === selected} disabled={date >= today}
          style={i === 0 ? { gridColumnStart: (first.getUTCDay()+6)%7+1 } : undefined}
          className="h-11 rounded-full disabled:opacity-40 aria-pressed:bg-accent aria-pressed:text-accent-fg" onClick={() => setSelected(date)}>{i+1}</button>;
      })}
    </div>
    <p className="mt-3 text-glass-caption text-fg-muted">From 1 January 1920 to yesterday.</p>
    <p className="my-4 flex justify-between text-glass-body">Selected date <strong>{displayDate(selected)}</strong></p>
    <button type="button" disabled={!selected} onClick={() => choose(selected)} className="flex h-14 w-full items-center justify-between rounded-full bg-accent ps-6 pe-1.5 text-glass-label text-accent-fg disabled:opacity-50">
      Done<span className="grid size-11 place-items-center rounded-full bg-accent-fg"><Glyph name="arrow" /></span>
    </button>
  </>;
}
