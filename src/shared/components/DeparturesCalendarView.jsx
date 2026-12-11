import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, Clock, Users } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Badge } from "@/shared/components/ui/badge";

const WEEKDAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const MONTHS_ES = [
    "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
    "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

function getDepartureTone(dep) {
    const estado = String(dep.estado ?? "").toUpperCase();
    const disp = Number(dep.cupos_disponibles ?? 0);
    const max = Math.max(1, Number(dep.cupo_maximo ?? 1));
    if (estado === "CANCELADA") {
        return { bg: "bg-rose-100 text-rose-800 border-rose-300", dot: "bg-rose-500", label: "Cancelada" };
    }
    if (estado === "FINALIZADA") {
        return { bg: "bg-slate-100 text-slate-700 border-slate-300", dot: "bg-slate-500", label: "Finalizada" };
    }
    if (estado === "EN_CURSO") {
        return { bg: "bg-sky-100 text-sky-900 border-sky-400", dot: "bg-sky-600", label: "En curso" };
    }
    if (estado === "COMPLETA" || disp <= 0) {
        return { bg: "bg-orange-100 text-orange-900 border-orange-300", dot: "bg-orange-600", label: "Completa" };
    }
    if (disp / max <= 0.3 || disp <= 3) {
        return { bg: "bg-amber-100 text-amber-900 border-amber-300", dot: "bg-amber-500", label: "Pocos cupos" };
    }
    return { bg: "bg-emerald-100 text-emerald-900 border-emerald-300", dot: "bg-emerald-600", label: "Disponible" };
}

export function DeparturesCalendarView({ departures = [], onSelectDeparture }) {
    const initialDate = useMemo(() => {
        const firstDateStr = departures
            .map((d) => String(d.fecha_salida ?? d.date ?? "").slice(0, 10))
            .find((str) => /^\d{4}-\d{2}-\d{2}$/.test(str));
        if (firstDateStr) {
            const [y, m] = firstDateStr.split("-").map(Number);
            return new Date(y, m - 1, 1);
        }
        const now = new Date();
        return new Date(now.getFullYear(), now.getMonth(), 1);
    }, [departures.length]);

    const [cursor, setCursor] = useState(initialDate);
    const [selectedDayKey, setSelectedDayKey] = useState(null);

    const year = cursor.getFullYear();
    const month = cursor.getMonth();

    const byDate = useMemo(() => {
        const map = new Map();
        for (const dep of departures) {
            const key = String(dep.fecha_salida ?? dep.date ?? "").slice(0, 10);
            if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) continue;
            if (!map.has(key)) map.set(key, []);
            map.get(key).push(dep);
        }
        return map;
    }, [departures]);

    const cells = useMemo(() => {
        const firstDayOfMonth = new Date(year, month, 1);
        const startOffset = (firstDayOfMonth.getDay() + 6) % 7; // lunes = 0
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const result = [];
        for (let i = 0; i < startOffset; i++) result.push(null);
        for (let day = 1; day <= daysInMonth; day++) {
            const key = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
            result.push({ day, key, items: byDate.get(key) ?? [] });
        }
        return result;
    }, [year, month, byDate]);

    const todayKey = new Date().toISOString().slice(0, 10);
    const selectedDayItems = selectedDayKey ? (byDate.get(selectedDayKey) ?? []) : [];

    return (
        <div className="space-y-4">
            {/* Controles del mes y leyenda */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setCursor(new Date(year, month - 1, 1))}
                    >
                        <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <h3 className="font-semibold text-base min-w-[160px] text-center">
                        {MONTHS_ES[month]} {year}
                    </h3>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setCursor(new Date(year, month + 1, 1))}
                    >
                        <ChevronRight className="h-4 w-4" />
                    </Button>
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-xs"
                        onClick={() => {
                            const now = new Date();
                            setCursor(new Date(now.getFullYear(), now.getMonth(), 1));
                            setSelectedDayKey(todayKey);
                        }}
                    >
                        Hoy
                    </Button>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-600" /> Disponible</span>
                    <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Pocos cupos</span>
                    <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-orange-600" /> Completa</span>
                    <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-sky-600" /> En curso</span>
                    <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-slate-500" /> Finalizada</span>
                </div>
            </div>

            {/* Cuadrícula del mes */}
            <div className="rounded-xl border overflow-hidden">
                <div className="grid grid-cols-7 bg-muted/40 border-b">
                    {WEEKDAYS.map((day) => (
                        <div key={day} className="py-2 text-center text-xs font-semibold text-muted-foreground">
                            {day}
                        </div>
                    ))}
                </div>
                <div className="grid grid-cols-7">
                    {cells.map((cell, idx) => {
                        if (!cell) {
                            return <div key={`empty-${idx}`} className="min-h-[86px] border-r border-b bg-muted/10" />;
                        }
                        const isToday = cell.key === todayKey;
                        const isSelected = cell.key === selectedDayKey;
                        return (
                            <div
                                key={cell.key}
                                onClick={() => setSelectedDayKey(cell.key)}
                                className={`min-h-[86px] p-1.5 border-r border-b cursor-pointer transition-colors ${
                                    isSelected ? "bg-primary/5 ring-1 ring-inset ring-primary/40" : "hover:bg-muted/20"
                                }`}
                            >
                                <div className="flex items-center justify-between mb-1">
                                    <span
                                        className={`text-xs font-medium inline-flex items-center justify-center w-6 h-6 rounded-full ${
                                            isToday ? "bg-primary text-primary-foreground font-bold" : "text-foreground"
                                        }`}
                                    >
                                        {cell.day}
                                    </span>
                                    {cell.items.length > 0 && (
                                        <span className="text-[10px] font-semibold text-muted-foreground">
                                            {cell.items.length}
                                        </span>
                                    )}
                                </div>
                                <div className="space-y-1">
                                    {cell.items.slice(0, 2).map((dep) => {
                                        const tone = getDepartureTone(dep);
                                        const hora = String(dep.hora_salida ?? "").slice(0, 5);
                                        return (
                                            <button
                                                key={dep.id_salida ?? dep.id}
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setSelectedDayKey(cell.key);
                                                    onSelectDeparture?.(dep);
                                                }}
                                                className={`w-full text-left px-1.5 py-0.5 rounded border text-[10px] font-medium truncate block ${tone.bg}`}
                                                title={`${dep.tour_nombre || "Tour"} · ${hora} · ${dep.cupos_disponibles}/${dep.cupo_maximo} cupos`}
                                            >
                                                {hora ? `${hora} ` : ""}{dep.tour_nombre || `Salida #${dep.id_salida}`}
                                            </button>
                                        );
                                    })}
                                    {cell.items.length > 2 && (
                                        <span className="text-[10px] text-primary font-medium block px-1">
                                            +{cell.items.length - 2} más
                                        </span>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>

            {/* Detalle del día seleccionado */}
            {selectedDayKey && (
                <div className="rounded-xl border bg-muted/20 p-4 space-y-2.5">
                    <div className="flex items-center justify-between">
                        <p className="text-sm font-semibold flex items-center gap-1.5">
                            <CalendarIcon className="h-4 w-4 text-primary" />
                            Salidas del {selectedDayKey} ({selectedDayItems.length})
                        </p>
                    </div>
                    {selectedDayItems.length === 0 ? (
                        <p className="text-xs text-muted-foreground">No hay salidas programadas para esta fecha.</p>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {selectedDayItems.map((dep) => {
                                const tone = getDepartureTone(dep);
                                const occupied = Math.max(0, Number(dep.cupo_maximo ?? 0) - Number(dep.cupos_disponibles ?? 0));
                                return (
                                    <div
                                        key={dep.id_salida ?? dep.id}
                                        onClick={() => onSelectDeparture?.(dep)}
                                        className="rounded-lg border bg-background p-3 flex items-center justify-between gap-2 cursor-pointer hover:border-primary/40 transition-colors text-xs"
                                    >
                                        <div className="space-y-0.5 min-w-0">
                                            <p className="font-semibold text-sm truncate">
                                                {dep.tour_nombre || `Salida #${dep.id_salida}`}
                                            </p>
                                            <p className="text-muted-foreground flex items-center gap-2">
                                                <span className="inline-flex items-center gap-1">
                                                    <Clock className="h-3 w-3" /> {String(dep.hora_salida ?? "09:00").slice(0, 5)}
                                                </span>
                                                <span className="inline-flex items-center gap-1">
                                                    <Users className="h-3 w-3" /> {occupied}/{dep.cupo_maximo} ocupados
                                                </span>
                                            </p>
                                        </div>
                                        <Badge variant="outline" className={`shrink-0 ${tone.bg}`}>
                                            {tone.label}
                                        </Badge>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
