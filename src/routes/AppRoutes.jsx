import { lazy, Suspense, useEffect } from "react";
import { Routes, Route, Navigate } from "react-router";
import { LandingPage } from "@/features/landing/pages/LandingPage";
import { LoginPage } from "@/features/auth/pages/LoginPage";
import { ProtectedRoute } from "./ProtectedRoute";
import { PublicRoute } from "./PublicRoute";

const loadPublicToursPage = () => import("@/features/landing/pages/PublicToursPage").then((m) => ({ default: m.PublicToursPage }));
const loadRegisterPage = () => import("@/features/auth/pages/RegisterPage").then((m) => ({ default: m.RegisterPage }));
const loadForgotPasswordPage = () => import("@/features/auth/pages/ForgotPasswordPage").then((m) => ({ default: m.ForgotPasswordPage }));
const loadResetPasswordPage = () => import("@/features/auth/pages/ResetPasswordPage").then((m) => ({ default: m.ResetPasswordPage }));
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
const loadGuidePortalPage = () => import("@/features/guide/pages/GuidePortalPage").then((m) => ({ default: m.GuidePortalPage }));
const loadTouristPortalPage = () => import("@/features/tourist/pages/TouristPortalPage").then((m) => ({ default: m.TouristPortalPage }));

const PublicToursPage = lazy(loadPublicToursPage);
const RegisterPage = lazy(loadRegisterPage);
const ForgotPasswordPage = lazy(loadForgotPasswordPage);
const ResetPasswordPage = lazy(loadResetPasswordPage);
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
const GuidePortalPage = lazy(loadGuidePortalPage);
const TouristPortalPage = lazy(loadTouristPortalPage);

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
        <Route path="/inicio" element={<PublicRoute><LandingPage /></PublicRoute>} />
        <Route path="/tours" element={<PublicRoute><PublicToursPage /></PublicRoute>} />
        <Route path="/login" element={<PublicRoute><LoginPage /></PublicRoute>} />
        <Route path="/register" element={<PublicRoute><RegisterPage /></PublicRoute>} />
        <Route path="/forgot-password" element={<PublicRoute><ForgotPasswordPage /></PublicRoute>} />
        <Route path="/reset-password" element={<PublicRoute><ResetPasswordPage /></PublicRoute>} />

        {/* 1. MÓDULO ADMINISTRATIVO Y ROLES PERSONALIZADOS (/admin/* y /dashboard/*) */}
        <Route path="/admin" element={<ProtectedRoute allowedRoles={["ADMINISTRADOR"]} requiredPermissions={["dashboard.read", "users.read", "tours.read", "bookings.read", "sales.read"]}><Navigate to="/admin/dashboard" replace /></ProtectedRoute>} />
        <Route path="/admin/dashboard" element={<ProtectedRoute allowedRoles={["ADMINISTRADOR"]} requiredPermissions={["dashboard.read"]}><DashboardPage /></ProtectedRoute>} />
        <Route path="/admin/usuarios" element={<ProtectedRoute allowedRoles={["ADMINISTRADOR"]} requiredPermissions={["users.read", "users.create", "users.update", "users.deactivate"]}><UsersPage /></ProtectedRoute>} />
        <Route path="/admin/roles" element={<ProtectedRoute allowedRoles={["ADMINISTRADOR"]} requiredPermissions={["roles.read", "roles.create", "roles.update", "roles.delete"]}><RolesPage /></ProtectedRoute>} />
        <Route path="/admin/guias" element={<ProtectedRoute allowedRoles={["ADMINISTRADOR"]} requiredPermissions={["guides.read", "guides.create", "guides.update", "guides.approve"]}><GuidesPage /></ProtectedRoute>} />
        <Route path="/admin/tours" element={<ProtectedRoute allowedRoles={["ADMINISTRADOR"]} requiredPermissions={["tours.read", "tours.create", "tours.update", "tours.delete"]}><ToursPage /></ProtectedRoute>} />
        <Route path="/admin/categorias" element={<ProtectedRoute allowedRoles={["ADMINISTRADOR"]} requiredPermissions={["categories.read", "categories.create", "categories.update", "categories.delete"]}><TourTypesPage /></ProtectedRoute>} />
        <Route path="/admin/salidas" element={<ProtectedRoute allowedRoles={["ADMINISTRADOR"]} requiredPermissions={["departures.read", "departures.create", "departures.update", "departures.delete"]}><GroupsPage /></ProtectedRoute>} />
        <Route path="/admin/clientes" element={<ProtectedRoute allowedRoles={["ADMINISTRADOR"]} requiredPermissions={["clients.read", "clients.create", "clients.update", "clients.delete"]}><ClientsPage /></ProtectedRoute>} />
        <Route path="/admin/reservas" element={<ProtectedRoute allowedRoles={["ADMINISTRADOR"]} requiredPermissions={["bookings.read", "bookings.create", "bookings.update", "bookings.cancel"]}><BookingsPage /></ProtectedRoute>} />
        <Route path="/admin/ventas" element={<ProtectedRoute allowedRoles={["ADMINISTRADOR"]} requiredPermissions={["sales.read", "sales.create", "sales.update", "sales.void"]}><SalesPage /></ProtectedRoute>} />
        <Route path="/admin/abonos" element={<ProtectedRoute allowedRoles={["ADMINISTRADOR"]} requiredPermissions={["payments.read", "payments.create", "payments.update", "payments.delete"]}><PaymentsPage /></ProtectedRoute>} />
        <Route path="/admin/configuracion" element={<ProtectedRoute allowedRoles={["ADMINISTRADOR"]} requiredPermissions={["settings.read", "settings.update"]}><SettingsPage /></ProtectedRoute>} />

        {/* Alias compatibles (/dashboard/*) con redirección inteligente según rol */}
        <Route path="/dashboard" element={<ProtectedRoute allowedRoles={["ADMINISTRADOR"]}><DashboardPage /></ProtectedRoute>} />
        <Route path="/dashboard/users" element={<ProtectedRoute allowedRoles={["ADMINISTRADOR"]}><UsersPage /></ProtectedRoute>} />
        <Route path="/dashboard/roles" element={<ProtectedRoute allowedRoles={["ADMINISTRADOR"]}><RolesPage /></ProtectedRoute>} />
        <Route path="/dashboard/guides" element={<ProtectedRoute allowedRoles={["ADMINISTRADOR"]}><GuidesPage /></ProtectedRoute>} />
        <Route path="/dashboard/tours" element={<ProtectedRoute allowedRoles={["ADMINISTRADOR", "GUIA", "TURISTA"]}><ToursPage /></ProtectedRoute>} />
        <Route path="/dashboard/tour-types" element={<ProtectedRoute allowedRoles={["ADMINISTRADOR"]}><TourTypesPage /></ProtectedRoute>} />
        <Route path="/dashboard/bookings" element={<ProtectedRoute allowedRoles={["ADMINISTRADOR", "GUIA", "TURISTA"]}><BookingsPage /></ProtectedRoute>} />
        <Route path="/dashboard/clients" element={<ProtectedRoute allowedRoles={["ADMINISTRADOR"]}><ClientsPage /></ProtectedRoute>} />
        <Route path="/dashboard/sales" element={<ProtectedRoute allowedRoles={["ADMINISTRADOR"]}><SalesPage /></ProtectedRoute>} />
        <Route path="/dashboard/groups" element={<ProtectedRoute allowedRoles={["ADMINISTRADOR", "GUIA"]}><GroupsPage /></ProtectedRoute>} />
        <Route path="/dashboard/payments" element={<ProtectedRoute allowedRoles={["ADMINISTRADOR", "TURISTA"]}><PaymentsPage /></ProtectedRoute>} />
        <Route path="/dashboard/reports" element={<ProtectedRoute allowedRoles={["ADMINISTRADOR"]}><Navigate to="/admin/dashboard" replace /></ProtectedRoute>} />
        <Route path="/dashboard/settings" element={<ProtectedRoute allowedRoles={["ADMINISTRADOR", "GUIA", "TURISTA"]}><SettingsPage /></ProtectedRoute>} />

        {/* 2. MÓDULO EXCLUSIVO GUÍA TURÍSTICO (/guia/*) */}
        <Route path="/guia" element={<ProtectedRoute allowedRoles={["GUIA"]}><Navigate to="/guia/dashboard" replace /></ProtectedRoute>} />
        <Route path="/guia/dashboard" element={<ProtectedRoute allowedRoles={["GUIA"]}><GuidePortalPage /></ProtectedRoute>} />
        <Route path="/guia/mis-tours" element={<ProtectedRoute allowedRoles={["GUIA"]}><GuidePortalPage /></ProtectedRoute>} />
        <Route path="/guia/mis-salidas" element={<ProtectedRoute allowedRoles={["GUIA"]}><GuidePortalPage /></ProtectedRoute>} />
        <Route path="/guia/participantes" element={<ProtectedRoute allowedRoles={["GUIA"]}><GuidePortalPage /></ProtectedRoute>} />
        <Route path="/guia/perfil" element={<ProtectedRoute allowedRoles={["GUIA"]}><GuidePortalPage /></ProtectedRoute>} />

        {/* 3. MÓDULO EXCLUSIVO TURISTA (/turista/*) */}
        <Route path="/turista" element={<ProtectedRoute allowedRoles={["TURISTA"]}><Navigate to="/turista/inicio" replace /></ProtectedRoute>} />
        <Route path="/turista/inicio" element={<ProtectedRoute allowedRoles={["TURISTA"]}><TouristPortalPage /></ProtectedRoute>} />
        <Route path="/turista/tours" element={<ProtectedRoute allowedRoles={["TURISTA"]}><TouristPortalPage /></ProtectedRoute>} />
        <Route path="/turista/reservas" element={<ProtectedRoute allowedRoles={["TURISTA"]}><TouristPortalPage /></ProtectedRoute>} />
        <Route path="/turista/mis-reservas" element={<ProtectedRoute allowedRoles={["TURISTA"]}><TouristPortalPage /></ProtectedRoute>} />
        <Route path="/turista/pagos" element={<ProtectedRoute allowedRoles={["TURISTA"]}><TouristPortalPage /></ProtectedRoute>} />
        <Route path="/turista/perfil" element={<ProtectedRoute allowedRoles={["TURISTA"]}><TouristPortalPage /></ProtectedRoute>} />

        {/* Redirección por defecto */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
