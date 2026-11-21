import { TrendingUp, Calendar, DollarSign, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { api, isApiConfigured } from "@/shared/lib/api";
export const MONTHLY_DATA = [
    { month: "Ene", ventas: 4000000, reservas: 42 },
    { month: "Feb", ventas: 3200000, reservas: 38 },
    { month: "Mar", ventas: 5100000, reservas: 56 },
    { month: "Abr", ventas: 4700000, reservas: 52 },
    { month: "May", ventas: 6300000, reservas: 68 },
    { month: "Jun", ventas: 5800000, reservas: 63 },
];
export const TOURS_PERFORMANCE = [
    { tour: "Comuna 13", reservas: 68, ingresos: 30600000 },
    { tour: "City Tour", reservas: 54, ingresos: 32400000 },
    { tour: "Food Tour", reservas: 41, ingresos: 22550000 },
    { tour: "Pablo Escobar", reservas: 29, ingresos: 23200000 },
    { tour: "Grafiti Tour", reservas: 35, ingresos: 12250000 },
];
export const GUIDES_PERFORMANCE = [
    { guia: "Carlos Muñoz", tours: 28, rating: 4.9 },
    { guia: "Andrés Patiño", tours: 22, rating: 4.7 },
    { guia: "Luisa Zuluaga", tours: 18, rating: 4.8 },
    { guia: "José Gutiérrez", tours: 25, rating: 4.9 },
    { guia: "Patricia López", tours: 15, rating: 4.5 },
];
export const REPORT_TYPES = [
    { value: "ventas", label: "Ventas" },
    { value: "tours", label: "Tours" },
    { value: "guias", label: "Guías" },
    { value: "clientes", label: "Clientes" },
];
const emptyReportData = () => ({ monthly: [], tours: [], guides: [], kpis: null });

export async function fetchReportData(dateStart, dateEnd) {
    if (!isApiConfigured) return { monthly: MONTHLY_DATA, tours: TOURS_PERFORMANCE, guides: GUIDES_PERFORMANCE, kpis: null };
    const query = new URLSearchParams();
    if (dateStart) query.set("from", dateStart);
    if (dateEnd) query.set("to", dateEnd);
    const [kpis, sales, topTours, departures, guides] = await Promise.all([
        api.get("/reports/kpis"),
        api.get(`/reports/sales${query.size ? `?${query}` : ""}`),
        api.get("/reports/top-tours"),
        api.get("/departures"),
        api.get("/guides"),
    ]);
    const monthlyMap = new Map();
    sales.forEach((sale) => {
        const date = new Date(sale.fecha_venta);
        if (Number.isNaN(date.getTime())) return;
        const key = `${date.getFullYear()}-${date.getMonth()}`;
        const month = date.toLocaleDateString("es-CO", { month: "short", year: "numeric" });
        const current = monthlyMap.get(key) ?? { month, ventas: 0, reservas: 0 };
        current.ventas += Number(sale.total ?? 0);
        current.reservas += 1;
        monthlyMap.set(key, current);
    });
    const toursMap = new Map();
    topTours.forEach((booking) => {
        const tourNombre = booking.tour_nombre || booking.salidas_tour?.tours?.nombre;
        const id = booking.id_tour ?? booking.salidas_tour?.id_tour ?? tourNombre;
        if (!tourNombre || id == null) return;
        const current = toursMap.get(id) ?? { tour: tourNombre, reservas: 0, ingresos: 0 };
        current.reservas += 1;
        current.ingresos += Number(booking.total ?? 0);
        toursMap.set(id, current);
    });
    const guideCounts = new Map();
    departures.forEach((departure) => {
        if (departure.id_guia == null) return;
        guideCounts.set(departure.id_guia, (guideCounts.get(departure.id_guia) ?? 0) + 1);
    });
    const guideRows = guides.map((guide) => ({
        guia: `${guide.firstName ?? ""} ${guide.lastName ?? ""}`.trim(),
        tours: guideCounts.get(guide.id_guia) ?? 0,
        rating: Number(guide.rating ?? 0),
    }));
    return {
        monthly: [...monthlyMap.values()].sort((a, b) => a.month.localeCompare(b.month, "es")),
        tours: [...toursMap.values()].sort((a, b) => b.reservas - a.reservas),
        guides: guideRows.sort((a, b) => b.tours - a.tours),
        kpis,
    };
}
export function exportReportsCSV(data, filename = "reporte", headers) {
    let csvContent = "";
    if (headers && headers.length > 0) {
        csvContent = headers.join(",") + "\n";
    }
    if (data && data.length > 0) {
        const rows = data.map((row) => {
            return Object.values(row).map((v) => {
                const str = String(v ?? "");
                return str.includes(",") ? `"${str}"` : str;
            }).join(",");
        });
        csvContent += rows.join("\n");
    }
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${filename}-${new Date().toISOString().split("T")[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
}
export function exportPDF(reportType) {
    toast.success(`Generando PDF de ${reportType}...`);
}
export const reportServices = {
    computeSummary(data = emptyReportData()) {
        const monthly = data.monthly ?? [];
        const guidesRows = data.guides ?? [];
        const totalRevenue = Number(data.kpis?.ingresos ?? monthly.reduce((s, m) => s + Number(m.ventas ?? 0), 0));
        const totalBookings = Number(data.kpis?.reservas ?? monthly.reduce((s, m) => s + Number(m.reservas ?? 0), 0));
        const guides = data.kpis?.guias ?? guidesRows.length;
        const avgRating = guidesRows.length ? guidesRows.reduce((s, g) => s + Number(g.rating ?? 0), 0) / guidesRows.length : 0;
        return {
            totalRevenue: `$${totalRevenue.toLocaleString()}`,
            totalBookings,
            guides,
            avgRating: avgRating.toFixed(1),
            stats: [
                { title: "Ingresos Totales", value: `$${totalRevenue.toLocaleString()}`, icon: DollarSign, color: "text-primary", trend: "up", change: "+18%" },
                { title: "Reservas", value: totalBookings, icon: Calendar, color: "text-success", trend: "up", change: "+12%" },
                { title: "Guías Activos", value: guides, icon: UserCheck, color: "text-secondary", trend: "up", change: "+5%" },
                { title: "Rating Promedio", value: avgRating.toFixed(1), icon: TrendingUp, color: "text-warning", trend: "up", change: "+0.2" },
            ],
        };
    },
    exportByType(reportType, dateStart, dateEnd, reportData = emptyReportData()) {
        let data = [];
        let filename = `reporte-${reportType}`;
        let headers = [];
        switch (reportType) {
            case "ventas":
                data = (reportData.monthly ?? MONTHLY_DATA).map((m) => ({ ...m, ventasFormateado: `$${m.ventas.toLocaleString()}` }));
                headers = ["Mes", "Ventas", "Reservas", "Ventas Formateado"];
                filename = `ventas-${dateStart || "inicio"}-${dateEnd || "fin"}`;
                break;
            case "tours":
                data = (reportData.tours ?? TOURS_PERFORMANCE).map((t) => ({ ...t, ingresosFormateado: `$${t.ingresos.toLocaleString()}` }));
                headers = ["Tour", "Reservas", "Ingresos", "Ingresos Formateado"];
                filename = `rendimiento-tours-${dateStart || "inicio"}-${dateEnd || "fin"}`;
                break;
            case "guias":
                data = reportData.guides ?? GUIDES_PERFORMANCE;
                headers = ["Guía", "Tours", "Rating"];
                filename = `rendimiento-guias-${dateStart || "inicio"}-${dateEnd || "fin"}`;
                break;
            case "clientes":
                data = (reportData.monthly ?? MONTHLY_DATA).map((m) => ({ mes: m.month, clientesAtendidos: m.reservas ?? 0 }));
                headers = ["Mes", "Clientes Atendidos"];
                filename = `clientes-${dateStart || "inicio"}-${dateEnd || "fin"}`;
                break;
            default:
                data = MONTHLY_DATA;
                headers = ["Mes", "Ventas", "Reservas"];
        }
        exportReportsCSV(data, filename, headers);
        toast.success(`Reporte de ${reportType} exportado a CSV`);
        return data;
    },
};
