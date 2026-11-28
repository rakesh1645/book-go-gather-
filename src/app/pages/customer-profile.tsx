import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  Calendar,
  Ticket,
  Clock,
  MapPin,
  Mail,
  Phone,
  User,
  CreditCard,
  Info,
  X,
  Eye,
  ShieldCheck,
  Search,
  CheckCircle2,
  ArrowRight,
  Tag,
} from "lucide-react";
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
  coupon_code?: string | null;
  coupon_discount?: number | null;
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
  coupon_code?: string | null;
  coupon_discount?: number | null;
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
    return breakdown.map((r) => `${r.type} × ${r.qty}`).join(" · ");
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

function computeNetAmount(row: {
  net_settlement?: number;
  total_amount?: number;
  service_charges?: number;
}): number | undefined {
  if (row.net_settlement != null) return row.net_settlement;
  if (row.total_amount != null) {
    return Number(row.total_amount) - Number(row.service_charges ?? 0);
  }
  return undefined;
}

function getInitials(name: string | undefined): string {
  const parts = String(name ?? "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "U";
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || "")
    .join("");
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
  const [activeTab, setActiveTab] = useState<"all" | "pending" | "paid">("all");
  const [searchQuery, setSearchQuery] = useState("");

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

  const totalSpent = useMemo(
    () => paid.reduce((sum, row) => sum + (Number(row.total_amount) || 0), 0),
    [paid],
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredPending = useMemo(() => {
    if (!normalizedQuery) return pending;
    return pending.filter((row) => {
      const hay = `${row.event?.title ?? ""} ${row.event?.location ?? ""} ${row.pending_id ?? ""}`.toLowerCase();
      return hay.includes(normalizedQuery);
    });
  }, [pending, normalizedQuery]);

  const filteredPaid = useMemo(() => {
    if (!normalizedQuery) return paid;
    return paid.filter((row) => {
      const hay = `${row.event?.title ?? ""} ${row.event?.location ?? ""} ${row.booking_id ?? ""}`.toLowerCase();
      return hay.includes(normalizedQuery);
    });
  }, [paid, normalizedQuery]);

  if (!booted || !user) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center text-muted-foreground text-[0.875rem]">
        Loading…
      </div>
    );
  }

  const showPendingSection = activeTab === "all" || activeTab === "pending";
  const showPaidSection = activeTab === "all" || activeTab === "paid";

  return (
    <div className="min-h-screen bg-background">
      {/* Profile Hero Header */}
      <div className="bg-gradient-to-br from-purple-deep via-[#221452] to-purple-mid text-white border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-10">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-white/10 border border-white/20 backdrop-blur-sm flex items-center justify-center text-[1.125rem] sm:text-[1.25rem] font-bold text-white shrink-0 shadow-inner">
                {getInitials(user.name)}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-[1.375rem] sm:text-[1.625rem] tracking-tight truncate" style={{ fontWeight: 700 }}>
                    {user.name || "My profile"}
                  </h1>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[0.6875rem] bg-emerald-400/15 text-emerald-300 border border-emerald-400/25 capitalize shrink-0" style={{ fontWeight: 600 }}>
                    <CheckCircle2 className="w-3 h-3" />
                    {user.status || "Active"}
                  </span>
                </div>
                <p className="mt-1 text-[0.8125rem] sm:text-[0.875rem] text-white/75 truncate">
                  {user.email || "Your account details and bookings"}
                  {user.city ? ` · ${user.city}` : ""}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5 sm:gap-3 shrink-0">
              <div className="rounded-xl bg-white/8 border border-white/12 px-3.5 sm:px-4 py-2.5 backdrop-blur-sm">
                <p className="text-[0.6875rem] text-white/65 uppercase tracking-wider" style={{ fontWeight: 600 }}>
                  Confirmed
                </p>
                <p className="text-[1.125rem] sm:text-[1.25rem] text-white mt-0.5 tabular-nums" style={{ fontWeight: 700 }}>
                  {loading ? "—" : paid.length}
                </p>
              </div>
              <div className="rounded-xl bg-white/8 border border-white/12 px-3.5 sm:px-4 py-2.5 backdrop-blur-sm">
                <p className="text-[0.6875rem] text-white/65 uppercase tracking-wider" style={{ fontWeight: 600 }}>
                  Pending
                </p>
                <p className="text-[1.125rem] sm:text-[1.25rem] text-amber-300 mt-0.5 tabular-nums" style={{ fontWeight: 700 }}>
                  {loading ? "—" : pending.length}
                </p>
              </div>
              <div className="rounded-xl bg-white/8 border border-white/12 px-3.5 sm:px-4 py-2.5 backdrop-blur-sm">
                <p className="text-[0.6875rem] text-white/65 uppercase tracking-wider" style={{ fontWeight: 600 }}>
                  Total spent
                </p>
                <p className="text-[1.125rem] sm:text-[1.25rem] text-white mt-0.5 tabular-nums" style={{ fontWeight: 700 }}>
                  {loading ? "—" : `₹${totalSpent.toLocaleString()}`}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8 space-y-6">
        {/* Ticket Modal */}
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
                    Ticket Details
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
                <div className="rounded-xl border border-border bg-secondary/25 p-4">
                  <p className="text-[0.6875rem] text-muted-foreground uppercase tracking-wider" style={{ fontWeight: 700 }}>
                    Booking ID
                  </p>
                  <p className="font-mono text-[1.125rem] text-foreground mt-0.5" style={{ fontWeight: 800 }}>
                    {activeTicket.booking_id || "—"}
                  </p>
                  <p className="text-[0.8125rem] text-muted-foreground mt-1">
                    {activeTicket.event?.title || "Event"}
                    {activeTicket.event?.location ? ` · ${activeTicket.event.location}` : ""}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-xl border border-border p-4">
                    <p className="text-[0.6875rem] text-muted-foreground uppercase tracking-wider" style={{ fontWeight: 700 }}>
                      Visit date
                    </p>
                    <p className="text-[0.9375rem] text-foreground mt-1" style={{ fontWeight: 700 }}>
                      {formatDate(activeTicket.event_date)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border p-4">
                    <p className="text-[0.6875rem] text-muted-foreground uppercase tracking-wider" style={{ fontWeight: 700 }}>
                      Tickets
                    </p>
                    <p className="text-[0.9375rem] text-foreground mt-1" style={{ fontWeight: 700 }}>
                      {formatTicketCountsLabel(activeTicket)}{" "}
                      <span className="text-muted-foreground font-normal">
                        (Total {Number(activeTicket.total_tickets ?? 0) || "—"})
                      </span>
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="rounded-xl border border-border p-4">
                    <p className="text-[0.6875rem] text-muted-foreground uppercase tracking-wider" style={{ fontWeight: 700 }}>
                      Amount
                    </p>
                    <p className="text-[0.9375rem] text-foreground mt-1 tabular-nums" style={{ fontWeight: 800 }}>
                      ₹{formatRupeesCell(activeTicket.total_amount)}
                    </p>
                  </div>
                  {activeTicket.coupon_code ? (
                    <div className="rounded-xl border border-green-500/20 bg-green-500/5 p-4">
                      <p className="text-[0.6875rem] text-muted-foreground uppercase tracking-wider" style={{ fontWeight: 700 }}>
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
                    <p className="text-[0.6875rem] text-muted-foreground uppercase tracking-wider" style={{ fontWeight: 700 }}>
                      Order ID
                    </p>
                    <p className="text-[0.8125rem] text-foreground mt-1 font-mono break-all" style={{ fontWeight: 700 }}>
                      {activeTicket.order_id || "—"}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border p-4">
                    <p className="text-[0.6875rem] text-muted-foreground uppercase tracking-wider" style={{ fontWeight: 700 }}>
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

        {/* Account Information */}
        <section className="bg-card rounded-xl border border-border/60 p-5">
          <div className="flex items-center justify-between gap-3 mb-4">
            <h2 className="text-[0.9375rem] text-foreground flex items-center gap-2" style={{ fontWeight: 700 }}>
              <User className="w-4 h-4 text-primary" />
              Account information
            </h2>
            <span className="inline-flex items-center gap-1.5 text-[0.75rem] text-muted-foreground">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              Verified customer account
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-xl border border-border/50 bg-secondary/25 px-4 py-3 flex items-start gap-3 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5">
                <User className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[0.6875rem] text-muted-foreground uppercase tracking-wider" style={{ fontWeight: 600 }}>
                  Full Name
                </p>
                <p className="text-[0.875rem] text-foreground mt-0.5 truncate" style={{ fontWeight: 600 }} title={user.name || ""}>
                  {user.name || "—"}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-border/50 bg-secondary/25 px-4 py-3 flex items-start gap-3 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5">
                <Mail className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[0.6875rem] text-muted-foreground uppercase tracking-wider" style={{ fontWeight: 600 }}>
                  Email
                </p>
                <p className="text-[0.875rem] text-foreground mt-0.5 truncate" style={{ fontWeight: 500 }} title={user.email || ""}>
                  {user.email || "—"}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-border/50 bg-secondary/25 px-4 py-3 flex items-start gap-3 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5">
                <Phone className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[0.6875rem] text-muted-foreground uppercase tracking-wider" style={{ fontWeight: 600 }}>
                  Phone
                </p>
                <p className="text-[0.875rem] text-foreground mt-0.5 tabular-nums" style={{ fontWeight: 500 }}>
                  {user.phone || "—"}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-border/50 bg-secondary/25 px-4 py-3 flex items-start gap-3 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0 mt-0.5">
                <MapPin className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[0.6875rem] text-muted-foreground uppercase tracking-wider" style={{ fontWeight: 600 }}>
                  City
                </p>
                <p className="text-[0.875rem] text-foreground mt-0.5 truncate" style={{ fontWeight: 500 }}>
                  {user.city || "—"}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Filter & Search Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-card border border-border/60 self-start">
            <button
              type="button"
              onClick={() => setActiveTab("all")}
              className={`px-3.5 py-1.5 rounded-lg text-[0.8125rem] transition-colors cursor-pointer ${activeTab === "all"
                ? "bg-primary text-white shadow-sm"
                : "text-muted-foreground hover:text-foreground hover:bg-secondary/50"
                }`}
              style={{ fontWeight: 600 }}
            >
              All ({pending.length + paid.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("pending")}
              className={`px-3.5 py-1.5 rounded-lg text-[0.8125rem] transition-colors cursor-pointer ${activeTab === "pending"
                ? "bg-primary text-white shadow-sm"
                : "text-muted-foreground hover:text-foreground hover:bg-secondary/50"
                }`}
              style={{ fontWeight: 600 }}
            >
              Pending ({pending.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("paid")}
              className={`px-3.5 py-1.5 rounded-lg text-[0.8125rem] transition-colors cursor-pointer ${activeTab === "paid"
                ? "bg-primary text-white shadow-sm"
                : "text-muted-foreground hover:text-foreground hover:bg-secondary/50"
                }`}
              style={{ fontWeight: 600 }}
            >
              Confirmed ({paid.length})
            </button>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search event or booking ID…"
              className="w-full pl-9 pr-8 py-2 bg-card border border-border/60 rounded-xl text-[0.8125rem] text-foreground placeholder:text-muted-foreground outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10 transition-all"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                aria-label="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            ) : null}
          </div>
        </div>

        {/* Pending Bookings */}
        {showPendingSection && (
          <section className="bg-card rounded-xl border border-border/60 overflow-hidden shadow-xs">
            <div className="px-5 py-4 border-b border-border/60 flex flex-wrap items-center justify-between gap-2 bg-card">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-[0.9375rem] text-foreground" style={{ fontWeight: 700 }}>
                      Pending bookings
                    </h2>
                    <span className="px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-700 text-[0.6875rem] tabular-nums" style={{ fontWeight: 700 }}>
                      {filteredPending.length}
                    </span>
                  </div>
                  <p className="text-[0.75rem] text-muted-foreground">
                    Payment not completed · Visit date reflects the event day selected
                  </p>
                </div>
              </div>
            </div>

            {loading ? (
              <p className="p-8 text-center text-muted-foreground text-[0.875rem]">Loading…</p>
            ) : filteredPending.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-[0.875rem] text-muted-foreground">
                  {normalizedQuery ? "No pending bookings match your search." : "No pending bookings."}
                </p>
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-[0.8125rem] border-collapse">
                    <thead>
                      <tr className="border-b border-border/60 bg-secondary/40">
                        <th className="text-left px-5 py-3 text-[0.6875rem] uppercase tracking-wider text-muted-foreground whitespace-nowrap" style={{ fontWeight: 600 }}>
                          Event
                        </th>
                        <th className="text-left px-4 py-3 text-[0.6875rem] uppercase tracking-wider text-muted-foreground whitespace-nowrap" style={{ fontWeight: 600 }}>
                          Ref ID
                        </th>
                        <th className="text-left px-4 py-3 text-[0.6875rem] uppercase tracking-wider text-muted-foreground whitespace-nowrap" style={{ fontWeight: 600 }}>
                          Visit date
                        </th>
                        <th className="text-left px-4 py-3 text-[0.6875rem] uppercase tracking-wider text-muted-foreground whitespace-nowrap" style={{ fontWeight: 600 }}>
                          Tickets
                        </th>

                        <th className="text-left px-4 py-3 text-[0.6875rem] uppercase tracking-wider text-muted-foreground whitespace-nowrap" style={{ fontWeight: 600 }}>
                          Coupon
                        </th>
                        <th className="text-right px-4 py-3 text-[0.6875rem] uppercase tracking-wider text-muted-foreground whitespace-nowrap" style={{ fontWeight: 600 }}>
                          Service fees
                        </th>
                        <th className="text-right px-4 py-3 text-[0.6875rem] uppercase tracking-wider text-muted-foreground whitespace-nowrap" style={{ fontWeight: 600 }}>
                          Net payable
                        </th>
                        <th className="text-right px-5 py-3 text-[0.6875rem] uppercase tracking-wider text-muted-foreground whitespace-nowrap" style={{ fontWeight: 600 }}>
                          Action
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50">
                      {filteredPending.map((row) => {
                        const payHref = pendingBookingPayHref(row);
                        const breakdownLabel = formatTicketCountsLabel(row);
                        const netAmount = computeNetAmount(row);
                        return (
                          <tr key={row.id ?? row.pending_id} className="hover:bg-secondary/20 transition-colors">
                            <td className="px-5 py-3.5 min-w-[240px] max-w-[160px]">
                              {row.event?.id != null ? (
                                <Link
                                  to={`/event/${row.event.id}`}
                                  className="text-foreground hover:text-primary transition-colors line-clamp-1"
                                  style={{ fontWeight: 600 }}
                                  title={row.event?.title || "Event"}
                                >
                                  {row.event?.title || "Event"}
                                </Link>
                              ) : (
                                <span className="line-clamp-1" style={{ fontWeight: 600 }}>
                                  {row.event?.title || "—"}
                                </span>
                              )}
                              {row.event?.location ? (
                                <p
                                  className="text-[0.75rem] text-muted-foreground flex items-center gap-1 mt-0.5 truncate"
                                  title={row.event.location}
                                >
                                  <MapPin className="w-3 h-3 shrink-0" />
                                  <span className="truncate">{row.event.location}</span>
                                </p>
                              ) : null}
                            </td>
                            <td className="px-4 py-3.5 whitespace-nowrap">
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-secondary/60 text-muted-foreground font-mono text-[0.75rem]">
                                {row.pending_id || "—"}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 text-foreground whitespace-nowrap">
                              <span className="inline-flex items-center gap-1.5">
                                <Calendar className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                                {formatDate(pendingVisitDate(row))}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 whitespace-nowrap">
                              <span className="inline-flex items-center justify-center min-w-[1.5rem] px-2 py-0.5 rounded-md bg-primary/10 text-primary text-[0.75rem] tabular-nums" style={{ fontWeight: 700 }}>
                                {row.total_tickets ?? "—"}
                              </span>
                              {parseTicketBreakdown(row.ticket_breakdown).length > 0 ? (
                                <p className="text-[0.6875rem] text-muted-foreground mt-0.5 max-w-[160px] truncate" title={breakdownLabel}>
                                  {breakdownLabel}
                                </p>
                              ) : null}
                            </td>
                            {/* <td className="px-4 py-3.5 text-right whitespace-nowrap tabular-nums text-foreground" style={{ fontWeight: 500 }}>
                              ₹{formatRupeesCell(row.total_amount)}
                            </td> */}
                            <td className="px-4 py-3.5 whitespace-nowrap">
                              {row.coupon_code ? (
                                <div className="inline-flex flex-col">
                                  <span className="font-mono text-primary text-[0.75rem] inline-flex items-center gap-1" style={{ fontWeight: 700 }}>
                                    <Tag className="w-3 h-3" />
                                    {String(row.coupon_code)}
                                  </span>
                                  <span className="text-[0.6875rem] text-green-600 tabular-nums" style={{ fontWeight: 600 }}>
                                    −₹{formatRupeesCell(row.coupon_discount)}
                                  </span>
                                </div>
                              ) : (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </td>
                            <td className="px-4 py-3.5 text-right whitespace-nowrap tabular-nums text-muted-foreground">
                              <span className="inline-flex items-center justify-end gap-1">
                                ₹{formatRupeesCell(row.service_charges ?? 0)}
                                {row.service_charge_percent != null &&
                                  Number.isFinite(Number(row.service_charge_percent)) ? (
                                  <span
                                    className="text-muted-foreground/80"
                                    title={`Service charges ${row.service_charge_percent}% by category`}
                                  >
                                    <Info className="w-3.5 h-3.5" aria-hidden />
                                    <span className="sr-only">
                                      Service charges {row.service_charge_percent}% by category
                                    </span>
                                  </span>
                                ) : null}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 text-right whitespace-nowrap tabular-nums text-emerald-700" style={{ fontWeight: 700 }}>
                              ₹{formatRupeesCell(netAmount)}
                            </td>
                            <td className="px-5 py-3.5 text-right whitespace-nowrap">
                              {payHref ? (
                                <Link
                                  to={payHref}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-gradient-to-r from-primary to-purple-glow text-white text-[0.75rem] hover:shadow-md hover:shadow-primary/25 transition-all whitespace-nowrap shrink-0"
                                  style={{ fontWeight: 600 }}
                                >
                                  <CreditCard className="w-3.5 h-3.5 shrink-0" />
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

                {/* Mobile Cards */}
                <div className="md:hidden divide-y divide-border/60">
                  {filteredPending.map((row) => {
                    const payHref = pendingBookingPayHref(row);
                    const netAmount = computeNetAmount(row);
                    return (
                      <div key={row.id ?? row.pending_id} className="p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            {row.event?.id != null ? (
                              <Link to={`/event/${row.event.id}`} className="text-[0.875rem] text-foreground hover:text-primary line-clamp-2" style={{ fontWeight: 600 }}>
                                {row.event?.title || "Event"}
                              </Link>
                            ) : (
                              <p className="text-[0.875rem] text-foreground line-clamp-2" style={{ fontWeight: 600 }}>
                                {row.event?.title || "—"}
                              </p>
                            )}
                            {row.event?.location ? (
                              <p className="text-[0.75rem] text-muted-foreground flex items-center gap-1 mt-0.5 line-clamp-1">
                                <MapPin className="w-3 h-3 shrink-0" />
                                <span className="truncate">{row.event.location}</span>
                              </p>
                            ) : null}
                          </div>
                          <span className="px-2 py-0.5 rounded-md bg-secondary/70 text-muted-foreground font-mono text-[0.6875rem] shrink-0">
                            {row.pending_id || "—"}
                          </span>
                        </div>

                        <div className="grid grid-cols-3 gap-2 rounded-lg bg-secondary/30 p-2.5 text-[0.75rem]">
                          <div>
                            <p className="text-[0.625rem] text-muted-foreground uppercase tracking-wider">Date</p>
                            <p className="text-foreground mt-0.5" style={{ fontWeight: 600 }}>{formatDate(pendingVisitDate(row))}</p>
                          </div>
                          <div>
                            <p className="text-[0.625rem] text-muted-foreground uppercase tracking-wider">Tickets</p>
                            <p className="text-foreground mt-0.5" style={{ fontWeight: 600 }}>{row.total_tickets ?? "—"}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-[0.625rem] text-muted-foreground uppercase tracking-wider">Net</p>
                            <p className="text-emerald-700 mt-0.5 tabular-nums" style={{ fontWeight: 700 }}>₹{formatRupeesCell(netAmount)}</p>
                          </div>
                        </div>

                        {payHref ? (
                          <Link
                            to={payHref}
                            className="w-full flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-gradient-to-r from-primary to-purple-glow text-white text-[0.8125rem]"
                            style={{ fontWeight: 600 }}
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            Pay now · ₹{formatRupeesCell(row.total_amount)}
                          </Link>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </section>
        )}

        {/* Confirmed / Paid Bookings */}
        {showPaidSection && (
          <section className="bg-card rounded-xl border border-border/60 overflow-hidden shadow-xs">
            <div className="px-5 py-4 border-b border-border/60 flex flex-wrap items-center justify-between gap-2 bg-card">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <Ticket className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-[0.9375rem] text-foreground" style={{ fontWeight: 700 }}>
                      My bookings
                    </h2>
                    <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[0.6875rem] tabular-nums" style={{ fontWeight: 700 }}>
                      {filteredPaid.length}
                    </span>
                  </div>
                  <p className="text-[0.75rem] text-muted-foreground">
                    Confirmed and paid tickets ready for venue entry
                  </p>
                </div>
              </div>
            </div>

            {loading ? (
              <p className="p-8 text-center text-muted-foreground text-[0.875rem]">Loading…</p>
            ) : filteredPaid.length === 0 ? (
              <div className="p-10 text-center space-y-3">
                <div className="w-11 h-11 rounded-xl bg-secondary mx-auto flex items-center justify-center text-muted-foreground">
                  <Ticket className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-[0.875rem] text-foreground" style={{ fontWeight: 600 }}>
                    {normalizedQuery ? "No bookings match your search" : "No confirmed bookings yet"}
                  </p>
                  <p className="text-[0.75rem] text-muted-foreground mt-0.5">
                    {normalizedQuery ? "Try a different event title or booking ID." : "Once you book an event, your tickets will appear here."}
                  </p>
                </div>
                {!normalizedQuery ? (
                  <Link
                    to="/events"
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-white text-[0.75rem] hover:bg-primary/90 transition-colors"
                    style={{ fontWeight: 600 }}
                  >
                    Explore events
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                ) : null}
              </div>
            ) : (
              <>
                {/* Desktop Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-[0.8125rem] border-collapse">
                    <thead>
                      <tr className="border-b border-border/60 bg-secondary/40">
                        <th className="text-left px-5 py-3 text-[0.6875rem] uppercase tracking-wider text-muted-foreground whitespace-nowrap" style={{ fontWeight: 600 }}>
                          Event
                        </th>
                        <th className="text-left px-4 py-3 text-[0.6875rem] uppercase tracking-wider text-muted-foreground whitespace-nowrap" style={{ fontWeight: 600 }}>
                          Booking ID
                        </th>
                        <th className="text-left px-4 py-3 text-[0.6875rem] uppercase tracking-wider text-muted-foreground whitespace-nowrap" style={{ fontWeight: 600 }}>
                          Visit date
                        </th>
                        <th className="text-left px-4 py-3 text-[0.6875rem] uppercase tracking-wider text-muted-foreground whitespace-nowrap" style={{ fontWeight: 600 }}>
                          Tickets
                        </th>
                        <th className="text-left px-4 py-3 text-[0.6875rem] uppercase tracking-wider text-muted-foreground whitespace-nowrap" style={{ fontWeight: 600 }}>
                          Used
                        </th>
                        <th className="text-right px-4 py-3 text-[0.6875rem] uppercase tracking-wider text-muted-foreground whitespace-nowrap" style={{ fontWeight: 600 }}>
                          Gross
                        </th>
                        <th className="text-left px-4 py-3 text-[0.6875rem] uppercase tracking-wider text-muted-foreground whitespace-nowrap" style={{ fontWeight: 600 }}>
                          Coupon
                        </th>
                        <th className="text-right px-4 py-3 text-[0.6875rem] uppercase tracking-wider text-muted-foreground whitespace-nowrap" style={{ fontWeight: 600 }}>
                          Service fees
                        </th>
                        <th className="text-right px-4 py-3 text-[0.6875rem] uppercase tracking-wider text-muted-foreground whitespace-nowrap" style={{ fontWeight: 600 }}>
                          Net
                        </th>
                        <th className="text-right px-5 py-3 text-[0.6875rem] uppercase tracking-wider text-muted-foreground whitespace-nowrap" style={{ fontWeight: 600 }}>
                          Ticket
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50">
                      {filteredPaid.map((row) => {
                        const breakdownLabel = formatTicketCountsLabel(row);
                        const netAmount = computeNetAmount(row);
                        return (
                          <tr key={row.id ?? row.booking_id} className="hover:bg-secondary/20 transition-colors">
                            <td className="px-5 py-3.5 min-w-[240px] max-w-[300px]">
                              {row.event?.id != null ? (
                                <Link
                                  to={`/event/${row.event.id}`}
                                  className="text-foreground hover:text-primary transition-colors line-clamp-1"
                                  style={{ fontWeight: 600 }}
                                  title={row.event?.title || "Event"}
                                >
                                  {row.event?.title || "Event"}
                                </Link>
                              ) : (
                                <span className="line-clamp-1" style={{ fontWeight: 600 }}>
                                  {row.event?.title || "—"}
                                </span>
                              )}
                              {row.event?.location ? (
                                <p
                                  className="text-[0.75rem] text-muted-foreground flex items-center gap-1 mt-0.5 truncate"
                                  title={row.event.location}
                                >
                                  <MapPin className="w-3 h-3 shrink-0" />
                                  <span className="truncate">{row.event.location}</span>
                                </p>
                              ) : null}
                            </td>
                            <td className="px-4 py-3.5 whitespace-nowrap">
                              <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-secondary/60 text-muted-foreground font-mono text-[0.75rem]">
                                {row.booking_id || "—"}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 text-foreground whitespace-nowrap">
                              <span className="inline-flex items-center gap-1.5">
                                <Calendar className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                                {formatDate(row.event_date)}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 whitespace-nowrap">
                              <span className="inline-flex items-center justify-center min-w-[1.5rem] px-2 py-0.5 rounded-md bg-primary/10 text-primary text-[0.75rem] tabular-nums" style={{ fontWeight: 700 }}>
                                {row.total_tickets ?? "—"}
                              </span>
                              <p className="text-[0.6875rem] text-muted-foreground mt-0.5 max-w-[170px] truncate" title={breakdownLabel}>
                                {breakdownLabel}
                              </p>
                            </td>
                            <td className="px-4 py-3.5 whitespace-nowrap">
                              {row.used_at ? (
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-green-500/10 text-green-700 border border-green-500/20 text-[0.75rem]" style={{ fontWeight: 600 }}>
                                  Yes
                                </span>
                              ) : (
                                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-amber-500/10 text-amber-700 border border-amber-500/20 text-[0.75rem]" style={{ fontWeight: 600 }}>
                                  No
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-3.5 text-right whitespace-nowrap tabular-nums text-foreground" style={{ fontWeight: 500 }}>
                              ₹{formatRupeesCell(row.total_amount)}
                            </td>
                            <td className="px-4 py-3.5 whitespace-nowrap">
                              {row.coupon_code ? (
                                <div className="inline-flex flex-col">
                                  <span className="font-mono text-primary text-[0.75rem] inline-flex items-center gap-1" style={{ fontWeight: 700 }}>
                                    <Tag className="w-3 h-3" />
                                    {String(row.coupon_code)}
                                  </span>
                                  <span className="text-[0.6875rem] text-green-600 tabular-nums" style={{ fontWeight: 600 }}>
                                    −₹{formatRupeesCell(row.coupon_discount)}
                                  </span>
                                </div>
                              ) : (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </td>
                            <td className="px-4 py-3.5 text-right whitespace-nowrap tabular-nums text-muted-foreground">
                              <span className="inline-flex items-center justify-end gap-1">
                                ₹{formatRupeesCell(row.service_charges ?? 0)}
                                {row.service_charge_percent != null &&
                                  Number.isFinite(Number(row.service_charge_percent)) ? (
                                  <span
                                    className="text-muted-foreground/80"
                                    title={`Service charges ${row.service_charge_percent}% by category`}
                                  >
                                    <Info className="w-3.5 h-3.5" aria-hidden />
                                    <span className="sr-only">
                                      Service charges {row.service_charge_percent}% by category
                                    </span>
                                  </span>
                                ) : null}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 text-right whitespace-nowrap tabular-nums text-emerald-700" style={{ fontWeight: 700 }}>
                              ₹{formatRupeesCell(netAmount)}
                            </td>
                            <td className="px-5 py-3.5 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveTicket(row);
                                  setTicketOpen(true);
                                }}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-border bg-background text-[0.75rem] text-foreground hover:bg-secondary transition-colors whitespace-nowrap cursor-pointer"
                                style={{ fontWeight: 600 }}
                              >
                                <Eye className="w-3.5 h-3.5" />
                                View
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Cards */}
                <div className="md:hidden divide-y divide-border/60">
                  {filteredPaid.map((row) => {
                    const netAmount = computeNetAmount(row);
                    return (
                      <div key={row.id ?? row.booking_id} className="p-4 space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            {row.event?.id != null ? (
                              <Link to={`/event/${row.event.id}`} className="text-[0.875rem] text-foreground hover:text-primary line-clamp-2" style={{ fontWeight: 600 }}>
                                {row.event?.title || "Event"}
                              </Link>
                            ) : (
                              <p className="text-[0.875rem] text-foreground line-clamp-2" style={{ fontWeight: 600 }}>
                                {row.event?.title || "—"}
                              </p>
                            )}
                            {row.event?.location ? (
                              <p className="text-[0.75rem] text-muted-foreground flex items-center gap-1 mt-0.5 line-clamp-1">
                                <MapPin className="w-3 h-3 shrink-0" />
                                <span className="truncate">{row.event.location}</span>
                              </p>
                            ) : null}
                          </div>
                          {row.used_at ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-green-500/10 text-green-700 text-[0.6875rem] shrink-0" style={{ fontWeight: 600 }}>
                              Used
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-700 text-[0.6875rem] shrink-0" style={{ fontWeight: 600 }}>
                              Unused
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-3 gap-2 rounded-lg bg-secondary/30 p-2.5 text-[0.75rem]">
                          <div>
                            <p className="text-[0.625rem] text-muted-foreground uppercase tracking-wider">Date</p>
                            <p className="text-foreground mt-0.5" style={{ fontWeight: 600 }}>{formatDate(row.event_date)}</p>
                          </div>
                          <div>
                            <p className="text-[0.625rem] text-muted-foreground uppercase tracking-wider">Tickets</p>
                            <p className="text-foreground mt-0.5" style={{ fontWeight: 600 }}>{row.total_tickets ?? "—"}</p>
                          </div>
                          <div className="text-right">
                            <p className="text-[0.625rem] text-muted-foreground uppercase tracking-wider">Paid</p>
                            <p className="text-emerald-700 mt-0.5 tabular-nums" style={{ fontWeight: 700 }}>₹{formatRupeesCell(netAmount)}</p>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[0.75rem] text-muted-foreground">
                            {row.booking_id || "—"}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setActiveTicket(row);
                              setTicketOpen(true);
                            }}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-border text-[0.75rem] text-foreground hover:bg-secondary transition-colors"
                            style={{ fontWeight: 600 }}
                          >
                            <Eye className="w-3.5 h-3.5" />
                            View ticket
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
