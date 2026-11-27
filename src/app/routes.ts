import type { RouteObject } from "react-router";
import { redirect } from "react-router";
import { Layout } from "./components/layout";
import { HomePage } from "./pages/home";
import { ListingPage } from "./pages/listing";
import { EventDetailPage } from "./pages/event-detail";
import { BookingPage } from "./pages/booking";
import { VendorDashboardPage } from "./pages/vendor-dashboard";
import { AdminDashboardPage } from "./pages/admin-dashboard";
import { AdminEditEventPage } from "./pages/admin-edit-event";
import { LoginPage } from "./pages/login";
import { VendorForgotPasswordPage } from "./pages/vendor-forgot-password";
import { CustomerForgotPasswordPage } from "./pages/customer-forgot-password";
import { RegisterPage } from "./pages/register";
import { OffersPage } from "./pages/offers";
import { ContentPage } from "./pages/content-page";
import { BlogPostPage } from "./pages/blog-post";
import { BlogListPage } from "./pages/blog-list";
import { CustomerProfilePage } from "./pages/customer-profile";
import { PublicTicketPage } from "./pages/ticket-public";
import { VendorScanPage } from "./pages/vendor-scan";
import { VendorImpersonatePage } from "./pages/vendor-impersonate";
import { NotFoundPage } from "./pages/not-found";
import { blogPostLoader, cmsPageLoader } from "./loaders/publicContentLoaders";
import { listingLoader } from "./loaders/listingLoader";
import { eventDetailLoader } from "./loaders/eventDetailLoader";

export const routes: RouteObject[] = [
  {
    path: "/",
    Component: Layout,
    children: [
      { index: true, Component: HomePage },
      { path: "events", Component: ListingPage, loader: listingLoader },
      { path: "events/:cat", Component: ListingPage, loader: listingLoader },
      { path: "event/:slug/:nameSlug/:id", Component: EventDetailPage, loader: eventDetailLoader },
      { path: "event/:slug/:id", Component: EventDetailPage, loader: eventDetailLoader },
      { path: "event/:id", Component: EventDetailPage, loader: eventDetailLoader },
      { path: "booking/:id", Component: BookingPage },
      {
        path: "vendor",
        loader: () => redirect("/vendor/dashboard"),
      },
      { path: "vendor/impersonate", Component: VendorImpersonatePage },
      { path: "vendor/add/:eventId", Component: VendorDashboardPage },
      { path: "vendor/:tab", Component: VendorDashboardPage },
      {
        path: "admin",
        loader: () => redirect("/admin/dashboard"),
      },
      { path: "admin/blogs/new", Component: AdminDashboardPage },
      { path: "admin/blogs/:blogId/edit", Component: AdminDashboardPage },
      { path: "admin/events/:eventId/edit", Component: AdminEditEventPage },
      { path: "admin/:tab", Component: AdminDashboardPage },
      { path: "login/:type", Component: LoginPage },
      { path: "forgot-password/vendor", Component: VendorForgotPasswordPage },
      { path: "forgot-password/customer", Component: CustomerForgotPasswordPage },
      { path: "register", Component: RegisterPage },
      { path: "register/:type", Component: RegisterPage },
      { path: "profile", Component: CustomerProfilePage },
      { path: "ticket/:bookingId", Component: PublicTicketPage },
      { path: "vendor-scan", Component: VendorScanPage },
      { path: "offers", Component: OffersPage },
      { path: "page/:slug", loader: ({ params }) => redirect(`/${params.slug}`) },
      { path: "blog", Component: BlogListPage },
      { path: "blog/:slug", Component: BlogPostPage, loader: blogPostLoader },
      { path: ":slug", Component: ContentPage, loader: cmsPageLoader },
      { path: "*", Component: NotFoundPage },
    ],
  },
];
