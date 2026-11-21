import { useEffect, useState } from "react";
import { toast } from "sonner";
import { DashboardLayout } from "@/features/admin/layout/components/AdminLayout";
import { PageHeader } from "@/features/admin/components/PageHeader";
import { DashboardKpiGrid } from "../components/DashboardKpiGrid";
import { DashboardSalesChart } from "../components/DashboardSalesChart";
import { DashboardPopularTours } from "../components/DashboardPopularTours";
import { DashboardRecentActivity } from "../components/DashboardRecentActivity";
import { DashboardUpcomingTours } from "../components/DashboardUpcomingTours";
import { ReportsContent } from "@/features/admin/reportes/pages/ReportsPage";
import { api, isApiConfigured } from "@/shared/lib/api";
import { kpiData, salesData, toursData, recentActivity, upcomingTours } from "../layoutServices";
export function DashboardPage() {
  const [dashboard, setDashboard] = useState({ stats: kpiData, sales: salesData, tours: toursData, activity: recentActivity, upcoming: upcomingTours });
  useEffect(() => {
    if (!isApiConfigured) return;
    let active = true;
    const loadDashboard = async () => {
      try {
        const [kpis, sales, bookings, departures] = await Promise.all([
          api.get("/reports/kpis"),
          api.get("/reports/sales"),
          api.get("/bookings"),
          api.get("/departures"),
        ]);
        const monthly = new Map();
        sales.forEach((sale) => {
          const date = new Date(sale.fecha_venta);
          if (Number.isNaN(date.getTime())) return;
          const key = `${date.getFullYear()}-${date.getMonth()}`;
          const row = monthly.get(key) ?? { month: date.toLocaleDateString("es-CO", { month: "short" }), ventas: 0, reservas: 0 };
          row.ventas += Number(sale.total ?? 0);
          row.reservas += 1;
          monthly.set(key, row);
        });
        const tours = new Map();
        bookings.forEach((booking) => {
          const name = booking.salida_tour_nombre || booking.salidas_tour?.tours?.nombre;
          if (!name) return;
          tours.set(name, (tours.get(name) ?? 0) + 1);
        });
        const activities = [...bookings]
          .sort((a, b) => new Date(b.fecha_reserva) - new Date(a.fecha_reserva))
          .slice(0, 4)
          .map((booking) => ({
            id: booking.id_reserva,
            action: "Nueva reserva",
            description: `${booking.codigo_reserva} · ${booking.salida_tour_nombre || booking.salidas_tour?.tours?.nombre || "Tour"}`,
            time: booking.fecha_reserva ? String(booking.fecha_reserva).slice(0, 10) : "",
            type: "booking",
          }));
        const today = new Date().toISOString().slice(0, 10);
        const departureRows = departures
          .filter((departure) => departure.fecha_salida >= today)
          .sort((a, b) => `${a.fecha_salida} ${a.hora_salida}`.localeCompare(`${b.fecha_salida} ${b.hora_salida}`))
          .slice(0, 3)
          .map((departure, index) => {
            const hour = Number(String(departure.hora_salida).slice(0, 2));
            return {
              timeNumber: String(hour % 12 || 12),
              timePeriod: hour >= 12 ? "PM" : "AM",
              tourName: departure.tour_nombre || departure.tours?.nombre || "Tour",
              people: Math.max(0, Number(departure.cupo_maximo ?? 0) - Number(departure.cupos_disponibles ?? 0)),
              variant: index === 0 ? "primary" : "muted",
              badge: index === 0 ? "default" : "outline",
            };
          });
        const stats = [
          { ...kpiData[0], value: Number(kpis.tours ?? 0).toLocaleString("es-CO") },
          { ...kpiData[1], value: Number(kpis.tours_activos ?? 0).toLocaleString("es-CO") },
          { ...kpiData[2], value: Number(kpis.clientes ?? kpis.turistas ?? 0).toLocaleString("es-CO") },
          { ...kpiData[3], value: `$${Number(kpis.ingresos ?? 0).toLocaleString("es-CO")}` },
        ];
        if (active) setDashboard({
          stats,
          sales: [...monthly.values()].slice(-6),
          tours: [...tours.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 5),
          activity: activities,
          upcoming: departureRows,
        });
      } catch (error) {
        if (active) toast.error(error.message || "No se pudo cargar el dashboard");
      }
    };
    loadDashboard();
    return () => { active = false; };
  }, []);
    return (<DashboardLayout>
      <div className="space-y-6">
        <PageHeader title="Dashboard" subtitle="Bienvenido de nuevo, aquí está tu resumen"/>

        <DashboardKpiGrid stats={dashboard.stats} />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <DashboardSalesChart data={dashboard.sales} />
          <DashboardPopularTours data={dashboard.tours} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <DashboardRecentActivity items={dashboard.activity} />
          <DashboardUpcomingTours items={dashboard.upcoming} />
        </div>

        <section className="space-y-4 border-t pt-6">
          <PageHeader title="Reportes y análisis" subtitle="Métricas, tendencias y rendimiento del negocio" />
          <ReportsContent />
        </section>
      </div>
    </DashboardLayout>);
}
