import { useState, useCallback, useEffect } from "react";
import { toast } from "sonner";
import { mockSales, emptyVentaForm, emptyAbonoForm, paymentServices, refreshPaymentCatalogs } from "../paymentServices";
import { isApiConfigured } from "@/shared/lib/api";
import { useSearchFilter } from "@/features/admin/hooks/useSearchFilter";
import { useCrudState } from "@/features/admin/hooks/useCrudState";
import { useDialogs } from "@/features/admin/hooks/useDialogs";
import { usePagination } from "@/features/admin/hooks/usePagination";
import { useSortableTable } from "@/features/admin/hooks/useSortableTable";

export function useSalesPage() {
    const crud = useCrudState(isApiConfigured ? [] : mockSales, { name: "Venta" });
    const [, setCatalogLoaded] = useState(false);
    const dialogs = useDialogs();
    const [formData, setFormData] = useState(emptyVentaForm);
    const [filters, setFilters] = useState({
        status: "all",
        paymentMethod: "all",
        dateFrom: "",
        dateTo: "",
    });

    useEffect(() => {
        if (!isApiConfigured) return;
        let active = true;
        Promise.all([paymentServices.getVentas(), refreshPaymentCatalogs()])
            .then(([sales]) => { if (active) { crud.setItems(sales); setCatalogLoaded(true); } })
            .catch((error) => toast.error(error.message || "No se pudieron cargar las ventas"));
        return () => { active = false; };
    }, [crud.setItems]);

    const search = useSearchFilter(
        crud.items,
        (s) => [s.invoice, s.client, s.tour],
        (s, f) => {
            const matchesStatus = f.status === "all" || s.status === f.status;
            const matchesMethod = f.paymentMethod === "all" || s.paymentMethod === f.paymentMethod;
            const matchesDateFrom = !f.dateFrom || s.date >= f.dateFrom;
            const matchesDateTo = !f.dateTo || s.date <= f.dateTo;
            return matchesStatus && matchesMethod && matchesDateFrom && matchesDateTo;
        },
        filters
    );

    const sortable = useSortableTable(search.filteredData);
    const pagination = usePagination(sortable.sortedItems, 10);

    const hasActiveFilters =
        filters.status !== "all" ||
        filters.paymentMethod !== "all" ||
        filters.dateFrom !== "" ||
        filters.dateTo !== "" ||
        search.searchTerm !== "";

    const handleCreate = useCallback(async (payload = formData) => {
        try {
            const created = await paymentServices.createVenta(payload);
            crud.setItems((items) => [...items, created]);
            if (isApiConfigured) await refreshPaymentCatalogs().catch(() => {});
            dialogs.closeCreate();
            setFormData(emptyVentaForm);
            toast.success("Venta creada exitosamente");
        } catch (error) { toast.error(error.message || "No se pudo crear la venta"); }
    }, [crud, formData, dialogs]);

    const handleEdit = useCallback(async (payload = formData) => {
        if (!dialogs.selectedItem) return;
        try {
            const id = dialogs.selectedItem.id_venta ?? dialogs.selectedItem.id;
            const updated = await paymentServices.updateVenta(id, payload);
            crud.setItems((items) => items.map((item) => Number(item.id) === Number(id) ? updated : item));
            if (isApiConfigured) await refreshPaymentCatalogs().catch(() => {});
            dialogs.closeEdit();
            toast.success("Venta actualizada exitosamente");
        } catch (error) { toast.error(error.message || "No se pudo actualizar la venta"); }
    }, [crud, dialogs, formData]);

    const handleDelete = useCallback(async () => {
        if (!dialogs.selectedItem) return;
        const id = dialogs.selectedItem.id_venta ?? dialogs.selectedItem.id;
        try {
            const res = await paymentServices.deleteVenta(id);
            if (res?.action === "deactivated") {
                crud.setItems((items) =>
                    items.map((item) =>
                        Number(item.id_venta ?? item.id) === Number(id)
                            ? { ...item, estado: "CANCELADA", status: "cancelled" }
                            : item
                    )
                );
                toast.warning(res.message || "No se puede eliminar, la venta fue cancelada porque tiene registros asociados.");
            } else {
                crud.setItems((items) => items.filter((item) => Number(item.id) !== Number(id)));
                toast.success(res?.message || "Venta eliminada exitosamente");
            }
            if (isApiConfigured) await refreshPaymentCatalogs().catch(() => {});
            dialogs.closeDelete();
        } catch (error) { toast.error(error.message || "No se pudo eliminar la venta"); }
    }, [crud, dialogs]);

    const handleMarkAsPaid = useCallback(async (sale) => {
        if (sale.status === "paid") {
            toast.info("La venta ya está marcada como pagada");
            return;
        }
        try {
            const updated = await paymentServices.updateVenta(sale.id, { estado: "PAGADA" });
            crud.setItems((items) => items.map((item) => item.id === sale.id ? updated : item));
            toast.success(`Venta ${sale.invoice} marcada como pagada`);
        } catch (error) { toast.error(error.message || "No se pudo actualizar la venta"); }
    }, [crud.setItems]);

    const openCreate = useCallback(() => {
        setFormData(emptyVentaForm);
        dialogs.openCreate();
    }, [dialogs]);

    const openEdit = useCallback((sale) => {
        setFormData({
            id_reserva: sale.id_reserva,
            id_venta: sale.id_venta ?? sale.id,
            numero_venta: sale.numero_venta ?? sale.invoice,
            codigo_reserva: sale.codigo_reserva ?? "",
            cliente_nombre: sale.cliente_nombre ?? sale.client ?? "",
            tour_nombre: sale.tour_nombre ?? sale.tour ?? "",
            tour_precio_base: sale.tour_precio_base ?? 0,
            reserva_subtotal: sale.reserva_subtotal ?? sale.subtotal ?? 0,
            reserva_total: sale.reserva_total ?? sale.total ?? 0,
            fecha_venta: sale.fecha_venta ?? sale.date,
            subtotal: sale.subtotal,
            impuestos: sale.impuestos ?? 0,
            descuento: sale.descuento ?? sale.discount ?? 0,
            total: sale.total,
            abonos: sale.abonos ?? [],
            estado: sale.estado ?? (sale.status === "paid" ? "PAGADA" : sale.status === "partial" ? "PARCIAL" : "PENDIENTE"),
            observaciones: sale.observaciones ?? "",
        });
        dialogs.openEdit(sale);
    }, [dialogs]);

    const clearFilters = useCallback(() => {
        setFilters({ status: "all", paymentMethod: "all", dateFrom: "", dateTo: "" });
        search.setSearchTerm("");
        sortable.resetSort();
        toast.info("Filtros limpiados");
    }, [search, sortable]);

    const handleExportCSV = useCallback(() => {
        paymentServices.exportSalesCSV(search.filteredData);
        toast.success("Datos exportados a Excel");
    }, [search]);

    const stats = paymentServices.computeSalesStats(crud.items, search.filteredData.length);

    return {
        sales: crud.items,
        items: pagination.paginatedItems,
        search,
        sortable,
        pagination,
        dialogs,
        formData,
        setFormData,
        filters,
        setFilters,
        hasActiveFilters,
        stats,
        handleCreate,
        handleEdit,
        handleDelete,
        handleMarkAsPaid,
        openCreate,
        openEdit,
        clearFilters,
        handleExportCSV,
    };
}

export function usePaymentsPage() {
    const initialPayments = isApiConfigured ? [] : paymentServices.buildPaymentsView(mockSales);
    const crud = useCrudState(initialPayments, { name: "Abono" });
    const [, setCatalogLoaded] = useState(false);
    const dialogs = useDialogs();
    const [formData, setFormData] = useState(emptyAbonoForm);
    const [filters, setFilters] = useState({
        status: "all",
        method: "all",
    });

    useEffect(() => {
        if (!isApiConfigured) return;
        let active = true;
        Promise.all([paymentServices.getAllAbonosConVenta(), refreshPaymentCatalogs()])
            .then(([payments]) => { if (active) { crud.setItems(payments); setCatalogLoaded(true); } })
            .catch((error) => toast.error(error.message || "No se pudieron cargar los abonos"));
        return () => { active = false; };
    }, [crud.setItems]);

    const search = useSearchFilter(
        crud.items,
        (p) => [p.invoice, p.client, p.tour, p.reference ?? ""],
        (p, f) => {
            const matchesStatus = f.status === "all" || p.status === f.status;
            const matchesMethod = f.method === "all" || p.method === f.method;
            return matchesStatus && matchesMethod;
        },
        filters
    );

    const sortable = useSortableTable(search.filteredData);
    const pagination = usePagination(sortable.sortedItems, 10);

    const hasActiveFilters =
        filters.status !== "all" || filters.method !== "all" || search.searchTerm !== "";

    const handleCreate = useCallback(async (payload = formData, receiptFile = null) => {
        let created;
        try {
            created = await paymentServices.createAbono(payload);
        } catch (error) { toast.error(error.message || "No se pudo crear el abono"); }
        if (!created) return;

        if (receiptFile) {
            try {
                const paymentId = created.id_abono ?? created.id;
                if (!paymentId) throw new Error("No se recibió el identificador del abono creado.");
                created = { ...created, ...await paymentServices.uploadComprobante(paymentId, receiptFile) };
            } catch (error) {
                crud.setItems((items) => [...items, created]);
                dialogs.closeCreate();
                setFormData(emptyAbonoForm);
                toast.error(`El abono se creó, pero no se pudo guardar la foto: ${error.message}`);
                return;
            }
        }

        crud.setItems((items) => [...items, created]);
        dialogs.closeCreate();
        setFormData(emptyAbonoForm);
        toast.success("Abono registrado exitosamente");
        if (isApiConfigured) void refreshPaymentCatalogs().catch(() => {});
    }, [crud, formData, dialogs]);

    const handleEdit = useCallback(async (payload = formData, receiptFile = null) => {
        if (!dialogs.selectedItem) return;
        const id = dialogs.selectedItem.id_abono ?? dialogs.selectedItem.id;
        let updated;
        try {
            updated = await paymentServices.updateAbono(id, payload);
            if (receiptFile) {
                updated = { ...updated, ...await paymentServices.uploadComprobante(id, receiptFile) };
            }
        } catch (error) { toast.error(error.message || "No se pudo actualizar el abono"); }
        if (!updated) return;
        crud.setItems((items) => items.map((item) => Number(item.id_abono ?? item.id) === Number(id) ? updated : item));
        dialogs.closeEdit();
        toast.success("Abono actualizado exitosamente");
        if (isApiConfigured) void refreshPaymentCatalogs().catch(() => {});
    }, [crud, dialogs, formData]);

    const handleDelete = useCallback(async () => {
        if (!dialogs.selectedItem) return;
        const id = dialogs.selectedItem.id_abono ?? dialogs.selectedItem.id;
        try {
            const res = await paymentServices.deleteAbono(id);
            if (res?.action === "deactivated") {
                toast.warning(res.message || "No se puede eliminar, el abono fue desactivado porque tiene registros asociados.");
            } else {
                crud.setItems((items) => items.filter((item) => Number(item.id) !== Number(id)));
                toast.success(res?.message || "Abono eliminado exitosamente");
            }
            if (isApiConfigured) await refreshPaymentCatalogs().catch(() => {});
            dialogs.closeDelete();
        } catch (error) { toast.error(error.message || "No se pudo eliminar el abono"); }
    }, [crud, dialogs]);

    const handleReviewPayment = useCallback(async (payment, decision, motivoRechazo = "") => {
        const id = payment?.id_abono ?? payment?.id;
        if (!id) return null;
        try {
            const updated = await paymentServices.reviewAbono(id, decision, motivoRechazo);
            if (!updated) return null;
            if (isApiConfigured) {
                const refreshed = await paymentServices.getAllAbonosConVenta();
                crud.setItems(refreshed);
                void refreshPaymentCatalogs().catch(() => {});
            } else {
                crud.setItems((items) =>
                    items.map((item) => (Number(item.id_abono ?? item.id) === Number(id) ? updated : item))
                );
            }
            if (dialogs.selectedItem && Number(dialogs.selectedItem.id_abono ?? dialogs.selectedItem.id) === Number(id)) {
                dialogs.openDetail(updated);
            }
            const resStatusText = updated.reserva_estado ? ` Estado de reserva: ${updated.reserva_estado}.` : "";
            toast.success(
                decision === "APROBADO"
                    ? `Pago aprobado exitosamente.${resStatusText}`
                    : `Pago rechazado.${resStatusText}`
            );
            return updated;
        } catch (error) {
            toast.error(error.message || "No se pudo actualizar la revisión del pago");
            return null;
        }
    }, [crud, dialogs]);

    const handleToggleStatus = useCallback((payment) => {
        toast.info("Usa el detalle del abono para revisar el comprobante y aprobar o rechazar el pago.");
    }, []);

    const openCreate = useCallback(() => {
        setFormData(emptyAbonoForm);
        dialogs.openCreate();
    }, [dialogs]);

    const openEdit = useCallback((payment) => {
        setFormData({
            id_venta: payment.id_venta ?? payment.saleId,
            id_abono: payment.id_abono ?? payment.id,
            fecha_abono: payment.fecha_abono ?? payment.date,
            monto: payment.monto ?? payment.amount,
            id_metodo_pago: payment.id_metodo_pago ?? null,
            referencia: payment.referencia ?? payment.reference ?? "",
            comprobante_url: payment.comprobante_url ?? "",
            observaciones: payment.observaciones ?? "",
        });
        dialogs.openEdit(payment);
    }, [dialogs]);

    const clearFilters = useCallback(() => {
        setFilters({ status: "all", method: "all" });
        search.setSearchTerm("");
        sortable.resetSort();
        toast.info("Filtros limpiados");
    }, [search, sortable]);

    const handleExportCSV = useCallback(() => {
        paymentServices.exportPaymentsCSV(search.filteredData);
        toast.success("Datos exportados a Excel");
    }, [search]);

    const stats = paymentServices.computePaymentsStats(crud.items, search.filteredData.length);

    return {
        payments: crud.items,
        items: pagination.paginatedItems,
        search,
        sortable,
        pagination,
        dialogs,
        formData,
        setFormData,
        filters,
        setFilters,
        hasActiveFilters,
        stats,
        handleCreate,
        handleEdit,
        handleDelete,
        handleReviewPayment,
        handleToggleStatus,
        openCreate,
        openEdit,
        clearFilters,
        handleExportCSV,
    };
}
