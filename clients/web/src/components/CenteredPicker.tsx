import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Check } from 'lucide-react';
import { t } from '../i18n';
import { Button, Dialog } from './Material';
import './centered-picker.css';

interface Option<T> { id: T; name: string; art: ReactNode }

export function CenteredPicker<T extends string>({ title, options, value, onChange, disabled = false }: {
  title: string; options: Option<T>[]; value: T; onChange: (id: T) => void; disabled?: boolean;
}) {
  const rail = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const selected = options.findIndex(item => item.id === value);
  const [nearest, setNearest] = useState(selected);
  const latest = useRef({ options, value, onChange, disabled });
  useLayoutEffect(() => { latest.current = { options, value, onChange, disabled }; });

  function center(index: number, smooth: boolean) {
    const row = rail.current;
    const item = row?.children[index];
    if (!row || !item) return;
    const box = item.getBoundingClientRect();
    const delta = box.left + box.width / 2 - row.getBoundingClientRect().left - row.clientWidth / 2;
    row.scrollBy({ left: delta, behavior: smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant' });
  }
  useLayoutEffect(() => {
    const row = rail.current!;
    let timer: ReturnType<typeof setTimeout>;
    function paint() {
      const mid = row.getBoundingClientRect().left + row.clientWidth / 2;
      let best = Infinity, index = 0;
      Array.from(row.children).forEach((node, i) => {
        const box = node.getBoundingClientRect();
        const distance = Math.abs(box.left + box.width / 2 - mid);
        (node as HTMLElement).style.setProperty('--scale', String(1 - .28 * Math.min(1, distance / box.width)));
        if (distance < best) { best = distance; index = i; }
      });
      setNearest(index);
      return index;
    }
    function settle() {
      const { options, value, onChange, disabled } = latest.current;
      const option = options[paint()];
      if (!disabled && option && option.id !== value) onChange(option.id);
    }
    function scroll() {
      paint();
      clearTimeout(timer);
      timer = setTimeout(settle, 160);
    }
    function align() { center(selected, false); paint(); }
    align();
    const observer = new ResizeObserver(align);
    observer.observe(row);
    row.addEventListener('scroll', scroll);
    return () => { clearTimeout(timer); observer.disconnect(); row.removeEventListener('scroll', scroll); };
  }, [selected, options.length, value]);
  function choose(index: number) {
    center(index, false);
    setNearest(index);
    onChange(options[index].id);
  }
  const mark = <Check className="centered-check" size={22} aria-hidden="true" />;
  return <section className="centered-picker">
    <header><h2>{title}</h2><Button variant="text" disabled={disabled} onClick={() => setOpen(true)}>{t('View all')}</Button></header>
    <div className="centered-rail" ref={rail} role="radiogroup" aria-label={title} aria-disabled={disabled}
      onKeyDown={event => {
        const rtl = getComputedStyle(event.currentTarget).direction === 'rtl';
        const delta = rtl ? -1 : 1;
        const targets: Record<string, number> = { ArrowRight: nearest + delta, ArrowLeft: nearest - delta, Home: 0, End: options.length - 1 };
        if (disabled || !(event.key in targets)) return;
        event.preventDefault();
        const index = Math.max(0, Math.min(options.length - 1, targets[event.key]));
        (event.currentTarget.children[index] as HTMLElement).focus({ preventScroll: true });
        choose(index);
      }}>
      {options.map((item, i) => <button type="button" key={item.id} role="radio" disabled={disabled}
        aria-label={item.name} aria-checked={i === nearest} tabIndex={i === nearest ? 0 : -1}
        onClick={() => { if (i === nearest) choose(i); else center(i, true); }}>
        <span className="centered-art">{item.art}{i === nearest && mark}</span>
      </button>)}
    </div>
    <span className="centered-name">{options[nearest]?.name}</span>
    {open && <Dialog open title={title} actions={null} onClose={() => setOpen(false)}>
      <div className="centered-grid">{options.map((item, i) => <button type="button" key={item.id}
        aria-pressed={item.id === value} onClick={() => { choose(i); setOpen(false); }}>
        <span className="centered-art">{item.art}{item.id === value && mark}</span>{item.name}
      </button>)}</div>
    </Dialog>}
  </section>;
}
