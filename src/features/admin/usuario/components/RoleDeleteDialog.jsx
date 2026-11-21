import { useState } from "react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/shared/components/ui/alert-dialog";
import { ShieldAlert } from "lucide-react";
export function RoleDeleteDialog({ open, onOpenChange, role, onConfirm }) {
    const [isDeleting, setIsDeleting] = useState(false);
    const assignedUsers = role?.usuarios_asignados ?? role?.usersCount ?? 0;
    const handleConfirm = async (event) => {
        event.preventDefault();
        if (isDeleting) return;
        setIsDeleting(true);
        try {
            await onConfirm();
        } finally {
            setIsDeleting(false);
        }
    };

    return (<AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-full bg-destructive/10">
              <ShieldAlert className="h-6 w-6 text-destructive"/>
            </div>
            <AlertDialogTitle>¿Estás seguro de eliminar este rol?</AlertDialogTitle>
          </div>
          <AlertDialogDescription>
            Esta acción no se puede deshacer. Se eliminará permanentemente el rol{" "}
            <strong>{role?.nombre ?? role?.name}</strong>.
            {assignedUsers > 0 && (
              <span className="block mt-2 text-destructive font-medium">
                Este rol tiene {assignedUsers} usuario(s) asignado(s) y no se puede eliminar. Reasigna esos usuarios o desactiva el rol para conservarlo visible.
              </span>
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            onClick={handleConfirm}
            disabled={isDeleting || assignedUsers > 0}
            className="bg-destructive hover:bg-destructive/90"
          >
            {isDeleting ? "Eliminando..." : "Eliminar Rol"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>);
}
