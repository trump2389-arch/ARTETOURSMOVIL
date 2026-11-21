import { Card, CardContent } from "@/shared/components/ui/card";
import { Label } from "@/shared/components/ui/label";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/shared/components/ui/select";
import { Button } from "@/shared/components/ui/button";
import { X } from "lucide-react";
import { SALIDA_STATUS_OPTIONS, mockTours } from "../tourServices";
import { mockGuides } from "@/features/admin/guias/guideServices";

const STATUS_FILTER_OPTIONS = SALIDA_STATUS_OPTIONS;

export function GroupsFilters({ filters, setFilters, onClear }) {
    const allStatuses = STATUS_FILTER_OPTIONS;
    const allGuides = [
        { value: "all", label: "Todos los guías" },
        ...mockGuides.map((guide) => ({ value: String(guide.id_guia ?? guide.id), label: [guide.firstName, guide.lastName].filter(Boolean).join(" ") || guide.nombre || guide.name || "Guía" })),
    ];
    const allTours = [
        { value: "all", label: "Todos los tours" },
        ...mockTours.map((tour) => ({ value: String(tour.id_tour ?? tour.id), label: tour.nombre ?? tour.name })),
    ];

    return (
        <Card>
            <CardContent className="pt-6">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div className="space-y-2">
                        <Label>Estado</Label>
                        <Select
                            value={filters.estado}
                            onValueChange={(value) =>
                                setFilters({ ...filters, estado: value })
                            }
                        >
                            <SelectTrigger>
                                <SelectValue placeholder="Seleccionar estado" />
                            </SelectTrigger>
                            <SelectContent>
                                {allStatuses.map((opt) => (
                                    <SelectItem
                                        key={opt.value}
                                        value={opt.value}
                                    >
                                        {opt.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="space-y-2">
                        <Label>Tour</Label>
                        <Select
                            value={filters.id_tour}
                            onValueChange={(value) =>
                                setFilters({ ...filters, id_tour: value })
                            }
                        >
                            <SelectTrigger>
                                <SelectValue placeholder="Seleccionar tour" />
                            </SelectTrigger>
                            <SelectContent>
                                {allTours.map((opt) => (
                                    <SelectItem
                                        key={opt.value}
                                        value={opt.value}
                                    >
                                        {opt.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="space-y-2">
                        <Label>Guía</Label>
                        <Select
                            value={filters.id_guia}
                            onValueChange={(value) =>
                                setFilters({ ...filters, id_guia: value })
                            }
                        >
                            <SelectTrigger>
                                <SelectValue placeholder="Seleccionar guía" />
                            </SelectTrigger>
                            <SelectContent>
                                {allGuides.map((opt) => (
                                    <SelectItem
                                        key={opt.value}
                                        value={opt.value}
                                    >
                                        {opt.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="flex items-end gap-2">
                        <Button variant="outline" onClick={onClear} className="w-full">
                            <X className="h-4 w-4 mr-2" /> Limpiar
                        </Button>
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}
