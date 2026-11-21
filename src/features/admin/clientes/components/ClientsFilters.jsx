import { Card, CardContent } from "@/shared/components/ui/card";
import { Label } from "@/shared/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";
import { Button } from "@/shared/components/ui/button";
import { X } from "lucide-react";
import { CLIENT_STATUS_OPTIONS } from "@/features/admin/clientes/clientServices";
import { NATIONALITY_OPTIONS } from "@/shared/constants/dbEnums";
export function ClientsFilters({ filters, setFilters, onClear }) {
    const allStatuses = CLIENT_STATUS_OPTIONS;
    const allNationalities = [{ value: "all", label: "Todas las nacionalidades" }, ...NATIONALITY_OPTIONS];
    return (
        <Card>
            <CardContent className="pt-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="space-y-2">
                        <Label>Estado</Label>
                        <Select
                            value={filters.status}
                            onValueChange={(value) => setFilters({ ...filters, status: value })}
                        >
                            <SelectTrigger>
                                <SelectValue placeholder="Seleccionar estado" />
                            </SelectTrigger>
                            <SelectContent>
                                {allStatuses.map((opt) => (
                                    <SelectItem key={opt.value} value={opt.value}>
                                        {opt.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="space-y-2">
                        <Label>Nacionalidad</Label>
                        <Select
                            value={filters.nacionalidad}
                            onValueChange={(value) => setFilters({ ...filters, nacionalidad: value })}
                        >
                            <SelectTrigger>
                                <SelectValue placeholder="Seleccionar nacionalidad" />
                            </SelectTrigger>
                            <SelectContent>
                                {allNationalities.map((opt) => (
                                    <SelectItem key={opt.value} value={opt.value}>
                                        {opt.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <div className="flex items-end gap-2">
                        <Button variant="outline" onClick={onClear} className="w-full">
                            <X className="h-4 w-4 mr-2" /> Limpiar filtros
                        </Button>
                    </div>
                </div>
            </CardContent>
        </Card>
    );
}
