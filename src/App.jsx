import { Routes, Route } from "react-router";
import { AppProvider } from "./store/AppContext";
import Stub from "./pages/Stub";

export default function App() {
  return (
    <AppProvider>
      <Routes>
        <Route path="/" element={<Stub />} />
        <Route path="/discover" element={<Stub />} />
        <Route path="/categories" element={<Stub />} />
        <Route path="/price-estimator" element={<Stub />} />
        <Route path="/emergency" element={<Stub />} />
        <Route path="/workers/:id" element={<Stub />} />
        <Route path="/customer" element={<Stub />} />
        <Route path="/customer/bookings" element={<Stub />} />
        <Route path="/customer/bookings/:id" element={<Stub />} />
        <Route path="/customer/favourites" element={<Stub />} />
        <Route path="/customer/subscriptions" element={<Stub />} />
        <Route path="/customer/locations" element={<Stub />} />
        <Route path="/customer/profile" element={<Stub />} />
        <Route path="/worker" element={<Stub />} />
        <Route path="/worker/profile" element={<Stub />} />
        <Route path="/worker/services" element={<Stub />} />
        <Route path="/worker/availability" element={<Stub />} />
        <Route path="/worker/pin" element={<Stub />} />
        <Route path="/worker/requests" element={<Stub />} />
        <Route path="/worker/jobs" element={<Stub />} />
        <Route path="/worker/earnings" element={<Stub />} />
        <Route path="/worker/subscriptions" element={<Stub />} />
        <Route path="/admin" element={<Stub />} />
        <Route path="/admin/users" element={<Stub />} />
        <Route path="/admin/workers" element={<Stub />} />
        <Route path="/admin/categories" element={<Stub />} />
        <Route path="/admin/bookings" element={<Stub />} />
        <Route path="/admin/reports" element={<Stub />} />
        <Route path="/admin/reviews" element={<Stub />} />
        <Route path="/admin/analytics" element={<Stub />} />
        <Route path="*" element={<Stub />} />
      </Routes>
    </AppProvider>
  );
}
