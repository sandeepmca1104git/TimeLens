import { useState, type FormEvent } from "react";
import { AlertTriangle, Archive, Check, Pencil, Plus, X } from "lucide-react";
import {
  CATEGORY_KIND_META,
  CATEGORY_KINDS,
  COLOR_TOKEN_META,
  COLOR_TOKENS,
  type CategoryDto,
  type CategoryKind,
  type ColorToken,
} from "@timelens/shared";
import { useTimer } from "../context/TimerContext";
import { BreathingDot } from "./BreathingDot";

export function CategoriesView() {
  const { categories, createCategory, updateCategory, archiveCategory } = useTimer();

  const [name, setName] = useState("");
  const [kind, setKind] = useState<CategoryKind>("productive");
  const [colorToken, setColorToken] = useState<ColorToken>("indigo");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editKind, setEditKind] = useState<CategoryKind>("productive");
  const [editColor, setEditColor] = useState<ColorToken>("indigo");

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || submitting) return;
    setFormError(null);
    setSubmitting(true);
    try {
      await createCategory({ name: trimmed, kind, colorToken });
      setName("");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not create category.");
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (cat: CategoryDto) => {
    setEditingId(cat.id);
    setEditName(cat.name);
    setEditKind(cat.kind);
    setEditColor(cat.colorToken);
    setFormError(null);
  };

  const saveEdit = async () => {
    if (!editingId || !editName.trim()) return;
    setFormError(null);
    try {
      await updateCategory(editingId, {
        name: editName.trim(),
        kind: editKind,
        colorToken: editColor,
      });
      setEditingId(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not update category.");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-text">Categories & Time-Leaks</h1>
        <p className="text-xs text-text-muted">
          Categories are kept separate from Priority (H/M/L) so your analytics stay clean. Flag any
          distraction bucket as <span className="font-semibold text-rose-500">Time-Leak</span>.
        </p>
      </div>

      {/* Add custom category */}
      <form
        onSubmit={(e) => void handleCreate(e)}
        className="space-y-3 rounded-2xl border border-border bg-surface p-4 shadow-card"
      >
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Create custom category (e.g. Deep Writing, Social Media)..."
            maxLength={60}
            className="flex-1 rounded-xl border border-border bg-bg px-3.5 py-2.5 text-sm text-text placeholder:text-text-muted/65 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
          />
          <button
            type="submit"
            disabled={!name.trim() || submitting}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-accent px-4 py-2.5 text-sm font-semibold text-accent-fg shadow-sm transition-all hover:bg-accent-hover disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            <span>Add</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap items-center gap-1.5">
            {CATEGORY_KINDS.map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setKind(k)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-all ${
                  kind === k
                    ? k === "leak"
                      ? "border-rose-500 bg-rose-500 text-white"
                      : "border-accent bg-accent text-accent-fg"
                    : "border-border bg-surface-muted/60 text-text-muted hover:text-text"
                }`}
              >
                {CATEGORY_KIND_META[k].label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Color">
            {COLOR_TOKENS.map((token) => (
              <button
                key={token}
                type="button"
                onClick={() => setColorToken(token)}
                title={COLOR_TOKEN_META[token].label}
                aria-label={COLOR_TOKEN_META[token].label}
                aria-pressed={colorToken === token}
                className={`h-6 w-6 rounded-full transition-transform ${
                  colorToken === token ? "scale-110 ring-2 ring-text ring-offset-2 ring-offset-surface" : ""
                }`}
                style={{ backgroundColor: COLOR_TOKEN_META[token].hex }}
              />
            ))}
          </div>
        </div>

        {formError && (
          <p className="rounded-xl bg-danger-soft px-3 py-2 text-xs font-medium text-danger">
            {formError}
          </p>
        )}
      </form>

      {/* Grouped lists */}
      <div className="space-y-6">
        {CATEGORY_KINDS.map((groupKind) => {
          const items = categories.filter((c) => c.kind === groupKind);
          const meta = CATEGORY_KIND_META[groupKind];
          return (
            <section key={groupKind}>
              <div className="mb-2.5 flex items-baseline justify-between px-1">
                <h2 className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-text-muted">
                  {groupKind === "leak" && <AlertTriangle className="h-3.5 w-3.5 text-rose-500" />}
                  <span>{meta.label}</span>
                  <span className="font-mono text-[11px] opacity-70">({items.length})</span>
                </h2>
                <span className="hidden text-[11px] text-text-muted sm:inline">{meta.description}</span>
              </div>

              {items.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border bg-surface/50 px-4 py-5 text-xs text-text-muted">
                  No {meta.label.toLowerCase()} categories yet.
                </div>
              ) : (
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {items.map((cat) => {
                    const isEditing = editingId === cat.id;
                    const hex = COLOR_TOKEN_META[cat.colorToken]?.hex ?? "#64748b";
                    return (
                      <div
                        key={cat.id}
                        className={`tl-card tl-card-hover rounded-2xl p-3.5 ${
                          groupKind === "leak" ? "!border-rose-500/30" : ""
                        }`}
                      >
                        {isEditing ? (
                          <div className="space-y-2.5">
                            <input
                              type="text"
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              maxLength={60}
                              className="w-full rounded-lg border border-border bg-bg px-2.5 py-1.5 text-sm text-text focus:border-accent focus:outline-none"
                            />
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-1">
                                {CATEGORY_KINDS.map((k) => (
                                  <button
                                    key={k}
                                    type="button"
                                    onClick={() => setEditKind(k)}
                                    className={`rounded px-2 py-0.5 text-[11px] font-medium ${
                                      editKind === k
                                        ? "bg-accent text-accent-fg"
                                        : "bg-surface-muted text-text-muted"
                                    }`}
                                  >
                                    {CATEGORY_KIND_META[k].label}
                                  </button>
                                ))}
                              </div>
                              <div className="flex items-center gap-1">
                                {COLOR_TOKENS.slice(0, 6).map((token) => (
                                  <button
                                    key={token}
                                    type="button"
                                    onClick={() => setEditColor(token)}
                                    className={`h-4 w-4 rounded-full ${
                                      editColor === token ? "ring-2 ring-text" : ""
                                    }`}
                                    style={{ backgroundColor: COLOR_TOKEN_META[token].hex }}
                                  />
                                ))}
                              </div>
                            </div>
                            <div className="flex justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs text-text-muted hover:bg-surface-muted"
                              >
                                <X className="h-3.5 w-3.5" />
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => void saveEdit()}
                                className="inline-flex items-center gap-1 rounded-lg bg-accent px-2.5 py-1 text-xs font-semibold text-accent-fg hover:bg-accent-hover"
                              >
                                <Check className="h-3.5 w-3.5" />
                                Save
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-3">
                              <BreathingDot
                                color={groupKind === "leak" ? "#f43f5e" : hex}
                                size="lg"
                                vivid={groupKind === "leak"}
                                staggerIndex={items.indexOf(cat)}
                              />
                              <span className="truncate text-sm font-semibold text-text">
                                {cat.name}
                              </span>
                            </div>
                            <div className="flex shrink-0 items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() => startEdit(cat)}
                                aria-label={`Edit ${cat.name}`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-muted hover:bg-surface-muted hover:text-text"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void archiveCategory(cat.id)}
                                title="Archive category (keeps past sessions intact)"
                                aria-label={`Archive ${cat.name}`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-muted hover:bg-danger-soft hover:text-danger"
                              >
                                <Archive className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
