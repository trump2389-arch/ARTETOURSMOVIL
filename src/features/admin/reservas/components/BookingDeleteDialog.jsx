import { useEffect, useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/shared/components/ui/alert-dialog";
import { Label } from "@/shared/components/ui/label";
import { Textarea } from "@/shared/components/ui/textarea";

export function BookingDeleteDialog({ open, onOpenChange, booking, onConfirm }) {
  const [motivo, setMotivo] = useState("");

  useEffect(() => {
    if (open) setMotivo("");
  }, [open]);

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>¿Deseas anular esta reserva?</AlertDialogTitle>
          <AlertDialogDescription>
            Las reservas no se eliminan físicamente. La reserva{" "}
            <strong>{booking?.codigo_reserva || `#${booking?.id}`}</strong> de{" "}
            <strong>{booking?.customer}</strong> pasará a estado <strong>CANCELADA</strong>,
            liberará sus cupos y quedará registrada la fecha y el responsable de la anulación.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="space-y-1.5 py-2">
          <Label htmlFor="motivo-anulacion-reserva">Motivo de anulación (opcional)</Label>
          <Textarea
            id="motivo-anulacion-reserva"
            rows={3}
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder="Ej: Solicitud del cliente, cambio de itinerario..."
          />
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel>Volver</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => onConfirm(motivo.trim())}
            className="bg-destructive hover:bg-destructive/90"
          >
            Anular Reserva
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
