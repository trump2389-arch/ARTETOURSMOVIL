import { useState, useCallback, useEffect } from "react";
import { toast } from "sonner";
import { mockUsers, mockRoles, emptyUserForm, emptyRoleForm, userServices, refreshPermissionCatalog } from "../userServices";
import { useSearchFilter } from "@/features/admin/hooks/useSearchFilter";
import { useCrudState } from "@/features/admin/hooks/useCrudState";
import { useDialogs } from "@/features/admin/hooks/useDialogs";
import { usePagination } from "@/features/admin/hooks/usePagination";
import { useSortableTable } from "@/features/admin/hooks/useSortableTable";
import { isApiConfigured } from "@/shared/lib/api";
import { exportStyledExcel } from "@/shared/lib/exportExcel";

export function useUsersPage() {
    const crud = useCrudState(isApiConfigured ? [] : mockUsers, { name: "Usuario" });
    const dialogs = useDialogs();
    const [formData, setFormData] = useState(emptyUserForm);
    const [filters, setFilters] = useState({
        rol: "all",
        estado: "all",
        departamento: "all",
    });
    useEffect(() => {
        if (!isApiConfigured) return;
        let active = true;
        userServices.getUsers().then((users) => { if (active) crud.setItems(users); })
            .catch((error) => toast.error(error.message || "No se pudieron cargar los usuarios"));
        return () => { active = false; };
    }, [crud.setItems]);
    const search = useSearchFilter(crud.items, (u) => [u.nombre, u.apellido, u.correo, u.telefono], (u, f) => {
        const rolIds = u.rolIds ?? (u.rolId != null ? [Number(u.rolId)] : []);
        const matchesRol =
            f.rol === "all" ||
            rolIds.includes(Number(f.rol)) ||
            (u.roles || []).some((r) => String(r.id) === String(f.rol));
        const estado = u.estado ?? u.status;
        const matchesEstado = f.estado === "all" || estado === f.estado;
        const matchesDept = f.departamento === "all" || (u.departamento ?? u.department) === f.departamento;
        return matchesRol && matchesEstado && matchesDept;
    }, filters);
    const sortable = useSortableTable(search.filteredData);
    const pagination = usePagination(sortable.sortedItems, 10);
    const hasActiveFilters = filters.rol !== "all" || filters.estado !== "all" || filters.departamento !== "all" || search.searchTerm !== "";
    const handleCreate = useCallback(async (submittedData = formData) => {
        try {
            const created = await userServices.createUser(submittedData ?? formData);
            crud.setItems((items) => [...items, created]);
            dialogs.closeCreate();
            setFormData(emptyUserForm);
            toast.success("Usuario creado exitosamente");
            return created;
        } catch (error) { toast.error(error.message || "No se pudo crear el usuario"); return null; }
    }, [crud, formData, dialogs]);
    const handleEdit = useCallback(async (submittedData = formData) => {
        if (!dialogs.selectedItem)
            return;
        try {
            const updated = await userServices.updateUser(dialogs.selectedItem.id, submittedData ?? formData);
            crud.setItems((items) => items.map((user) => Number(user.id) === Number(updated.id) ? updated : user));
            dialogs.closeEdit();
            toast.success("Usuario actualizado exitosamente");
        } catch (error) { toast.error(error.message || "No se pudo actualizar el usuario"); }
    }, [crud, dialogs, formData]);
    const handleDelete = useCallback(async () => {
        if (!dialogs.selectedItem)
            return;
        const id = dialogs.selectedItem.id;
        try {
            const res = await userServices.deleteUser(id);
            if (res?.action === "deactivated") {
                crud.setItems((items) =>
                    items.map((user) =>
                        Number(user.id) === Number(id)
                            ? { ...user, estado: "INACTIVO", status: "INACTIVO" }
                            : user
                    )
                );
                toast.warning(res.message || "No se puede eliminar, el usuario fue desactivado porque tiene registros asociados.");
            } else {
                crud.setItems((items) => items.filter((user) => Number(user.id) !== Number(id)));
                toast.success(res?.message || "Usuario eliminado exitosamente");
            }
            dialogs.closeDelete();
        } catch (error) { toast.error(error.message || "No se pudo eliminar el usuario"); }
    }, [crud, dialogs]);
    const handleToggleStatus = useCallback(async (user, explicitEstado = null) => {
        const previousEstado = user.estado ?? user.status ?? "ACTIVO";
        try {
            const estado = await userServices.toggleUserStatus(user.id, explicitEstado);
            crud.setItems((items) => items.map((item) => Number(item.id) === Number(user.id) ? { ...item, estado, status: estado } : item));
            if (previousEstado === "BLOQUEADO" && estado === "ACTIVO") {
                toast.success("Usuario desbloqueado y activado exitosamente");
            } else if (estado === "BLOQUEADO") {
                toast.warning("Usuario bloqueado exitosamente");
            } else {
                toast.success(`Usuario marcado como ${estado}`);
            }
        } catch (error) { toast.error(error.message || "No se pudo cambiar el estado"); }
    }, [crud]);
    const openCreate = useCallback(() => {
        setFormData(emptyUserForm);
        dialogs.openCreate();
    }, [dialogs]);
    const openEdit = useCallback((user) => {
        const primerRol =
            user.rolId ??
            (Array.isArray(user.rolIds) && user.rolIds.length > 0 ? Number(user.rolIds[0]) : "") ??
            (Array.isArray(user.roles) && user.roles.length > 0 ? Number(user.roles[0].id) : "");
        setFormData({
            tipo_documento: user.tipo_documento ?? "CC",
            cedula: user.cedula ?? "",
            firstName: user.nombre ?? user.firstName ?? "",
            lastName: user.apellido ?? user.lastName ?? "",
            correo: user.correo ?? user.email ?? "",
            telefono: user.telefono ?? user.phone ?? "",
            rolId: primerRol,
            estado: user.estado ?? user.status ?? "ACTIVO",
            cargo: user.cargo ?? "",
            departamento: user.departamento ?? user.department ?? "",
            direccion: user.direccion ?? user.address ?? "",
        });
        dialogs.openEdit(user);
    }, [dialogs]);
    const clearFilters = useCallback(() => {
        setFilters({ rol: "all", estado: "all", departamento: "all" });
        search.setSearchTerm("");
        sortable.resetSort();
        toast.info("Filtros limpiados");
    }, [search, sortable]);
    const handleExportCSV = useCallback(() => {
        userServices.exportCSV(search.filteredData);
        toast.success("Usuarios exportados a Excel");
    }, [search]);
    const stats = userServices.computeStats(crud.items, search.filteredData.length);
    return {
        users: crud.items,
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

export function useRolesPage() {
    const crud = useCrudState(isApiConfigured ? [] : mockRoles, { name: "Rol" });
    const dialogs = useDialogs();
    const [formData, setFormData] = useState(emptyRoleForm);
    const [permissionRole, setPermissionRole] = useState(null);
    const [filters, setFilters] = useState({
        activo: "all",
    });
    useEffect(() => {
        if (!isApiConfigured) return;
        let active = true;
        Promise.all([userServices.getRoles(), refreshPermissionCatalog()])
            .then(([roles]) => {
                if (active) crud.setItems([...roles]);
            })
            .catch((error) => toast.error(error.message || "No se pudieron cargar los roles"));
        return () => { active = false; };
    }, [crud.setItems]);
    const search = useSearchFilter(
        crud.items,
        (r) => [r.nombre, r.descripcion],
        (r, f) => {
            const activo = typeof r.activo === "boolean" ? r.activo : r.status === "active";
            const matchesActivo = f.activo === "all" ||
                (f.activo === "active" && activo === true) ||
                (f.activo === "inactive" && activo === false);
            return matchesActivo;
        },
        filters
    );
    const sortable = useSortableTable(search.filteredData);
    const pagination = usePagination(sortable.sortedItems, 10);
    const hasActiveFilters = filters.activo !== "all" || search.searchTerm !== "";
    const handleCreate = useCallback(async (roleData) => {
        try {
            const created = await userServices.createRole({
            ...roleData,
            usuarios_asignados: 0,
            creado_en: new Date().toISOString().split("T")[0],
        });
            crud.setItems((items) => [...items, created]);
            dialogs.closeCreate();
            setFormData(emptyRoleForm);
            toast.success("Rol creado exitosamente");
        } catch (error) { toast.error(error.message || "No se pudo crear el rol"); }
    }, [crud, dialogs]);
    const handleEdit = useCallback(async (roleData) => {
        if (!dialogs.selectedItem) return;
        try {
            const updated = await userServices.updateRole(dialogs.selectedItem.id, roleData);
            crud.setItems((items) => items.map((role) => Number(role.id) === Number(updated.id) ? updated : role));
            dialogs.closeEdit();
            setFormData(emptyRoleForm);
            toast.success("Rol actualizado exitosamente");
        } catch (error) { toast.error(error.message || "No se pudo actualizar el rol"); }
    }, [crud, dialogs]);
    const handleSavePermissions = useCallback(async (role, permissionIds) => {
        try {
            const updated = await userServices.updateRole(role.id, {
                nombre: role.nombre,
                descripcion: role.descripcion,
                activo: role.activo,
                permisos_ids: permissionIds,
            });
            const savedPermissionIds = updated.permisosIds ?? updated.permisos_ids ?? permissionIds;
            crud.setItems((items) => items.map((item) => item.id === role.id
                ? { ...item, permisosIds: savedPermissionIds, permisos_ids: savedPermissionIds }
                : item));
            toast.success(`Permisos de ${role.nombre} actualizados`);
            return true;
        } catch (error) {
            toast.error(error.message || `No se pudieron actualizar los permisos de ${role.nombre}`);
            return false;
        }
    }, [crud]);
    const handleDelete = useCallback(async () => {
        if (!dialogs.selectedItem) return;
        const id = dialogs.selectedItem.id;
        try {
            const res = await userServices.deleteRole(id);
            if (res?.action === "deactivated") {
                crud.setItems((items) =>
                    items.map((role) =>
                        Number(role.id) === Number(id)
                            ? { ...role, activo: false }
                            : role
                    )
                );
                toast.warning(res.message || "No se puede eliminar, el rol fue desactivado porque tiene usuarios asociados.");
            } else {
                crud.setItems((items) => items.filter((role) => Number(role.id) !== Number(id)));
                toast.success(res?.message || "Rol eliminado exitosamente");
            }
            dialogs.closeDelete();
        } catch (error) { toast.error(error.message || "No se pudo eliminar el rol"); }
    }, [crud, dialogs]);
    const handleToggleStatus = useCallback(async (role) => {
        try {
            const activo = await userServices.toggleRoleActivo(role.id);
            crud.setItems((items) => items.map((item) => item.id === role.id ? { ...item, activo } : item));
        } catch (error) { toast.error(error.message || "No se pudo cambiar el estado del rol"); }
    }, [crud]);
    const openCreate = useCallback(() => {
        setFormData(emptyRoleForm);
        dialogs.openCreate();
    }, [dialogs]);
    const openEdit = useCallback((role) => {
        setFormData({
            nombre: role.nombre ?? "",
            descripcion: role.descripcion ?? "",
            activo: typeof role.activo === "boolean" ? role.activo : (role.status === "active"),
            permisosIds: [...(role.permisosIds ?? role.permisos_ids ?? [])],
        });
        dialogs.openEdit(role);
    }, [dialogs]);
    const openPermissions = useCallback((role) => setPermissionRole(role), []);
    const clearFilters = useCallback(() => {
        setFilters({ activo: "all" });
        search.setSearchTerm("");
        sortable.resetSort();
        toast.info("Filtros limpiados");
    }, [search, sortable]);
    const handleExportCSV = useCallback(() => {
        const headers = ["ID", "Nombre", "Descripción", "Permisos", "Usuarios Asignados", "Activo", "Fecha Creación"];
        const rows = search.filteredData.map((r) => [
            Number(r.id ?? 0),
            r.nombre ?? "",
            r.descripcion ?? "",
            (r.permisosIds ?? r.permisos_ids ?? []).length,
            Number(r.usuarios_asignados ?? r.usersCount ?? 0),
            r.activo === true ? "Sí" : "No",
            r.creado_en ?? r.createdAt ?? "",
        ]);
        exportStyledExcel({
            filename: "roles",
            sheetName: "Roles",
            title: "Listado de Roles y Permisos",
            headers,
            rows,
        });
        toast.success("Roles exportados a Excel");
    }, [search]);
    const stats = userServices.roleStats(crud.items);
    return {
        roles: crud.items,
        items: pagination.paginatedItems,
        search,
        sortable,
        pagination,
        dialogs,
        formData,
        setFormData,
        permissionRole,
        setPermissionRole,
        filters,
        setFilters,
        hasActiveFilters,
        stats,
        handleCreate,
        handleEdit,
        handleSavePermissions,
        handleDelete,
        handleToggleStatus,
        openCreate,
        openEdit,
        openPermissions,
        clearFilters,
        handleExportCSV,
    };
}
