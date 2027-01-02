import { Routes, Route, Navigate, useLocation } from "react-router";
import { AppProvider } from "./store/AppContext";
import PublicLayout from "./components/layout/PublicLayout";
import DashboardLayout from "./components/layout/DashboardLayout";
import RequirePortal from "./components/RequirePortal";
import Stub from "./pages/Stub";
import Landing from "./pages/public/Landing";
import Categories from "./pages/public/Categories";
import Discover from "./pages/public/Discover";
import WorkerProfile from "./pages/public/WorkerProfile";
import Emergency from "./pages/public/Emergency";
import Signup from "./pages/auth/Signup";
import Login from "./pages/auth/Login";
import AdminLogin from "./pages/auth/AdminLogin";
import RoleOverview from "./pages/dashboard/RoleOverview";
import CustomerBookings from "./pages/customer/Bookings";
import CustomerBookingDetail from "./pages/customer/BookingDetail";
import CustomerFavourites from "./pages/customer/Favourites";
import CustomerSubscriptions from "./pages/customer/Subscriptions";
import CustomerLocations from "./pages/customer/Locations";
import CustomerProfile from "./pages/customer/Profile";
import WorkerProfilePage from "./pages/worker/Profile";
import WorkerServices from "./pages/worker/Services";
import WorkerAvailability from "./pages/worker/Availability";
import WorkerPin from "./pages/worker/Pin";
import WorkerRequests from "./pages/worker/Requests";
import WorkerJobs from "./pages/worker/Jobs";
import WorkerJobDetail from "./pages/worker/JobDetail";
import WorkerEarnings from "./pages/worker/Earnings";
import WorkerSubscriptions from "./pages/worker/Subscriptions";
import AdminUsers from "./pages/admin/Users";
import AdminWorkers from "./pages/admin/Workers";
import AdminCategories from "./pages/admin/Categories";
import AdminBookings from "./pages/admin/Bookings";
import AdminSubscriptions from "./pages/admin/Subscriptions";
import AdminReviews from "./pages/admin/Reviews";
import AdminReports from "./pages/admin/Reports";
import AdminAnalytics from "./pages/admin/Analytics";

// Legacy /worker/* URLs → /partner/*, preserving the subpath
// (e.g. /worker/jobs/abc → /partner/jobs/abc).
function WorkerRedirect() {
  const { pathname, search } = useLocation();
  return <Navigate to={pathname.replace(/^\/worker/, "/partner") + search} replace />;
}

export default function App() {
  return (
    <AppProvider>
      <Routes>
        {/* Public marketplace */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<Landing />} />
          <Route path="/discover" element={<Discover />} />
          <Route path="/categories" element={<Categories />} />
          <Route path="/emergency" element={<Emergency />} />
          <Route path="/workers/:id" element={<WorkerProfile />} />
          <Route path="/signup" element={<Signup lockRole="customer" />} />
          <Route path="/login" element={<Login />} />
        </Route>

        {/* Portal auth pages — standalone, no marketplace chrome */}
        <Route path="/admin/login" element={<AdminLogin />} />
        <Route path="/partner/login" element={<Login portal="worker" />} />
        <Route path="/partner/signup" element={<Signup lockRole="worker" />} />
        <Route path="/partner/register" element={<Navigate to="/partner/signup" replace />} />

        {/* Legacy worker URL → partner portal */}
        <Route path="/worker/*" element={<WorkerRedirect />} />

        {/* Customer portal — protected */}
        <Route
          path="/customer"
          element={
            <RequirePortal role="customer" loginTo="/login">
              <DashboardLayout role="customer" />
            </RequirePortal>
          }
        >
          <Route index element={<RoleOverview role="customer" />} />
          <Route path="bookings" element={<CustomerBookings />} />
          <Route path="bookings/:id" element={<CustomerBookingDetail />} />
          <Route path="favourites" element={<CustomerFavourites />} />
          <Route path="subscriptions" element={<CustomerSubscriptions />} />
          <Route path="locations" element={<CustomerLocations />} />
          <Route path="profile" element={<CustomerProfile />} />
        </Route>

        {/* Worker / partner portal — protected */}
        <Route
          path="/partner"
          element={
            <RequirePortal role="worker" loginTo="/partner/login">
              <DashboardLayout role="worker" />
            </RequirePortal>
          }
        >
          <Route index element={<RoleOverview role="worker" />} />
          <Route path="profile" element={<WorkerProfilePage />} />
          <Route path="services" element={<WorkerServices />} />
          <Route path="availability" element={<WorkerAvailability />} />
          <Route path="pin" element={<WorkerPin />} />
          <Route path="requests" element={<WorkerRequests />} />
          <Route path="jobs" element={<WorkerJobs />} />
          <Route path="jobs/:id" element={<WorkerJobDetail />} />
          <Route path="earnings" element={<WorkerEarnings />} />
          <Route path="subscriptions" element={<WorkerSubscriptions />} />
        </Route>

        {/* Admin panel — protected */}
        <Route
          path="/admin"
          element={
            <RequirePortal role="admin" loginTo="/admin/login">
              <DashboardLayout role="admin" />
            </RequirePortal>
          }
        >
          <Route index element={<RoleOverview role="admin" />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="workers" element={<AdminWorkers />} />
          <Route path="categories" element={<AdminCategories />} />
          <Route path="bookings" element={<AdminBookings />} />
          <Route path="subscriptions" element={<AdminSubscriptions />} />
          <Route path="reviews" element={<AdminReviews />} />
          <Route path="reports" element={<AdminReports />} />
          <Route path="analytics" element={<AdminAnalytics />} />
        </Route>

        <Route path="*" element={<Stub />} />
      </Routes>
    </AppProvider>
  );
}
