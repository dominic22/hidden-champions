"use client";

import { useCallback, useLayoutEffect, useRef, useState } from "react";

import { Expandable } from "@/components/expandable";
import { avatarDataUri } from "@/lib/avatars";
import { isStanding } from "@/lib/engine";
import type { Case, Clue, GameState, Group, Suspect, SuspectState } from "@/lib/types";

// ─────────────────────────────────────────────────────────────────────────────
// The crime board ("Ermittlungstafel") — the Murdoku look adopted for the
// labyrinth: the whodunit face grid stays, but every collected clue becomes an
// icon pin, and red strings show what each clue touched on the board.
//
//   solid red    — face eliminated by this clue
//   dotted red   — suspicion pinned on a face
//   gold dashed  — a lie fell, the elimination is retracted
//
// Text stays out of the picture: pins and faces are icons, the one-line `fact`
// only appears for the selected pin, the prose stays behind the Expandable.
// ─────────────────────────────────────────────────────────────────────────────

const GROUP_COLORS: Record<Group, string> = {
  family: "border-gold/60",
  staff: "border-blue/60",
  guest: "border-moss/60",
};

const GROUP_LABELS: Record<Group, string> = {
  family: "Familie",
  staff: "Personal",
  guest: "Gast",
};

/** Faint zone tints — the colour zones of the Murdoku board. */
const GROUP_WASH: Record<Group, string> = {
  family: "bg-gold/10",
  staff: "bg-blue/10",
  guest: "bg-moss/10",
};

const FALLBACK_ICON = { interrogation: "🗣", search: "🔍" } as const;

function clueIcon(clue: Clue) {
  return clue.icon ?? FALLBACK_ICON[clue.source.type];
}

// ─── Edges: which clue touched which face ────────────────────────────────────

type EdgeKind = "elim" | "restore" | "suspicion";

interface BoardEdge {
  clueId: string;
  suspectId: string;
  kind: EdgeKind;
}

function boardEdges(caseData: Case, state: GameState): BoardEdge[] {
  const edges: BoardEdge[] = [];
  for (const suspect of caseData.suspects) {
    const suspectState = state.board[suspect.id];
    if (!suspectState) continue;
    for (const elimination of suspectState.activeEliminations) {
      edges.push({ clueId: elimination.clueId, suspectId: suspect.id, kind: "elim" });
    }
    for (const reverted of suspectState.revertedEliminations) {
      if (reverted.revertedByClueId) {
        edges.push({
          clueId: reverted.revertedByClueId,
          suspectId: suspect.id,
          kind: "restore",
        });
      }
    }
    for (const suspicion of suspectState.suspicions) {
      if (suspicion.clueId) {
        edges.push({ clueId: suspicion.clueId, suspectId: suspect.id, kind: "suspicion" });
      }
    }
  }
  return edges;
}

// ─── Geometry: measured pin/face centres for the string layer ────────────────

interface BoardPoint {
  x: number;
  y: number;
}

function pointsEqual(a: Record<string, BoardPoint>, b: Record<string, BoardPoint>) {
  if (Object.keys(a).length !== Object.keys(b).length) return false;
  for (const [key, point] of Object.entries(a)) {
    if (point.x !== b[key]?.x || point.y !== b[key]?.y) return false;
  }
  return true;
}

/** Measures every `[data-board-node]` centre, relative to the board container. */
function useBoardPoints(version: string) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [points, setPoints] = useState<Record<string, BoardPoint>>({});

  const measure = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const base = container.getBoundingClientRect();
    const next: Record<string, BoardPoint> = {};
    for (const node of container.querySelectorAll<HTMLElement>("[data-board-node]")) {
      const id = node.dataset.boardNode;
      if (!id) continue;
      const rect = node.getBoundingClientRect();
      next[id] = {
        x: rect.left - base.left + rect.width / 2,
        y: rect.top - base.top + rect.height / 2,
      };
    }
    setPoints((prev) => (pointsEqual(prev, next) ? prev : next));
  }, []);

  useLayoutEffect(() => {
    measure();
    const container = containerRef.current;
    if (!container || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => measure());
    observer.observe(container);
    return () => observer.disconnect();
  }, [measure, version]);

  return { containerRef, points };
}

// ─── String layer: the red threads of the board ──────────────────────────────

interface StringLayerProps {
  edges: BoardEdge[];
  points: Record<string, BoardPoint>;
  focusClueId: string | null;
  focusSuspectId: string | null;
}

function StringLayer({ edges, points, focusClueId, focusSuspectId }: StringLayerProps) {
  return (
    <svg className="pointer-events-none absolute inset-0 z-20 h-full w-full" aria-hidden>
      {edges.map((edge) => {
        const pin = points[edge.clueId];
        const face = points[edge.suspectId];
        if (!pin || !face) return null;

        const active = focusClueId
          ? edge.clueId === focusClueId
          : focusSuspectId
            ? edge.suspectId === focusSuspectId
            : true;
        const baseOpacity =
          edge.kind === "suspicion" ? 0.45 : edge.kind === "restore" ? 0.6 : 0.55;
        const opacity = active ? Math.min(1, baseOpacity + 0.4) : 0.07;

        // A little sag — pinned strings hang, they don't rule.
        const sag = Math.min(22, Math.hypot(face.x - pin.x, face.y - pin.y) * 0.12);
        const midX = (pin.x + face.x) / 2;
        const midY = (pin.y + face.y) / 2 + sag;

        return (
          <path
            key={`${edge.kind}-${edge.clueId}-${edge.suspectId}`}
            d={`M ${pin.x} ${pin.y} Q ${midX} ${midY} ${face.x} ${face.y}`}
            fill="none"
            className={edge.kind === "restore" ? "stroke-gold" : "stroke-blood"}
            strokeDasharray={
              edge.kind === "suspicion" ? "1.5 3.5" : edge.kind === "restore" ? "5 4" : undefined
            }
            strokeLinecap="round"
            strokeWidth={edge.kind === "suspicion" ? 1 : 1.5}
            style={{ opacity }}
          />
        );
      })}
    </svg>
  );
}

/** Three sample threads — the whole legend, no sentences. */
function Legend() {
  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-muted">
      <span className="flex items-center gap-1.5">
        <svg width="18" height="6" aria-hidden>
          <line x1="0" y1="3" x2="18" y2="3" strokeWidth="1.5" className="stroke-blood" />
        </svg>
        ausgeschlossen
      </span>
      <span className="flex items-center gap-1.5">
        <svg width="18" height="6" aria-hidden>
          <line
            x1="0"
            y1="3"
            x2="18"
            y2="3"
            strokeWidth="1"
            strokeDasharray="1.5 3"
            strokeLinecap="round"
            className="stroke-blood"
          />
        </svg>
        Verdacht
      </span>
      <span className="flex items-center gap-1.5">
        <svg width="18" height="6" aria-hidden>
          <line
            x1="0"
            y1="3"
            x2="18"
            y2="3"
            strokeWidth="1.5"
            strokeDasharray="5 4"
            className="stroke-gold"
          />
        </svg>
        Lüge widerlegt
      </span>
    </p>
  );
}

// ─── Face and pin ────────────────────────────────────────────────────────────

interface FaceProps {
  suspect: Suspect;
  suspectState: SuspectState | undefined;
  compact: boolean;
  selected: boolean;
  onClick: () => void;
}

function Face({ suspect, suspectState, compact, selected, onClick }: FaceProps) {
  const standing = isStanding(suspectState);
  const acquitted = Boolean(suspectState?.acquitted);
  const restored = !acquitted && standing && (suspectState?.revertedEliminations.length ?? 0) > 0;
  const suspicionCount = suspectState?.suspicions.length ?? 0;

  return (
    <button
      type="button"
      data-board-node={suspect.id}
      onClick={onClick}
      title={`${suspect.name} — ${suspect.role}`}
      className={`relative flex flex-col items-center gap-1 rounded-sm border-2 px-1 pb-1.5 pt-2.5 text-center transition-all duration-300 ${
        GROUP_COLORS[suspect.group]
      } ${
        acquitted
          ? "ml-gekippt border-blue/40 bg-blue/5"
          : standing
            ? `${GROUP_WASH[suspect.group]} hover:border-gold`
            : "ml-gekippt bg-panel"
      } ${selected ? "outline outline-2 outline-gold" : ""}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- inline data URI, no optimization needed */}
      <img
        src={avatarDataUri(suspect.id)}
        alt=""
        aria-hidden
        loading="lazy"
        className={`${compact ? "size-10" : "size-11"} rounded-full ring-1 ring-cream/10`}
      />
      <span className="w-full truncate font-display text-[10px] leading-tight text-cream/90">
        {suspect.name}
      </span>

      {suspicionCount > 0 && (
        <span
          className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-blood px-1 text-[10px] font-bold text-cream"
          title="Verdachtsmomente"
        >
          {suspicionCount}
        </span>
      )}
      {restored && (
        <span
          className="absolute -left-1.5 -top-1.5 text-sm text-gold"
          title="Dieses Gesicht stand wieder auf"
        >
          ↺
        </span>
      )}
      {acquitted && (
        <span className="absolute inset-0 flex items-center justify-center">
          <span className="ml-stempel px-1 text-[10px] font-bold uppercase tracking-widest">
            frei
          </span>
        </span>
      )}
      {!standing && !acquitted && (
        <span
          className="absolute left-1/2 top-1/2 h-px w-[120%] -translate-x-1/2 -translate-y-1/2 rotate-[-24deg] bg-blood/70"
          aria-hidden
        />
      )}
    </button>
  );
}

interface PinProps {
  clue: Clue;
  selected: boolean;
  onClick: () => void;
  onHover: (id: string | null) => void;
}

function Pin({ clue, selected, onClick, onHover }: PinProps) {
  return (
    <button
      type="button"
      data-board-node={clue.id}
      onClick={onClick}
      onMouseEnter={() => onHover(clue.id)}
      onMouseLeave={() => onHover(null)}
      title={clue.chain ? `${clue.title} · Beweiskette` : clue.title}
      aria-label={clue.title}
      className={`ml-pin flex size-7 shrink-0 items-center justify-center rounded-sm border text-sm leading-none transition-colors ${
        clue.chain ? "border-gold/70 bg-gold/10" : "border-line bg-ink"
      } ${selected ? "border-gold bg-gold/20 outline outline-1 outline-gold" : "hover:border-gold"}`}
    >
      <span aria-hidden>{clueIcon(clue)}</span>
    </button>
  );
}

// ─── The two detail cards (the only text on the board) ───────────────────────

function ClueCard({ clue, edges, night }: { clue: Clue; edges: BoardEdge[]; night: number | undefined }) {
  const clueEdges = edges.filter((e) => e.clueId === clue.id);
  const elimCount = clueEdges.filter((e) => e.kind === "elim").length;
  const suspicionCount = clueEdges.filter((e) => e.kind === "suspicion").length;
  const restoreCount = clueEdges.filter((e) => e.kind === "restore").length;

  return (
    <div className="rounded-sm border border-line/60 bg-ink/40 p-3">
      <div className="flex flex-wrap items-baseline gap-2">
        <span className="text-xl leading-none" aria-hidden>
          {clueIcon(clue)}
        </span>
        <h4 className="font-display text-sm text-gold">{clue.title}</h4>
        {clue.chain && (
          <span className="rounded-sm border border-gold/50 px-1.5 py-0.5 text-[10px] uppercase tracking-widest text-gold">
            Beweiskette
          </span>
        )}
        {night !== undefined && (
          <span className="rounded-sm border border-line px-1.5 py-0.5 text-[10px] uppercase tracking-widest text-muted">
            Nacht {night}
          </span>
        )}
      </div>
      <p className="mt-1.5 text-sm font-medium leading-relaxed text-cream">{clue.fact}</p>
      <Expandable
        className="mt-1"
        label={clue.source.type === "interrogation" ? "Aussage im Wortlaut" : "Fund im Detail"}
      >
        <p className="border-l-2 border-line/60 pl-2.5 text-sm italic leading-relaxed text-cream/70">
          {clue.text}
        </p>
      </Expandable>
      {(elimCount > 0 || suspicionCount > 0 || restoreCount > 0) && (
        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] uppercase tracking-widest">
          {elimCount > 0 && (
            <span className="text-blood">
              ✕ {elimCount} {elimCount === 1 ? "Gesicht" : "Gesichter"}
            </span>
          )}
          {suspicionCount > 0 && <span className="text-blood/80">⚠ {suspicionCount} Verdacht</span>}
          {restoreCount > 0 && <span className="text-gold">↺ {restoreCount} widerlegt</span>}
        </p>
      )}
    </div>
  );
}

interface FaceCardProps {
  suspect: Suspect;
  suspectState: SuspectState | undefined;
  edges: BoardEdge[];
  collectedClues: Clue[];
  onOpenClue: (id: string) => void;
}

function FaceCard({ suspect, suspectState, edges, collectedClues, onOpenClue }: FaceCardProps) {
  const standing = isStanding(suspectState);
  const acquitted = Boolean(suspectState?.acquitted);
  const restored = (suspectState?.revertedEliminations.length ?? 0) > 0;
  const connectedIds = [
    ...new Set(edges.filter((e) => e.suspectId === suspect.id).map((e) => e.clueId)),
  ];
  const connectedClues = connectedIds
    .map((id) => collectedClues.find((c) => c.id === id))
    .filter((c): c is Clue => Boolean(c));

  return (
    <div className="rounded-sm border border-line/60 bg-ink/40 p-3">
      <div className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element -- inline data URI, no optimization needed */}
        <img
          src={avatarDataUri(suspect.id)}
          alt=""
          aria-hidden
          className={`size-12 shrink-0 rounded-full border border-line ${standing ? "" : "opacity-40"}`}
        />
        <div className="min-w-0">
          <p className="font-display text-base leading-tight">{suspect.name}</p>
          <p className="text-[11px] text-muted">
            {suspect.role} · {GROUP_LABELS[suspect.group]}
          </p>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] uppercase tracking-widest">
        {acquitted ? (
          <span className="rounded-sm border border-gold/60 px-1.5 py-0.5 text-gold">
            entlastet (Nacht {suspectState?.acquitted?.night})
          </span>
        ) : standing ? (
          <span className="rounded-sm border border-line px-1.5 py-0.5 text-muted">
            steht noch im Raster
          </span>
        ) : (
          <span className="rounded-sm border border-blood/60 px-1.5 py-0.5 text-blood">
            ausgeschlossen
          </span>
        )}
        {restored && (
          <span className="rounded-sm border border-gold/60 px-1.5 py-0.5 text-gold">
            ↺ wieder aufgenommen
          </span>
        )}
      </div>

      <p className="mt-2 text-xs italic leading-relaxed text-cream/80">{suspect.claim}</p>

      {connectedClues.length > 0 && (
        <div className="mt-2">
          <p className="text-[10px] uppercase tracking-widest text-muted">
            Spuren an diesem Gesicht
          </p>
          <div className="mt-1 flex flex-wrap gap-1.5">
            {connectedClues.map((clue) => (
              <button
                key={clue.id}
                type="button"
                onClick={() => onOpenClue(clue.id)}
                title={clue.title}
                aria-label={clue.title}
                className="ml-pin flex size-6 items-center justify-center rounded-sm border border-line bg-ink text-xs leading-none transition-colors hover:border-gold"
              >
                <span aria-hidden>{clueIcon(clue)}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── The board ────────────────────────────────────────────────────────────────

interface CrimeBoardProps {
  caseData: Case;
  state: GameState;
  /** Narrow layout for the aside (3 columns, tighter tiles). */
  compact?: boolean;
}

export function CrimeBoard({ caseData, state, compact = false }: CrimeBoardProps) {
  const [selection, setSelection] = useState<{ type: "clue" | "face"; id: string } | null>(null);
  const [hoveredClueId, setHoveredClueId] = useState<string | null>(null);

  const edges = boardEdges(caseData, state);
  const collectedClues = state.clues
    .map((id) => caseData.clues.find((c) => c.id === id))
    .filter((c): c is Clue => Boolean(c));
  const standing = caseData.suspects.filter((s) => isStanding(state.board[s.id]));

  const geometryVersion = `${collectedClues.length}-${caseData.suspects.length}`;
  const { containerRef, points } = useBoardPoints(geometryVersion);

  // A selection outranks hovering; without a selection, hover traces a clue.
  const focusClueId =
    selection?.type === "clue" ? selection.id : selection ? null : hoveredClueId;
  const focusSuspectId = selection?.type === "face" ? selection.id : null;

  const nightByClue = new Map<string, number>();
  for (const entry of state.log) {
    for (const clueId of entry.clueIds) nightByClue.set(clueId, entry.night);
  }

  const selectedClue =
    selection?.type === "clue"
      ? caseData.clues.find((c) => c.id === selection.id)
      : undefined;
  const selectedSuspect =
    selection?.type === "face"
      ? caseData.suspects.find((s) => s.id === selection.id)
      : undefined;
  const selectedSuspectState = selectedSuspect ? state.board[selectedSuspect.id] : undefined;

  const toggle = (type: "clue" | "face", id: string) =>
    setSelection((prev) => (prev?.type === type && prev.id === id ? null : { type, id }));

  return (
    <div ref={containerRef} className="relative flex flex-col gap-2.5">
      <div className="relative z-10 flex items-baseline justify-between gap-2">
        <h3 className="font-display text-sm uppercase tracking-[0.2em] text-gold">Wer ist es?</h3>
        <span className="text-xs text-muted">
          {standing.length} von {caseData.suspects.length} stehen noch
        </span>
      </div>
      <div className="relative z-10">
        <Legend />
      </div>

      {/* The faces — fixed positions, the map of the labyrinth */}
      <div
        className={`relative z-10 grid gap-1.5 ${compact ? "grid-cols-3" : "grid-cols-3 sm:grid-cols-4"}`}
      >
        {caseData.suspects.map((suspect) => (
          <Face
            key={suspect.id}
            suspect={suspect}
            suspectState={state.board[suspect.id]}
            compact={compact}
            selected={selection?.type === "face" && selection.id === suspect.id}
            onClick={() => toggle("face", suspect.id)}
          />
        ))}
      </div>

      {/* The evidence pins — one per collected clue */}
      <div className="relative z-10 flex flex-wrap gap-1.5">
        {collectedClues.length === 0 ? (
          <p className="text-xs italic text-muted/70">Noch keine Spuren gesichert.</p>
        ) : (
          collectedClues.map((clue) => (
            <Pin
              key={clue.id}
              clue={clue}
              selected={selection?.type === "clue" && selection.id === clue.id}
              onClick={() => toggle("clue", clue.id)}
              onHover={setHoveredClueId}
            />
          ))
        )}
      </div>

      {/* The strings — above the board, never in the way */}
      <StringLayer
        edges={edges}
        points={points}
        focusClueId={focusClueId}
        focusSuspectId={focusSuspectId}
      />

      {/* Detail area — fact line only, prose one click away */}
      <div className="relative z-10">
        {selectedClue ? (
          <ClueCard clue={selectedClue} edges={edges} night={nightByClue.get(selectedClue.id)} />
        ) : selectedSuspect ? (
          <FaceCard
            suspect={selectedSuspect}
            suspectState={selectedSuspectState}
            edges={edges}
            collectedClues={collectedClues}
            onOpenClue={(id) => setSelection({ type: "clue", id })}
          />
        ) : (
          <p className="text-center text-[11px] text-muted/70">
            Spur oder Gesicht antippen — die Schnüre zeigen, was es beweist.
          </p>
        )}
      </div>
    </div>
  );
}

// ─── Overlay: the board as a full screen, reachable at any time ──────────────

interface CrimeBoardOverlayProps {
  caseData: Case;
  state: GameState;
  onClose: () => void;
}

export function CrimeBoardOverlay({ caseData, state, onClose }: CrimeBoardOverlayProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-night/90 p-4"
      role="dialog"
      aria-label="Ermittlungstafel"
    >
      <div className="ml-karte max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-sm p-5">
        <div className="flex items-baseline justify-between">
          <h3 className="font-display text-xl text-gold">Ermittlungstafel</h3>
          <button
            type="button"
            onClick={onClose}
            className="text-muted transition-colors hover:text-cream"
          >
            schließen ✕
          </button>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-muted">
          Jede gesicherte Spur ist ein Pin. Die Schnüre zeigen, wen sie berühren: rot —
          ausgeschlossen, gepunktet — Verdacht, gold — eine Lüge fiel.
        </p>
        <div className="mt-4">
          <CrimeBoard caseData={caseData} state={state} />
        </div>
      </div>
    </div>
  );
}
