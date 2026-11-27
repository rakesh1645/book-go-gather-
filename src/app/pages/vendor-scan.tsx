import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import { motion } from "motion/react";
import { toast } from "sonner";
import {
  Calendar,
  CheckCircle2,
  IndianRupee,
  MapPin,
  Shield,
  Ticket,
  XCircle,
} from "lucide-react";
import API from "../../api/api";

type EventLite = {
  id?: number;
  title?: string;
  location?: string;
  event_time?: string;
  duration?: string;
};

type TicketRow = {
  id?: number;
  booking_id?: string;
  event_date?: string;
  email?: string;
  adult_count?: number;
  child_count?: number;
  senior_count?: number;
  ticket_breakdown?: Array<{ type?: string; qty?: number; count?: number }> | string | null;
  total_tickets?: number;
  total_amount?: number;
  used_at?: string | null;
  event?: EventLite;
  createdAt?: string;
};

function formatTicketCountsLabel(row: TicketRow): string {
  let rows: unknown = row.ticket_breakdown;
  if (typeof rows === "string") {
    try {
      rows = JSON.parse(rows);
    } catch {
      rows = null;
    }
  }
  if (Array.isArray(rows) && rows.length > 0) {
    const parts = rows
      .map((item) => {
        const r = item as { type?: string; qty?: number; count?: number };
        const type = String(r?.type ?? "").trim();
        const qty = Math.max(0, Math.round(Number(r?.qty ?? r?.count) || 0));
        return type && qty > 0 ? `${type} ${qty}` : "";
      })
      .filter(Boolean);
    if (parts.length > 0) return parts.join(" · ");
  }
  return `A ${Number(row.adult_count ?? 0)} · C ${Number(row.child_count ?? 0)} · S ${Number(row.senior_count ?? 0)}`;
}

function formatDate(d: string | undefined | null): string {
  if (!d) return "—";
  try {
    return new Date(String(d)).toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return String(d);
  }
}

function rupees(n: number | undefined | null): string {
  if (n == null || Number.isNaN(Number(n))) return "—";
  return Number(n).toLocaleString("en-IN");
}

export function VendorScanPage() {
  const [searchParams] = useSearchParams();
  const token = useMemo(
    () => String(searchParams.get("token") || "").trim(),
    [searchParams],
  );

  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [tickets, setTickets] = useState<TicketRow[]>([]);

  useEffect(() => {
    document.title = "Ticket verification | Go Gather Hub";
  }, []);

  const fetchTickets = async () => {
    if (!token) {
      toast.error("Vendor QR token missing.");
      return;
    }
    const em = String(email || "").trim().toLowerCase();
    if (!em || !em.includes("@")) {
      toast.error("Enter a valid email");
      return;
    }
    setLoading(true);
    try {
      const res = await API.get("/vendor-scan/tickets", {
        params: { token, email: em },
      });
      setTickets(Array.isArray(res.data?.tickets) ? res.data.tickets : []);
      if ((res.data?.tickets?.length || 0) === 0) {
        toast.message(
          "No paid tickets for this email on events linked to this vendor QR. Profile may show bookings from other organizers.",
        );
      }
    } catch (e: unknown) {
      const msg =
        (e as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "Could not load tickets";
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const confirmTicket = async (row: TicketRow) => {
    if (!token) {
      toast.error("Vendor QR token missing.");
      return;
    }
    if (!row.id) {
      toast.error("Ticket id missing");
      return;
    }
    try {
      const res = await API.post("/vendor-scan/confirm", {
        token,
        ticketId: row.id,
      });
      const usedAt = String(res.data?.used_at || new Date().toISOString());
      setTickets((prev) =>
        prev.map((t) => (t.id === row.id ? { ...t, used_at: usedAt } : t)),
      );
      toast.success("Ticket confirmed");
    } catch (e: unknown) {
      const msg =
        (e as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "Could not confirm ticket";
      toast.error(msg);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="bg-purple-deep text-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <h1
            className="text-[1.5rem] md:text-[1.75rem] tracking-tight"
            style={{ fontWeight: 800 }}
          >
            Ticket verification
          </h1>
          <p className="mt-1 text-[0.875rem] text-white/70">
            Enter customer email to view and confirm tickets
          </p>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-5">
        <div className="bg-card rounded-xl border border-border/60 p-5">
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="customer@example.com"
              className="flex-1 px-4 py-3 bg-card border border-border/60 rounded-lg text-[0.875rem] outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10 transition-all"
            />
            <button
              type="button"
              disabled={loading}
              onClick={() => void fetchTickets()}
              className="px-5 py-3 rounded-lg bg-primary text-white text-[0.875rem] disabled:opacity-60"
              style={{ fontWeight: 800 }}
            >
              {loading ? "Loading…" : "Show tickets"}
            </button>
          </div>
          <div className="flex items-center gap-2 mt-3 text-[0.75rem] text-muted-foreground">
            <Shield className="w-4 h-4 text-green-500" />
            Vendor QR token is required. No login needed for customers.
          </div>
        </div>

        {tickets.length > 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25 }}
            className="bg-card rounded-xl border border-border/60 overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-border/60 flex items-center gap-2">
              <Ticket className="w-4 h-4 text-primary" />
              <h2
                className="text-[0.9375rem] text-foreground"
                style={{ fontWeight: 900 }}
              >
                Tickets
              </h2>
              <span className="text-[0.75rem] text-muted-foreground">
                ({tickets.length})
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-[0.8125rem]">
                <thead>
                  <tr className="border-b border-border/60 bg-secondary/20">
                    <th className="text-left px-4 py-3 text-muted-foreground" style={{ fontWeight: 700 }}>
                      Event
                    </th>
                    <th className="text-left px-4 py-3 text-muted-foreground" style={{ fontWeight: 700 }}>
                      Date
                    </th>
                    <th className="text-left px-4 py-3 text-muted-foreground" style={{ fontWeight: 700 }}>
                      Tickets
                    </th>
                    <th className="text-left px-4 py-3 text-muted-foreground" style={{ fontWeight: 700 }}>
                      Amount
                    </th>
                    <th className="text-left px-4 py-3 text-muted-foreground" style={{ fontWeight: 700 }}>
                      Booking ID
                    </th>
                    <th className="text-left px-4 py-3 text-muted-foreground" style={{ fontWeight: 700 }}>
                      Status
                    </th>
                    <th className="text-right px-4 py-3 text-muted-foreground" style={{ fontWeight: 700 }}>
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {tickets.map((row) => {
                    const used = Boolean(row.used_at);
                    const adult = Number(row.adult_count ?? 0);
                    const child = Number(row.child_count ?? 0);
                    const senior = Number(row.senior_count ?? 0);
                    const total = Number(row.total_tickets ?? adult + child + senior);
                    return (
                      <tr key={row.id ?? row.booking_id} className="border-b border-border/40 hover:bg-secondary/10">
                        <td className="px-4 py-3">
                          <p className="text-foreground" style={{ fontWeight: 800 }}>
                            {row.event?.title || "Event"}
                          </p>
                          {row.event?.location ? (
                            <p className="text-[0.75rem] text-muted-foreground flex items-center gap-1 mt-0.5">
                              <MapPin className="w-3 h-3" /> {row.event.location}
                            </p>
                          ) : null}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5" />
                            {formatDate(row.event_date)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                          {formatTicketCountsLabel(row)}{" "}
                          <span className="text-muted-foreground">(Total {total})</span>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                          <span className="inline-flex items-center gap-0.5">
                            <IndianRupee className="w-3.5 h-3.5" />
                            {rupees(row.total_amount)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground font-mono text-[0.75rem]">
                          {row.booking_id || "—"}
                        </td>
                        <td className="px-4 py-3">
                          {used ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-green-500/10 text-green-700 text-[0.75rem]" style={{ fontWeight: 800 }}>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Confirmed
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-700 text-[0.75rem]" style={{ fontWeight: 800 }}>
                              <XCircle className="w-3.5 h-3.5" />
                              Not used
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            disabled={used}
                            onClick={() => void confirmTicket(row)}
                            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-primary text-white text-[0.75rem] disabled:opacity-60 disabled:pointer-events-none"
                            style={{ fontWeight: 800 }}
                          >
                            Confirm ticket
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </motion.div>
        ) : null}
      </div>
    </div>
  );
}

