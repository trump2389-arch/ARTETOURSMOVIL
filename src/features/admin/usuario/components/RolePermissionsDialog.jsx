import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/shared/components/ui/dialog";
import { Button } from "@/shared/components/ui/button";
import { PermissionsTable } from "./RolesList";

export function RolePermissionsDialog({ open, onOpenChange, role, onSave }) {
    const [selectedIds, setSelectedIds] = useState([]);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        if (open) {
            setSelectedIds((role?.permisosIds ?? role?.permisos_ids ?? []).map(Number));
        }
    }, [open, role]);

    const handleSave = async () => {
        if (!role || saving) return;
        setSaving(true);
        try {
            if (await onSave(role, selectedIds)) onOpenChange(false);
        } finally {
            setSaving(false);
        }
    };

    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-[760px] max-h-[90vh] flex flex-col p-0 gap-0">
          <div className="px-6 py-4 border-b">
            <DialogHeader className="text-left">
              <DialogTitle>Permisos de {role?.nombre ?? "rol"}</DialogTitle>
              <DialogDescription>
                Estos permisos pertenecen únicamente a este rol. Los cambios no modifican los permisos de otros roles.
              </DialogDescription>
            </DialogHeader>
          </div>
          <div className="flex-1 overflow-y-auto px-6 py-4">
            <p className="mb-3 text-sm font-medium">{selectedIds.length} permisos seleccionados</p>
            <div className="border rounded-lg bg-muted/10 overflow-hidden">
              <PermissionsTable
                selected={selectedIds}
                disabled={saving}
                onToggle={(permissionId) => {
                  const id = Number(permissionId);
                  setSelectedIds((current) => current.includes(id)
                    ? current.filter((selectedId) => selectedId !== id)
                    : [...current, id]);
                }}
                onToggleGroup={(nextIds) => {
                  setSelectedIds(nextIds);
                }}
              />
            </div>
          </div>
          <div className="px-6 py-4 border-t bg-background">
            <DialogFooter>
              <Button type="button" variant="outline" disabled={saving} onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <Button type="button" disabled={saving} onClick={handleSave}>
                {saving ? "Guardando..." : "Guardar permisos"}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>
    );
}
