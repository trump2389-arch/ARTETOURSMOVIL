import { lazy, Suspense, useEffect } from "react";
import { Routes, Route, Navigate } from "react-router";
import { LandingPage } from "@/features/landing/pages/LandingPage";
import { LoginPage } from "@/features/auth/pages/LoginPage";
import { ProtectedRoute } from "./ProtectedRoute";
import { PublicRoute } from "./PublicRoute";

const loadRegisterPage = () => import("@/features/auth/pages/RegisterPage").then((m) => ({ default: m.RegisterPage }));
const loadForgotPasswordPage = () => import("@/features/auth/pages/ForgotPasswordPage").then((m) => ({ default: m.ForgotPasswordPage }));
const loadDashboardPage = () => import("@/features/admin/layout/pages/DashboardPage").then((m) => ({ default: m.DashboardPage }));
const loadUsersPage = () => import("@/features/admin/usuario/pages/UsersPage").then((m) => ({ default: m.UsersPage }));
const loadRolesPage = () => import("@/features/admin/usuario/pages/RolesPage").then((m) => ({ default: m.RolesPage }));
const loadGuidesPage = () => import("@/features/admin/guias/pages/GuidesPage").then((m) => ({ default: m.GuidesPage }));
const loadToursPage = () => import("@/features/admin/tours/pages/ToursPage").then((m) => ({ default: m.ToursPage }));
const loadTourTypesPage = () => import("@/features/admin/tours/pages/TourTypesPage").then((m) => ({ default: m.TourTypesPage }));
const loadBookingsPage = () => import("@/features/admin/reservas/pages/BookingsPage").then((m) => ({ default: m.BookingsPage }));
const loadClientsPage = () => import("@/features/admin/clientes/pages/ClientsPage").then((m) => ({ default: m.ClientsPage }));
const loadSalesPage = () => import("@/features/admin/pagos/pages/SalesPage").then((m) => ({ default: m.SalesPage }));
const loadGroupsPage = () => import("@/features/admin/tours/pages/GroupsPage").then((m) => ({ default: m.GroupsPage }));
const loadPaymentsPage = () => import("@/features/admin/pagos/pages/PaymentsPage").then((m) => ({ default: m.PaymentsPage }));
const loadSettingsPage = () => import("@/features/admin/configuracion/pages/SettingsPage").then((m) => ({ default: m.SettingsPage }));

const RegisterPage = lazy(loadRegisterPage);
const ForgotPasswordPage = lazy(loadForgotPasswordPage);
const DashboardPage = lazy(loadDashboardPage);
const UsersPage = lazy(loadUsersPage);
const RolesPage = lazy(loadRolesPage);
const GuidesPage = lazy(loadGuidesPage);
const ToursPage = lazy(loadToursPage);
const TourTypesPage = lazy(loadTourTypesPage);
const BookingsPage = lazy(loadBookingsPage);
const ClientsPage = lazy(loadClientsPage);
const SalesPage = lazy(loadSalesPage);
const GroupsPage = lazy(loadGroupsPage);
const PaymentsPage = lazy(loadPaymentsPage);
const SettingsPage = lazy(loadSettingsPage);

function RouteLoading() {
  return (
    <div className="flex min-h-[50vh] w-full items-center justify-center p-8">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
    </div>
  );
}

export function AppRoutes() {
  useEffect(() => {
    const timer = setTimeout(() => {
      loadDashboardPage();
      loadUsersPage();
      loadRolesPage();
      loadGuidesPage();
      loadToursPage();
      loadTourTypesPage();
      loadBookingsPage();
      loadClientsPage();
      loadSalesPage();
      loadGroupsPage();
      loadPaymentsPage();
      loadSettingsPage();
    }, 300);
    return () => clearTimeout(timer);
  }, []);

  return (
    <Suspense fallback={<RouteLoading />}>
      <Routes>
        {/* Rutas Públicas */}
        <Route path="/" element={<PublicRoute><LandingPage /></PublicRoute>} />
        <Route path="/login" element={<PublicRoute><LoginPage /></PublicRoute>} />
        <Route path="/register" element={<PublicRoute><RegisterPage /></PublicRoute>} />
        <Route path="/forgot-password" element={<PublicRoute><ForgotPasswordPage /></PublicRoute>} />

        {/* Rutas Protegidas de Administración */}
        <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
        <Route path="/dashboard/users" element={<ProtectedRoute><UsersPage /></ProtectedRoute>} />
        <Route path="/dashboard/roles" element={<ProtectedRoute><RolesPage /></ProtectedRoute>} />
        <Route path="/dashboard/guides" element={<ProtectedRoute><GuidesPage /></ProtectedRoute>} />
        <Route path="/dashboard/tours" element={<ProtectedRoute><ToursPage /></ProtectedRoute>} />
        <Route path="/dashboard/tour-types" element={<ProtectedRoute><TourTypesPage /></ProtectedRoute>} />
        <Route path="/dashboard/bookings" element={<ProtectedRoute><BookingsPage /></ProtectedRoute>} />
        <Route path="/dashboard/clients" element={<ProtectedRoute><ClientsPage /></ProtectedRoute>} />
        <Route path="/dashboard/sales" element={<ProtectedRoute><SalesPage /></ProtectedRoute>} />
        <Route path="/dashboard/groups" element={<ProtectedRoute><GroupsPage /></ProtectedRoute>} />
        <Route path="/dashboard/payments" element={<ProtectedRoute><PaymentsPage /></ProtectedRoute>} />
        <Route path="/dashboard/reports" element={<ProtectedRoute><Navigate to="/dashboard" replace /></ProtectedRoute>} />
        <Route path="/dashboard/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />

        {/* Redirección por defecto */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
