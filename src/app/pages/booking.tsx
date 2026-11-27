import { Fragment, useState, useEffect, useMemo } from "react";
import { useParams, useSearchParams, Link, useLocation, useNavigate } from "react-router";
import { motion } from "motion/react";
import { toast } from "sonner";
import {
  Calendar,
  CreditCard,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  QrCode,
  Download,
  ArrowRight,
  Shield,
  MapPin,
  Clock,
  Eye,
  Tag,
  X,
} from "lucide-react";
import API from "../../api/api";
import QRCode from "qrcode";
import { downloadBookingTicketPdf } from "../utils/bookingTicketPdf";
import {
  normalizeTicketRows,
  resolveTicketPrices,
  ticketsPayloadFromQtyMap,
  type DynamicTicketOption,
} from "../utils/ticketPrices";
import {
  parseEventPackages,
  resolveTicketPricesFromPackage,
} from "../utils/eventPackages";

type TicketLine = { type: string; qty: number; price: number };

function parseTicketLinesFromSearch(
  searchParams: URLSearchParams,
  options: DynamicTicketOption[],
): TicketLine[] {
  const rawTq = searchParams.get("tq");
  if (rawTq) {
    try {
      const parsed = JSON.parse(rawTq) as Array<{
        type?: unknown;
        qty?: unknown;
        price?: unknown;
      }>;
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed
          .map((row) => {
            const type = String(row?.type ?? "").trim();
            const qty = Math.max(0, Math.round(Number(row?.qty) || 0));
            const fromOpt = options.find(
              (o) => o.type.toLowerCase() === type.toLowerCase(),
            );
            const price = fromOpt
              ? fromOpt.price
              : Math.max(0, Math.round(Number(row?.price) || 0));
            return { type: fromOpt?.type || type, qty, price };
          })
          .filter((row) => row.type && row.qty > 0);
      }
    } catch {
      /* fall through */
    }
  }

  const adult = Math.max(0, parseInt(searchParams.get("adult") || "0", 10) || 0);
  const child = Math.max(0, parseInt(searchParams.get("child") || "0", 10) || 0);
  const senior = Math.max(0, parseInt(searchParams.get("senior") || "0", 10) || 0);
  const priceFor = (name: string, fallback: number) =>
    options.find((o) => o.type.toLowerCase() === name)?.price ?? fallback;

  const lines: TicketLine[] = [];
  if (adult > 0) lines.push({ type: "Adult", qty: adult, price: priceFor("adult", 0) });
  if (child > 0) lines.push({ type: "Child", qty: child, price: priceFor("child", 0) });
  if (senior > 0) lines.push({ type: "Senior", qty: senior, price: priceFor("senior", 0) });
  if (lines.length === 0 && options[0]) {
    lines.push({ type: options[0].type, qty: 1, price: options[0].price });
  }
  return lines;
}
import { Calendar as BookingCalendar } from "../components/ui/calendar";

function parseIsoDate(value: string): Date | undefined {
  const [y, m, d] = value.split("-").map(Number);
  if (!y || !m || !d) return undefined;
  return new Date(y, m - 1, d);
}

function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function startOfMonthDate(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function addMonths(date: Date, count: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + count, 1);
}

function monthIndex(date: Date): number {
  return date.getFullYear() * 12 + date.getMonth();
}

type AppliedCoupon = {
  code: string;
  discountAmount: number;
  discountType: "fixed" | "percent";
  discountValue: number;
};

function couponStorageKey(eventId: string | number) {
  return `gg_booking_coupon_v1_${eventId}`;
}

function offerCouponPendingKey(eventId: string | number) {
  return `gg_offer_coupon_pending_${eventId}`;
}

function UpiIcon({ className = "w-8 h-8" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none" aria-hidden>
      <rect width="48" height="48" rx="10" fill="#097939" />
      <path
        d="M10 24c0-7.732 6.268-14 14-14h0c7.732 0 14 6.268 14 14v0c0 7.732-6.268 14-14 14h0c-7.732 0-14-6.268-14-14z"
        fill="#fff"
        opacity="0.12"
      />
      <text
        x="24"
        y="28"
        textAnchor="middle"
        fill="#fff"
        fontSize="11"
        fontWeight="700"
        fontFamily="system-ui, sans-serif"
      >
        UPI
      </text>
    </svg>
  );
}

function CardBrandsIcon({ className = "w-8 h-8" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none" aria-hidden>
      <rect width="48" height="48" rx="10" fill="#1e3a5f" />
      <rect x="8" y="14" width="32" height="20" rx="3" fill="#fff" fillOpacity="0.95" />
      <rect x="8" y="20" width="32" height="5" fill="#334155" />
      <circle cx="30" cy="28" r="3" fill="#ef4444" fillOpacity="0.85" />
      <circle cx="34" cy="28" r="3" fill="#f59e0b" fillOpacity="0.85" />
    </svg>
  );
}

function NetBankingIcon({ className = "w-8 h-8" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none" aria-hidden>
      <rect width="48" height="48" rx="10" fill="#0ea5e9" />
      <path
        d="M24 10L38 18V30L24 38L10 30V18L24 10Z"
        stroke="#fff"
        strokeWidth="2"
        fill="none"
      />
      <path d="M18 24h12M24 18v12" stroke="#fff" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function WalletIcon({ className = "w-8 h-8" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none" aria-hidden>
      <rect width="48" height="48" rx="10" fill="#7c3aed" />
      <rect x="10" y="16" width="28" height="18" rx="4" fill="#fff" fillOpacity="0.95" />
      <circle cx="32" cy="25" r="3" fill="#7c3aed" />
      <path d="M10 20h20" stroke="#7c3aed" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

const PAYMENT_METHODS = [
  { id: "upi", label: "UPI", sub: "GPay · PhonePe · Paytm", Icon: UpiIcon },
  { id: "card", label: "Cards", sub: "Visa · Mastercard · RuPay", Icon: CardBrandsIcon },
  { id: "netbanking", label: "Net Banking", sub: "All major banks", Icon: NetBankingIcon },
  { id: "wallet", label: "Wallets", sub: "Paytm · Amazon Pay", Icon: WalletIcon },
] as const;

const steps = [
  { id: 1, label: "Date & Tickets", icon: Calendar },
  { id: 2, label: "Payment", icon: CreditCard },
  { id: 3, label: "Confirmation", icon: CheckCircle2 },
];

export function BookingPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [currentStep, setCurrentStep] = useState(1);
  const [selectedDate, setSelectedDate] = useState("");
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => startOfMonthDate(new Date()));
  const [userDetails, setUserDetails] = useState({ name: "", email: "", phone: "" });
  const [event, setEvent] = useState<any>(null);
  const [ticketOptions, setTicketOptions] = useState<DynamicTicketOption[]>([]);
  const [ticketLines, setTicketLines] = useState<TicketLine[]>([]);
  const [bookingId, setBookingId] = useState('');
  const [scanToken, setScanToken] = useState("");
  const [confirmationQrUrl, setConfirmationQrUrl] = useState("");
  const [pdfDownloading, setPdfDownloading] = useState(false);
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(null);
  const [couponApplying, setCouponApplying] = useState(false);
  const [autoCouponTried, setAutoCouponTried] = useState(false);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<string>("upi");

  const adultCount = ticketLines
    .filter((l) => l.type.toLowerCase() === "adult")
    .reduce((s, l) => s + l.qty, 0);
  const childCount = ticketLines
    .filter((l) => l.type.toLowerCase() === "child")
    .reduce((s, l) => s + l.qty, 0);
  const seniorCount = ticketLines
    .filter((l) => l.type.toLowerCase() === "senior")
    .reduce((s, l) => s + l.qty, 0);

  useEffect(() => {
    const payment = searchParams.get("payment");
    const returnedBookingId = searchParams.get("booking_id");
    const token = searchParams.get("token");
    if (payment === "success" && returnedBookingId) {
      setBookingId(returnedBookingId);
      if (token) setScanToken(token);
      setCurrentStep(3);
      toast.success("Payment successful");
      if (id) sessionStorage.removeItem(couponStorageKey(id));
    } else if (payment === "failed") {
      const msg = searchParams.get("message") || "Payment failed";
      toast.error(msg);
      setCurrentStep(2);
    }
  }, [searchParams, id]);

  useEffect(() => {
    const token = localStorage.getItem("token");
    const rawUser = localStorage.getItem("user");
    if (!token || !rawUser) {
      navigate("/login/customer", {
        replace: true,
        state: {
          message: "Please login as customer to continue booking.",
          redirectTo: `${location.pathname}${location.search}`,
        },
      });
      return;
    }

    try {
      const user = JSON.parse(rawUser) as {
        role?: string;
        name?: string;
        email?: string;
        phone?: string;
      };
      if (user.role !== "customer") {
        navigate("/login/customer", {
          replace: true,
          state: {
            message: "Please login with customer account.",
            redirectTo: `${location.pathname}${location.search}`,
          },
        });
        return;
      }
      setUserDetails({
        name: user.name || "",
        email: user.email || "",
        phone: user.phone || "",
      });
    } catch {
      navigate("/login/customer", {
        replace: true,
        state: {
          message: "Please login as customer to continue booking.",
          redirectTo: `${location.pathname}${location.search}`,
        },
      });
    }
  }, [location.pathname, location.search, navigate]);


  useEffect(() => {
    const fetchEvent = async () => {
      try {
        const res = await API.get(`/event-by-id/${id}`);

        const e = res.data.event;
        const packageIndex = Math.max(
          0,
          parseInt(searchParams.get("package") || "0", 10) || 0,
        );
        const packages = parseEventPackages(e.event_packages);
        const selectedPkg = packages[packageIndex] ?? packages[0] ?? null;
        const rawTickets = Array.isArray(e.tickets) ? e.tickets : [];
        const options = selectedPkg
          ? normalizeTicketRows(selectedPkg.tickets)
          : normalizeTicketRows(
            rawTickets.map((t: { type?: unknown; price?: unknown; capacity?: unknown }) => ({
              type: String(t.type ?? ""),
              price: Number(t.price ?? 0),
              capacity: Number(t.capacity ?? 0),
            })),
          );
        const resolved = selectedPkg
          ? resolveTicketPricesFromPackage(selectedPkg, Number(e.price ?? 0))
          : resolveTicketPrices(
            rawTickets.map((t: { type?: unknown; price?: unknown }) => ({
              type: String(t.type ?? ""),
              price: Number(t.price ?? 0),
            })),
            Number(e.price ?? 0),
          );
        setTicketOptions(options);
        setTicketLines(parseTicketLinesFromSearch(searchParams, options));

        const displayPrice =
          options.find((o) => o.price > 0)?.price ??
          (resolved.adult > 0 ? resolved.adult : Number(e.price ?? 0));

        const formatted = {
          id: e.id,
          title: e.title,
          location: e.location,
          description: e.description,
          image: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e",
          price: displayPrice,
          packageName: selectedPkg?.name ?? null,
          rating: 4.5,
          duration: e.duration,
          time: e.event_time ? String(e.event_time) : "",
          startDate: e.event_date ? String(e.event_date) : "",
          endDate: e.event_end_date ? String(e.event_end_date) : "",
        };

        setEvent(formatted);

      } catch (err) {
        console.log('Kuch to error h', err);
      }
    };

    if (id) fetchEvent();
  }, [id, searchParams]);

  useEffect(() => {
    if (!id) return;
    try {
      const raw = sessionStorage.getItem(couponStorageKey(id));
      if (raw) {
        const parsed = JSON.parse(raw) as AppliedCoupon;
        if (parsed?.code && Number(parsed.discountAmount) > 0) {
          setAppliedCoupon(parsed);
          setCouponInput(parsed.code);
        }
      }
    } catch {
      /* ignore */
    }
  }, [id]);

  const persistCoupon = (coupon: AppliedCoupon | null) => {
    if (!id) return;
    const key = couponStorageKey(id);
    if (coupon) {
      sessionStorage.setItem(key, JSON.stringify(coupon));
      setAppliedCoupon(coupon);
      setCouponInput(coupon.code);
    } else {
      sessionStorage.removeItem(key);
      setAppliedCoupon(null);
    }
  };

  const pricing = useMemo(() => {
    if (!event) {
      return {
        subtotal: 0,
        discountedSubtotal: 0,
        couponDiscount: 0,
        total: 0,
        freeTickets: 0,
        freeTicketValue: 0,
        totalTickets: 0,
        unitFallback: 0,
      };
    }
    const unitFallback =
      ticketLines.find((l) => l.price > 0)?.price ||
      ticketOptions.find((o) => o.price > 0)?.price ||
      event.price ||
      0;
    const totalTickets = ticketLines.reduce((s, l) => s + l.qty, 0);
    const hasBuy4Get1 =
      event.offer?.includes("Buy 4 Get 1 Free") ||
      event.offer?.includes("Buy 3 Get 1 Free");
    const offerThreshold = event.offer?.includes("Buy 3") ? 3 : 4;
    const freeTickets = hasBuy4Get1 ? Math.floor(totalTickets / offerThreshold) : 0;
    const freeTicketValue = freeTickets * unitFallback;
    const subtotal = ticketLines.reduce((s, l) => s + l.qty * l.price, 0);
    const discountedSubtotal = subtotal - freeTicketValue;
    const couponDiscount = appliedCoupon?.discountAmount ?? 0;
    const total = Math.max(0, discountedSubtotal - couponDiscount);
    return {
      subtotal,
      discountedSubtotal,
      couponDiscount,
      total,
      freeTickets,
      freeTicketValue,
      totalTickets,
      unitFallback,
    };
  }, [event, ticketLines, ticketOptions, appliedCoupon]);

  const {
    subtotal,
    discountedSubtotal,
    couponDiscount,
    total,
    freeTickets,
    freeTicketValue,
    totalTickets,
  } = pricing;

  const ticketsPayload = useMemo(() => {
    const qty: Record<string, number> = {};
    for (const line of ticketLines) qty[line.type] = (qty[line.type] || 0) + line.qty;
    const rows =
      ticketOptions.length > 0
        ? ticketOptions
        : ticketLines.map((l) => ({
          type: l.type,
          label: l.type,
          price: l.price,
          capacity: 0,
        }));
    return ticketsPayloadFromQtyMap(qty, rows);
  }, [ticketLines, ticketOptions]);

  const removeCoupon = () => {
    persistCoupon(null);
    setCouponInput("");
    toast.message("Coupon removed");
  };

  const applyCouponByCode = async (code: string, options?: { silent?: boolean }) => {
    const normalized = code.trim().toUpperCase();
    if (!normalized) {
      if (!options?.silent) toast.error("Enter a coupon code");
      return false;
    }
    if (discountedSubtotal <= 0) {
      if (!options?.silent) toast.error("No amount to apply coupon on");
      return false;
    }
    setCouponApplying(true);
    try {
      const { data } = await API.post("/coupons/validate", {
        code: normalized,
        subtotal: discountedSubtotal,
      });
      const next: AppliedCoupon = {
        code: String(data.code || normalized).toUpperCase(),
        discountAmount: Number(data.discount_amount) || 0,
        discountType: data.discount_type === "percent" ? "percent" : "fixed",
        discountValue: Number(data.discount_value) || 0,
      };
      persistCoupon(next);
      if (!options?.silent) {
        toast.success(`Applied coupon — ₹${next.discountAmount.toLocaleString()} off`);
      }
      return true;
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      if (!options?.silent) {
        toast.error(ax.response?.data?.message || "Invalid coupon");
      }
      persistCoupon(null);
      return false;
    } finally {
      setCouponApplying(false);
    }
  };

  const applyCoupon = async () => {
    await applyCouponByCode(couponInput);
  };

  useEffect(() => {
    if (!id || !event || autoCouponTried || appliedCoupon) return;
    const fromUrl = searchParams.get("coupon")?.trim().toUpperCase() || "";
    const fromOffer = sessionStorage.getItem(offerCouponPendingKey(id))?.trim().toUpperCase() || "";
    const pendingCode = fromUrl || fromOffer;
    if (!pendingCode || discountedSubtotal <= 0) return;

    setAutoCouponTried(true);
    void (async () => {
      const ok = await applyCouponByCode(pendingCode, { silent: true });
      if (ok) {
        sessionStorage.removeItem(offerCouponPendingKey(id));
        toast.success(`Applied coupon ${pendingCode}`);
      }
    })();
  }, [id, event, autoCouponTried, appliedCoupon, discountedSubtotal, searchParams]);

  useEffect(() => {
    if (!id || !appliedCoupon || discountedSubtotal <= 0) return;
    let cancelled = false;
    (async () => {
      try {
        const { data } = await API.post("/coupons/validate", {
          code: appliedCoupon.code,
          subtotal: discountedSubtotal,
        });
        if (cancelled) return;
        const nextDiscount = Number(data.discount_amount) || 0;
        if (nextDiscount !== appliedCoupon.discountAmount) {
          persistCoupon({
            ...appliedCoupon,
            discountAmount: nextDiscount,
          });
        }
      } catch {
        if (!cancelled) persistCoupon(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id, discountedSubtotal, appliedCoupon?.code]);

  useEffect(() => {
    if (currentStep !== 3 || !bookingId || !event?.id || !scanToken) {
      setConfirmationQrUrl("");
      return;
    }
    let cancelled = false;
    const scanUrl = `${window.location.origin}/ticket/${encodeURIComponent(String(bookingId))}?token=${encodeURIComponent(String(scanToken))}`;
    (async () => {
      try {
        const url = await QRCode.toDataURL(scanUrl, {
          margin: 1,
          width: 220,
          errorCorrectionLevel: "M",
        });
        if (!cancelled) setConfirmationQrUrl(url);
      } catch {
        if (!cancelled) setConfirmationQrUrl("");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [currentStep, bookingId, event?.id, scanToken]);

  const createBooking = async () => {
    if (!canNext()) return;

    if (currentStep === 2) {
      try {
        const { data } = await API.post("/create-order", {
          amount: total,
          eventId: event.id,
          totalAmount: total,
          subtotalBeforeCoupon: discountedSubtotal,
          couponCode: appliedCoupon?.code,
          pendingId: String(searchParams.get("pending") || "").trim() || undefined,
          tickets: ticketsPayload,
          date: selectedDate,
          userDetails,
        });

        const cc = data.ccavenue;
        if (!cc?.encRequest || !cc?.access_code || !cc?.actionUrl) {
          toast.error("Could not start CCAvenue payment");
          return;
        }

        const form = document.createElement("form");
        form.method = "POST";
        form.action = cc.actionUrl;
        form.style.display = "none";

        const encInput = document.createElement("input");
        encInput.type = "hidden";
        encInput.name = "encRequest";
        encInput.value = cc.encRequest;
        form.appendChild(encInput);

        const accessInput = document.createElement("input");
        accessInput.type = "hidden";
        accessInput.name = "access_code";
        accessInput.value = cc.access_code;
        form.appendChild(accessInput);

        document.body.appendChild(form);
        form.submit();
      } catch (err) {
        console.log(err);
        toast.error("Payment could not be started");
      }
    } else {
      setCurrentStep((p) => p + 1);
    }
  }

  const bookingDateRange = useMemo(() => {
    const start = parseIsoDate(String(event?.startDate || "").trim());
    const endCandidate = parseIsoDate(String(event?.endDate || "").trim());
    if (!start) return { start: undefined as Date | undefined, end: undefined as Date | undefined };
    const end = endCandidate && endCandidate >= start ? endCandidate : start;
    return { start, end };
  }, [event?.startDate, event?.endDate]);

  const availableDates = useMemo(() => {
    const { start, end } = bookingDateRange;
    if (!start || !end) return [];

    const out: Array<{ full: string; day: string; date: number; month: string }> = [];
    const cur = new Date(start);
    let guard = 0;
    while (cur <= end && guard++ < 366) {
      out.push({
        full: toIsoDate(cur),
        day: cur.toLocaleDateString("en-US", { weekday: "short" }),
        date: cur.getDate(),
        month: cur.toLocaleDateString("en-US", { month: "short" }),
      });
      cur.setDate(cur.getDate() + 1);
    }
    return out;
  }, [bookingDateRange]);

  useEffect(() => {
    if (availableDates.length === 0) {
      if (selectedDate !== "") setSelectedDate("");
      return;
    }
    const urlDate = searchParams.get("date")?.trim().split("T")[0];
    const urlOk = urlDate && availableDates.some((d) => d.full === urlDate);

    if (selectedDate === "" && urlOk) {
      setSelectedDate(urlDate);
      return;
    }

    const valid = Boolean(selectedDate && availableDates.some((d) => d.full === selectedDate));
    if (!valid) {
      setSelectedDate(availableDates[0].full);
    }
  }, [availableDates, selectedDate, searchParams]);

  useEffect(() => {
    if (!bookingDateRange.start) return;
    const initial = selectedDate ? parseIsoDate(selectedDate) : bookingDateRange.start;
    if (initial) setCalendarMonth(startOfMonthDate(initial));
  }, [bookingDateRange.start, bookingDateRange.end, event?.id]);

  if (!event) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p>Event not found</p>
      </div>
    );
  }

  const canNext = () => {
    if (currentStep === 1) return !!selectedDate;
    if (currentStep === 2) {
      return Boolean(
        selectedPaymentMethod &&
        userDetails.name &&
        userDetails.email &&
        userDetails.phone,
      );
    }
    return false;
  };

  const selectedDateObj = selectedDate ? parseIsoDate(selectedDate) : undefined;

  const bookingRangeLabel =
    bookingDateRange.start && bookingDateRange.end
      ? `${bookingDateRange.start.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })} – ${bookingDateRange.end.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })}`
      : null;

  const rangeStartMonth = bookingDateRange.start
    ? startOfMonthDate(bookingDateRange.start)
    : undefined;
  const rangeEndMonth = bookingDateRange.end
    ? startOfMonthDate(bookingDateRange.end)
    : undefined;
  const spansMultipleMonths = Boolean(
    rangeStartMonth &&
    rangeEndMonth &&
    monthIndex(rangeStartMonth) < monthIndex(rangeEndMonth),
  );

  const formattedDate = selectedDate
    ? (() => {
      const [y, m, d] = selectedDate.split("-").map(Number);
      const dt = new Date(y, (m || 1) - 1, d || 1);
      return dt.toLocaleDateString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    })()
    : "—";

  const inputClass = "w-full px-4 py-3 bg-card border border-border/60 rounded-lg text-[0.875rem] outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10 transition-all";

  return (
    <div className="min-h-screen bg-background">
      {/* Progress */}
      <div className="bg-card border-b border-border/60">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-5">
          <div className="max-w-xl mx-auto flex items-start">
            {steps.map((step, i) => (
              <Fragment key={step.id}>
                <div className="flex flex-col items-center shrink-0 min-w-[3.5rem] sm:min-w-[5rem]">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center transition-all duration-300 ${currentStep > step.id
                      ? "bg-green-500/10 text-green-600 border border-green-500/20"
                      : currentStep === step.id
                        ? "bg-gradient-to-br from-primary to-purple-glow text-white shadow-sm shadow-primary/20"
                        : "bg-secondary text-muted-foreground border border-border/60"
                      }`}
                  >
                    {currentStep > step.id ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : (
                      <step.icon className="w-4 h-4" />
                    )}
                  </div>
                  <span
                    className={`mt-1.5 text-[0.6875rem] text-center whitespace-nowrap hidden sm:block ${currentStep >= step.id ? "text-foreground" : "text-muted-foreground"
                      }`}
                    style={{ fontWeight: currentStep >= step.id ? 600 : 400 }}
                  >
                    {step.label}
                  </span>
                </div>
                {i < steps.length - 1 && (
                  <div
                    className={`flex-1 h-[2px] mx-2 sm:mx-4 mt-[1.0625rem] rounded-full transition-colors ${currentStep > step.id ? "bg-green-500/40" : "bg-border"
                      }`}
                  />
                )}
              </Fragment>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <div
          className={
            currentStep < 3
              ? "grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-6 lg:gap-8 items-start"
              : "max-w-3xl mx-auto"
          }
        >
          {/* Main Content */}
          <div className="min-w-0">
            <motion.div
              key={currentStep}
              initial={{ opacity: 0, x: 8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.35 }}
            >
              {/* Step 1 — Date & Tickets */}
              {currentStep === 1 && (
                <div className="bg-card rounded-xl border border-border/60 p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <h2 className="text-[1.0625rem] text-foreground" style={{ fontWeight: 700 }}>
                      Select Date
                    </h2>
                    {bookingRangeLabel ? (
                      <p className="text-[0.75rem] text-muted-foreground bg-secondary/60 px-3 py-1 rounded-full">
                        Available: <span className="text-foreground" style={{ fontWeight: 600 }}>{bookingRangeLabel}</span>
                      </p>
                    ) : null}
                  </div>

                  {bookingDateRange.start && bookingDateRange.end ? (
                    <div className="rounded-xl border border-border/60 bg-secondary/20 p-4 sm:p-5">
                      <BookingCalendar
                        mode="single"
                        selected={selectedDateObj}
                        onSelect={(date) => {
                          if (!date) return;
                          setSelectedDate(toIsoDate(date));
                          setCalendarMonth(startOfMonthDate(date));
                        }}
                        month={calendarMonth}
                        onMonthChange={setCalendarMonth}
                        disableNavigation
                        showOutsideDays
                        classNames={{
                          months: "w-full",
                          month: "w-full space-y-3",
                          caption: "mb-1",
                          table: "w-full border-collapse",
                          head_row: "grid grid-cols-7 gap-1.5 mb-1",
                          head_cell:
                            "text-muted-foreground font-semibold text-[0.75rem] text-center py-1",
                          row: "grid grid-cols-7 gap-1.5 mt-1.5",
                          cell: "relative p-0 text-center",
                          day: "w-full h-10 p-0 inline-flex items-center justify-center text-[0.875rem] font-semibold rounded-lg bg-card border border-border/60 text-foreground hover:border-primary/40 hover:bg-primary/10 hover:text-primary transition-all cursor-pointer",
                          day_selected:
                            "!bg-primary !border-primary !text-primary-foreground hover:!bg-primary hover:!text-primary-foreground shadow-sm font-semibold",
                          day_disabled:
                            "!bg-transparent !border-transparent !text-muted-foreground/30 !font-normal !cursor-not-allowed hover:!bg-transparent hover:!text-muted-foreground/30 hover:!border-transparent",
                          day_outside: "opacity-80",
                          day_today: "ring-1 ring-primary/40 text-primary font-semibold",
                        }}
                        components={{
                          Caption: ({ displayMonth }) => {
                            const canGoPrev =
                              rangeStartMonth != null &&
                              monthIndex(displayMonth) > monthIndex(rangeStartMonth);
                            const canGoNext =
                              rangeEndMonth != null &&
                              monthIndex(displayMonth) < monthIndex(rangeEndMonth);
                            return (
                              <div className="flex items-center justify-between gap-3 mb-2">
                                <button
                                  type="button"
                                  aria-label="Previous month"
                                  disabled={!canGoPrev}
                                  onClick={() => {
                                    if (canGoPrev) setCalendarMonth(addMonths(displayMonth, -1));
                                  }}
                                  className="w-9 h-9 rounded-lg border border-border/60 bg-card flex items-center justify-center text-foreground hover:bg-secondary disabled:opacity-30 disabled:cursor-not-allowed transition-colors shadow-sm"
                                >
                                  <ChevronLeft className="w-4 h-4" />
                                </button>
                                <span
                                  className="text-[1rem] text-foreground text-center flex-1"
                                  style={{ fontWeight: 700 }}
                                >
                                  {displayMonth.toLocaleDateString("en-US", {
                                    month: "long",
                                    year: "numeric",
                                  })}
                                </span>
                                <button
                                  type="button"
                                  aria-label="Next month"
                                  disabled={!canGoNext}
                                  onClick={() => {
                                    if (canGoNext) setCalendarMonth(addMonths(displayMonth, 1));
                                  }}
                                  className="w-9 h-9 rounded-lg border border-border/60 bg-card flex items-center justify-center text-foreground hover:bg-secondary disabled:opacity-30 disabled:cursor-not-allowed transition-colors shadow-sm"
                                >
                                  <ChevronRight className="w-4 h-4" />
                                </button>
                              </div>
                            );
                          },
                        }}
                        disabled={[
                          { before: bookingDateRange.start },
                          { after: bookingDateRange.end },
                        ]}
                        className="rounded-lg w-full p-0"
                      />
                      {spansMultipleMonths ? (
                        <p className="text-[0.75rem] text-muted-foreground mt-3 text-center">
                          Use arrows to switch months within the available range
                        </p>
                      ) : null}
                    </div>
                  ) : (
                    <p className="text-[0.75rem] text-muted-foreground py-2 px-1">
                      Dates are not configured for this event.
                    </p>
                  )}
                </div>
              )}

              {/* Step 2 — Payment + your details */}
              {currentStep === 2 && (
                <div className="bg-card rounded-xl border border-border/60 p-5 sm:p-6">
                  <h2 className="text-[1.0625rem] text-foreground mb-4" style={{ fontWeight: 700 }}>Your Details</h2>
                  <div className="space-y-4 mb-6">
                    <div>
                      <label className="text-[0.6875rem] text-muted-foreground mb-1.5 block uppercase tracking-wider" style={{ fontWeight: 600 }}>Full Name</label>
                      <input type="text" value={userDetails.name} onChange={(e) => setUserDetails({ ...userDetails, name: e.target.value })} placeholder="Enter your full name" className={inputClass} />
                    </div>
                    <div>
                      <label className="text-[0.6875rem] text-muted-foreground mb-1.5 block uppercase tracking-wider" style={{ fontWeight: 600 }}>Email Address</label>
                      <input type="email" value={userDetails.email} onChange={(e) => setUserDetails({ ...userDetails, email: e.target.value })} placeholder="you@example.com" className={inputClass} />
                    </div>
                    <div>
                      <label className="text-[0.6875rem] text-muted-foreground mb-1.5 block uppercase tracking-wider" style={{ fontWeight: 600 }}>Phone Number</label>
                      <input type="tel" value={userDetails.phone} onChange={(e) => setUserDetails({ ...userDetails, phone: e.target.value })} placeholder="+91 98765 43210" className={inputClass} />
                    </div>
                  </div>

                  {/* <div className="flex items-center justify-between gap-3 mb-4 pt-6 border-t border-border/60">
                    <h2 className="text-[1.0625rem] text-foreground" style={{ fontWeight: 700 }}>
                      Choose payment method
                    </h2>
                    <img
                      src="https://www.ccavenue.com/images_shoppingcart/ccavenue_pay_options.jpg"
                      alt="CCAvenue"
                      className="h-7 object-contain opacity-90"
                      onError={(e) => {
                        const el = e.currentTarget;
                        el.style.display = "none";
                        const fallback = el.nextElementSibling as HTMLElement | null;
                        if (fallback) fallback.style.display = "inline-flex";
                      }}
                    />
                    <span
                      className="hidden items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#f58220]/10 border border-[#f58220]/25 text-[#c45f00] text-[0.6875rem]"
                      style={{ fontWeight: 700 }}
                    >
                      <Shield className="w-3.5 h-3.5" />
                      CCAvenue
                    </span>
                  </div> */}

                  {/* <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
                    {PAYMENT_METHODS.map((method) => {
                      const isSelected = selectedPaymentMethod === method.id;
                      return (
                        <button
                          key={method.id}
                          type="button"
                          onClick={() => setSelectedPaymentMethod(method.id)}
                          className={`flex items-center gap-3 p-3.5 rounded-xl border text-left transition-all ${isSelected
                            ? "border-primary bg-primary/8 ring-2 ring-primary/25 shadow-sm"
                            : "border-border/60 bg-secondary/20 hover:border-primary/30 hover:bg-primary/5"
                            }`}
                        >
                          <method.Icon className="w-10 h-10 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-[0.8125rem] text-foreground" style={{ fontWeight: 600 }}>
                              {method.label}
                            </p>
                            <p className="text-[0.625rem] text-muted-foreground truncate">{method.sub}</p>
                          </div>
                          <div
                            className={`w-4 h-4 rounded-full border-2 shrink-0 flex items-center justify-center ${isSelected ? "border-primary bg-primary" : "border-muted-foreground/30"
                              }`}
                          >
                            {isSelected ? <div className="w-1.5 h-1.5 bg-white rounded-full" /> : null}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="rounded-xl border border-dashed border-primary/25 bg-gradient-to-r from-primary/5 to-purple-glow/5 px-4 py-3 flex items-center gap-3">
                    <div className="flex -space-x-1.5 shrink-0">
                      <UpiIcon className="w-8 h-8 ring-2 ring-card rounded-lg" />
                      <CardBrandsIcon className="w-8 h-8 ring-2 ring-card rounded-lg" />
                      <NetBankingIcon className="w-8 h-8 ring-2 ring-card rounded-lg" />
                    </div>
                    <p className="text-[0.75rem] text-muted-foreground leading-snug">
                      You&apos;ll be redirected to{" "}
                      <span className="text-foreground" style={{ fontWeight: 600 }}>
                        CCAvenue secure checkout
                      </span>{" "}
                      to complete payment.
                    </p>
                  </div>

                  <div className="flex items-center gap-2 mt-4 text-[0.75rem] text-muted-foreground">
                    <Shield className="w-3.5 h-3.5 text-green-500 shrink-0" />
                    256-bit SSL · PCI-DSS compliant gateway
                  </div> */}

                  <div className="mt-6 pt-5 border-t border-border/60">
                    <h3 className="text-[0.6875rem] text-muted-foreground uppercase tracking-wider mb-3" style={{ fontWeight: 700 }}>
                      Coupon code
                    </h3>
                    {appliedCoupon ? (
                      <div className="flex items-center justify-between gap-2 bg-green-500/5 border border-green-500/15 rounded-lg px-3 py-2.5">
                        <div>
                          <p className="text-[0.6875rem] text-green-700 uppercase tracking-wider" style={{ fontWeight: 700 }}>
                            Applied coupon
                          </p>
                          <p className="text-[0.8125rem] font-mono text-green-700" style={{ fontWeight: 700 }}>
                            {appliedCoupon.code}
                          </p>
                          <p className="text-[0.6875rem] text-green-600" style={{ fontWeight: 600 }}>
                            −₹{couponDiscount.toLocaleString()} discount
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={removeCoupon}
                          className="p-1.5 rounded-md hover:bg-green-500/10 text-muted-foreground hover:text-foreground"
                          title="Remove coupon"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={couponInput}
                          onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                          placeholder="Enter code"
                          className={`${inputClass} font-mono uppercase flex-1`}
                        />
                        <button
                          type="button"
                          onClick={applyCoupon}
                          disabled={couponApplying || !couponInput.trim()}
                          className="px-4 py-2.5 rounded-lg bg-primary text-white text-[0.75rem] hover:bg-primary/90 disabled:opacity-60 shrink-0"
                          style={{ fontWeight: 600 }}
                        >
                          {couponApplying ? "…" : "Apply"}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Step 3 — Confirmation */}
              {currentStep === 3 && (
                <motion.div
                  initial={{ scale: 0.97, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.4, ease: "easeOut" }}
                >
                  {/* Success header */}
                  <div className="bg-gradient-to-r from-primary/8 via-purple-glow/5 to-primary/8 border border-primary/15 rounded-xl p-5 mb-5 flex items-center gap-4">
                    <div className="w-12 h-12 bg-green-500/10 rounded-xl flex items-center justify-center border border-green-500/20 flex-shrink-0">
                      <CheckCircle2 className="w-6 h-6 text-green-500" />
                    </div>
                    <div>
                      <h2 className="text-[1.125rem] text-foreground" style={{ fontWeight: 700 }}>Booking Confirmed!</h2>
                      <p className="text-[0.8125rem] text-muted-foreground">Booking ID: <span className="text-primary" style={{ fontWeight: 600 }}>{bookingId}</span></p>
                    </div>
                  </div>

                  {/* Two-column: Details + QR */}
                  <div className="bg-card rounded-xl border border-border/60 overflow-hidden">
                    <div className="flex flex-col sm:flex-row">
                      {/* Left — Booking Details */}
                      <div className="flex-1 p-5 sm:p-6">
                        <h3 className="text-[0.6875rem] text-muted-foreground uppercase tracking-wider mb-4" style={{ fontWeight: 600 }}>Booking Details</h3>
                        <div className="space-y-3">
                          <div className="flex items-start gap-3">
                            <div className="w-12 h-12 rounded-lg overflow-hidden flex-shrink-0">
                              <img src={event.image} alt="" loading="lazy" className="w-full h-full object-cover" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-[0.8125rem] text-foreground" style={{ fontWeight: 600 }}>{event.title}</p>
                              <p className="text-[0.6875rem] text-muted-foreground flex items-center gap-1 mt-0.5">
                                <MapPin className="w-3 h-3" /> {event.location}
                              </p>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-3 pt-2">
                            <div className="bg-secondary/50 rounded-lg p-3">
                              <p className="text-[0.625rem] text-muted-foreground uppercase tracking-wider" style={{ fontWeight: 500 }}>Date</p>
                              <p className="text-[0.8125rem] text-foreground mt-0.5" style={{ fontWeight: 600 }}>{formattedDate}</p>
                            </div>
                            <div className="bg-secondary/50 rounded-lg p-3">
                              <p className="text-[0.625rem] text-muted-foreground uppercase tracking-wider" style={{ fontWeight: 500 }}>Tickets</p>
                              <p className="text-[0.8125rem] text-foreground mt-0.5" style={{ fontWeight: 600 }}>{totalTickets} ticket{totalTickets > 1 ? "s" : ""}</p>
                            </div>
                            <div className="bg-secondary/50 rounded-lg p-3">
                              <p className="text-[0.625rem] text-muted-foreground uppercase tracking-wider" style={{ fontWeight: 500 }}>Time</p>
                              <p className="text-[0.8125rem] text-foreground mt-0.5" style={{ fontWeight: 600 }}>{event.time?.trim() ? event.time : "—"}</p>
                            </div>
                            <div className="bg-secondary/50 rounded-lg p-3">
                              <p className="text-[0.625rem] text-muted-foreground uppercase tracking-wider" style={{ fontWeight: 500 }}>Duration</p>
                              <p className="text-[0.8125rem] text-foreground mt-0.5" style={{ fontWeight: 600 }}>{event.duration}</p>
                            </div>
                          </div>

                          {appliedCoupon && couponDiscount > 0 && (
                            <div className="flex justify-between items-center text-[0.8125rem] text-green-700 bg-green-500/5 px-3 py-2 rounded-lg border border-green-500/15">
                              <span className="flex items-center gap-1.5" style={{ fontWeight: 600 }}>
                                <Tag className="w-3.5 h-3.5 shrink-0" />
                                <span>
                                  Applied coupon{" "}
                                  <span className="font-mono text-[0.75rem]">{appliedCoupon.code}</span>
                                </span>
                              </span>
                              <span style={{ fontWeight: 700 }}>−₹{couponDiscount.toLocaleString()}</span>
                            </div>
                          )}
                          {appliedCoupon && couponDiscount > 0 && (
                            <div className="flex justify-between text-[0.8125rem] text-muted-foreground">
                              <span>Subtotal</span>
                              <span className="line-through">₹{discountedSubtotal.toLocaleString()}</span>
                            </div>
                          )}
                          <div className="flex justify-between items-center pt-3 border-t border-border/60">
                            <span className="text-[0.875rem] text-foreground" style={{ fontWeight: 600 }}>Total Paid</span>
                            <span className="text-[1.125rem] text-primary" style={{ fontWeight: 700 }}>₹{total.toLocaleString()}</span>
                          </div>
                        </div>
                      </div>

                      {/* Right — QR Code */}
                      <div className="sm:w-56 border-t sm:border-t-0 sm:border-l border-border/60 p-5 sm:p-6 flex flex-col items-center justify-center bg-secondary/20">
                        <div className="w-32 h-32 bg-card rounded-xl border-2 border-dashed border-border flex items-center justify-center mb-3 overflow-hidden">
                          {confirmationQrUrl ? (
                            <img src={confirmationQrUrl} alt="Booking QR" loading="lazy" decoding="async" className="w-full h-full object-contain p-1" />
                          ) : (
                            <QrCode className="w-16 h-16 text-foreground/50" />
                          )}
                        </div>
                        <p className="text-[0.6875rem] text-muted-foreground text-center">Show this QR code<br />at the venue</p>
                      </div>
                    </div>

                    {/* Action buttons */}
                    <div className="border-t border-border/60 p-4 flex gap-3">
                      <button
                        type="button"
                        disabled={!bookingId || pdfDownloading}
                        onClick={async () => {
                          if (!bookingId) {
                            toast.error("Booking ID missing. Please refresh and try again.");
                            return;
                          }
                          setPdfDownloading(true);
                          try {
                            const scanUrl = scanToken
                              ? `${window.location.origin}/ticket/${encodeURIComponent(String(bookingId))}?token=${encodeURIComponent(String(scanToken))}`
                              : `${window.location.origin}/profile`;
                            await downloadBookingTicketPdf({
                              bookingId,
                              eventId: event.id,
                              eventTitle: String(event.title || "Event"),
                              eventLocation: String(event.location || "—"),
                              visitDateDisplay: formattedDate,
                              visitDateIso: selectedDate || undefined,
                              eventTime: event.time?.trim() ? String(event.time) : undefined,
                              duration: event.duration ? String(event.duration) : undefined,
                              adultCount,
                              childCount,
                              seniorCount,
                              ticketBreakdown: ticketLines.map((l) => ({
                                type: l.type,
                                qty: l.qty,
                              })),
                              totalAmount: total,
                              purchaserName: userDetails.name,
                              purchaserEmail: userDetails.email,
                              purchaserPhone: userDetails.phone,
                              scanUrl,
                            });
                            toast.success("Ticket PDF downloaded");
                          } catch (e) {
                            console.error(e);
                            toast.error("Could not generate PDF. Try again.");
                          } finally {
                            setPdfDownloading(false);
                          }
                        }}
                        className="flex-1 flex items-center justify-center gap-2 bg-gradient-to-r from-primary to-purple-glow text-white py-2.5 rounded-lg text-[0.8125rem] hover:shadow-lg hover:shadow-primary/25 transition-all disabled:opacity-60 disabled:pointer-events-none"
                        style={{ fontWeight: 600 }}
                      >
                        <Download className="w-4 h-4" /> {pdfDownloading ? "Preparing…" : "Download Ticket"}
                      </button>
                      <Link to="/" className="flex-1 flex items-center justify-center gap-2 border border-border/60 py-2.5 rounded-lg text-[0.8125rem] text-foreground hover:bg-secondary transition-colors" style={{ fontWeight: 600 }}>
                        <Eye className="w-4 h-4" /> Back to Home
                      </Link>
                    </div>
                  </div>
                </motion.div>
              )}
            </motion.div>

            {/* Navigation Buttons */}
            {currentStep < 3 && (
              <div className="flex gap-3 mt-5">
                {currentStep > 1 && (
                  <button
                    onClick={() => setCurrentStep((p) => p - 1)}
                    className="flex items-center gap-1.5 px-5 cursor-pointer py-3 border border-border/60 rounded-lg text-[0.8125rem] hover:bg-secondary transition-colors"
                    style={{ fontWeight: 500 }}
                  >
                    <ChevronLeft className="w-4 h-4" /> Back
                  </button>
                )}
                <button
                  onClick={createBooking}
                  disabled={!canNext()}
                  className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-lg text-[0.8125rem] transition-all ${canNext()
                    ? "bg-gradient-to-r from-primary to-purple-glow text-white hover:shadow-lg hover:shadow-primary/25 cursor-pointer"
                    : "bg-secondary text-muted-foreground cursor-not-allowed"
                    }`}
                  style={{ fontWeight: 700, letterSpacing: "0.02em" }}
                >
                  {currentStep === 2 ? `Pay ₹${total.toLocaleString()}` : "Continue"}
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Order Summary sidebar */}
          {currentStep < 3 && (
            <div className="w-full">
              <div className="bg-card rounded-xl border border-border/60 p-5 sticky top-24">
                <h3 className="text-[0.6875rem] text-muted-foreground uppercase tracking-wider mb-3.5" style={{ fontWeight: 700 }}>Order Summary</h3>
                <div className="flex gap-3 mb-4">
                  <img src={event.image} alt={event.title} loading="lazy" className="w-14 h-14 rounded-lg object-cover shrink-0" />
                  <div className="min-w-0">
                    <p className="text-[0.8125rem] text-foreground line-clamp-2 leading-snug" style={{ fontWeight: 600 }}>{event.title}</p>
                    {event.packageName ? (
                      <p className="text-[0.6875rem] text-primary mt-0.5" style={{ fontWeight: 600 }}>
                        {event.packageName}
                      </p>
                    ) : null}
                    <p className="text-[0.6875rem] text-muted-foreground mt-0.5 line-clamp-2 leading-relaxed">{event.location}</p>
                  </div>
                </div>

                {selectedDate ? (
                  <div className="mb-4 rounded-lg border border-primary/20 bg-primary/5 px-3.5 py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-primary">
                      <Calendar className="w-4 h-4 shrink-0" />
                      <span className="text-[0.6875rem] uppercase tracking-wider" style={{ fontWeight: 600 }}>
                        Date
                      </span>
                    </div>
                    <span className="text-[0.8125rem] text-foreground" style={{ fontWeight: 700 }}>
                      {formattedDate}
                    </span>
                  </div>
                ) : null}

                <div className="border-t border-border/60 pt-3.5">
                  <h4 className="text-[0.8125rem] text-foreground mb-2.5" style={{ fontWeight: 700 }}>
                    Ticket Summary
                  </h4>
                  {event.offer ? (
                    <div className="flex items-center gap-2 bg-gradient-to-r from-primary/8 to-purple-glow/5 border border-primary/15 rounded-lg px-3 py-2 mb-2.5">
                      <Tag className="w-4 h-4 text-primary flex-shrink-0" />
                      <span className="text-[0.75rem] text-primary" style={{ fontWeight: 700 }}>{event.offer}</span>
                    </div>
                  ) : null}
                  <div className="space-y-2">
                    {ticketLines.map((line) => (
                      <div
                        key={`${line.type}-${line.price}`}
                        className="flex justify-between items-center gap-2 text-[0.8125rem] py-2 px-3 bg-secondary/50 rounded-lg"
                      >
                        <span className="text-muted-foreground">
                          {line.type} x {line.qty}
                        </span>
                        <span className="shrink-0" style={{ fontWeight: 600 }}>
                          ₹{(line.qty * line.price).toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {(freeTickets > 0 || (appliedCoupon && couponDiscount > 0)) && (
                  <div className="border-t border-border/60 pt-3 mt-3.5 space-y-2">
                    {freeTickets > 0 && (
                      <div className="flex justify-between text-[0.8125rem] text-green-600 bg-green-500/5 px-2.5 py-1.5 rounded-lg border border-green-500/10">
                        <span className="flex items-center gap-1" style={{ fontWeight: 600 }}>
                          <Tag className="w-3 h-3" /> {freeTickets} Free!
                        </span>
                        <span style={{ fontWeight: 600 }}>−₹{freeTicketValue.toLocaleString()}</span>
                      </div>
                    )}
                    {appliedCoupon && couponDiscount > 0 && (
                      <div className="text-[0.8125rem] text-green-700 bg-green-500/5 px-2.5 py-2 rounded-lg border border-green-500/15">
                        <p className="text-[0.6875rem] uppercase tracking-wider text-green-700 mb-1" style={{ fontWeight: 700 }}>
                          Applied coupon
                        </p>
                        <div className="flex justify-between items-center">
                          <span className="flex items-center gap-1 font-mono" style={{ fontWeight: 600 }}>
                            <Tag className="w-3 h-3 shrink-0" /> {appliedCoupon.code}
                          </span>
                          <span style={{ fontWeight: 700 }}>−₹{couponDiscount.toLocaleString()}</span>
                        </div>
                      </div>
                    )}
                    <div className="flex justify-between text-[0.8125rem] text-muted-foreground pt-0.5">
                      <span>Subtotal</span>
                      <span className="line-through">₹{discountedSubtotal.toLocaleString()}</span>
                    </div>
                  </div>
                )}

                <div className="flex justify-between items-center text-[0.9375rem] pt-3.5 mt-3.5 border-t border-border/60" style={{ fontWeight: 700 }}>
                  <span>Total ({totalTickets} ticket{totalTickets > 1 ? "s" : ""})</span>
                  <span className="text-primary">₹{total.toLocaleString()}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}