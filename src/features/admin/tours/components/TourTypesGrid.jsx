import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/shared/components/ui/card";
import { Button } from "@/shared/components/ui/button";
import { Eye } from "lucide-react";
import { StatusBadge } from "@/features/admin/components/StatusBadge";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/shared/components/ui/dialog";
import { Label } from "@/shared/components/ui/label";
import { Input } from "@/shared/components/ui/input";

const activoMap = {
    true: { label: "Activa", variant: "default" },
    false: { label: "Inactiva", variant: "secondary" },
};

export function TourTypesGrid({ types, onDetail }) {
    if (types.length === 0) {
        return (
            <div className="text-center py-12 text-muted-foreground">
                No se encontraron categorías
            </div>
        );
    }
    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {types.map((c) => (
                <Card
                    key={c.id_categoria ?? c.id}
                    className="overflow-hidden hover:shadow-md transition"
                >
                    <CardHeader>
                        <div className="flex items-center gap-3">
                            <div className="flex-1">
                                <CardTitle>{c.nombre ?? c.name}</CardTitle>
                                <div className="flex items-center gap-2 mt-1">
                                    <StatusBadge
                                        status={
                                            c.activo !== undefined
                                                ? String(c.activo)
                                                : c.active !== undefined
                                                  ? String(c.active)
                                                  : "true"
                                        }
                                        map={activoMap}
                                    />
                                </div>
                            </div>
                        </div>
                    </CardHeader>
                    <CardContent>
                        <p className="text-sm text-muted-foreground">
                            {c.descripcion ?? c.description ?? "Sin descripción."}
                        </p>
                    </CardContent>
                    <CardFooter className="gap-2 border-t pt-4">
                        {onDetail && (
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => onDetail(c)}
                                style={{ color: "#ff9500" }}
                            >
                                <Eye className="h-4 w-4 mr-2" />
                                Detalle
                            </Button>
                        )}
                    </CardFooter>
                </Card>
            ))}
        </div>
    );
}

export function TourTypeDetailDialog({ open, onOpenChange, type }) {
    const c = type;
    if (!c) return null;
    const isActive =
        c.activo !== undefined
            ? Boolean(c.activo)
            : c.active !== undefined
              ? Boolean(c.active)
              : true;

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[480px]">
                <DialogHeader>
                    <DialogTitle>Detalle de Categoría de Tour</DialogTitle>
                    <DialogDescription>Información en texto de la categoría</DialogDescription>
                </DialogHeader>
                <div className="space-y-2.5 py-3 text-sm leading-relaxed">
                    <p><span className="font-semibold">ID:</span> {c.id_categoria ?? c.id ?? "—"}</p>
                    <p><span className="font-semibold">Nombre:</span> {c.nombre ?? c.name ?? "—"}</p>
                    <p><span className="font-semibold">Estado:</span> {isActive ? "Activa" : "Inactiva"}</p>
                    <p><span className="font-semibold">Descripción:</span> {c.descripcion ?? c.description ?? "Sin descripción registrada."}</p>
                </div>
                <DialogFooter>
                    <Button variant="outline" onClick={() => onOpenChange(false)}>
                        Cerrar
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
