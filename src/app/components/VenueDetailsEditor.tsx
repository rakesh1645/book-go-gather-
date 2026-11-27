import { Check, Plus, Trash2 } from "lucide-react";
import type { VenueDetailRow } from "../utils/eventVenueDetails";
import { emptyVenueDetailRow } from "../utils/eventVenueDetails";

type Props = {
  items: VenueDetailRow[];
  onChange: (items: VenueDetailRow[]) => void;
  inputClass: string;
};

export function VenueDetailsEditor({ items, onChange, inputClass }: Props) {
  const updateRow = (index: number, patch: Partial<VenueDetailRow>) => {
    onChange(items.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  };

  const addRow = () => {
    onChange([...items, emptyVenueDetailRow()]);
  };

  const removeRow = (index: number) => {
    onChange(items.filter((_, i) => i !== index));
  };

  const rows = items.length > 0 ? items : [emptyVenueDetailRow()];

  return (
    <div className="rounded-xl border border-border/60 p-4 bg-secondary/10 space-y-4">
      <div>
        <h4 className="text-[0.8125rem] text-foreground" style={{ fontWeight: 700 }}>
          Venue Details
        </h4>
        <p className="text-[0.75rem] text-muted-foreground mt-0.5">
          Add rows shown on the event page (header + description). Default icon is a check mark.
        </p>
      </div>

      {rows.map((row, index) => (
        <div
          key={index}
          className="rounded-lg border border-border/60 bg-card p-4 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[0.75rem] text-muted-foreground">
              <Check className="w-4 h-4 text-primary shrink-0" />
              <span style={{ fontWeight: 600 }}>Row {index + 1}</span>
            </div>
            {rows.length > 1 ? (
              <button
                type="button"
                onClick={() => removeRow(index)}
                className="p-1.5 rounded-md text-red-600 hover:bg-red-500/10"
                title="Remove"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            ) : null}
          </div>
          <div>
            <label
              className="text-[0.6875rem] text-muted-foreground mb-1.5 block uppercase tracking-wider"
              style={{ fontWeight: 600 }}
            >
              Header
            </label>
            <input
              type="text"
              value={row.header}
              onChange={(e) => updateRow(index, { header: e.target.value })}
              placeholder="e.g. Location, Meetup Point"
              className={inputClass}
            />
          </div>
          <div>
            <label
              className="text-[0.6875rem] text-muted-foreground mb-1.5 block uppercase tracking-wider"
              style={{ fontWeight: 600 }}
            >
              Description
            </label>
            <textarea
              value={row.description}
              onChange={(e) => updateRow(index, { description: e.target.value })}
              rows={2}
              placeholder="Details for this row..."
              className={`${inputClass} resize-y min-h-[4rem]`}
            />
          </div>
          <div>
            <label
              className="text-[0.6875rem] text-muted-foreground mb-1.5 block uppercase tracking-wider"
              style={{ fontWeight: 600 }}
            >
              Link (optional)
            </label>
            <input
              type="url"
              value={row.link ?? ""}
              onChange={(e) => updateRow(index, { link: e.target.value })}
              placeholder="https://maps.google.com/... (for Open Map button)"
              className={inputClass}
            />
          </div>
        </div>
      ))}

      <button
        type="button"
        onClick={addRow}
        className="flex items-center gap-2 text-[0.75rem] text-primary hover:underline"
        style={{ fontWeight: 600 }}
      >
        <Plus className="w-4 h-4" /> Add another row
      </button>
    </div>
  );
}
