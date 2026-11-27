import { Plus, Trash2 } from "lucide-react";

export type IncludedExcludedValue = {
  included: string[];
  excluded: string[];
};

const emptyValue: IncludedExcludedValue = { included: [], excluded: [] };

function normalize(v: IncludedExcludedValue | null | undefined): IncludedExcludedValue {
  const next = v ?? emptyValue;
  return {
    included: Array.isArray(next.included) ? next.included : [],
    excluded: Array.isArray(next.excluded) ? next.excluded : [],
  };
}

export function IncludedExcludedEditor({
  value,
  onChange,
}: {
  value: IncludedExcludedValue | null | undefined;
  onChange: (next: IncludedExcludedValue) => void;
}) {
  const v = normalize(value);

  const setItem = (section: "included" | "excluded", index: number, text: string) => {
    const copy = normalize(v);
    const arr = [...copy[section]];
    arr[index] = text;
    copy[section] = arr;
    onChange(copy);
  };

  const addItem = (section: "included" | "excluded") => {
    const copy = normalize(v);
    copy[section] = [...copy[section], ""];
    onChange(copy);
  };

  const removeItem = (section: "included" | "excluded", index: number) => {
    const copy = normalize(v);
    copy[section] = copy[section].filter((_, i) => i !== index);
    onChange(copy);
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
      <div className="bg-card rounded-xl border border-border/60 p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-[0.875rem] text-foreground" style={{ fontWeight: 700 }}>
            What&apos;s Included
          </h3>
          <button
            type="button"
            onClick={() => addItem("included")}
            className="px-3 py-2 rounded-lg bg-primary text-white text-[0.75rem] inline-flex items-center gap-1.5"
            style={{ fontWeight: 700 }}
          >
            <Plus className="w-4 h-4" /> Add
          </button>
        </div>
        <div className="space-y-3">
          {v.included.length ? (
            v.included.map((item, i) => (
              <div key={`inc-${i}`} className="flex items-center gap-3">
                <input
                  value={item}
                  onChange={(e) => setItem("included", i, e.target.value)}
                  placeholder="Included item…"
                  className="flex-1 bg-secondary border border-border/60 rounded-lg px-3 py-2 text-[0.8125rem] outline-none focus:border-primary/50"
                />
                <button
                  type="button"
                  onClick={() => removeItem("included", i)}
                  className="p-2 rounded-lg border border-destructive/20 text-destructive hover:bg-destructive/5"
                  title="Remove row"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          ) : (
            <p className="text-[0.75rem] text-muted-foreground">No items added.</p>
          )}
        </div>
      </div>

      <div className="bg-card rounded-xl border border-border/60 p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-[0.875rem] text-foreground" style={{ fontWeight: 700 }}>
            Not Included
          </h3>
          <button
            type="button"
            onClick={() => addItem("excluded")}
            className="px-3 py-2 rounded-lg bg-primary text-white text-[0.75rem] inline-flex items-center gap-1.5"
            style={{ fontWeight: 700 }}
          >
            <Plus className="w-4 h-4" /> Add
          </button>
        </div>
        <div className="space-y-3">
          {v.excluded.length ? (
            v.excluded.map((item, i) => (
              <div key={`exc-${i}`} className="flex items-center gap-3">
                <input
                  value={item}
                  onChange={(e) => setItem("excluded", i, e.target.value)}
                  placeholder="Not included item…"
                  className="flex-1 bg-secondary border border-border/60 rounded-lg px-3 py-2 text-[0.8125rem] outline-none focus:border-primary/50"
                />
                <button
                  type="button"
                  onClick={() => removeItem("excluded", i)}
                  className="p-2 rounded-lg border border-destructive/20 text-destructive hover:bg-destructive/5"
                  title="Remove row"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          ) : (
            <p className="text-[0.75rem] text-muted-foreground">No items added.</p>
          )}
        </div>
      </div>
    </div>
  );
}

