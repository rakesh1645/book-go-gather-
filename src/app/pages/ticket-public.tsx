import { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router";
import { motion } from "motion/react";
import { Calendar, IndianRupee, MapPin, Ticket, Shield, AlertTriangle } from "lucide-react";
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
  adult_count?: number;
  child_count?: number;
  senior_count?: number;
  ticket_breakdown?: Array<{ type?: string; qty?: number; count?: number }> | string | null;
  total_tickets?: number;
  total_amount?: number;
  payment_status?: string;
  status?: string;
  event?: EventLite;
  createdAt?: string;
};

function formatTicketCountsLabel(ticket: TicketRow): string {
  let rows: unknown = ticket.ticket_breakdown;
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
        const row = item as { type?: string; qty?: number; count?: number };
        const type = String(row?.type ?? "").trim();
        const qty = Math.max(0, Math.round(Number(row?.qty ?? row?.count) || 0));
        return type && qty > 0 ? `${type} ${qty}` : "";
      })
      .filter(Boolean);
    if (parts.length > 0) return parts.join(" · ");
  }
  return `A ${Number(ticket.adult_count ?? 0)} · C ${Number(ticket.child_count ?? 0)} · S ${Number(ticket.senior_count ?? 0)}`;
}

function formatDate(d: string | undefined | null): string {
  if (!d) return "—";
  try {
    return new Date(String(d)).toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return String(d);
  }
}

function rupees(n: number | undefined | null): string {
  if (n == null || Number.isNaN(Number(n))) return "—";
  return Number(n).toLocaleString("en-IN");
}

export function PublicTicketPage() {
  const { bookingId } = useParams();
  const [searchParams] = useSearchParams();
  const token = useMemo(() => String(searchParams.get("token") || "").trim(), [searchParams]);
  const [loading, setLoading] = useState(true);
  const [ticket, setTicket] = useState<TicketRow | null>(null);
  const [error, setError] = useState<string>("");

  useEffect(() => {
    document.title = "Ticket | Go Gather Hub";
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError("");
      setTicket(null);
      try {
        if (!bookingId) throw new Error("Booking id missing");
        if (!token) throw new Error("Token missing");
        const res = await API.get(`/public-ticket/${encodeURIComponent(String(bookingId))}`, {
          params: { token },
        });
        const row = (res.data?.ticket || null) as TicketRow | null;
        if (!cancelled) setTicket(row);
      } catch (e: unknown) {
        const msg =
          (e as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          (e instanceof Error ? e.message : "Could not load ticket");
        if (!cancelled) setError(msg);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [bookingId, token]);

  const totalTickets =
    Number(ticket?.total_tickets ?? 0) ||
    Number(ticket?.adult_count ?? 0) + Number(ticket?.child_count ?? 0) + Number(ticket?.senior_count ?? 0);

  return (
    <div className="min-h-screen bg-background">
      <div className="bg-purple-deep text-white">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <h1 className="text-[1.5rem] md:text-[1.75rem] tracking-tight" style={{ fontWeight: 800 }}>
            Ticket
          </h1>
          <p className="mt-1 text-[0.875rem] text-white/70">
            Verified ticket details (no login required)
          </p>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {loading ? (
          <p className="text-center text-muted-foreground text-[0.875rem]">Loading…</p>
        ) : error ? (
          <div className="bg-card rounded-xl border border-border/60 p-6">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-500 mt-0.5" />
              <div>
                <p className="text-foreground" style={{ fontWeight: 800 }}>
                  Could not open ticket
                </p>
                <p className="text-[0.875rem] text-muted-foreground mt-1">{error}</p>
                <Link
                  to="/"
                  className="inline-flex items-center gap-2 mt-4 px-4 py-2 rounded-lg bg-primary text-white text-[0.8125rem]"
                  style={{ fontWeight: 700 }}
                >
                  Back to home
                </Link>
              </div>
            </div>
          </div>
        ) : !ticket ? (
          <p className="text-center text-muted-foreground text-[0.875rem]">Ticket not found</p>
        ) : (
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}>
            <div className="bg-card rounded-2xl border border-border/60 overflow-hidden">
              <div className="h-1.5 w-full bg-gradient-to-r from-purple-vibrant via-primary to-purple-glow" />
              <div className="p-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-[0.75rem] text-muted-foreground uppercase tracking-wider" style={{ fontWeight: 700 }}>
                      Booking ID
                    </p>
                    <p className="font-mono text-[1.125rem] text-foreground" style={{ fontWeight: 900 }}>
                      {ticket.booking_id || "—"}
                    </p>
                    <p className="text-[0.875rem] text-foreground mt-2" style={{ fontWeight: 800 }}>
                      {ticket.event?.title || "Event"}
                    </p>
                    {ticket.event?.location ? (
                      <p className="text-[0.8125rem] text-muted-foreground flex items-center gap-1 mt-1">
                        <MapPin className="w-3.5 h-3.5" />
                        {ticket.event.location}
                      </p>
                    ) : null}
                  </div>
                  <div className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-green-500/10 border border-green-500/20 text-[0.75rem] text-green-700">
                    <Shield className="w-4 h-4" />
                    <span style={{ fontWeight: 800 }}>Verified</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-5">
                  <div className="rounded-xl border border-border/60 p-4">
                    <p className="text-[0.6875rem] text-muted-foreground uppercase tracking-wider" style={{ fontWeight: 700 }}>
                      Visit date
                    </p>
                    <p className="text-[0.9375rem] text-foreground mt-1" style={{ fontWeight: 800 }}>
                      {formatDate(ticket.event_date)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border/60 p-4">
                    <p className="text-[0.6875rem] text-muted-foreground uppercase tracking-wider" style={{ fontWeight: 700 }}>
                      Tickets
                    </p>
                    <p className="text-[0.9375rem] text-foreground mt-1" style={{ fontWeight: 800 }}>
                      {formatTicketCountsLabel(ticket)}{" "}
                      <span className="text-muted-foreground">(Total {totalTickets || "—"})</span>
                    </p>
                  </div>
                  <div className="rounded-xl border border-border/60 p-4">
                    <p className="text-[0.6875rem] text-muted-foreground uppercase tracking-wider" style={{ fontWeight: 700 }}>
                      Amount paid
                    </p>
                    <p className="text-[0.9375rem] text-foreground mt-1 tabular-nums inline-flex items-center gap-0.5" style={{ fontWeight: 900 }}>
                      <IndianRupee className="w-4 h-4" />
                      {rupees(ticket.total_amount)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border/60 p-4">
                    <p className="text-[0.6875rem] text-muted-foreground uppercase tracking-wider" style={{ fontWeight: 700 }}>
                      Ticket
                    </p>
                    <p className="text-[0.9375rem] text-foreground mt-1 inline-flex items-center gap-2" style={{ fontWeight: 800 }}>
                      <Ticket className="w-4 h-4 text-primary" />
                      #{ticket.id ?? "—"}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}

