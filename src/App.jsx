import { Routes, Route } from "react-router";
import { AppProvider } from "./store/AppContext";
import PublicLayout from "./components/layout/PublicLayout";
import DashboardLayout from "./components/layout/DashboardLayout";
import Stub from "./pages/Stub";
import Landing from "./pages/public/Landing";
import Categories from "./pages/public/Categories";
import Discover from "./pages/public/Discover";
import WorkerProfile from "./pages/public/WorkerProfile";
import PriceEstimator from "./pages/public/PriceEstimator";
import Emergency from "./pages/public/Emergency";
import RoleOverview from "./pages/dashboard/RoleOverview";

export default function App() {
  return (
    <AppProvider>
      <Routes>
        {/* Public marketplace */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<Landing />} />
          <Route path="/discover" element={<Discover />} />
          <Route path="/categories" element={<Categories />} />
          <Route path="/price-estimator" element={<PriceEstimator />} />
          <Route path="/emergency" element={<Emergency />} />
          <Route path="/workers/:id" element={<WorkerProfile />} />
        </Route>

        {/* Customer dashboard */}
        <Route path="/customer" element={<DashboardLayout role="customer" />}>
          <Route index element={<RoleOverview role="customer" />} />
          <Route path="bookings" element={<Stub />} />
          <Route path="bookings/:id" element={<Stub />} />
          <Route path="favourites" element={<Stub />} />
          <Route path="subscriptions" element={<Stub />} />
          <Route path="locations" element={<Stub />} />
          <Route path="profile" element={<Stub />} />
        </Route>

        {/* Worker dashboard */}
        <Route path="/worker" element={<DashboardLayout role="worker" />}>
          <Route index element={<RoleOverview role="worker" />} />
          <Route path="profile" element={<Stub />} />
          <Route path="services" element={<Stub />} />
          <Route path="availability" element={<Stub />} />
          <Route path="pin" element={<Stub />} />
          <Route path="requests" element={<Stub />} />
          <Route path="jobs" element={<Stub />} />
          <Route path="earnings" element={<Stub />} />
          <Route path="subscriptions" element={<Stub />} />
        </Route>

        {/* Admin dashboard */}
        <Route path="/admin" element={<DashboardLayout role="admin" />}>
          <Route index element={<RoleOverview role="admin" />} />
          <Route path="users" element={<Stub />} />
          <Route path="workers" element={<Stub />} />
          <Route path="categories" element={<Stub />} />
          <Route path="bookings" element={<Stub />} />
          <Route path="reviews" element={<Stub />} />
          <Route path="reports" element={<Stub />} />
          <Route path="analytics" element={<Stub />} />
        </Route>

        <Route path="*" element={<Stub />} />
      </Routes>
    </AppProvider>
  );
}
