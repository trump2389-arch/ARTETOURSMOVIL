import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/shared/components/ui/card";
import { Button } from "@/shared/components/ui/button";
import {
    Form,
    FormControl,
    FormField,
    FormItem,
    FormLabel,
    FormMessage,
} from "@/shared/components/ui/form";
import { Input } from "@/shared/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { Download, Filter, RotateCcw, TrendingUp, MapPin, Award } from "lucide-react";
import { StatsGrid } from "@/features/admin/components/StatCard";
import { MONTHLY_DATA, TOURS_PERFORMANCE, GUIDES_PERFORMANCE, REPORT_TYPES } from "../reportServices";
import { reportFiltersSchema } from "@/features/admin/configuracion/validations/settingsValidation";

const formatCompactCurrency = (value) => {
    const num = Number(value ?? 0);
    if (Math.abs(num) >= 1_000_000) return `$${(num / 1_000_000).toFixed(1)}M`;
    if (Math.abs(num) >= 1_000) return `$${Math.round(num / 1_000)}k`;
    return `$${num.toLocaleString("es-CO")}`;
};

const tooltipStyle = {
    backgroundColor: "hsl(var(--card))",
    borderColor: "hsl(var(--border))",
    borderRadius: "0.75rem",
    boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.12)",
    color: "hsl(var(--foreground))",
    fontSize: "0.8125rem",
};

export function ReportsFilters({
    reportType,
    onReportTypeChange,
    dateStart,
    onDateStartChange,
    dateEnd,
    onDateEndChange,
    onGenerate,
    onExport,
    hasActiveFilters = false,
    onClearFilters,
}) {
    const form = useForm({
        resolver: zodResolver(reportFiltersSchema),
        defaultValues: {
            reportType: reportType,
            startDate: dateStart,
            endDate: dateEnd,
        },
        mode: "onTouched",
    });

    useEffect(() => {
        form.reset({
            reportType: reportType ?? "",
            startDate: dateStart ?? "",
            endDate: dateEnd ?? "",
        });
    }, [reportType, dateStart, dateEnd, form]);

    const handleReportTypeChange = (value) => {
        form.setValue("reportType", value, { shouldValidate: true });
        onReportTypeChange(value);
    };

    const handleStartDateChange = (e) => {
        const value = e.target.value;
        form.setValue("startDate", value, { shouldValidate: true });
        onDateStartChange(value);
    };

    const handleEndDateChange = (e) => {
        const value = e.target.value;
        form.setValue("endDate", value, { shouldValidate: true });
        onDateEndChange(value);
    };

    const handleInternalGenerate = (validatedData) => {
        onDateStartChange(validatedData.startDate);
        onDateEndChange(validatedData.endDate);
        onReportTypeChange(validatedData.reportType);
        onGenerate();
    };

    return (
        <Card className="border-border/80 shadow-sm">
            <CardHeader className="pb-3 border-b bg-muted/20">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <CardTitle className="text-base font-semibold tracking-tight">
                            Parámetros del Reporte
                        </CardTitle>
                        <CardDescription className="text-xs mt-0.5">
                            Selecciona el tipo de análisis y el rango de fechas para actualizar o exportar los datos
                        </CardDescription>
                    </div>
                    {hasActiveFilters && typeof onClearFilters === "function" && (
                        <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={onClearFilters}
                            className="h-8 text-xs text-muted-foreground hover:text-foreground gap-1.5"
                        >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Restablecer filtros
                        </Button>
                    )}
                </div>
            </CardHeader>
            <CardContent className="pt-5">
                <Form {...form}>
                    <form onSubmit={form.handleSubmit(handleInternalGenerate)}>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
                            <FormField
                                control={form.control}
                                name="reportType"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                            Tipo de reporte
                                        </FormLabel>
                                        <Select
                                            onValueChange={(v) => {
                                                field.onChange(v);
                                                handleReportTypeChange(v);
                                            }}
                                            defaultValue={field.value}
                                            value={field.value}
                                        >
                                            <FormControl>
                                                <SelectTrigger>
                                                    <SelectValue placeholder="Seleccionar" />
                                                </SelectTrigger>
                                            </FormControl>
                                            <SelectContent>
                                                {REPORT_TYPES.map((r) => (
                                                    <SelectItem key={r.value} value={r.value}>
                                                        {r.label}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField
                                control={form.control}
                                name="startDate"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                            Desde
                                        </FormLabel>
                                        <FormControl>
                                            <Input
                                                type="date"
                                                {...field}
                                                onChange={(e) => {
                                                    field.onChange(e.target.value);
                                                    handleStartDateChange(e);
                                                }}
                                            />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <FormField
                                control={form.control}
                                name="endDate"
                                render={({ field }) => (
                                    <FormItem>
                                        <FormLabel className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                                            Hasta
                                        </FormLabel>
                                        <FormControl>
                                            <Input
                                                type="date"
                                                {...field}
                                                onChange={(e) => {
                                                    field.onChange(e.target.value);
                                                    handleEndDateChange(e);
                                                }}
                                            />
                                        </FormControl>
                                        <FormMessage />
                                    </FormItem>
                                )}
                            />
                            <Button type="submit" className="w-full">
                                <Filter className="h-4 w-4 mr-2" />
                                Generar
                            </Button>
                            <Button variant="outline" type="button" onClick={onExport} className="w-full">
                                <Download className="h-4 w-4 mr-2" />
                                Exportar Excel
                            </Button>
                        </div>
                    </form>
                </Form>
            </CardContent>
        </Card>
    );
}

export function MonthlyChart({ data = MONTHLY_DATA }) {
    return (
        <Card className="border-border/80 shadow-sm overflow-hidden">
            <CardHeader className="pb-3 border-b bg-muted/20">
                <div className="flex items-center gap-2.5">
                    <div className="h-8 w-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                        <TrendingUp className="h-4 w-4" />
                    </div>
                    <div>
                        <CardTitle className="text-base font-semibold tracking-tight">
                            Ingresos vs Reservas (Mensual)
                        </CardTitle>
                        <CardDescription className="text-xs">
                            Evolución mensual de ventas y volumen de reservas
                        </CardDescription>
                    </div>
                </div>
            </CardHeader>
            <CardContent className="pt-5">
                <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={data} margin={{ top: 8, right: 20, left: 8, bottom: 4 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                        <XAxis
                            dataKey="month"
                            tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }}
                            axisLine={{ stroke: "hsl(var(--border))" }}
                            tickLine={false}
                        />
                        <YAxis
                            yAxisId="left"
                            tickFormatter={formatCompactCurrency}
                            tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }}
                            axisLine={false}
                            tickLine={false}
                            width={68}
                        />
                        <YAxis
                            yAxisId="right"
                            orientation="right"
                            tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }}
                            axisLine={false}
                            tickLine={false}
                            width={40}
                        />
                        <Tooltip
                            contentStyle={tooltipStyle}
                            formatter={(value, name) =>
                                name === "Ventas"
                                    ? [`$${Number(value ?? 0).toLocaleString("es-CO")}`, name]
                                    : [Number(value ?? 0).toLocaleString("es-CO"), name]
                            }
                        />
                        <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
                        <Line
                            yAxisId="left"
                            type="monotone"
                            dataKey="ventas"
                            name="Ventas"
                            stroke="#f97316"
                            strokeWidth={2.5}
                            dot={{ r: 4, fill: "#f97316", strokeWidth: 2, stroke: "#ffffff" }}
                            activeDot={{ r: 6 }}
                        />
                        <Line
                            yAxisId="right"
                            type="monotone"
                            dataKey="reservas"
                            name="Reservas"
                            stroke="#0f766e"
                            strokeWidth={2.5}
                            dot={{ r: 4, fill: "#0f766e", strokeWidth: 2, stroke: "#ffffff" }}
                            activeDot={{ r: 6 }}
                        />
                    </LineChart>
                </ResponsiveContainer>
            </CardContent>
        </Card>
    );
}

export function ToursChart({ data = TOURS_PERFORMANCE }) {
    return (
        <Card className="border-border/80 shadow-sm overflow-hidden">
            <CardHeader className="pb-3 border-b bg-muted/20">
                <div className="flex items-center gap-2.5">
                    <div className="h-8 w-8 rounded-lg bg-amber-500/15 text-amber-600 flex items-center justify-center shrink-0">
                        <MapPin className="h-4 w-4" />
                    </div>
                    <div>
                        <CardTitle className="text-base font-semibold tracking-tight">
                            Top Tours
                        </CardTitle>
                        <CardDescription className="text-xs">
                            Comparativa de reservas registradas por tour
                        </CardDescription>
                    </div>
                </div>
            </CardHeader>
            <CardContent className="pt-5">
                <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={data} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                        <XAxis
                            dataKey="tour"
                            tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
                            axisLine={{ stroke: "hsl(var(--border))" }}
                            tickLine={false}
                        />
                        <YAxis
                            tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }}
                            axisLine={false}
                            tickLine={false}
                            allowDecimals={false}
                        />
                        <Tooltip contentStyle={tooltipStyle} />
                        <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
                        <Bar
                            dataKey="reservas"
                            name="Reservas"
                            fill="#f97316"
                            radius={[6, 6, 0, 0]}
                            maxBarSize={44}
                        />
                    </BarChart>
                </ResponsiveContainer>
            </CardContent>
        </Card>
    );
}

export function GuidesChart({ data = GUIDES_PERFORMANCE }) {
    return (
        <Card className="border-border/80 shadow-sm overflow-hidden">
            <CardHeader className="pb-3 border-b bg-muted/20">
                <div className="flex items-center gap-2.5">
                    <div className="h-8 w-8 rounded-lg bg-emerald-500/15 text-emerald-600 flex items-center justify-center shrink-0">
                        <Award className="h-4 w-4" />
                    </div>
                    <div>
                        <CardTitle className="text-base font-semibold tracking-tight">
                            Desempeño de Guías
                        </CardTitle>
                        <CardDescription className="text-xs">
                            Tours realizados y calificación promedio por guía
                        </CardDescription>
                    </div>
                </div>
            </CardHeader>
            <CardContent className="pt-5">
                <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={data} layout="vertical" margin={{ top: 8, right: 16, left: 8, bottom: 4 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" horizontal={false} />
                        <XAxis
                            type="number"
                            tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }}
                            axisLine={{ stroke: "hsl(var(--border))" }}
                            tickLine={false}
                        />
                        <YAxis
                            dataKey="guia"
                            type="category"
                            width={120}
                            tick={{ fontSize: 12, fill: "hsl(var(--muted-foreground))" }}
                            axisLine={false}
                            tickLine={false}
                        />
                        <Tooltip contentStyle={tooltipStyle} />
                        <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
                        <Bar dataKey="tours" name="Tours" fill="#0f766e" radius={[0, 6, 6, 0]} barSize={14} />
                        <Bar dataKey="rating" name="Rating" fill="#f59e0b" radius={[0, 6, 6, 0]} barSize={14} />
                    </BarChart>
                </ResponsiveContainer>
            </CardContent>
        </Card>
    );
}

export { StatsGrid as ReportsStatsGrid };
