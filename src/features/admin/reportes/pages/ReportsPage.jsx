import { DashboardLayout } from "@/features/admin/layout/components/AdminLayout";
import { PageHeader } from "@/features/admin/components/PageHeader";
import { useReportsPage } from "../hooks/useReportsPage";
import { ReportsFilters, MonthlyChart, ToursChart, GuidesChart, ReportsStatsGrid } from "../components/ReportsFilters";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/shared/components/ui/table";
import { Badge } from "@/shared/components/ui/badge";
import { Input } from "@/shared/components/ui/input";
import { EmptyState } from "@/features/admin/components/EmptyState";
import { TablePagination } from "@/features/admin/components/TablePagination";
import { usePagination } from "@/features/admin/hooks/usePagination";
import { CalendarRange, Compass, MapPinned, Search, Star } from "lucide-react";

export function ReportsPage() {
    return (
        <DashboardLayout>
            <ReportsContent />
        </DashboardLayout>
    );
}

export function ReportsContent({ embedded = false }) {
    const state = useReportsPage();
    const monthlyPagination = usePagination(state.tableData.monthly, 5);
    const toursPagination = usePagination(state.tableData.tours, 5);
    const guidesPagination = usePagination(state.tableData.guides, 5);

    const SortableHeader = ({ field, children, sortable, align = "left" }) => (
        <TableHead
            onClick={() => sortable.handleSort(field)}
            className={`cursor-pointer select-none text-xs font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors ${
                align === "right" ? "text-right" : ""
            }`}
        >
            <div className={`flex items-center gap-1 ${align === "right" ? "justify-end" : ""}`}>
                <span>{children}</span>
                {sortable.getSortIcon(field)}
            </div>
        </TableHead>
    );

    const handleGlobalSearch = (value) => {
        state.monthlySearch.setSearchTerm(value);
        state.toursSearch.setSearchTerm(value);
        state.guidesSearch.setSearchTerm(value);
    };

    return (
        <div className="space-y-6">
            <PageHeader
                title="Reportes y Análisis"
                subtitle={
                    embedded
                        ? "Métricas consolidadas, tendencias de ingresos y rendimiento operativo"
                        : "Visualiza métricas clave, tendencias y genera reportes exportables"
                }
            />

            <ReportsStatsGrid stats={state.summary.stats} columns={4} />

            <ReportsFilters
                reportType={state.reportType}
                onReportTypeChange={state.setReportType}
                dateStart={state.dateStart}
                onDateStartChange={state.setDateStart}
                dateEnd={state.dateEnd}
                onDateEndChange={state.setDateEnd}
                onGenerate={state.handleGenerate}
                onExport={state.handleExport}
                hasActiveFilters={state.hasActiveFilters}
                onClearFilters={state.clearFilters}
            />

            {/* Gráficas organizadas en grilla equilibrada sin espacios vacíos */}
            <div className="space-y-6">
                <MonthlyChart data={state.tableData.monthly} />
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <ToursChart data={state.tableData.tours} />
                    <GuidesChart data={state.tableData.guides} />
                </div>
            </div>

            {/* Tablas de detalle con jerarquía visual clara y alineación numérica */}
            <Card className="border-border/80 shadow-sm overflow-hidden">
                <CardHeader className="border-b bg-muted/20 pb-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                            <CardTitle className="text-lg font-semibold tracking-tight">
                                Detalle de Reportes
                            </CardTitle>
                            <CardDescription className="text-xs mt-0.5">
                                Tablas ordenables por columna con los datos consolidados del período seleccionado
                            </CardDescription>
                        </div>
                        <div className="relative w-full sm:w-72">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                            <Input
                                value={state.monthlySearch.searchTerm}
                                onChange={(e) => handleGlobalSearch(e.target.value)}
                                placeholder="Filtrar por mes, tour o guía..."
                                className="pl-9 h-9 bg-background"
                            />
                        </div>
                    </div>
                </CardHeader>

                <CardContent className="space-y-8 pt-6">
                    {/* 1. Resumen Mensual */}
                    <section className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                                <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                                    <CalendarRange className="h-4 w-4" />
                                </div>
                                <div>
                                    <h3 className="text-base font-semibold tracking-tight leading-none">
                                        Resumen Mensual
                                    </h3>
                                    <p className="text-xs text-muted-foreground mt-1">
                                        Ingresos acumulados, reservas y ticket promedio por mes
                                    </p>
                                </div>
                            </div>
                            <Badge variant="secondary" className="font-medium tabular-nums">
                                {state.tableData.monthly.length}{" "}
                                {state.tableData.monthly.length === 1 ? "registro" : "registros"}
                            </Badge>
                        </div>

                        <div className="rounded-xl border border-border overflow-hidden">
                            <Table>
                                <TableHeader className="bg-muted/40">
                                    <TableRow className="hover:bg-transparent">
                                        <SortableHeader field="month" sortable={state.monthlySortable}>
                                            Mes
                                        </SortableHeader>
                                        <SortableHeader field="ventas" sortable={state.monthlySortable} align="right">
                                            Ventas
                                        </SortableHeader>
                                        <SortableHeader field="reservas" sortable={state.monthlySortable} align="right">
                                            Reservas
                                        </SortableHeader>
                                        <TableHead className="text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                            Promedio / Reserva
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {monthlyPagination.paginatedItems.length === 0 ? (
                                        <EmptyState message="No hay registros mensuales para mostrar" colSpan={4} />
                                    ) : (
                                        monthlyPagination.paginatedItems.map((m) => (
                                            <TableRow key={m.id} className="hover:bg-muted/30 transition-colors">
                                                <TableCell className="font-medium capitalize">{m.month}</TableCell>
                                                <TableCell className="text-right font-semibold tabular-nums text-foreground">
                                                    ${Number(m.ventas ?? 0).toLocaleString("es-CO")}
                                                </TableCell>
                                                <TableCell className="text-right tabular-nums">
                                                    {m.reservas}
                                                </TableCell>
                                                <TableCell className="text-right tabular-nums text-muted-foreground">
                                                    ${Math.round(Number(m.ventas ?? 0) / (Number(m.reservas) || 1)).toLocaleString("es-CO")}
                                                </TableCell>
                                            </TableRow>
                                        ))
                                    )}
                                </TableBody>
                            </Table>
                        </div>
                        <TablePagination
                            currentPage={monthlyPagination.currentPage}
                            totalPages={monthlyPagination.totalPages}
                            totalItems={monthlyPagination.totalItems}
                            itemsPerPage={monthlyPagination.itemsPerPage}
                            onPageChange={monthlyPagination.goToPage}
                            onItemsPerPageChange={monthlyPagination.setItemsPerPage}
                            itemsLabel="registros mensuales"
                        />
                    </section>

                    {/* 2. Rendimiento de Tours */}
                    <section className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                                <div className="h-8 w-8 rounded-lg bg-amber-500/15 text-amber-600 flex items-center justify-center shrink-0">
                                    <MapPinned className="h-4 w-4" />
                                </div>
                                <div>
                                    <h3 className="text-base font-semibold tracking-tight leading-none">
                                        Rendimiento de Tours
                                    </h3>
                                    <p className="text-xs text-muted-foreground mt-1">
                                        Volumen de reservas e ingresos generados por experiencia
                                    </p>
                                </div>
                            </div>
                            <Badge variant="secondary" className="font-medium tabular-nums">
                                {state.tableData.tours.length}{" "}
                                {state.tableData.tours.length === 1 ? "tour" : "tours"}
                            </Badge>
                        </div>

                        <div className="rounded-xl border border-border overflow-hidden">
                            <Table>
                                <TableHeader className="bg-muted/40">
                                    <TableRow className="hover:bg-transparent">
                                        <SortableHeader field="tour" sortable={state.toursSortable}>
                                            Tour
                                        </SortableHeader>
                                        <SortableHeader field="reservas" sortable={state.toursSortable} align="right">
                                            Reservas
                                        </SortableHeader>
                                        <SortableHeader field="ingresos" sortable={state.toursSortable} align="right">
                                            Ingresos
                                        </SortableHeader>
                                        <TableHead className="text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                            Promedio / Reserva
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {toursPagination.paginatedItems.length === 0 ? (
                                        <EmptyState message="No hay datos de rendimiento de tours" colSpan={4} />
                                    ) : (
                                        toursPagination.paginatedItems.map((t) => (
                                            <TableRow key={t.id} className="hover:bg-muted/30 transition-colors">
                                                <TableCell className="font-medium">{t.tour}</TableCell>
                                                <TableCell className="text-right tabular-nums">{t.reservas}</TableCell>
                                                <TableCell className="text-right font-semibold tabular-nums text-foreground">
                                                    ${Number(t.ingresos ?? 0).toLocaleString("es-CO")}
                                                </TableCell>
                                                <TableCell className="text-right tabular-nums text-muted-foreground">
                                                    ${Math.round(Number(t.ingresos ?? 0) / (Number(t.reservas) || 1)).toLocaleString("es-CO")}
                                                </TableCell>
                                            </TableRow>
                                        ))
                                    )}
                                </TableBody>
                            </Table>
                        </div>
                        <TablePagination
                            currentPage={toursPagination.currentPage}
                            totalPages={toursPagination.totalPages}
                            totalItems={toursPagination.totalItems}
                            itemsPerPage={toursPagination.itemsPerPage}
                            onPageChange={toursPagination.goToPage}
                            onItemsPerPageChange={toursPagination.setItemsPerPage}
                            itemsLabel="tours"
                        />
                    </section>

                    {/* 3. Rendimiento de Guías */}
                    <section className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5">
                                <div className="h-8 w-8 rounded-lg bg-emerald-500/15 text-emerald-600 flex items-center justify-center shrink-0">
                                    <Compass className="h-4 w-4" />
                                </div>
                                <div>
                                    <h3 className="text-base font-semibold tracking-tight leading-none">
                                        Rendimiento de Guías
                                    </h3>
                                    <p className="text-xs text-muted-foreground mt-1">
                                        Salidas realizadas y valoración de los turistas por guía
                                    </p>
                                </div>
                            </div>
                            <Badge variant="secondary" className="font-medium tabular-nums">
                                {state.tableData.guides.length}{" "}
                                {state.tableData.guides.length === 1 ? "guía" : "guías"}
                            </Badge>
                        </div>

                        <div className="rounded-xl border border-border overflow-hidden">
                            <Table>
                                <TableHeader className="bg-muted/40">
                                    <TableRow className="hover:bg-transparent">
                                        <SortableHeader field="guia" sortable={state.guidesSortable}>
                                            Guía
                                        </SortableHeader>
                                        <SortableHeader field="tours" sortable={state.guidesSortable} align="right">
                                            Tours Realizados
                                        </SortableHeader>
                                        <SortableHeader field="rating" sortable={state.guidesSortable} align="right">
                                            Rating
                                        </SortableHeader>
                                        <TableHead className="text-right text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                            Calificación
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {guidesPagination.paginatedItems.length === 0 ? (
                                        <EmptyState message="No hay datos de rendimiento de guías" colSpan={4} />
                                    ) : (
                                        guidesPagination.paginatedItems.map((g) => {
                                            const ratingNum = Number(g.rating ?? 0);
                                            const isExcellent = ratingNum >= 4.8;
                                            const isVeryGood = ratingNum >= 4.6 && ratingNum < 4.8;
                                            return (
                                                <TableRow key={g.id} className="hover:bg-muted/30 transition-colors">
                                                    <TableCell className="font-medium">{g.guia}</TableCell>
                                                    <TableCell className="text-right font-medium tabular-nums">
                                                        {g.tours}
                                                    </TableCell>
                                                    <TableCell className="text-right">
                                                        <span className="inline-flex items-center justify-end gap-1 font-semibold tabular-nums text-foreground">
                                                            <Star className="h-3.5 w-3.5 text-amber-500 fill-amber-500" />
                                                            {ratingNum.toFixed(1)}
                                                        </span>
                                                    </TableCell>
                                                    <TableCell className="text-right">
                                                        <Badge
                                                            variant="outline"
                                                            className={
                                                                isExcellent
                                                                    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                                                                    : isVeryGood
                                                                        ? "border-primary/40 bg-primary/10 text-primary"
                                                                        : "border-border bg-muted text-muted-foreground"
                                                            }
                                                        >
                                                            {isExcellent ? "Excelente" : isVeryGood ? "Muy bueno" : "Bueno"}
                                                        </Badge>
                                                    </TableCell>
                                                </TableRow>
                                            );
                                        })
                                    )}
                                </TableBody>
                            </Table>
                        </div>
                        <TablePagination
                            currentPage={guidesPagination.currentPage}
                            totalPages={guidesPagination.totalPages}
                            totalItems={guidesPagination.totalItems}
                            itemsPerPage={guidesPagination.itemsPerPage}
                            onPageChange={guidesPagination.goToPage}
                            onItemsPerPageChange={guidesPagination.setItemsPerPage}
                            itemsLabel="guías"
                        />
                    </section>
                </CardContent>
            </Card>
        </div>
    );
}
