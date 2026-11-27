import { useState, useEffect, useMemo } from "react";
import { useNavigate, Link, useLocation, useParams } from "react-router";
import { motion } from "motion/react";
import { toast } from "sonner";
import { getStoredUserRole } from "../utils/auth";
import logo from "../../assests/book-ggh-logo.png";
import {
  LayoutDashboard, Users, Building2, Calendar, Ticket, Menu, X,
  LogOut, TrendingUp, IndianRupee, Search, CheckCircle2,
  XCircle, Clock, BarChart3, MessageSquare, ArrowUpRight,
  RefreshCw, FolderTree, Pencil, Trash2, MapPin, Star, FileText, History,
  BadgeCheck, ImageIcon, Info, Gift, Youtube, Settings, Mail, PanelBottom, LogIn, Percent, Tag, CreditCard,
  ArrowLeft, ChevronRight,
} from "lucide-react";
import { AdminCategoriesPanel } from "../components/admin-categories-panel";
import { AdminCitiesPanel } from "../components/admin-cities-panel";
import { AdminFooterSettingsPanel } from "../components/admin-footer-settings-panel";
import { AdminCouponsPanel } from "../components/admin-coupons-panel";
import { AdminOffersPagePanel } from "../components/admin-offers-page-panel";
import { AdminBlogEditorPage } from "./admin-blog-editor";
import { InquiryMetaRows } from "../components/inquiry-meta-rows";
import {
  InquiryEmailHistoryPanel,
  InquiryReplyPanel,
  type InquiryMessageRow,
} from "../components/inquiry-panels";
import { AdminMediaLibrary } from "../components/admin-media-library";
import API from "../../api/api";
import { getApiOrigin } from "../utils/poolEvents";
import {
  deleteAdminEvent,
  updateAdminEventFlags,
  updateAdminEventStatus,
} from "../utils/adminEventsApi";

const sidebarItems = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "users", label: "User Management", icon: Users },
  { id: "vendors", label: "Vendor Management", icon: Building2 },
  { id: "inquiries", label: "Inquiries", icon: Mail },
  { id: "bookings", label: "Bookings", icon: Ticket },
  { id: "pending-bookings", label: "Pending Bookings", icon: Clock },
  { id: "payment-transactions", label: "Payment Transactions", icon: IndianRupee },
  { id: "vendor-payouts", label: "Vendor Payouts", icon: CreditCard },
  { id: "events", label: "Event Control", icon: Calendar },
  { id: "reviews", label: "All Reviews", icon: Star },
  { id: "categories", label: "Categories", icon: FolderTree },
  { id: "cities", label: "Cities", icon: MapPin },
  { id: "blogs", label: "Blogs", icon: FileText },
  { id: "home-offers", label: "Home offer cards", icon: Gift },
  { id: "home-banner", label: "Home Banner", icon: ImageIcon },
  { id: "offers-page", label: "Offers page", icon: Tag },
  { id: "youtube-uploads", label: "YouTube Upload", icon: Youtube },
  { id: "page-builder", label: "Page Builder", icon: FileText },
  { id: "media", label: "Media Library", icon: ImageIcon },
  { id: "footer-settings", label: "Footer Settings", icon: PanelBottom },
  { id: "coupon-codes", label: "Coupon Codes", icon: Percent },
  { id: "site-settings", label: "Site HTML", icon: Settings },
  { id: "support", label: "Support & Issues", icon: MessageSquare },
  { id: "reports", label: "Reports & Analytics", icon: BarChart3 },
];
const validTabIds = sidebarItems.map((item) => item.id);

type AdminEvent = {
  id: number;
  title: string;
  category: string;
  location: string;
  date: string;
  time: string;
  vendor: string;
  price: number | null;
  rating: number;
  image: string;
  status: string;
  featured: boolean;
  trending: boolean;
  popular: boolean;
};

type AdminReview = {
  id: string;
  eventId: number;
  eventTitle: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  rating: number;
  comment: string;
  date: string;
};

type CustomerUser = {
  id: number;
  name: string;
  email: string;
  phone: string;
  city: string;
  joined: string;
  status: string;
};

type AdminVendor = {
  id: number;
  userId: number;
  name: string;
  owner: string;
  email: string;
  phone: string;
  category: string;
  location: string;
  profileImage: string;
  events: number;
  revenue: number;
  verified: 0 | 1;
  badgeVerified: 0 | 1;
  inquiryFormVendor: 0 | 1;
  inquiryFormAdmin: 0 | 1;
  joined: string;
};

type AdminBooking = {
  id: number;
  bookingId: string;
  eventTitle: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  eventDate: string;
  tickets: number;
  amount: number;
  serviceChargePercent: number | null;
  serviceCharges: number;
  netSettlement: number;
  paymentStatus: string;
  createdAt: string;
  couponCode: string | null;
  couponDiscount: number;
};

type AdminPaymentTransaction = {
  id: number;
  transactionId: string;
  orderId: string;
  bookingId: string | null;
  eventTitle: string;
  customerName: string;
  customerEmail: string;
  amount: number;
  paymentStatus: string;
  ccavenueStatus: string | null;
  trackingId: string | null;
  bankRefNo: string | null;
  failureMessage: string | null;
  createdAt: string;
};

type AdminSupportTicket = {
  id: string;
  ticketNumber: string;
  subject: string;
  description: string;
  status: "pending" | "processing" | "closed";
  createdAt: string;
  attachmentImage: string;
  vendorName: string;
  vendorEmail: string;
  vendorPhone: string;
};

type SupportChatMessage = {
  id: string;
  senderRole: "admin" | "vendor";
  senderName: string;
  message: string;
  createdAt: string;
};

type CmsAdminPage = {
  id: number;
  title: string;
  slug: string;
  metaTitle: string;
  metaDesc: string;
  metaKeywords: string;
  metaAuthor: string;
  htmlContent: string;
  status: "active" | "inactive";
  createdAt: string;
};

type AdminBlogRow = {
  id: number;
  title: string;
  slug: string;
  status: "active" | "inactive";
  createdAt: string;
};

type AdminHomeOfferRow = {
  id: number;
  tag: string;
  title: string;
  description: string;
  link_url: string;
  cta_label: string;
  variant: "dark" | "light";
  sort_order: number;
  is_active: boolean;
  createdAt: string;
};

type AdminHomeBannerRow = {
  id: number;
  image_url: string;
  alt_text: string;
  title: string;
  description: string;
  sort_order: number;
  is_active: boolean;
  createdAt: string;
};

type AdminYoutubeUploadRow = {
  id: number;
  title: string;
  description: string;
  youtube_video_link: string;
};

type AdminInquiryRow = {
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

export function AdminDashboardPage() {
  const token =
    typeof window !== "undefined" && typeof window.localStorage !== "undefined"
      ? window.localStorage.getItem("token")
      : null;
  const [user, setUser] = useState<{ name: string } | null>(null);

  const { tab } = useParams();
  const location = useLocation();
  const [activeTab, setActiveTab] = useState("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [adminVendors, setAdminVendors] = useState<AdminVendor[]>([]);
  const [vendorsLoading, setVendorsLoading] = useState(false);
  const [vendorActionKey, setVendorActionKey] = useState<string | null>(null);
  const [vendorLogoUploading, setVendorLogoUploading] = useState(false);
  const [adminInquiries, setAdminInquiries] = useState<AdminInquiryRow[]>([]);
  const [adminInquiriesLoading, setAdminInquiriesLoading] = useState(false);
  const [deletingInquiryId, setDeletingInquiryId] = useState<number | null>(null);
  const [adminInquiryReplyOpen, setAdminInquiryReplyOpen] = useState(false);
  const [adminSelectedInquiry, setAdminSelectedInquiry] = useState<AdminInquiryRow | null>(null);
  const [adminInquiryReplySubject, setAdminInquiryReplySubject] = useState("");
  const [adminInquiryReplyDescription, setAdminInquiryReplyDescription] = useState("");
  const [adminInquiryReplySending, setAdminInquiryReplySending] = useState(false);
  const [adminInquiryHistoryOpen, setAdminInquiryHistoryOpen] = useState(false);
  const [adminInquiryHistoryLoading, setAdminInquiryHistoryLoading] = useState(false);
  const [adminInquiryHistoryMessages, setAdminInquiryHistoryMessages] = useState<
    InquiryMessageRow[]
  >([]);
  const [adminHistoryInquiry, setAdminHistoryInquiry] = useState<AdminInquiryRow | null>(null);
  const [vendorEditorOpen, setVendorEditorOpen] = useState(false);
  const [editingVendor, setEditingVendor] = useState<AdminVendor | null>(null);
  const [vendorEditForm, setVendorEditForm] = useState({
    name: "",
    owner: "",
    email: "",
    phone: "",
    category: "",
    location: "",
    profileImage: "",
    inquiryFormVendor: false,
    inquiryFormAdmin: false,
  });
  const [kycModalVendor, setKycModalVendor] = useState<AdminVendor | null>(null);
  const [kycModalLoading, setKycModalLoading] = useState(false);
  const [kycModalSaving, setKycModalSaving] = useState(false);
  const [kycModalVendorMeta, setKycModalVendorMeta] = useState<{
    name: string;
    email: string;
    ownerName: string;
  } | null>(null);
  const [kycModalRow, setKycModalRow] = useState<Record<string, unknown> | null>(null);
  const [kycModalStatus, setKycModalStatus] = useState("not_submitted");
  const [kycModalReason, setKycModalReason] = useState("");
  const [kycModalComment, setKycModalComment] = useState("");
  const [adminSupportTickets, setAdminSupportTickets] = useState<AdminSupportTicket[]>([]);
  const [supportLoading, setSupportLoading] = useState(false);
  const [supportActionKey, setSupportActionKey] = useState<string | null>(null);
  const [supportDeleteKey, setSupportDeleteKey] = useState<string | null>(null);
  const [supportChatOpen, setSupportChatOpen] = useState(false);
  const [selectedSupportTicketId, setSelectedSupportTicketId] = useState<string>("");
  const [supportMessages, setSupportMessages] = useState<SupportChatMessage[]>([]);
  const [supportDetailLoading, setSupportDetailLoading] = useState(false);
  const [supportReply, setSupportReply] = useState("");
  const [supportReplySending, setSupportReplySending] = useState(false);
  const [userSearch, setUserSearch] = useState("");
  const [vendorFilter, setVendorFilter] = useState("all");
  const [supportFilter, setSupportFilter] = useState("all");
  const [eventSearch, setEventSearch] = useState("");
  const [customerUsers, setCustomerUsers] = useState<CustomerUser[]>([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [adminEvents, setAdminEvents] = useState<AdminEvent[]>([]);
  const [eventsLoading, setEventsLoading] = useState(false);
  const [eventActionKey, setEventActionKey] = useState<string | null>(null);
  const [openEventReviewId, setOpenEventReviewId] = useState<number | null>(null);
  const [eventReviewsById, setEventReviewsById] = useState<Record<number, AdminReview[]>>({});
  const [reviewsLoadingEventId, setReviewsLoadingEventId] = useState<number | null>(null);
  const [allReviews, setAllReviews] = useState<AdminReview[]>([]);
  const [allReviewsLoading, setAllReviewsLoading] = useState(false);
  const [reviewSearch, setReviewSearch] = useState("");
  const [reviewActionKey, setReviewActionKey] = useState<string | null>(null);
  const [cmsPages, setCmsPages] = useState<CmsAdminPage[]>([]);
  const [cmsLoading, setCmsLoading] = useState(false);
  const [cmsActionKey, setCmsActionKey] = useState<string | null>(null);
  const [editingCmsPageId, setEditingCmsPageId] = useState<number | null>(null);
  const [cmsForm, setCmsForm] = useState({
    title: "",
    slug: "",
    metaTitle: "",
    metaDesc: "",
    metaKeywords: "",
    metaAuthor: "",
    htmlContent: "",
    status: "active" as "active" | "inactive",
  });
  const [adminBookings, setAdminBookings] = useState<AdminBooking[]>([]);
  const [paymentTransactions, setPaymentTransactions] = useState<AdminPaymentTransaction[]>([]);
  const [paymentTransactionsLoading, setPaymentTransactionsLoading] = useState(false);
  const [paymentTransactionSearch, setPaymentTransactionSearch] = useState("");
  type AdminVendorPayoutVendor = {
    vendorUserId: number;
    name: string;
    email: string;
    totalEarningsFormatted: string;
    pendingPayoutFormatted: string;
    completedPaidFormatted: string;
    availableBalanceFormatted: string;
    availableBalance: number;
    bookingCount: number;
  };
  type AdminVendorPayoutRow = {
    id: number;
    payoutCode: string;
    vendorUserId: number;
    amountFormatted: string;
    method: string;
    status: string;
    statusLabel: string;
    notes: string | null;
    createdAtFormatted: string;
  };
  type AdminVendorPayoutBooking = {
    id: number;
    bookingId: string;
    customerName: string;
    customerEmail: string | null;
    eventTitle: string;
    tickets: number;
    grossFormatted: string;
    feesFormatted: string;
    netFormatted: string;
    paymentMethod: string;
    paidAtFormatted: string;
  };
  type AdminVendorPayoutDetail = AdminVendorPayoutVendor & {
    phone: string | null;
    totalEarnings: number;
    pendingPayout: number;
    completedPaid: number;
  };
  const [vendorPayoutVendors, setVendorPayoutVendors] = useState<AdminVendorPayoutVendor[]>([]);
  const [vendorPayoutsLoading, setVendorPayoutsLoading] = useState(false);
  const [vendorPayoutListSearch, setVendorPayoutListSearch] = useState("");
  const [selectedPayoutVendorId, setSelectedPayoutVendorId] = useState<number | null>(null);
  const [vendorPayoutDetail, setVendorPayoutDetail] = useState<AdminVendorPayoutDetail | null>(null);
  const [vendorPayoutDetailHistory, setVendorPayoutDetailHistory] = useState<AdminVendorPayoutRow[]>([]);
  const [vendorPayoutDetailBookings, setVendorPayoutDetailBookings] = useState<AdminVendorPayoutBooking[]>([]);
  const [vendorPayoutDetailLoading, setVendorPayoutDetailLoading] = useState(false);
  const [payoutFormAmount, setPayoutFormAmount] = useState("");
  const [payoutFormMethod, setPayoutFormMethod] = useState("Bank Transfer");
  const [payoutFormNotes, setPayoutFormNotes] = useState("");
  const [payoutCreating, setPayoutCreating] = useState(false);
  const [payoutStatusBusyId, setPayoutStatusBusyId] = useState<number | null>(null);
  const [adminBlogs, setAdminBlogs] = useState<AdminBlogRow[]>([]);
  const [blogsLoading, setBlogsLoading] = useState(false);
  const [blogActionKey, setBlogActionKey] = useState<string | null>(null);
  const [homeOffersAdmin, setHomeOffersAdmin] = useState<AdminHomeOfferRow[]>([]);
  const [homeOffersLoading, setHomeOffersLoading] = useState(false);
  const [homeOfferActionKey, setHomeOfferActionKey] = useState<string | null>(null);
  const [editingHomeOfferId, setEditingHomeOfferId] = useState<number | null>(null);
  const [homeOfferForm, setHomeOfferForm] = useState({
    tag: "",
    title: "",
    description: "",
    link_url: "/offers",
    cta_label: "View offers",
    variant: "dark" as "dark" | "light",
    sort_order: "0",
    is_active: true,
  });
  const [homeBannersAdmin, setHomeBannersAdmin] = useState<AdminHomeBannerRow[]>([]);
  const [homeBannersLoading, setHomeBannersLoading] = useState(false);
  const [homeBannerActionKey, setHomeBannerActionKey] = useState<string | null>(null);
  const [homeBannerImageUploading, setHomeBannerImageUploading] = useState(false);
  const [editingHomeBannerId, setEditingHomeBannerId] = useState<number | null>(null);
  const [homeBannerForm, setHomeBannerForm] = useState({
    image_url: "",
    alt_text: "",
    title: "",
    description: "",
    sort_order: "0",
    is_active: true,
  });
  const [youtubeUploadsAdmin, setYoutubeUploadsAdmin] = useState<AdminYoutubeUploadRow[]>([]);
  const [youtubeUploadsLoading, setYoutubeUploadsLoading] = useState(false);
  const [youtubeUploadActionKey, setYoutubeUploadActionKey] = useState<string | null>(null);
  const [editingYoutubeUploadId, setEditingYoutubeUploadId] = useState<number | null>(null);
  const [youtubeUploadForm, setYoutubeUploadForm] = useState({
    title: "",
    description: "",
    youtube_video_link: "",
  });
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [bookingSearch, setBookingSearch] = useState("");
  const [bookingActionKey, setBookingActionKey] = useState<string | null>(null);
  const [siteHtmlForm, setSiteHtmlForm] = useState({
    head: "",
    header: "",
    footer: "",
  });
  const [siteHtmlSaving, setSiteHtmlSaving] = useState(false);
  const [dashboardMetrics, setDashboardMetrics] = useState<{
    loading: boolean;
    totalUsers: number;
    paidBookings: number;
    platformRevenue: number;
    approvedVendors: number;
  }>({
    loading: false,
    totalUsers: 0,
    paidBookings: 0,
    platformRevenue: 0,
    approvedVendors: 0,
  });
  const navigate = useNavigate();

  const blogEditMatch = location.pathname.match(/^\/admin\/blogs\/(\d+)\/edit$/);
  const showBlogCreate = location.pathname === "/admin/blogs/new";
  const showBlogEdit = Boolean(blogEditMatch?.[1]);
  const showBlogEditor = showBlogCreate || showBlogEdit;
  const inlineBlogEditId = blogEditMatch?.[1] || null;

  useEffect(() => {
    let nextTab = tab && validTabIds.includes(tab) ? tab : "dashboard";
    if (!tab && location.pathname.startsWith("/admin/blogs/")) {
      nextTab = "blogs";
    }
    setActiveTab(nextTab);
    if (tab !== nextTab && !location.pathname.startsWith("/admin/blogs/")) {
      navigate(`/admin/${nextTab}`, { replace: true });
    }
  }, [tab, navigate, location.pathname]);

  useEffect(() => {
    if (activeTab !== "dashboard") return;
    let cancelled = false;
    (async () => {
      setDashboardMetrics((m) => ({ ...m, loading: true }));
      try {
        const [custRes, bookRes, vendRes] = await Promise.all([
          API.get("/customer-list"),
          API.get("/get-bookings"),
          API.get("/vendor-list"),
        ]);
        if (cancelled) return;
        const customers = Array.isArray(custRes.data?.customers)
          ? custRes.data.customers
          : [];
        const bookings = Array.isArray(bookRes.data?.bookings)
          ? bookRes.data.bookings
          : [];
        const vendors = Array.isArray(vendRes.data?.vendors)
          ? vendRes.data.vendors
          : [];
        const paid = bookings.filter(
          (b: Record<string, unknown>) =>
            String(b.payment_status ?? "").toLowerCase() === "paid",
        );
        const platformRevenue = paid.reduce(
          (sum: number, b: Record<string, unknown>) =>
            sum + Number(b.total_amount ?? 0),
          0,
        );
        const approvedVendors = vendors.filter(
          (v: Record<string, unknown>) => Number(v.verified ?? 0) === 1,
        ).length;
        setDashboardMetrics({
          loading: false,
          totalUsers: customers.length,
          paidBookings: paid.length,
          platformRevenue,
          approvedVendors,
        });
      } catch {
        if (!cancelled) {
          setDashboardMetrics({
            loading: false,
            totalUsers: 0,
            paidBookings: 0,
            platformRevenue: 0,
            approvedVendors: 0,
          });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeTab]);

  const stats = useMemo(
    () => [
      {
        label: "Total Users",
        value: dashboardMetrics.loading
          ? "…"
          : dashboardMetrics.totalUsers.toLocaleString("en-IN"),
        change: null as string | null,
        icon: Users,
        color: "#6C3CE7",
      },
      {
        label: "Platform Revenue",
        value: dashboardMetrics.loading
          ? "…"
          : `₹${dashboardMetrics.platformRevenue.toLocaleString("en-IN")}`,
        change: null as string | null,
        icon: IndianRupee,
        color: "#10B981",
      },
      {
        label: "Paid Bookings",
        value: dashboardMetrics.loading
          ? "…"
          : dashboardMetrics.paidBookings.toLocaleString("en-IN"),
        change: null as string | null,
        icon: Ticket,
        color: "#3B82F6",
      },
      {
        label: "Approved Vendors",
        value: dashboardMetrics.loading
          ? "…"
          : dashboardMetrics.approvedVendors.toLocaleString("en-IN"),
        change: null as string | null,
        icon: Building2,
        color: "#F59E0B",
      },
    ],
    [dashboardMetrics],
  );

  const StatusBadge = ({ status }: { status: string }) => {
    const styles: Record<string, string> = {
      Active: "bg-green-600 text-white border-green-700",
      Draft: "bg-slate-600 text-white border-slate-700",
      Approved: "bg-green-500/8 text-green-600 border-green-500/15",
      Suspended: "bg-red-500/8 text-red-500 border-red-500/15",
      Pending: "bg-amber-500/8 text-amber-600 border-amber-500/15",
      Rejected: "bg-red-500/8 text-red-500 border-red-500/15",
      Paused: "bg-amber-500/8 text-amber-600 border-amber-500/15",
      Open: "bg-blue-500/8 text-blue-600 border-blue-500/15",
      "In Progress": "bg-amber-500/8 text-amber-600 border-amber-500/15",
      Resolved: "bg-green-500/8 text-green-600 border-green-500/15",
      Processing: "bg-blue-500/8 text-blue-600 border-blue-500/15",
      Closed: "bg-green-500/8 text-green-600 border-green-500/15",
    };
    return <span className={`px-2.5 py-1 rounded-md text-[0.6875rem] border shadow-sm ${styles[status] || "bg-secondary text-foreground border-border"}`} style={{ fontWeight: 600 }}>{status}</span>;
  };

  const vendorStatusLabel = (verified: number) =>
    Number(verified) === 1 ? "Approved" : "Pending";
  const filteredVendors = adminVendors.filter((v) => {
    if (vendorFilter === "all") return true;
    if (vendorFilter === "approved") return Number(v.verified) === 1;
    if (vendorFilter === "pending") return Number(v.verified) === 0;
    if (vendorFilter === "rejected") return false;
    return true;
  });
  const filteredSupport = adminSupportTickets.filter((t) => {
    if (supportFilter === "all") return true;
    return t.status === supportFilter;
  });
  const selectedSupportTicket =
    adminSupportTickets.find((t) => t.id === selectedSupportTicketId) || null;
  const filteredUsers = customerUsers.filter(
    (u) =>
      !userSearch ||
      u.name.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.email.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.phone.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.city.toLowerCase().includes(userSearch.toLowerCase()),
  );
  const filteredAdminEvents = adminEvents.filter((e) =>
    !eventSearch ||
    e.title.toLowerCase().includes(eventSearch.toLowerCase()) ||
    e.location.toLowerCase().includes(eventSearch.toLowerCase()) ||
    e.vendor.toLowerCase().includes(eventSearch.toLowerCase()) ||
    e.category.toLowerCase().includes(eventSearch.toLowerCase())
  );
  const filteredAllReviews = allReviews.filter((review) => {
    if (!reviewSearch) return true;
    const q = reviewSearch.toLowerCase();
    return (
      review.customerName.toLowerCase().includes(q) ||
      review.customerEmail.toLowerCase().includes(q) ||
      review.eventTitle.toLowerCase().includes(q) ||
      review.comment.toLowerCase().includes(q)
    );
  });
  const filteredAdminBookings = adminBookings.filter((booking) => {
    if (!bookingSearch) return true;
    const q = bookingSearch.toLowerCase();
    return (
      booking.bookingId.toLowerCase().includes(q) ||
      booking.eventTitle.toLowerCase().includes(q) ||
      booking.customerName.toLowerCase().includes(q) ||
      booking.customerEmail.toLowerCase().includes(q) ||
      String(booking.amount).includes(q) ||
      String(booking.serviceCharges ?? "").includes(q) ||
      String(booking.netSettlement ?? "").includes(q)
    );
  });

  const filteredPaymentTransactions = paymentTransactions.filter((tx) => {
    if (!paymentTransactionSearch) return true;
    const q = paymentTransactionSearch.toLowerCase();
    return (
      tx.transactionId.toLowerCase().includes(q) ||
      tx.orderId.toLowerCase().includes(q) ||
      (tx.bookingId || "").toLowerCase().includes(q) ||
      tx.eventTitle.toLowerCase().includes(q) ||
      tx.customerName.toLowerCase().includes(q) ||
      tx.customerEmail.toLowerCase().includes(q) ||
      tx.paymentStatus.toLowerCase().includes(q)
    );
  });

  useEffect(() => {
    if (!token) {
      toast.error("Session expired, please login!");
      navigate("/login/admin", {
        state: { message: "Session expired, please login!" },
      });
      return;
    }

    const role = getStoredUserRole();
    if (role !== "admin") {
      if (role === "vendor") {
        toast.error("Vendor account — opening vendor panel.");
        navigate("/vendor/dashboard", { replace: true });
      } else {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
        navigate("/login/admin", { replace: true });
      }
      return;
    }

    const userString = localStorage.getItem("user");
    if (userString) {
      setUser(JSON.parse(userString));
    }
  }, []);

  useEffect(() => {
    if (activeTab !== "users") return;
    setUsersLoading(true);
    (async () => {
      try {
        const res = await API.get("/customer-list");
        const rows = Array.isArray(res.data?.customers) ? res.data.customers : [];
        const formatted: CustomerUser[] = rows.map(
          (customer: {
            id?: unknown;
            name?: unknown;
            email?: unknown;
            phone?: unknown;
            city?: unknown;
            status?: unknown;
            createdAt?: unknown;
          }) => ({
            id: Number(customer.id ?? 0),
            name: String(customer.name ?? "—"),
            email: String(customer.email ?? "—"),
            phone: String(customer.phone ?? "—"),
            city: String(customer.city ?? "—"),
            joined: customer.createdAt
              ? new Date(String(customer.createdAt)).toLocaleDateString()
              : "—",
            status:
              String(customer.status ?? "active").toLowerCase() === "active"
                ? "Active"
                : "Suspended",
          }),
        );
        setCustomerUsers(formatted.filter((u) => Number.isFinite(u.id) && u.id > 0));
      } catch (err: unknown) {
        const ax = err as { response?: { data?: { message?: string } } };
        toast.error(ax.response?.data?.message || "Could not load customers");
        setCustomerUsers([]);
      } finally {
        setUsersLoading(false);
      }
    })();
  }, [activeTab]);

  const loadVendors = async () => {
    setVendorsLoading(true);
    try {
      const res = await API.get("/vendor-list");
      const rows = Array.isArray(res.data?.vendors) ? res.data.vendors : [];
      const formatted: AdminVendor[] = rows
        .map((v: Record<string, unknown>) => ({
          id: Number(v.id ?? 0),
          userId: Number(v.userId ?? 0),
          name: String(v.name ?? "Vendor"),
          owner: String(v.owner ?? "—"),
          email: String(v.email ?? "—"),
          phone: String(v.phone ?? "—"),
          category: String(v.category ?? "general"),
          location: String(v.location ?? "—"),
          profileImage: String(v.profileImage ?? ""),
          events: Number(v.events ?? 0),
          revenue: Number(v.revenue ?? 0),
          verified: Number(v.verified ?? 0) === 1 ? 1 : 0,
          badgeVerified: Number(v.badgeVerified ?? 0) === 1 ? 1 : 0,
          inquiryFormVendor:
            Number(v.inquiryFormVendor ?? v.inquiry_form_vendor ?? 0) === 1
              ? 1
              : 0,
          inquiryFormAdmin:
            Number(v.inquiryFormAdmin ?? v.inquiry_form_admin ?? 0) === 1
              ? 1
              : 0,
          joined: v.joined ? new Date(String(v.joined)).toLocaleDateString() : "—",
        }))
        .filter((v: AdminVendor) => Number.isFinite(v.id) && v.id > 0);
      setAdminVendors(formatted);
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not load vendors");
      setAdminVendors([]);
    } finally {
      setVendorsLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab !== "vendors" && activeTab !== "dashboard") return;
    loadVendors();
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== "inquiries") return;
    setAdminInquiriesLoading(true);
    (async () => {
      try {
        const res = await API.get("/event-inquiries/admin");
        const rows = Array.isArray(res.data?.inquiries) ? res.data.inquiries : [];
        setAdminInquiries(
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
        setAdminInquiries([]);
      } finally {
        setAdminInquiriesLoading(false);
      }
    })();
  }, [activeTab]);

  const closeAdminInquiryReply = () => {
    setAdminInquiryReplyOpen(false);
    setAdminSelectedInquiry(null);
    setAdminInquiryReplySubject("");
    setAdminInquiryReplyDescription("");
  };

  const closeAdminInquiryHistory = () => {
    setAdminInquiryHistoryOpen(false);
    setAdminHistoryInquiry(null);
    setAdminInquiryHistoryMessages([]);
  };

  const loadAdminInquiryHistory = async (inq: AdminInquiryRow) => {
    setAdminInquiryHistoryLoading(true);
    try {
      const res = await API.get(`/event-inquiries/${inq.id}/messages`);
      const rows = Array.isArray(res.data?.messages) ? res.data.messages : [];
      setAdminInquiryHistoryMessages(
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
      setAdminInquiryHistoryMessages([]);
    } finally {
      setAdminInquiryHistoryLoading(false);
    }
  };

  const openAdminInquiryHistory = (inq: AdminInquiryRow) => {
    setAdminHistoryInquiry(inq);
    setAdminInquiryHistoryOpen(true);
    void loadAdminInquiryHistory(inq);
  };

  const openAdminInquiryReply = (inq: AdminInquiryRow) => {
    setAdminSelectedInquiry(inq);
    setAdminInquiryReplySubject(`Re: ${inq.eventTitle}`);
    setAdminInquiryReplyDescription("");
    setAdminInquiryReplyOpen(true);
  };

  const sendAdminInquiryReply = async () => {
    if (!adminSelectedInquiry) return;
    const subject = adminInquiryReplySubject.trim();
    const description = adminInquiryReplyDescription.trim();
    if (!subject || !description) {
      toast.error("Subject and description are required");
      return;
    }
    setAdminInquiryReplySending(true);
    try {
      const res = await API.post(`/event-inquiries/${adminSelectedInquiry.id}/reply`, {
        subject,
        description,
      });
      const updated = res.data?.inquiry as Record<string, unknown> | undefined;
      setAdminInquiries((prev) =>
        prev.map((r) =>
          r.id === adminSelectedInquiry.id
            ? { ...r, status: String(updated?.status ?? "replied") }
            : r,
        ),
      );
      toast.success(String(res.data?.message || "Reply sent to customer email"));
      if (adminHistoryInquiry?.id === adminSelectedInquiry.id) {
        void loadAdminInquiryHistory(adminSelectedInquiry);
      }
      closeAdminInquiryReply();
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not send reply");
    } finally {
      setAdminInquiryReplySending(false);
    }
  };

  useEffect(() => {
    if (activeTab !== "events") return;
    const apiOrigin = getApiOrigin();
    setEventsLoading(true);
    (async () => {
      try {
        const res = await API.get("/get-all-events");
        const rows = Array.isArray(res.data?.events) ? res.data.events : [];
        const formatted: AdminEvent[] = rows
          .map((e: Record<string, unknown>) => {
            const id = Number(e.id);
            const rawImage = String(e.image ?? "");
            const image =
              rawImage && !rawImage.startsWith("http")
                ? `${apiOrigin}${rawImage}`
                : rawImage || "https://via.placeholder.com/300";
            return {
              id,
              title: String(e.title ?? "Untitled Event"),
              category: String(e.category ?? "—"),
              location: String(e.location ?? "—"),
              date: e.event_date ? String(e.event_date) : "—",
              time: e.event_time ? String(e.event_time) : "—",
              vendor:
                String(
                  e.vendor_name ??
                  e.vendor ??
                  e.organizer_name ??
                  e.created_by_name ??
                  "—"
                ),
              price: e.price != null && e.price !== "" ? Number(e.price) : null,
              rating: e.rating != null && e.rating !== "" ? Number(e.rating) : 0,
              image,
              status: String(e.status ?? "draft"),
              featured: Boolean(Number(e.featured ?? 0)),
              trending: Boolean(Number(e.trending ?? 0)),
              popular: Boolean(Number(e.popular ?? 0)),
            };
          })
          .filter((e: AdminEvent) => Number.isFinite(e.id) && e.id > 0);
        setAdminEvents(formatted);
      } catch (err: unknown) {
        const ax = err as { response?: { data?: { message?: string } } };
        toast.error(ax.response?.data?.message || "Could not load events");
        setAdminEvents([]);
      } finally {
        setEventsLoading(false);
      }
    })();
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== "bookings" && activeTab !== "pending-bookings") return;
    void loadAdminBookings(activeTab);
  }, [activeTab]);

  const loadAdminBookings = async (tab: "bookings" | "pending-bookings") => {
    setBookingsLoading(true);
    try {
      const endpoint =
        tab === "pending-bookings" ? "/get-pending-bookings" : "/get-bookings";
      const res = await API.get(endpoint);
      const rows = Array.isArray(res.data?.bookings) ? res.data.bookings : [];
      const formatted: AdminBooking[] = rows
        .map((row: Record<string, unknown>) => ({
          id: Number(row.id ?? 0),
          bookingId: String(row.booking_id ?? row.pending_id ?? "—"),
          eventTitle: String(
            (row.event as Record<string, unknown> | undefined)?.title ?? "—"
          ),
          customerName: String(row.name ?? "—"),
          customerEmail: String(row.email ?? "—"),
          customerPhone: String(row.phone ?? "—"),
          eventDate: String(
            row.event_date ??
            (row.event as Record<string, unknown> | undefined)?.event_date ??
            (row.event as Record<string, unknown> | undefined)?.event_end_date ??
            "—"
          ),
          tickets: Number(row.total_tickets ?? 0),
          amount: Number(row.total_amount ?? 0),
          serviceChargePercent:
            row.service_charge_percent != null &&
              row.service_charge_percent !== ""
              ? Number(row.service_charge_percent)
              : null,
          serviceCharges: Number(row.service_charges ?? 0),
          netSettlement: Number(row.net_settlement ?? row.total_amount ?? 0),
          paymentStatus: String(row.payment_status ?? row.status ?? "pending"),
          createdAt: row.createdAt
            ? new Date(String(row.createdAt)).toLocaleDateString()
            : "—",
          couponCode: row.coupon_code ? String(row.coupon_code) : null,
          couponDiscount: Number(row.coupon_discount ?? 0),
        }))
        .filter((b: AdminBooking) => Number.isFinite(b.id) && b.id > 0);
      setAdminBookings(formatted);
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not load bookings");
      setAdminBookings([]);
    } finally {
      setBookingsLoading(false);
    }
  };

  const deleteAdminBooking = async (booking: AdminBooking) => {
    const label =
      activeTab === "pending-bookings" ? "pending booking" : "booking";
    if (!window.confirm(`Delete ${label} ${booking.bookingId}?`)) return;

    const endpoint =
      activeTab === "pending-bookings"
        ? `/pending-bookings/${booking.id}`
        : `/bookings/${booking.id}`;
    setBookingActionKey(`delete-${booking.id}`);
    try {
      await API.delete(endpoint);
      toast.success(`${label.charAt(0).toUpperCase()}${label.slice(1)} deleted`);
      if (activeTab === "bookings" || activeTab === "pending-bookings") {
        await loadAdminBookings(activeTab);
      }
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || `Could not delete ${label}`);
    } finally {
      setBookingActionKey(null);
    }
  };

  useEffect(() => {
    if (activeTab !== "payment-transactions") return;
    setPaymentTransactionsLoading(true);
    (async () => {
      try {
        const res = await API.get("/payment-transactions");
        const rows = Array.isArray(res.data?.transactions) ? res.data.transactions : [];
        setPaymentTransactions(
          rows.map((row: Record<string, unknown>) => ({
            id: Number(row.id ?? 0),
            transactionId: String(row.transaction_id ?? "—"),
            orderId: String(row.order_id ?? "—"),
            bookingId: row.booking_id ? String(row.booking_id) : null,
            eventTitle: String(
              (row.event as Record<string, unknown> | undefined)?.title ?? "—",
            ),
            customerName: String(row.customer_name ?? "—"),
            customerEmail: String(row.customer_email ?? "—"),
            amount: Number(row.amount ?? 0),
            paymentStatus: String(row.payment_status ?? "initiated"),
            ccavenueStatus: row.ccavenue_status ? String(row.ccavenue_status) : null,
            trackingId: row.ccavenue_tracking_id ? String(row.ccavenue_tracking_id) : null,
            bankRefNo: row.bank_ref_no ? String(row.bank_ref_no) : null,
            failureMessage: row.failure_message ? String(row.failure_message) : null,
            createdAt: row.createdAt
              ? new Date(String(row.createdAt)).toLocaleString()
              : "—",
          })),
        );
      } catch (err: unknown) {
        const ax = err as { response?: { data?: { message?: string } } };
        toast.error(ax.response?.data?.message || "Could not load payment transactions");
        setPaymentTransactions([]);
      } finally {
        setPaymentTransactionsLoading(false);
      }
    })();
  }, [activeTab]);

  const loadVendorPayouts = async () => {
    setVendorPayoutsLoading(true);
    try {
      const res = await API.get("/admin/vendor-payouts");
      const vendors = Array.isArray(res.data?.vendors) ? res.data.vendors : [];
      setVendorPayoutVendors(
        vendors.map((v: Record<string, unknown>) => ({
          vendorUserId: Number(v.vendorUserId),
          name: String(v.name ?? "Vendor"),
          email: String(v.email ?? ""),
          totalEarningsFormatted: String(v.totalEarningsFormatted ?? "₹0"),
          pendingPayoutFormatted: String(v.pendingPayoutFormatted ?? "₹0"),
          completedPaidFormatted: String(v.completedPaidFormatted ?? "₹0"),
          availableBalanceFormatted: String(v.availableBalanceFormatted ?? "₹0"),
          availableBalance: Number(v.availableBalance ?? 0),
          bookingCount: Number(v.bookingCount ?? 0),
        })),
      );
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not load vendor payouts");
      setVendorPayoutVendors([]);
    } finally {
      setVendorPayoutsLoading(false);
    }
  };

  const loadVendorPayoutDetail = async (vendorUserId: number) => {
    setVendorPayoutDetailLoading(true);
    try {
      const res = await API.get(`/admin/vendor-payouts/vendor/${vendorUserId}`);
      const v = (res.data?.vendor || {}) as Record<string, unknown>;
      const payouts = Array.isArray(res.data?.payouts) ? res.data.payouts : [];
      const bookings = Array.isArray(res.data?.bookings) ? res.data.bookings : [];
      setVendorPayoutDetail({
        vendorUserId: Number(v.vendorUserId ?? vendorUserId),
        name: String(v.name ?? "Vendor"),
        email: String(v.email ?? ""),
        phone: v.phone ? String(v.phone) : null,
        totalEarningsFormatted: String(v.totalEarningsFormatted ?? "₹0"),
        pendingPayoutFormatted: String(v.pendingPayoutFormatted ?? "₹0"),
        completedPaidFormatted: String(v.completedPaidFormatted ?? "₹0"),
        availableBalanceFormatted: String(v.availableBalanceFormatted ?? "₹0"),
        availableBalance: Number(v.availableBalance ?? 0),
        bookingCount: Number(v.bookingCount ?? 0),
        totalEarnings: Number(v.totalEarnings ?? 0),
        pendingPayout: Number(v.pendingPayout ?? 0),
        completedPaid: Number(v.completedPaid ?? 0),
      });
      setVendorPayoutDetailHistory(
        payouts.map((p: Record<string, unknown>) => ({
          id: Number(p.id),
          payoutCode: String(p.payoutCode ?? ""),
          vendorUserId: Number(p.vendorUserId ?? vendorUserId),
          amountFormatted: String(p.amountFormatted ?? "₹0"),
          method: String(p.method ?? "Bank Transfer"),
          status: String(p.status ?? "pending"),
          statusLabel: String(p.statusLabel ?? p.status ?? "Pending"),
          notes: p.notes ? String(p.notes) : null,
          createdAtFormatted: String(p.paidAtFormatted || p.createdAtFormatted || "—"),
        })),
      );
      setVendorPayoutDetailBookings(
        bookings.map((b: Record<string, unknown>) => ({
          id: Number(b.id),
          bookingId: String(b.bookingId ?? ""),
          customerName: String(b.customerName ?? "Customer"),
          customerEmail: b.customerEmail ? String(b.customerEmail) : null,
          eventTitle: String(b.eventTitle ?? "Event"),
          tickets: Number(b.tickets ?? 0),
          grossFormatted: String(b.grossFormatted ?? "₹0"),
          feesFormatted: String(b.feesFormatted ?? "₹0"),
          netFormatted: String(b.netFormatted ?? "₹0"),
          paymentMethod: String(b.paymentMethod ?? "Online"),
          paidAtFormatted: String(b.paidAtFormatted || b.createdAtFormatted || "—"),
        })),
      );
      const avail = Number(v.availableBalance ?? 0);
      if (avail > 0) setPayoutFormAmount(String(avail));
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not load vendor ledger");
      setSelectedPayoutVendorId(null);
      setVendorPayoutDetail(null);
      setVendorPayoutDetailHistory([]);
      setVendorPayoutDetailBookings([]);
    } finally {
      setVendorPayoutDetailLoading(false);
    }
  };

  const openVendorPayoutDetail = (vendorUserId: number) => {
    setSelectedPayoutVendorId(vendorUserId);
    setPayoutFormAmount("");
    setPayoutFormNotes("");
    setPayoutFormMethod("Bank Transfer");
    void loadVendorPayoutDetail(vendorUserId);
  };

  const closeVendorPayoutDetail = () => {
    setSelectedPayoutVendorId(null);
    setVendorPayoutDetail(null);
    setVendorPayoutDetailHistory([]);
    setVendorPayoutDetailBookings([]);
    setPayoutFormAmount("");
    setPayoutFormNotes("");
    void loadVendorPayouts();
  };

  useEffect(() => {
    if (activeTab !== "vendor-payouts") {
      setSelectedPayoutVendorId(null);
      setVendorPayoutDetail(null);
      return;
    }
    void loadVendorPayouts();
  }, [activeTab]);

  const filteredVendorPayoutVendors = vendorPayoutVendors.filter((v) => {
    if (!vendorPayoutListSearch.trim()) return true;
    const q = vendorPayoutListSearch.toLowerCase();
    return v.name.toLowerCase().includes(q) || v.email.toLowerCase().includes(q);
  });

  const createVendorPayout = async () => {
    if (payoutCreating || selectedPayoutVendorId == null) return;
    const amount = Number(payoutFormAmount);
    if (!Number.isFinite(amount) || amount < 1) {
      toast.error("Enter a valid amount");
      return;
    }
    setPayoutCreating(true);
    try {
      await API.post("/admin/vendor-payouts", {
        vendorUserId: selectedPayoutVendorId,
        amount,
        method: payoutFormMethod,
        notes: payoutFormNotes.trim() || undefined,
        status: "pending",
      });
      toast.success("Payout created as Pending — mark Complete after transfer");
      setPayoutFormNotes("");
      await loadVendorPayoutDetail(selectedPayoutVendorId);
      await loadVendorPayouts();
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not create payout");
    } finally {
      setPayoutCreating(false);
    }
  };

  const updateVendorPayoutStatus = async (id: number, status: string) => {
    if (payoutStatusBusyId != null) return;
    setPayoutStatusBusyId(id);
    try {
      await API.put(`/admin/vendor-payouts/${id}/status`, { status });
      toast.success(
        status === "completed"
          ? "Marked Completed"
          : status === "pending"
            ? "Moved to Pending"
            : "Payout cancelled",
      );
      if (selectedPayoutVendorId != null) {
        await loadVendorPayoutDetail(selectedPayoutVendorId);
      }
      await loadVendorPayouts();
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not update status");
    } finally {
      setPayoutStatusBusyId(null);
    }
  };

  const loadSupportTickets = async () => {
    setSupportLoading(true);
    try {
      const res = await API.get("/support/tickets/admin");
      const rows = Array.isArray(res.data?.tickets) ? res.data.tickets : [];
      const mapped: AdminSupportTicket[] = rows.map((row: Record<string, unknown>) => ({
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
        createdAt: row.createdAt
          ? new Date(String(row.createdAt)).toLocaleDateString()
          : "—",
        attachmentImage: String(row.attachmentImage ?? ""),
        vendorName: String(row.vendorName ?? "Vendor"),
        vendorEmail: String(row.vendorEmail ?? "—"),
        vendorPhone: String(row.vendorPhone ?? "—"),
      }));
      setAdminSupportTickets(mapped);
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not load support tickets");
      setAdminSupportTickets([]);
    } finally {
      setSupportLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab !== "support" && activeTab !== "dashboard") return;
    loadSupportTickets();
  }, [activeTab]);

  useEffect(() => {
    if (activeTab === "support") return;
    setSupportChatOpen(false);
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== "reviews") return;
    loadAllReviews();
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== "page-builder") return;
    loadCmsPages();
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== "home-offers") return;
    loadHomeOffersAdmin();
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== "home-banner") return;
    loadHomeBannersAdmin();
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== "youtube-uploads") return;
    void loadYoutubeUploadsAdmin();
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== "site-settings") return;
    (async () => {
      try {
        const res = await API.get("/site-global-html");
        if (!res.data?.success) return;
        setSiteHtmlForm({
          head: String(res.data.head_html ?? ""),
          header: String(res.data.header_html ?? ""),
          footer: String(res.data.footer_html ?? ""),
        });
      } catch (err: unknown) {
        const ax = err as { response?: { data?: { message?: string } } };
        toast.error(ax.response?.data?.message || "Could not load site HTML");
      }
    })();
  }, [activeTab]);

  useEffect(() => {
    if (activeTab !== "blogs") return;
    setBlogsLoading(true);
    (async () => {
      try {
        const res = await API.get("/blogs-admin");
        const rows = Array.isArray(res.data?.blogs) ? res.data.blogs : [];
        const mapped: AdminBlogRow[] = rows
          .map((row: Record<string, unknown>) => ({
            id: Number(row.id ?? 0),
            title: String(row.title ?? ""),
            slug: String(row.slug ?? ""),
            status:
              String(row.status ?? "").toLowerCase() === "inactive"
                ? "inactive"
                : "active",
            createdAt: row.createdAt
              ? new Date(String(row.createdAt)).toLocaleDateString()
              : "—",
          }))
          .filter((r: AdminBlogRow) => Number.isFinite(r.id) && r.id > 0);
        setAdminBlogs(mapped);
      } catch (err: unknown) {
        const ax = err as { response?: { data?: { message?: string } } };
        toast.error(ax.response?.data?.message || "Could not load blogs");
        setAdminBlogs([]);
      } finally {
        setBlogsLoading(false);
      }
    })();
  }, [activeTab]);

  const statusForBadge = (status: string): string => {
    if (status.toLowerCase() === "published") return "Active";
    return status.charAt(0).toUpperCase() + status.slice(1);
  };

  const supportStatusLabel = (s: AdminSupportTicket["status"]) =>
    s === "processing" ? "Processing" : s === "closed" ? "Closed" : "Pending";

  const updateSupportStatus = async (
    ticketId: string,
    next: AdminSupportTicket["status"],
  ) => {
    setSupportActionKey(`status-${ticketId}-${next}`);
    try {
      await API.put(`/support/tickets/${ticketId}/status`, { status: next });
      setAdminSupportTickets((prev) =>
        prev.map((t) => (t.id === ticketId ? { ...t, status: next } : t)),
      );
      toast.success("Ticket status updated");
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not update status");
    } finally {
      setSupportActionKey(null);
    }
  };

  const loadSupportConversation = async (ticketId: string) => {
    setSupportDetailLoading(true);
    try {
      const res = await API.get(`/support/tickets/${ticketId}`);
      const rows = Array.isArray(res.data?.messages) ? res.data.messages : [];
      const mapped: SupportChatMessage[] = rows.map((row: Record<string, unknown>) => ({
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

  const openSupportChat = async (ticketId: string) => {
    setSelectedSupportTicketId(ticketId);
    setSupportChatOpen(true);
    await loadSupportConversation(ticketId);
  };

  const closeSupportChat = () => {
    setSupportChatOpen(false);
    setSupportReply("");
  };

  const deleteSupport = async (ticketId: string) => {
    if (!window.confirm("Delete this support ticket?")) return;
    setSupportDeleteKey(ticketId);
    try {
      await API.delete(`/support/tickets/${ticketId}`);
      setAdminSupportTickets((prev) => prev.filter((t) => t.id !== ticketId));
      if (selectedSupportTicketId === ticketId) {
        setSelectedSupportTicketId("");
        setSupportMessages([]);
        setSupportChatOpen(false);
      }
      toast.success("Ticket deleted");
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not delete ticket");
    } finally {
      setSupportDeleteKey(null);
    }
  };

  const sendSupportReply = async () => {
    if (!selectedSupportTicketId) return;
    const text = supportReply.trim();
    if (!text) return;
    setSupportReplySending(true);
    try {
      const res = await API.post(`/support/tickets/${selectedSupportTicketId}/reply`, {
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
            senderName: String(msg.senderName ?? "Admin"),
            message: String(msg.message ?? text),
            createdAt: msg.createdAt
              ? new Date(String(msg.createdAt)).toLocaleString()
              : new Date().toLocaleString(),
          },
        ]);
      }
      const nextStatus = String(res.data?.ticketStatus || "").trim().toLowerCase();
      if (nextStatus === "processing") {
        setAdminSupportTickets((prev) =>
          prev.map((t) =>
            t.id === selectedSupportTicketId ? { ...t, status: "processing" } : t,
          ),
        );
      }
      setSupportReply("");
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not send reply");
    } finally {
      setSupportReplySending(false);
    }
  };

  const slugifyCms = (value: string) =>
    value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-]/g, "")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "");

  const resetCmsForm = () => {
    setEditingCmsPageId(null);
    setCmsForm({
      title: "",
      slug: "",
      metaTitle: "",
      metaDesc: "",
      metaKeywords: "",
      metaAuthor: "",
      htmlContent: "",
      status: "active",
    });
  };

  const loadCmsPages = async () => {
    setCmsLoading(true);
    try {
      const res = await API.get("/cms-pages-admin");
      const rows = Array.isArray(res.data?.pages) ? res.data.pages : [];
      const mapped: CmsAdminPage[] = rows.map((row: Record<string, unknown>) => ({
        id: Number(row.id ?? 0),
        title: String(row.title ?? ""),
        slug: String(row.slug ?? ""),
        metaTitle: String(row.meta_title ?? ""),
        metaDesc: String(row.meta_desc ?? ""),
        metaKeywords: String(row.meta_keywords ?? ""),
        metaAuthor: String(row.meta_author ?? ""),
        htmlContent: String(row.html_content ?? ""),
        status:
          String(row.status ?? "").toLowerCase() === "inactive" ? "inactive" : "active",
        createdAt: row.createdAt
          ? new Date(String(row.createdAt)).toLocaleDateString()
          : "—",
      }));
      setCmsPages(mapped.filter((p) => Number.isFinite(p.id) && p.id > 0));
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not load pages");
      setCmsPages([]);
    } finally {
      setCmsLoading(false);
    }
  };

  const loadHomeOffersAdmin = async () => {
    setHomeOffersLoading(true);
    try {
      const res = await API.get("/home-offers-admin");
      const rows = Array.isArray(res.data?.offers) ? res.data.offers : [];
      const mapped: AdminHomeOfferRow[] = rows
        .map((row: Record<string, unknown>) => ({
          id: Number(row.id ?? 0),
          tag: String(row.tag ?? ""),
          title: String(row.title ?? ""),
          description: String(row.description ?? ""),
          link_url: String(row.link_url ?? ""),
          cta_label: String(row.cta_label ?? "View offers"),
          variant: String(row.variant ?? "dark") === "light" ? "light" : "dark",
          sort_order: Number(row.sort_order ?? 0),
          is_active: Boolean(row.is_active),
          createdAt: row.createdAt
            ? new Date(String(row.createdAt)).toLocaleDateString()
            : "—",
        }))
        .filter((o: any) => Number.isFinite(o.id) && o.id > 0);
      setHomeOffersAdmin(mapped);
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not load home offers");
      setHomeOffersAdmin([]);
    } finally {
      setHomeOffersLoading(false);
    }
  };

  const resetHomeOfferForm = () => {
    setEditingHomeOfferId(null);
    setHomeOfferForm({
      tag: "",
      title: "",
      description: "",
      link_url: "/offers",
      cta_label: "View offers",
      variant: "dark",
      sort_order: "0",
      is_active: true,
    });
  };

  const startEditHomeOffer = (row: AdminHomeOfferRow) => {
    setEditingHomeOfferId(row.id);
    setHomeOfferForm({
      tag: row.tag,
      title: row.title,
      description: row.description,
      link_url: row.link_url,
      cta_label: row.cta_label || "View offers",
      variant: row.variant,
      sort_order: String(row.sort_order ?? 0),
      is_active: row.is_active,
    });
  };

  const saveHomeOffer = async () => {
    const title = homeOfferForm.title.trim();
    const link_url = homeOfferForm.link_url.trim();
    if (!title || !link_url) {
      toast.error("Title and link URL are required");
      return;
    }
    const sortN = Number(homeOfferForm.sort_order);
    const payload = {
      tag: homeOfferForm.tag.trim(),
      title,
      description: homeOfferForm.description.trim(),
      link_url,
      cta_label: homeOfferForm.cta_label.trim() || "View offers",
      variant: homeOfferForm.variant,
      sort_order: Number.isFinite(sortN) ? sortN : 0,
      is_active: homeOfferForm.is_active,
    };
    setHomeOfferActionKey(editingHomeOfferId ? `save-${editingHomeOfferId}` : "save-new");
    try {
      if (editingHomeOfferId) {
        await API.put(`/home-offers/${editingHomeOfferId}`, payload);
        toast.success("Offer updated");
      } else {
        await API.post("/home-offers", payload);
        toast.success("Offer created");
      }
      resetHomeOfferForm();
      await loadHomeOffersAdmin();
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not save offer");
    } finally {
      setHomeOfferActionKey(null);
    }
  };

  const deleteHomeOfferRow = async (id: number) => {
    setHomeOfferActionKey(`delete-${id}`);
    try {
      await API.delete(`/home-offers/${id}`);
      toast.success("Offer deleted");
      await loadHomeOffersAdmin();
      if (editingHomeOfferId === id) resetHomeOfferForm();
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not delete offer");
    } finally {
      setHomeOfferActionKey(null);
    }
  };

  const loadHomeBannersAdmin = async () => {
    setHomeBannersLoading(true);
    try {
      const res = await API.get("/home-banners-admin");
      const rows = Array.isArray(res.data?.banners) ? res.data.banners : [];
      const mapped: AdminHomeBannerRow[] = rows
        .map((row: Record<string, unknown>) => ({
          id: Number(row.id ?? 0),
          image_url: String(row.image_url ?? ""),
          alt_text: String(row.alt_text ?? ""),
          title: String(row.title ?? ""),
          description: String(row.description ?? ""),
          sort_order: Number(row.sort_order ?? 0),
          is_active: Boolean(row.is_active),
          createdAt: row.createdAt
            ? new Date(String(row.createdAt)).toLocaleDateString()
            : "—",
        }))
        .filter((b: any) => Number.isFinite(b.id) && b.id > 0);
      setHomeBannersAdmin(mapped);
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not load home banners");
      setHomeBannersAdmin([]);
    } finally {
      setHomeBannersLoading(false);
    }
  };

  const resetHomeBannerForm = () => {
    setEditingHomeBannerId(null);
    setHomeBannerForm({
      image_url: "",
      alt_text: "",
      title: "",
      description: "",
      sort_order: "0",
      is_active: true,
    });
  };

  const startEditHomeBanner = (row: AdminHomeBannerRow) => {
    setEditingHomeBannerId(row.id);
    setHomeBannerForm({
      image_url: row.image_url,
      alt_text: row.alt_text,
      title: row.title,
      description: row.description,
      sort_order: String(row.sort_order ?? 0),
      is_active: row.is_active,
    });
  };

  const handleHomeBannerImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Image must be 5MB or smaller");
      e.target.value = "";
      return;
    }
    setHomeBannerImageUploading(true);
    try {
      const fd = new FormData();
      fd.append("image", file);
      const res = await API.post("/upload-event-image", fd);
      const url = String(res.data?.url || "").trim();
      if (!url) {
        toast.error("Image upload failed");
        return;
      }
      setHomeBannerForm((prev) => ({ ...prev, image_url: url }));
      toast.success("Banner image uploaded");
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Image upload failed");
    } finally {
      setHomeBannerImageUploading(false);
      e.target.value = "";
    }
  };

  const saveHomeBanner = async () => {
    const image_url = homeBannerForm.image_url.trim();
    if (!image_url) {
      toast.error("Banner image is required");
      return;
    }
    const sortN = Number(homeBannerForm.sort_order);
    const payload = {
      image_url,
      alt_text: homeBannerForm.alt_text.trim(),
      title: homeBannerForm.title.trim(),
      description: homeBannerForm.description.trim(),
      sort_order: Number.isFinite(sortN) ? sortN : 0,
      is_active: homeBannerForm.is_active,
    };
    setHomeBannerActionKey(editingHomeBannerId ? `save-${editingHomeBannerId}` : "save-new");
    try {
      if (editingHomeBannerId) {
        await API.put(`/home-banners/${editingHomeBannerId}`, payload);
        toast.success("Banner updated");
      } else {
        await API.post("/home-banners", payload);
        toast.success("Banner created");
      }
      resetHomeBannerForm();
      await loadHomeBannersAdmin();
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not save banner");
    } finally {
      setHomeBannerActionKey(null);
    }
  };

  const deleteHomeBannerRow = async (id: number) => {
    setHomeBannerActionKey(`delete-${id}`);
    try {
      await API.delete(`/home-banners/${id}`);
      toast.success("Banner deleted");
      await loadHomeBannersAdmin();
      if (editingHomeBannerId === id) resetHomeBannerForm();
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not delete banner");
    } finally {
      setHomeBannerActionKey(null);
    }
  };

  const loadYoutubeUploadsAdmin = async () => {
    setYoutubeUploadsLoading(true);
    try {
      const res = await API.get("/youtube-uploads-admin");
      const rows = Array.isArray(res.data?.uploads) ? res.data.uploads : [];
      const mapped: AdminYoutubeUploadRow[] = rows
        .map((row: Record<string, unknown>) => ({
          id: Number(row.id ?? 0),
          title: String(row.title ?? ""),
          description: String(row.description ?? ""),
          youtube_video_link: String(row.youtube_video_link ?? ""),
        }))
        .filter((r: any) => Number.isFinite(r.id) && r.id > 0);
      setYoutubeUploadsAdmin(mapped);
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not load YouTube uploads");
      setYoutubeUploadsAdmin([]);
    } finally {
      setYoutubeUploadsLoading(false);
    }
  };

  const resetYoutubeUploadForm = () => {
    setEditingYoutubeUploadId(null);
    setYoutubeUploadForm({ title: "", description: "", youtube_video_link: "" });
  };

  const startEditYoutubeUpload = (row: AdminYoutubeUploadRow) => {
    setEditingYoutubeUploadId(row.id);
    setYoutubeUploadForm({
      title: row.title,
      description: row.description,
      youtube_video_link: row.youtube_video_link,
    });
  };

  const saveYoutubeUpload = async () => {
    const title = youtubeUploadForm.title.trim();
    const youtube_video_link = youtubeUploadForm.youtube_video_link.trim();
    if (!title || !youtube_video_link) {
      toast.error("Title and YouTube video link are required");
      return;
    }
    const payload = {
      title,
      description: youtubeUploadForm.description.trim(),
      youtube_video_link,
    };
    setYoutubeUploadActionKey(
      editingYoutubeUploadId ? `save-${editingYoutubeUploadId}` : "save-new",
    );
    try {
      if (editingYoutubeUploadId) {
        await API.put(`/youtube-uploads/${editingYoutubeUploadId}`, payload);
        toast.success("Updated");
      } else {
        await API.post("/youtube-uploads", payload);
        toast.success("Created");
      }
      resetYoutubeUploadForm();
      await loadYoutubeUploadsAdmin();
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not save");
    } finally {
      setYoutubeUploadActionKey(null);
    }
  };

  const deleteYoutubeUploadRow = async (id: number) => {
    if (!window.confirm("Delete this YouTube entry?")) return;
    setYoutubeUploadActionKey(`delete-${id}`);
    try {
      await API.delete(`/youtube-uploads/${id}`);
      toast.success("Deleted");
      await loadYoutubeUploadsAdmin();
      if (editingYoutubeUploadId === id) resetYoutubeUploadForm();
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not delete");
    } finally {
      setYoutubeUploadActionKey(null);
    }
  };

  const saveCmsPage = async () => {
    const title = cmsForm.title.trim();
    const htmlContent = cmsForm.htmlContent.trim();
    if (!title || !htmlContent) {
      toast.error("Title and HTML content are required");
      return;
    }
    const slug = slugifyCms(cmsForm.slug || title);
    if (!slug) {
      toast.error("Please provide a valid slug/title");
      return;
    }

    setCmsActionKey(editingCmsPageId ? `save-${editingCmsPageId}` : "save-new");
    try {
      const payload = {
        title,
        slug,
        meta_title: cmsForm.metaTitle.trim(),
        meta_desc: cmsForm.metaDesc.trim(),
        meta_keywords: cmsForm.metaKeywords.trim(),
        meta_author: cmsForm.metaAuthor.trim(),
        html_content: htmlContent,
        status: cmsForm.status,
      };
      if (editingCmsPageId) {
        await API.put(`/cms-pages/${editingCmsPageId}`, payload);
        toast.success("Page updated");
      } else {
        await API.post("/cms-pages", payload);
        toast.success("Page created");
      }
      resetCmsForm();
      await loadCmsPages();
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not save page");
    } finally {
      setCmsActionKey(null);
    }
  };

  const editCmsPage = (page: CmsAdminPage) => {
    setEditingCmsPageId(page.id);
    setCmsForm({
      title: page.title,
      slug: page.slug,
      metaTitle: page.metaTitle,
      metaDesc: page.metaDesc,
      metaKeywords: page.metaKeywords,
      metaAuthor: page.metaAuthor,
      htmlContent: page.htmlContent,
      status: page.status,
    });
  };

  const removeCmsPage = async (pageId: number) => {
    if (!window.confirm("Delete this page?")) return;
    setCmsActionKey(`delete-${pageId}`);
    try {
      await API.delete(`/cms-pages/${pageId}`);
      toast.success("Page deleted");
      setCmsPages((prev) => prev.filter((p) => p.id !== pageId));
      if (editingCmsPageId === pageId) {
        resetCmsForm();
      }
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not delete page");
    } finally {
      setCmsActionKey(null);
    }
  };

  const removeBlog = async (blogId: number) => {
    if (!window.confirm("Delete this blog?")) return;
    setBlogActionKey(`delete-${blogId}`);
    try {
      await API.delete(`/blogs-admin/${blogId}`);
      toast.success("Blog deleted");
      setAdminBlogs((prev) => prev.filter((row) => row.id !== blogId));
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not delete blog");
    } finally {
      setBlogActionKey(null);
    }
  };

  const loadEventReviews = async (eventId: number) => {
    setReviewsLoadingEventId(eventId);
    try {
      const res = await API.get(`/event-reviews/${eventId}`);
      const rows = Array.isArray(res.data?.reviews) ? res.data.reviews : [];
      const mapped: AdminReview[] = rows.map(
        (row: {
          id?: unknown;
          event_id?: unknown;
          event_title?: unknown;
          customer_name?: unknown;
          customer_email?: unknown;
          customer_phone?: unknown;
          rating?: unknown;
          comment?: unknown;
          createdAt?: unknown;
        }) => ({
          id: String(row.id ?? ""),
          eventId: Number(row.event_id ?? eventId),
          eventTitle: String(row.event_title ?? "Event"),
          customerName: String(row.customer_name ?? "Customer"),
          customerEmail: String(row.customer_email ?? ""),
          customerPhone: String(row.customer_phone ?? ""),
          rating: Number(row.rating ?? 0),
          comment: String(row.comment ?? ""),
          date: row.createdAt ? new Date(String(row.createdAt)).toLocaleDateString() : "—",
        }),
      );
      setEventReviewsById((prev) => ({ ...prev, [eventId]: mapped }));
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not load event reviews");
      setEventReviewsById((prev) => ({ ...prev, [eventId]: [] }));
    } finally {
      setReviewsLoadingEventId(null);
    }
  };

  const toggleEventReviews = async (eventId: number) => {
    if (openEventReviewId === eventId) {
      setOpenEventReviewId(null);
      return;
    }
    setOpenEventReviewId(eventId);
    if (!eventReviewsById[eventId]) {
      await loadEventReviews(eventId);
    }
  };

  const loadAllReviews = async () => {
    setAllReviewsLoading(true);
    try {
      const res = await API.get("/all-reviews");
      const rows = Array.isArray(res.data?.reviews) ? res.data.reviews : [];
      const mapped: AdminReview[] = rows.map(
        (row: {
          id?: unknown;
          event_id?: unknown;
          event_title?: unknown;
          customer_name?: unknown;
          customer_email?: unknown;
          customer_phone?: unknown;
          rating?: unknown;
          comment?: unknown;
          createdAt?: unknown;
        }) => ({
          id: String(row.id ?? ""),
          eventId: Number(row.event_id ?? 0),
          eventTitle: String(row.event_title ?? "Event"),
          customerName: String(row.customer_name ?? "Customer"),
          customerEmail: String(row.customer_email ?? ""),
          customerPhone: String(row.customer_phone ?? ""),
          rating: Number(row.rating ?? 0),
          comment: String(row.comment ?? ""),
          date: row.createdAt ? new Date(String(row.createdAt)).toLocaleDateString() : "—",
        }),
      );
      setAllReviews(mapped);
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not load all reviews");
      setAllReviews([]);
    } finally {
      setAllReviewsLoading(false);
    }
  };

  const updateVendorVerified = async (vendor: AdminVendor, verified: 0 | 1) => {
    const actionKey = `verify-${vendor.id}-${verified}`;
    setVendorActionKey(actionKey);
    try {
      await API.put(`/vendors/${vendor.id}`, { verified });
      setAdminVendors((prev) =>
        prev.map((v) =>
          v.id === vendor.id ? { ...v, verified } : v,
        ),
      );
      toast.success(
        verified === 1
          ? "Vendor approved successfully"
          : "Vendor moved to pending",
      );
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not update vendor");
    } finally {
      setVendorActionKey(null);
    }
  };

  const editVendor = async (vendor: AdminVendor) => {
    setEditingVendor(vendor);
    setVendorEditForm({
      name: vendor.name,
      owner: vendor.owner,
      email: vendor.email,
      phone: vendor.phone,
      category: vendor.category,
      location: vendor.location,
      profileImage: vendor.profileImage,
      inquiryFormVendor: vendor.inquiryFormVendor === 1,
      inquiryFormAdmin: vendor.inquiryFormAdmin === 1,
    });
    setVendorEditorOpen(true);
  };

  const closeVendorEditor = () => {
    setVendorEditorOpen(false);
    setEditingVendor(null);
  };

  const handleVendorLogoUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Logo must be 5MB or smaller");
      e.target.value = "";
      return;
    }
    setVendorLogoUploading(true);
    try {
      const fd = new FormData();
      fd.append("image", file);
      const res = await API.post("/upload-event-image", fd);
      const url = String(res.data?.url || "").trim();
      if (!url) {
        toast.error("Logo upload failed");
        return;
      }
      setVendorEditForm((prev) => ({ ...prev, profileImage: url }));
      toast.success("Logo uploaded");
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Logo upload failed");
    } finally {
      setVendorLogoUploading(false);
      e.target.value = "";
    }
  };

  const saveVendorEdit = async () => {
    if (!editingVendor) return;
    const actionKey = `edit-${editingVendor.id}`;
    setVendorActionKey(actionKey);
    try {
      await API.put(`/vendors/${editingVendor.id}`, {
        name: vendorEditForm.name.trim(),
        owner: vendorEditForm.owner.trim(),
        email: vendorEditForm.email.trim(),
        phone: vendorEditForm.phone.trim(),
        category: vendorEditForm.category.trim(),
        location: vendorEditForm.location.trim(),
        profileImage: vendorEditForm.profileImage.trim(),
        inquiryFormVendor: vendorEditForm.inquiryFormVendor ? 1 : 0,
        inquiryFormAdmin: vendorEditForm.inquiryFormAdmin ? 1 : 0,
        inquiry_form_vendor: vendorEditForm.inquiryFormVendor ? 1 : 0,
        inquiry_form_admin: vendorEditForm.inquiryFormAdmin ? 1 : 0,
      });
      await loadVendors();
      toast.success("Vendor updated");
      closeVendorEditor();
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not update vendor");
    } finally {
      setVendorActionKey(null);
    }
  };

  const updateVendorBadgeVerified = async (
    vendor: AdminVendor,
    badgeVerified: 0 | 1,
  ) => {
    const actionKey = `badge-${vendor.id}-${badgeVerified}`;
    setVendorActionKey(actionKey);
    try {
      await API.put(`/vendors/${vendor.id}`, { badgeVerified });
      setAdminVendors((prev) =>
        prev.map((v) =>
          v.id === vendor.id ? { ...v, badgeVerified } : v,
        ),
      );
      toast.success(
        badgeVerified === 1
          ? "Verified badge enabled"
          : "Verified badge removed",
      );
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not update badge");
    } finally {
      setVendorActionKey(null);
    }
  };

  const loginAsVendor = async (vendor: AdminVendor) => {
    const actionKey = `login-as-${vendor.id}`;
    setVendorActionKey(actionKey);
    try {
      const res = await API.post(`/admin/vendors/${vendor.id}/login-as`);
      const token = String(res.data?.token ?? "");
      const user = res.data?.user;
      if (!token || !user) {
        throw new Error("Invalid login response");
      }

      const payload = encodeURIComponent(JSON.stringify({ token, user }));
      const url = `${window.location.origin}/vendor/impersonate#payload=${payload}`;
      const opened = window.open(url, "_blank", "noopener,noreferrer");
      if (!opened) {
        toast.error("Pop-up blocked — allow pop-ups for this site.");
        return;
      }
      toast.success(`Vendor dashboard opened for ${vendor.name}`);
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not login as vendor");
    } finally {
      setVendorActionKey(null);
    }
  };

  const deleteVendor = async (vendor: AdminVendor) => {
    if (!window.confirm(`Delete vendor "${vendor.name}" permanently?`)) return;
    const actionKey = `delete-${vendor.id}`;
    setVendorActionKey(actionKey);
    try {
      await API.delete(`/vendors/${vendor.id}`);
      setAdminVendors((prev) => prev.filter((v) => v.id !== vendor.id));
      toast.success("Vendor deleted");
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not delete vendor");
    } finally {
      setVendorActionKey(null);
    }
  };

  const openKycModal = async (v: AdminVendor) => {
    setKycModalVendor(v);
    setKycModalVendorMeta({
      name: v.name,
      email: v.email,
      ownerName: v.owner,
    });
    setKycModalStatus("not_submitted");
    setKycModalReason("");
    setKycModalComment("");
    setKycModalLoading(true);
    setKycModalRow(null);
    try {
      const res = await API.get(`/admin/vendor-kyc/${v.id}`);
      const vendor = res.data?.vendor as
        | { name?: string; email?: string; ownerName?: string }
        | undefined;
      const kyc = res.data?.kyc as Record<string, unknown> | null | undefined;
      setKycModalVendorMeta({
        name: String(vendor?.name ?? v.name),
        email: String(vendor?.email ?? v.email),
        ownerName: String(vendor?.ownerName ?? v.owner),
      });
      setKycModalRow(kyc ?? null);
      setKycModalStatus(String(kyc?.status ?? "not_submitted"));
      setKycModalReason(String(kyc?.rejectionReason ?? ""));
      setKycModalComment(String(kyc?.rejectionComment ?? ""));
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not load KYC");
      setKycModalVendor(null);
    } finally {
      setKycModalLoading(false);
    }
  };

  const saveKycModal = async () => {
    if (!kycModalVendor) return;
    if (kycModalStatus === "rejected" && !kycModalReason.trim()) {
      toast.error("Enter a rejection reason.");
      return;
    }
    setKycModalSaving(true);
    try {
      await API.put(`/admin/vendor-kyc/${kycModalVendor.id}`, {
        status: kycModalStatus,
        rejectionReason: kycModalReason.trim(),
        rejectionComment: kycModalComment.trim(),
      });
      toast.success("KYC updated");
      setKycModalVendor(null);
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not update KYC");
    } finally {
      setKycModalSaving(false);
    }
  };

  const handleEditReview = async (review: AdminReview) => {
    const nextRatingRaw = window.prompt(
      "Update rating (1 to 5):",
      String(review.rating),
    );
    if (nextRatingRaw == null) return;
    const nextRating = Number(nextRatingRaw);
    if (!Number.isFinite(nextRating) || nextRating < 1 || nextRating > 5) {
      toast.error("Rating must be between 1 and 5");
      return;
    }
    const nextComment = window.prompt("Update review comment:", review.comment);
    if (nextComment == null) return;
    if (!nextComment.trim()) {
      toast.error("Comment cannot be empty");
      return;
    }

    const actionKey = `edit-${review.id}`;
    setReviewActionKey(actionKey);
    try {
      const res = await API.put(`/reviews/${review.id}`, {
        rating: nextRating,
        comment: nextComment.trim(),
      });
      setAllReviews((prev) =>
        prev.map((item) =>
          item.id === review.id
            ? { ...item, rating: nextRating, comment: nextComment.trim() }
            : item,
        ),
      );
      setAdminEvents((prev) =>
        prev.map((item) =>
          item.id === review.eventId
            ? {
              ...item,
              rating:
                res.data?.averageRating != null
                  ? Number(res.data.averageRating)
                  : item.rating,
            }
            : item,
        ),
      );
      toast.success("Review updated");
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not update review");
    } finally {
      setReviewActionKey(null);
    }
  };

  const handleDeleteReview = async (review: AdminReview) => {
    if (!window.confirm("Delete this review?")) return;
    const actionKey = `delete-${review.id}`;
    setReviewActionKey(actionKey);
    try {
      const res = await API.delete(`/reviews/${review.id}`);
      setAllReviews((prev) => prev.filter((item) => item.id !== review.id));
      setAdminEvents((prev) =>
        prev.map((item) =>
          item.id === review.eventId
            ? {
              ...item,
              rating:
                res.data?.averageRating != null
                  ? Number(res.data.averageRating)
                  : item.rating,
            }
            : item,
        ),
      );
      toast.success("Review deleted");
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not delete review");
    } finally {
      setReviewActionKey(null);
    }
  };

  const goToEventEdit = (eventId: number) => {
    navigate(`/admin/events/${eventId}/edit`);
  };

  const handleDeleteAdminEvent = async (eventId: number) => {
    if (!window.confirm("Delete this event permanently?")) return;
    setEventActionKey(`delete-${eventId}`);
    try {
      await deleteAdminEvent(eventId);
      setAdminEvents((prev) => prev.filter((ev) => ev.id !== eventId));
      toast.success("Event deleted");
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Delete failed");
    } finally {
      setEventActionKey(null);
    }
  };

  const toggleEventStatus = async (event: AdminEvent) => {
    const nextStatus = event.status === "published" ? "draft" : "published";
    const actionKey = `status-${event.id}`;
    setEventActionKey(actionKey);
    try {
      await updateAdminEventStatus(event.id, nextStatus);
      setAdminEvents((prev) =>
        prev.map((ev) => (ev.id === event.id ? { ...ev, status: nextStatus } : ev)),
      );
      toast.success(
        nextStatus === "published" ? "Event published" : "Event unpublished",
      );
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      const msg = ax.response?.data?.message || "Status update failed";
      if (msg === "Event not found") {
        toast.error(
          "Admin cannot publish/unpublish this vendor event from current backend API.",
        );
      } else {
        toast.error(msg);
      }
    } finally {
      setEventActionKey(null);
    }
  };

  const toggleEventFlag = async (
    event: AdminEvent,
    field: "featured" | "trending" | "popular",
  ) => {
    const next = !event[field];
    const actionKey = `${field}-${event.id}`;
    setEventActionKey(actionKey);
    try {
      await updateAdminEventFlags(event.id, { [field]: next ? 1 : 0 });
      setAdminEvents((prev) =>
        prev.map((ev) => (ev.id === event.id ? { ...ev, [field]: next } : ev)),
      );
      toast.success(`${field} set to ${next ? 1 : 0}`);
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      const msg = ax.response?.data?.message || `Could not update ${field}`;
      if (msg === "Event not found") {
        toast.error(
          `Admin cannot update ${field} for this vendor event from current backend API.`,
        );
      } else {
        toast.error(msg);
      }
    } finally {
      setEventActionKey(null);
    }
  };

  const saveSiteGlobalHtml = async () => {
    setSiteHtmlSaving(true);
    try {
      await API.put("/site-global-html", {
        head_html: siteHtmlForm.head,
        header_html: siteHtmlForm.header,
        footer_html: siteHtmlForm.footer,
      });
      toast.success("Site HTML saved. Refresh the public site to see changes.");
    } catch (err: unknown) {
      const ax = err as { response?: { data?: { message?: string } } };
      toast.error(ax.response?.data?.message || "Could not save");
    } finally {
      setSiteHtmlSaving(false);
    }
  };

  const signOut = () => {
    localStorage.clear();
    window.location.href = "/";
  };

  return (
    <div className="min-h-screen bg-background flex">
      {/* Sidebar */}
      <aside className={`fixed lg:static inset-y-0 left-0 z-50 w-64 bg-purple-deep transform transition-transform duration-300 lg:transform-none ${sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}>
        <div className="p-5 border-b border-white/8">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              {/* <div className="w-9 h-9 bg-gradient-to-br from-purple-vibrant to-purple-glow rounded-lg flex items-center justify-center shadow-md shadow-purple-vibrant/30">
                <ShieldCheck className="w-5 h-5 text-white" />
              </div>
              <div>
                <h3 className="text-[0.875rem] text-white" style={{ fontWeight: 700 }}>Admin Panel</h3>
                <p className="text-[0.6875rem] text-white/40">LocalBuzz HQ</p>
              </div> */}
              <img src={logo} alt="GoGatherHub-Logo" width={200} loading="lazy" className="img-fluid" />
            </div>
            <button className="lg:hidden p-1 text-white/60" onClick={() => setSidebarOpen(false)}>
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
        <nav className="p-3 space-y-0.5">
          {sidebarItems.map((item) => (
            <button
              key={item.id}
              onClick={() => {
                setSidebarOpen(false);
                navigate(`/admin/${item.id}`);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-[0.8125rem] transition-all duration-200 ${activeTab === item.id
                ? "bg-primary/15 text-purple-glow border border-primary/20"
                : "text-white/50 hover:bg-white/5 hover:text-white/80 border border-transparent"
                }`}
              style={{ fontWeight: activeTab === item.id ? 600 : 400 }}
            >
              <item.icon className="w-4 h-4" />
              {item.label}
              {item.id === "support" && (
                <span className="ml-auto bg-red-500 text-white text-[0.5625rem] w-5 h-5 rounded-full flex items-center justify-center" style={{ fontWeight: 700 }}>
                  {adminSupportTickets.filter((t) => t.status !== "closed").length}
                </span>
              )}
              {item.id === "vendors" && (
                <span className="ml-auto bg-amber-500 text-white text-[0.5625rem] w-5 h-5 rounded-full flex items-center justify-center" style={{ fontWeight: 700 }}>
                  {adminVendors.filter((v) => Number(v.verified) === 0).length}
                </span>
              )}
            </button>
          ))}
        </nav>
        <div className="absolute bottom-0 left-0 right-0 p-3 border-t border-white/8">
          <button onClick={() => signOut()} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-[0.8125rem] text-white/40 hover:text-white/60 hover:bg-white/5 transition-all">
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      </aside>

      {sidebarOpen && <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />}

      {/* Main */}
      <main className="flex-1 min-w-0">
        <div className="bg-card border-b border-border/60 px-4 sm:px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button className="lg:hidden p-2.5 hover:bg-secondary rounded-lg transition-colors" onClick={() => setSidebarOpen(true)}>
              <Menu className="w-5 h-5" />
            </button>
            <h2 className="text-[1.25rem] text-foreground" style={{ fontWeight: 700 }}>
              {sidebarItems.find((i) => i.id === activeTab)?.label}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <Link to="/" className="hidden sm:flex items-center gap-1.5 text-[0.75rem] text-muted-foreground hover:text-primary transition-colors" style={{ fontWeight: 500 }}>
              <ArrowUpRight className="w-3.5 h-3.5" /> Visit Website
            </Link>
            <span className="hidden sm:block text-[0.75rem] text-muted-foreground">Super Admin</span>
            <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-primary to-purple-glow text-white flex items-center justify-center text-[0.75rem]" style={{ fontWeight: 700 }}>
              SA
            </div>
          </div>
        </div>

        <div className="p-4 sm:p-6 lg:p-8">
          {/* ===== DASHBOARD ===== */}
          {activeTab === "dashboard" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                {stats.map((stat) => (
                  <div key={stat.label} className="bg-card rounded-xl border border-border/60 p-5">
                    <div className="flex items-center justify-between mb-4">
                      <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ backgroundColor: `${stat.color}10`, border: `1px solid ${stat.color}20` }}>
                        <stat.icon className="w-5 h-5" style={{ color: stat.color }} />
                      </div>
                      {stat.change ? (
                        <span className="flex items-center gap-0.5 text-[0.6875rem] text-green-600 bg-green-500/8 px-2 py-0.5 rounded-md" style={{ fontWeight: 600 }}>
                          <TrendingUp className="w-3 h-3" /> {stat.change}
                        </span>
                      ) : (
                        <span className="text-[0.625rem] text-muted-foreground px-2 py-0.5 rounded-md border border-border/50" style={{ fontWeight: 500 }}>
                          Live
                        </span>
                      )}
                    </div>
                    <p className="text-[1.375rem] text-foreground" style={{ fontWeight: 700 }}>{stat.value}</p>
                    <p className="text-[0.6875rem] text-muted-foreground mt-0.5">{stat.label}</p>
                  </div>
                ))}
              </div>

              {/* Quick panels */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Pending vendors */}
                <div className="bg-card rounded-xl border border-border/60 overflow-hidden">
                  <div className="p-5 border-b border-border/60 flex items-center justify-between">
                    <h3 className="text-[0.875rem] text-foreground" style={{ fontWeight: 700 }}>Pending Vendor Approvals</h3>
                    <button onClick={() => navigate("/admin/vendors")} className="text-[0.75rem] text-primary flex items-center gap-1" style={{ fontWeight: 600 }}>View All <ArrowUpRight className="w-3 h-3" /></button>
                  </div>
                  <div className="divide-y divide-border/40">
                    {adminVendors.filter((v) => Number(v.verified) === 0).map((v) => (
                      <div key={v.id} className="p-4 flex items-center justify-between">
                        <div>
                          <p className="text-[0.8125rem] text-foreground" style={{ fontWeight: 600 }}>{v.name}</p>
                          <p className="text-[0.6875rem] text-muted-foreground">{v.owner} - {v.email}</p>
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => updateVendorVerified(v, 1)}
                            disabled={vendorActionKey === `verify-${v.id}-1`}
                            className="px-3 py-1.5 bg-green-500/8 text-green-600 border border-green-500/15 rounded-md text-[0.6875rem] hover:bg-green-500/15 transition-colors disabled:opacity-60"
                            style={{ fontWeight: 600 }}
                          >
                            Approve
                          </button>
                        </div>
                      </div>
                    ))}
                    {adminVendors.filter((v) => Number(v.verified) === 0).length === 0 && (
                      <div className="p-6 text-center text-[0.8125rem] text-muted-foreground">No pending approvals</div>
                    )}
                  </div>
                </div>

                {/* Open support tickets */}
                <div className="bg-card rounded-xl border border-border/60 overflow-hidden">
                  <div className="p-5 border-b border-border/60 flex items-center justify-between">
                    <h3 className="text-[0.875rem] text-foreground" style={{ fontWeight: 700 }}>Open Support Tickets</h3>
                    <button onClick={() => navigate("/admin/support")} className="text-[0.75rem] text-primary flex items-center gap-1" style={{ fontWeight: 600 }}>View All <ArrowUpRight className="w-3 h-3" /></button>
                  </div>
                  <div className="divide-y divide-border/40">
                    {adminSupportTickets.filter((t) => t.status !== "closed").slice(0, 4).map((t) => (
                      <div key={t.id} className="p-4 flex items-center justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <p className="text-[0.8125rem] text-foreground truncate" style={{ fontWeight: 500 }}>{t.subject}</p>
                          <p className="text-[0.6875rem] text-muted-foreground">{t.vendorName} - {t.vendorEmail}</p>
                        </div>
                        <StatusBadge status={supportStatusLabel(t.status)} />
                      </div>
                    ))}
                    {adminSupportTickets.filter((t) => t.status !== "closed").length === 0 && (
                      <div className="p-6 text-center text-[0.8125rem] text-muted-foreground">
                        No open tickets
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* ===== USER MANAGEMENT ===== */}
          {activeTab === "users" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
                <div className="relative flex-1 max-w-sm">
                  <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                  <input type="text" value={userSearch} onChange={(e) => setUserSearch(e.target.value)} placeholder="Search users..." className="w-full pl-10 pr-4 py-2.5 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none focus:border-primary/50 transition-all" />
                </div>
                <p className="text-[0.8125rem] text-muted-foreground">{filteredUsers.length} users</p>
              </div>
              <div className="bg-card rounded-xl border border-border/60 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-border/60">
                        {["User ID", "Name", "Email", "Phone", "City", "Joined", "Status"].map((h) => (
                          <th key={h} className="text-left px-5 py-3 text-[0.6875rem] text-muted-foreground uppercase tracking-wider" style={{ fontWeight: 600 }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {usersLoading ? (
                        <tr>
                          <td className="px-5 py-8 text-[0.8125rem] text-muted-foreground" colSpan={7}>
                            Loading customers...
                          </td>
                        </tr>
                      ) : filteredUsers.length === 0 ? (
                        <tr>
                          <td className="px-5 py-8 text-[0.8125rem] text-muted-foreground" colSpan={7}>
                            No customers found
                          </td>
                        </tr>
                      ) : (
                        filteredUsers.map((u) => (
                          <tr key={u.id} className="border-b border-border/40 last:border-0 hover:bg-secondary/30 transition-colors">
                            <td className="px-5 py-3.5 text-[0.8125rem] text-primary" style={{ fontWeight: 600 }}>
                              C{u.id.toString().padStart(4, "0")}
                            </td>
                            <td className="px-5 py-3.5 text-[0.8125rem] text-foreground" style={{ fontWeight: 500 }}>{u.name}</td>
                            <td className="px-5 py-3.5 text-[0.8125rem] text-muted-foreground">{u.email}</td>
                            <td className="px-5 py-3.5 text-[0.8125rem] text-muted-foreground">{u.phone}</td>
                            <td className="px-5 py-3.5 text-[0.8125rem] text-muted-foreground">{u.city}</td>
                            <td className="px-5 py-3.5 text-[0.8125rem] text-muted-foreground">{u.joined}</td>
                            <td className="px-5 py-3.5"><StatusBadge status={u.status} /></td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </motion.div>
          )}

          {/* ===== VENDOR MANAGEMENT ===== */}
          {activeTab === "vendors" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <div className="flex items-center gap-2 mb-6">
                {["all", "approved", "pending"].map((f) => (
                  <button key={f} onClick={() => setVendorFilter(f)} className={`px-3 py-2 rounded-lg text-[0.75rem] transition-all capitalize ${vendorFilter === f ? "bg-primary text-white" : "bg-secondary text-foreground hover:bg-secondary/80"}`} style={{ fontWeight: 500 }}>{f}</button>
                ))}
              </div>
              <div className="bg-card rounded-xl border border-border/60 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-border/60">
                        {["Vendor", "Owner", "Events", "Revenue", "Joined", "Status", "Actions"].map((h) => (
                          <th key={h} className="text-left px-5 py-3 text-[0.6875rem] text-muted-foreground uppercase tracking-wider" style={{ fontWeight: 600 }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {vendorsLoading ? (
                        <tr>
                          <td className="px-5 py-8 text-[0.8125rem] text-muted-foreground" colSpan={7}>
                            Loading vendors...
                          </td>
                        </tr>
                      ) : filteredVendors.length === 0 ? (
                        <tr>
                          <td className="px-5 py-8 text-[0.8125rem] text-muted-foreground" colSpan={7}>
                            No vendors found
                          </td>
                        </tr>
                      ) : (
                        filteredVendors.map((v) => (
                          <tr key={v.id} className="border-b border-border/40 last:border-0 hover:bg-secondary/30 transition-colors">
                            <td className="px-5 py-3.5">
                              <p className="text-[0.8125rem] text-foreground inline-flex items-center gap-1.5" style={{ fontWeight: 600 }}>
                                {v.name}
                                {v.badgeVerified === 1 ? (
                                  <span
                                    className="inline-flex items-center gap-1 rounded-full bg-green-500/10 text-green-600 border border-green-500/20 px-2 py-0.5 text-[0.625rem]"
                                    style={{ fontWeight: 700 }}
                                    title="Verified badge enabled"
                                  >
                                    <CheckCircle2 className="w-3 h-3" />
                                    Verified
                                  </span>
                                ) : null}
                              </p>
                              <p className="text-[0.6875rem] text-muted-foreground">{v.email}</p>
                            </td>
                            <td className="px-5 py-3.5 text-[0.8125rem] text-foreground">{v.owner}</td>
                            <td className="px-5 py-3.5 text-[0.8125rem] text-foreground" style={{ fontWeight: 600 }}>{v.events}</td>
                            <td className="px-5 py-3.5 text-[0.8125rem] text-foreground" style={{ fontWeight: 600 }}>
                              ₹{Number(v.revenue || 0).toLocaleString()}
                            </td>
                            <td className="px-5 py-3.5 text-[0.8125rem] text-muted-foreground">{v.joined}</td>
                            <td className="px-5 py-3.5"><StatusBadge status={vendorStatusLabel(v.verified)} /></td>
                            <td className="px-5 py-3.5">
                              <div className="flex gap-1.5">
                                <button
                                  onClick={() => updateVendorVerified(v, v.verified === 1 ? 0 : 1)}
                                  disabled={vendorActionKey === `verify-${v.id}-${v.verified === 1 ? 0 : 1}`}
                                  className={`px-2.5 py-1 rounded-md text-[0.6875rem] border transition-colors disabled:opacity-60 ${v.verified === 1
                                    ? "bg-amber-500/8 text-amber-600 border-amber-500/15 hover:bg-amber-500/15"
                                    : "bg-green-500/8 text-green-600 border-green-500/15 hover:bg-green-500/15"
                                    }`}
                                  style={{ fontWeight: 600 }}
                                >
                                  {v.verified === 1 ? "Set Pending" : "Approve"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void openKycModal(v)}
                                  disabled={kycModalLoading && kycModalVendor?.id === v.id}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[0.625rem] border border-violet-500/25 text-violet-700 hover:bg-violet-500/10 transition-colors disabled:opacity-60 whitespace-nowrap"
                                  style={{ fontWeight: 600 }}
                                  title="KYC Verification"
                                >
                                  <BadgeCheck className="w-3 h-3 shrink-0" />
                                  KYC
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateVendorBadgeVerified(
                                      v,
                                      v.badgeVerified === 1 ? 0 : 1,
                                    )
                                  }
                                  disabled={
                                    vendorActionKey ===
                                    `badge-${v.id}-${v.badgeVerified === 1 ? 0 : 1}`
                                  }
                                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[0.625rem] border transition-colors disabled:opacity-60 whitespace-nowrap ${v.badgeVerified === 1
                                    ? "border-amber-500/25 text-amber-700 hover:bg-amber-500/10"
                                    : "border-green-500/25 text-green-700 hover:bg-green-500/10"
                                    }`}
                                  style={{ fontWeight: 600 }}
                                  title="Toggle verified badge"
                                >
                                  <CheckCircle2 className="w-3 h-3 shrink-0" />
                                  {v.badgeVerified === 1 ? "Badge Off" : "Badge On"}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void loginAsVendor(v)}
                                  disabled={vendorActionKey === `login-as-${v.id}`}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[0.625rem] border border-primary/25 text-primary hover:bg-primary/10 transition-colors disabled:opacity-60 whitespace-nowrap"
                                  style={{ fontWeight: 600 }}
                                  title="Login as this vendor"
                                >
                                  <LogIn className="w-3 h-3 shrink-0" />
                                  Login
                                </button>
                                <button
                                  onClick={() => editVendor(v)}
                                  disabled={vendorActionKey === `edit-${v.id}`}
                                  className="p-2 rounded-md hover:bg-secondary transition-colors disabled:opacity-60"
                                  title="Edit Vendor"
                                >
                                  <Pencil className="w-3.5 h-3.5 text-muted-foreground" />
                                </button>
                                <button
                                  onClick={() => deleteVendor(v)}
                                  disabled={vendorActionKey === `delete-${v.id}`}
                                  className="p-2 rounded-md hover:bg-red-500/10 transition-colors disabled:opacity-60"
                                  title="Delete Vendor"
                                >
                                  <Trash2 className="w-3.5 h-3.5 text-red-500" />
                                </button>
                              </div>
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

          {/* ===== INQUIRIES ===== */}
          {activeTab === "inquiries" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <p className="text-[0.8125rem] text-muted-foreground mb-6">
                Event inquiries routed to admin (vendor must have Admin checked under Inquiry form).
              </p>
              <div className="bg-card rounded-xl border border-border/60 overflow-hidden">
                {adminInquiriesLoading ? (
                  <p className="text-[0.8125rem] text-muted-foreground p-8 text-center">
                    Loading inquiries...
                  </p>
                ) : adminInquiries.length === 0 ? (
                  <p className="text-[0.8125rem] text-muted-foreground p-8 text-center">
                    No inquiries yet.
                  </p>
                ) : (
                  <div className="divide-y divide-border/50">
                    {adminInquiries.map((inq) => (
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
                            onClick={() => openAdminInquiryReply(inq)}
                            className="px-3 py-1.5 bg-primary text-white rounded-md text-[0.75rem] hover:bg-primary/90 transition-colors"
                            style={{ fontWeight: 600 }}
                          >
                            Reply
                          </button>
                          <button
                            type="button"
                            onClick={() => openAdminInquiryHistory(inq)}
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
                                  setAdminInquiries((prev) =>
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
                          <button
                            type="button"
                            disabled={deletingInquiryId === inq.id}
                            onClick={async () => {
                              if (
                                !window.confirm(
                                  "Delete this inquiry? This cannot be undone.",
                                )
                              ) {
                                return;
                              }
                              setDeletingInquiryId(inq.id);
                              try {
                                await API.delete(`/event-inquiries/${inq.id}`);
                                setAdminInquiries((prev) =>
                                  prev.filter((r) => r.id !== inq.id),
                                );
                                toast.success("Inquiry deleted");
                              } catch (err: unknown) {
                                const ax = err as {
                                  response?: { data?: { message?: string } };
                                };
                                toast.error(
                                  ax.response?.data?.message ||
                                  "Could not delete inquiry",
                                );
                              } finally {
                                setDeletingInquiryId(null);
                              }
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-destructive/30 text-destructive text-[0.75rem] hover:bg-destructive/5 disabled:opacity-50"
                            style={{ fontWeight: 600 }}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            {deletingInquiryId === inq.id ? "Deleting…" : "Delete"}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <InquiryReplyPanel
                open={activeTab === "inquiries" && adminInquiryReplyOpen && !!adminSelectedInquiry}
                onClose={closeAdminInquiryReply}
                customerName={adminSelectedInquiry?.name ?? ""}
                eventTitle={adminSelectedInquiry?.eventTitle ?? ""}
                customerEmail={adminSelectedInquiry?.email}
                originalDescription={adminSelectedInquiry?.description ?? ""}
                subject={adminInquiryReplySubject}
                onSubjectChange={setAdminInquiryReplySubject}
                description={adminInquiryReplyDescription}
                onDescriptionChange={setAdminInquiryReplyDescription}
                onSend={() => void sendAdminInquiryReply()}
                sending={adminInquiryReplySending}
                senderLabel="Admin reply to customer"
              />

              <InquiryEmailHistoryPanel
                open={activeTab === "inquiries" && adminInquiryHistoryOpen && !!adminHistoryInquiry}
                onClose={closeAdminInquiryHistory}
                customerName={adminHistoryInquiry?.name ?? ""}
                eventTitle={adminHistoryInquiry?.eventTitle ?? ""}
                messages={adminInquiryHistoryMessages}
                loading={adminInquiryHistoryLoading}
              />
            </motion.div>
          )}

          {/* ===== BOOKINGS ===== */}
          {(activeTab === "bookings" || activeTab === "pending-bookings") && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <p className="text-[0.8125rem] text-muted-foreground">
                  {filteredAdminBookings.length} {activeTab === "pending-bookings" ? "pending bookings" : "bookings"} found
                </p>
                <div className="relative w-full sm:w-auto sm:min-w-[320px]">
                  <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={bookingSearch}
                    onChange={(e) => setBookingSearch(e.target.value)}
                    placeholder="Search by booking ID, event, customer..."
                    className="w-full pl-10 pr-4 py-2.5 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none focus:border-primary/50 transition-all"
                  />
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
                          "Event Date",
                          "Tickets",
                          "Gross",
                          "Coupon",
                          "Service charges",
                          "Net settlement",
                          "Payment",
                          "Booked On",
                          "Actions",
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
                      {bookingsLoading ? (
                        <tr>
                          <td className="px-5 py-8 text-[0.8125rem] text-muted-foreground" colSpan={12}>
                            Loading bookings...
                          </td>
                        </tr>
                      ) : filteredAdminBookings.length === 0 ? (
                        <tr>
                          <td className="px-5 py-8 text-[0.8125rem] text-muted-foreground" colSpan={12}>
                            No bookings found
                          </td>
                        </tr>
                      ) : (
                        filteredAdminBookings.map((booking) => (
                          <tr
                            key={booking.id}
                            className="border-b border-border/40 last:border-0 hover:bg-secondary/30 transition-colors"
                          >
                            <td className="px-5 py-3.5 text-[0.8125rem] text-primary" style={{ fontWeight: 600 }}>
                              {booking.bookingId}
                            </td>
                            <td className="px-5 py-3.5 text-[0.8125rem] text-foreground">{booking.eventTitle}</td>
                            <td className="px-5 py-3.5">
                              <p className="text-[0.8125rem] text-foreground" style={{ fontWeight: 600 }}>
                                {booking.customerName}
                              </p>
                              <p className="text-[0.6875rem] text-muted-foreground">
                                {booking.customerEmail}
                              </p>
                              <p className="text-[0.6875rem] text-muted-foreground">
                                {booking.customerPhone}
                              </p>
                            </td>
                            <td className="px-5 py-3.5 text-[0.8125rem] text-muted-foreground">
                              {booking.eventDate}
                            </td>
                            <td className="px-5 py-3.5 text-[0.8125rem] text-foreground" style={{ fontWeight: 600 }}>
                              {booking.tickets}
                            </td>
                            <td className="px-5 py-3.5 text-[0.8125rem] text-foreground" style={{ fontWeight: 600 }}>
                              ₹{Number(booking.amount || 0).toLocaleString()}
                            </td>
                            <td className="px-5 py-3.5 text-[0.8125rem]">
                              {booking.couponCode ? (
                                <div>
                                  <p className="font-mono text-primary" style={{ fontWeight: 600 }}>
                                    {booking.couponCode}
                                  </p>
                                  <p className="text-[0.6875rem] text-green-600 tabular-nums" style={{ fontWeight: 600 }}>
                                    −₹{Number(booking.couponDiscount || 0).toLocaleString()}
                                  </p>
                                </div>
                              ) : (
                                <span className="text-muted-foreground">—</span>
                              )}
                            </td>
                            <td className="px-5 py-3.5 text-[0.8125rem] text-foreground">
                              <span className="inline-flex items-center gap-1.5 tabular-nums" style={{ fontWeight: 600 }}>
                                ₹{Number(booking.serviceCharges || 0).toLocaleString()}
                                {booking.serviceChargePercent != null &&
                                  Number.isFinite(booking.serviceChargePercent) ? (
                                  <span
                                    className="inline-flex items-center justify-center text-muted-foreground"
                                    title={`Service charges ${booking.serviceChargePercent}% by category`}
                                  >
                                    <Info className="w-3.5 h-3.5" aria-hidden />
                                    <span className="sr-only">
                                      Service charges {booking.serviceChargePercent}% by category
                                    </span>
                                  </span>
                                ) : null}
                              </span>
                            </td>
                            <td className="px-5 py-3.5 text-[0.8125rem] text-emerald-700 tabular-nums" style={{ fontWeight: 700 }}>
                              ₹{Number(booking.netSettlement ?? booking.amount ?? 0).toLocaleString()}
                            </td>
                            <td className="px-5 py-3.5">
                              <StatusBadge status={String(booking.paymentStatus).toLowerCase() === "paid" ? "Approved" : "Pending"} />
                            </td>
                            <td className="px-5 py-3.5 text-[0.8125rem] text-muted-foreground">
                              {booking.createdAt}
                            </td>
                            <td className="px-5 py-3.5">
                              <button
                                type="button"
                                onClick={() => void deleteAdminBooking(booking)}
                                disabled={bookingActionKey === `delete-${booking.id}`}
                                className="px-2.5 py-1 border border-destructive/30 text-destructive rounded-md text-[0.6875rem] hover:bg-destructive/5 disabled:opacity-60"
                                style={{ fontWeight: 600 }}
                              >
                                {bookingActionKey === `delete-${booking.id}` ? "Deleting…" : "Delete"}
                              </button>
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

          {activeTab === "payment-transactions" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <p className="text-[0.8125rem] text-muted-foreground">
                  {filteredPaymentTransactions.length} payment transactions
                </p>
                <div className="relative w-full sm:w-auto sm:min-w-[320px]">
                  <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={paymentTransactionSearch}
                    onChange={(e) => setPaymentTransactionSearch(e.target.value)}
                    placeholder="Search transaction, order, booking..."
                    className="w-full pl-10 pr-4 py-2.5 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none focus:border-primary/50 transition-all"
                  />
                </div>
              </div>

              <div className="bg-card rounded-xl border border-border/60 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-border/60">
                        {[
                          "Transaction ID",
                          "Order ID",
                          "Booking ID",
                          "Event",
                          "Customer",
                          "Amount",
                          "Status",
                          "CCAvenue",
                          "Tracking / Bank Ref",
                          "Date",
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
                      {paymentTransactionsLoading ? (
                        <tr>
                          <td className="px-5 py-8 text-[0.8125rem] text-muted-foreground" colSpan={10}>
                            Loading transactions...
                          </td>
                        </tr>
                      ) : filteredPaymentTransactions.length === 0 ? (
                        <tr>
                          <td className="px-5 py-8 text-[0.8125rem] text-muted-foreground" colSpan={10}>
                            No payment transactions found
                          </td>
                        </tr>
                      ) : (
                        filteredPaymentTransactions.map((tx) => (
                          <tr
                            key={tx.id}
                            className="border-b border-border/40 last:border-0 hover:bg-secondary/30 transition-colors"
                          >
                            <td className="px-5 py-3.5 text-[0.75rem] font-mono text-primary" style={{ fontWeight: 600 }}>
                              {tx.transactionId}
                            </td>
                            <td className="px-5 py-3.5 text-[0.75rem] font-mono text-muted-foreground">
                              {tx.orderId}
                            </td>
                            <td className="px-5 py-3.5 text-[0.8125rem] text-foreground" style={{ fontWeight: 600 }}>
                              {tx.bookingId || "—"}
                            </td>
                            <td className="px-5 py-3.5 text-[0.8125rem] text-foreground">{tx.eventTitle}</td>
                            <td className="px-5 py-3.5">
                              <p className="text-[0.8125rem] text-foreground" style={{ fontWeight: 600 }}>
                                {tx.customerName}
                              </p>
                              <p className="text-[0.6875rem] text-muted-foreground">{tx.customerEmail}</p>
                            </td>
                            <td className="px-5 py-3.5 text-[0.8125rem] tabular-nums" style={{ fontWeight: 600 }}>
                              ₹{Number(tx.amount || 0).toLocaleString()}
                            </td>
                            <td className="px-5 py-3.5">
                              <StatusBadge
                                status={
                                  tx.paymentStatus === "success"
                                    ? "Approved"
                                    : tx.paymentStatus === "initiated"
                                      ? "Pending"
                                      : "Rejected"
                                }
                              />
                            </td>
                            <td className="px-5 py-3.5 text-[0.75rem] text-muted-foreground">
                              {tx.ccavenueStatus || "—"}
                            </td>
                            <td className="px-5 py-3.5 text-[0.75rem] font-mono text-muted-foreground">
                              {tx.trackingId || tx.bankRefNo || "—"}
                              {tx.failureMessage ? (
                                <p className="text-[0.625rem] text-red-600 mt-0.5 normal-case font-sans">
                                  {tx.failureMessage}
                                </p>
                              ) : null}
                            </td>
                            <td className="px-5 py-3.5 text-[0.75rem] text-muted-foreground">{tx.createdAt}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </motion.div>
          )}

          {/* ===== VENDOR PAYOUTS ===== */}
          {activeTab === "vendor-payouts" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
              {selectedPayoutVendorId != null ? (
                <>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={closeVendorPayoutDetail}
                      className="inline-flex items-center gap-1.5 text-[0.8125rem] text-muted-foreground hover:text-foreground"
                      style={{ fontWeight: 600 }}
                    >
                      <ArrowLeft className="w-4 h-4" /> Back to vendors
                    </button>
                    <button
                      type="button"
                      onClick={() => selectedPayoutVendorId != null && void loadVendorPayoutDetail(selectedPayoutVendorId)}
                      className="inline-flex items-center gap-1.5 text-[0.75rem] text-muted-foreground hover:text-foreground"
                    >
                      <RefreshCw className="w-3.5 h-3.5" /> Refresh
                    </button>
                  </div>

                  {vendorPayoutDetailLoading && !vendorPayoutDetail ? (
                    <div className="bg-card rounded-xl border border-border/60 px-5 py-10 text-[0.8125rem] text-muted-foreground">
                      Loading ledger…
                    </div>
                  ) : vendorPayoutDetail ? (
                    <>
                      <div className="bg-card rounded-xl border border-border/60 p-5">
                        <h3 className="text-[1.05rem] text-foreground" style={{ fontWeight: 700 }}>
                          {vendorPayoutDetail.name}
                        </h3>
                        <p className="text-[0.75rem] text-muted-foreground mt-0.5">
                          {vendorPayoutDetail.email}
                          {vendorPayoutDetail.phone ? ` · ${vendorPayoutDetail.phone}` : ""}
                          {" · "}{vendorPayoutDetail.bookingCount} paid bookings
                        </p>
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-4">
                          {[
                            { label: "Earnings", value: vendorPayoutDetail.totalEarningsFormatted, tone: "text-foreground" },
                            { label: "Pending payout", value: vendorPayoutDetail.pendingPayoutFormatted, tone: "text-amber-600" },
                            { label: "Completed paid", value: vendorPayoutDetail.completedPaidFormatted, tone: "text-green-600" },
                            { label: "Available", value: vendorPayoutDetail.availableBalanceFormatted, tone: "text-primary" },
                          ].map((card) => (
                            <div key={card.label} className="rounded-lg border border-border/60 bg-background px-3 py-3">
                              <p className="text-[0.6875rem] text-muted-foreground uppercase tracking-wider" style={{ fontWeight: 600 }}>
                                {card.label}
                              </p>
                              <p className={`text-[1rem] mt-1 ${card.tone}`} style={{ fontWeight: 700 }}>
                                {card.value}
                              </p>
                            </div>
                          ))}
                        </div>
                        <p className="text-[0.6875rem] text-muted-foreground mt-3">
                          Available = Earnings − Pending − Completed. Pending ko Complete dabao jab transfer ho jaye.
                        </p>
                      </div>

                      <div className="bg-card rounded-xl border border-border/60 p-5">
                        <h3 className="text-[0.875rem] text-foreground mb-1" style={{ fontWeight: 700 }}>
                          Create payout
                        </h3>
                        <p className="text-[0.75rem] text-muted-foreground mb-4">
                          Naya payout pehle Pending banega. Bank transfer ke baad neeche Complete karo.
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div>
                            <label className="text-[0.75rem] text-muted-foreground mb-1.5 block" style={{ fontWeight: 600 }}>Amount (₹)</label>
                            <input
                              type="number"
                              min={1}
                              value={payoutFormAmount}
                              onChange={(e) => setPayoutFormAmount(e.target.value)}
                              placeholder="e.g. 800"
                              className="w-full px-3 py-2.5 bg-background border border-border/60 rounded-lg text-[0.8125rem] outline-none"
                            />
                          </div>
                          <div>
                            <label className="text-[0.75rem] text-muted-foreground mb-1.5 block" style={{ fontWeight: 600 }}>Method</label>
                            <select
                              value={payoutFormMethod}
                              onChange={(e) => setPayoutFormMethod(e.target.value)}
                              className="w-full px-3 py-2.5 bg-background border border-border/60 rounded-lg text-[0.8125rem] outline-none"
                            >
                              <option>Bank Transfer</option>
                              <option>UPI</option>
                              <option>Cash</option>
                              <option>Other</option>
                            </select>
                          </div>
                          <div>
                            <label className="text-[0.75rem] text-muted-foreground mb-1.5 block" style={{ fontWeight: 600 }}>Notes</label>
                            <input
                              type="text"
                              value={payoutFormNotes}
                              onChange={(e) => setPayoutFormNotes(e.target.value)}
                              placeholder="Optional"
                              className="w-full px-3 py-2.5 bg-background border border-border/60 rounded-lg text-[0.8125rem] outline-none"
                            />
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={payoutCreating || vendorPayoutDetailLoading || vendorPayoutDetail.availableBalance < 1}
                          onClick={() => void createVendorPayout()}
                          className="mt-4 px-4 py-2.5 rounded-lg bg-primary text-primary-foreground text-[0.8125rem] disabled:opacity-60"
                          style={{ fontWeight: 600 }}
                        >
                          {payoutCreating ? "Creating…" : "Create as Pending"}
                        </button>
                      </div>

                      <div className="bg-card rounded-xl border border-border/60 overflow-hidden">
                        <div className="p-5 border-b border-border/60">
                          <h3 className="text-[0.875rem] text-foreground" style={{ fontWeight: 700 }}>Payout history</h3>
                          <p className="text-[0.75rem] text-muted-foreground">Yahan Pending → Complete / Cancel</p>
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full">
                            <thead>
                              <tr className="border-b border-border/60">
                                {["Payout ID", "Amount", "Method", "Date", "Status", "Actions"].map((h) => (
                                  <th key={h} className="text-left px-5 py-3 text-[0.6875rem] text-muted-foreground uppercase tracking-wider" style={{ fontWeight: 600 }}>{h}</th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {vendorPayoutDetailLoading ? (
                                <tr><td colSpan={6} className="px-5 py-8 text-[0.8125rem] text-muted-foreground">Loading…</td></tr>
                              ) : vendorPayoutDetailHistory.length === 0 ? (
                                <tr><td colSpan={6} className="px-5 py-8 text-[0.8125rem] text-muted-foreground">No payouts yet for this vendor</td></tr>
                              ) : (
                                vendorPayoutDetailHistory.map((p) => (
                                  <tr key={p.id} className="border-b border-border/40 last:border-0 hover:bg-secondary/30">
                                    <td className="px-5 py-3.5">
                                      <p className="text-[0.8125rem] text-primary" style={{ fontWeight: 600 }}>{p.payoutCode}</p>
                                      {p.notes ? <p className="text-[0.6875rem] text-muted-foreground">{p.notes}</p> : null}
                                    </td>
                                    <td className="px-5 py-3.5 text-[0.8125rem]" style={{ fontWeight: 600 }}>{p.amountFormatted}</td>
                                    <td className="px-5 py-3.5 text-[0.8125rem] text-muted-foreground">{p.method}</td>
                                    <td className="px-5 py-3.5 text-[0.8125rem] text-muted-foreground">{p.createdAtFormatted}</td>
                                    <td className="px-5 py-3.5">
                                      <StatusBadge
                                        status={
                                          p.status === "completed"
                                            ? "Approved"
                                            : p.status === "pending"
                                              ? "Pending"
                                              : "Rejected"
                                        }
                                      />
                                    </td>
                                    <td className="px-5 py-3.5">
                                      <div className="flex flex-wrap gap-1.5">
                                        {p.status !== "completed" && (
                                          <button
                                            type="button"
                                            disabled={payoutStatusBusyId === p.id}
                                            onClick={() => void updateVendorPayoutStatus(p.id, "completed")}
                                            className="px-2 py-1 rounded-md text-[0.6875rem] border border-green-500/20 text-green-700 hover:bg-green-500/10 disabled:opacity-50"
                                            style={{ fontWeight: 600 }}
                                          >
                                            Complete
                                          </button>
                                        )}
                                        {p.status === "completed" && (
                                          <button
                                            type="button"
                                            disabled={payoutStatusBusyId === p.id}
                                            onClick={() => void updateVendorPayoutStatus(p.id, "pending")}
                                            className="px-2 py-1 rounded-md text-[0.6875rem] border border-amber-500/20 text-amber-700 hover:bg-amber-500/10 disabled:opacity-50"
                                            style={{ fontWeight: 600 }}
                                          >
                                            Back to Pending
                                          </button>
                                        )}
                                        {p.status !== "cancelled" && (
                                          <button
                                            type="button"
                                            disabled={payoutStatusBusyId === p.id}
                                            onClick={() => void updateVendorPayoutStatus(p.id, "cancelled")}
                                            className="px-2 py-1 rounded-md text-[0.6875rem] border border-red-500/20 text-red-700 hover:bg-red-500/10 disabled:opacity-50"
                                            style={{ fontWeight: 600 }}
                                          >
                                            Cancel
                                          </button>
                                        )}
                                      </div>
                                    </td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      <div className="bg-card rounded-xl border border-border/60 overflow-hidden">
                        <div className="p-5 border-b border-border/60">
                          <h3 className="text-[0.875rem] text-foreground" style={{ fontWeight: 700 }}>Booking settlements (hisab)</h3>
                          <p className="text-[0.75rem] text-muted-foreground">Paid customer bookings that make vendor earnings</p>
                        </div>
                        <div className="overflow-x-auto">
                          <table className="w-full">
                            <thead>
                              <tr className="border-b border-border/60">
                                {["Booking", "Customer", "Event", "Tickets", "Gross", "Fee", "Net to vendor", "Date"].map((h) => (
                                  <th key={h} className="text-left px-5 py-3 text-[0.6875rem] text-muted-foreground uppercase tracking-wider" style={{ fontWeight: 600 }}>{h}</th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {vendorPayoutDetailLoading ? (
                                <tr><td colSpan={8} className="px-5 py-8 text-[0.8125rem] text-muted-foreground">Loading…</td></tr>
                              ) : vendorPayoutDetailBookings.length === 0 ? (
                                <tr><td colSpan={8} className="px-5 py-8 text-[0.8125rem] text-muted-foreground">No paid bookings yet</td></tr>
                              ) : (
                                vendorPayoutDetailBookings.map((b) => (
                                  <tr key={b.id} className="border-b border-border/40 last:border-0 hover:bg-secondary/30">
                                    <td className="px-5 py-3.5 text-[0.8125rem] text-primary" style={{ fontWeight: 600 }}>{b.bookingId}</td>
                                    <td className="px-5 py-3.5">
                                      <p className="text-[0.8125rem]" style={{ fontWeight: 600 }}>{b.customerName}</p>
                                      <p className="text-[0.6875rem] text-muted-foreground">{b.customerEmail || "—"}</p>
                                    </td>
                                    <td className="px-5 py-3.5 text-[0.8125rem]">{b.eventTitle}</td>
                                    <td className="px-5 py-3.5 text-[0.8125rem]">{b.tickets}</td>
                                    <td className="px-5 py-3.5 text-[0.8125rem]">{b.grossFormatted}</td>
                                    <td className="px-5 py-3.5 text-[0.8125rem] text-muted-foreground">{b.feesFormatted}</td>
                                    <td className="px-5 py-3.5 text-[0.8125rem] text-green-600" style={{ fontWeight: 600 }}>{b.netFormatted}</td>
                                    <td className="px-5 py-3.5 text-[0.8125rem] text-muted-foreground">{b.paidAtFormatted}</td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </>
                  ) : null}
                </>
              ) : (
                <div className="bg-card rounded-xl border border-border/60 overflow-hidden">
                  <div className="p-5 border-b border-border/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="text-[0.875rem] text-foreground" style={{ fontWeight: 700 }}>Vendor balances</h3>
                      <p className="text-[0.75rem] text-muted-foreground">Row pe click karo — andar full hisab-kitab khulega</p>
                    </div>
                    <div className="flex items-center gap-2 w-full sm:w-auto">
                      <div className="relative flex-1 sm:min-w-[260px]">
                        <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={vendorPayoutListSearch}
                          onChange={(e) => setVendorPayoutListSearch(e.target.value)}
                          placeholder="Search vendor..."
                          className="w-full pl-10 pr-4 py-2.5 bg-background border border-border/60 rounded-lg text-[0.8125rem] outline-none"
                        />
                      </div>
                      <button type="button" onClick={() => void loadVendorPayouts()} className="inline-flex items-center gap-1.5 text-[0.75rem] text-muted-foreground hover:text-foreground shrink-0">
                        <RefreshCw className="w-3.5 h-3.5" /> Refresh
                      </button>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-border/60">
                          {["Vendor", "Bookings", "Earnings", "Pending", "Completed", "Available", ""].map((h) => (
                            <th key={h || "act"} className="text-left px-5 py-3 text-[0.6875rem] text-muted-foreground uppercase tracking-wider" style={{ fontWeight: 600 }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {vendorPayoutsLoading ? (
                          <tr><td colSpan={7} className="px-5 py-8 text-[0.8125rem] text-muted-foreground">Loading…</td></tr>
                        ) : filteredVendorPayoutVendors.length === 0 ? (
                          <tr><td colSpan={7} className="px-5 py-8 text-[0.8125rem] text-muted-foreground">No vendors found</td></tr>
                        ) : (
                          filteredVendorPayoutVendors.map((v) => (
                            <tr
                              key={v.vendorUserId}
                              className="border-b border-border/40 last:border-0 hover:bg-secondary/30 cursor-pointer"
                              onClick={() => openVendorPayoutDetail(v.vendorUserId)}
                            >
                              <td className="px-5 py-3.5">
                                <p className="text-[0.8125rem] text-foreground" style={{ fontWeight: 600 }}>{v.name}</p>
                                <p className="text-[0.6875rem] text-muted-foreground">{v.email}</p>
                              </td>
                              <td className="px-5 py-3.5 text-[0.8125rem]">{v.bookingCount}</td>
                              <td className="px-5 py-3.5 text-[0.8125rem]" style={{ fontWeight: 600 }}>{v.totalEarningsFormatted}</td>
                              <td className="px-5 py-3.5 text-[0.8125rem] text-amber-600">{v.pendingPayoutFormatted}</td>
                              <td className="px-5 py-3.5 text-[0.8125rem] text-green-600">{v.completedPaidFormatted}</td>
                              <td className="px-5 py-3.5 text-[0.8125rem]" style={{ fontWeight: 600 }}>{v.availableBalanceFormatted}</td>
                              <td className="px-5 py-3.5">
                                <span className="inline-flex items-center gap-1 text-[0.75rem] text-primary" style={{ fontWeight: 600 }}>
                                  Open <ChevronRight className="w-3.5 h-3.5" />
                                </span>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {/* ===== EVENT CONTROL ===== */}
          {activeTab === "events" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <div className="flex items-center gap-3">
                  <p className="text-[0.8125rem] text-muted-foreground">
                    {filteredAdminEvents.length} events listed
                  </p>
                  <button
                    onClick={() => navigate("/admin/reviews")}
                    className="px-3 py-1.5 rounded-lg border border-primary/20 text-primary text-[0.75rem] hover:bg-primary/5 transition-colors"
                    style={{ fontWeight: 600 }}
                  >
                    All Reviews
                  </button>
                </div>
                <div className="relative w-full sm:w-auto sm:min-w-[320px]">
                  <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={eventSearch}
                    onChange={(e) => setEventSearch(e.target.value)}
                    placeholder="Search by title, category, vendor..."
                    className="w-full pl-10 pr-4 py-2.5 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none focus:border-primary/50 transition-all"
                  />
                </div>
              </div>

              {eventsLoading ? (
                <div className="text-center py-12 bg-card rounded-xl border border-border/60 text-[0.875rem] text-muted-foreground">
                  Loading events...
                </div>
              ) : filteredAdminEvents.length === 0 ? (
                <div className="text-center py-12 bg-card rounded-xl border border-border/60 text-[0.875rem] text-muted-foreground">
                  No events found.
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredAdminEvents.map((event) => (
                    <div
                      key={event.id}
                      className="bg-card rounded-xl border border-border/60 p-4 sm:p-5"
                    >
                      <div className="flex flex-col lg:flex-row gap-4 lg:items-center">
                        <div className="relative w-full lg:w-40 h-28 shrink-0">
                          <img
                            src={event.image}
                            alt={event.title}
                            loading="lazy"
                            className="w-full h-28 object-cover rounded-lg border border-border/40"
                          />
                          <div className="absolute top-2 right-2">
                            <StatusBadge status={statusForBadge(event.status)} />
                          </div>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <h4
                                className="text-[0.9375rem] text-foreground mb-1"
                                style={{ fontWeight: 700 }}
                              >
                                {event.title}
                              </h4>
                              <p className="text-[0.75rem] text-muted-foreground">
                                ID: {event.id} - {event.category}
                              </p>
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-2 text-[0.75rem] text-muted-foreground">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5" /> {event.location}
                            </span>
                            <span>
                              {event.date} {event.time !== "—" ? `at ${event.time}` : ""}
                            </span>
                            <span>Vendor: {event.vendor}</span>
                            <span>
                              Price: {event.price != null ? `₹${event.price.toLocaleString()}` : "On request"}
                            </span>
                            <span>
                              Rating: {Number.isFinite(event.rating) ? event.rating.toFixed(1) : "0.0"} / 5
                            </span>
                          </div>
                        </div>
                        <div className="flex flex-col gap-2 lg:w-64">
                          <div className="grid grid-cols-3 gap-2">
                            <button
                              onClick={() => toggleEventStatus(event)}
                              disabled={eventActionKey === `status-${event.id}`}
                              className={`text-[0.6875rem] py-2 rounded-lg border transition-colors ${event.status === "published"
                                ? "border-amber-500/25 text-amber-600 hover:bg-amber-500/5"
                                : "border-green-500/25 text-green-600 hover:bg-green-500/5"
                                } disabled:opacity-60`}
                              style={{ fontWeight: 600 }}
                            >
                              {eventActionKey === `status-${event.id}`
                                ? "Updating..."
                                : event.status === "published"
                                  ? "Unpublish"
                                  : "Publish"}
                            </button>
                            <button
                              onClick={() => goToEventEdit(event.id)}
                              className="flex items-center justify-center gap-1.5 text-[0.75rem] py-2 border border-border/60 rounded-lg hover:bg-secondary transition-colors"
                              style={{ fontWeight: 500 }}
                            >
                              <Pencil className="w-3.5 h-3.5" /> Edit
                            </button>
                            <button
                              onClick={() => handleDeleteAdminEvent(event.id)}
                              disabled={eventActionKey === `delete-${event.id}`}
                              className="flex items-center justify-center gap-1.5 text-[0.75rem] py-2 border border-destructive/20 text-destructive rounded-lg hover:bg-destructive/5 transition-colors disabled:opacity-60"
                              style={{ fontWeight: 500 }}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              {eventActionKey === `delete-${event.id}` ? "Deleting..." : "Delete"}
                            </button>
                          </div>
                          <button
                            onClick={() => toggleEventReviews(event.id)}
                            className="flex items-center justify-center gap-1.5 text-[0.75rem] py-2 border border-primary/20 text-primary rounded-lg hover:bg-primary/5 transition-colors"
                            style={{ fontWeight: 600 }}
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            {openEventReviewId === event.id ? "Hide Reviews" : "View Reviews"}
                          </button>
                          <div className="grid grid-cols-3 gap-1.5">
                            {(["featured", "trending", "popular"] as const).map((flag) => (
                              <button
                                key={flag}
                                onClick={() => toggleEventFlag(event, flag)}
                                disabled={eventActionKey === `${flag}-${event.id}`}
                                className={`text-[0.625rem] py-1.5 rounded-md border transition-colors disabled:opacity-60 ${event[flag]
                                  ? "border-primary/30 text-primary bg-primary/5"
                                  : "border-border/60 text-muted-foreground hover:bg-secondary"
                                  }`}
                                style={{ fontWeight: 700 }}
                              >
                                {flag.slice(0, 4).toUpperCase()}:{event[flag] ? "1" : "0"}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                      {openEventReviewId === event.id && (
                        <div className="mt-4 pt-4 border-t border-border/60">
                          <h5 className="text-[0.8125rem] text-foreground mb-3" style={{ fontWeight: 700 }}>
                            Customer Reviews
                          </h5>
                          {reviewsLoadingEventId === event.id ? (
                            <p className="text-[0.75rem] text-muted-foreground">Loading reviews...</p>
                          ) : (eventReviewsById[event.id] || []).length === 0 ? (
                            <p className="text-[0.75rem] text-muted-foreground">No reviews for this event yet.</p>
                          ) : (
                            <div className="space-y-2.5">
                              {(eventReviewsById[event.id] || []).map((review) => (
                                <div
                                  key={review.id}
                                  className="rounded-lg border border-border/40 bg-secondary/20 px-3 py-2.5"
                                >
                                  <div className="flex items-center justify-between gap-3 mb-1">
                                    <p className="text-[0.75rem] text-foreground" style={{ fontWeight: 600 }}>
                                      {review.customerName}
                                    </p>
                                    <p className="text-[0.6875rem] text-primary" style={{ fontWeight: 700 }}>
                                      {review.rating}/5
                                    </p>
                                  </div>
                                  <p className="text-[0.75rem] text-muted-foreground">{review.comment}</p>
                                  <p className="text-[0.625rem] text-muted-foreground mt-1">{review.date}</p>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          )}

          {/* ===== ALL REVIEWS ===== */}
          {activeTab === "reviews" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                <p className="text-[0.8125rem] text-muted-foreground">
                  {filteredAllReviews.length} reviews
                </p>
                <div className="relative w-full sm:w-auto sm:min-w-[340px]">
                  <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={reviewSearch}
                    onChange={(e) => setReviewSearch(e.target.value)}
                    placeholder="Search by customer, event, review..."
                    className="w-full pl-10 pr-4 py-2.5 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none focus:border-primary/50 transition-all"
                  />
                </div>
              </div>

              {allReviewsLoading ? (
                <div className="text-center py-12 bg-card rounded-xl border border-border/60 text-[0.875rem] text-muted-foreground">
                  Loading all reviews...
                </div>
              ) : filteredAllReviews.length === 0 ? (
                <div className="text-center py-12 bg-card rounded-xl border border-border/60 text-[0.875rem] text-muted-foreground">
                  No reviews found.
                </div>
              ) : (
                <div className="space-y-3.5">
                  {filteredAllReviews.map((review) => (
                    <div key={review.id} className="bg-card rounded-xl border border-border/60 p-4">
                      <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 mb-1.5">
                            <span className="text-[0.75rem] text-primary" style={{ fontWeight: 700 }}>
                              {review.rating}/5
                            </span>
                            <span className="text-[0.75rem] text-foreground" style={{ fontWeight: 600 }}>
                              {review.customerName}
                            </span>
                            <span className="text-[0.6875rem] text-muted-foreground">
                              ({review.customerEmail || "No email"})
                            </span>
                          </div>
                          <p className="text-[0.75rem] text-muted-foreground mb-1">
                            Event: <span className="text-foreground">{review.eventTitle}</span> (ID: {review.eventId})
                          </p>
                          <p className="text-[0.8125rem] text-foreground leading-relaxed">
                            {review.comment}
                          </p>
                          <p className="text-[0.6875rem] text-muted-foreground mt-1.5">
                            {review.date}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleEditReview(review)}
                            disabled={reviewActionKey === `edit-${review.id}`}
                            className="px-3 py-1.5 border border-border/60 rounded-lg text-[0.75rem] hover:bg-secondary transition-colors disabled:opacity-60"
                            style={{ fontWeight: 600 }}
                          >
                            {reviewActionKey === `edit-${review.id}` ? "Editing..." : "Edit"}
                          </button>
                          <button
                            onClick={() => handleDeleteReview(review)}
                            disabled={reviewActionKey === `delete-${review.id}`}
                            className="px-3 py-1.5 border border-destructive/20 text-destructive rounded-lg text-[0.75rem] hover:bg-destructive/5 transition-colors disabled:opacity-60"
                            style={{ fontWeight: 600 }}
                          >
                            {reviewActionKey === `delete-${review.id}` ? "Deleting..." : "Delete"}
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          )}

          {/* ===== CATEGORIES (DB + API) ===== */}
          {activeTab === "categories" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <AdminCategoriesPanel />
            </motion.div>
          )}

          {/* ===== CITIES ===== */}
          {activeTab === "cities" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <AdminCitiesPanel />
            </motion.div>
          )}

          {/* ===== BLOGS ===== */}
          {activeTab === "blogs" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              {showBlogEditor ? (
                <div className="bg-card rounded-xl border border-border/60 p-5">
                  <AdminBlogEditorPage embedded forcedBlogId={inlineBlogEditId} />
                </div>
              ) : (
                <div className="bg-card rounded-xl border border-border/60 overflow-hidden">
                  <div className="p-5 border-b border-border/60 flex items-center justify-between gap-3">
                    <div>
                      <h3 className="text-[0.95rem] text-foreground" style={{ fontWeight: 700 }}>
                        Blog Manager
                      </h3>
                      <p className="text-[0.75rem] text-muted-foreground mt-0.5">
                        Manage all blog posts from here
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigate("/admin/blogs/new")}
                      className="px-3.5 py-2 bg-primary text-white rounded-lg text-[0.75rem] hover:bg-primary/90 transition-colors"
                      style={{ fontWeight: 600 }}
                    >
                      Add Blog
                    </button>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-border/60">
                          {["Title", "Slug", "Status", "Created", "Actions"].map((h) => (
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
                        {blogsLoading ? (
                          <tr>
                            <td className="px-5 py-8 text-[0.8125rem] text-muted-foreground" colSpan={5}>
                              Loading blogs...
                            </td>
                          </tr>
                        ) : adminBlogs.length === 0 ? (
                          <tr>
                            <td className="px-5 py-8 text-[0.8125rem] text-muted-foreground" colSpan={5}>
                              No blogs found
                            </td>
                          </tr>
                        ) : (
                          adminBlogs.map((blog) => (
                            <tr key={blog.id} className="border-b border-border/40 last:border-0 hover:bg-secondary/30 transition-colors">
                              <td className="px-5 py-3.5 text-[0.8125rem] text-foreground" style={{ fontWeight: 600 }}>
                                {blog.title}
                              </td>
                              <td className="px-5 py-3.5 text-[0.75rem] text-muted-foreground">{blog.slug}</td>
                              <td className="px-5 py-3.5">
                                <StatusBadge status={blog.status === "active" ? "Active" : "Paused"} />
                              </td>
                              <td className="px-5 py-3.5 text-[0.8125rem] text-muted-foreground">{blog.createdAt}</td>
                              <td className="px-5 py-3.5">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <Link
                                    to={`/blog/${encodeURIComponent(blog.slug)}`}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="px-2.5 py-1 border border-primary/30 text-primary rounded-md text-[0.6875rem] hover:bg-primary/5 transition-colors"
                                    style={{ fontWeight: 600 }}
                                  >
                                    View
                                  </Link>
                                  <button
                                    type="button"
                                    onClick={() => navigate(`/admin/blogs/${blog.id}/edit`)}
                                    className="px-2.5 py-1 border border-border/60 rounded-md text-[0.6875rem] hover:bg-secondary transition-colors"
                                    style={{ fontWeight: 600 }}
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void removeBlog(blog.id)}
                                    disabled={blogActionKey === `delete-${blog.id}`}
                                    className="px-2.5 py-1 border border-red-500/20 text-red-600 rounded-md text-[0.6875rem] hover:bg-red-500/10 transition-colors disabled:opacity-60"
                                    style={{ fontWeight: 600 }}
                                  >
                                    {blogActionKey === `delete-${blog.id}` ? "Deleting..." : "Delete"}
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {/* ===== HOME OFFER CARDS (homepage) ===== */}
          {activeTab === "home-offers" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <div className="grid grid-cols-1 xl:grid-cols-[400px_1fr] gap-6">
                <div className="bg-card rounded-xl border border-border/60 p-5">
                  <h3 className="text-[0.9375rem] text-foreground mb-1" style={{ fontWeight: 700 }}>
                    {editingHomeOfferId ? "Edit offer card" : "Add offer card"}
                  </h3>
                  <p className="text-[0.75rem] text-muted-foreground mb-4">
                    Tag, title, description, button link and label. Style: dark (purple) or light (card).
                  </p>
                  <div className="space-y-3">
                    <div>
                      <label className="text-[0.6875rem] text-muted-foreground mb-1 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                        Tag
                      </label>
                      <input
                        type="text"
                        value={homeOfferForm.tag}
                        onChange={(e) => setHomeOfferForm((p) => ({ ...p, tag: e.target.value }))}
                        className="w-full px-3 py-2 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none focus:border-primary/50"
                        placeholder="LIMITED OFFER"
                      />
                    </div>
                    <div>
                      <label className="text-[0.6875rem] text-muted-foreground mb-1 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                        Title
                      </label>
                      <input
                        type="text"
                        value={homeOfferForm.title}
                        onChange={(e) => setHomeOfferForm((p) => ({ ...p, title: e.target.value }))}
                        className="w-full px-3 py-2 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none focus:border-primary/50"
                        placeholder="Flat 40% Off Water Parks"
                      />
                    </div>
                    <div>
                      <label className="text-[0.6875rem] text-muted-foreground mb-1 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                        Description
                      </label>
                      <textarea
                        value={homeOfferForm.description}
                        onChange={(e) => setHomeOfferForm((p) => ({ ...p, description: e.target.value }))}
                        className="w-full px-3 py-2 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none focus:border-primary/50 min-h-[72px]"
                        placeholder="Short line under the title"
                      />
                    </div>
                    <div>
                      <label className="text-[0.6875rem] text-muted-foreground mb-1 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                        Link URL
                      </label>
                      <input
                        type="text"
                        value={homeOfferForm.link_url}
                        onChange={(e) => setHomeOfferForm((p) => ({ ...p, link_url: e.target.value }))}
                        className="w-full px-3 py-2 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none focus:border-primary/50 font-mono"
                        placeholder="/offers or https://..."
                      />
                    </div>
                    <div>
                      <label className="text-[0.6875rem] text-muted-foreground mb-1 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                        Button text
                      </label>
                      <input
                        type="text"
                        value={homeOfferForm.cta_label}
                        onChange={(e) => setHomeOfferForm((p) => ({ ...p, cta_label: e.target.value }))}
                        className="w-full px-3 py-2 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none focus:border-primary/50"
                        placeholder="View Offers"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="text-[0.6875rem] text-muted-foreground mb-1 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                          Style
                        </label>
                        <select
                          value={homeOfferForm.variant}
                          onChange={(e) =>
                            setHomeOfferForm((p) => ({
                              ...p,
                              variant: e.target.value === "light" ? "light" : "dark",
                            }))
                          }
                          className="w-full px-3 py-2 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none"
                        >
                          <option value="dark">Dark (gradient)</option>
                          <option value="light">Light (border card)</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-[0.6875rem] text-muted-foreground mb-1 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                          Sort order
                        </label>
                        <input
                          type="number"
                          value={homeOfferForm.sort_order}
                          onChange={(e) => setHomeOfferForm((p) => ({ ...p, sort_order: e.target.value }))}
                          className="w-full px-3 py-2 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none"
                        />
                      </div>
                    </div>
                    <label className="flex items-center gap-2 text-[0.8125rem] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={homeOfferForm.is_active}
                        onChange={(e) => setHomeOfferForm((p) => ({ ...p, is_active: e.target.checked }))}
                        className="rounded border-border"
                      />
                      Active (show on homepage)
                    </label>
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={saveHomeOffer}
                        disabled={
                          homeOfferActionKey === "save-new" ||
                          (editingHomeOfferId != null && homeOfferActionKey === `save-${editingHomeOfferId}`)
                        }
                        className="px-4 py-2 bg-primary text-white rounded-lg text-[0.75rem] hover:bg-primary/90 disabled:opacity-60"
                        style={{ fontWeight: 600 }}
                      >
                        {editingHomeOfferId ? "Update" : "Create"}
                      </button>
                      {editingHomeOfferId != null && (
                        <button
                          type="button"
                          onClick={resetHomeOfferForm}
                          className="px-4 py-2 border border-border/60 rounded-lg text-[0.75rem] hover:bg-secondary"
                          style={{ fontWeight: 600 }}
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                </div>
                <div className="bg-card rounded-xl border border-border/60 overflow-hidden">
                  <div className="p-4 border-b border-border/60 flex items-center justify-between">
                    <span className="text-[0.8125rem] text-muted-foreground">{homeOffersAdmin.length} cards</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-border/60">
                          {["Order", "Tag", "Title", "Link", "Style", "Active", "Actions"].map((h) => (
                            <th
                              key={h}
                              className="text-left px-4 py-2.5 text-[0.6875rem] text-muted-foreground uppercase tracking-wider"
                              style={{ fontWeight: 600 }}
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {homeOffersLoading ? (
                          <tr>
                            <td className="px-4 py-6 text-[0.8125rem] text-muted-foreground" colSpan={7}>
                              Loading…
                            </td>
                          </tr>
                        ) : homeOffersAdmin.length === 0 ? (
                          <tr>
                            <td className="px-4 py-6 text-[0.8125rem] text-muted-foreground" colSpan={7}>
                              No offer cards yet.
                            </td>
                          </tr>
                        ) : (
                          homeOffersAdmin.map((o) => (
                            <tr key={o.id} className="border-b border-border/40 last:border-0 hover:bg-secondary/30">
                              <td className="px-4 py-2.5 text-[0.8125rem]">{o.sort_order}</td>
                              <td className="px-4 py-2.5 text-[0.75rem] text-muted-foreground max-w-[100px] truncate">{o.tag}</td>
                              <td className="px-4 py-2.5 text-[0.8125rem]" style={{ fontWeight: 600 }}>
                                {o.title}
                              </td>
                              <td className="px-4 py-2.5 text-[0.6875rem] font-mono text-muted-foreground max-w-[140px] truncate">
                                {o.link_url}
                              </td>
                              <td className="px-4 py-2.5 text-[0.75rem]">{o.variant}</td>
                              <td className="px-4 py-2.5 text-[0.75rem]">{o.is_active ? "Yes" : "No"}</td>
                              <td className="px-4 py-2.5">
                                <div className="flex gap-2 flex-wrap">
                                  <button
                                    type="button"
                                    onClick={() => startEditHomeOffer(o)}
                                    className="px-2 py-1 border border-border rounded-md text-[0.6875rem] hover:bg-secondary"
                                    style={{ fontWeight: 600 }}
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => deleteHomeOfferRow(o.id)}
                                    disabled={homeOfferActionKey === `delete-${o.id}`}
                                    className="px-2 py-1 border border-destructive/30 text-destructive rounded-md text-[0.6875rem] hover:bg-destructive/5 disabled:opacity-60"
                                    style={{ fontWeight: 600 }}
                                  >
                                    {homeOfferActionKey === `delete-${o.id}` ? "…" : "Delete"}
                                  </button>
                                </div>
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

          {/* ===== HOME BANNER (homepage hero) ===== */}
          {activeTab === "home-banner" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <div className="grid grid-cols-1 xl:grid-cols-[400px_1fr] gap-6">
                <div className="bg-card rounded-xl border border-border/60 p-5">
                  <h3 className="text-[0.9375rem] text-foreground mb-1" style={{ fontWeight: 700 }}>
                    {editingHomeBannerId ? "Edit banner slide" : "Add banner slide"}
                  </h3>
                  <p className="text-[0.75rem] text-muted-foreground mb-4">
                    Upload one or more images. Multiple active banners slide smoothly on the homepage hero.
                  </p>
                  <div className="space-y-3">
                    <div>
                      <label className="text-[0.6875rem] text-muted-foreground mb-1 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                        Banner image *
                      </label>
                      {homeBannerForm.image_url ? (
                        <div className="mb-2 rounded-lg overflow-hidden border border-border/60 aspect-[16/7]">
                          <img
                            src={
                              homeBannerForm.image_url.startsWith("http")
                                ? homeBannerForm.image_url
                                : `${getApiOrigin()}${homeBannerForm.image_url}`
                            }
                            alt={homeBannerForm.alt_text || "Banner preview"}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      ) : null}
                      <label className="inline-flex items-center gap-2 px-3 py-2 border border-border/60 rounded-lg text-[0.8125rem] cursor-pointer hover:bg-secondary transition-colors">
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={handleHomeBannerImageUpload}
                          disabled={homeBannerImageUploading}
                        />
                        {homeBannerImageUploading ? "Uploading…" : "Upload image"}
                      </label>
                    </div>
                    <div>
                      <label className="text-[0.6875rem] text-muted-foreground mb-1 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                        Alt text
                      </label>
                      <input
                        type="text"
                        value={homeBannerForm.alt_text}
                        onChange={(e) => setHomeBannerForm((p) => ({ ...p, alt_text: e.target.value }))}
                        className="w-full px-3 py-2 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none focus:border-primary/50"
                        placeholder="Describe the image for accessibility"
                      />
                    </div>
                    <div>
                      <label className="text-[0.6875rem] text-muted-foreground mb-1 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                        Title
                      </label>
                      <input
                        type="text"
                        value={homeBannerForm.title}
                        onChange={(e) => setHomeBannerForm((p) => ({ ...p, title: e.target.value }))}
                        className="w-full px-3 py-2 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none focus:border-primary/50"
                        placeholder="Optional hero title (leave empty for default)"
                      />
                    </div>
                    <div>
                      <label className="text-[0.6875rem] text-muted-foreground mb-1 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                        Description
                      </label>
                      <textarea
                        value={homeBannerForm.description}
                        onChange={(e) => setHomeBannerForm((p) => ({ ...p, description: e.target.value }))}
                        className="w-full px-3 py-2 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none focus:border-primary/50 min-h-[72px]"
                        placeholder="Optional hero subtitle"
                      />
                    </div>
                    <div>
                      <label className="text-[0.6875rem] text-muted-foreground mb-1 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                        Sort order
                      </label>
                      <input
                        type="number"
                        value={homeBannerForm.sort_order}
                        onChange={(e) => setHomeBannerForm((p) => ({ ...p, sort_order: e.target.value }))}
                        className="w-full px-3 py-2 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none"
                      />
                    </div>
                    <label className="flex items-center gap-2 text-[0.8125rem] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={homeBannerForm.is_active}
                        onChange={(e) => setHomeBannerForm((p) => ({ ...p, is_active: e.target.checked }))}
                        className="rounded border-border"
                      />
                      Active (show on homepage)
                    </label>
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={saveHomeBanner}
                        disabled={
                          homeBannerActionKey === "save-new" ||
                          (editingHomeBannerId != null && homeBannerActionKey === `save-${editingHomeBannerId}`)
                        }
                        className="px-4 py-2 bg-primary text-white rounded-lg text-[0.75rem] hover:bg-primary/90 disabled:opacity-60"
                        style={{ fontWeight: 600 }}
                      >
                        {editingHomeBannerId ? "Update" : "Create"}
                      </button>
                      {editingHomeBannerId != null && (
                        <button
                          type="button"
                          onClick={resetHomeBannerForm}
                          className="px-4 py-2 border border-border/60 rounded-lg text-[0.75rem] hover:bg-secondary"
                          style={{ fontWeight: 600 }}
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                </div>
                <div className="bg-card rounded-xl border border-border/60 overflow-hidden">
                  <div className="p-4 border-b border-border/60 flex items-center justify-between">
                    <span className="text-[0.8125rem] text-muted-foreground">{homeBannersAdmin.length} banner slides</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-border/60">
                          {["Preview", "Order", "Title", "Alt", "Active", "Actions"].map((h) => (
                            <th
                              key={h}
                              className="text-left px-4 py-2.5 text-[0.6875rem] text-muted-foreground uppercase tracking-wider"
                              style={{ fontWeight: 600 }}
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {homeBannersLoading ? (
                          <tr>
                            <td className="px-4 py-6 text-[0.8125rem] text-muted-foreground" colSpan={6}>
                              Loading…
                            </td>
                          </tr>
                        ) : homeBannersAdmin.length === 0 ? (
                          <tr>
                            <td className="px-4 py-6 text-[0.8125rem] text-muted-foreground" colSpan={6}>
                              No banner slides yet. Default homepage images will be used.
                            </td>
                          </tr>
                        ) : (
                          homeBannersAdmin.map((b) => (
                            <tr key={b.id} className="border-b border-border/40 last:border-0 hover:bg-secondary/30">
                              <td className="px-4 py-2.5">
                                {b.image_url ? (
                                  <img
                                    src={
                                      b.image_url.startsWith("http")
                                        ? b.image_url
                                        : `${getApiOrigin()}${b.image_url}`
                                    }
                                    alt={b.alt_text || b.title || "Banner"}
                                    className="w-20 h-12 rounded-md object-cover border border-border/60"
                                  />
                                ) : (
                                  "—"
                                )}
                              </td>
                              <td className="px-4 py-2.5 text-[0.8125rem]">{b.sort_order}</td>
                              <td className="px-4 py-2.5 text-[0.8125rem] max-w-[140px] truncate" style={{ fontWeight: 600 }}>
                                {b.title || "—"}
                              </td>
                              <td className="px-4 py-2.5 text-[0.75rem] text-muted-foreground max-w-[120px] truncate">
                                {b.alt_text || "—"}
                              </td>
                              <td className="px-4 py-2.5 text-[0.75rem]">{b.is_active ? "Yes" : "No"}</td>
                              <td className="px-4 py-2.5">
                                <div className="flex gap-2 flex-wrap">
                                  <button
                                    type="button"
                                    onClick={() => startEditHomeBanner(b)}
                                    className="px-2 py-1 border border-border rounded-md text-[0.6875rem] hover:bg-secondary"
                                    style={{ fontWeight: 600 }}
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => deleteHomeBannerRow(b.id)}
                                    disabled={homeBannerActionKey === `delete-${b.id}`}
                                    className="px-2 py-1 border border-destructive/30 text-destructive rounded-md text-[0.6875rem] hover:bg-destructive/5 disabled:opacity-60"
                                    style={{ fontWeight: 600 }}
                                  >
                                    {homeBannerActionKey === `delete-${b.id}` ? "…" : "Delete"}
                                  </button>
                                </div>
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

          {/* ===== YOUTUBE UPLOAD (admin CRUD) ===== */}
          {activeTab === "youtube-uploads" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <div className="grid grid-cols-1 xl:grid-cols-[400px_1fr] gap-6">
                <div className="bg-card rounded-xl border border-border/60 p-5">
                  <h3 className="text-[0.9375rem] text-foreground mb-1" style={{ fontWeight: 700 }}>
                    {editingYoutubeUploadId ? "Edit YouTube entry" : "Add YouTube entry"}
                  </h3>
                  <p className="text-[0.75rem] text-muted-foreground mb-4">
                    Title, description, and full YouTube URL (watch or youtu.be link).
                  </p>
                  <div className="space-y-3">
                    <div>
                      <label
                        className="text-[0.6875rem] text-muted-foreground mb-1 block uppercase tracking-wider"
                        style={{ fontWeight: 600 }}
                      >
                        Title
                      </label>
                      <input
                        type="text"
                        value={youtubeUploadForm.title}
                        onChange={(e) =>
                          setYoutubeUploadForm((p) => ({ ...p, title: e.target.value }))
                        }
                        className="w-full px-3 py-2 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none focus:border-primary/50"
                        placeholder="Video title"
                      />
                    </div>
                    <div>
                      <label
                        className="text-[0.6875rem] text-muted-foreground mb-1 block uppercase tracking-wider"
                        style={{ fontWeight: 600 }}
                      >
                        Description
                      </label>
                      <textarea
                        value={youtubeUploadForm.description}
                        onChange={(e) =>
                          setYoutubeUploadForm((p) => ({ ...p, description: e.target.value }))
                        }
                        className="w-full px-3 py-2 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none focus:border-primary/50 min-h-[72px]"
                        placeholder="Optional notes"
                      />
                    </div>
                    <div>
                      <label
                        className="text-[0.6875rem] text-muted-foreground mb-1 block uppercase tracking-wider"
                        style={{ fontWeight: 600 }}
                      >
                        YouTube video link
                      </label>
                      <input
                        type="text"
                        value={youtubeUploadForm.youtube_video_link}
                        onChange={(e) =>
                          setYoutubeUploadForm((p) => ({
                            ...p,
                            youtube_video_link: e.target.value,
                          }))
                        }
                        className="w-full px-3 py-2 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none focus:border-primary/50 font-mono"
                        placeholder="https://www.youtube.com/watch?v=..."
                      />
                    </div>
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => void saveYoutubeUpload()}
                        disabled={
                          youtubeUploadActionKey === "save-new" ||
                          (editingYoutubeUploadId != null &&
                            youtubeUploadActionKey === `save-${editingYoutubeUploadId}`)
                        }
                        className="px-4 py-2 bg-primary text-white rounded-lg text-[0.75rem] hover:bg-primary/90 disabled:opacity-60"
                        style={{ fontWeight: 600 }}
                      >
                        {editingYoutubeUploadId ? "Update" : "Create"}
                      </button>
                      {editingYoutubeUploadId != null && (
                        <button
                          type="button"
                          onClick={resetYoutubeUploadForm}
                          className="px-4 py-2 border border-border/60 rounded-lg text-[0.75rem] hover:bg-secondary"
                          style={{ fontWeight: 600 }}
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                </div>
                <div className="bg-card rounded-xl border border-border/60 overflow-hidden">
                  <div className="p-4 border-b border-border/60 flex items-center justify-between">
                    <span className="text-[0.8125rem] text-muted-foreground">
                      {youtubeUploadsAdmin.length} entries
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-border/60">
                          {["Title", "Description", "Link", "Actions"].map((h) => (
                            <th
                              key={h}
                              className="text-left px-4 py-2.5 text-[0.6875rem] text-muted-foreground uppercase tracking-wider"
                              style={{ fontWeight: 600 }}
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {youtubeUploadsLoading ? (
                          <tr>
                            <td
                              className="px-4 py-6 text-[0.8125rem] text-muted-foreground"
                              colSpan={4}
                            >
                              Loading…
                            </td>
                          </tr>
                        ) : youtubeUploadsAdmin.length === 0 ? (
                          <tr>
                            <td
                              className="px-4 py-6 text-[0.8125rem] text-muted-foreground"
                              colSpan={4}
                            >
                              No entries yet.
                            </td>
                          </tr>
                        ) : (
                          youtubeUploadsAdmin.map((u) => (
                            <tr
                              key={u.id}
                              className="border-b border-border/40 last:border-0 hover:bg-secondary/30"
                            >
                              <td className="px-4 py-2.5 text-[0.8125rem]" style={{ fontWeight: 600 }}>
                                {u.title}
                              </td>
                              <td className="px-4 py-2.5 text-[0.75rem] text-muted-foreground max-w-[200px] truncate">
                                {u.description || "—"}
                              </td>
                              <td className="px-4 py-2.5 text-[0.6875rem] font-mono text-muted-foreground max-w-[180px] truncate">
                                {u.youtube_video_link}
                              </td>
                              <td className="px-4 py-2.5">
                                <div className="flex gap-2 flex-wrap">
                                  <button
                                    type="button"
                                    onClick={() => startEditYoutubeUpload(u)}
                                    className="px-2 py-1 border border-border rounded-md text-[0.6875rem] hover:bg-secondary"
                                    style={{ fontWeight: 600 }}
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void deleteYoutubeUploadRow(u.id)}
                                    disabled={youtubeUploadActionKey === `delete-${u.id}`}
                                    className="px-2 py-1 border border-destructive/30 text-destructive rounded-md text-[0.6875rem] hover:bg-destructive/5 disabled:opacity-60"
                                    style={{ fontWeight: 600 }}
                                  >
                                    {youtubeUploadActionKey === `delete-${u.id}` ? "…" : "Delete"}
                                  </button>
                                </div>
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

          {/* ===== PAGE BUILDER ===== */}
          {activeTab === "page-builder" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <div className="grid grid-cols-1 xl:grid-cols-[420px_1fr] gap-6">
                <div className="bg-card rounded-xl border border-border/60 p-5">
                  <h3 className="text-[0.9375rem] text-foreground mb-4" style={{ fontWeight: 700 }}>
                    {editingCmsPageId ? "Edit Page" : "Create New Page"}
                  </h3>
                  <div className="space-y-4">
                    <div>
                      <label className="text-[0.6875rem] text-muted-foreground mb-1.5 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                        Title
                      </label>
                      <input
                        type="text"
                        value={cmsForm.title}
                        onChange={(e) => setCmsForm((prev) => ({ ...prev, title: e.target.value }))}
                        className="w-full px-3 py-2.5 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none focus:border-primary/50 transition-all"
                        placeholder="Terms & Conditions"
                      />
                    </div>
                    <div>
                      <label className="text-[0.6875rem] text-muted-foreground mb-1.5 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                        Slug
                      </label>
                      <input
                        type="text"
                        value={cmsForm.slug}
                        onChange={(e) => setCmsForm((prev) => ({ ...prev, slug: e.target.value }))}
                        className="w-full px-3 py-2.5 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none focus:border-primary/50 transition-all"
                        placeholder="terms-and-conditions"
                      />
                    </div>
                    <div>
                      <label className="text-[0.6875rem] text-muted-foreground mb-1.5 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                        Meta Title
                      </label>
                      <input
                        type="text"
                        value={cmsForm.metaTitle}
                        onChange={(e) => setCmsForm((prev) => ({ ...prev, metaTitle: e.target.value }))}
                        className="w-full px-3 py-2.5 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none focus:border-primary/50 transition-all"
                        placeholder="SEO title"
                      />
                    </div>
                    <div>
                      <label className="text-[0.6875rem] text-muted-foreground mb-1.5 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                        Meta Description
                      </label>
                      <textarea
                        value={cmsForm.metaDesc}
                        onChange={(e) => setCmsForm((prev) => ({ ...prev, metaDesc: e.target.value }))}
                        className="w-full px-3 py-2.5 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none focus:border-primary/50 transition-all min-h-[76px]"
                        placeholder="SEO description"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="text-[0.6875rem] text-muted-foreground mb-1.5 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                          Meta Keywords
                        </label>
                        <input
                          type="text"
                          value={cmsForm.metaKeywords}
                          onChange={(e) => setCmsForm((prev) => ({ ...prev, metaKeywords: e.target.value }))}
                          className="w-full px-3 py-2.5 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none focus:border-primary/50 transition-all"
                          placeholder="keyword1, keyword2"
                        />
                      </div>
                      <div>
                        <label className="text-[0.6875rem] text-muted-foreground mb-1.5 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                          Meta Author
                        </label>
                        <input
                          type="text"
                          value={cmsForm.metaAuthor}
                          onChange={(e) => setCmsForm((prev) => ({ ...prev, metaAuthor: e.target.value }))}
                          className="w-full px-3 py-2.5 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none focus:border-primary/50 transition-all"
                          placeholder="Author name"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-[0.6875rem] text-muted-foreground mb-1.5 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                        HTML Content
                      </label>
                      <textarea
                        value={cmsForm.htmlContent}
                        onChange={(e) => setCmsForm((prev) => ({ ...prev, htmlContent: e.target.value }))}
                        className="w-full px-3 py-2.5 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none focus:border-primary/50 transition-all min-h-[160px] font-mono"
                        placeholder="<h1>Terms</h1><p>Your html content...</p>"
                      />
                    </div>
                    <div>
                      <label className="text-[0.6875rem] text-muted-foreground mb-1.5 block uppercase tracking-wider" style={{ fontWeight: 600 }}>
                        Status
                      </label>
                      <select
                        value={cmsForm.status}
                        onChange={(e) =>
                          setCmsForm((prev) => ({
                            ...prev,
                            status: e.target.value === "inactive" ? "inactive" : "active",
                          }))
                        }
                        className="w-full px-3 py-2.5 bg-card border border-border/60 rounded-lg text-[0.8125rem] outline-none focus:border-primary/50 transition-all"
                      >
                        <option value="active">Active</option>
                        <option value="inactive">Inactive</option>
                      </select>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={saveCmsPage}
                        disabled={cmsActionKey === "save-new" || (editingCmsPageId != null && cmsActionKey === `save-${editingCmsPageId}`)}
                        className="px-4 py-2.5 bg-primary text-white rounded-lg text-[0.75rem] hover:bg-primary/90 transition-colors disabled:opacity-60"
                        style={{ fontWeight: 600 }}
                      >
                        {editingCmsPageId ? "Update Page" : "Create Page"}
                      </button>
                      {editingCmsPageId != null && (
                        <button
                          type="button"
                          onClick={resetCmsForm}
                          className="px-4 py-2.5 border border-border/60 rounded-lg text-[0.75rem] hover:bg-secondary transition-colors"
                          style={{ fontWeight: 600 }}
                        >
                          Cancel Edit
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="bg-card rounded-xl border border-border/60 overflow-hidden">
                  <div className="p-5 border-b border-border/60 flex items-center justify-between">
                    <h3 className="text-[0.875rem] text-foreground" style={{ fontWeight: 700 }}>
                      Created Pages
                    </h3>
                    <span className="text-[0.75rem] text-muted-foreground">{cmsPages.length} pages</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-border/60">
                          {["Title", "Slug URL", "Status", "Created", "Actions"].map((h) => (
                            <th key={h} className="text-left px-5 py-3 text-[0.6875rem] text-muted-foreground uppercase tracking-wider" style={{ fontWeight: 600 }}>
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {cmsLoading ? (
                          <tr>
                            <td className="px-5 py-8 text-[0.8125rem] text-muted-foreground" colSpan={5}>
                              Loading pages...
                            </td>
                          </tr>
                        ) : cmsPages.length === 0 ? (
                          <tr>
                            <td className="px-5 py-8 text-[0.8125rem] text-muted-foreground" colSpan={5}>
                              No pages yet
                            </td>
                          </tr>
                        ) : (
                          cmsPages.map((p) => (
                            <tr key={p.id} className="border-b border-border/40 last:border-0 hover:bg-secondary/30 transition-colors">
                              <td className="px-5 py-3.5 text-[0.8125rem] text-foreground" style={{ fontWeight: 600 }}>
                                {p.title}
                              </td>
                              <td className="px-5 py-3.5 text-[0.75rem] text-primary">
                                <a href={`/${encodeURIComponent(p.slug)}`} target="_blank" rel="noreferrer">
                                  /{p.slug}
                                </a>
                              </td>
                              <td className="px-5 py-3.5">
                                <StatusBadge status={p.status === "active" ? "Active" : "Paused"} />
                              </td>
                              <td className="px-5 py-3.5 text-[0.8125rem] text-muted-foreground">{p.createdAt}</td>
                              <td className="px-5 py-3.5">
                                <div className="flex gap-2">
                                  <button
                                    type="button"
                                    onClick={() => editCmsPage(p)}
                                    className="px-2.5 py-1 border border-border/60 rounded-md text-[0.6875rem] hover:bg-secondary transition-colors"
                                    style={{ fontWeight: 600 }}
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => void removeCmsPage(p.id)}
                                    disabled={cmsActionKey === `delete-${p.id}`}
                                    className="px-2.5 py-1 border border-red-500/20 text-red-600 rounded-md text-[0.6875rem] hover:bg-red-500/10 transition-colors disabled:opacity-60"
                                    style={{ fontWeight: 600 }}
                                  >
                                    {cmsActionKey === `delete-${p.id}` ? "Deleting..." : "Delete"}
                                  </button>
                                </div>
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

          {/* ===== MEDIA LIBRARY ===== */}
          {activeTab === "media" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <AdminMediaLibrary />
            </motion.div>
          )}

          {activeTab === "footer-settings" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <AdminFooterSettingsPanel />
            </motion.div>
          )}

          {activeTab === "offers-page" && <AdminOffersPagePanel />}

          {activeTab === "coupon-codes" && (
            <AdminCouponsPanel />
          )}

          {activeTab === "site-settings" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="max-w-4xl">
              <p className="text-[0.8125rem] text-muted-foreground mb-6 leading-relaxed">
                Pehle <strong className="text-foreground">do</strong> boxes dono asli{" "}
                <code className="text-xs bg-secondary px-1 rounded">&lt;head&gt;</code> mein jaate hain (koi body div nahi).
                Teesra <code className="text-xs bg-secondary px-1 rounded">&lt;body&gt;</code> ke bilkul end par,{" "}
                <strong className="text-foreground">bina kisi wrapper div</strong> ke — seedha{" "}
                <code className="text-xs bg-secondary px-1 rounded">&lt;script&gt;</code> / HTML.{" "}
                <strong className="text-foreground">Ctrl+U</strong> merge ke saath dikhega jab API reachable ho.
              </p>
              <div className="space-y-6">
                {(
                  [
                    {
                      key: "head" as const,
                      title: "① Document &lt;head&gt; (pehla block)",
                      hint: "Meta, link, analytics — seedha <head> ke andar.",
                      ph: `<meta name="verify" content="..." />\n<link rel="preconnect" href="..." />\n<script async src="https://www.googletagmanager.com/gtag/js?id=G-XXXX"></script>`,
                      rows: 8,
                    },
                    {
                      key: "header" as const,
                      title: "② Bhi &lt;head&gt; ke andar (doosra block)",
                      hint: "Pehle box ke baad same <head> mein append hota hai — body / div mein nahi.",
                      ph: `<!-- extra head tags -->\n<style>/* optional */</style>`,
                      rows: 8,
                    },
                    {
                      key: "footer" as const,
                      title: "③ Body ke end par (div wrap nahi)",
                      hint: "</body> se pehle, seedhe nodes: <script>...</script> ya HTML. Koi site-global-footer div nahi.",
                      ph: `<script>\n  console.log('footer script');\n</script>`,
                      rows: 8,
                    },
                  ] as const
                ).map((field) => (
                  <div key={field.key} className="bg-card rounded-xl border border-border/60 p-5">
                    <p className="text-[0.9375rem] text-foreground mb-1" style={{ fontWeight: 700 }}>
                      {field.title}
                    </p>
                    <p className="text-[0.75rem] text-muted-foreground mb-3">{field.hint}</p>
                    <textarea
                      value={siteHtmlForm[field.key]}
                      onChange={(e) =>
                        setSiteHtmlForm((prev) => ({ ...prev, [field.key]: e.target.value }))
                      }
                      rows={field.rows}
                      className="w-full rounded-lg border border-border/60 bg-background px-3 py-2 text-[0.8125rem] font-mono text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                      spellCheck={false}
                      placeholder={field.ph}
                    />
                  </div>
                ))}
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => void saveSiteGlobalHtml()}
                    disabled={siteHtmlSaving}
                    className="px-5 py-2.5 rounded-lg bg-primary text-primary-foreground text-[0.8125rem] hover:opacity-95 disabled:opacity-50 transition-opacity"
                    style={{ fontWeight: 600 }}
                  >
                    {siteHtmlSaving ? "Saving…" : "Save"}
                  </button>
                </div>
              </div>
            </motion.div>
          )}

          {/* ===== SUPPORT & ISSUES ===== */}
          {activeTab === "support" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <div className="flex items-center gap-2 mb-6">
                {["all", "pending", "processing", "closed"].map((f) => (
                  <button key={f} onClick={() => setSupportFilter(f)} className={`px-3 py-2 rounded-lg text-[0.75rem] transition-all ${supportFilter === f ? "bg-primary text-white" : "bg-secondary text-foreground hover:bg-secondary/80"}`} style={{ fontWeight: 500 }}>
                    {f === "all" ? "All" : f === "processing" ? "Processing" : f === "closed" ? "Closed" : "Pending"}
                  </button>
                ))}
              </div>
              <div className="bg-card rounded-xl border border-border/60 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-border/60">
                        {["Ticket ID", "Subject", "Vendor", "Status", "Created", "Actions"].map((h) => (
                          <th key={h} className="text-left px-5 py-3 text-[0.6875rem] text-muted-foreground uppercase tracking-wider" style={{ fontWeight: 600 }}>
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {supportLoading ? (
                        <tr>
                          <td className="px-5 py-8 text-[0.8125rem] text-muted-foreground" colSpan={6}>
                            Loading tickets...
                          </td>
                        </tr>
                      ) : filteredSupport.length === 0 ? (
                        <tr>
                          <td className="px-5 py-8 text-[0.8125rem] text-muted-foreground" colSpan={6}>
                            No tickets found
                          </td>
                        </tr>
                      ) : (
                        filteredSupport.map((t) => (
                          <tr key={t.id} className="border-b border-border/40 last:border-0 hover:bg-secondary/30 transition-colors">
                            <td className="px-5 py-3.5 text-[0.8125rem] text-primary" style={{ fontWeight: 700 }}>
                              {t.ticketNumber}
                            </td>
                            <td className="px-5 py-3.5 text-[0.8125rem] text-foreground" style={{ fontWeight: 600 }}>
                              {t.subject}
                            </td>
                            <td className="px-5 py-3.5">
                              <p className="text-[0.8125rem] text-foreground" style={{ fontWeight: 600 }}>
                                {t.vendorName}
                              </p>
                              <p className="text-[0.6875rem] text-muted-foreground">
                                {t.vendorEmail} - {t.vendorPhone}
                              </p>
                            </td>
                            <td className="px-5 py-3.5">
                              <StatusBadge status={supportStatusLabel(t.status)} />
                            </td>
                            <td className="px-5 py-3.5 text-[0.8125rem] text-muted-foreground">
                              {t.createdAt}
                            </td>
                            <td className="px-5 py-3.5">
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  onClick={() => void openSupportChat(t.id)}
                                  className="px-3 py-1.5 bg-primary/10 text-primary border border-primary/20 rounded-md text-[0.6875rem] hover:bg-primary/20 transition-colors"
                                  style={{ fontWeight: 600 }}
                                >
                                  Chat
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void deleteSupport(t.id)}
                                  disabled={supportDeleteKey === t.id}
                                  className="px-3 py-1.5 bg-red-500/8 text-red-600 border border-red-500/20 rounded-md text-[0.6875rem] hover:bg-red-500/15 transition-colors disabled:opacity-60"
                                  style={{ fontWeight: 600 }}
                                >
                                  {supportDeleteKey === t.id ? "Deleting..." : "Delete"}
                                </button>
                              </div>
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

          {activeTab === "support" && supportChatOpen && selectedSupportTicket && (
            <div className="fixed inset-0 z-50">
              <div className="absolute inset-0 bg-black/40" onClick={closeSupportChat} />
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
                      {selectedSupportTicket.vendorName} - {selectedSupportTicket.vendorEmail} - {selectedSupportTicket.vendorPhone}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={closeSupportChat}
                    className="px-2 py-1 rounded-md border border-border/60 text-[0.75rem] hover:bg-secondary transition-colors"
                    style={{ fontWeight: 600 }}
                  >
                    Close
                  </button>
                </div>

                <div className="p-4 border-b border-border/60 flex gap-2">
                  {selectedSupportTicket.status === "pending" && (
                    <button
                      onClick={() => updateSupportStatus(selectedSupportTicket.id, "processing")}
                      disabled={supportActionKey === `status-${selectedSupportTicket.id}-processing`}
                      className="px-3 py-1.5 bg-blue-500/8 text-blue-600 border border-blue-500/15 rounded-md text-[0.6875rem] hover:bg-blue-500/15 transition-colors disabled:opacity-60"
                      style={{ fontWeight: 600 }}
                    >
                      Set Processing
                    </button>
                  )}
                  {selectedSupportTicket.status !== "closed" && (
                    <button
                      onClick={() => updateSupportStatus(selectedSupportTicket.id, "closed")}
                      disabled={supportActionKey === `status-${selectedSupportTicket.id}-closed`}
                      className="px-3 py-1.5 bg-green-500/8 text-green-600 border border-green-500/15 rounded-md text-[0.6875rem] hover:bg-green-500/15 transition-colors disabled:opacity-60"
                      style={{ fontWeight: 600 }}
                    >
                      Close
                    </button>
                  )}
                  {selectedSupportTicket.attachmentImage && (
                    <a
                      href={selectedSupportTicket.attachmentImage.startsWith("http") ? selectedSupportTicket.attachmentImage : `${getApiOrigin()}${selectedSupportTicket.attachmentImage}`}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 bg-primary/8 text-primary border border-primary/20 rounded-md text-[0.6875rem] hover:bg-primary/15 transition-colors"
                      style={{ fontWeight: 600 }}
                    >
                      View Attachment
                    </a>
                  )}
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
                        className={`max-w-[80%] rounded-lg px-3 py-2 ${m.senderRole === "admin"
                          ? "ml-auto bg-blue-500/10 border border-blue-500/20"
                          : "bg-card border border-border/60"
                          }`}
                      >
                        <p className="text-[0.6875rem] text-muted-foreground mb-0.5">
                          {m.senderName}
                        </p>
                        <p className="text-[0.8125rem] text-foreground whitespace-pre-wrap">
                          {m.message}
                        </p>
                        <p className="text-[0.625rem] text-muted-foreground mt-1">
                          {m.createdAt}
                        </p>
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
                        void sendSupportReply();
                      }
                    }}
                    placeholder="Type your message..."
                    className="flex-1 px-3 py-2 border border-border/60 rounded-lg bg-background text-[0.8125rem] outline-none focus:border-primary/50"
                  />
                  <button
                    type="button"
                    onClick={() => void sendSupportReply()}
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

          {/* ===== REPORTS ===== */}
          {activeTab === "reports" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                <div className="bg-card rounded-xl border border-border/60 p-5">
                  <h4 className="text-[0.75rem] text-muted-foreground uppercase tracking-wider mb-5" style={{ fontWeight: 600 }}>Platform Revenue (Monthly)</h4>
                  <div className="space-y-4">
                    {[
                      { month: "January", revenue: "₹3,42,000", pct: 48 },
                      { month: "February", revenue: "₹5,18,400", pct: 72 },
                      { month: "March", revenue: "₹7,21,000", pct: 100 },
                    ].map((item) => (
                      <div key={item.month}>
                        <div className="flex justify-between text-[0.8125rem] mb-1.5">
                          <span className="text-foreground" style={{ fontWeight: 500 }}>{item.month}</span>
                          <span className="text-foreground" style={{ fontWeight: 600 }}>{item.revenue}</span>
                        </div>
                        <div className="w-full h-2 bg-secondary rounded-full overflow-hidden">
                          <motion.div initial={{ width: 0 }} whileInView={{ width: `${item.pct}%` }} viewport={{ once: true }} transition={{ duration: 0.8 }} className="h-full bg-gradient-to-r from-primary to-purple-glow rounded-full" />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="bg-card rounded-xl border border-border/60 p-5">
                  <h4 className="text-[0.75rem] text-muted-foreground uppercase tracking-wider mb-5" style={{ fontWeight: 600 }}>Top Vendors by Revenue</h4>
                  <div className="space-y-4">
                    {[
                      { name: "Adventure Co.", revenue: "₹4,82,350", pct: 100 },
                      { name: "WaterWorld Pvt Ltd", revenue: "₹2,87,600", pct: 60 },
                      { name: "FunZone Entertainment", revenue: "₹1,23,400", pct: 26 },
                    ].map((item) => (
                      <div key={item.name}>
                        <div className="flex justify-between text-[0.8125rem] mb-1.5">
                          <span className="text-foreground" style={{ fontWeight: 500 }}>{item.name}</span>
                          <span className="text-foreground" style={{ fontWeight: 600 }}>{item.revenue}</span>
                        </div>
                        <div className="w-full h-2 bg-secondary rounded-full overflow-hidden">
                          <motion.div initial={{ width: 0 }} whileInView={{ width: `${item.pct}%` }} viewport={{ once: true }} transition={{ duration: 0.8 }} className="h-full bg-green-500 rounded-full" />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Booking stats */}
              <div className="bg-card rounded-xl border border-border/60 p-5">
                <h4 className="text-[0.75rem] text-muted-foreground uppercase tracking-wider mb-5" style={{ fontWeight: 600 }}>Booking Statistics</h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  {[
                    { label: "Confirmed", value: "7,234", icon: CheckCircle2, color: "#10B981" },
                    { label: "Pending", value: "856", icon: Clock, color: "#F59E0B" },
                    { label: "Cancelled", value: "432", icon: XCircle, color: "#EF4444" },
                    { label: "Refunded", value: "410", icon: RefreshCw, color: "#6C3CE7" },
                  ].map((s) => (
                    <div key={s.label} className="flex items-center gap-3 p-4 bg-secondary/30 rounded-lg border border-border/40">
                      <s.icon className="w-5 h-5" style={{ color: s.color }} />
                      <div>
                        <p className="text-[1.125rem] text-foreground" style={{ fontWeight: 700 }}>{s.value}</p>
                        <p className="text-[0.6875rem] text-muted-foreground">{s.label}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </div>
      </main>

      {vendorEditorOpen && editingVendor && (
        <div className="fixed inset-0 z-[180]">
          <button
            type="button"
            aria-label="Close vendor editor"
            onClick={closeVendorEditor}
            className="absolute inset-0 bg-black/45 backdrop-blur-[1px]"
          />
          <aside
            className="absolute right-0 top-0 h-full w-full sm:w-[30rem] bg-card border-l border-border/60 shadow-2xl overflow-y-auto"
            role="dialog"
            aria-modal="true"
          >
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-[1rem] text-foreground" style={{ fontWeight: 700 }}>
                  Edit Vendor
                </h3>
                <button
                  type="button"
                  onClick={closeVendorEditor}
                  className="p-2 rounded-md hover:bg-secondary transition-colors"
                  title="Close"
                >
                  <X className="w-4 h-4 text-muted-foreground" />
                </button>
              </div>

              <div className="space-y-3">
                <input
                  value={vendorEditForm.name}
                  onChange={(e) =>
                    setVendorEditForm((prev) => ({ ...prev, name: e.target.value }))
                  }
                  placeholder="Business name"
                  className="w-full px-3 py-2.5 bg-background border border-border rounded-lg text-[0.8125rem] outline-none focus:border-primary/50"
                />
                <input
                  value={vendorEditForm.owner}
                  onChange={(e) =>
                    setVendorEditForm((prev) => ({ ...prev, owner: e.target.value }))
                  }
                  placeholder="Owner name"
                  className="w-full px-3 py-2.5 bg-background border border-border rounded-lg text-[0.8125rem] outline-none focus:border-primary/50"
                />
                <input
                  value={vendorEditForm.email}
                  onChange={(e) =>
                    setVendorEditForm((prev) => ({ ...prev, email: e.target.value }))
                  }
                  placeholder="Email"
                  className="w-full px-3 py-2.5 bg-background border border-border rounded-lg text-[0.8125rem] outline-none focus:border-primary/50"
                />
                <input
                  value={vendorEditForm.phone}
                  onChange={(e) =>
                    setVendorEditForm((prev) => ({ ...prev, phone: e.target.value }))
                  }
                  placeholder="Phone"
                  className="w-full px-3 py-2.5 bg-background border border-border rounded-lg text-[0.8125rem] outline-none focus:border-primary/50"
                />
                <input
                  value={vendorEditForm.category}
                  onChange={(e) =>
                    setVendorEditForm((prev) => ({ ...prev, category: e.target.value }))
                  }
                  placeholder="Category"
                  className="w-full px-3 py-2.5 bg-background border border-border rounded-lg text-[0.8125rem] outline-none focus:border-primary/50"
                />
                <input
                  value={vendorEditForm.location}
                  onChange={(e) =>
                    setVendorEditForm((prev) => ({ ...prev, location: e.target.value }))
                  }
                  placeholder="Location"
                  className="w-full px-3 py-2.5 bg-background border border-border rounded-lg text-[0.8125rem] outline-none focus:border-primary/50"
                />
                <div className="rounded-lg border border-border/60 p-3 space-y-3">
                  <p className="text-[0.75rem] text-foreground" style={{ fontWeight: 700 }}>
                    Inquiry form
                  </p>
                  <p className="text-[0.6875rem] text-muted-foreground">
                    Vendor, Admin — ek ya dono select kar sakte ho.
                  </p>
                  <div className="flex flex-col gap-2">
                    <label className="flex items-center gap-3 cursor-pointer rounded-md border border-border/50 px-3 py-2.5 hover:bg-secondary/40 transition-colors">
                      <input
                        type="checkbox"
                        checked={vendorEditForm.inquiryFormVendor}
                        onChange={(e) =>
                          setVendorEditForm((prev) => ({
                            ...prev,
                            inquiryFormVendor: e.target.checked,
                          }))
                        }
                        className="h-4 w-4 rounded border-border text-primary focus:ring-primary/30"
                      />
                      <span className="text-[0.8125rem]" style={{ fontWeight: 600 }}>
                        Vendor
                      </span>
                    </label>
                    <label className="flex items-center gap-3 cursor-pointer rounded-md border border-border/50 px-3 py-2.5 hover:bg-secondary/40 transition-colors">
                      <input
                        type="checkbox"
                        checked={vendorEditForm.inquiryFormAdmin}
                        onChange={(e) =>
                          setVendorEditForm((prev) => ({
                            ...prev,
                            inquiryFormAdmin: e.target.checked,
                          }))
                        }
                        className="h-4 w-4 rounded border-border text-primary focus:ring-primary/30"
                      />
                      <span className="text-[0.8125rem]" style={{ fontWeight: 600 }}>
                        Admin
                      </span>
                    </label>
                  </div>
                </div>
                <div className="rounded-lg border border-border/60 p-3 space-y-2">
                  <p className="text-[0.75rem] text-muted-foreground" style={{ fontWeight: 600 }}>
                    Vendor logo
                  </p>
                  {vendorEditForm.profileImage ? (
                    <img
                      src={
                        vendorEditForm.profileImage.startsWith("http")
                          ? vendorEditForm.profileImage
                          : `${getApiOrigin()}${vendorEditForm.profileImage}`
                      }
                      alt="Vendor logo preview"
                      className="h-16 w-16 rounded-lg object-contain bg-secondary/30 border border-border/50"
                    />
                  ) : (
                    <div className="h-16 w-16 rounded-lg border border-dashed border-border/60 bg-secondary/20 flex items-center justify-center text-[0.625rem] text-muted-foreground">
                      No logo
                    </div>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handleVendorLogoUpload(e)}
                    className="block w-full text-[0.75rem] text-muted-foreground file:mr-3 file:px-3 file:py-1.5 file:rounded-md file:border file:border-border/60 file:bg-secondary/30 file:text-foreground"
                  />
                  <input
                    value={vendorEditForm.profileImage}
                    onChange={(e) =>
                      setVendorEditForm((prev) => ({ ...prev, profileImage: e.target.value }))
                    }
                    placeholder="Or paste logo URL"
                    className="w-full px-3 py-2.5 bg-background border border-border rounded-lg text-[0.8125rem] outline-none focus:border-primary/50"
                  />
                  {vendorEditForm.profileImage ? (
                    <button
                      type="button"
                      onClick={() =>
                        setVendorEditForm((prev) => ({ ...prev, profileImage: "" }))
                      }
                      className="text-[0.75rem] text-muted-foreground hover:text-foreground underline"
                    >
                      Remove logo
                    </button>
                  ) : null}
                </div>
              </div>

              <div className="flex gap-2 justify-end pt-2">
                <button
                  type="button"
                  onClick={closeVendorEditor}
                  className="px-4 py-2 rounded-lg border border-border text-[0.8125rem] hover:bg-secondary"
                  style={{ fontWeight: 600 }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void saveVendorEdit()}
                  disabled={
                    vendorActionKey === `edit-${editingVendor.id}` || vendorLogoUploading
                  }
                  className="px-4 py-2 rounded-lg bg-primary text-white text-[0.8125rem] disabled:opacity-60"
                  style={{ fontWeight: 600 }}
                >
                  {vendorLogoUploading
                    ? "Uploading logo..."
                    : vendorActionKey === `edit-${editingVendor.id}`
                      ? "Saving..."
                      : "Save"}
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}

      {kycModalVendor && kycModalVendorMeta && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="kyc-modal-title"
        >
          <div className="bg-card rounded-xl border border-border/60 max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="p-5 border-b border-border/60 flex items-start justify-between gap-3">
              <div>
                <h3 id="kyc-modal-title" className="text-[1rem] text-foreground" style={{ fontWeight: 700 }}>
                  KYC Verification
                </h3>
                <p className="text-[0.8125rem] text-muted-foreground mt-1">
                  {kycModalVendorMeta.name} · {kycModalVendorMeta.email}
                </p>
                <p className="text-[0.75rem] text-muted-foreground">Owner: {kycModalVendorMeta.ownerName}</p>
              </div>
              <button
                type="button"
                className="p-2 rounded-lg hover:bg-secondary text-muted-foreground"
                onClick={() => setKycModalVendor(null)}
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-5">
              {kycModalLoading ? (
                <p className="text-[0.8125rem] text-muted-foreground">Loading KYC…</p>
              ) : !kycModalRow ? (
                <p className="text-[0.8125rem] text-muted-foreground">
                  This vendor has not submitted KYC documents yet. You can still set a status (for example not submitted).
                </p>
              ) : (
                <div className="space-y-4 text-[0.8125rem]">
                  <div className="grid sm:grid-cols-2 gap-3">
                    <p>
                      <span className="text-muted-foreground">Identity: </span>
                      {String(kycModalRow.identityProofType ?? "—")}
                    </p>
                    <p>
                      <span className="text-muted-foreground">Business: </span>
                      {String(kycModalRow.businessProofType ?? "—")}
                    </p>
                    <p>
                      <span className="text-muted-foreground">Address: </span>
                      {String(kycModalRow.addressProofType ?? "—")}
                    </p>
                    <p>
                      <span className="text-muted-foreground">Submitted: </span>
                      {kycModalRow.submittedAt
                        ? new Date(String(kycModalRow.submittedAt)).toLocaleString()
                        : "—"}
                    </p>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-2">
                    {(
                      [
                        ["identityFront", "Identity front"],
                        ["identityBack", "Identity back"],
                        ["businessProof", "Business proof"],
                        ["bankProof", "Bank proof"],
                        ["addressProof", "Address proof"],
                      ] as const
                    ).map(([key, label]) => {
                      const raw = kycModalRow[key];
                      const path = raw != null ? String(raw) : "";
                      const origin = getApiOrigin().replace(/\/$/, "");
                      const href =
                        path && !path.startsWith("http")
                          ? `${origin}/${path.replace(/^\//, "")}`
                          : path;
                      return (
                        <div key={key} className="rounded-lg border border-border/40 p-2">
                          <p className="text-[0.6875rem] text-muted-foreground mb-1">{label}</p>
                          {href ? (
                            <a href={href} target="_blank" rel="noreferrer" className="text-primary underline break-all">
                              View file
                            </a>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <div className="grid sm:grid-cols-2 gap-2">
                    <p>
                      <span className="text-muted-foreground">Account holder: </span>
                      {String(kycModalRow.accountHolderName ?? "—")}
                    </p>
                    <p>
                      <span className="text-muted-foreground">Bank: </span>
                      {String(kycModalRow.bankName ?? "—")}
                    </p>
                    <p>
                      <span className="text-muted-foreground">Account no.: </span>
                      {String(kycModalRow.accountNumber ?? "—")}
                    </p>
                    <p>
                      <span className="text-muted-foreground">IFSC: </span>
                      {String(kycModalRow.ifscCode ?? "—")}
                    </p>
                  </div>
                </div>
              )}

              <div className="border-t border-border/40 pt-4 space-y-3">
                <label className="block text-[0.75rem] text-muted-foreground">KYC status</label>
                <select
                  value={kycModalStatus}
                  onChange={(e) => setKycModalStatus(e.target.value)}
                  className="w-full rounded-lg border border-border/60 bg-background px-3 py-2 text-[0.8125rem]"
                >
                  <option value="not_submitted">not_submitted</option>
                  <option value="under_review">under_review</option>
                  <option value="verified">verified</option>
                  <option value="rejected">rejected</option>
                </select>
                {kycModalStatus === "rejected" ? (
                  <>
                    <label className="block text-[0.75rem] text-muted-foreground">Rejection reason (required)</label>
                    <input
                      type="text"
                      value={kycModalReason}
                      onChange={(e) => setKycModalReason(e.target.value)}
                      className="w-full rounded-lg border border-border/60 bg-background px-3 py-2 text-[0.8125rem]"
                      placeholder="Short reason"
                    />
                    <label className="block text-[0.75rem] text-muted-foreground">Comment (optional)</label>
                    <textarea
                      value={kycModalComment}
                      onChange={(e) => setKycModalComment(e.target.value)}
                      rows={3}
                      className="w-full rounded-lg border border-border/60 bg-background px-3 py-2 text-[0.8125rem]"
                      placeholder="Additional details for the vendor"
                    />
                  </>
                ) : null}
              </div>

              <div className="flex flex-wrap justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setKycModalVendor(null)}
                  className="px-4 py-2 rounded-lg border border-border/60 text-[0.8125rem] hover:bg-secondary"
                  style={{ fontWeight: 600 }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={kycModalSaving}
                  onClick={() => void saveKycModal()}
                  className="px-4 py-2 rounded-lg bg-primary text-white text-[0.8125rem] hover:bg-primary/90 disabled:opacity-60"
                  style={{ fontWeight: 600 }}
                >
                  {kycModalSaving ? "Saving…" : "Update KYC"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}