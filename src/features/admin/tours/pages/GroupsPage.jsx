import { useState } from "react";
import { DashboardLayout } from "@/features/admin/layout/components/AdminLayout";
import { PageHeader } from "@/features/admin/components/PageHeader";
import { Button } from "@/shared/components/ui/button";
import { Plus, Calendar as CalendarIcon, List } from "lucide-react";
import { Card, CardContent } from "@/shared/components/ui/card";
import { SearchToolbar } from "@/features/admin/components/SearchToolbar";
import { TablePagination } from "@/features/admin/components/TablePagination";
import { DeparturesCalendarView } from "@/shared/components/DeparturesCalendarView";
import { SALIDA_STATUS_OPTIONS } from "../tourServices";
import { useGroupsPage } from "../hooks/useToursPage";
import { GroupsStats } from "../components/GroupsStats";
import { GroupsFilters } from "../components/GroupsFilters";
import { GroupsTableFull } from "../components/GroupsTableFull";
import { GroupCreateEditDialog } from "../components/GroupCreateEditDialog";
import { GroupDeleteDialog } from "../components/GroupDeleteDialog";
import { GroupDetailDialog } from "../components/GroupsGrid";

export function GroupsPage() {
    const state = useGroupsPage();
    const [viewMode, setViewMode] = useState("list");
    return (
        <DashboardLayout>
            <div className="space-y-6">
                <PageHeader
                    title="Salidas de Tours"
                    subtitle="Organiza salidas, asigna guías y gestiona cupos"
                    action={
                        <div className="flex items-center gap-2">
                            <div className="inline-flex rounded-lg border bg-muted/30 p-0.5">
                                <Button
                                    type="button"
                                    size="sm"
                                    variant={viewMode === "list" ? "default" : "ghost"}
                                    className="h-8 px-2.5 text-xs gap-1"
                                    onClick={() => setViewMode("list")}
                                >
                                    <List className="h-3.5 w-3.5" />
                                    Lista
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant={viewMode === "calendar" ? "default" : "ghost"}
                                    className="h-8 px-2.5 text-xs gap-1"
                                    onClick={() => setViewMode("calendar")}
                                >
                                    <CalendarIcon className="h-3.5 w-3.5" />
                                    Calendario
                                </Button>
                            </div>
                            <Button onClick={state.openCreate}>
                                <Plus className="mr-2 h-4 w-4" />
                                Crear Salida
                            </Button>
                        </div>
                    }
                />

                <GroupsStats
                    total={state.stats.total}
                    totalParticipantes={state.stats.totalParticipantes}
                    disponibles={state.stats.disponibles}
                    completas={state.stats.completas}
                    programadas={state.stats.programadas}
                    finalizadas={state.stats.finalizadas}
                    canceladas={state.stats.canceladas}
                    filtered={state.stats.filtered}
                />

                <SearchToolbar
                    searchTerm={state.search.searchTerm}
                    onSearchChange={state.search.setSearchTerm}
                    searchPlaceholder="Buscar salida..."
                    statusFilter={state.filters.estado}
                    onStatusFilterChange={(value) =>
                        state.setFilters({ ...state.filters, estado: value })
                    }
                    statusOptions={SALIDA_STATUS_OPTIONS}
                    hasActiveFilters={state.hasActiveFilters}
                    onToggleFilters={state.dialogs.toggleFilters}
                    onExport={state.handleExportCSV}
                />

                {state.dialogs.isFilterOpen && (
                    <GroupsFilters
                        filters={state.filters}
                        setFilters={state.setFilters}
                        onClear={state.clearFilters}
                    />
                )}

                <Card>
                    <CardContent className="pt-6">
                        {viewMode === "calendar" ? (
                            <DeparturesCalendarView
                                departures={state.search.filteredData}
                                onSelectDeparture={state.dialogs.openDetail}
                            />
                        ) : (
                            <>
                                <GroupsTableFull
                                    items={state.items}
                                    onDetail={state.dialogs.openDetail}
                                    onEdit={state.openEdit}
                                    onDelete={state.dialogs.openDelete}
                                    onToggleStatus={state.handleToggleStatus}
                                    sortField={state.sortable.sortField}
                                    onSort={state.sortable.handleSort}
                                    getSortIcon={state.sortable.getSortIcon}
                                    totalItems={state.pagination.totalItems}
                                    startIndex={state.pagination.startIndex}
                                />
                                <TablePagination
                                    currentPage={state.pagination.currentPage}
                                    totalPages={state.pagination.totalPages}
                                    totalItems={state.pagination.totalItems}
                                    itemsPerPage={state.pagination.itemsPerPage}
                                    onPageChange={state.pagination.goToPage}
                                    onItemsPerPageChange={state.pagination.setItemsPerPage}
                                    itemsLabel="salidas"
                                />
                            </>
                        )}
                    </CardContent>
                </Card>
            </div>

            <GroupCreateEditDialog
                open={state.dialogs.isCreateOpen}
                onOpenChange={state.dialogs.setIsCreateOpen}
                formData={state.formData}
                setFormData={state.setFormData}
                onSubmit={state.handleCreate}
            />

            <GroupCreateEditDialog
                open={state.dialogs.isEditOpen}
                onOpenChange={state.dialogs.setIsEditOpen}
                formData={state.formData}
                setFormData={state.setFormData}
                onSubmit={state.handleEdit}
                isEdit
            />

            <GroupDetailDialog
                open={state.dialogs.isDetailOpen}
                onOpenChange={state.dialogs.setIsDetailOpen}
                group={state.dialogs.selectedItem}
            />

            <GroupDeleteDialog
                open={state.dialogs.isDeleteOpen}
                onOpenChange={state.dialogs.setIsDeleteOpen}
                group={state.dialogs.selectedItem}
                onConfirm={state.handleDelete}
            />
        </DashboardLayout>
    );
}
