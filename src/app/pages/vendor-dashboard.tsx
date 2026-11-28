import { useState, useEffect, useRef, useMemo, type ChangeEvent } from "react";
import { useNavigate, useParams } from "react-router";
import { motion } from "motion/react";
import { toast } from "sonner";
import logo from "../../assests/book-ggh-logo.png";
import {
  LayoutDashboard,
  Calendar,
  PlusCircle,
  BarChart3,
  UserCircle,
  MapPin,
  Phone,
  Mail,
  Star,
  Menu,
  X,
  TrendingUp,
  IndianRupee,
  Ticket,
  Pencil,
  Trash2,
  Upload,
  ChevronDown,
  LogOut,
  Power,
  PowerOff,
  Boxes,
  ClipboardList,
  CreditCard,
  Quote,
  Clock,
  CheckCircle2,
  XCircle,
  Search,
  ArrowUpRight,
  Info,
  MessageSquare,
  History,
  Image,
  QrCode,
  Download,
} from "lucide-react";
import { categories as staticCategories } from "../data";
import type { Category } from "../data";
import API from "../../api/api";
import QRCode from "qrcode";
import { jsPDF } from "jspdf";
import { mapApiCategoriesToUi, slugifyCategoryName } from "../utils/categoriesApi";
import { getStoredUserRole, getAuthToken, getStoredUserRaw, clearVendorAuthSession, isVendorImpersonationTab } from "../utils/auth";
import type { IncludedExcludedValue } from "../components/IncludedExcludedEditor";
import { IncludedExcludedEditor } from "../components/IncludedExcludedEditor";
import { VenueDetailsEditor } from "../components/VenueDetailsEditor";
import { VendorPackagesPanel } from "../components/vendor-packages-panel";
import { InquiryMetaRows } from "../components/inquiry-meta-rows";
import {
  InquiryEmailHistoryPanel,
  InquiryReplyPanel,
  type InquiryMessageRow,
} from "../components/inquiry-panels";
import { VendorTestimonialsPanel } from "../components/vendor-testimonials-panel";
import { fetchVendorPackages } from "../utils/vendorPackagesApi";
import {
  parseEventPackages,
  snapshotFromVendorPackage,
  type EventPackageSnapshot,
} from "../utils/eventPackages";
import {
  emptyVenueDetailRow,
  parseVenueDetails,
  type VenueDetailRow,
} from "../utils/eventVenueDetails";

const apiOrigin = (import.meta.env.VITE_API_URL || "").replace(
  /\/api\/pool\/?$/,
  "",
);
const MAX_EVENT_IMAGES = 5;

function eventFlagFromApi(raw: unknown): boolean {
  if (raw === true || raw === 1 || raw === "1") return true;
  if (raw === false || raw === 0 || raw === "0") return false;
  return Boolean(raw);
}

function mapKycRowToForm(row: Record<string, unknown> | null | undefined) {
  if (!row || typeof row !== "object") {
    return {
      status: "not_submitted",
      identityProofType: "",
      identityFront: "",
      identityBack: "",
      businessProofType: "",
      businessProof: "",
      accountHolderName: "",
      bankName: "",
      accountNumber: "",
      ifscCode: "",
      bankProof: "",
      addressProofType: "",
      addressProof: "",
      rejectionReason: null as string | null,
      rejectionComment: null as string | null,
      submittedAt: null as string | null,
      verifiedAt: null as string | null,
    };
  }
  return {
    status: String(row.status ?? "not_submitted"),
    identityProofType: String(row.identityProofType ?? ""),
    identityFront: String(row.identityFront ?? ""),
    identityBack: String(row.identityBack ?? ""),
    businessProofType: String(row.businessProofType ?? ""),
    businessProof: String(row.businessProof ?? ""),
    accountHolderName: String(row.accountHolderName ?? ""),
    bankName: String(row.bankName ?? ""),
    accountNumber: String(row.accountNumber ?? ""),
    ifscCode: String(row.ifscCode ?? ""),
    bankProof: String(row.bankProof ?? ""),
    addressProofType: String(row.addressProofType ?? ""),
    addressProof: String(row.addressProof ?? ""),
    rejectionReason: row.rejectionReason != null ? String(row.rejectionReason) : null,
    rejectionComment: row.rejectionComment != null ? String(row.rejectionComment) : null,
    submittedAt: row.submittedAt != null ? String(row.submittedAt) : null,
    verifiedAt: row.verifiedAt != null ? String(row.verifiedAt) : null,
  };
}

type KycFormState = ReturnType<typeof mapKycRowToForm>;

/** Matches text/select inputs: bordered box so file control looks clickable */
const kycFileFieldWrapClass =
  "mt-2 flex w-full items-center rounded-lg border border-border/60 bg-background px-3 py-2 text-[0.8125rem] shadow-sm transition-colors focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/15";
const kycFileInputClassName =
  "w-full min-w-0 cursor-pointer text-[0.75rem] text-muted-foreground file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-1.5 file:text-[0.75rem] file:font-medium file:text-foreground hover:file:bg-secondary/80";

function kycStatusBannerClass(status: string): string {
  const s = String(status || "not_submitted").toLowerCase();
  if (s === "verified") {
    return "border border-emerald-500/20 bg-gradient-to-r from-emerald-500/5 to-emerald-600/[0.03]";
  }
  if (s === "rejected") {
    return "border border-red-500/20 bg-gradient-to-r from-red-500/5 to-red-600/[0.03]";
  }
  if (s === "under_review") {
    return "border border-sky-500/20 bg-gradient-to-r from-sky-500/5 to-sky-600/[0.03]";
  }
  return "border border-amber-500/20 bg-gradient-to-r from-amber-500/5 to-amber-600/[0.03]";
}

/** UI copy when account and/or KYC block creating new events */
function eventCreationGateCopy(
  approval: "Approved" | "Pending" | "Rejected",
  kycStatus: string,
): { title: string; body: string; hint?: string; variant: "reject" | "pending" | "kyc" } {
  if (approval === "Rejected") {
    return {
      title: "Account rejected — event creation disabled",
      body: "Your vendor account is currently rejected. Please contact support or complete required profile and KYC, then request a fresh review.",
      variant: "reject",
    };
  }
  if (approval !== "Approved") {
    return {
      title: "Account pending approval — event creation disabled",
      body: "Your vendor account is under admin review. After approval, you must also pass KYC verification before you can add events.",
      variant: "pending",
    };
  }
  const k = String(kycStatus || "not_submitted").toLowerCase();
  if (k === "under_review") {
    return {
      title: "KYC under review — event creation disabled",
      body: "Your KYC documents are being verified. Please try again later — reviews are usually completed within 1–2 business days.",
      hint: "Typical support / review hours: Mon–Sat, 10:00 AM – 6:00 PM IST.",
      variant: "kyc",
    };
  }
  if (k === "rejected") {
    return {
      title: "KYC rejected — verify again to add events",
      body: "Your account is approved, but your KYC was rejected. Open Profile → KYC, update your documents, and resubmit. Both an approved account and verified KYC are required to publish events.",
      variant: "kyc",
    };
  }
  return {
    title: "Complete KYC verification — event creation disabled",
    body: "Your account is approved, but you must submit KYC under Profile → KYC and wait until it shows Verified before adding events.",
    hint: "Both account approval and verified KYC are required to create events.",
    variant: "kyc",
  };
}

function parseImageObject(raw: unknown): string[] {
  let value = raw;
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const item of value) {
    const url = String(item ?? "").trim();
    if (!url) continue;
    if (!out.includes(url)) out.push(url);
    if (out.length >= MAX_EVENT_IMAGES) break;
  }
  return out;
}

function normalizeEventImages(primary: string | null, raw: unknown): string[] {
  const fromObject = parseImageObject(raw);
  const p = String(primary ?? "").trim();
  const merged = p ? [p, ...fromObject.filter((u) => u !== p)] : fromObject;
  return merged.slice(0, MAX_EVENT_IMAGES);
}

function mergeTicketsFromApi(
  rows: { type: string; price: number; capacity: number }[],
) {
  if (!Array.isArray(rows) || rows.length === 0) return [];
  const out: { type: string; price: string; capacity: string }[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    const type = String(row?.type ?? "").trim();
    if (!type) continue;
    const key = type.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      type,
      price: row.price != null ? String(row.price) : "",
      capacity: row.capacity != null ? String(row.capacity) : "",
    });
  }
  return out;
}

const sidebarItems = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "events", label: "My Events", icon: Calendar },
  { id: "packages", label: "Packages", icon: Boxes },
  { id: "testimonials", label: "Testimonials", icon: Quote },
  { id: "bookings", label: "Bookings", icon: Ticket },
  { id: "inquiries", label: "Inquiries", icon: Mail },
  { id: "support", label: "Support Tickets", icon: MessageSquare },
  { id: "tickets", label: "Ticket Inventory", icon: ClipboardList },
  { id: "earnings", label: "Payments & Earnings", icon: CreditCard },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
  { id: "profile", label: "Profile", icon: UserCircle },
];

/** Tabs that exist in the router but are not shown in the sidebar (e.g. Add Event). */
const VENDOR_ROUTE_TAB_IDS = [...sidebarItems.map((i) => i.id), "add"];

type CategoryDynamicField = {
  key: string;
  label: string;
  type: "text" | "number" | "textarea" | "option";
  placeholder?: string;
  options?: string[];
};

type CityOption = {
  id: number;
  city_name: string;
  state: string;
  country: string;
};

type VendorSupportTicket = {
  id: string;
  ticketNumber: string;
  subject: string;
  description: string;
  status: "pending" | "processing" | "closed";
  attachmentImage: string;
  createdAt: string;
};

type VendorSupportMessage = {
  id: string;
  senderRole: "admin" | "vendor";
  senderName: string;
  message: string;
  createdAt: string;
};

type VendorInquiryRow = {
  id: number;
  eventId: number;
  eventTitle: string;
  vendorName: string;
  packageName: string;
  inquiryType: string;
  name: string;
  phone: string;
  email: string;
  bookingDate: string;
  description: string;
  status: string;
  createdAt: string;
};

function parseCategoryDynamicFields(raw: unknown): CategoryDynamicField[] {
  let value = raw;
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(value)) return [];
  return value
    .filter((item) => item && typeof item === "object")
    .map((item) => {
      const row = item as Record<string, unknown>;
      const type = String(row.type || "text").toLowerCase() as CategoryDynamicField["type"];
      const safeType: CategoryDynamicField["type"] = ["text", "number", "textarea", "option"].includes(type)
        ? type
        : "text";
      return {
        key: String(row.key || "").trim(),
        label: String(row.label || "").trim(),
        type: safeType,
        placeholder: (() => {
          if (row.placeholder == null) return undefined;
          const ph = String(row.placeholder).trim();
          return ph || undefined;
        })(),
        options: Array.isArray(row.options)
          ? row.options.map((o) => String(o)).filter(Boolean)
          : typeof row.options === "string"
            ? row.options.split(",").map((o) => o.trim()).filter(Boolean)
            : [],
      };
    })
    .filter((row) => row.key && row.label);
}

/** Stored `poolevents.dynamic_inputs` → form state (string values per key). */
function parseDynamicInputsFromApi(raw: unknown): Record<string, string> {
  if (raw == null) return {};
  let obj: unknown = raw;
  if (typeof raw === "string") {
    try {
      obj = JSON.parse(raw);
    } catch {
      return {};
    }
  }
  if (typeof obj !== "object" || obj === null || Array.isArray(obj)) {
    return {};
  }
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    if (v == null) continue;
    if (typeof v === "object" && !Array.isArray(v)) {
      const row = v as { value?: unknown };
      if (row.value == null) continue;
      out[String(k)] = String(row.value);
      continue;
    }
    out[String(k)] = String(v);
  }
  return out;
}

// const vendorEvents = events.slice(0, 6).map((e, i) => ({
//   ...e,
//   active: i !== 3,
//   totalCapacity: [500, 200, 1000, 300, 150, 80][i],
//   soldTickets: [342, 156, 872, 0, 98, 67][i],
// }));

// const bookingsData = [
//   { id: "LB78423", event: "Splash World", customer: "Priya Sharma", email: "priya@email.com", phone: "+91 98765 43210", date: "Mar 18, 2026", tickets: 3, amount: "₹2,397", status: "Confirmed" },
//   { id: "LB78419", event: "Neon Arcade", customer: "Rahul Verma", email: "rahul@email.com", phone: "+91 98765 43211", date: "Mar 19, 2026", tickets: 2, amount: "₹998", status: "Confirmed" },
//   { id: "LB78415", event: "Music Festival", customer: "Anita Desai", email: "anita@email.com", phone: "+91 98765 43212", date: "Mar 28, 2026", tickets: 3, amount: "₹4,497", status: "Pending" },
//   { id: "LB78411", event: "KidZania", customer: "Vikram Patel", email: "vikram@email.com", phone: "+91 98765 43213", date: "Mar 20, 2026", tickets: 3, amount: "₹1,797", status: "Confirmed" },
//   { id: "LB78407", event: "Escape Room", customer: "Meera Kapoor", email: "meera@email.com", phone: "+91 98765 43214", date: "Mar 17, 2026", tickets: 2, amount: "₹1,098", status: "Cancelled" },
//   { id: "LB78403", event: "Splash World", customer: "Arjun Reddy", email: "arjun@email.com", phone: "+91 98765 43215", date: "Mar 21, 2026", tickets: 4, amount: "₹3,196", status: "Confirmed" },
//   { id: "LB78399", event: "Cooking Class", customer: "Sneha Jain", email: "sneha@email.com", phone: "+91 98765 43216", date: "Mar 23, 2026", tickets: 1, amount: "₹1,899", status: "Pending" },
// ];
// const [bookingsData,setbookingsData] = useState<any>([])

// const ticketInventory = [
//   { event: "Splash World Water Park", adult: { available: 158, total: 500 }, child: { available: 80, total: 200 }, status: "available" },
//   { event: "Neon Arcade Gaming Zone", adult: { available: 44, total: 200 }, child: { available: 30, total: 100 }, status: "available" },
//   { event: "Summer Music Festival 2026", adult: { available: 128, total: 1000 }, child: { available: 0, total: 0 }, status: "available" },
//   { event: "KidZania Fun World", adult: { available: 0, total: 150 }, child: { available: 0, total: 150 }, status: "out_of_stock" },
//   { event: "Mountain Edge Adventure", adult: { available: 52, total: 150 }, child: { available: 0, total: 0 }, status: "available" },
//   { event: "Italian Cooking Class", adult: { available: 13, total: 80 }, child: { available: 0, total: 0 }, status: "available" },
// ];

// const totalBookings = [
//   { name: "Splash World", bookings: 423, pct: 85 },
//   { name: "Neon Arcade", bookings: 312, pct: 63 },
//   { name: "Music Festival", bookings: 287, pct: 58 },
//   { name: "KidZania", bookings: 225, pct: 45 },
// ];
// const monthRevenue = [
//       { month: "January", revenue: "₹72,450", pct: 60 },
//       { month: "February", revenue: "₹89,230", pct: 74 },
//       { month: "March", revenue: "₹1,21,350", pct: 100 },
// ]

type VendorEventItem = {
  id: number;
  title: string;
  price: number | null;
  image: string;
  totalCapacity: number;
  soldTickets: number;
  active: boolean;
  eventDate: string;
};

type TicketInventoryItem = {
  event: string;
  adult: { available: number; total: number };
  child: { available: number; total: number };
  status?: string;
};

type EventBookingAnalyticsItem = {
  name: string;
  bookings: number;
  pct: number;
};

type MonthlyRevenueItem = {
  month: string;
  revenue: string | number;
  pct: number;
};

type VendorBookingItem = {
  id: string;
  event: string;
  customer: string;
  email: string;
  phone: string;
  date: string;
  tickets: number;
  gross: number;
  serviceCharges: number;
  netSettlement: number;
  serviceChargePercent: number | null;
  amount: number;
  couponCode: string | null;
  couponDiscount: number;
  paymentStatus: string;
  paymentMethod: string;
  transactionId: string | null;
  status: string;
};

type VendorEarningsSummary = {
  totalEarningsFormatted: string;
  pendingPayoutFormatted: string;
  completedPaidFormatted: string;
  availableBalanceFormatted: string;
  lastPayoutFormatted: string;
  lastPayoutDate: string | null;
  bookingCount: number;
  grossSalesFormatted: string;
};

type VendorPayoutRow = {
  id: number;
  payoutCode: string;
  date: string;
  amountFormatted: string;
  method: string;
  statusLabel: string;
  status: string;
};

const emptyEarningsSummary: VendorEarningsSummary = {
  totalEarningsFormatted: "₹0",
  pendingPayoutFormatted: "₹0",
  completedPaidFormatted: "₹0",
  availableBalanceFormatted: "₹0",
  lastPayoutFormatted: "₹0",
  lastPayoutDate: null,
  bookingCount: 0,
  grossSalesFormatted: "₹0",
};

const categoryFieldConfigs: Record<
  string,
  {
    fields: string[];
    labels: Record<string, string>;
    placeholders: Record<string, string>;
  }
> = {
  "water-parks": {
    fields: [
      "dailyCapacity",
      "timeSlots",
      "adultPrice",
      "childPrice",
      "seasonalPass",
    ],
    labels: {
      dailyCapacity: "Daily Visitor Capacity",
      timeSlots: "Available Time Slots",
      adultPrice: "Adult Entry Price (₹)",
      childPrice: "Child Entry Price (₹)",
      seasonalPass: "Seasonal Pass Available?",
    },
    placeholders: {
      dailyCapacity: "e.g. 500 visitors per day",
      timeSlots: "e.g. Morning (10 AM - 2 PM), Evening (3 PM - 7 PM)",
      adultPrice: "799",
      childPrice: "499",
      seasonalPass: "Yes / No",
    },
  },
  gaming: {
    fields: ["sessionDuration", "capacityPerSlot", "timeSlots", "gameCredits"],
    labels: {
      sessionDuration: "Session Duration",
      capacityPerSlot: "Capacity Per Slot",
      timeSlots: "Available Time Slots",
      gameCredits: "Game Credits Included",
    },
    placeholders: {
      sessionDuration: "e.g. 2 hours",
      capacityPerSlot: "20 people",
      timeSlots: "11 AM - 1 PM, 2 PM - 4 PM, 5 PM - 7 PM",
      gameCredits: "50 credits",
    },
  },
  events: {
    fields: [
      "eventDate",
      "eventTime",
      "seatCapacity",
      "ticketTypes",
      "vipSeating",
    ],
    labels: {
      eventDate: "Event Date",
      eventTime: "Event Time",
      seatCapacity: "Total Seat Capacity",
      ticketTypes: "Ticket Types",
      vipSeating: "VIP Seating Available?",
    },
    placeholders: {
      eventDate: "Select event date",
      eventTime: "e.g. 7:00 PM - 11:00 PM",
      seatCapacity: "1000",
      ticketTypes: "General, VIP, Premium",
      vipSeating: "Yes / No",
    },
  },
  kids: {
    fields: ["batchTiming", "ageLimit", "seatLimit", "parentSupervision"],
    labels: {
      batchTiming: "Batch Timings",
      ageLimit: "Age Limit",
      seatLimit: "Kids Per Batch",
      parentSupervision: "Parent Supervision Required?",
    },
    placeholders: {
      batchTiming: "e.g. 10 AM - 12 PM, 2 PM - 4 PM",
      ageLimit: "e.g. 3-14 years",
      seatLimit: "25",
      parentSupervision: "Yes / No",
    },
  },
  trekking: {
    fields: [
      "startDate",
      "endDate",
      "groupSize",
      "meetupLocation",
      "difficulty",
    ],
    labels: {
      startDate: "Trek Start Date",
      endDate: "Trek End Date (if multi-day)",
      groupSize: "Max Group Size",
      meetupLocation: "Meetup Point",
      difficulty: "Difficulty Level",
    },
    placeholders: {
      startDate: "Select start date",
      endDate: "Leave empty for single-day trek",
      groupSize: "30",
      meetupLocation: "e.g. Sinhagad Fort Base Parking",
      difficulty: "Easy / Moderate / Difficult",
    },
  },
  trips: {
    fields: [
      "startDate",
      "endDate",
      "groupSize",
      "meetupLocation",
      "transport",
      "accommodation",
    ],
    labels: {
      startDate: "Trip Start Date",
      endDate: "Trip End Date",
      groupSize: "Max Group Size",
      meetupLocation: "Pick-up Point",
      transport: "Transport Included?",
      accommodation: "Accommodation Type",
    },
    placeholders: {
      startDate: "Select start date",
      endDate: "Select end date",
      groupSize: "40",
      meetupLocation: "e.g. Railway Station Exit 3",
      transport: "AC Bus / Train / Self-arranged",
      accommodation: "Hotel / Resort / Homestay / Camping",
    },
  },
  adventure: {
    fields: [
      "activityTypes",
      "safetyGear",
      "instructorProvided",
      "experienceRequired",
    ],
    labels: {
      activityTypes: "Activities Included",
      safetyGear: "Safety Gear Provided?",
      instructorProvided: "Professional Instructor?",
      experienceRequired: "Prior Experience Required?",
    },
    placeholders: {
      activityTypes: "e.g. Ziplining, Rappelling, Rock Climbing",
      safetyGear: "Yes / No",
      instructorProvided: "Yes / No",
      experienceRequired: "Yes / No / Beginner Friendly",
    },
  },
  food: {
    fields: ["cuisineType", "mealType", "dietaryOptions", "durationHours"],
    labels: {
      cuisineType: "Cuisine Type",
      mealType: "Meal Type",
      dietaryOptions: "Dietary Options",
      durationHours: "Event Duration",
    },
    placeholders: {
      cuisineType: "Italian / Indian / Chinese / Multi-cuisine",
      mealType: "Breakfast / Lunch / Dinner / All-day",
      dietaryOptions: "Veg / Non-veg / Vegan / Jain",
      durationHours: "e.g. 3-4 hours",
    },
  },
  workshops: {
    fields: [
      "skillLevel",
      "materialsIncluded",
      "certificateProvided",
      "maxParticipants",
    ],
    labels: {
      skillLevel: "Skill Level",
      materialsIncluded: "Materials Provided?",
      certificateProvided: "Certificate Provided?",
      maxParticipants: "Max Participants",
    },
    placeholders: {
      skillLevel: "Beginner / Intermediate / Advanced",
      materialsIncluded: "Yes / No",
      certificateProvided: "Yes / No",
      maxParticipants: "20",
    },
  },
  wellness: {
    fields: [
      "serviceType",
      "sessionDuration",
      "therapistQualification",
      "coupleSession",
    ],
    labels: {
      serviceType: "Services Included",
      sessionDuration: "Session Duration",
      therapistQualification: "Therapist Qualification",
      coupleSession: "Couple Session Available?",
    },
    placeholders: {
      serviceType: "Massage / Facial / Sauna / Spa Package",
      sessionDuration: "e.g. 90 minutes",
      therapistQualification: "Certified / Licensed",
      coupleSession: "Yes / No",
    },
  },
  "group-experiences": {
    fields: [
      "minGroupSize",
      "maxGroupSize",
      "teamBuildingActivities",
      "customization",
    ],
    labels: {
      minGroupSize: "Minimum Group Size",
      maxGroupSize: "Maximum Group Size",
      teamBuildingActivities: "Team Building Activities?",
      customization: "Customization Available?",
    },
    placeholders: {
      minGroupSize: "10",
      maxGroupSize: "50",
      teamBuildingActivities: "Yes / No",
      customization: "Yes / No",
    },
  },
};


export function VendorDashboardPage() {
  const navigate = useNavigate();
  const { tab: tabParam, eventId: eventIdParam } = useParams<{
    tab?: string;
    eventId?: string;
  }>();
  const tabIds = useMemo(() => new Set(VENDOR_ROUTE_TAB_IDS), []);

  const [activeTab, setActiveTab] = useState(() => {
    if (eventIdParam != null && eventIdParam !== "") return "add";
    if (tabParam && tabIds.has(tabParam)) return tabParam;
    return "dashboard";
  });

  const [eventEditLoading, setEventEditLoading] = useState(false);

  useEffect(() => {
    if (eventIdParam != null && eventIdParam !== "") {
      setActiveTab("add");
      return;
    }
    if (tabParam === "settings") {
      navigate("/vendor/profile", { replace: true });
      return;
    }
    if (!tabParam) return;
    if (!tabIds.has(tabParam)) {
      navigate("/vendor/dashboard", { replace: true });
      return;
    }
    setActiveTab(tabParam);
  }, [tabParam, eventIdParam, navigate, tabIds]);

  const goToTab = (id: string) => {
    setActiveTab(id);
    if (id === "add") {
      navigate("/vendor/add", { replace: true });
      return;
    }
    navigate(`/vendor/${id}`, { replace: true });
  };

  const token =
    typeof window !== "undefined" ? getAuthToken() : null;
  // ------------------------------------ //
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [vendorEvents, setVendorEvents] = useState<VendorEventItem[]>([]);
  const [ticketInventory, setticketInventory] = useState<TicketInventoryItem[]>([]);
  const [totalBookings, settotalBookings] = useState<EventBookingAnalyticsItem[]>([]);
  const [monthRevenue, setmonthRevenue] = useState<MonthlyRevenueItem[]>([]);
  const [supportTickets, setSupportTickets] = useState<VendorSupportTicket[]>([]);
  const [vendorInquiries, setVendorInquiries] = useState<VendorInquiryRow[]>([]);
  const [inquiriesLoading, setInquiriesLoading] = useState(false);
  const [inquiryReplyOpen, setInquiryReplyOpen] = useState(false);
  const [selectedInquiry, setSelectedInquiry] = useState<VendorInquiryRow | null>(null);
  const [inquiryReplySubject, setInquiryReplySubject] = useState("");
  const [inquiryReplyDescription, setInquiryReplyDescription] = useState("");
  const [inquiryReplySending, setInquiryReplySending] = useState(false);
  const [inquiryHistoryOpen, setInquiryHistoryOpen] = useState(false);
  const [inquiryHistoryLoading, setInquiryHistoryLoading] = useState(false);
  const [inquiryHistoryMessages, setInquiryHistoryMessages] = useState<InquiryMessageRow[]>([]);
  const [historyInquiry, setHistoryInquiry] = useState<VendorInquiryRow | null>(null);
  const [supportLoading, setSupportLoading] = useState(false);
  const [supportSubmitting, setSupportSubmitting] = useState(false);
  const [supportChatOpen, setSupportChatOpen] = useState(false);
  const [selectedSupportTicketId, setSelectedSupportTicketId] = useState("");
  const [supportMessages, setSupportMessages] = useState<VendorSupportMessage[]>([]);
  const [supportReply, setSupportReply] = useState("");
  const [supportDetailLoading, setSupportDetailLoading] = useState(false);
  const [supportReplySending, setSupportReplySending] = useState(false);
  const [earningsSummary, setEarningsSummary] = useState<VendorEarningsSummary>(emptyEarningsSummary);
  const [earningsHistory, setEarningsHistory] = useState<VendorPayoutRow[]>([]);
  const [earningsLoading, setEarningsLoading] = useState(false);
  const [supportImageUploading, setSupportImageUploading] = useState(false);
  const [supportForm, setSupportForm] = useState({
    subject: "",
    description: "",
    attachmentImage: "",
  });
  const [user, setUser] = useState<{ name: string; email?: string; phone?: string } | null>(null);
  const [vendorApprovalStatus, setVendorApprovalStatus] = useState<
    "Approved" | "Pending" | "Rejected"
  >("Pending");
  const [profileSubTab, setProfileSubTab] = useState<"details" | "kyc">("details");
  const [profileForm, setProfileForm] = useState({
    businessName: "",
    ownerName: "",
    category: "",
    experience: "",
    location: "",
    serviceLocations: "",
    phone: "",
    email: "",
    description: "",
    profileImage: "",
  });
  const [profileEdit, setProfileEdit] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileLogoUploading, setProfileLogoUploading] = useState(false);
  const [profileRating, setProfileRating] = useState({ rating: 0, reviews: 0 });
  const [kycForm, setKycForm] = useState<KycFormState>(() => mapKycRowToForm(undefined));
  const [kycEdit, setKycEdit] = useState(false);
  const [kycSaving, setKycSaving] = useState(false);
  const [kycFiles, setKycFiles] = useState<{
    identityFront: File | null;
    identityBack: File | null;
    businessProof: File | null;
    bankProof: File | null;
    addressProof: File | null;
  }>({
    identityFront: null,
    identityBack: null,
    businessProof: null,
    bankProof: null,
    addressProof: null,
  });

  // console.log(user);

  useEffect(() => {

    const fetchEvents = async () => {
      try {
        const res = await API.get("/get-event");
        const rows = Array.isArray(res.data?.events) ? res.data.events : [];

        // 🔥 backend data ko UI format me convert
        const formatted: VendorEventItem[] = rows.map((e: Record<string, unknown>) => ({
          id: Number(e.id ?? 0),
          title: String(e.title ?? ""),
          price: e.price != null ? Number(e.price) : null,
          image: e.image
            ? `${apiOrigin}${String(e.image)}`
            : "https://via.placeholder.com/300",
          totalCapacity: Number(e.total_capacity ?? 0),
          soldTickets: 0,
          active: e.status === "published",
          eventDate: e.event_date ? String(e.event_date).split("T")[0] : "",
        }));

        setVendorEvents(formatted);
      } catch (err) {
        console.log(err);
      }
    };

    const fetchBookings = async () => {
      try {
        const res = await API.get("/get-bookings");
        const rows = Array.isArray(res.data?.bookings) ? res.data.bookings : [];

        // { id: "LB78423", event: "Splash World", customer: "Priya Sharma", email: "priya@email.com", phone: "+91 98765 43210", date: "Mar 18, 2026", tickets: 3, amount: "₹2,397", status: "Confirmed" }
        // 🔥 backend data ko UI format me convert
        const formatted: VendorBookingItem[] = rows.map((e: Record<string, unknown>) => {
          const gross = Number(e.total_amount ?? 0);
          const sc = Number(e.service_charges ?? 0);
          const net = Number(
            e.net_settlement != null ? e.net_settlement : gross - sc,
          );
          const pct =
            e.service_charge_percent != null && e.service_charge_percent !== ""
              ? Number(e.service_charge_percent)
              : null;
          return {
            id: String(e.booking_id ?? ""),
            event: String((e.event as { title?: string })?.title ?? ""),
            customer: String(e.name ?? ""),
            email: String(e.email ?? ""),
            phone: String(e.phone ?? ""),
            date: String(e.event_date ?? ""),
            tickets: Number(e.total_tickets ?? 0),
            gross,
            serviceCharges: sc,
            netSettlement: net,
            serviceChargePercent: pct != null && Number.isFinite(pct) ? pct : null,
            amount: gross,
            couponCode: e.coupon_code ? String(e.coupon_code) : null,
            couponDiscount: Number(e.coupon_discount ?? 0),
            paymentStatus: String(e.payment_status || "paid"),
            paymentMethod: String(e.payment_method || "ccavenue"),
            transactionId: e.payment_transaction_id ? String(e.payment_transaction_id) : null,
            status: e.status == "active" ? "Confirmed" : "Pending",
          };
        });

        setbookingsData(formatted);
      } catch (err) {
        console.log(err);
      }
    };

    // { event: "Splash World Water Park", adult: { available: 158, total: 500 }
    const eventInventory = async () => {
      try {
        const res = await API.get("/event-inventory");

        setticketInventory(Array.isArray(res.data?.events) ? res.data.events : []);
      } catch (err) {
        console.log(err);
      }
    };

    const analytics = async () => {
      try {
        const res = await API.get("/analytics");

        settotalBookings(Array.isArray(res.data?.events) ? res.data.events : []);
        setmonthRevenue(Array.isArray(res.data?.monthly) ? res.data.monthly : []);
      } catch (err) {
        console.log(err);
      }
    };

    const fetchSupportTickets = async () => {
      setSupportLoading(true);
      try {
        const res = await API.get("/support/tickets/vendor");
        const rows = Array.isArray(res.data?.tickets) ? res.data.tickets : [];
        const mapped: VendorSupportTicket[] = rows.map((row: Record<string, unknown>) => ({
          id: String(row.id ?? ""),
          ticketNumber: String(row.ticketNumber ?? "—"),
          subject: String(row.subject ?? ""),
          description: String(row.description ?? ""),
          status:
            String(row.status ?? "").toLowerCase() === "closed"
              ? "closed"
              : String(row.status ?? "").toLowerCase() === "processing"
                ? "processing"
                : "pending",
          attachmentImage: String(row.attachmentImage ?? ""),
          createdAt: row.createdAt
            ? new Date(String(row.createdAt)).toLocaleDateString()
            : "—",
        }));
        setSupportTickets(mapped);
        setSelectedSupportTicketId((prev) =>
          prev && mapped.some((t) => t.id === prev)
            ? prev
            : mapped.length > 0
              ? mapped[0].id
              : "",
        );
      } catch (err) {
        console.log(err);
        setSupportTickets([]);
        setSelectedSupportTicketId("");
      } finally {
        setSupportLoading(false);
      }
    };

    // 🔥 Yahi main logic hai
    if (activeTab === "bookings" || activeTab === "dashboard") {
      fetchBookings();
    }
    if (activeTab === "events" || activeTab === "dashboard") {
      fetchEvents();
    }
    if (activeTab === "tickets") {
      eventInventory();
    }
    if (activeTab === "analytics" || activeTab === "dashboard") {
      analytics();
    }
    if (activeTab === "support") {
      fetchSupportTickets();
    }
    if (activeTab === "earnings") {
      (async () => {
        setEarningsLoading(true);
        try {
          const res = await API.get("/vendor-earnings");
          const s = res.data?.summary || {};
          setEarningsSummary({
            totalEarningsFormatted: String(s.totalEarningsFormatted ?? "₹0"),
            pendingPayoutFormatted: String(s.pendingPayoutFormatted ?? "₹0"),
            completedPaidFormatted: String(s.completedPaidFormatted ?? "₹0"),
            availableBalanceFormatted: String(s.availableBalanceFormatted ?? "₹0"),
            lastPayoutFormatted: String(s.lastPayoutFormatted ?? "₹0"),
            lastPayoutDate: s.lastPayoutDate ? String(s.lastPayoutDate) : null,
            bookingCount: Number(s.bookingCount ?? 0),
            grossSalesFormatted: String(s.grossSalesFormatted ?? "₹0"),
          });
          const rows = Array.isArray(res.data?.history) ? res.data.history : [];
          setEarningsHistory(
            rows.map((p: Record<string, unknown>) => ({
              id: Number(p.id),
              payoutCode: String(p.payoutCode ?? ""),
              date: String(p.paidAtFormatted || p.createdAtFormatted || "—"),
              amountFormatted: String(p.amountFormatted ?? "₹0"),
              method: String(p.method ?? "Bank Transfer"),
              statusLabel: String(p.statusLabel ?? p.status ?? "Pending"),
              status: String(p.status ?? "pending").toLowerCase(),
            })),
          );
        } catch (err: unknown) {
          const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
          toast.error(msg || "Could not load earnings");
          setEarningsSummary(emptyEarningsSummary);
          setEarningsHistory([]);
        } finally {
          setEarningsLoading(false);
        }
      })();
    }
    if (activeTab === "inquiries") {
      (async () => {
        setInquiriesLoading(true);
        try {
          const res = await API.get("/event-inquiries/vendor");
          const rows = Array.isArray(res.data?.inquiries) ? res.data.inquiries : [];
          setVendorInquiries(
            rows.map((row: Record<string, unknown>) => ({
              id: Number(row.id ?? 0),
              eventId: Number(row.eventId ?? 0),
              eventTitle: String(row.eventTitle ?? "Event"),
              vendorName: String(row.vendorName ?? row.vendor_name ?? ""),
              packageName: String(row.packageName ?? row.package_name ?? ""),
              inquiryType: String(row.inquiryType ?? row.inquiry_type ?? "event"),
              name: String(row.name ?? ""),
              phone: String(row.phone ?? ""),
              email: String(row.email ?? ""),
              bookingDate: String(row.bookingDate ?? row.booking_date ?? ""),
              description: String(row.description ?? ""),
              status: String(row.status ?? "new"),
              createdAt: row.createdAt
                ? new Date(String(row.createdAt)).toLocaleString()
                : "—",
            })),
          );
        } catch (err: unknown) {
          const ax = err as { response?: { data?: { message?: string } } };
          toast.error(ax.response?.data?.message || "Could not load inquiries");
          setVendorInquiries([]);
        } finally {
          setInquiriesLoading(false);
        }
      })();
    }
    if (activeTab === "profile") {
      (async () => {
        setProfileLoading(true);
        try {
          const res = await API.get("/vendor-me");
          const v = res.data?.vendor as Record<string, unknown> | undefined;
          const k = res.data?.kyc as Record<string, unknown> | undefined;
          if (v) {
            setProfileForm({
              businessName: String(v.businessName ?? v.name ?? ""),
              ownerName: String(v.ownerName ?? ""),
              category: String(v.category ?? ""),
              experience: String(v.experience ?? ""),
              location: String(v.location ?? ""),
              serviceLocations: String(v.serviceLocations ?? ""),
              phone: String(v.phone ?? ""),
              email: String(v.email ?? ""),
              description: String(v.description ?? ""),
              profileImage: String(v.profileImage ?? ""),
            });
            setProfileRating({
              rating: Number(v.rating ?? 0),
              reviews: Number(v.reviews ?? 0),
            });
            const status = String(v.approvalStatus || "").trim();
            if (status === "Approved" || status === "Pending" || status === "Rejected") {
              setVendorApprovalStatus(status);
            }
          }
          setKycForm(mapKycRowToForm(k));
          setKycEdit(false);
          setKycFiles({
            identityFront: null,
            identityBack: null,
            businessProof: null,
            bankProof: null,
            addressProof: null,
          });
        } catch {
          toast.error("Could not load profile");
        } finally {
          setProfileLoading(false);
        }
      })();
    }
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== "add") return;
    let cancelled = false;
    (async () => {
      setVendorPackagesLoading(true);
      try {
        const res = await fetchVendorPackages();
        if (cancelled) return;
        setVendorPackageOptions(
          Array.isArray(res?.data) ? (res.data as Record<string, unknown>[]) : [],
        );
      } catch {
        if (!cancelled) setVendorPackageOptions([]);
      } finally {
        if (!cancelled) setVendorPackagesLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeTab]);

  useEffect(() => {
    if (!token) {
      toast.error("Session expired, please login!");
      navigate('/login/vendor', {
        state: { message: "Session expired, please login!" },
      })
      return;
    }

    const role = getStoredUserRole();
    if (role !== "vendor") {
      if (role === "admin" && !isVendorImpersonationTab()) {
        const allowAdminEventEdit =
          tabParam === "add" ||
          (eventIdParam != null && eventIdParam !== "");
        if (!allowAdminEventEdit) {
          toast.error("Admin account — opening admin panel.");
          navigate("/admin", { replace: true });
          return;
        }
      } else {
        clearVendorAuthSession();
        navigate("/login/vendor", { replace: true });
        return;
      }
    }

    const userString = getStoredUserRaw();
    if (userString) {
      setUser(JSON.parse(userString));
    }
  }, [navigate, tabParam, eventIdParam, token]);

  useEffect(() => {
    if (!token) return;
    const role = getStoredUserRole();
    if (role !== "vendor") return;
    (async () => {
      try {
        const res = await API.get("/vendor-me");
        const v = res.data?.vendor as Record<string, unknown> | undefined;
        const k = res.data?.kyc as Record<string, unknown> | undefined;
        const status = String(v?.approvalStatus || "").trim();
        if (status === "Approved" || status === "Pending" || status === "Rejected") {
          setVendorApprovalStatus(status);
        }
        setKycForm(mapKycRowToForm(k));
      } catch {
        // keep defaults
      }
    })();
  }, [token]);

  const [eventStates, setEventStates] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(vendorEvents.map((e) => [String(e.id), e.active])),
  );
  const [ticketStatuses, setTicketStatuses] = useState<Record<number, string>>(() =>
    Object.fromEntries(
      ticketInventory.map((item, i) => [i, item.status ?? "available"]),
    ),
  );
  const [bookingSearch, setBookingSearch] = useState("");
  const [bookingFilter, setBookingFilter] = useState("all");
  const [vendorQrOpen, setVendorQrOpen] = useState(false);
  const [vendorScanToken, setVendorScanToken] = useState("");
  const [vendorScanUrl, setVendorScanUrl] = useState("");
  const [vendorQrDataUrl, setVendorQrDataUrl] = useState("");
  const [vendorQrLoading, setVendorQrLoading] = useState(false);

  // New states for dynamic event form
  const [selectedCategory, setSelectedCategory] = useState("");
  const [eventFormData, setEventFormData] = useState<Record<string, string>>(
    {},
  );
  const [dynamicInputsByCategory, setDynamicInputsByCategory] = useState<
    Record<string, Record<string, string>>
  >({});
  const [categoryDynamicFieldsMap, setCategoryDynamicFieldsMap] = useState<
    Record<string, CategoryDynamicField[]>
  >({});

  const [vendorCategories, setVendorCategories] =
    useState<Category[]>(staticCategories);
  const [cities, setCities] = useState<CityOption[]>([]);
  const [eventImageObject, setEventImageObject] = useState<string[]>([]);
  const [eventImageUploading, setEventImageUploading] = useState(false);
  const [mentionImgObject, setMentionImgObject] = useState<IncludedExcludedValue>({
    included: [],
    excluded: [],
  });
  const eventImageInputRef = useRef<HTMLInputElement>(null);
  const supportImageInputRef = useRef<HTMLInputElement>(null);
  const profileLogoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await API.get("/categories");
        const rows = res.data?.categories;
        if (Array.isArray(rows) && rows.length > 0) {
          setVendorCategories(mapApiCategoriesToUi(rows));
          const dynamicMap: Record<string, CategoryDynamicField[]> = {};
          rows.forEach((row: { name?: string; slug?: unknown; input_object?: unknown }) => {
            const name = String(row.name || "").trim();
            const byNameSlug = slugifyCategoryName(name);
            const byDbSlug =
              typeof row.slug === "string" && row.slug.trim() !== ""
                ? row.slug.trim().toLowerCase()
                : byNameSlug;
            const fields = parseCategoryDynamicFields(row.input_object);
            // Keep aliases for slug + legacy name-based category values.
            dynamicMap[byDbSlug] = fields;
            dynamicMap[byNameSlug] = fields;
            if (name) {
              dynamicMap[name] = fields;
              dynamicMap[name.toLowerCase()] = fields;
            }
          });
          setCategoryDynamicFieldsMap(dynamicMap);
        }
      } catch {
        /* fallback: staticCategories */
      }
    })();
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const res = await API.get("/cities");
        const rows = Array.isArray(res.data?.cities) ? res.data.cities : [];
        setCities(rows);
      } catch {
        setCities([]);
      }
    })();
  }, []);

  const selectedCategoryDynamicFields =
    categoryDynamicFieldsMap[selectedCategory] || [];

  const inputClass =
    "w-full px-4 py-3 bg-card border border-border/60 rounded-lg text-[0.875rem] outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10 transition-all";

  const toggleEvent = async (id: number | string) => {
    // setEventStates((prev) => ({ ...prev, [id]: !prev[id] }));

    try {
      // current event nikaal
      const currentEvent = vendorEvents.find((e) => String(e.id) === String(id));

      if (!currentEvent) return;

      const newStatus = currentEvent.active ? "draft" : "published";

      // 🔥 API call
      await API.put(`/events/${id}/status`, {
        status: newStatus,
      });

      toast.success("Status updated 🔥");

      // 🔄 UI update (instant feel)
      setVendorEvents((prev) =>
        prev.map((e) => (String(e.id) === String(id) ? { ...e, active: !e.active } : e)),
      );
      setEventStates((prev) => ({
        ...prev,
        [String(id)]: !currentEvent.active,
      }));
    } catch (err: unknown) {
      console.log(err);
      toast.error("Failed to update 💀");
    }
  };
  const [bookingsData, setbookingsData] = useState<VendorBookingItem[]>([]);

  const filteredBookings = bookingsData.filter((b) => {
    const matchesSearch =
      !bookingSearch ||
      b.customer.toLowerCase().includes(bookingSearch.toLowerCase()) ||
      b.id.toLowerCase().includes(bookingSearch.toLowerCase()) ||
      b.event.toLowerCase().includes(bookingSearch.toLowerCase()) ||
      String(b.gross ?? b.amount ?? "").includes(bookingSearch) ||
      String(b.serviceCharges ?? "").includes(bookingSearch) ||
      String(b.netSettlement ?? "").includes(bookingSearch);
    const matchesFilter =
      bookingFilter === "all" || b.status.toLowerCase() === bookingFilter;
    return matchesSearch && matchesFilter;
  });

  useEffect(() => {
    setEventStates((prev) => {
      const next: Record<string, boolean> = { ...prev };
      for (const e of vendorEvents) {
        const id = String(e.id);
        if (!(id in next)) {
          next[id] = Boolean(e.active);
        }
      }
      return next;
    });
  }, [vendorEvents]);

  const stats = useMemo(() => {
    const parseInr = (raw: unknown): number => {
      const digits = String(raw ?? "").replace(/[^\d]/g, "");
      return digits ? Number(digits) : 0;
    };
    const totalBookings = bookingsData.length;
    const paidRows = bookingsData.filter(
      (b: { status?: string }) =>
        String(b.status ?? "").toLowerCase() === "confirmed",
    );
    const revenue = paidRows.reduce(
      (s: number, b: { gross?: number; amount?: number }) =>
        s + Number(b.gross ?? b.amount ?? 0),
      0,
    );
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const upcoming = vendorEvents.filter(
      (ev: { active?: boolean; eventDate?: string }) => {
        if (!ev.active || !ev.eventDate) return false;
        const d = new Date(String(ev.eventDate).split("T")[0]);
        if (Number.isNaN(d.getTime())) return false;
        d.setHours(0, 0, 0, 0);
        return d >= today;
      },
    ).length;
    const activeCount = vendorEvents.filter((ev: { id?: string | number; active?: boolean }) => {
      const id = String(ev.id);
      return Boolean(eventStates[id] ?? ev.active);
    }).length;
    const totalEvents = vendorEvents.length;

    const monthArr = Array.isArray(monthRevenue) ? monthRevenue : [];
    let revChange: string | null = null;
    if (monthArr.length >= 2) {
      const last = parseInr(monthArr[monthArr.length - 1]?.revenue);
      const prev = parseInr(monthArr[monthArr.length - 2]?.revenue);
      if (prev > 0) {
        const ch = Math.round(((last - prev) / prev) * 100);
        revChange = `${ch >= 0 ? "+" : ""}${ch}% vs prior month`;
      }
    }

    return [
      {
        label: "Total Bookings",
        value: totalBookings.toLocaleString("en-IN"),
        change: null as string | null,
        icon: Ticket,
        color: "#6C3CE7",
      },
      {
        label: "Revenue (paid)",
        value: `₹${revenue.toLocaleString("en-IN")}`,
        change: revChange,
        icon: IndianRupee,
        color: "#10B981",
      },
      {
        label: "Upcoming events",
        value: String(upcoming),
        change: null as string | null,
        icon: Clock,
        color: "#F59E0B",
      },
      {
        label: "Active Events",
        value: totalEvents ? `${activeCount}/${totalEvents}` : "0/0",
        change: "",
        icon: Calendar,
        color: "#3B82F6",
      },
    ];
  }, [bookingsData, vendorEvents, eventStates, monthRevenue]);

  const StatusBadge = ({ status }: { status: string }) => {
    const styles: Record<string, string> = {
      Confirmed: "bg-green-500/8 text-green-600 border-green-500/15",
      Pending: "bg-amber-500/8 text-amber-600 border-amber-500/15",
      Cancelled: "bg-red-500/8 text-red-500 border-red-500/15",
    };
    return (
      <span
        className={`px-2.5 py-1 rounded-md text-[0.6875rem] border ${styles[status] || ""}`}
        style={{ fontWeight: 600 }}
      >
        {status}
      </span>
    );
  };

  const [editingEventId, setEditingEventId] = useState<number | null>(null);

  const accountApproved = vendorApprovalStatus === "Approved";
  const kycVerified = String(kycForm.status || "").toLowerCase() === "verified";
  const isEditEventRoute =
    eventIdParam != null && String(eventIdParam).trim() !== "";
  /** New events only when both account + KYC are OK */
  const canCreateEvents = accountApproved && kycVerified;
  /** Create: needs KYC. Edit by URL or loaded id: allowed when account approved */
  const canAccessAddEventForm =
    accountApproved &&
    (kycVerified || editingEventId != null || isEditEventRoute);

  const [formData, setFormData] = useState({
    title: "",
    category: "",
    description: "",
    location: "",
    googleMapLink: "",
    youtubeLink: "",
    city: "",
    state: "",
    country: "",
    meetupPoint: "",
    date: "",
    endDate: "",
    duration: "",
    totalCapacity: "",
    inquiryForm: false,
    onlineBooking: false,
    eventHtml: "",
  });

  const [eventPackages, setEventPackages] = useState<EventPackageSnapshot[]>([]);
  const [venueDetails, setVenueDetails] = useState<VenueDetailRow[]>([
    emptyVenueDetailRow(),
  ]);
  const [vendorPackageOptions, setVendorPackageOptions] = useState<
    Record<string, unknown>[]
  >([]);
  const [vendorPackagesLoading, setVendorPackagesLoading] = useState(false);

  const resetEventForm = () => {
    setEditingEventId(null);
    setSelectedCategory("");
    setEventFormData({});
    setDynamicInputsByCategory({});
    setEventImageObject([]);
    setMentionImgObject({ included: [], excluded: [] });
    setFormData({
      title: "",
      category: "",
      description: "",
      location: "",
      googleMapLink: "",
      youtubeLink: "",
      city: "",
      state: "",
      country: "",
      meetupPoint: "",
      date: "",
      endDate: "",
      duration: "",
      totalCapacity: "",
      inquiryForm: false,
      onlineBooking: false,
      eventHtml: "",
    });
    setEventPackages([]);
    setVenueDetails([emptyVenueDetailRow()]);
  };

  /** Edit opens `/vendor/add/:id` so refresh keeps the same event. Data loads in useEffect below. */
  const goToEditEvent = (eventId: number) => {
    navigate(`/vendor/add/${eventId}`);
  };

  const applyEventApiToForm = (
    eventId: number,
    e: Record<string, unknown>,
    ticketRows: unknown[],
  ) => {
    setEditingEventId(eventId);
    setFormData({
      title: String(e.title ?? ""),
      category: String(e.category ?? ""),
      description: String(e.description ?? ""),
      location: String(e.location ?? ""),
      googleMapLink: String(e.google_map_link ?? ""),
      youtubeLink: String(e.youtube_link ?? ""),
      city: String(e.city ?? ""),
      state: String(e.state ?? ""),
      country: String(e.country ?? ""),
      meetupPoint: String(e.meetup_point ?? ""),
      date: String(e.event_date ?? ""),
      endDate: String(e.event_end_date ?? ""),
      duration: String(e.duration ?? ""),
      totalCapacity:
        e.total_capacity != null ? String(e.total_capacity) : "",
      inquiryForm: eventFlagFromApi(e.inquiry_form ?? e.inquiryForm),
      onlineBooking: eventFlagFromApi(e.online_booking ?? e.onlineBooking),
      eventHtml: String(e.event_html ?? e.eventHtml ?? ""),
    });
    setEventPackages(parseEventPackages(e.event_packages));
    const parsedVenue = parseVenueDetails(e.venue_details, {
      location: String(e.location ?? ""),
      meetupPoint: String(e.meetup_point ?? ""),
      googleMapLink: String(e.google_map_link ?? ""),
    });
    setVenueDetails(
      parsedVenue.length > 0 ? parsedVenue : [emptyVenueDetailRow()],
    );
    setSelectedCategory(String(e.category ?? ""));
    const imgs = normalizeEventImages(
      (e.image as string | null) || null,
      e.img_object,
    );
    setEventImageObject(imgs);
    try {
      const rawMentions = e.mention_img_object;
      const parsed =
        typeof rawMentions === "string" ? JSON.parse(rawMentions) : rawMentions;
      const included = Array.isArray((parsed as { included?: unknown })?.included)
        ? (parsed as { included: unknown[] }).included
        : [];
      const excluded = Array.isArray((parsed as { excluded?: unknown })?.excluded)
        ? (parsed as { excluded: unknown[] }).excluded
        : [];
      setMentionImgObject({
        included: included.map((x) => String(x ?? "").trim()).filter(Boolean),
        excluded: excluded.map((x) => String(x ?? "").trim()).filter(Boolean),
      });
    } catch {
      setMentionImgObject({ included: [], excluded: [] });
    }
    const parsedInputs = parseDynamicInputsFromApi(e.dynamic_inputs);
    setEventFormData(parsedInputs);
    setDynamicInputsByCategory(
      e.category ? { [String(e.category)]: parsedInputs } : {},
    );
  };

  useEffect(() => {
    if (eventIdParam == null || eventIdParam === "") {
      return;
    }
    const id = Number(eventIdParam);
    if (!Number.isFinite(id) || id < 1) {
      navigate("/vendor/add", { replace: true });
      return;
    }
    const ac = new AbortController();
    setEventEditLoading(true);
    (async () => {
      try {
        const res = await API.get(`/vendor-event/${id}`, {
          signal: ac.signal,
        });
        const e = res.data.event as Record<string, unknown>;
        const ticketRows = Array.isArray(res.data.tickets) ? res.data.tickets : [];
        applyEventApiToForm(id, e, ticketRows);
      } catch (err: unknown) {
        if (ac.signal.aborted) return;
        const ax = err as { response?: { data?: { message?: string } } };
        toast.error(ax.response?.data?.message || "Could not load event");
        navigate("/vendor/events", { replace: true });
      } finally {
        setEventEditLoading(false);
      }
    })();
    return () => ac.abort();
  }, [eventIdParam, navigate]);

  const handleDeleteEvent = async (eventId: number) => {
    if (!window.confirm("Delete this event permanently?")) return;
    try {
      await API.delete(`/events/${eventId}`);
      toast.success("Event deleted");
      setVendorEvents((prev) => prev.filter((ev) => ev.id !== eventId));
      if (editingEventId === eventId) {
        resetEventForm();
        navigate("/vendor/events", { replace: true });
      }
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Delete failed");
    }
  };

  const handleEventImageChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const remainingSlots = MAX_EVENT_IMAGES - eventImageObject.length;
    if (remainingSlots <= 0) {
      toast.error(`You can upload maximum ${MAX_EVENT_IMAGES} images`);
      e.target.value = "";
      return;
    }
    if (files.length > remainingSlots) {
      toast.error(`Only ${remainingSlots} more image(s) allowed`);
      e.target.value = "";
      return;
    }
    for (const file of files) {
      if (file.size > 5 * 1024 * 1024) {
        toast.error(`"${file.name}" is larger than 5MB`);
        e.target.value = "";
        return;
      }
    }

    setEventImageUploading(true);
    try {
      const uploaded: string[] = [];
      for (const file of files) {
        const fd = new FormData();
        fd.append("image", file);
        const res = await API.post("/upload-event-image", fd);
        const url = res.data?.url as string | undefined;
        if (url) uploaded.push(url);
      }
      if (uploaded.length > 0) {
        const next = [...eventImageObject, ...uploaded].slice(0, MAX_EVENT_IMAGES);
        setEventImageObject(next);
        toast.success(`${uploaded.length} image(s) uploaded`);
      }
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Image upload failed");
    } finally {
      setEventImageUploading(false);
      e.target.value = "";
    }
  };

  const removeEventImage = (index: number) => {
    const next = eventImageObject.filter((_, i) => i !== index);
    setEventImageObject(next);
  };

  const handleCityChange = (cityName: string) => {
    const selected = cities.find((c) => c.city_name === cityName);
    setFormData((prev) => ({
      ...prev,
      city: cityName,
      state: selected?.state || "",
      country: selected?.country || "",
    }));
  };

  const handleCategoryChange = (nextCategory: string) => {
    setDynamicInputsByCategory((prev) => {
      if (!selectedCategory) return prev;
      return {
        ...prev,
        [selectedCategory]: eventFormData,
      };
    });
    setSelectedCategory(nextCategory);
    setEventFormData(dynamicInputsByCategory[nextCategory] || {});
    setFormData((prev) => ({ ...prev, category: nextCategory }));
  };

  const updateDynamicFieldValue = (fieldKey: string, value: string) => {
    setEventFormData((prev) => {
      const next = {
        ...prev,
        [fieldKey]: value,
      };
      if (selectedCategory) {
        setDynamicInputsByCategory((cache) => ({
          ...cache,
          [selectedCategory]: next,
        }));
      }
      return next;
    });
  };

  const handleSubmit = async (status: string) => {
    try {
      if (formData.date && formData.endDate && formData.endDate < formData.date) {
        toast.error("End Date cannot be before Start Date");
        return;
      }
      const labelByKey = Object.fromEntries(
        selectedCategoryDynamicFields.map((f) => [f.key, f.label]),
      );
      const dynamicInputs = Object.fromEntries(
        Object.entries(eventFormData)
          .filter(([, v]) => v != null && String(v).trim() !== "")
          .map(([key, value]) => [
            key,
            {
              label: labelByKey[key] || key,
              value: String(value),
            },
          ]),
      );
      const payload = {
        image: eventImageObject[0] || undefined,
        img_object: eventImageObject,
        mention_img_object: JSON.stringify(mentionImgObject),
        ...formData,
        googleMapLink: formData.googleMapLink.trim(),
        youtubeLink: formData.youtubeLink.trim(),
        category: selectedCategory || formData.category,
        status,
        endDate: formData.endDate || null,
        time: null,
        originalPrice: null,
        eventPackages,
        eventHtml: formData.eventHtml,
        venueDetails: venueDetails
          .map((row) => ({
            header: row.header.trim(),
            description: row.description.trim(),
            icon: "check",
            ...(row.link?.trim() ? { link: row.link.trim() } : {}),
          }))
          .filter((row) => row.header || row.description || row.link),
        totalCapacity: Number(formData.totalCapacity) || 0,
        dynamicInputs,
        inquiryForm: formData.inquiryForm,
        onlineBooking: formData.onlineBooking,
        inquiry_form: formData.inquiryForm ? 1 : 0,
        online_booking: formData.onlineBooking ? 1 : 0,
      };
      if (eventImageObject.length < 1) {
        toast.error("At least 1 event image is required");
        return;
      }
      if (eventImageObject.length > MAX_EVENT_IMAGES) {
        toast.error(`Maximum ${MAX_EVENT_IMAGES} images allowed`);
        return;
      }
      if (eventPackages.length < 1) {
        toast.error("Select at least one package before submitting");
        return;
      }
      if (editingEventId != null) {
        await API.put(`/events/${editingEventId}`, payload);
        const reload = await API.get(`/vendor-event/${editingEventId}`);
        const e = reload.data.event as Record<string, unknown>;
        const ticketRows = Array.isArray(reload.data.tickets)
          ? reload.data.tickets
          : [];
        applyEventApiToForm(editingEventId, e, ticketRows);
        toast.success("Event updated");
      } else {
        await API.post("/create-event", payload);
        toast.success("Event created");
        resetEventForm();
        goToTab("events");
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed 💀");
    }
  };

  const saveVendorProfile = async () => {
    try {
      setProfileSaving(true);
      const res = await API.post("/update-settings", {
        businessName: profileForm.businessName.trim(),
        ownerName: profileForm.ownerName.trim(),
        category: profileForm.category.trim(),
        experience: profileForm.experience.trim(),
        location: profileForm.location.trim(),
        serviceLocations: profileForm.serviceLocations.trim(),
        phone: profileForm.phone.trim(),
        email: profileForm.email.trim(),
        description: profileForm.description,
        profileImage: profileForm.profileImage.trim(),
      });
      const data = res.data as { status?: boolean; user?: { name: string; email?: string; phone?: string }; message?: string };
      if (data.status) {
        toast.success("Profile updated successfully");
        if (data.user) {
          localStorage.setItem("user", JSON.stringify(data.user));
          setUser(data.user);
        }
        setProfileEdit(false);
      } else {
        toast.error(data.message || "Update failed");
      }
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Update failed");
    } finally {
      setProfileSaving(false);
    }
  };

  const kycDocUrl = (path: string) => {
    const p = String(path || "").trim();
    if (!p) return "";
    if (p.startsWith("http")) return p;
    const base = apiOrigin.replace(/\/$/, "");
    return `${base}/${p.replace(/^\//, "")}`;
  };

  const handleProfileLogoChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Logo must be 5MB or smaller");
      e.target.value = "";
      return;
    }
    setProfileLogoUploading(true);
    try {
      const fd = new FormData();
      fd.append("image", file);
      const res = await API.post("/upload-event-image", fd);
      const url = res.data?.url as string | undefined;
      if (url) {
        setProfileForm((prev) => ({ ...prev, profileImage: url }));
        toast.success("Logo uploaded");
      }
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Logo upload failed");
    } finally {
      setProfileLogoUploading(false);
      e.target.value = "";
    }
  };

  const saveKyc = async () => {
    if (kycForm.status === "verified") {
      toast.error("Verified KYC cannot be edited from here.");
      return;
    }
    if (!kycForm.identityProofType || !kycForm.businessProofType || !kycForm.addressProofType) {
      toast.error("Select identity, business, and address proof types.");
      return;
    }
    const hasDoc = (path: string, file: File | null) =>
      !!(path && String(path).trim()) || !!file;
    if (
      !hasDoc(kycForm.identityFront, kycFiles.identityFront) ||
      !hasDoc(kycForm.identityBack, kycFiles.identityBack) ||
      !hasDoc(kycForm.businessProof, kycFiles.businessProof) ||
      !hasDoc(kycForm.bankProof, kycFiles.bankProof) ||
      !hasDoc(kycForm.addressProof, kycFiles.addressProof)
    ) {
      toast.error("Upload each document or keep your existing uploads.");
      return;
    }
    if (
      !kycForm.accountHolderName.trim() ||
      !kycForm.bankName.trim() ||
      !kycForm.accountNumber.trim() ||
      !kycForm.ifscCode.trim()
    ) {
      toast.error("Fill in all bank account fields.");
      return;
    }
    setKycSaving(true);
    try {
      const fd = new FormData();
      fd.append("identityProofType", kycForm.identityProofType);
      fd.append("businessProofType", kycForm.businessProofType);
      fd.append("addressProofType", kycForm.addressProofType);
      fd.append("accountHolderName", kycForm.accountHolderName.trim());
      fd.append("bankName", kycForm.bankName.trim());
      fd.append("accountNumber", kycForm.accountNumber.trim());
      fd.append("ifscCode", kycForm.ifscCode.trim());
      if (kycFiles.identityFront) fd.append("identityFront", kycFiles.identityFront);
      if (kycFiles.identityBack) fd.append("identityBack", kycFiles.identityBack);
      if (kycFiles.businessProof) fd.append("businessProof", kycFiles.businessProof);
      if (kycFiles.bankProof) fd.append("bankProof", kycFiles.bankProof);
      if (kycFiles.addressProof) fd.append("addressProof", kycFiles.addressProof);
      await API.post("/vendor-kyc/submit", fd);
      toast.success("KYC submitted for review");
      setKycEdit(false);
      setKycFiles({
        identityFront: null,
        identityBack: null,
        businessProof: null,
        bankProof: null,
        addressProof: null,
      });
      const res2 = await API.get("/vendor-me");
      const k2 = res2.data?.kyc as Record<string, unknown> | undefined;
      setKycForm(mapKycRowToForm(k2));
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { error?: string; message?: string } } };
      toast.error(ax.response?.data?.error || ax.response?.data?.message || "Could not submit KYC");
    } finally {
      setKycSaving(false);
    }
  };

  const handleSupportImageChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image size must be less than 5MB");
      e.target.value = "";
      return;
    }
    setSupportImageUploading(true);
    try {
      const fd = new FormData();
      fd.append("image", file);
      const res = await API.post("/upload-event-image", fd);
      const url = String(res.data?.url || "").trim();
      if (!url) {
        toast.error("Image upload failed");
        return;
      }
      setSupportForm((prev) => ({ ...prev, attachmentImage: url }));
      toast.success("Attachment uploaded");
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Image upload failed");
    } finally {
      setSupportImageUploading(false);
      e.target.value = "";
    }
  };

  const submitSupportTicket = async () => {
    const subject = supportForm.subject.trim();
    const description = supportForm.description.trim();
    if (!subject || !description) {
      toast.error("Subject and description are required");
      return;
    }
    setSupportSubmitting(true);
    try {
      await API.post("/support/tickets", {
        subject,
        description,
        attachmentImage: supportForm.attachmentImage || null,
      });
      toast.success("Support ticket raised successfully");
      setSupportForm({
        subject: "",
        description: "",
        attachmentImage: "",
      });
      const res = await API.get("/support/tickets/vendor");
      const rows = Array.isArray(res.data?.tickets) ? res.data.tickets : [];
      const mapped: VendorSupportTicket[] = rows.map((row: Record<string, unknown>) => ({
        id: String(row.id ?? ""),
        ticketNumber: String(row.ticketNumber ?? "—"),
        subject: String(row.subject ?? ""),
        description: String(row.description ?? ""),
        status:
          String(row.status ?? "").toLowerCase() === "closed"
            ? "closed"
            : String(row.status ?? "").toLowerCase() === "processing"
              ? "processing"
              : "pending",
        attachmentImage: String(row.attachmentImage ?? ""),
        createdAt: row.createdAt
          ? new Date(String(row.createdAt)).toLocaleDateString()
          : "—",
      }));
      setSupportTickets(mapped);
      if (mapped.length > 0) {
        setSelectedSupportTicketId(mapped[0].id);
      }
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not raise ticket");
    } finally {
      setSupportSubmitting(false);
    }
  };

  const supportStatusBadge = (status: VendorSupportTicket["status"]) => {
    if (status === "processing") {
      return "bg-blue-500/8 text-blue-600 border-blue-500/20";
    }
    if (status === "closed") {
      return "bg-green-500/8 text-green-600 border-green-500/20";
    }
    return "bg-amber-500/8 text-amber-700 border-amber-500/20";
  };

  const selectedSupportTicket =
    supportTickets.find((t) => t.id === selectedSupportTicketId) || null;

  const openVendorSupportChat = (ticketId: string) => {
    setSelectedSupportTicketId(ticketId);
    setSupportChatOpen(true);
  };

  const closeVendorSupportChat = () => {
    setSupportChatOpen(false);
    setSupportReply("");
  };

  const openInquiryReply = (inq: VendorInquiryRow) => {
    setSelectedInquiry(inq);
    setInquiryReplySubject(`Re: ${inq.eventTitle}`);
    setInquiryReplyDescription("");
    setInquiryReplyOpen(true);
  };

  const closeInquiryReply = () => {
    setInquiryReplyOpen(false);
    setSelectedInquiry(null);
    setInquiryReplySubject("");
    setInquiryReplyDescription("");
  };

  const closeInquiryHistory = () => {
    setInquiryHistoryOpen(false);
    setHistoryInquiry(null);
    setInquiryHistoryMessages([]);
  };

  const loadInquiryHistory = async (inq: VendorInquiryRow) => {
    setInquiryHistoryLoading(true);
    try {
      const res = await API.get(`/event-inquiries/${inq.id}/messages`);
      const rows = Array.isArray(res.data?.messages) ? res.data.messages : [];
      setInquiryHistoryMessages(
        rows.map((row: Record<string, unknown>) => ({
          id: Number(row.id ?? 0),
          inquiryId: Number(row.inquiryId ?? inq.id),
          senderRole: String(row.senderRole ?? "customer"),
          senderName: String(row.senderName ?? ""),
          subject: String(row.subject ?? ""),
          message: String(row.message ?? ""),
          createdAt: String(row.createdAt ?? ""),
        })),
      );
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not load email history");
      setInquiryHistoryMessages([]);
    } finally {
      setInquiryHistoryLoading(false);
    }
  };

  const openInquiryHistory = (inq: VendorInquiryRow) => {
    setHistoryInquiry(inq);
    setInquiryHistoryOpen(true);
    void loadInquiryHistory(inq);
  };

  const sendInquiryReply = async () => {
    if (!selectedInquiry) return;
    const subject = inquiryReplySubject.trim();
    const description = inquiryReplyDescription.trim();
    if (!subject || !description) {
      toast.error("Subject and description are required");
      return;
    }
    setInquiryReplySending(true);
    try {
      const res = await API.post(`/event-inquiries/${selectedInquiry.id}/reply`, {
        subject,
        description,
      });
      const updated = res.data?.inquiry as Record<string, unknown> | undefined;
      setVendorInquiries((prev) =>
        prev.map((r) =>
          r.id === selectedInquiry.id
            ? { ...r, status: String(updated?.status ?? "replied") }
            : r,
        ),
      );
      toast.success(String(res.data?.message || "Reply sent to customer email"));
      if (historyInquiry?.id === selectedInquiry.id) {
        void loadInquiryHistory(selectedInquiry);
      }
      closeInquiryReply();
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not send reply");
    } finally {
      setInquiryReplySending(false);
    }
  };

  const loadVendorSupportConversation = async (ticketId: string) => {
    if (!ticketId) return;
    setSupportDetailLoading(true);
    try {
      const res = await API.get(`/support/tickets/${ticketId}`);
      const rows = Array.isArray(res.data?.messages) ? res.data.messages : [];
      const mapped: VendorSupportMessage[] = rows.map((row: Record<string, unknown>) => ({
        id: String(row.id ?? ""),
        senderRole:
          String(row.senderRole ?? "").toLowerCase() === "admin" ? "admin" : "vendor",
        senderName: String(row.senderName ?? "User"),
        message: String(row.message ?? ""),
        createdAt: row.createdAt
          ? new Date(String(row.createdAt)).toLocaleString()
          : "",
      }));
      setSupportMessages(mapped);
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not load conversation");
      setSupportMessages([]);
    } finally {
      setSupportDetailLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab !== "support") return;
    if (!supportChatOpen || !selectedSupportTicketId) {
      setSupportMessages([]);
      return;
    }
    loadVendorSupportConversation(selectedSupportTicketId);
  }, [activeTab, supportChatOpen, selectedSupportTicketId]);

  useEffect(() => {
    if (activeTab === "support") return;
    setSupportChatOpen(false);
  }, [activeTab]);

  const sendVendorSupportReply = async () => {
    const ticketId = selectedSupportTicketId;
    const text = supportReply.trim();
    if (!ticketId || !text) return;
    setSupportReplySending(true);
    try {
      const res = await API.post(`/support/tickets/${ticketId}/reply`, {
        message: text,
      });
      const msg = res.data?.message as Record<string, unknown> | undefined;
      if (msg) {
        setSupportMessages((prev) => [
          ...prev,
          {
            id: String(msg.id ?? `${Date.now()}`),
            senderRole:
              String(msg.senderRole ?? "").toLowerCase() === "admin" ? "admin" : "vendor",
            senderName: String(msg.senderName ?? "Vendor"),
            message: String(msg.message ?? text),
            createdAt: msg.createdAt
              ? new Date(String(msg.createdAt)).toLocaleString()
              : new Date().toLocaleString(),
          },
        ]);
      }
      setSupportReply("");
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not send reply");
    } finally {
      setSupportReplySending(false);
    }
  };

  const signOut = () => {
    const impersonating = isVendorImpersonationTab();
    clearVendorAuthSession();
    if (impersonating) {
      window.close();
      return;
    }
    window.location.href = "/login/vendor";
  };

  useEffect(() => {
    if (!vendorQrOpen) {
      setVendorQrDataUrl("");
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        setVendorQrLoading(true);
        let tok = vendorScanToken;
        if (!tok) {
          const res = await API.get("/vendor-scan/token");
          tok = String(res.data?.token || "");
          if (!cancelled) setVendorScanToken(tok);
        }
        const url = `${window.location.origin}/vendor-scan?token=${encodeURIComponent(tok)}`;
        if (!cancelled) setVendorScanUrl(url);
        const qr = await QRCode.toDataURL(url, {
          margin: 1,
          width: 260,
          errorCorrectionLevel: "M",
        });
        if (!cancelled) setVendorQrDataUrl(qr);
      } catch (e: unknown) {
        console.error(e);
        const ax = e as { response?: { data?: { message?: string } } };
        toast.error(
          ax.response?.data?.message || "Could not generate Vendor QR",
        );
      } finally {
        if (!cancelled) setVendorQrLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [vendorQrOpen, vendorScanToken]);

  const downloadVendorQrPdf = async () => {
    if (!vendorScanUrl || !vendorQrDataUrl) {
      toast.error("QR not ready yet");
      return;
    }
    try {
      const doc = new jsPDF({ unit: "mm", format: "a4" });
      const pageW = doc.internal.pageSize.getWidth();
      const margin = 16;
      doc.setFillColor(109, 40, 217);
      doc.rect(0, 0, pageW, 10, "F");
      doc.setFontSize(14);
      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      doc.text("Go Gather Hub", margin, 7);

      doc.setTextColor(20, 20, 20);
      doc.setFontSize(18);
      doc.text("Vendor QR", margin, 22);
      doc.setFontSize(10.5);
      doc.setFont("helvetica", "normal");
      doc.text("Customers can scan this QR, enter email, and vendor can confirm tickets once.", margin, 30, {
        maxWidth: pageW - margin * 2,
      });

      const qrMm = 90;
      doc.addImage(vendorQrDataUrl, "PNG", margin, 40, qrMm, qrMm);

      doc.setFontSize(9);
      doc.setTextColor(110, 110, 110);
      doc.text("Scan URL:", margin, 40 + qrMm + 12);
      doc.setTextColor(30, 30, 30);
      doc.text(vendorScanUrl, margin, 40 + qrMm + 18, { maxWidth: pageW - margin * 2 });

      doc.save("vendor-qr.pdf");
      toast.success("Vendor QR PDF downloaded");
    } catch (e) {
      console.error(e);
      toast.error("Could not generate PDF");
    }
  };

  return (
    <div className="min-h-screen bg-background flex">
      {/* Sidebar */}
      <aside
        className={`fixed lg:static inset-y-0 left-0 z-50 w-64 bg-purple-deep transform transition-transform duration-300 lg:transform-none ${sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}
      >
        <div className="p-5 border-b border-white/8">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              {/* <div className="w-9 h-9 bg-gradient-to-br from-purple-vibrant to-purple-glow rounded-lg flex items-center justify-center shadow-md shadow-purple-vibrant/30">
                <Ticket className="w-5 h-5 text-white" />
              </div>
              <div>
                <h3
                  className="text-[0.875rem] text-white"
                  style={{ fontWeight: 700 }}
                >
                  Vendor Panel
                </h3>
                <p className="text-[0.6875rem] text-white/40">Adventure Co.</p>
              </div> */}
              <img src={logo} alt="GoGatherHub-Logo" width={200} loading="lazy" className="img-fluid" />
            </div>
            <button
              className="lg:hidden p-1 text-white/60"
              onClick={() => setSidebarOpen(false)}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
        <nav
          className="p-3 space-y-0.5 overflow-y-auto"
          style={{ maxHeight: "calc(100vh - 130px)" }}
        >
          {sidebarItems.map((item) => (
            <button
              key={item.id}
              onClick={() => {
                goToTab(item.id);
                setSidebarOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-[0.8125rem] transition-all duration-200 ${activeTab === item.id
                ? "bg-primary/15 text-purple-glow border border-primary/20"
                : "text-white/50 hover:bg-white/5 hover:text-white/80 border border-transparent"
                }`}
              style={{ fontWeight: activeTab === item.id ? 600 : 400 }}
            >
              <item.icon className="w-4 h-4" />
              {item.label}
            </button>
          ))}
        </nav>
        <div className="absolute bottom-0 left-0 right-0 p-3 border-t border-white/8">
          <button
            onClick={() => signOut()}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-[0.8125rem] text-white/40 hover:text-white/60 hover:bg-white/5 transition-all"
          >
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      </aside>

      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Main */}
      <main className="flex-1 min-w-0">
        <div className="bg-card border-b border-border/60 px-4 sm:px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              className="lg:hidden p-2.5 hover:bg-secondary rounded-lg transition-colors"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="w-5 h-5" />
            </button>
            <h2
              className="text-[1.25rem] text-foreground"
              style={{ fontWeight: 700 }}
            >
              {sidebarItems.find((i) => i.id === activeTab)?.label ??
                (activeTab === "add" ? "Add Event" : "Vendor")}
            </h2>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 text-[0.75rem] text-foreground">
              <p style={{ fontWeight: 600 }}>{user?.name || "Vendor"}</p>
              <span className="text-muted-foreground">|</span>
              <span
                className={`px-3 py-1.5 rounded-lg border shadow-sm ${vendorApprovalStatus === "Approved"
                  ? "bg-emerald-500/8 text-emerald-800 border-emerald-500/25"
                  : vendorApprovalStatus === "Rejected"
                    ? "bg-red-500/8 text-red-800 border-red-500/25"
                    : "bg-amber-500/8 text-amber-900 border-amber-500/25"
                  }`}
                style={{ fontWeight: 800 }}
              >
                <span className="text-[0.65rem] uppercase tracking-wide opacity-80">Status · </span>
                <span className="text-[0.8125rem]">{vendorApprovalStatus}</span>
              </span>
            </div>
            <div
              className="w-9 h-9 rounded-lg bg-gradient-to-br from-primary to-purple-glow text-white flex items-center justify-center text-[0.75rem]"
              style={{ fontWeight: 700 }}
            >
              {(user?.name || "V")
                .split(" ")
                .filter(Boolean)
                .map((part) => part[0])
                .join("")
                .slice(0, 2)
                .toUpperCase()}
            </div>
          </div>
        </div>

        <div className="p-4 sm:p-6 lg:p-8">
          {/* ===== DASHBOARD ===== */}
          {activeTab === "dashboard" && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.4 }}
            >
              {/* Vendor QR */}
              <div className="bg-card rounded-xl border border-border/60 p-5 mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-[0.875rem] text-foreground" style={{ fontWeight: 800 }}>
                    Vendor QR
                  </p>
                  <p className="text-[0.75rem] text-muted-foreground mt-0.5">
                    Customers scan → enter email → you confirm tickets (one-time use)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setVendorQrOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-primary text-white text-[0.8125rem] hover:bg-primary/90 transition-colors"
                  style={{ fontWeight: 800 }}
                >
                  <QrCode className="w-4 h-4" />
                  Show QR
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                {stats.map((stat) => (
                  <div
                    key={stat.label}
                    className="bg-card rounded-xl border border-border/60 p-5"
                  >
                    <div className="flex items-center justify-between mb-4">
                      <div
                        className="w-10 h-10 rounded-lg flex items-center justify-center"
                        style={{
                          backgroundColor: `${stat.color}10`,
                          border: `1px solid ${stat.color}20`,
                        }}
                      >
                        <stat.icon
                          className="w-5 h-5"
                          style={{ color: stat.color }}
                        />
                      </div>
                      {stat.change && (
                        <span
                          className="flex items-center gap-0.5 text-[0.6875rem] text-green-600 bg-green-500/8 px-2 py-0.5 rounded-md"
                          style={{ fontWeight: 600 }}
                        >
                          <TrendingUp className="w-3 h-3" /> {stat.change}
                        </span>
                      )}
                    </div>
                    <p
                      className="text-[1.375rem] text-foreground"
                      style={{ fontWeight: 700 }}
                    >
                      {stat.value}
                    </p>
                    <p className="text-[0.6875rem] text-muted-foreground mt-0.5">
                      {stat.label}
                    </p>
                  </div>
                ))}
              </div>

              {vendorQrOpen ? (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                  <div
                    className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                    onClick={() => setVendorQrOpen(false)}
                  />
                  <div className="relative w-full max-w-lg bg-background rounded-2xl shadow-2xl overflow-hidden border border-border">
                    <div className="h-1.5 w-full bg-gradient-to-r from-purple-vibrant via-primary to-purple-glow" />
                    <div className="flex items-center justify-between px-6 py-4 border-b border-border/60">
                      <div className="flex items-center gap-2">
                        <QrCode className="w-4 h-4 text-primary" />
                        <h3 className="text-[0.9375rem] text-foreground" style={{ fontWeight: 900 }}>
                          Vendor QR
                        </h3>
                      </div>
                      <button
                        onClick={() => setVendorQrOpen(false)}
                        className="w-9 h-9 rounded-lg flex items-center justify-center text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
                        aria-label="Close"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="px-6 py-6">
                      <div className="flex flex-col items-center">
                        <div className="w-56 h-56 bg-card rounded-xl border-2 border-dashed border-border flex items-center justify-center overflow-hidden">
                          {vendorQrDataUrl ? (
                            <img src={vendorQrDataUrl} alt="Vendor QR" className="w-full h-full object-contain p-2" />
                          ) : (
                            <QrCode className="w-16 h-16 text-foreground/40" />
                          )}
                        </div>
                        <p className="text-[0.75rem] text-muted-foreground text-center mt-3">
                          Scan opens a page where customer enters email and you confirm tickets.
                        </p>
                        {vendorScanUrl ? (
                          <p className="text-[0.6875rem] text-muted-foreground mt-2 break-all text-center">
                            {vendorScanUrl}
                          </p>
                        ) : null}
                      </div>

                      <div className="flex gap-3 mt-6">
                        <button
                          type="button"
                          disabled={vendorQrLoading || !vendorQrDataUrl}
                          onClick={() => void downloadVendorQrPdf()}
                          className="flex-1 flex items-center justify-center gap-2 bg-gradient-to-r from-primary to-purple-glow text-white py-2.5 rounded-lg text-[0.8125rem] hover:shadow-lg hover:shadow-primary/25 transition-all disabled:opacity-60 disabled:pointer-events-none"
                          style={{ fontWeight: 800 }}
                        >
                          <Download className="w-4 h-4" /> Download PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => setVendorQrOpen(false)}
                          className="flex-1 flex items-center justify-center gap-2 border border-border/60 py-2.5 rounded-lg text-[0.8125rem] text-foreground hover:bg-secondary transition-colors"
                          style={{ fontWeight: 800 }}
                        >
                          Close
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}

              {/* Recent Bookings table */}
              <div className="bg-card rounded-xl border border-border/60 overflow-hidden">
                <div className="p-5 border-b border-border/60 flex items-center justify-between">
                  <h3
                    className="text-[0.875rem] text-foreground"
                    style={{ fontWeight: 700 }}
                  >
                    Recent Bookings
                  </h3>
                  <button
                    onClick={() => goToTab("bookings")}
                    className="text-[0.75rem] text-primary flex items-center gap-1"
                    style={{ fontWeight: 600 }}
                  >
                    View All <ArrowUpRight className="w-3 h-3" />
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-border/60">
                        {[
                          "Booking ID",
                          "Event",
                          "Customer",
                          "Tickets",
                          "Gross",
                          "Service charges",
                          "Net settlement",
                          "Status",
                        ].map((h) => (
                          <th
                            key={h}
                            className="text-left px-5 py-3 text-[0.6875rem] text-muted-foreground uppercase tracking-wider"
                            style={{ fontWeight: 600 }}
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {bookingsData.slice(0, 5).map((b) => (
                        <tr
                          key={b.id}
                          className="border-b border-border/40 last:border-0 hover:bg-secondary/30 transition-colors"
                        >
                          <td
                            className="px-5 py-3.5 text-[0.8125rem] text-primary"
                            style={{ fontWeight: 600 }}
                          >
                            {b.id}
                          </td>
                          <td className="px-5 py-3.5 text-[0.8125rem] text-foreground">
                            {b.event}
                          </td>
                          <td className="px-5 py-3.5 text-[0.8125rem] text-foreground">
                            {b.customer}
                          </td>
                          <td className="px-5 py-3.5 text-[0.8125rem] text-foreground">
                            {b.tickets}
                          </td>
                          <td
                            className="px-5 py-3.5 text-[0.8125rem] text-foreground tabular-nums"
                            style={{ fontWeight: 600 }}
                          >
                            ₹{Number(b.gross ?? b.amount ?? 0).toLocaleString()}
                          </td>
                          <td className="px-5 py-3.5 text-[0.8125rem] tabular-nums" style={{ fontWeight: 600 }}>
                            <span className="inline-flex items-center gap-0.5">
                              ₹{Number(b.serviceCharges ?? 0).toLocaleString()}
                              {b.serviceChargePercent != null &&
                                Number.isFinite(b.serviceChargePercent) ? (
                                <span
                                  className="text-muted-foreground"
                                  title={`Service charges ${b.serviceChargePercent}% by category`}
                                >
                                  <Info className="w-3 h-3" aria-hidden />
                                  <span className="sr-only">
                                    Service charges {b.serviceChargePercent}% by category
                                  </span>
                                </span>
                              ) : null}
                            </span>
                          </td>
                          <td
                            className="px-5 py-3.5 text-[0.8125rem] text-emerald-700 tabular-nums"
                            style={{ fontWeight: 700 }}
                          >
                            ₹{Number(b.netSettlement ?? b.gross ?? 0).toLocaleString()}
                          </td>
                          <td className="px-5 py-3.5">
                            <StatusBadge status={b.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </motion.div>
          )}

          {/* ===== PACKAGES ===== */}
          {activeTab === "packages" && (
            <VendorPackagesPanel categories={vendorCategories} apiOrigin={apiOrigin} />
          )}

          {activeTab === "testimonials" && (
            <VendorTestimonialsPanel apiOrigin={apiOrigin} />
          )}

          {/* ===== MY EVENTS ===== */}
          {activeTab === "events" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <div className="flex items-center justify-between mb-6">
                <p className="text-[0.8125rem] text-muted-foreground">
                  {vendorEvents.length} events listed
                </p>
                {canCreateEvents ? (
                  <button
                    type="button"
                    onClick={() => {
                      resetEventForm();
                      goToTab("add");
                    }}
                    className="flex items-center gap-2 bg-gradient-to-r from-primary to-purple-glow text-white px-5 py-2.5 rounded-lg text-[0.8125rem] hover:shadow-lg hover:shadow-primary/25 transition-all"
                    style={{ fontWeight: 600 }}
                  >
                    <PlusCircle className="w-4 h-4" /> Add Event
                  </button>
                ) : null}
              </div>
              {!canCreateEvents && (
                <div
                  className={`mb-6 rounded-xl border p-4 ${(() => {
                    const g = eventCreationGateCopy(vendorApprovalStatus, kycForm.status);
                    if (g.variant === "reject") return "border-red-500/20 bg-red-500/5";
                    if (g.variant === "pending") return "border-amber-500/20 bg-amber-500/5";
                    return "border-sky-500/25 bg-sky-500/5";
                  })()
                    }`}
                >
                  {(() => {
                    const g = eventCreationGateCopy(vendorApprovalStatus, kycForm.status);
                    return (
                      <>
                        <p
                          className={`text-[0.875rem] mb-1 ${g.variant === "reject"
                            ? "text-red-600"
                            : g.variant === "pending"
                              ? "text-amber-700"
                              : "text-sky-800"
                            }`}
                          style={{ fontWeight: 700 }}
                        >
                          {g.title}
                        </p>
                        <p className="text-[0.75rem] text-muted-foreground">{g.body}</p>
                        {g.hint ? (
                          <p className="text-[0.6875rem] text-muted-foreground mt-2 border-t border-border/40 pt-2">
                            {g.hint}
                          </p>
                        ) : null}
                        {accountApproved && !kycVerified ? (
                          <button
                            type="button"
                            onClick={() => goToTab("profile")}
                            className="mt-3 text-[0.75rem] text-primary underline"
                            style={{ fontWeight: 600 }}
                          >
                            Open Profile → KYC
                          </button>
                        ) : null}
                      </>
                    );
                  })()}
                </div>
              )}
              {vendorEvents.length === 0 ? (
                <div className="bg-card rounded-xl border border-border/60 border-dashed p-12 text-center">
                  <Calendar className="w-12 h-12 text-muted-foreground/40 mx-auto mb-4" />
                  <p
                    className="text-[0.9375rem] text-foreground mb-1"
                    style={{ fontWeight: 600 }}
                  >
                    No events yet
                  </p>
                  <p className="text-[0.8125rem] text-muted-foreground max-w-sm mx-auto mb-6">
                    Data not available — you haven&apos;t created any events. Add
                    your first event to see it listed here.
                  </p>
                  {canCreateEvents ? (
                    <button
                      type="button"
                      onClick={() => {
                        resetEventForm();
                        goToTab("add");
                      }}
                      className="inline-flex items-center gap-2 bg-gradient-to-r from-primary to-purple-glow text-white px-5 py-2.5 rounded-lg text-[0.8125rem] hover:shadow-lg hover:shadow-primary/25 transition-all"
                      style={{ fontWeight: 600 }}
                    >
                      <PlusCircle className="w-4 h-4" /> Add Event
                    </button>
                  ) : null}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {vendorEvents.map((event) => (
                    <div
                      key={event.id}
                      className={`bg-card rounded-xl border border-border/60 overflow-hidden transition-all duration-300 ${!event.active ? "opacity-60" : "hover:shadow-lg hover:shadow-primary/5"}`}
                    >
                      <div className="relative">
                        <img
                          src={event.image}
                          alt={event.title}
                          loading="lazy"
                          className="w-full h-40 object-cover"
                        />
                        {!event.active && (
                          <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                            <span
                              className="bg-black/70 text-white px-3 py-1.5 rounded-md text-[0.75rem]"
                              style={{ fontWeight: 600 }}
                            >
                              Deactivated
                            </span>
                          </div>
                        )}
                        <div className="absolute top-2.5 right-2.5">
                          <span
                            className={`px-2 py-1 rounded-md text-[0.625rem] ${event.active ? "bg-green-500/90 text-white" : "bg-muted-foreground/80 text-white"}`}
                            style={{ fontWeight: 700 }}
                          >
                            {event.active ? "Active" : "Inactive"}
                          </span>
                        </div>
                      </div>
                      <div className="p-4">
                        <h4
                          className="text-[0.875rem] text-foreground mb-1"
                          style={{ fontWeight: 600 }}
                        >
                          {event.title}
                        </h4>
                        <div className="flex items-center justify-between mb-1">
                          <p className="text-[0.75rem] text-muted-foreground">
                            {event.price != null
                              ? `₹${event.price.toLocaleString()} / person`
                              : "Price on request"}
                          </p>
                          <p className="text-[0.6875rem] text-muted-foreground">
                            {event.soldTickets}/{event.totalCapacity} sold
                          </p>
                        </div>
                        {/* Progress bar */}
                        <div className="w-full h-1.5 bg-secondary rounded-full overflow-hidden mb-4">
                          <div
                            className="h-full bg-primary rounded-full transition-all"
                            style={{
                              width: `${event.totalCapacity
                                ? (event.soldTickets / event.totalCapacity) * 100
                                : 0
                                }%`,
                            }}
                          />
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => goToEditEvent(event.id)}
                            className="flex-1 flex items-center justify-center gap-1.5 text-[0.75rem] py-2 border border-border/60 rounded-lg hover:bg-secondary transition-colors"
                            style={{ fontWeight: 500 }}
                          >
                            <Pencil className="w-3.5 h-3.5" /> Edit
                          </button>
                          <button
                            onClick={() => toggleEvent(event.id)}
                            className={`flex items-center justify-center gap-1 text-[0.75rem] py-2 px-3 rounded-lg transition-colors border ${event.active
                              ? "border-amber-500/20 text-amber-600 hover:bg-amber-500/5"
                              : "border-green-500/20 text-green-600 hover:bg-green-500/5"
                              }`}
                          >
                            {event.active ? (
                              <PowerOff className="w-3.5 h-3.5" />
                            ) : (
                              <Power className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            onClick={() => handleDeleteEvent(event.id)}
                            className="flex items-center justify-center text-[0.75rem] py-2 px-3 border border-destructive/20 text-destructive rounded-lg hover:bg-destructive/5 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          )}

          {/* ===== ADD EVENT ===== */}
          {activeTab === "add" && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="max-w-none relative"
            >
              {!canAccessAddEventForm ? (
                <div className="bg-card rounded-xl border border-border/60 p-7 max-w-2xl">
                  {(() => {
                    const g = eventCreationGateCopy(vendorApprovalStatus, kycForm.status);
                    return (
                      <>
                        <h3
                          className="text-[1.125rem] text-foreground mb-3"
                          style={{ fontWeight: 700 }}
                        >
                          {g.title}
                        </h3>
                        <p className="text-[0.8125rem] text-muted-foreground leading-relaxed">{g.body}</p>
                        {g.hint ? (
                          <p className="text-[0.6875rem] text-muted-foreground border-t border-border/40 pt-3 mt-4">
                            {g.hint}
                          </p>
                        ) : null}
                        <div className="flex flex-wrap gap-2 mt-6">
                          <button
                            type="button"
                            onClick={() => goToTab("events")}
                            className="px-4 py-2.5 rounded-lg border border-border/60 text-[0.8125rem] hover:bg-secondary"
                            style={{ fontWeight: 600 }}
                          >
                            Back to My Events
                          </button>
                          {accountApproved && !kycVerified ? (
                            <button
                              type="button"
                              onClick={() => {
                                setProfileSubTab("kyc");
                                goToTab("profile");
                              }}
                              className="px-4 py-2.5 rounded-lg bg-primary text-white text-[0.8125rem] hover:bg-primary/90"
                              style={{ fontWeight: 600 }}
                            >
                              Open Profile → KYC
                            </button>
                          ) : !accountApproved ? (
                            <button
                              type="button"
                              onClick={() => goToTab("profile")}
                              className="px-4 py-2.5 rounded-lg bg-primary text-white text-[0.8125rem] hover:bg-primary/90"
                              style={{ fontWeight: 600 }}
                            >
                              Open Profile
                            </button>
                          ) : null}
                        </div>
                      </>
                    );
                  })()}
                </div>
              ) : (
                <>
                  {eventEditLoading && eventIdParam ? (
                    <div className="absolute inset-0 z-10 flex items-center justify-center rounded-xl bg-background/70 backdrop-blur-[1px]">
                      <p
                        className="text-[0.875rem] text-muted-foreground"
                        style={{ fontWeight: 600 }}
                      >
                        Loading event…
                      </p>
                    </div>
                  ) : null}
                  <div className="bg-card rounded-xl border border-border/60 p-7">
                    <h3
                      className="text-[1.125rem] text-foreground mb-7"
                      style={{ fontWeight: 700 }}
                    >
                      {editingEventId != null ? "Edit Event" : "Create New Event"}
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <div>
                        <label
                          className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider"
                          style={{ fontWeight: 600 }}
                        >
                          Event Title
                        </label>
                        <input
                          type="text"
                          value={formData.title}
                          onChange={(e) =>
                            setFormData({ ...formData, title: e.target.value })
                          }
                          placeholder="Enter event title"
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label
                          className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider"
                          style={{ fontWeight: 600 }}
                        >
                          Category
                        </label>
                        <div className="relative">
                          <select
                            value={selectedCategory}
                            onChange={(e) => handleCategoryChange(e.target.value)}
                            className={`${inputClass} appearance-none cursor-pointer`}
                          >
                            <option value="">Select category</option>
                            {vendorCategories.map((cat) => (
                              <option key={cat.id} value={cat.id}>
                                {cat.name}
                              </option>
                            ))}
                          </select>
                          <ChevronDown className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-muted-foreground" />
                        </div>
                      </div>
                      <div className="flex flex-col h-full min-h-0">
                        <label
                          className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider shrink-0"
                          style={{ fontWeight: 600 }}
                        >
                          Description
                        </label>
                        <textarea
                          value={formData.description}
                          onChange={(e) =>
                            setFormData({ ...formData, description: e.target.value })
                          }
                          placeholder="Describe your event..."
                          className={`${inputClass} resize-none flex-1 min-h-[100px] md:min-h-[110px]`}
                        />
                      </div>
                      <div className="flex flex-col h-full min-h-0">
                        <label
                          className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider shrink-0"
                          style={{ fontWeight: 600 }}
                        >
                          Images
                        </label>
                        <input
                          ref={eventImageInputRef}
                          type="file"
                          accept="image/*"
                          multiple
                          className="hidden"
                          onChange={handleEventImageChange}
                        />
                        <button
                          type="button"
                          onClick={() => eventImageInputRef.current?.click()}
                          disabled={eventImageUploading}
                          className="w-full flex-1 min-h-[100px] md:min-h-[110px] border-2 border-dashed border-border/60 rounded-xl px-3 py-2 text-center hover:border-primary/30 transition-colors cursor-pointer bg-secondary/20 disabled:opacity-60 flex flex-col items-center justify-center gap-0.5"
                        >
                          <Upload className="w-6 h-6 text-muted-foreground shrink-0" />
                          <p className="text-[0.8125rem] text-muted-foreground">
                            {eventImageUploading
                              ? "Uploading…"
                              : "Click to upload event images"}
                          </p>
                          <p className="text-[0.6875rem] text-muted-foreground">
                            Minimum 1, maximum 5 images (each max 5MB)
                          </p>
                        </button>
                        {eventImageObject.length > 0 && (
                          <div className="mt-3 shrink-0">
                            <p
                              className="text-[0.6875rem] text-muted-foreground mb-1"
                              style={{ fontWeight: 600 }}
                            >
                              Preview ({eventImageObject.length}/{MAX_EVENT_IMAGES})
                            </p>
                            <div className="grid grid-cols-3 gap-2">
                              {eventImageObject.map((img, idx) => {
                                const src = img.startsWith("http")
                                  ? img
                                  : `${apiOrigin}${img}`;
                                return (
                                  <div
                                    key={`${img}-${idx}`}
                                    className="relative rounded-lg overflow-hidden border border-border/60"
                                  >
                                    <img
                                      src={src}
                                      alt={`Event image ${idx + 1}`}
                                      loading="lazy"
                                      className="h-20 w-full object-cover"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => removeEventImage(idx)}
                                      className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/60 text-white text-xs"
                                      aria-label="Remove image"
                                    >
                                      <X className="w-3.5 h-3.5 mx-auto" />
                                    </button>
                                    {idx === 0 ? (
                                      <span className="absolute bottom-1 left-1 text-[0.625rem] px-1.5 py-0.5 rounded bg-primary text-white">
                                        Primary
                                      </span>
                                    ) : null}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                      <div className="md:col-span-2">
                        <label
                          className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider"
                          style={{ fontWeight: 600 }}
                        >
                          What&apos;s Included / Not Included
                        </label>
                        <IncludedExcludedEditor value={mentionImgObject} onChange={setMentionImgObject} />
                      </div>
                      <div className="md:col-span-2">
                        <label
                          className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider"
                          style={{ fontWeight: 600 }}
                        >
                          Location
                        </label>
                        <input
                          type="text"
                          value={formData.location}
                          onChange={(e) =>
                            setFormData({ ...formData, location: e.target.value })
                          }
                          placeholder="Enter venue address"
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label
                          className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider"
                          style={{ fontWeight: 600 }}
                        >
                          YouTube link
                        </label>
                        <input
                          type="url"
                          value={formData.youtubeLink}
                          onChange={(e) =>
                            setFormData({ ...formData, youtubeLink: e.target.value })
                          }
                          placeholder="https://www.youtube.com/watch?v=..."
                          className={inputClass}
                        />
                      </div>
                      <div className="md:col-span-2">
                        <VenueDetailsEditor
                          items={venueDetails}
                          onChange={setVenueDetails}
                          inputClass={inputClass}
                        />
                      </div>
                      <div className="md:col-span-2">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <div>
                            <label
                              className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider"
                              style={{ fontWeight: 600 }}
                            >
                              City
                            </label>
                            <div className="relative">
                              <select
                                value={formData.city}
                                onChange={(e) => handleCityChange(e.target.value)}
                                className={`${inputClass} appearance-none cursor-pointer`}
                              >
                                <option value="">Select city</option>
                                {cities.map((city) => (
                                  <option key={city.id} value={city.city_name}>
                                    {city.city_name}
                                  </option>
                                ))}
                              </select>
                              <ChevronDown className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-muted-foreground" />
                            </div>
                          </div>
                          <div>
                            <label
                              className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider"
                              style={{ fontWeight: 600 }}
                            >
                              State
                            </label>
                            <input
                              type="text"
                              value={formData.state}
                              disabled
                              placeholder="Auto from city"
                              className={`${inputClass} opacity-80 cursor-not-allowed`}
                            />
                          </div>
                          <div>
                            <label
                              className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider"
                              style={{ fontWeight: 600 }}
                            >
                              Country
                            </label>
                            <input
                              type="text"
                              value={formData.country}
                              disabled
                              placeholder="Auto from city"
                              className={`${inputClass} opacity-80 cursor-not-allowed`}
                            />
                          </div>
                        </div>
                      </div>
                      <div className="md:col-span-2">
                        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                          <div>
                            <label
                              className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider"
                              style={{ fontWeight: 600 }}
                            >
                              Start Date
                            </label>
                            <input
                              type="date"
                              value={formData.date}
                              onChange={(e) =>
                                setFormData({ ...formData, date: e.target.value })
                              }
                              className={inputClass}
                            />
                          </div>
                          <div>
                            <label
                              className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider"
                              style={{ fontWeight: 600 }}
                            >
                              End Date
                            </label>
                            <input
                              type="date"
                              value={formData.endDate}
                              min={formData.date || undefined}
                              onChange={(e) =>
                                setFormData({ ...formData, endDate: e.target.value })
                              }
                              className={inputClass}
                            />
                          </div>
                        </div>
                      </div>

                      {/* Linked packages (pricing comes from package tickets) */}
                      <div className="md:col-span-2">
                        <div className="rounded-xl border border-border/60 p-4 bg-secondary/10">
                          <div className="flex items-start justify-between gap-3 mb-3">
                            <div>
                              <h4 className="text-[0.8125rem] text-foreground" style={{ fontWeight: 700 }}>
                                Packages *
                              </h4>
                              <p className="text-[0.75rem] text-muted-foreground mt-0.5">
                                Select one or more packages. Deleting a package removes it from linked events.
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => goToTab("packages")}
                              className="text-[0.75rem] text-primary hover:underline shrink-0"
                              style={{ fontWeight: 600 }}
                            >
                              Manage packages
                            </button>
                          </div>
                          {vendorPackagesLoading ? (
                            <p className="text-[0.8125rem] text-muted-foreground">Loading your packages…</p>
                          ) : vendorPackageOptions.length === 0 ? (
                            <p className="text-[0.8125rem] text-muted-foreground">
                              No packages yet. Create packages first from the Packages tab.
                            </p>
                          ) : (
                            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                              {vendorPackageOptions.map((pkg) => {
                                const pkgId = Number(pkg.id ?? 0);
                                const selected = eventPackages.some(
                                  (p) =>
                                    (p.source_package_id != null &&
                                      p.source_package_id === pkgId) ||
                                    (p.name === String(pkg.name ?? "") &&
                                      p.price === String(pkg.price ?? "")),
                                );
                                return (
                                  <label
                                    key={pkgId || String(pkg.name)}
                                    className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${selected
                                      ? "border-primary bg-primary/5"
                                      : "border-border/60 hover:border-primary/30"
                                      }`}
                                  >
                                    <input
                                      type="checkbox"
                                      className="mt-1 rounded border-border"
                                      checked={selected}
                                      onChange={() => {
                                        if (selected) {
                                          setEventPackages((prev) =>
                                            prev.filter(
                                              (p) =>
                                                !(
                                                  (p.source_package_id != null &&
                                                    p.source_package_id === pkgId) ||
                                                  (p.name === String(pkg.name ?? "") &&
                                                    p.price === String(pkg.price ?? ""))
                                                ),
                                            ),
                                          );
                                        } else {
                                          setEventPackages((prev) => [
                                            ...prev,
                                            snapshotFromVendorPackage(pkg),
                                          ]);
                                        }
                                      }}
                                    />
                                    <div className="min-w-0 flex-1">
                                      <p className="text-[0.8125rem] text-foreground" style={{ fontWeight: 700 }}>
                                        {String(pkg.name ?? "Package")}
                                      </p>
                                      <p className="text-[0.6875rem] text-muted-foreground">
                                        {String(pkg.category ?? "")} · ₹{String(pkg.price ?? "—")}
                                      </p>
                                    </div>
                                  </label>
                                );
                              })}
                            </div>
                          )}
                          {eventPackages.length > 0 ? (
                            <p className="text-[0.6875rem] text-primary mt-3" style={{ fontWeight: 600 }}>
                              {eventPackages.length} package{eventPackages.length === 1 ? "" : "s"} selected (snapshotted on save)
                            </p>
                          ) : (
                            <p className="text-[0.6875rem] text-destructive mt-3" style={{ fontWeight: 600 }}>
                              Select at least one package — required to publish or save
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="md:col-span-2">
                        <label
                          className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider"
                          style={{ fontWeight: 600 }}
                        >
                          Event HTML
                        </label>
                        <textarea
                          value={formData.eventHtml}
                          onChange={(e) =>
                            setFormData({ ...formData, eventHtml: e.target.value })
                          }
                          rows={10}
                          placeholder="<div>Your custom HTML...</div>"
                          className={`${inputClass} font-mono text-[0.8125rem] leading-relaxed resize-y min-h-[10rem]`}
                        />
                        <p className="text-[0.6875rem] text-muted-foreground mt-2">
                          Custom HTML shown on the event page below &quot;Choose a Package&quot;.
                        </p>
                      </div>

                      <div className="md:col-span-2">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <label
                              className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider"
                              style={{ fontWeight: 600 }}
                            >
                              Duration
                            </label>
                            <input
                              type="text"
                              value={formData.duration}
                              onChange={(e) =>
                                setFormData({ ...formData, duration: e.target.value })
                              }
                              placeholder="e.g. 2-3 Hours"
                              className={inputClass}
                            />
                          </div>
                          <div>
                            <label
                              className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider"
                              style={{ fontWeight: 600 }}
                            >
                              Total Capacity
                            </label>
                            <input
                              type="text"
                              value={formData.totalCapacity}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  totalCapacity: e.target.value,
                                })
                              }
                              placeholder="Total tickets"
                              className={inputClass}
                            />
                          </div>
                        </div>
                      </div>

                      {selectedCategoryDynamicFields.length > 0 && (
                        <div className="md:col-span-2 space-y-4 pt-2 border-t border-border/60">
                          <h4
                            className="text-[0.8125rem] text-foreground uppercase tracking-wider"
                            style={{ fontWeight: 700 }}
                          >
                            Category Specific Inputs
                          </h4>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {selectedCategoryDynamicFields.map((field) => (
                              <div
                                key={field.key}
                                className={field.type === "textarea" ? "md:col-span-2" : ""}
                              >
                                <label
                                  className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider"
                                  style={{ fontWeight: 600 }}
                                >
                                  {field.label}
                                </label>
                                {field.type === "textarea" ? (
                                  <textarea
                                    rows={3}
                                    value={eventFormData[field.key] || ""}
                                    onChange={(e) =>
                                      updateDynamicFieldValue(field.key, e.target.value)
                                    }
                                    placeholder={
                                      field.placeholder || undefined
                                    }
                                    className={`${inputClass} resize-none`}
                                  />
                                ) : field.type === "option" ? (
                                  <div className="relative">
                                    <select
                                      value={eventFormData[field.key] || ""}
                                      onChange={(e) =>
                                        updateDynamicFieldValue(field.key, e.target.value)
                                      }
                                      className={`${inputClass} appearance-none cursor-pointer`}
                                    >
                                      <option value="">
                                        {field.placeholder?.trim()
                                          ? field.placeholder
                                          : "Select option"}
                                      </option>
                                      {(field.options || []).map((opt) => (
                                        <option key={opt} value={opt}>
                                          {opt}
                                        </option>
                                      ))}
                                    </select>
                                    <ChevronDown className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-muted-foreground" />
                                  </div>
                                ) : (
                                  <input
                                    type={field.type === "number" ? "number" : "text"}
                                    value={eventFormData[field.key] || ""}
                                    onChange={(e) =>
                                      updateDynamicFieldValue(field.key, e.target.value)
                                    }
                                    placeholder={field.placeholder || undefined}
                                    className={inputClass}
                                  />
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      <div className="md:col-span-2 space-y-3 pt-4 border-t border-border/60">
                        <h4
                          className="text-[0.8125rem] text-foreground uppercase tracking-wider"
                          style={{ fontWeight: 700 }}
                        >
                          Booking options
                        </h4>
                        <div className="flex flex-col sm:flex-row gap-4">
                          <label className="flex items-center gap-3 cursor-pointer rounded-lg border border-border/60 px-4 py-3 hover:bg-secondary/50 transition-colors flex-1">
                            <input
                              type="checkbox"
                              checked={formData.inquiryForm}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  inquiryForm: e.target.checked,
                                })
                              }
                              className="h-4 w-4 rounded border-border text-primary focus:ring-primary/30"
                            />
                            <span className="text-[0.8125rem]" style={{ fontWeight: 600 }}>
                              Inquiry form
                            </span>
                          </label>
                          <label className="flex items-center gap-3 cursor-pointer rounded-lg border border-border/60 px-4 py-3 hover:bg-secondary/50 transition-colors flex-1">
                            <input
                              type="checkbox"
                              checked={formData.onlineBooking}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  onlineBooking: e.target.checked,
                                })
                              }
                              className="h-4 w-4 rounded border-border text-primary focus:ring-primary/30"
                            />
                            <span className="text-[0.8125rem]" style={{ fontWeight: 600 }}>
                              Online booking
                            </span>
                          </label>
                        </div>
                      </div>

                      <div className="md:col-span-2 flex flex-wrap gap-3 pt-4">
                        <button
                          onClick={(e) => {
                            e.preventDefault();
                            handleSubmit("published");
                          }}
                          disabled={eventPackages.length < 1}
                          className="flex-1 min-w-[8rem] bg-gradient-to-r from-primary to-purple-glow text-white py-3 rounded-lg text-[0.8125rem] hover:shadow-lg hover:shadow-primary/25 transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:shadow-none"
                          style={{ fontWeight: 700 }}
                        >
                          Publish Event
                        </button>
                        <button
                          onClick={(e) => {
                            e.preventDefault();
                            handleSubmit("draft");
                          }}
                          disabled={eventPackages.length < 1}
                          className="px-6 py-3 border border-border/60 rounded-lg text-[0.8125rem] text-muted-foreground hover:bg-secondary transition-colors disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                          style={{ fontWeight: 500 }}
                        >
                          Save Draft
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            resetEventForm();
                            goToTab("events");
                          }}
                          className="px-6 py-3 border border-border/60 rounded-lg text-[0.8125rem] text-muted-foreground hover:bg-secondary transition-colors"
                          style={{ fontWeight: 500 }}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </motion.div>
          )}

          {/* ===== BOOKINGS ===== */}
          {activeTab === "bookings" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
                <div className="relative flex-1 max-w-sm">
                  <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={bookingSearch}
                    onChange={(e) => setBookingSearch(e.target.value)}
                    placeholder="Search bookings..."
                    className="w-full pl-10 pr-4 py-2.5 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none focus:border-primary/50 transition-all"
                  />
                </div>
                <div className="flex gap-2">
                  {["all", "confirmed", "pending", "cancelled"].map((f) => (
                    <button
                      key={f}
                      onClick={() => setBookingFilter(f)}
                      className={`px-3 py-2 rounded-lg text-[0.75rem] transition-all capitalize ${bookingFilter === f ? "bg-primary text-white" : "bg-secondary text-foreground hover:bg-secondary/80"}`}
                      style={{ fontWeight: 500 }}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>
              <div className="bg-card rounded-xl border border-border/60 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-border/60">
                        {[
                          "Booking ID",
                          "Event",
                          "Customer",
                          "Date",
                          "Tickets",
                          "Gross",
                          "Coupon",
                          "Service charges",
                          "Net settlement",
                          "Payment",
                          "Status",
                        ].map((h) => (
                          <th
                            key={h}
                            className="text-left px-5 py-3 text-[0.6875rem] text-muted-foreground uppercase tracking-wider"
                            style={{ fontWeight: 600 }}
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {filteredBookings.map((b) => (
                        <tr
                          key={b.id}
                          className="border-b border-border/40 last:border-0 hover:bg-secondary/30 transition-colors"
                        >
                          <td
                            className="px-5 py-3.5 text-[0.8125rem] text-primary"
                            style={{ fontWeight: 600 }}
                          >
                            {b.id}
                          </td>
                          <td className="px-5 py-3.5 text-[0.8125rem] text-foreground">
                            {b.event}
                          </td>
                          <td className="px-5 py-3.5">
                            <p className="text-[0.8125rem] text-foreground">
                              {b.customer}
                            </p>
                            <p className="text-[0.6875rem] text-muted-foreground">
                              {b.email}
                            </p>
                          </td>
                          <td className="px-5 py-3.5 text-[0.8125rem] text-muted-foreground">
                            {b.date}
                          </td>
                          <td className="px-5 py-3.5 text-[0.8125rem] text-foreground">
                            {b.tickets}
                          </td>
                          <td
                            className="px-5 py-3.5 text-[0.8125rem] text-foreground tabular-nums"
                            style={{ fontWeight: 600 }}
                          >
                            ₹{Number(b.gross ?? b.amount ?? 0).toLocaleString()}
                          </td>
                          <td className="px-5 py-3.5 text-[0.8125rem]">
                            {b.couponCode ? (
                              <div>
                                <p className="font-mono text-primary" style={{ fontWeight: 600 }}>
                                  {b.couponCode}
                                </p>
                                <p className="text-[0.6875rem] text-green-600 tabular-nums" style={{ fontWeight: 600 }}>
                                  −₹{Number(b.couponDiscount || 0).toLocaleString()}
                                </p>
                              </div>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </td>
                          <td className="px-5 py-3.5 text-[0.8125rem] text-foreground tabular-nums" style={{ fontWeight: 600 }}>
                            <span className="inline-flex items-center gap-1">
                              ₹{Number(b.serviceCharges ?? 0).toLocaleString()}
                              {b.serviceChargePercent != null &&
                                Number.isFinite(b.serviceChargePercent) ? (
                                <span
                                  className="text-muted-foreground"
                                  title={`Service charges ${b.serviceChargePercent}% by category`}
                                >
                                  <Info className="w-3.5 h-3.5" aria-hidden />
                                </span>
                              ) : null}
                            </span>
                          </td>
                          <td
                            className="px-5 py-3.5 text-[0.8125rem] text-emerald-700 tabular-nums"
                            style={{ fontWeight: 700 }}
                          >
                            ₹{Number(b.netSettlement ?? b.gross ?? 0).toLocaleString()}
                          </td>
                          <td className="px-5 py-3.5">
                            <StatusBadge
                              status={
                                String(b.paymentStatus).toLowerCase() === "paid"
                                  ? "Approved"
                                  : "Pending"
                              }
                            />
                            {b.transactionId ? (
                              <p className="text-[0.625rem] text-muted-foreground font-mono mt-1" title="Transaction ID">
                                {b.transactionId}
                              </p>
                            ) : null}
                          </td>
                          <td className="px-5 py-3.5">
                            <StatusBadge status={b.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {filteredBookings.length === 0 && (
                  <div className="text-center py-12">
                    <p className="text-[0.875rem] text-muted-foreground">
                      No bookings match your search.
                    </p>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {/* ===== INQUIRIES ===== */}
          {activeTab === "inquiries" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <p className="text-[0.8125rem] text-muted-foreground mb-6">
                Customer inquiries from events where inquiry form is enabled and vendor access is on.
              </p>
              <div className="bg-card rounded-xl border border-border/60 overflow-hidden">
                {inquiriesLoading ? (
                  <p className="text-[0.8125rem] text-muted-foreground p-8 text-center">
                    Loading inquiries...
                  </p>
                ) : vendorInquiries.length === 0 ? (
                  <p className="text-[0.8125rem] text-muted-foreground p-8 text-center">
                    No inquiries yet.
                  </p>
                ) : (
                  <div className="divide-y divide-border/50">
                    {vendorInquiries.map((inq) => (
                      <div
                        key={inq.id}
                        className="p-5 hover:bg-secondary/20 transition-colors"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
                          <div className="min-w-0 flex-1">
                            <p
                              className="text-[0.875rem] text-foreground"
                              style={{ fontWeight: 700 }}
                            >
                              {inq.name}
                            </p>
                            <p className="text-[0.6875rem] text-muted-foreground mt-0.5">
                              {inq.inquiryType === "package" ? "Package inquiry" : "Event inquiry"}
                            </p>
                          </div>
                          <span
                            className={`text-[0.6875rem] px-2 py-0.5 rounded-md uppercase shrink-0 ${inq.status === "new"
                              ? "bg-amber-500/10 text-amber-700"
                              : inq.status === "replied"
                                ? "bg-green-500/10 text-green-700"
                                : "bg-secondary text-muted-foreground"
                              }`}
                            style={{ fontWeight: 600 }}
                          >
                            {inq.status}
                          </span>
                        </div>
                        <InquiryMetaRows
                          vendorName={inq.vendorName}
                          eventTitle={inq.eventTitle}
                          eventId={inq.eventId}
                          packageName={inq.packageName}
                          inquiryType={inq.inquiryType}
                          bookingDate={inq.bookingDate}
                        />
                        <p className="text-[0.8125rem] text-foreground whitespace-pre-wrap mt-3">
                          {inq.description}
                        </p>
                        <p className="text-[0.6875rem] text-muted-foreground mt-2">
                          {inq.createdAt}
                        </p>
                        <div className="mt-3 flex flex-wrap items-center gap-3">
                          <button
                            type="button"
                            onClick={() => openInquiryReply(inq)}
                            className="px-3 py-1.5 bg-primary text-white rounded-md text-[0.75rem] hover:bg-primary/90 transition-colors"
                            style={{ fontWeight: 600 }}
                          >
                            Reply
                          </button>
                          <button
                            type="button"
                            onClick={() => openInquiryHistory(inq)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border/60 text-[0.75rem] hover:bg-secondary transition-colors"
                            style={{ fontWeight: 600 }}
                          >
                            <History className="w-3.5 h-3.5" />
                            Email history
                          </button>
                          {inq.status === "new" ? (
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await API.patch(`/event-inquiries/${inq.id}/read`);
                                  setVendorInquiries((prev) =>
                                    prev.map((r) =>
                                      r.id === inq.id ? { ...r, status: "read" } : r,
                                    ),
                                  );
                                } catch {
                                  toast.error("Could not mark as read");
                                }
                              }}
                              className="text-[0.75rem] text-primary hover:underline"
                              style={{ fontWeight: 600 }}
                            >
                              Mark as read
                            </button>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}

          <InquiryReplyPanel
            open={activeTab === "inquiries" && inquiryReplyOpen && !!selectedInquiry}
            onClose={closeInquiryReply}
            customerName={selectedInquiry?.name ?? ""}
            eventTitle={selectedInquiry?.eventTitle ?? ""}
            customerEmail={selectedInquiry?.email}
            originalDescription={selectedInquiry?.description ?? ""}
            subject={inquiryReplySubject}
            onSubjectChange={setInquiryReplySubject}
            description={inquiryReplyDescription}
            onDescriptionChange={setInquiryReplyDescription}
            onSend={() => void sendInquiryReply()}
            sending={inquiryReplySending}
          />

          <InquiryEmailHistoryPanel
            open={activeTab === "inquiries" && inquiryHistoryOpen && !!historyInquiry}
            onClose={closeInquiryHistory}
            customerName={historyInquiry?.name ?? ""}
            eventTitle={historyInquiry?.eventTitle ?? ""}
            messages={inquiryHistoryMessages}
            loading={inquiryHistoryLoading}
          />

          {/* ===== TICKET INVENTORY ===== */}
          {activeTab === "tickets" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <p className="text-[0.8125rem] text-muted-foreground mb-6">
                Manage ticket availability for all your events in real-time.
              </p>
              <div className="space-y-4">
                {ticketInventory.map((item, idx) => (
                  <div
                    key={idx}
                    className="bg-card rounded-xl border border-border/60 p-5"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex-1">
                        <h4
                          className="text-[0.875rem] text-foreground mb-1"
                          style={{ fontWeight: 600 }}
                        >
                          {item.event}
                        </h4>
                        <div className="flex flex-wrap gap-4 text-[0.75rem] text-muted-foreground">
                          {item.adult.total > 0 && (
                            <span>
                              Adult:{" "}
                              <span
                                className="text-foreground"
                                style={{ fontWeight: 600 }}
                              >
                                {item.adult.available}
                              </span>
                              /{item.adult.total}
                            </span>
                          )}
                          {item.child.total > 0 && (
                            <span>
                              Child:{" "}
                              <span
                                className="text-foreground"
                                style={{ fontWeight: 600 }}
                              >
                                {item.child.available}
                              </span>
                              /{item.child.total}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <select
                          value={ticketStatuses[idx] ?? item.status ?? "available"}
                          onChange={(e) =>
                            setTicketStatuses((prev) => ({
                              ...prev,
                              [idx]: e.target.value,
                            }))
                          }
                          className={`appearance-none px-3 py-2 rounded-lg text-[0.75rem] border cursor-pointer outline-none ${(ticketStatuses[idx] ?? item.status ?? "available") === "available"
                            ? "bg-green-500/8 border-green-500/15 text-green-600"
                            : (ticketStatuses[idx] ?? item.status ?? "available") === "out_of_stock"
                              ? "bg-red-500/8 border-red-500/15 text-red-500"
                              : "bg-muted border-border text-muted-foreground"
                            }`}
                          style={{ fontWeight: 600 }}
                        >
                          <option value="available">Available</option>
                          <option value="out_of_stock">Out of Stock</option>
                          <option value="not_for_sale">Not for Sale</option>
                        </select>
                      </div>
                    </div>
                    {item.adult.total > 0 && (
                      <div className="mt-3 w-full h-1.5 bg-secondary rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${(ticketStatuses[idx] ?? item.status ?? "available") === "available" ? "bg-green-500" : (ticketStatuses[idx] ?? item.status ?? "available") === "out_of_stock" ? "bg-red-500" : "bg-muted-foreground"}`}
                          style={{
                            width: `${(item.adult.available / item.adult.total) * 100}%`,
                          }}
                        />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {/* ===== SUPPORT TICKETS ===== */}
          {activeTab === "support" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <div className="grid grid-cols-1 xl:grid-cols-[380px_1fr] gap-6">
                <div className="bg-card rounded-xl border border-border/60 p-5 h-fit">
                  <h3 className="text-[0.9375rem] text-foreground mb-4" style={{ fontWeight: 700 }}>
                    Raise Ticket
                  </h3>
                  <div className="space-y-4">
                    <div>
                      <label className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                        Subject
                      </label>
                      <input
                        type="text"
                        value={supportForm.subject}
                        onChange={(e) =>
                          setSupportForm((prev) => ({ ...prev, subject: e.target.value }))
                        }
                        placeholder="Write short subject"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                        Description
                      </label>
                      <textarea
                        value={supportForm.description}
                        onChange={(e) =>
                          setSupportForm((prev) => ({ ...prev, description: e.target.value }))
                        }
                        placeholder="Explain your issue..."
                        className={`${inputClass} min-h-[120px] resize-y`}
                      />
                    </div>
                    <div>
                      <label className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                        Attachment (Optional)
                      </label>
                      <input
                        ref={supportImageInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleSupportImageChange}
                      />
                      <button
                        type="button"
                        onClick={() => supportImageInputRef.current?.click()}
                        disabled={supportImageUploading}
                        className="w-full border border-dashed border-border/60 rounded-lg px-3 py-2 text-[0.75rem] text-muted-foreground hover:border-primary/30 transition-colors disabled:opacity-60"
                        style={{ fontWeight: 500 }}
                      >
                        {supportImageUploading ? "Uploading..." : "Upload Image"}
                      </button>
                      {supportForm.attachmentImage && (
                        <a
                          href={
                            supportForm.attachmentImage.startsWith("http")
                              ? supportForm.attachmentImage
                              : `${apiOrigin}${supportForm.attachmentImage}`
                          }
                          target="_blank"
                          rel="noreferrer"
                          className="text-[0.6875rem] text-primary mt-2 inline-block"
                          style={{ fontWeight: 600 }}
                        >
                          View uploaded attachment
                        </a>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={submitSupportTicket}
                      disabled={supportSubmitting}
                      className="w-full bg-gradient-to-r from-primary to-purple-glow text-white py-2.5 rounded-lg text-[0.8125rem] hover:shadow-lg hover:shadow-primary/25 transition-all disabled:opacity-60"
                      style={{ fontWeight: 600 }}
                    >
                      {supportSubmitting ? "Submitting..." : "Raise Ticket"}
                    </button>
                  </div>
                </div>

                <div className="bg-card rounded-xl border border-border/60 overflow-hidden">
                  <div className="p-5 border-b border-border/60 flex items-center justify-between">
                    <h3 className="text-[0.875rem] text-foreground" style={{ fontWeight: 700 }}>
                      Your Support Tickets
                    </h3>
                    <span className="text-[0.75rem] text-muted-foreground">
                      {supportTickets.length} tickets
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-border/60">
                          {["Ticket ID", "Subject", "Status", "Created", "Action"].map((h) => (
                            <th key={h} className="text-left px-5 py-3 text-[0.6875rem] text-muted-foreground uppercase tracking-wider" style={{ fontWeight: 600 }}>
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {supportLoading ? (
                          <tr>
                            <td className="px-5 py-8 text-[0.8125rem] text-muted-foreground" colSpan={5}>
                              Loading tickets...
                            </td>
                          </tr>
                        ) : supportTickets.length === 0 ? (
                          <tr>
                            <td className="px-5 py-8 text-[0.8125rem] text-muted-foreground" colSpan={5}>
                              No support tickets yet.
                            </td>
                          </tr>
                        ) : (
                          supportTickets.map((ticket) => (
                            <tr key={ticket.id} className="border-b border-border/40 last:border-0 hover:bg-secondary/30 transition-colors">
                              <td className="px-5 py-3.5 text-[0.8125rem] text-primary" style={{ fontWeight: 700 }}>
                                {ticket.ticketNumber}
                              </td>
                              <td className="px-5 py-3.5">
                                <p className="text-[0.8125rem] text-foreground" style={{ fontWeight: 600 }}>
                                  {ticket.subject}
                                </p>
                                {ticket.attachmentImage && (
                                  <a
                                    href={ticket.attachmentImage.startsWith("http") ? ticket.attachmentImage : `${apiOrigin}${ticket.attachmentImage}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="text-[0.6875rem] text-primary mt-0.5 inline-block"
                                    style={{ fontWeight: 600 }}
                                  >
                                    View Attachment
                                  </a>
                                )}
                              </td>
                              <td className="px-5 py-3.5">
                                <span className={`px-2 py-0.5 rounded text-[0.625rem] border ${supportStatusBadge(ticket.status)}`} style={{ fontWeight: 700 }}>
                                  {ticket.status === "processing" ? "Processing" : ticket.status === "closed" ? "Closed" : "Pending"}
                                </span>
                              </td>
                              <td className="px-5 py-3.5 text-[0.8125rem] text-muted-foreground">
                                {ticket.createdAt}
                              </td>
                              <td className="px-5 py-3.5">
                                <button
                                  type="button"
                                  onClick={() => openVendorSupportChat(ticket.id)}
                                  className="px-3 py-1.5 bg-primary/10 text-primary border border-primary/20 rounded-md text-[0.6875rem] hover:bg-primary/20 transition-colors"
                                  style={{ fontWeight: 600 }}
                                >
                                  Chat
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === "support" && supportChatOpen && selectedSupportTicket && (
            <div className="fixed inset-0 z-50">
              <div className="absolute inset-0 bg-black/40" onClick={closeVendorSupportChat} />
              <div className="absolute right-0 top-0 h-full w-full max-w-2xl bg-background border-l border-border/60 shadow-2xl flex flex-col">
                <div className="p-4 border-b border-border/60 flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[0.75rem] text-primary" style={{ fontWeight: 700 }}>
                      {selectedSupportTicket.ticketNumber}
                    </p>
                    <h4 className="text-[0.9375rem] text-foreground" style={{ fontWeight: 700 }}>
                      {selectedSupportTicket.subject}
                    </h4>
                    <p className="text-[0.75rem] text-muted-foreground">
                      Created on {selectedSupportTicket.createdAt}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={closeVendorSupportChat}
                    className="px-2 py-1 rounded-md border border-border/60 text-[0.75rem] hover:bg-secondary transition-colors"
                    style={{ fontWeight: 600 }}
                  >
                    Close
                  </button>
                </div>

                <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-secondary/10">
                  {supportDetailLoading ? (
                    <p className="text-[0.75rem] text-muted-foreground">Loading conversation...</p>
                  ) : supportMessages.length === 0 ? (
                    <p className="text-[0.75rem] text-muted-foreground">No messages yet</p>
                  ) : (
                    supportMessages.map((m) => (
                      <div
                        key={m.id}
                        className={`max-w-[80%] rounded-lg px-3 py-2 ${m.senderRole === "vendor"
                          ? "ml-auto bg-primary/10 border border-primary/20"
                          : "bg-card border border-border/60"
                          }`}
                      >
                        <p className="text-[0.6875rem] text-muted-foreground mb-0.5">{m.senderName}</p>
                        <p className="text-[0.8125rem] text-foreground whitespace-pre-wrap">{m.message}</p>
                        <p className="text-[0.625rem] text-muted-foreground mt-1">{m.createdAt}</p>
                      </div>
                    ))
                  )}
                </div>

                <div className="p-4 border-t border-border/60 flex gap-2">
                  <input
                    type="text"
                    value={supportReply}
                    onChange={(e) => setSupportReply(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        void sendVendorSupportReply();
                      }
                    }}
                    placeholder="Type your message..."
                    className="flex-1 px-3 py-2 border border-border/60 rounded-lg bg-background text-[0.8125rem] outline-none focus:border-primary/50"
                  />
                  <button
                    type="button"
                    onClick={() => void sendVendorSupportReply()}
                    disabled={supportReplySending || !supportReply.trim()}
                    className="px-4 py-2 bg-primary text-white rounded-lg text-[0.75rem] disabled:opacity-60"
                    style={{ fontWeight: 600 }}
                  >
                    {supportReplySending ? "Sending..." : "Send"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ===== PAYMENTS & EARNINGS ===== */}
          {activeTab === "earnings" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <p className="text-[0.8125rem] text-muted-foreground mb-5">
                From paid bookings on your events. Admin releases payouts; pending / completed status shows here.
                {earningsSummary.bookingCount > 0
                  ? ` · ${earningsSummary.bookingCount} paid booking${earningsSummary.bookingCount === 1 ? "" : "s"} · Gross ${earningsSummary.grossSalesFormatted}`
                  : ""}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                {[
                  {
                    label: "Total Earnings",
                    value: earningsLoading ? "…" : earningsSummary.totalEarningsFormatted,
                    icon: IndianRupee,
                    color: "#10B981",
                    sub: "Net settlement from paid tickets",
                  },
                  {
                    label: "Pending Payout",
                    value: earningsLoading ? "…" : earningsSummary.pendingPayoutFormatted,
                    icon: Clock,
                    color: "#F59E0B",
                    sub: "Marked pending by admin",
                  },
                  {
                    label: "Completed Paid",
                    value: earningsLoading ? "…" : earningsSummary.completedPaidFormatted,
                    icon: CheckCircle2,
                    color: "#6C3CE7",
                    sub: "Already received from admin",
                  },
                  {
                    label: "Available Balance",
                    value: earningsLoading ? "…" : earningsSummary.availableBalanceFormatted,
                    icon: CreditCard,
                    color: "#0EA5E9",
                    sub: earningsSummary.lastPayoutDate
                      ? `Last payout ${earningsSummary.lastPayoutFormatted} · ${earningsSummary.lastPayoutDate}`
                      : "No payout received yet",
                  },
                ].map((s) => (
                  <div
                    key={s.label}
                    className="bg-card rounded-xl border border-border/60 p-5"
                  >
                    <div className="flex items-center gap-3 mb-3">
                      <div
                        className="w-9 h-9 rounded-lg flex items-center justify-center"
                        style={{
                          backgroundColor: `${s.color}10`,
                          border: `1px solid ${s.color}20`,
                        }}
                      >
                        <s.icon
                          className="w-4 h-4"
                          style={{ color: s.color }}
                        />
                      </div>
                      <p
                        className="text-[0.6875rem] text-muted-foreground uppercase tracking-wider"
                        style={{ fontWeight: 600 }}
                      >
                        {s.label}
                      </p>
                    </div>
                    <p
                      className="text-[1.375rem] text-foreground"
                      style={{ fontWeight: 700 }}
                    >
                      {s.value}
                    </p>
                    {s.sub && (
                      <p className="text-[0.6875rem] text-muted-foreground mt-0.5">
                        {s.sub}
                      </p>
                    )}
                  </div>
                ))}
              </div>

              <div className="bg-card rounded-xl border border-border/60 overflow-hidden">
                <div className="p-5 border-b border-border/60">
                  <h3
                    className="text-[0.875rem] text-foreground"
                    style={{ fontWeight: 700 }}
                  >
                    Payment History
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-border/60">
                        {[
                          "Payout ID",
                          "Date",
                          "Amount",
                          "Method",
                          "Status",
                        ].map((h) => (
                          <th
                            key={h}
                            className="text-left px-5 py-3 text-[0.6875rem] text-muted-foreground uppercase tracking-wider"
                            style={{ fontWeight: 600 }}
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {earningsLoading ? (
                        <tr>
                          <td colSpan={5} className="px-5 py-8 text-[0.8125rem] text-muted-foreground">
                            Loading payouts…
                          </td>
                        </tr>
                      ) : earningsHistory.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-5 py-8 text-[0.8125rem] text-muted-foreground">
                            No payouts yet. When admin creates a payout for you, it will appear here.
                          </td>
                        </tr>
                      ) : (
                        earningsHistory.map((p) => (
                          <tr
                            key={p.id}
                            className="border-b border-border/40 last:border-0 hover:bg-secondary/30 transition-colors"
                          >
                            <td
                              className="px-5 py-3.5 text-[0.8125rem] text-primary"
                              style={{ fontWeight: 600 }}
                            >
                              {p.payoutCode}
                            </td>
                            <td className="px-5 py-3.5 text-[0.8125rem] text-muted-foreground">
                              {p.date}
                            </td>
                            <td
                              className="px-5 py-3.5 text-[0.8125rem] text-foreground"
                              style={{ fontWeight: 600 }}
                            >
                              {p.amountFormatted}
                            </td>
                            <td className="px-5 py-3.5 text-[0.8125rem] text-muted-foreground">
                              {p.method}
                            </td>
                            <td className="px-5 py-3.5">
                              <span
                                className={`px-2.5 py-1 rounded-md text-[0.6875rem] border ${p.status === "completed"
                                  ? "bg-green-500/8 text-green-600 border-green-500/15"
                                  : p.status === "pending"
                                    ? "bg-amber-500/8 text-amber-600 border-amber-500/15"
                                    : "bg-red-500/8 text-red-600 border-red-500/15"
                                  }`}
                                style={{ fontWeight: 600 }}
                              >
                                {p.statusLabel}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </motion.div>
          )}

          {/* ===== ANALYTICS ===== */}
          {activeTab === "analytics" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-card rounded-xl border border-border/60 p-5">
                  <h4
                    className="text-[0.75rem] text-muted-foreground uppercase tracking-wider mb-5"
                    style={{ fontWeight: 600 }}
                  >
                    Bookings by Event
                  </h4>
                  <div className="space-y-4">
                    {totalBookings.map((item) => (
                      <div key={item.name}>
                        <div className="flex justify-between text-[0.8125rem] mb-1.5">
                          <span
                            className="text-foreground"
                            style={{ fontWeight: 500 }}
                          >
                            {item.name}
                          </span>
                          <span className="text-muted-foreground">
                            {item.bookings}
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-secondary rounded-full overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }}
                            whileInView={{ width: `${item.pct}%` }}
                            viewport={{ once: true }}
                            transition={{ duration: 0.8, ease: "easeOut" }}
                            className="h-full bg-primary rounded-full"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="bg-card rounded-xl border border-border/60 p-5">
                  <h4
                    className="text-[0.75rem] text-muted-foreground uppercase tracking-wider mb-5"
                    style={{ fontWeight: 600 }}
                  >
                    Revenue by Month
                  </h4>
                  <div className="space-y-4">
                    {monthRevenue.map((item) => (
                      <div key={item.month}>
                        <div className="flex justify-between text-[0.8125rem] mb-1.5">
                          <span
                            className="text-foreground"
                            style={{ fontWeight: 500 }}
                          >
                            {item.month}
                          </span>
                          <span className="text-muted-foreground">
                            {item.revenue}
                          </span>
                        </div>
                        <div className="w-full h-1.5 bg-secondary rounded-full overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }}
                            whileInView={{ width: `${item.pct}%` }}
                            viewport={{ once: true }}
                            transition={{ duration: 0.8, ease: "easeOut" }}
                            className="h-full bg-green-500 rounded-full"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* ===== PROFILE ===== */}
          {activeTab === "profile" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="max-w-4xl w-full">
              <div className="mb-8">
                <h2 className="text-[1.35rem] text-foreground" style={{ fontWeight: 700 }}>
                  Vendor Profile
                </h2>
                <p className="text-[0.875rem] text-muted-foreground mt-1">
                  Manage your business profile, portfolio, and service packages.
                </p>
              </div>

              <div
                className={`mb-6 rounded-xl border bg-gradient-to-r p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-sm ${vendorApprovalStatus === "Approved"
                  ? "border-emerald-500/20 from-emerald-500/6 to-emerald-600/[0.04]"
                  : vendorApprovalStatus === "Rejected"
                    ? "border-red-500/20 from-red-500/6 to-red-600/[0.04]"
                    : "border-amber-500/20 from-amber-500/8 to-amber-600/[0.05]"
                  }`}
              >
                <div className="flex items-start gap-3 sm:gap-4 min-w-0">
                  {vendorApprovalStatus === "Approved" ? (
                    <CheckCircle2 className="w-10 h-10 sm:w-11 sm:h-11 text-emerald-600 shrink-0" strokeWidth={2.25} />
                  ) : vendorApprovalStatus === "Rejected" ? (
                    <XCircle className="w-10 h-10 sm:w-11 sm:h-11 text-red-600 shrink-0" strokeWidth={2.25} />
                  ) : (
                    <Clock className="w-10 h-10 sm:w-11 sm:h-11 text-amber-600 shrink-0" strokeWidth={2.25} />
                  )}
                  <div className="min-w-0">
                    <p
                      className="text-[0.6875rem] uppercase tracking-wider text-muted-foreground mb-1"
                      style={{ fontWeight: 700 }}
                    >
                      Account status
                    </p>
                    <p className="text-[1.25rem] sm:text-[1.4rem] text-foreground leading-tight" style={{ fontWeight: 800 }}>
                      {vendorApprovalStatus}
                    </p>
                    <p className="text-[0.8125rem] text-muted-foreground mt-1.5 max-w-xl">
                      {vendorApprovalStatus === "Approved"
                        ? kycVerified
                          ? "Your account is approved and KYC is verified. You can create and publish events."
                          : "Your account is approved, but KYC must be verified before you can add events. Use the KYC tab below."
                        : vendorApprovalStatus === "Rejected"
                          ? "Your account is not active. Update profile or KYC and contact support if you need a review."
                          : "Your account is waiting for admin approval. Event creation stays disabled until you are approved."}
                    </p>
                  </div>
                </div>
                <div
                  className={`shrink-0 self-center sm:self-auto inline-flex items-center justify-center rounded-lg px-4 py-2.5 border text-[0.9375rem] sm:text-[1rem] ${vendorApprovalStatus === "Approved"
                    ? "bg-emerald-500/10 text-emerald-900 border-emerald-500/25"
                    : vendorApprovalStatus === "Rejected"
                      ? "bg-red-500/10 text-red-900 border-red-500/25"
                      : "bg-amber-500/10 text-amber-950 border-amber-500/25"
                    }`}
                  style={{ fontWeight: 700 }}
                >
                  {vendorApprovalStatus}
                </div>
              </div>

              <div className="flex gap-2 border-b border-border/60 mb-6">
                {(["details", "kyc"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setProfileSubTab(tab)}
                    className={`px-4 py-2.5 text-[0.8125rem] rounded-t-lg border-b-2 transition-colors ${profileSubTab === tab
                      ? "border-amber-500 text-foreground"
                      : "border-transparent text-muted-foreground hover:text-foreground"
                      }`}
                    style={{ fontWeight: profileSubTab === tab ? 600 : 500 }}
                  >
                    {tab === "details" ? "Profile Details" : "KYC"}
                  </button>
                ))}
              </div>

              {profileSubTab === "kyc" && (
                <div className="bg-card rounded-xl border border-border/60 p-6 space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                    <div>
                      <h3 className="text-[0.9375rem] text-foreground mb-1" style={{ fontWeight: 700 }}>
                        KYC & verification
                      </h3>
                      <p className="text-[0.8125rem] text-muted-foreground">
                        Upload identity, business, bank, and address proofs. Admins review submissions and update status.
                      </p>
                    </div>
                    {kycForm.status === "verified" ? (
                      <p className="text-[0.75rem] text-muted-foreground shrink-0">Verified — contact support to change documents.</p>
                    ) : !kycEdit ? (
                      <button
                        type="button"
                        onClick={() => setKycEdit(true)}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-amber-500 to-orange-500 text-white text-[0.8125rem] hover:opacity-95 transition-opacity self-start"
                        style={{ fontWeight: 600 }}
                      >
                        <Pencil className="w-4 h-4" />
                        Edit KYC
                      </button>
                    ) : (
                      <div className="flex flex-wrap gap-2 self-start">
                        <button
                          type="button"
                          onClick={() => {
                            setKycEdit(false);
                            void (async () => {
                              try {
                                const res = await API.get("/vendor-me");
                                const k = res.data?.kyc as Record<string, unknown> | undefined;
                                setKycForm(mapKycRowToForm(k));
                                setKycFiles({
                                  identityFront: null,
                                  identityBack: null,
                                  businessProof: null,
                                  bankProof: null,
                                  addressProof: null,
                                });
                              } catch {
                                /* ignore */
                              }
                            })();
                          }}
                          className="px-4 py-2 rounded-lg border border-border/60 text-[0.8125rem] hover:bg-secondary"
                          style={{ fontWeight: 600 }}
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={kycSaving}
                          onClick={() => void saveKyc()}
                          className="px-4 py-2 rounded-lg bg-primary text-white text-[0.8125rem] hover:bg-primary/90 disabled:opacity-60"
                          style={{ fontWeight: 600 }}
                        >
                          {kycSaving ? "Saving…" : "Save & submit"}
                        </button>
                      </div>
                    )}
                  </div>

                  <div
                    className={`rounded-xl px-4 py-3.5 sm:px-5 sm:py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${kycStatusBannerClass(
                      kycForm.status,
                    )}`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {String(kycForm.status || "not_submitted").toLowerCase() === "verified" ? (
                        <CheckCircle2 className="w-9 h-9 text-emerald-600 shrink-0" strokeWidth={2.25} />
                      ) : String(kycForm.status || "").toLowerCase() === "rejected" ? (
                        <XCircle className="w-9 h-9 text-red-600 shrink-0" strokeWidth={2.25} />
                      ) : String(kycForm.status || "").toLowerCase() === "under_review" ? (
                        <Clock className="w-9 h-9 text-sky-600 shrink-0" strokeWidth={2.25} />
                      ) : (
                        <Info className="w-9 h-9 text-amber-600 shrink-0" strokeWidth={2.25} />
                      )}
                      <div>
                        <p className="text-[0.6875rem] uppercase tracking-wider text-muted-foreground mb-1" style={{ fontWeight: 700 }}>
                          KYC status
                        </p>
                        <p className="text-[1.15rem] sm:text-[1.25rem] capitalize text-foreground" style={{ fontWeight: 800 }}>
                          {String(kycForm.status || "not_submitted").replace(/_/g, " ")}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-col sm:items-end gap-1 text-[0.8125rem] text-muted-foreground sm:text-right">
                      {kycForm.submittedAt ? (
                        <span>
                          <span className="text-foreground/80" style={{ fontWeight: 600 }}>
                            Submitted:{" "}
                          </span>
                          {new Date(kycForm.submittedAt).toLocaleString()}
                        </span>
                      ) : null}
                      {kycForm.verifiedAt ? (
                        <span>
                          <span className="text-foreground/80" style={{ fontWeight: 600 }}>
                            Verified:{" "}
                          </span>
                          {new Date(kycForm.verifiedAt).toLocaleString()}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  {kycForm.rejectionReason ? (
                    <p className="text-[0.8125rem] text-destructive">
                      <span style={{ fontWeight: 600 }}>Rejection: </span>
                      {kycForm.rejectionReason}
                      {kycForm.rejectionComment ? ` — ${kycForm.rejectionComment}` : ""}
                    </p>
                  ) : null}

                  <div className="space-y-5 border-t border-border/40 pt-5">
                    <h4 className="text-[0.8125rem] text-foreground uppercase tracking-wider" style={{ fontWeight: 700 }}>
                      Identity
                    </h4>
                    <div className="grid sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[0.75rem] text-muted-foreground mb-1">Proof type</label>
                        {kycEdit && kycForm.status !== "verified" ? (
                          <select
                            value={kycForm.identityProofType}
                            onChange={(e) => setKycForm((p) => ({ ...p, identityProofType: e.target.value }))}
                            className="w-full rounded-lg border border-border/60 bg-background px-3 py-2 text-[0.8125rem]"
                          >
                            <option value="">Select</option>
                            <option value="aadhaar">Aadhaar</option>
                            <option value="pan">PAN</option>
                          </select>
                        ) : (
                          <p className="text-[0.875rem]">{kycForm.identityProofType || "—"}</p>
                        )}
                      </div>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-4">
                      {(["identityFront", "identityBack"] as const).map((key) => (
                        <div key={key}>
                          <label className="block text-[0.75rem] text-muted-foreground mb-1">
                            {key === "identityFront" ? "Front" : "Back"}
                          </label>
                          {kycForm[key] ? (
                            <a
                              href={kycDocUrl(kycForm[key])}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[0.8125rem] text-primary underline break-all"
                            >
                              View uploaded file
                            </a>
                          ) : (
                            <p className="text-[0.8125rem] text-muted-foreground">No file</p>
                          )}
                          {kycEdit && kycForm.status !== "verified" ? (
                            <div className={kycFileFieldWrapClass}>
                              <input
                                type="file"
                                accept="image/*,.pdf"
                                className={kycFileInputClassName}
                                onChange={(e) => {
                                  const f = e.target.files?.[0] ?? null;
                                  setKycFiles((prev) => ({ ...prev, [key]: f }));
                                }}
                              />
                            </div>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-4 border-t border-border/40 pt-5">
                    <h4 className="text-[0.8125rem] text-foreground uppercase tracking-wider" style={{ fontWeight: 700 }}>
                      Business
                    </h4>
                    <div>
                      <label className="block text-[0.75rem] text-muted-foreground mb-1">Proof type</label>
                      {kycEdit && kycForm.status !== "verified" ? (
                        <select
                          value={kycForm.businessProofType}
                          onChange={(e) => setKycForm((p) => ({ ...p, businessProofType: e.target.value }))}
                          className="w-full sm:max-w-md rounded-lg border border-border/60 bg-background px-3 py-2 text-[0.8125rem]"
                        >
                          <option value="">Select</option>
                          <option value="gst">GST</option>
                          <option value="shop_act">Shop Act</option>
                          <option value="trade_license">Trade license</option>
                        </select>
                      ) : (
                        <p className="text-[0.875rem]">{kycForm.businessProofType || "—"}</p>
                      )}
                    </div>
                    <div>
                      <label className="block text-[0.75rem] text-muted-foreground mb-1">Business proof document</label>
                      {kycForm.businessProof ? (
                        <a
                          href={kycDocUrl(kycForm.businessProof)}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[0.8125rem] text-primary underline break-all"
                        >
                          View uploaded file
                        </a>
                      ) : (
                        <p className="text-[0.8125rem] text-muted-foreground">No file</p>
                      )}
                      {kycEdit && kycForm.status !== "verified" ? (
                        <div className={kycFileFieldWrapClass}>
                          <input
                            type="file"
                            accept="image/*,.pdf"
                            className={kycFileInputClassName}
                            onChange={(e) => {
                              const f = e.target.files?.[0] ?? null;
                              setKycFiles((prev) => ({ ...prev, businessProof: f }));
                            }}
                          />
                        </div>
                      ) : null}
                    </div>
                  </div>

                  <div className="space-y-4 border-t border-border/40 pt-5">
                    <h4 className="text-[0.8125rem] text-foreground uppercase tracking-wider" style={{ fontWeight: 700 }}>
                      Bank
                    </h4>
                    <div className="grid sm:grid-cols-2 gap-4">
                      {[
                        ["accountHolderName", "Account holder name"],
                        ["bankName", "Bank name"],
                        ["accountNumber", "Account number"],
                        ["ifscCode", "IFSC"],
                      ].map(([field, label]) => (
                        <div key={field}>
                          <label className="block text-[0.75rem] text-muted-foreground mb-1">{label}</label>
                          {kycEdit && kycForm.status !== "verified" ? (
                            <input
                              type="text"
                              value={kycForm[field as keyof KycFormState] as string}
                              onChange={(e) =>
                                setKycForm((p) => ({ ...p, [field]: e.target.value }))
                              }
                              className="w-full rounded-lg border border-border/60 bg-background px-3 py-2 text-[0.8125rem]"
                            />
                          ) : (
                            <p className="text-[0.875rem] break-all">
                              {(kycForm[field as keyof KycFormState] as string) || "—"}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                    <div>
                      <label className="block text-[0.75rem] text-muted-foreground mb-1">Bank proof (cancelled cheque / statement)</label>
                      {kycForm.bankProof ? (
                        <a
                          href={kycDocUrl(kycForm.bankProof)}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[0.8125rem] text-primary underline break-all"
                        >
                          View uploaded file
                        </a>
                      ) : (
                        <p className="text-[0.8125rem] text-muted-foreground">No file</p>
                      )}
                      {kycEdit && kycForm.status !== "verified" ? (
                        <div className={kycFileFieldWrapClass}>
                          <input
                            type="file"
                            accept="image/*,.pdf"
                            className={kycFileInputClassName}
                            onChange={(e) => {
                              const f = e.target.files?.[0] ?? null;
                              setKycFiles((prev) => ({ ...prev, bankProof: f }));
                            }}
                          />
                        </div>
                      ) : null}
                    </div>
                  </div>

                  <div className="space-y-4 border-t border-border/40 pt-5">
                    <h4 className="text-[0.8125rem] text-foreground uppercase tracking-wider" style={{ fontWeight: 700 }}>
                      Address
                    </h4>
                    <div>
                      <label className="block text-[0.75rem] text-muted-foreground mb-1">Proof type</label>
                      {kycEdit && kycForm.status !== "verified" ? (
                        <select
                          value={kycForm.addressProofType}
                          onChange={(e) => setKycForm((p) => ({ ...p, addressProofType: e.target.value }))}
                          className="w-full sm:max-w-md rounded-lg border border-border/60 bg-background px-3 py-2 text-[0.8125rem]"
                        >
                          <option value="">Select</option>
                          <option value="utility_bill">Utility bill</option>
                          <option value="rental_agreement">Rental agreement</option>
                          <option value="other">Other</option>
                        </select>
                      ) : (
                        <p className="text-[0.875rem]">{kycForm.addressProofType || "—"}</p>
                      )}
                    </div>
                    <div>
                      <label className="block text-[0.75rem] text-muted-foreground mb-1">Address proof document</label>
                      {kycForm.addressProof ? (
                        <a
                          href={kycDocUrl(kycForm.addressProof)}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[0.8125rem] text-primary underline break-all"
                        >
                          View uploaded file
                        </a>
                      ) : (
                        <p className="text-[0.8125rem] text-muted-foreground">No file</p>
                      )}
                      {kycEdit && kycForm.status !== "verified" ? (
                        <div className={kycFileFieldWrapClass}>
                          <input
                            type="file"
                            accept="image/*,.pdf"
                            className={kycFileInputClassName}
                            onChange={(e) => {
                              const f = e.target.files?.[0] ?? null;
                              setKycFiles((prev) => ({ ...prev, addressProof: f }));
                            }}
                          />
                        </div>
                      ) : null}
                    </div>
                  </div>
                </div>
              )}

              {profileSubTab === "details" && (
                <div className="bg-card rounded-xl border border-border/60 overflow-hidden">
                  <div className="p-6 border-b border-border/60 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <h3 className="text-[1rem] text-foreground" style={{ fontWeight: 700 }}>
                      Business Profile
                    </h3>
                    {!profileEdit ? (
                      <button
                        type="button"
                        onClick={() => setProfileEdit(true)}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-amber-500 to-orange-500 text-white text-[0.8125rem] hover:opacity-95 transition-opacity"
                        style={{ fontWeight: 600 }}
                      >
                        <Pencil className="w-4 h-4" />
                        Edit Profile
                      </button>
                    ) : (
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setProfileEdit(false);
                            if (activeTab === "profile") {
                              void (async () => {
                                try {
                                  const res = await API.get("/vendor-me");
                                  const v = res.data?.vendor as Record<string, unknown> | undefined;
                                  if (v) {
                                    setProfileForm({
                                      businessName: String(v.businessName ?? v.name ?? ""),
                                      ownerName: String(v.ownerName ?? ""),
                                      category: String(v.category ?? ""),
                                      experience: String(v.experience ?? ""),
                                      location: String(v.location ?? ""),
                                      serviceLocations: String(v.serviceLocations ?? ""),
                                      phone: String(v.phone ?? ""),
                                      email: String(v.email ?? ""),
                                      description: String(v.description ?? ""),
                                      profileImage: String(v.profileImage ?? ""),
                                    });
                                  }
                                } catch {
                                  /* ignore */
                                }
                              })();
                            }
                          }}
                          className="px-4 py-2 rounded-lg border border-border/60 text-[0.8125rem] hover:bg-secondary"
                          style={{ fontWeight: 600 }}
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={profileSaving}
                          onClick={() => void saveVendorProfile()}
                          className="px-4 py-2 rounded-lg bg-primary text-white text-[0.8125rem] hover:bg-primary/90 disabled:opacity-60"
                          style={{ fontWeight: 600 }}
                        >
                          {profileSaving ? "Saving…" : "Save changes"}
                        </button>
                      </div>
                    )}
                  </div>

                  {profileLoading ? (
                    <div className="p-10 text-center text-muted-foreground text-[0.875rem]">Loading profile…</div>
                  ) : (
                    <div className="p-6 space-y-6">
                      <div>
                        <label
                          className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider"
                          style={{ fontWeight: 600 }}
                        >
                          Vendor Logo
                        </label>
                        <input
                          ref={profileLogoInputRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={handleProfileLogoChange}
                        />
                        <div className="flex flex-wrap items-start gap-4">
                          {profileForm.profileImage ? (
                            <div className="relative inline-block rounded-lg overflow-hidden border border-border/60">
                              <img
                                src={
                                  profileForm.profileImage.startsWith("http")
                                    ? profileForm.profileImage
                                    : `${apiOrigin}${profileForm.profileImage}`
                                }
                                alt="Vendor logo"
                                loading="lazy"
                                className="h-20 w-20 object-contain bg-secondary/30"
                              />
                            </div>
                          ) : (
                            <div className="h-20 w-20 rounded-lg border border-dashed border-border/60 bg-secondary/20 flex items-center justify-center text-[0.625rem] text-muted-foreground">
                              No logo
                            </div>
                          )}
                          {profileEdit ? (
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => profileLogoInputRef.current?.click()}
                                disabled={profileLogoUploading}
                                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-dashed border-border/60 bg-secondary/20 text-[0.8125rem] text-muted-foreground hover:border-primary/30 transition-colors disabled:opacity-60"
                                style={{ fontWeight: 500 }}
                              >
                                <Image className="w-4 h-4" />
                                {profileLogoUploading ? "Uploading…" : "Upload logo"}
                              </button>
                              {profileForm.profileImage ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setProfileForm((p) => ({ ...p, profileImage: "" }))
                                  }
                                  className="px-3 py-2 rounded-lg border border-border/60 text-[0.75rem] hover:bg-secondary"
                                  style={{ fontWeight: 600 }}
                                >
                                  Remove
                                </button>
                              ) : null}
                            </div>
                          ) : null}
                        </div>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-5">
                        {[
                          { key: "businessName" as const, label: "Business Name" },
                          { key: "ownerName" as const, label: "Owner Name" },
                          { key: "category" as const, label: "Category" },
                          { key: "experience" as const, label: "Experience" },
                          { key: "location" as const, label: "Location", icon: MapPin },
                          { key: "serviceLocations" as const, label: "Service Locations" },
                          { key: "phone" as const, label: "Phone", icon: Phone },
                          { key: "email" as const, label: "Email", icon: Mail },
                        ].map(({ key, label, icon: Icon }) => (
                          <div key={key}>
                            <label
                              className="text-[0.6875rem] text-muted-foreground mb-1.5 block uppercase tracking-wider"
                              style={{ fontWeight: 600 }}
                            >
                              {label}
                            </label>
                            {profileEdit ? (
                              <input
                                type={key === "email" ? "email" : "text"}
                                value={profileForm[key]}
                                onChange={(e) =>
                                  setProfileForm((p) => ({ ...p, [key]: e.target.value }))
                                }
                                className={inputClass}
                              />
                            ) : (
                              <div className="flex items-start gap-2 text-[0.875rem] text-foreground">
                                {Icon ? <Icon className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" /> : null}
                                <span style={{ fontWeight: 500 }}>{profileForm[key] || "—"}</span>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>

                      <div>
                        <label
                          className="text-[0.6875rem] text-muted-foreground mb-1.5 block uppercase tracking-wider"
                          style={{ fontWeight: 600 }}
                        >
                          Rating
                        </label>
                        <div className="flex items-center gap-2 text-[0.875rem]">
                          <Star className="w-4 h-4 text-amber-500 fill-amber-500/30" />
                          <span style={{ fontWeight: 600 }}>{profileRating.rating}</span>
                          <span className="text-muted-foreground">
                            ({profileRating.reviews} reviews)
                          </span>
                        </div>
                      </div>

                      <div className="border-t border-border/60 pt-5">
                        <label
                          className="text-[0.6875rem] text-muted-foreground mb-2 block uppercase tracking-wider"
                          style={{ fontWeight: 600 }}
                        >
                          Business Description
                        </label>
                        {profileEdit ? (
                          <textarea
                            value={profileForm.description}
                            onChange={(e) =>
                              setProfileForm((p) => ({ ...p, description: e.target.value }))
                            }
                            rows={5}
                            className={`${inputClass} min-h-[120px] resize-y`}
                          />
                        ) : (
                          <p className="text-[0.875rem] text-foreground leading-relaxed whitespace-pre-wrap">
                            {profileForm.description || "—"}
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          )}
        </div>
      </main>
    </div>
  );
}
