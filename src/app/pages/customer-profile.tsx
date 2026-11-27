import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { Calendar, IndianRupee, Ticket, Clock, MapPin, Mail, Phone, User, CreditCard, Info, X, Eye } from "lucide-react";
import { toast } from "sonner";
import API from "../../api/api";
type StoredCustomer = {
  id?: number;
  name?: string;
  email?: string;
  phone?: string;
  city?: string;
  status?: string;
  role?: string;
};

type EventLite = {
  id?: number;
  title?: string;
  location?: string;
  event_date?: string;
  event_end_date?: string;
};

type TicketBreakdownRow = { type?: string; qty?: number; count?: number; unit_price?: number };

type PaidBookingRow = {
  id?: number;
  booking_id?: string;
  event_date?: string;
  total_amount?: number;
  service_charge_percent?: number | null;
  service_charges?: number;
  net_settlement?: number;
  total_tickets?: number;
  adult_count?: number;
  child_count?: number;
  senior_count?: number;
  ticket_breakdown?: TicketBreakdownRow[] | string | null;
  order_id?: string;
  payment_id?: string;
  used_at?: string | null;
  payment_status?: string;
  event?: EventLite;
  createdAt?: string;
};

type PendingBookingRow = {
  id?: number;
  pending_id?: string;
  event_id?: number;
  event_date?: string;
  total_amount?: number;
  service_charge_percent?: number | null;
  service_charges?: number;
  net_settlement?: number;
  total_tickets?: number;
  adult_count?: number;
  child_count?: number;
  senior_count?: number;
  ticket_breakdown?: TicketBreakdownRow[] | string | null;
  order_id?: string;
  event?: EventLite;
  createdAt?: string;
};

function parseTicketBreakdown(
  raw: TicketBreakdownRow[] | string | null | undefined,
): Array<{ type: string; qty: number }> {
  let rows: unknown = raw;
  if (typeof rows === "string") {
    try {
      rows = JSON.parse(rows);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(rows)) return [];
  return rows
    .map((item) => {
      const row = item as TicketBreakdownRow;
      const type = String(row?.type ?? "").trim();
      const qty = Math.max(0, Math.round(Number(row?.qty ?? row?.count) || 0));
      return { type, qty };
    })
    .filter((r) => r.type && r.qty > 0);
}

function formatTicketCountsLabel(row: {
  adult_count?: number;
  child_count?: number;
  senior_count?: number;
  total_tickets?: number;
  ticket_breakdown?: TicketBreakdownRow[] | string | null;
}): string {
  const breakdown = parseTicketBreakdown(row.ticket_breakdown);
  if (breakdown.length > 0) {
    return breakdown.map((r) => `${r.type} ${r.qty}`).join(" · ");
  }
  return `A ${Number(row.adult_count ?? 0)} · C ${Number(row.child_count ?? 0)} · S ${Number(row.senior_count ?? 0)}`;
}

function formatDate(d: string | undefined): string {
  if (!d) return "—";
  try {
    return new Date(d).toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return d;
  }
}

function formatRupeesCell(value: number | undefined | null): string {
  if (value == null || Number.isNaN(Number(value))) return "—";
  return Number(value).toLocaleString();
}

/** Pending row: DB `event_date` may be empty; use linked event dates. */
function pendingVisitDate(row: PendingBookingRow): string | undefined {
  const raw = row.event_date || row.event?.event_date || row.event?.event_end_date;
  if (raw == null || String(raw).trim() === "") return undefined;
  return String(raw);
}

function ticketCountsForPending(row: PendingBookingRow): { adult: number; child: number; senior: number } {
  let adult = Number(row.adult_count ?? 0);
  let child = Number(row.child_count ?? 0);
  let senior = Number(row.senior_count ?? 0);
  const total = Number(row.total_tickets ?? 0);
  if (adult + child + senior === 0 && total > 0) {
    adult = total;
  }
  if (adult + child + senior === 0) {
    adult = 1;
  }
  return { adult, child, senior };
}

/** Opens booking flow with same pending id so CCAvenue can complete payment. */
function pendingBookingPayHref(row: PendingBookingRow): string | null {
  const eventId = row.event?.id ?? row.event_id;
  if (eventId == null || !row.pending_id) return null;
  const { adult, child, senior } = ticketCountsForPending(row);
  const q = new URLSearchParams({
    adult: String(adult),
    child: String(child),
    senior: String(senior),
    pending: String(row.pending_id),
  });
  const breakdown = parseTicketBreakdown(row.ticket_breakdown);
  if (breakdown.length > 0) {
    q.set("tq", JSON.stringify(breakdown.map((r) => ({ type: r.type, qty: r.qty }))));
  }
  const visit = pendingVisitDate(row);
  if (visit) {
    q.set("date", visit.split("T")[0]);
  }
  return `/booking/${eventId}?${q.toString()}`;
}

export function CustomerProfilePage() {
  const navigate = useNavigate();
  const [user, setUser] = useState<StoredCustomer | null>(null);
  const [paid, setPaid] = useState<PaidBookingRow[]>([]);
  const [pending, setPending] = useState<PendingBookingRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [booted, setBooted] = useState(false);
  const [ticketOpen, setTicketOpen] = useState(false);
  const [activeTicket, setActiveTicket] = useState<PaidBookingRow | null>(null);

  useEffect(() => {
    document.title = "My profile | LocalBuzz";
    const token = localStorage.getItem("token");
    const raw = localStorage.getItem("user");
    if (!token || !raw) {
      navigate("/login/customer", { replace: true, state: { redirectTo: "/profile" } });
      return;
    }
    let parsed: StoredCustomer;
    try {
      parsed = JSON.parse(raw) as StoredCustomer;
    } catch {
      navigate("/login/customer", { replace: true, state: { redirectTo: "/profile" } });
      return;
    }
    if (parsed.role !== "customer") {
      toast.error("Sign in as a customer to view this page");
      navigate("/", { replace: true });
      return;
    }
    setUser(parsed);
    setBooted(true);

    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        const [paidRes, pendRes] = await Promise.all([
          API.get("/get-bookings"),
          API.get("/get-pending-bookings"),
        ]);
        if (cancelled) return;
        setPaid(Array.isArray(paidRes.data?.bookings) ? paidRes.data.bookings : []);
        setPending(Array.isArray(pendRes.data?.bookings) ? pendRes.data.bookings : []);
      } catch (err: unknown) {
        const ax = err as { response?: { data?: { message?: string } } };
        toast.error(ax.response?.data?.message || "Could not load bookings");
        if (!cancelled) {
          setPaid([]);
          setPending([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [navigate]);

  useEffect(() => {
    if (!ticketOpen) {
      setActiveTicket(null);
    }
  }, [ticketOpen]);

  if (!booted || !user) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center text-muted-foreground text-[0.875rem]">
        Loading…
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <div className="bg-purple-deep text-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-12">
          <h1 className="text-[1.5rem] md:text-[1.75rem] tracking-tight" style={{ fontWeight: 700 }}>
            My profile
          </h1>
          <p className="mt-1 text-[0.875rem] text-white/70">Your account details and bookings</p>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-10 space-y-8">
        {ticketOpen && activeTicket ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setTicketOpen(false)}
            />
            <div className="relative w-full max-w-xl bg-background rounded-2xl shadow-2xl overflow-hidden border border-border">
              <div className="h-1.5 w-full bg-gradient-to-r from-purple-vibrant via-primary to-purple-glow" />
              <div className="flex items-center justify-between px-6 py-4 border-b border-border/60">
                <div className="flex items-center gap-2">
                  <Ticket className="w-4 h-4 text-primary" />
                  <h3 className="text-[0.9375rem] text-foreground" style={{ fontWeight: 800 }}>
                    Ticket
                  </h3>
                </div>
                <button
                  onClick={() => setTicketOpen(false)}
                  className="w-9 h-9 rounded-lg flex items-center justify-center text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="px-6 py-5 space-y-4">
                <div className="rounded-xl border border-border bg-card/40 p-4">
                  <p className="text-[0.75rem] text-muted-foreground uppercase tracking-wider" style={{ fontWeight: 700 }}>
                    Booking ID
                  </p>
                  <p className="font-mono text-[1.125rem] text-foreground" style={{ fontWeight: 800 }}>
                    {activeTicket.booking_id || "—"}
                  </p>
                  <p className="text-[0.8125rem] text-muted-foreground mt-1">
                    {activeTicket.event?.title || "Event"}
                    {activeTicket.event?.location ? ` • ${activeTicket.event.location}` : ""}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-xl border border-border p-4">
                    <p className="text-[0.75rem] text-muted-foreground uppercase tracking-wider" style={{ fontWeight: 700 }}>
                      Visit date
                    </p>
                    <p className="text-[0.9375rem] text-foreground mt-1" style={{ fontWeight: 700 }}>
                      {formatDate(activeTicket.event_date)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border p-4">
                    <p className="text-[0.75rem] text-muted-foreground uppercase tracking-wider" style={{ fontWeight: 700 }}>
                      Tickets
                    </p>
                    <p className="text-[0.9375rem] text-foreground mt-1" style={{ fontWeight: 700 }}>
                      {formatTicketCountsLabel(activeTicket)}{" "}
                      <span className="text-muted-foreground">
                        (Total {Number(activeTicket.total_tickets ?? 0) || "—"})
                      </span>
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-xl border border-border p-4">
                    <p className="text-[0.75rem] text-muted-foreground uppercase tracking-wider" style={{ fontWeight: 700 }}>
                      Amount
                    </p>
                    <p className="text-[0.9375rem] text-foreground mt-1 tabular-nums" style={{ fontWeight: 800 }}>
                      ₹{formatRupeesCell(activeTicket.total_amount)}
                    </p>
                  </div>
                  {activeTicket.coupon_code ? (
                    <div className="rounded-xl border border-green-500/20 bg-green-500/5 p-4">
                      <p className="text-[0.75rem] text-muted-foreground uppercase tracking-wider" style={{ fontWeight: 700 }}>
                        Coupon
                      </p>
                      <p className="text-[0.8125rem] font-mono text-primary mt-1" style={{ fontWeight: 800 }}>
                        {String(activeTicket.coupon_code)}
                      </p>
                      <p className="text-[0.6875rem] text-green-600 mt-0.5 tabular-nums" style={{ fontWeight: 700 }}>
                        −₹{formatRupeesCell(activeTicket.coupon_discount)}
                      </p>
                    </div>
                  ) : null}
                  <div className="rounded-xl border border-border p-4">
                    <p className="text-[0.75rem] text-muted-foreground uppercase tracking-wider" style={{ fontWeight: 700 }}>
                      Order ID
                    </p>
                    <p className="text-[0.8125rem] text-foreground mt-1 font-mono break-all" style={{ fontWeight: 700 }}>
                      {activeTicket.order_id || "—"}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border p-4">
                    <p className="text-[0.75rem] text-muted-foreground uppercase tracking-wider" style={{ fontWeight: 700 }}>
                      Payment ID
                    </p>
                    <p className="text-[0.8125rem] text-foreground mt-1 font-mono break-all" style={{ fontWeight: 700 }}>
                      {activeTicket.payment_id || "—"}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : null}

        <section className="bg-card rounded-xl border border-border/60 p-5 md:p-6">
          <h2 className="text-[0.9375rem] text-foreground mb-4 flex items-center gap-2" style={{ fontWeight: 700 }}>
            <User className="w-4 h-4 text-primary" />
            Account information
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[0.875rem]">
            <div>
              <p className="text-muted-foreground text-[0.6875rem] uppercase tracking-wider mb-1" style={{ fontWeight: 600 }}>
                Name
              </p>
              <p className="text-foreground" style={{ fontWeight: 600 }}>
                {user?.name || "—"}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground text-[0.6875rem] uppercase tracking-wider mb-1" style={{ fontWeight: 600 }}>
                Status
              </p>
              <p className="text-foreground capitalize">{user?.status || "—"}</p>
            </div>
            <div className="flex items-start gap-2">
              <Mail className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
              <div>
                <p className="text-muted-foreground text-[0.6875rem] uppercase tracking-wider mb-1" style={{ fontWeight: 600 }}>
                  Email
                </p>
                <p className="text-foreground break-all">{user?.email || "—"}</p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Phone className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
              <div>
                <p className="text-muted-foreground text-[0.6875rem] uppercase tracking-wider mb-1" style={{ fontWeight: 600 }}>
                  Phone
                </p>
                <p className="text-foreground">{user?.phone || "—"}</p>
              </div>
            </div>
            <div className="sm:col-span-2">
              <p className="text-muted-foreground text-[0.6875rem] uppercase tracking-wider mb-1" style={{ fontWeight: 600 }}>
                City
              </p>
              <p className="text-foreground">{user?.city || "—"}</p>
            </div>
          </div>
        </section>

        <section className="bg-card rounded-xl border border-border/60 overflow-hidden">
          <div className="px-5 py-4 border-b border-border/60 flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-500" />
            <h2 className="text-[0.9375rem] text-foreground" style={{ fontWeight: 700 }}>
              Pending bookings
            </h2>
            <span className="text-[0.75rem] text-muted-foreground">
              (payment not completed) · Visit date = event day you selected
            </span>
          </div>
          {loading ? (
            <p className="p-8 text-center text-muted-foreground text-[0.875rem]">Loading…</p>
          ) : pending.length === 0 ? (
            <p className="p-8 text-center text-muted-foreground text-[0.875rem]">No pending bookings</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-[0.8125rem]">
                <thead>
                  <tr className="border-b border-border/60 bg-secondary/20">
                    <th className="text-left px-4 py-3 text-muted-foreground" style={{ fontWeight: 600 }}>
                      Event
                    </th>
                    <th className="text-left px-4 py-3 text-muted-foreground" style={{ fontWeight: 600 }}>
                      Visit date
                    </th>
                    <th className="text-left px-4 py-3 text-muted-foreground" style={{ fontWeight: 600 }}>
                      Tickets
                    </th>
                    <th className="text-left px-4 py-3 text-muted-foreground" style={{ fontWeight: 600 }}>
                      Gross
                    </th>
                    <th className="text-left px-4 py-3 text-muted-foreground" style={{ fontWeight: 600 }}>
                      Coupon
                    </th>
                    <th className="text-left px-4 py-3 text-muted-foreground" style={{ fontWeight: 600 }}>
                      Service charges
                    </th>
                    <th className="text-left px-4 py-3 text-muted-foreground" style={{ fontWeight: 600 }}>
                      Net settlement
                    </th>
                    <th className="text-left px-4 py-3 text-muted-foreground" style={{ fontWeight: 600 }}>
                      Ref
                    </th>
                    <th className="text-right px-4 py-3 text-muted-foreground" style={{ fontWeight: 600 }}>
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {pending.map((row) => {
                    const payHref = pendingBookingPayHref(row);
                    return (
                    <tr key={row.id ?? row.pending_id} className="border-b border-border/40 hover:bg-secondary/10">
                      <td className="px-4 py-3">
                        {row.event?.id != null ? (
                          <Link to={`/event/${row.event.id}`} className="text-primary hover:underline" style={{ fontWeight: 600 }}>
                            {row.event?.title || "Event"}
                          </Link>
                        ) : (
                          <span style={{ fontWeight: 600 }}>{row.event?.title || "—"}</span>
                        )}
                        {row.event?.location ? (
                          <p className="text-[0.75rem] text-muted-foreground flex items-center gap-1 mt-0.5">
                            <MapPin className="w-3 h-3 shrink-0" />
                            {row.event.location}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" />
                          {formatDate(pendingVisitDate(row))}
                        </span>
                      </td>
                      <td className="px-4 py-3">{row.total_tickets ?? "—"}</td>
                      <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                        <span className="inline-flex items-center gap-0.5">
                          <IndianRupee className="w-3.5 h-3.5" />
                          {formatRupeesCell(row.total_amount)}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {row.coupon_code ? (
                          <div>
                            <p className="font-mono text-primary text-[0.75rem]" style={{ fontWeight: 700 }}>
                              {String(row.coupon_code)}
                            </p>
                            <p className="text-[0.6875rem] text-green-600 tabular-nums" style={{ fontWeight: 600 }}>
                              −₹{formatRupeesCell(row.coupon_discount)}
                            </p>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                        <span className="inline-flex items-center gap-0.5">
                          <IndianRupee className="w-3.5 h-3.5" />
                          {formatRupeesCell(row.service_charges ?? 0)}
                          {row.service_charge_percent != null &&
                          Number.isFinite(Number(row.service_charge_percent)) ? (
                            <span
                              className="text-muted-foreground"
                              title={`Service charges ${row.service_charge_percent}% by category`}
                            >
                              <Info className="w-3 h-3" aria-hidden />
                              <span className="sr-only">
                                Service charges {row.service_charge_percent}% by category
                              </span>
                            </span>
                          ) : null}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap tabular-nums text-emerald-800" style={{ fontWeight: 600 }}>
                        <span className="inline-flex items-center gap-0.5">
                          <IndianRupee className="w-3.5 h-3.5" />
                          {formatRupeesCell(
                            row.net_settlement ??
                              (row.total_amount != null
                                ? Number(row.total_amount) - Number(row.service_charges ?? 0)
                                : undefined)
                          )}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground font-mono text-[0.75rem]">{row.pending_id || "—"}</td>
                      <td className="px-4 py-3 text-right">
                        {payHref ? (
                          <Link
                            to={payHref}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-white text-[0.75rem] hover:bg-primary/90 transition-colors"
                            style={{ fontWeight: 600 }}
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            Pay now
                          </Link>
                        ) : (
                          <span className="text-[0.75rem] text-muted-foreground">—</span>
                        )}
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="bg-card rounded-xl border border-border/60 overflow-hidden">
          <div className="px-5 py-4 border-b border-border/60 flex items-center gap-2">
            <Ticket className="w-4 h-4 text-primary" />
            <h2 className="text-[0.9375rem] text-foreground" style={{ fontWeight: 700 }}>
              My bookings
            </h2>
            <span className="text-[0.75rem] text-muted-foreground">(paid)</span>
          </div>
          {loading ? (
            <p className="p-8 text-center text-muted-foreground text-[0.875rem]">Loading…</p>
          ) : paid.length === 0 ? (
            <p className="p-8 text-center text-muted-foreground text-[0.875rem]">No bookings yet</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-[0.8125rem]">
                <thead>
                  <tr className="border-b border-border/60 bg-secondary/20">
                    <th className="text-left px-4 py-3 text-muted-foreground" style={{ fontWeight: 600 }}>
                      Event
                    </th>
                    <th className="text-left px-4 py-3 text-muted-foreground" style={{ fontWeight: 600 }}>
                      Visit date
                    </th>
                    <th className="text-left px-4 py-3 text-muted-foreground" style={{ fontWeight: 600 }}>
                      Tickets
                    </th>
                    <th className="text-left px-4 py-3 text-muted-foreground" style={{ fontWeight: 600 }}>
                      Breakdown
                    </th>
                    <th className="text-left px-4 py-3 text-muted-foreground" style={{ fontWeight: 600 }}>
                      Used
                    </th>
                    <th className="text-left px-4 py-3 text-muted-foreground" style={{ fontWeight: 600 }}>
                      Gross
                    </th>
                    <th className="text-left px-4 py-3 text-muted-foreground" style={{ fontWeight: 600 }}>
                      Coupon
                    </th>
                    <th className="text-left px-4 py-3 text-muted-foreground" style={{ fontWeight: 600 }}>
                      Service charges
                    </th>
                    <th className="text-left px-4 py-3 text-muted-foreground" style={{ fontWeight: 600 }}>
                      Net settlement
                    </th>
                    <th className="text-left px-4 py-3 text-muted-foreground" style={{ fontWeight: 600 }}>
                      Booking ID
                    </th>
                    <th className="text-right px-4 py-3 text-muted-foreground" style={{ fontWeight: 600 }}>
                      Ticket
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {paid.map((row) => (
                    <tr key={row.id ?? row.booking_id} className="border-b border-border/40 hover:bg-secondary/10">
                      <td className="px-4 py-3">
                        {row.event?.id != null ? (
                          <Link to={`/event/${row.event.id}`} className="text-primary hover:underline" style={{ fontWeight: 600 }}>
                            {row.event?.title || "Event"}
                          </Link>
                        ) : (
                          <span style={{ fontWeight: 600 }}>{row.event?.title || "—"}</span>
                        )}
                        {row.event?.location ? (
                          <p className="text-[0.75rem] text-muted-foreground flex items-center gap-1 mt-0.5">
                            <MapPin className="w-3 h-3 shrink-0" />
                            {row.event.location}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" />
                          {formatDate(row.event_date)}
                        </span>
                      </td>
                      <td className="px-4 py-3">{row.total_tickets ?? "—"}</td>
                      <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                        {formatTicketCountsLabel(row)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {row.used_at ? (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-green-500/10 text-green-700 text-[0.75rem]" style={{ fontWeight: 700 }}>
                            Yes
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-700 text-[0.75rem]" style={{ fontWeight: 700 }}>
                            No
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                        <span className="inline-flex items-center gap-0.5">
                          <IndianRupee className="w-3.5 h-3.5" />
                          {formatRupeesCell(row.total_amount)}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {row.coupon_code ? (
                          <div>
                            <p className="font-mono text-primary text-[0.75rem]" style={{ fontWeight: 700 }}>
                              {String(row.coupon_code)}
                            </p>
                            <p className="text-[0.6875rem] text-green-600 tabular-nums" style={{ fontWeight: 600 }}>
                              −₹{formatRupeesCell(row.coupon_discount)}
                            </p>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                        <span className="inline-flex items-center gap-0.5">
                          <IndianRupee className="w-3.5 h-3.5" />
                          {formatRupeesCell(row.service_charges ?? 0)}
                          {row.service_charge_percent != null &&
                          Number.isFinite(Number(row.service_charge_percent)) ? (
                            <span
                              className="text-muted-foreground"
                              title={`Service charges ${row.service_charge_percent}% by category`}
                            >
                              <Info className="w-3 h-3" aria-hidden />
                              <span className="sr-only">
                                Service charges {row.service_charge_percent}% by category
                              </span>
                            </span>
                          ) : null}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap tabular-nums text-emerald-800" style={{ fontWeight: 600 }}>
                        <span className="inline-flex items-center gap-0.5">
                          <IndianRupee className="w-3.5 h-3.5" />
                          {formatRupeesCell(
                            row.net_settlement ??
                              (row.total_amount != null
                                ? Number(row.total_amount) - Number(row.service_charges ?? 0)
                                : undefined)
                          )}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground font-mono text-[0.75rem]">{row.booking_id || "—"}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTicket(row);
                            setTicketOpen(true);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border text-[0.75rem] text-foreground hover:bg-secondary transition-colors"
                          style={{ fontWeight: 700 }}
                        >
                          <Eye className="w-3.5 h-3.5" />
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
