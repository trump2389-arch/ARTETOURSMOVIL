import { useState, useCallback, useEffect } from "react";
import { toast } from "sonner";
import { mockClientes, emptyClientForm, clientServices } from "@/features/admin/clientes/clientServices";
import { useSearchFilter } from "@/features/admin/hooks/useSearchFilter";
import { useCrudState } from "@/features/admin/hooks/useCrudState";
import { useDialogs } from "@/features/admin/hooks/useDialogs";
import { usePagination } from "@/features/admin/hooks/usePagination";
import { useSortableTable } from "@/features/admin/hooks/useSortableTable";
import { isApiConfigured } from "@/shared/lib/api";

function normalizeDateStr(val) {
  if (!val) return "";
  const str = String(val).trim();
  return str.length >= 10 ? str.slice(0, 10) : str;
}

function flattenCliente(cliente) {
  const id = cliente.id_turista ?? cliente.id;
  const firstName = cliente.nombre ?? cliente.firstName ?? "";
  const lastName = cliente.apellido ?? cliente.lastName ?? "";
  const nombre =
    cliente.nombre_completo ||
    [firstName, lastName].filter(Boolean).join(" ") ||
    cliente.name ||
    "";
  const nacionalidad = cliente.nacionalidad ?? cliente.nationality ?? "";
  const fechaRegistro = normalizeDateStr(
    cliente.fecha_registro ?? cliente.registrationDate ?? new Date().toISOString().split("T")[0]
  );
  const ultimaReserva = normalizeDateStr(cliente.ultima_reserva ?? cliente.lastBooking ?? "");
  return {
    id,
    id_turista: cliente.id_turista ?? id,
    id_usuario: cliente.id_usuario ?? id,
    nombre,
    apellido: lastName,
    name: nombre,
    firstName,
    lastName,
    correo: cliente.correo ?? cliente.email ?? "",
    email: cliente.correo ?? cliente.email ?? "",
    telefono: cliente.telefono ?? cliente.phone ?? "",
    phone: cliente.telefono ?? cliente.phone ?? "",
    estado: cliente.estado ?? "ACTIVO",
    status: cliente.estado ?? cliente.status ?? "ACTIVO",
    tipo_documento: cliente.tipo_documento ?? "",
    numero_documento: cliente.numero_documento ?? "",
    fecha_nacimiento: normalizeDateStr(cliente.fecha_nacimiento),
    genero: cliente.genero ?? "",
    nacionalidad,
    nationality: nacionalidad,
    pais_residencia: cliente.pais_residencia ?? "",
    ciudad_residencia: cliente.ciudad_residencia ?? "",
    direccion: cliente.direccion ?? "",
    contacto_emergencia_nombre: cliente.contacto_emergencia_nombre ?? "",
    contacto_emergencia_telefono: cliente.contacto_emergencia_telefono ?? "",
    contacto_emergencia_parentesco: cliente.contacto_emergencia_parentesco ?? "",
    preferencias: cliente.preferencias ?? "",
    observaciones: cliente.observaciones ?? "",
    cantidad_reservas: Number(cliente.cantidad_reservas ?? cliente.bookings ?? 0),
    bookings: Number(cliente.cantidad_reservas ?? cliente.bookings ?? 0),
    gasto_total: Number(cliente.gasto_total ?? cliente.totalSpent ?? 0),
    totalSpent: Number(cliente.gasto_total ?? cliente.totalSpent ?? 0),
    fecha_registro: fechaRegistro,
    registrationDate: fechaRegistro,
    ultima_reserva: ultimaReserva,
    lastBooking: ultimaReserva,
    puede_eliminar: cliente.puede_eliminar !== undefined
      ? Boolean(cliente.puede_eliminar)
      : Number(cliente.cantidad_reservas ?? cliente.bookings ?? 0) === 0,
  };
}

function mergeFlatToForm(flat) {
  return {
    firstName: flat.firstName || "",
    lastName: flat.lastName || "",
    correo: flat.correo || flat.email || "",
    telefono: flat.telefono || flat.phone || "",
    estado: flat.estado || flat.status || "ACTIVO",

    tipo_documento: flat.tipo_documento || "CC",
    numero_documento: flat.numero_documento || "",
    fecha_nacimiento: normalizeDateStr(flat.fecha_nacimiento),
    genero: flat.genero || "",
    nacionalidad: flat.nacionalidad || "",
    pais_residencia: flat.pais_residencia || "",
    ciudad_residencia: flat.ciudad_residencia || "",
    direccion: flat.direccion || "",
    contacto_emergencia_nombre: flat.contacto_emergencia_nombre || "",
    contacto_emergencia_telefono: flat.contacto_emergencia_telefono || "",
    contacto_emergencia_parentesco: flat.contacto_emergencia_parentesco || "",
    preferencias: flat.preferencias || "",
    observaciones: flat.observaciones || "",

    cantidad_reservas: flat.cantidad_reservas ?? 0,
    gasto_total: flat.gasto_total ?? 0,
    fecha_registro: normalizeDateStr(flat.fecha_registro) || new Date().toISOString().split("T")[0],
    ultima_reserva: normalizeDateStr(flat.ultima_reserva),
  };
}

export function useClientsPage() {
  const flatInitial = isApiConfigured ? [] : Array.isArray(mockClientes) ? mockClientes.map(flattenCliente) : [];
  const crud = useCrudState(flatInitial, { name: "Cliente" });
  const dialogs = useDialogs();
  const [formData, setFormData] = useState(emptyClientForm);
  const [filters, setFilters] = useState({
    status: "all",
    nacionalidad: "all",
  });
  useEffect(() => {
    if (!isApiConfigured) return;
    let active = true;
    clientServices.fetchClientes()
      .then((clients) => {
        if (active) {
          const mapped = clients
            .map(flattenCliente)
            .sort((a, b) => Number(a.id_turista ?? a.id ?? 0) - Number(b.id_turista ?? b.id ?? 0));
          crud.setItems(mapped);
        }
      })
      .catch((error) => toast.error(error.message || "No se pudieron cargar los clientes"));
    return () => { active = false; };
  }, [crud.setItems]);
  const search = useSearchFilter(
    crud.items,
    (c) => [c.nombre, c.correo, c.telefono, c.nacionalidad ?? "", c.numero_documento ?? "", c.ciudad_residencia ?? ""],
    (c, f) => {
      const matchesStatus = f.status === "all" || (c.estado ?? c.status) === f.status;
      const matchesNacionalidad =
        f.nacionalidad === "all" || (c.nacionalidad ?? "") === f.nacionalidad;
      return matchesStatus && matchesNacionalidad;
    },
    filters
  );
  const sortable = useSortableTable(search.filteredData);
  const pagination = usePagination(sortable.sortedItems, 10);
  const hasActiveFilters =
    filters.status !== "all" ||
    filters.nacionalidad !== "all" ||
    search.searchTerm !== "";

  const handleCreate = useCallback(async (submittedPayload) => {
    const raw = submittedPayload ?? formData;
    const source = raw?.usuario ? raw : {
      usuario: {
        nombre: raw.firstName ?? raw.nombre,
        apellido: raw.lastName ?? raw.apellido,
        correo: raw.correo,
        telefono: raw.telefono,
        estado: raw.estado ?? "ACTIVO",
      },
      turista: raw.turista ?? raw,
    };
    try {
      const created = await clientServices.createCliente(source);
      const flat = flattenCliente(created);
      crud.setItems((items) =>
        [...items, flat].sort((a, b) => Number(a.id_turista ?? a.id ?? 0) - Number(b.id_turista ?? b.id ?? 0))
      );
      toast.success("Cliente creado exitosamente");
      dialogs.closeCreate();
      setFormData(emptyClientForm);
      return flat;
    } catch (error) {
      toast.error(error.message || "No se pudo crear el cliente");
      return null;
    }
  }, [crud, formData, dialogs]);

  const handleEdit = useCallback(async (submittedPayload) => {
    if (!dialogs.selectedItem) return;
    const id = dialogs.selectedItem.id_turista ?? dialogs.selectedItem.id;
    const raw = submittedPayload ?? formData;
    const source = raw?.usuario ? raw : {
      usuario: {
        nombre: raw.firstName ?? raw.nombre,
        apellido: raw.lastName ?? raw.apellido,
        correo: raw.correo,
        telefono: raw.telefono,
        estado: raw.estado ?? "ACTIVO",
      },
      turista: raw.turista ?? raw,
    };
    try {
      const updated = await clientServices.updateCliente(id, source);
      const flat = flattenCliente(updated);
      crud.setItems((items) => items.map((client) => Number(client.id_turista) === Number(id) ? flat : client));
      toast.success("Cliente actualizado exitosamente");
      dialogs.closeEdit();
    } catch (error) {
      toast.error(error.message || "No se pudo actualizar el cliente");
    }
  }, [crud, dialogs, formData]);

  const handleDelete = useCallback(async () => {
    if (!dialogs.selectedItem) return;
    const id = dialogs.selectedItem.id_turista ?? dialogs.selectedItem.id;
    try {
      const res = await clientServices.deleteCliente(id);
      if (res?.action === "deactivated") {
        crud.setItems((items) =>
          items.map((client) =>
            Number(client.id_turista ?? client.id) === Number(id)
              ? { ...client, estado: "INACTIVO", status: "INACTIVO" }
              : client
          )
        );
        toast.warning(res.message || "No se puede eliminar, fue desactivado porque tiene registros asociados.");
      } else {
        crud.setItems((items) => items.filter((client) => Number(client.id_turista) !== Number(id)));
        toast.success(res?.message || "Cliente eliminado exitosamente");
      }
      dialogs.closeDelete();
    } catch (error) {
      toast.error(error.message || "No se pudo eliminar el cliente");
    }
  }, [crud, dialogs]);

  const handleToggleStatus = useCallback(
    async (cliente, explicitEstado = null) => {
      const current = cliente.estado ?? cliente.status ?? "ACTIVO";
      const nuevoEstado = explicitEstado || (current === "ACTIVO" ? "INACTIVO" : "ACTIVO");
      const id = cliente.id_turista ?? cliente.id;
      try {
        const updated = await clientServices.updateCliente(id, {
          usuario: { nombre: cliente.firstName, apellido: cliente.lastName, correo: cliente.correo, telefono: cliente.telefono, estado: nuevoEstado },
          turista: {},
        });
        crud.setItems((items) => items.map((item) => Number(item.id_turista) === Number(id) ? flattenCliente(updated) : item));
        if (current === "BLOQUEADO" && nuevoEstado === "ACTIVO") {
          toast.success("Cliente desbloqueado y activado exitosamente");
        } else if (nuevoEstado === "BLOQUEADO") {
          toast.warning("Cliente bloqueado exitosamente");
        } else {
          toast.success(`Cliente marcado como ${nuevoEstado}`);
        }
      } catch (error) { toast.error(error.message || "No se pudo cambiar el estado"); }
    },
    [crud]
  );

  const openCreate = useCallback(() => {
    setFormData(emptyClientForm);
    dialogs.openCreate();
  }, [dialogs]);

  const openEdit = useCallback(
    (cliente) => {
      setFormData(mergeFlatToForm(cliente));
      dialogs.openEdit(cliente);
    },
    [dialogs]
  );

  const clearFilters = useCallback(() => {
    setFilters({ status: "all", nacionalidad: "all" });
    search.setSearchTerm("");
    sortable.resetSort();
    toast.info("Filtros limpiados");
  }, [search, sortable]);

  const handleExportCSV = useCallback(() => {
    clientServices.exportCSV(search.filteredData);
    toast.success("Clientes exportados a Excel");
  }, [search]);

  const stats = clientServices.computeStats(crud.items, search.filteredData.length);
  return {
    clientes: crud.items,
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
