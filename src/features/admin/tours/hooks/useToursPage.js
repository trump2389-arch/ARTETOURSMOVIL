import { useState, useCallback, useEffect } from "react";
import { toast } from "sonner";
import {
    mockTours,
    getStoredTours,
    mockCategoriasTour,
    mockSalidasTour,
    emptyTourForm,
    emptyTourTypeForm,
    emptyGroupForm,
    tourServices,
    persistStoredTours,
    TOUR_STATUS_OPTIONS,
    SALIDA_STATUS_OPTIONS,
} from "../tourServices";
import { useSearchFilter } from "@/features/admin/hooks/useSearchFilter";
import { useCrudState } from "@/features/admin/hooks/useCrudState";
import { useDialogs } from "@/features/admin/hooks/useDialogs";
import { usePagination } from "@/features/admin/hooks/usePagination";
import { useSortableTable } from "@/features/admin/hooks/useSortableTable";
import { mockGuides, guideServices } from "@/features/admin/guias/guideServices";
import { isApiConfigured } from "@/shared/lib/api";

export function useToursPage() {
    const crud = useCrudState(isApiConfigured ? [] : getStoredTours(), {
        name: "Tour",
        idKey: "id_tour",
        onItemsChange: persistStoredTours,
    });
    const dialogs = useDialogs();
    const [formData, setFormData] = useState(emptyTourForm);
    const [routeSchemaAvailable, setRouteSchemaAvailable] = useState(null);
    const [filters, setFilters] = useState({
        estado: "all",
        id_categoria: "all",
    });
    useEffect(() => {
        if (!isApiConfigured) return;
        let active = true;
        Promise.all([tourServices.fetchTours(), tourServices.fetchCategoriasTour(), tourServices.fetchTourRouteSchema()])
            .then(([tours, categories, routeSchema]) => {
                if (!active) return;
                crud.setItems(tours);
                setRouteSchemaAvailable(Boolean(routeSchema.available));
                mockTours.splice(0, mockTours.length, ...tours);
                mockCategoriasTour.splice(0, mockCategoriasTour.length, ...categories);
            })
            .catch((error) => toast.error(error.message || "No se pudieron cargar los tours"));
        return () => { active = false; };
    }, [crud.setItems]);
    const search = useSearchFilter(
        crud.items,
        (t) => [
            t.nombre,
            t.descripcion,
            t.destino,
            t.punto_encuentro,
            mockCategoriasTour.find(
                (c) => c.id_categoria === t.id_categoria
            )?.nombre ?? "",
        ],
        (t, f) => {
            const matchesStatus =
                f.estado === "all" || t.estado === f.estado;
            const matchesCategoria =
                f.id_categoria === "all" ||
                String(t.id_categoria) === String(f.id_categoria);
            return matchesStatus && matchesCategoria;
        },
        filters
    );
    const sortable = useSortableTable(search.filteredData);
    const pagination = usePagination(sortable.sortedItems, 10);
    const hasActiveFilters =
        filters.estado !== "all" ||
        filters.id_categoria !== "all" ||
        search.searchTerm !== "";

    const handleCreate = useCallback(
        async (validData) => {
            const submitted = validData ?? formData;
            const normalizedName = String(submitted.nombre ?? "").trim().toLocaleLowerCase();
            const possibleDuplicate = crud.items.some((tour) => String(tour.nombre ?? "").trim().toLocaleLowerCase() === normalizedName && Number(tour.id_categoria) === Number(submitted.id_categoria));
            if (possibleDuplicate) toast.warning("Ya existe un tour con nombre y categoría similares. Verifica antes de crear otro.");
            try {
                const created = await tourServices.createTour(submitted);
                crud.setItems((items) => [...items, created]);
                dialogs.closeCreate();
                setFormData(emptyTourForm);
                toast.success("Tour creado exitosamente");
            } catch (error) { toast.error(error.message || "No se pudo crear el tour"); }
        },
        [crud, formData, dialogs]
    );

    const handleEdit = useCallback(
        async (validData) => {
            if (!dialogs.selectedItem) return;
            const id = dialogs.selectedItem.id_tour ?? dialogs.selectedItem.id;
            const submitted = validData ?? formData;
            const normalizedName = String(submitted.nombre ?? "").trim().toLocaleLowerCase();
            const possibleDuplicate = crud.items.some((tour) => Number(tour.id_tour ?? tour.id) !== Number(id) && String(tour.nombre ?? "").trim().toLocaleLowerCase() === normalizedName && Number(tour.id_categoria) === Number(submitted.id_categoria));
            if (possibleDuplicate) toast.warning("Otro tour ya usa un nombre y categoría similares. Verifica antes de guardar.");
            try {
                const updated = await tourServices.updateTour(id, submitted);
                crud.setItems((items) => items.map((tour) => Number(tour.id_tour) === Number(id) ? updated : tour));
                dialogs.closeEdit();
                toast.success("Tour actualizado exitosamente");
            } catch (error) { toast.error(error.message || "No se pudo actualizar el tour"); }
        },
        [crud, dialogs, formData]
    );

    const handleDelete = useCallback(async () => {
        if (!dialogs.selectedItem) return;
        const id = dialogs.selectedItem.id_tour ?? dialogs.selectedItem.id;
        try {
            await tourServices.deleteTour(id);
            crud.setItems((items) => items.filter((tour) => Number(tour.id_tour) !== Number(id)));
            dialogs.closeDelete();
        } catch (error) { toast.error(error.message || "No se pudo eliminar el tour"); }
    }, [crud, dialogs]);

    const handleToggleStatus = useCallback(async (tour) => {
        const id = tour.id_tour ?? tour.id;
        const currentStatus = tour.estado ?? tour.status;
        const nextStatus =
            currentStatus === "ACTIVO" ? "INACTIVO" : "ACTIVO";
        try {
            const updated = await tourServices.updateTour(id, { estado: nextStatus });
            crud.setItems((items) => items.map((item) => Number(item.id_tour) === Number(id) ? updated : item));
        } catch (error) { toast.error(error.message || "No se pudo cambiar el estado del tour"); }
    }, [crud]);

    const openCreate = useCallback(() => {
        setFormData(emptyTourForm);
        dialogs.openCreate();
    }, [dialogs]);

    const handleDuplicate = useCallback((tour) => {
        const { id_tour, id, paradas = [], costos = [], ...source } = tour;
        setFormData({
            ...emptyTourForm,
            ...source,
            nombre: `${tour.nombre ?? "Tour"} (copia)`,
            estado: "BORRADOR",
            paradas: paradas.map(({ id_parada, ...stop }) => ({ ...stop, clientId: crypto.randomUUID() })),
            costos: costos.map(({ id_costo, ...cost }) => ({ ...cost, clientId: crypto.randomUUID() })),
        });
        dialogs.openCreate();
    }, [dialogs]);

    const openEdit = useCallback(
        (tour) => {
            setFormData({
                nombre: tour.nombre ?? tour.name ?? "",
                id_categoria: tour.id_categoria ?? null,
                duracion_horas: tour.duracion_horas ?? tour.duration ?? "",
                capacidad_maxima: tour.capacidad_maxima ?? tour.capacity ?? 12,
                precio_base: tour.precio_base ?? tour.price ?? 0,
                estado: tour.estado ?? tour.status ?? "BORRADOR",
                descripcion: tour.descripcion ?? tour.description ?? "",
                punto_encuentro: tour.punto_encuentro ?? "",
                destino: tour.destino ?? "",
                dificultad: tour.dificultad ?? "",
                edad_minima: tour.edad_minima ?? null,
                edad_maxima: tour.edad_maxima ?? null,
                latitud: tour.latitud ?? "",
                longitud: tour.longitud ?? "",
                punto_encuentro_latitud: tour.punto_encuentro_latitud ?? null,
                punto_encuentro_longitud: tour.punto_encuentro_longitud ?? null,
                destino_latitud: tour.destino_latitud ?? null,
                destino_longitud: tour.destino_longitud ?? null,
                requiere_paradas: Boolean(tour.requiere_paradas),
                regreso_salida: Boolean(tour.regreso_salida),
                paradas: tour.paradas ?? [],
                costos: tour.costos ?? [],
                minimo_participantes: tour.minimo_participantes ?? 1,
                participantes_previstos: tour.participantes_previstos ?? 10,
                margen_ganancia_porcentaje: tour.margen_ganancia_porcentaje ?? 30,
                tipo_margen: tour.tipo_margen ?? "RECARGO",
                modelo_precio: tour.modelo_precio ?? "MANUAL",
                precio_manual: tour.precio_manual ?? tour.precio_base ?? null,
                medio_transporte: tour.medio_transporte ?? "CAR",
                distancia_total_metros: tour.distancia_total_metros ?? null,
                tiempo_desplazamiento_minutos: tour.tiempo_desplazamiento_minutos ?? null,
                tiempo_permanencia_minutos: tour.tiempo_permanencia_minutos ?? 0,
                ruta_geometria: tour.ruta_geometria ?? null,
                incluye: tour.incluye ?? "",
                no_incluye: tour.no_incluye ?? "",
                recomendaciones: tour.recomendaciones ?? "",
                politica_cancelacion: tour.politica_cancelacion ?? "",
            });
            dialogs.openEdit(tour);
        },
        [dialogs]
    );

    const clearFilters = useCallback(() => {
        setFilters({ estado: "all", id_categoria: "all" });
        search.setSearchTerm("");
        sortable.resetSort();
        toast.info("Filtros limpiados");
    }, [search, sortable]);

    const handleExportCSV = useCallback(() => {
        tourServices.exportToursCSV(search.filteredData);
        toast.success("Datos exportados a CSV");
    }, [search]);

    const stats = tourServices.computeTourStats(
        crud.items,
        search.filteredData.length
    );

    return {
        tours: crud.items,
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
        routeSchemaAvailable,
        handleCreate,
        handleEdit,
        handleDelete,
        handleToggleStatus,
        handleDuplicate,
        openCreate,
        openEdit,
        clearFilters,
        handleExportCSV,
    };
}

export function useGroupsPage() {
    const crud = useCrudState(isApiConfigured ? [] : mockSalidasTour, { name: "Salida" });
    const dialogs = useDialogs();
    const [formData, setFormData] = useState(emptyGroupForm);
    const [filters, setFilters] = useState({
        estado: "all",
        id_guia: "all",
        id_tour: "all",
    });
    useEffect(() => {
        if (!isApiConfigured) return;
        let active = true;
        Promise.all([tourServices.fetchSalidasTour(), tourServices.fetchTours(), tourServices.fetchCategoriasTour(), guideServices.getGuias()])
            .then(([departures, tours, categories, guides]) => {
                if (!active) return;
                crud.setItems(departures);
                mockSalidasTour.splice(0, mockSalidasTour.length, ...departures);
                mockTours.splice(0, mockTours.length, ...tours);
                mockCategoriasTour.splice(0, mockCategoriasTour.length, ...categories);
                mockGuides.splice(0, mockGuides.length, ...guides);
            })
            .catch((error) => toast.error(error.message || "No se pudieron cargar las salidas"));
        return () => { active = false; };
    }, [crud.setItems]);
    const search = useSearchFilter(
        crud.items,
        (s) => [
            mockTours.find((t) => t.id_tour === s.id_tour)?.nombre ??
                s.id_tour,
            mockGuides.find((g) => g.id === s.id_guia)?.name ??
                s.id_guia,
            s.observaciones,
        ],
        (s, f) => {
            const matchesStatus =
                f.estado === "all" || s.estado === f.estado;
            const matchesGuide =
                f.id_guia === "all" ||
                String(s.id_guia) === String(f.id_guia);
            const matchesTour =
                f.id_tour === "all" ||
                String(s.id_tour) === String(f.id_tour);
            return matchesStatus && matchesGuide && matchesTour;
        },
        filters
    );
    const sortable = useSortableTable(search.filteredData);
    const pagination = usePagination(sortable.sortedItems, 10);
    const hasActiveFilters =
        filters.estado !== "all" ||
        filters.id_guia !== "all" ||
        filters.id_tour !== "all" ||
        search.searchTerm !== "";

    const handleCreate = useCallback(
        async (validData) => {
            try {
                const created = await tourServices.createSalidaTour(validData ?? formData);
                crud.setItems((items) => [...items, created]);
                dialogs.closeCreate();
                setFormData(emptyGroupForm);
                toast.success("Salida creada exitosamente");
            } catch (error) { toast.error(error.message || "No se pudo crear la salida"); }
        },
        [crud, formData, dialogs]
    );

    const handleEdit = useCallback(
        async (validData) => {
            if (!dialogs.selectedItem) return;
            const id = dialogs.selectedItem.id_salida ?? dialogs.selectedItem.id;
            try {
                const updated = await tourServices.updateSalidaTour(id, validData ?? formData);
                crud.setItems((items) => items.map((item) => Number(item.id_salida) === Number(id) ? updated : item));
                dialogs.closeEdit();
                toast.success("Salida actualizada exitosamente");
            } catch (error) { toast.error(error.message || "No se pudo actualizar la salida"); }
        },
        [crud, dialogs, formData]
    );

    const handleDelete = useCallback(async () => {
        if (!dialogs.selectedItem) return;
        const id = dialogs.selectedItem.id_salida ?? dialogs.selectedItem.id;
        try {
            await tourServices.deleteSalidaTour(id);
            crud.setItems((items) => items.filter((item) => Number(item.id_salida) !== Number(id)));
            dialogs.closeDelete();
            toast.success("Salida eliminada exitosamente");
        } catch (error) { toast.error(error.message || "No se pudo eliminar la salida"); }
    }, [crud, dialogs]);

    const handleToggleStatus = useCallback(async (salida) => {
        const id = salida.id_salida ?? salida.id;
        const currentStatus = salida.estado ?? salida.status;
        let nextStatus = currentStatus;
        if (currentStatus === "PROGRAMADA") nextStatus = "DISPONIBLE";
        else if (currentStatus === "DISPONIBLE") nextStatus = "COMPLETA";
        try {
            const updated = await tourServices.updateSalidaTour(id, { estado: nextStatus });
            crud.setItems((items) => items.map((item) => Number(item.id_salida) === Number(id) ? updated : item));
            toast.success(`Estado actualizado a ${nextStatus}`);
        } catch (error) { toast.error(error.message || "No se pudo cambiar el estado"); }
    }, [crud]);

    const openCreate = useCallback(() => {
        setFormData(emptyGroupForm);
        dialogs.openCreate();
    }, [dialogs]);

    const openEdit = useCallback(
        (salida) => {
            setFormData({
                id_tour: salida.id_tour ?? null,
                id_guia: salida.id_guia ?? null,
                fecha_salida:
                    salida.fecha_salida ??
                    salida.date ??
                    new Date().toISOString().split("T")[0],
                hora_salida: salida.hora_salida ?? salida.startTime ?? "09:00",
                hora_finalizacion: salida.hora_finalizacion ?? "",
                cupo_maximo:
                    salida.cupo_maximo ?? salida.maxCapacity ?? 12,
                cupos_disponibles:
                    salida.cupos_disponibles ?? salida.maxCapacity ?? 12,
                estado: salida.estado ?? salida.status ?? "PROGRAMADA",
                observaciones:
                    salida.observaciones ?? salida.notes ?? "",
            });
            dialogs.openEdit(salida);
        },
        [dialogs]
    );

    const clearFilters = useCallback(() => {
        setFilters({ estado: "all", id_guia: "all", id_tour: "all" });
        search.setSearchTerm("");
        sortable.resetSort();
        toast.info("Filtros limpiados");
    }, [search, sortable]);

    const handleExportCSV = useCallback(() => {
        tourServices.exportSalidasCSV(search.filteredData);
        toast.success("Datos exportados a CSV");
    }, [search]);

    const stats = tourServices.computeGroupStats(
        crud.items,
        search.filteredData.length
    );

    return {
        groups: crud.items,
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
        handleToggleStatus,
        openCreate,
        openEdit,
        clearFilters,
        handleExportCSV,
    };
}

export function useTourTypesPage() {
    const crud = useCrudState(isApiConfigured ? [] : mockCategoriasTour, { name: "Categoría Tour" });
    const dialogs = useDialogs();
    const [formData, setFormData] = useState(emptyTourTypeForm);
    const [filters, setFilters] = useState({
        activo: "all",
    });
    useEffect(() => {
        if (!isApiConfigured) return;
        let active = true;
        tourServices.fetchCategoriasTour()
            .then((categories) => {
                if (!active) return;
                const sorted = [...categories].sort(
                    (a, b) => Number(a.id_categoria ?? a.id ?? 0) - Number(b.id_categoria ?? b.id ?? 0)
                );
                crud.setItems(sorted);
                mockCategoriasTour.splice(0, mockCategoriasTour.length, ...sorted);
            })
            .catch((error) => toast.error(error.message || "No se pudieron cargar las categorías"));
        return () => { active = false; };
    }, [crud.setItems]);
    const search = useSearchFilter(
        crud.items,
        (t) => [t.nombre, t.descripcion],
        (t, f) => {
            const matchesActivo =
                f.activo === "all" ||
                String(t.activo) === String(f.activo);
            return matchesActivo;
        },
        filters
    );
    const sortable = useSortableTable(search.filteredData);
    const pagination = usePagination(sortable.sortedItems, 10);
    const hasActiveFilters = filters.activo !== "all" || search.searchTerm !== "";

    const handleCreate = useCallback(async (submittedData) => {
        try {
            const payload = submittedData ?? formData;
            const created = await tourServices.createCategoriaTour(payload);
            crud.setItems((items) => {
                const sorted = [...items, created]
                    .sort((a, b) => Number(a.id_categoria ?? a.id ?? 0) - Number(b.id_categoria ?? b.id ?? 0))
                    .map((item, idx) => ({ ...item, id_categoria: idx + 1 }));
                if (isApiConfigured) {
                    mockCategoriasTour.splice(0, mockCategoriasTour.length, ...sorted);
                }
                return sorted;
            });
            toast.success("Categoría creada exitosamente");
            dialogs.closeCreate();
            setFormData(emptyTourTypeForm);
        } catch (error) { toast.error(error.message || "No se pudo crear la categoría"); }
    }, [crud, formData, dialogs]);

    const handleEdit = useCallback(async () => {
        if (!dialogs.selectedItem) return;
        const id = dialogs.selectedItem.id_categoria ?? dialogs.selectedItem.id;
        try {
            const updated = await tourServices.updateCategoriaTour(id, formData);
            crud.setItems((items) => items.map((item) => Number(item.id_categoria) === Number(id) ? updated : item));
            const index = mockCategoriasTour.findIndex((item) => Number(item.id_categoria) === Number(id));
            if (index >= 0) mockCategoriasTour[index] = updated;
            dialogs.closeEdit();
        } catch (error) { toast.error(error.message || "No se pudo actualizar la categoría"); }
    }, [crud, dialogs, formData]);

    const handleDelete = useCallback(async () => {
        if (!dialogs.selectedItem) return;
        const id = dialogs.selectedItem.id_categoria ?? dialogs.selectedItem.id;
        const previousItems = crud.items;
        dialogs.closeDelete();
        crud.setItems((items) => {
            const next = items
                .filter((item) => Number(item.id_categoria ?? item.id) !== Number(id))
                .sort((a, b) => Number(a.id_categoria ?? a.id ?? 0) - Number(b.id_categoria ?? b.id ?? 0))
                .map((item, idx) => ({ ...item, id_categoria: idx + 1 }));
            if (isApiConfigured) {
                mockCategoriasTour.splice(0, mockCategoriasTour.length, ...next);
            }
            return next;
        });
        try {
            await tourServices.deleteCategoriaTour(id);
            toast.success("Categoría eliminada exitosamente");
        } catch (error) {
            crud.setItems(previousItems);
            toast.error(error.message || "No se pudo eliminar la categoría");
        }
    }, [crud, dialogs]);

    const openCreate = useCallback(() => {
        setFormData(emptyTourTypeForm);
        dialogs.openCreate();
    }, [dialogs]);

    const openEdit = useCallback(
        (type) => {
            setFormData({
                nombre: type.nombre ?? type.name ?? "",
                descripcion: type.descripcion ?? type.description ?? "",
                activo: type.activo !== undefined ? type.activo : true,
            });
            dialogs.openEdit(type);
        },
        [dialogs]
    );

    const clearFilters = useCallback(() => {
        setFilters({ activo: "all" });
        search.setSearchTerm("");
        sortable.resetSort();
        toast.info("Filtros limpiados");
    }, [search, sortable]);

    const handleExportCSV = useCallback(() => {
        tourServices.exportCategoriasCSV(search.filteredData);
        toast.success("Datos exportados a CSV");
    }, [search]);

    const stats = tourServices.computeTypeStats(
        crud.items,
        search.filteredData.length
    );

    return {
        tourTypes: crud.items,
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
        openCreate,
        openEdit,
        clearFilters,
        handleExportCSV,
    };
}
