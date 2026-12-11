import { useState, useCallback, useEffect } from "react";
import { toast } from "sonner";
import { mockGuias, emptyGuideForm, guideServices, IDIOMA_OPTIONS } from "../guideServices";
import { useSearchFilter } from "@/features/admin/hooks/useSearchFilter";
import { useCrudState } from "@/features/admin/hooks/useCrudState";
import { useDialogs } from "@/features/admin/hooks/useDialogs";
import { usePagination } from "@/features/admin/hooks/usePagination";
import { useSortableTable } from "@/features/admin/hooks/useSortableTable";
import { isApiConfigured } from "@/shared/lib/api";

export function useGuidesPage() {
    const crud = useCrudState(isApiConfigured ? [] : mockGuias, { name: "Guía" });
    const dialogs = useDialogs();
    const [formData, setFormData] = useState(emptyGuideForm);
    const [filters, setFilters] = useState({
        estado_usuario: "all",
        disponibilidad: "all",
        activo: "all",
        id_idioma: "all",
    });

    useEffect(() => {
        if (!isApiConfigured) return;
        let active = true;
        guideServices.getGuias()
            .then((guides) => { if (active) crud.setItems(guides); })
            .catch((error) => toast.error(error.message || "No se pudieron cargar los guías"));
        return () => { active = false; };
    }, [crud.setItems]);

    const search = useSearchFilter(
        crud.items,
        (g) => {
            const idiomasNombres = (g.idiomas ?? [])
                .map((i) => IDIOMA_OPTIONS.find((o) => o.value === i.id_idioma)?.label ?? "")
                .filter(Boolean);
            return [
                g.firstName ?? "",
                g.lastName ?? "",
                g.correo ?? "",
                g.telefono ?? "",
                g.especialidad ?? "",
                g.tipo_documento ?? "",
                g.numero_documento ?? "",
                ...idiomasNombres,
            ];
        },
        (g, f) => {
            const matchesEstado =
                f.estado_usuario === "all" || g.estado === f.estado_usuario;
            const matchesDisponibilidad =
                f.disponibilidad === "all" ||
                (f.disponibilidad === "disponible" && g.disponibilidad === true) ||
                (f.disponibilidad === "no_disponible" && g.disponibilidad === false);
            const matchesActivo =
                f.activo === "all" ||
                (f.activo === "activo" && g.activo === true) ||
                (f.activo === "inactivo" && g.activo === false);
            const matchesIdioma =
                f.id_idioma === "all" ||
                (g.idiomas ?? []).some(
                    (i) => Number(i.id_idioma) === Number(f.id_idioma)
                );
            return (
                matchesEstado &&
                matchesDisponibilidad &&
                matchesActivo &&
                matchesIdioma
            );
        },
        filters
    );

    const sortable = useSortableTable(search.filteredData);
    const pagination = usePagination(sortable.sortedItems, 10);

    const hasActiveFilters =
        filters.estado_usuario !== "all" ||
        filters.disponibilidad !== "all" ||
        filters.activo !== "all" ||
        filters.id_idioma !== "all" ||
        search.searchTerm !== "";

    const handleCreate = useCallback(async (submittedData = formData) => {
        try {
            const created = await guideServices.createGuia(submittedData);
            crud.setItems((items) => [...items, created]);
            toast.success("Guía creado exitosamente");
            dialogs.closeCreate();
            setFormData(emptyGuideForm);
        } catch (error) {
            toast.error(error.message || "No se pudo crear el guía");
        }
    }, [formData, dialogs, crud]);

    const handleEdit = useCallback(async (submittedData = formData) => {
        if (!dialogs.selectedItem) return;
        const id = dialogs.selectedItem.id_guia ?? dialogs.selectedItem.id_usuario;
        try {
            const updated = await guideServices.updateGuia(id, submittedData);
            crud.setItems((items) => items.map((guide) => (guide.id_guia === id ? updated : guide)));
            toast.success("Guía actualizado exitosamente");
            dialogs.closeEdit();
        } catch (error) {
            toast.error(error.message || "No se pudo actualizar el guía");
        }
    }, [crud, dialogs, formData]);

    const handleDelete = useCallback(async () => {
        if (!dialogs.selectedItem) return;
        const id = dialogs.selectedItem.id_guia ?? dialogs.selectedItem.id_usuario;
        try {
            const res = await guideServices.deleteGuia(id);
            if (res?.action === "deactivated") {
                crud.setItems((items) =>
                    items.map((guide) =>
                        Number(guide.id_guia ?? guide.id_usuario) === Number(id)
                            ? { ...guide, activo: false, disponibilidad: false, estado: "INACTIVO" }
                            : guide
                    )
                );
                toast.warning(res.message || "No se puede eliminar, fue desactivado porque tiene registros asociados.");
            } else {
                crud.setItems((items) => items.filter((guide) => guide.id_guia !== id));
                toast.success(res?.message || "Guía eliminado exitosamente");
            }
            dialogs.closeDelete();
        } catch (error) {
            toast.error(error.message || "No se pudo eliminar el guía");
        }
    }, [crud, dialogs]);

    const handleToggleActivo = useCallback(async (guide, explicitEstado = null) => {
        const id = guide.id_guia ?? guide.id_usuario;
        const currentEstado = guide.estado ?? "ACTIVO";
        const nextEstado = explicitEstado || (currentEstado === "BLOQUEADO" || !guide.activo ? "ACTIVO" : "INACTIVO");
        const nextActivo = nextEstado === "ACTIVO";
        try {
            const updated = await guideServices.updateGuia(id, {
                activo: nextActivo,
                estado: nextEstado,
                disponibilidad: nextActivo ? (currentEstado === "BLOQUEADO" ? true : guide.disponibilidad) : false,
            });
            crud.setItems((items) => items.map((item) => Number(item.id_guia) === Number(id) ? updated : item));
            if (currentEstado === "BLOQUEADO" && nextEstado === "ACTIVO") {
                toast.success("Guía desbloqueado y activado exitosamente");
            } else if (nextEstado === "BLOQUEADO") {
                toast.warning("Guía bloqueado exitosamente");
            } else {
                toast.success(`Guía ${nextActivo ? "activado" : "desactivado"} exitosamente`);
            }
        } catch (error) { toast.error(error.message || "No se pudo actualizar el guía"); }
    }, [crud]);

    const handleToggleDisponibilidad = useCallback(async (guide) => {
        const id = guide.id_guia ?? guide.id_usuario;
        try {
            const updated = await guideServices.updateGuia(id, { disponibilidad: !guide.disponibilidad });
            crud.setItems((items) => items.map((item) => item.id_guia === id ? updated : item));
            toast.success(`Disponibilidad ${guide.disponibilidad ? "desactivada" : "activada"} exitosamente`);
        } catch (error) { toast.error(error.message || "No se pudo actualizar la disponibilidad"); }
    }, [crud]);

    const handleApproveGuide = useCallback(async (guide) => {
        const id = guide.id_guia ?? guide.id_usuario;
        try {
            await guideServices.approveGuia(id);
            crud.setItems((items) =>
                items.map((item) =>
                    (item.id_guia ?? item.id_usuario) === id
                        ? { ...item, estado_aprobacion: "APROBADO", activo: true, disponibilidad: true, estado: "ACTIVO" }
                        : item
                )
            );
            toast.success(`Guía ${guide.firstName || ""} aprobado y habilitado para operar.`);
        } catch (error) {
            toast.error(error.message || "No se pudo aprobar el guía");
        }
    }, [crud]);

    const handleRejectGuide = useCallback(async (guide) => {
        const id = guide.id_guia ?? guide.id_usuario;
        try {
            await guideServices.rejectGuia(id);
            crud.setItems((items) =>
                items.map((item) =>
                    (item.id_guia ?? item.id_usuario) === id
                        ? { ...item, estado_aprobacion: "RECHAZADO", activo: false, disponibilidad: false }
                        : item
                )
            );
            toast.info(`Solicitud del guía marcada como rechazada.`);
        } catch (error) {
            toast.error(error.message || "No se pudo rechazar la solicitud del guía");
        }
    }, [crud]);

    const openCreate = useCallback(() => {
        setFormData({ ...emptyGuideForm, idiomas: [], certificaciones_puente: [] });
        dialogs.openCreate();
    }, [dialogs]);

    const openEdit = useCallback((guide) => {
        const id = guide.id_guia ?? guide.id_usuario;
        const datosCompletos = crud.items.find((item) => (item.id_guia ?? item.id_usuario) === id) ?? guide;
        setFormData({
            firstName: datosCompletos.firstName ?? "",
            lastName: datosCompletos.lastName ?? "",
            correo: datosCompletos.correo ?? "",
            telefono: datosCompletos.telefono ?? "",
            estado: datosCompletos.estado ?? "ACTIVO",
            tipo_documento: datosCompletos.tipo_documento ?? "",
            numero_documento: datosCompletos.numero_documento ?? "",
            fecha_nacimiento: datosCompletos.fecha_nacimiento ?? "",
            genero: datosCompletos.genero ?? "",
            nacionalidad: datosCompletos.nacionalidad ?? "",
            pais_residencia: datosCompletos.pais_residencia ?? "",
            ciudad_residencia: datosCompletos.ciudad_residencia ?? "",
            direccion: datosCompletos.direccion ?? "",
            especialidad: datosCompletos.especialidad ?? "",
            experiencia_anios:
                datosCompletos.experiencia_anios ?? datosCompletos.experiencia_anios === 0
                    ? datosCompletos.experiencia_anios
                    : "",
            certificaciones: datosCompletos.certificaciones ?? "",
            foto_url: datosCompletos.foto_url ?? "",
            disponibilidad: Boolean(datosCompletos.disponibilidad),
            activo: Boolean(datosCompletos.activo),
            biografia: datosCompletos.biografia ?? "",
            idiomas: datosCompletos.idiomas ?? [],
            certificaciones_puente: datosCompletos.certificaciones_puente ?? [],
            rating: datosCompletos.rating ?? 0,
            toursCount: datosCompletos.toursCount ?? 0,
            joinedAt:
                datosCompletos.joinedAt ?? new Date().toISOString().split("T")[0],
        });
        dialogs.openEdit(datosCompletos);
    }, [crud.items, dialogs]);

    const clearFilters = useCallback(() => {
        setFilters({
            estado_usuario: "all",
            disponibilidad: "all",
            activo: "all",
            id_idioma: "all",
        });
        search.setSearchTerm("");
        sortable.resetSort();
        toast.info("Filtros limpiados");
    }, [search, sortable]);

    const handleExportCSV = useCallback(() => {
        guideServices.exportCSV(search.filteredData);
        toast.success("Guías exportados a Excel");
    }, [search]);

    const stats = guideServices.computeStats(
        crud.items,
        search.filteredData.length
    );

    const handlers = {
        handleCreate,
        handleEdit,
        handleDelete,
        handleToggleActivo,
        handleToggleDisponibilidad,
        handleApproveGuide,
        handleRejectGuide,
        openCreate,
        openEdit,
        clearFilters,
        handleExportCSV,
    };

    return {
        guides: crud.items,
        items: pagination.paginatedItems,
        search,
        sortable,
        pagination,
        dialogs,
        filters,
        setFilters,
        hasActiveFilters,
        formData,
        setFormData,
        stats,
        ...handlers,
    };
}
