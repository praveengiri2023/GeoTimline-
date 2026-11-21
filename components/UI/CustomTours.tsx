'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowDown, ArrowUp, Compass, Pencil, Play, Plus, Search, Trash2, X } from 'lucide-react';
import CategoryMark from '@/components/UI/CategoryMark';
import { CATEGORY_STYLES } from '@/lib/categoryStyles';
import {
  MAX_NAME_LENGTH,
  MAX_STOPS,
  MAX_TOURS,
  MIN_STOPS,
  newTourId,
  type CustomTour,
} from '@/lib/customTours';
import { titleIn } from '@/lib/narration';
import { unlockAudio } from '@/lib/speech';
import { useTimelineStore } from '@/store/useTimelineStore';
import type { HistoricalEvent } from '@/types/event';

/* ------------------------------------------------------------------ */
/* Builder pop-up: name the tour, pick events one by one, reorder them */
/* ------------------------------------------------------------------ */

interface BuilderProps {
  allEvents: HistoricalEvent[];
  editing: CustomTour | null;
  onClose: () => void;
  onSave: (tour: CustomTour) => void;
}

function TourBuilder({ allEvents, editing, onClose, onSave }: BuilderProps) {
  const language = useTimelineStore((s) => s.language);
  const byId = useMemo(() => new Map(allEvents.map((e) => [e.id, e])), [allEvents]);

  const [name, setName] = useState(editing?.name ?? '');
  const [ids, setIds] = useState<string[]>(() => (editing?.eventIds ?? []).filter((id) => byId.has(id)));
  const [query, setQuery] = useState('');
  const [indiaOnly, setIndiaOnly] = useState(true);
  const [tab, setTab] = useState<'pick' | 'tour'>('pick');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const candidates = useMemo(() => {
    const raw = query.trim();
    const needle = raw.toLowerCase();
    return allEvents
      .filter(
        (e) =>
          (!indiaOnly || e.indiaRelated) &&
          (needle === '' ||
            e.title.toLowerCase().includes(needle) ||
            e.titleHi.includes(raw) ||
            e.country.toLowerCase().includes(needle) ||
            String(e.year).includes(needle))
      )
      .sort((a, b) => a.year - b.year || a.title.localeCompare(b.title));
  }, [allEvents, indiaOnly, query]);

  const chosen = ids.map((id) => byId.get(id)).filter((e): e is HistoricalEvent => e !== undefined);
  const picked = new Set(ids);

  const add = (id: string) => setIds((cur) => (cur.includes(id) || cur.length >= MAX_STOPS ? cur : [...cur, id]));
  const remove = (id: string) => setIds((cur) => cur.filter((x) => x !== id));
  const move = (index: number, delta: number) =>
    setIds((cur) => {
      const target = index + delta;
      if (target < 0 || target >= cur.length) return cur;
      const next = [...cur];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  const sortByYear = () =>
    setIds((cur) => [...cur].sort((a, b) => (byId.get(a)?.year ?? 0) - (byId.get(b)?.year ?? 0)));

  const trimmed = name.trim();
  const problem =
    trimmed === '' ? 'Give your tour a name.' : ids.length < MIN_STOPS ? `Add at least ${MIN_STOPS} events.` : null;

  const submit = () => {
    if (problem) return;
    const now = Date.now();
    onSave({
      id: editing?.id ?? newTourId(),
      name: trimmed.slice(0, MAX_NAME_LENGTH),
      eventIds: ids,
      createdAt: editing?.createdAt ?? now,
      updatedAt: now,
    });
  };

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-ink/40 p-2 md:p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-builder-title"
        className="flex max-h-[94dvh] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-rule bg-paper-raised shadow-[0_12px_48px_rgb(28_25_21/0.18)]"
      >
        <div className="flex items-center justify-between gap-3 border-b border-rule px-4 py-3 md:px-6">
          <h2 id="tour-builder-title" className="font-serif text-2xl font-semibold text-ink">
            {editing ? 'Edit your tour' : 'Create your tour'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close the tour builder"
            className="flex h-11 w-11 items-center justify-center rounded-md text-ink-muted hover:bg-paper-sunk hover:text-ink md:h-9 md:w-9"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-1 px-4 pt-3 md:px-6">
          <label htmlFor="tour-name" className="kicker text-ink-muted">
            1. Name your tour
          </label>
          <input
            id="tour-name"
            type="text"
            value={name}
            maxLength={MAX_NAME_LENGTH}
            onChange={(e) => setName(e.target.value)}
            placeholder="For example: My Freedom Struggle Tour"
            autoFocus
            className="h-11 w-full rounded-md border border-rule-strong bg-paper px-3 text-base text-ink placeholder:text-ink-faint focus:border-ink"
          />
        </div>

        {/* Phones: switch between the two lists */}
        <div className="mt-3 flex gap-2 px-4 md:hidden">
          {(['pick', 'tour'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              aria-pressed={tab === t}
              className={`min-h-11 flex-1 rounded-md border px-3 text-sm font-semibold ${
                tab === t ? 'border-ink bg-ink text-paper-raised' : 'border-rule-strong text-ink-muted'
              }`}
            >
              {t === 'pick' ? '2. Pick events' : `3. Your tour (${chosen.length})`}
            </button>
          ))}
        </div>

        <div className="grid min-h-0 flex-1 gap-3 overflow-hidden px-4 py-3 md:grid-cols-2 md:px-6">
          {/* Left: all events, click to add in the order you want */}
          <section className={`${tab === 'pick' ? 'flex' : 'hidden'} min-h-0 flex-col md:flex`} aria-label="Pick events">
            <h3 className="kicker hidden text-ink-muted md:block">2. Pick events, one by one</h3>
            <div className="mt-1 flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" aria-hidden="true" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search events"
                  aria-label="Search events to add"
                  className="h-11 w-full rounded-md border border-rule-strong bg-paper pl-9 pr-3 text-sm text-ink placeholder:text-ink-faint focus:border-ink md:h-9"
                />
              </div>
              <button
                type="button"
                onClick={() => setIndiaOnly((v) => !v)}
                aria-pressed={indiaOnly}
                className={`h-11 shrink-0 rounded-md border px-3 text-sm font-semibold md:h-9 ${
                  indiaOnly ? 'border-ink bg-ink text-paper-raised' : 'border-rule-strong text-ink-muted hover:text-ink'
                }`}
              >
                India only
              </button>
            </div>
            <ul className="mt-2 min-h-0 flex-1 divide-y divide-rule overflow-y-auto border-y border-rule">
              {candidates.length === 0 && <li className="p-3 text-sm text-ink-muted">No events match.</li>}
              {candidates.map((e) => {
                const isPicked = picked.has(e.id);
                return (
                  <li key={e.id}>
                    <button
                      type="button"
                      onClick={() => add(e.id)}
                      disabled={isPicked}
                      aria-label={`Add ${e.title}`}
                      className={`flex min-h-11 w-full items-center gap-3 px-2 py-2 text-left transition-colors duration-150 ${
                        isPicked ? 'bg-paper-sunk/70' : 'hover:bg-paper-sunk/60'
                      }`}
                    >
                      <span className="tnum w-10 shrink-0 font-serif text-sm text-ink-muted">{e.year}</span>
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 font-serif text-[15px] font-semibold leading-snug text-ink">
                          {titleIn(e, language)}
                        </span>
                        <span className="flex items-center gap-1.5 text-xs text-ink-muted">
                          <CategoryMark category={e.category} size={9} />
                          <span className="truncate">
                            {CATEGORY_STYLES[e.category].label} · {e.country}
                          </span>
                        </span>
                      </span>
                      <span className={`shrink-0 text-sm font-semibold ${isPicked ? 'text-ink-faint' : 'text-ink'}`}>{isPicked ? 'Added' : '+ Add'}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Right: the tour in order; move events up and down */}
          <section className={`${tab === 'tour' ? 'flex' : 'hidden'} min-h-0 flex-col md:flex`} aria-label="Your tour">
            <div className="flex items-center justify-between gap-2">
              <h3 className="kicker text-ink-muted">
                <span className="hidden md:inline">3. </span>Your tour · {chosen.length} {chosen.length === 1 ? 'stop' : 'stops'}
              </h3>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={sortByYear}
                  disabled={chosen.length < 2}
                  className="min-h-11 rounded-md px-2 text-sm font-semibold text-ink underline decoration-rule-strong underline-offset-4 hover:decoration-ink disabled:text-ink-faint/60 disabled:no-underline md:min-h-8"
                >
                  Sort by year
                </button>
                <button
                  type="button"
                  onClick={() => setIds([])}
                  disabled={chosen.length === 0}
                  className="min-h-11 rounded-md px-2 text-sm font-semibold text-ink underline decoration-rule-strong underline-offset-4 hover:decoration-ink disabled:text-ink-faint/60 disabled:no-underline md:min-h-8"
                >
                  Clear
                </button>
              </div>
            </div>
            {chosen.length === 0 ? (
              <p className="mt-2 rounded-md border border-dashed border-rule-strong p-4 text-sm text-ink-muted">
                Tap <b>+ Add</b> on an event to start your tour. The first event you add is the first stop.
              </p>
            ) : (
              <ol className="mt-2 min-h-0 flex-1 divide-y divide-rule overflow-y-auto border-y border-rule">
                {chosen.map((e, i) => (
                  <li
                    key={e.id}
                    className="flex items-center gap-2 px-1 py-1.5"
                  >
                    <span className="tnum w-7 shrink-0 text-center font-serif text-lg text-ink-muted">
                      {i + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 font-serif text-[15px] font-semibold leading-snug text-ink">
                        {titleIn(e, language)}
                      </span>
                      <span className="flex items-center gap-1.5 text-xs text-ink-muted">
                        <CategoryMark category={e.category} size={9} />
                        <span className="tnum">{e.year}</span>
                      </span>
                    </span>
                    <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${e.title} up`} className="flex h-11 w-11 items-center justify-center rounded-md text-ink hover:bg-paper-sunk disabled:text-ink-faint/50 disabled:hover:bg-transparent md:h-8 md:w-8">
                      <ArrowUp className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button type="button" onClick={() => move(i, 1)} disabled={i === chosen.length - 1} aria-label={`Move ${e.title} down`} className="flex h-11 w-11 items-center justify-center rounded-md text-ink hover:bg-paper-sunk disabled:text-ink-faint/50 disabled:hover:bg-transparent md:h-8 md:w-8">
                      <ArrowDown className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button type="button" onClick={() => remove(e.id)} aria-label={`Remove ${e.title}`} className="flex h-11 w-11 items-center justify-center rounded-md text-ink-muted hover:bg-paper-sunk hover:text-accent md:h-8 md:w-8">
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-rule px-4 py-3 md:px-6">
          <p aria-live="polite" className="text-sm text-warn">
            {problem ?? ''}
          </p>
          <div className="ml-auto flex gap-2">
            <button type="button" onClick={onClose} className="h-11 rounded-md border border-rule-strong px-4 text-sm font-semibold text-ink hover:border-ink md:h-9">
              Cancel
            </button>
            <button
              type="button"
              onClick={submit}
              disabled={problem !== null}
              className="h-11 rounded-md border border-ink bg-ink px-5 text-sm font-semibold text-paper-raised hover:bg-ink/90 disabled:cursor-not-allowed disabled:border-rule-strong disabled:bg-paper-sunk disabled:text-ink-faint md:h-9"
            >
              {editing ? 'Save changes' : 'Create tour'}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

/* ------------------------------------------------------------------ */
/* Top-bar button + drop-down list of saved tours                      */
/* ------------------------------------------------------------------ */

export default function CustomTours({ allEvents }: { allEvents: HistoricalEvent[] }) {
  const customTours = useTimelineStore((s) => s.customTours);
  const language = useTimelineStore((s) => s.language);
  const startTour = useTimelineStore((s) => s.startTour);
  const saveCustomTour = useTimelineStore((s) => s.saveCustomTour);
  const deleteCustomTour = useTimelineStore((s) => s.deleteCustomTour);

  const [mounted, setMounted] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [builder, setBuilder] = useState<{ editing: CustomTour | null } | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [flashId, setFlashId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const [pos, setPos] = useState({ top: 0, left: 8, width: 384 });
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const byId = useMemo(() => new Map(allEvents.map((e) => [e.id, e])), [allEvents]);

  useEffect(() => {
    setMounted(true);
    useTimelineStore.getState().hydrateCustomTours();
  }, []);

  const place = () => {
    const r = buttonRef.current?.getBoundingClientRect();
    if (!r) return;
    const width = Math.min(384, window.innerWidth - 16);
    // Open below the whole top bar (not just under the button) so it never covers its other controls.
    const barBottom = buttonRef.current?.closest('header')?.getBoundingClientRect().bottom ?? r.bottom;
    setPos({ top: Math.max(r.bottom, barBottom) + 8, left: Math.max(8, Math.min(r.left, window.innerWidth - width - 8)), width });
  };
  const openMenu = () => {
    place();
    setNotice(null);
    setMenuOpen(true);
  };

  // Close the drop-down on outside click or Escape; keep it under its button on resize.
  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (menuRef.current?.contains(t) || buttonRef.current?.contains(t)) return;
      setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !builder) setMenuOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', place);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', place);
    };
  }, [menuOpen, builder]);

  const play = (tour: CustomTour) => {
    const events = tour.eventIds.map((id) => byId.get(id)).filter((e): e is HistoricalEvent => e !== undefined);
    if (events.length === 0) {
      setNotice('The events of this tour are no longer available.');
      return;
    }
    setMenuOpen(false);
    unlockAudio();
    startTour(events, tour.name); // inside the click, so the browser allows the voice
  };

  const handleSave = (tour: CustomTour) => {
    saveCustomTour(tour);
    setBuilder(null);
    setFlashId(tour.id);
    window.setTimeout(() => setFlashId(null), 3000);
    openMenu();
  };

  const needle = filter.trim().toLowerCase();
  const shown = customTours
    .filter((t) => needle === '' || t.name.toLowerCase().includes(needle))
    .sort((a, b) => b.updatedAt - a.updatedAt);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => (menuOpen ? setMenuOpen(false) : openMenu())}
        aria-haspopup="dialog"
        aria-expanded={menuOpen}
        className={`flex h-11 shrink-0 items-center gap-1.5 rounded-md border px-3 text-sm font-semibold transition-colors duration-150 md:h-8 md:px-2.5 ${
          menuOpen
            ? 'border-ink bg-ink text-paper-raised'
            : 'border-rule-strong bg-paper-raised text-ink-muted hover:border-ink hover:text-ink'
        }`}
      >
        <Compass className="h-4 w-4" aria-hidden="true" />
        Tours
        {customTours.length > 0 && (
          <span className="tnum font-normal opacity-80">({customTours.length})</span>
        )}
      </button>

      {mounted &&
        menuOpen &&
        createPortal(
          <div
            ref={menuRef}
            role="dialog"
            aria-label="My tours"
            style={{ top: pos.top, left: pos.left, width: pos.width }}
            className="fixed z-[45] max-h-[70dvh] overflow-y-auto rounded-lg border border-rule bg-paper-raised p-4 shadow-[0_8px_32px_rgb(28_25_21/0.14)]"
          >
            <div className="flex items-center justify-between gap-2 px-1">
              <h2 className="font-serif text-xl font-semibold text-ink">My tours</h2>
              <button type="button" onClick={() => setMenuOpen(false)} aria-label="Close my tours" className="flex h-11 w-11 items-center justify-center rounded-md text-ink-muted hover:bg-paper-sunk hover:text-ink md:h-8 md:w-8">
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setBuilder({ editing: null });
              }}
              disabled={customTours.length >= MAX_TOURS}
              className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-md border border-ink bg-ink px-4 text-sm font-semibold text-paper-raised hover:bg-ink/90 disabled:cursor-not-allowed disabled:border-rule-strong disabled:bg-paper-sunk disabled:text-ink-faint"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create tour
            </button>

            {customTours.length > 0 && (
              <div className="relative mt-3">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-faint" aria-hidden="true" />
                <input
                  type="search"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                  placeholder="Find a tour"
                  aria-label="Find a saved tour"
                  className="h-11 w-full rounded-md border border-rule-strong bg-paper pl-9 pr-3 text-sm text-ink placeholder:text-ink-faint focus:border-ink md:h-9"
                />
              </div>
            )}

            {notice && <p className="mt-2 rounded-md bg-warn-soft p-2 text-sm text-warn">{notice}</p>}

            {customTours.length === 0 ? (
              <p className="mt-3 rounded-md border border-dashed border-rule-strong p-4 text-sm text-ink-muted">
                No tours yet. Press <b>Create tour</b> to choose your own events and put them in the order you like.
                Your tours are saved in this browser.
              </p>
            ) : shown.length === 0 ? (
              <p className="mt-3 p-2 text-sm text-ink-muted">No tour has that name.</p>
            ) : (
              <ul className="mt-3 divide-y divide-rule border-y border-rule">
                {shown.map((tour) => {
                  const live = tour.eventIds.filter((id) => byId.has(id)).length;
                  return (
                    <li
                      key={tour.id}
                      className={`px-1 py-3 transition-colors duration-200 ${flashId === tour.id ? 'bg-accent-soft' : ''}`}
                    >
                      <p className="truncate font-serif text-lg font-semibold text-ink">{tour.name}</p>
                      <p className="tnum text-xs text-ink-muted">
                        {live} {live === 1 ? 'stop' : 'stops'} · saved {new Date(tour.updatedAt).toLocaleDateString()}
                      </p>
                      {confirmId === tour.id ? (
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-ink">Delete this tour?</span>
                          <button
                            type="button"
                            onClick={() => {
                              deleteCustomTour(tour.id);
                              setConfirmId(null);
                            }}
                            className="h-11 rounded-md border border-accent bg-accent px-3 text-sm font-semibold text-paper-raised hover:bg-accent/90 md:h-8"
                          >
                            Yes, delete
                          </button>
                          <button type="button" onClick={() => setConfirmId(null)} className="h-11 rounded-md border border-rule-strong px-3 text-sm font-semibold text-ink hover:border-ink md:h-8">
                            Keep it
                          </button>
                        </div>
                      ) : (
                        <div className="mt-2 flex gap-2">
                          <button type="button" onClick={() => play(tour)} aria-label={`Play tour ${tour.name}`} className="flex h-11 items-center gap-1.5 rounded-md border border-ink px-3 text-sm font-semibold text-ink hover:bg-ink hover:text-paper-raised md:h-8">
                            <Play className="h-4 w-4" aria-hidden="true" />
                            Play
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setMenuOpen(false);
                              setBuilder({ editing: tour });
                            }}
                            aria-label={`Edit tour ${tour.name}`}
                            className="flex h-11 items-center gap-1.5 rounded-md px-2.5 text-sm font-semibold text-ink hover:bg-paper-sunk md:h-8"
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                            Edit
                          </button>
                          <button type="button" onClick={() => setConfirmId(tour.id)} aria-label={`Delete tour ${tour.name}`} className="ml-auto flex h-11 items-center gap-1.5 rounded-md px-2.5 text-sm font-semibold text-ink-muted hover:bg-paper-sunk hover:text-accent md:h-8">
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                            Delete
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            <p className="mt-3 px-1 text-xs text-ink-muted">
              Voice language: {language === 'hi' ? 'हिन्दी' : 'English'} (change it in the tour&apos;s settings).
            </p>
          </div>,
          document.body
        )}

      {mounted && builder && (
        <TourBuilder
          allEvents={allEvents}
          editing={builder.editing}
          onClose={() => setBuilder(null)}
          onSave={handleSave}
        />
      )}
    </>
  );
}
