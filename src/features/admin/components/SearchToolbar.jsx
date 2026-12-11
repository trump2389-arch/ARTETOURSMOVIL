import { Input } from "@/shared/components/ui/input";
import { Search, Filter, Download } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";
import { Badge } from "@/shared/components/ui/badge";

export function SearchToolbar({
    searchTerm,
    onSearchChange,
    searchPlaceholder = "Buscar...",
    statusFilter,
    onStatusFilterChange,
    statusOptions,
    statusFilterPlaceholder = "Estado",
    hasActiveFilters,
    onToggleFilters,
    onExport,
    extraContent,
}) {
    return (
        <div className="flex gap-2 w-full md:w-auto flex-wrap items-center">
            <div className="relative flex-1 min-w-[160px] md:w-64">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                    placeholder={searchPlaceholder}
                    className="pl-8 h-9 text-xs sm:text-sm"
                    value={searchTerm}
                    onChange={(e) => onSearchChange(e.target.value)}
                />
            </div>

            {statusOptions && onStatusFilterChange && (
                <Select value={statusFilter ?? "all"} onValueChange={onStatusFilterChange}>
                    <SelectTrigger className="w-[125px] sm:w-[140px] h-9 text-xs sm:text-sm">
                        <SelectValue placeholder={statusFilterPlaceholder} />
                    </SelectTrigger>
                    <SelectContent>
                        {statusOptions.map((opt) => (
                            <SelectItem key={opt.value} value={opt.value}>
                                {opt.label}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            )}

            {onToggleFilters && (
                <Button variant="outline" size="sm" className="h-9 text-xs sm:text-sm px-2.5 sm:px-3" onClick={onToggleFilters}>
                    <Filter className="h-3.5 w-3.5 sm:mr-1.5" />
                    <span className="hidden xs:inline sm:inline">Filtros</span>
                    {hasActiveFilters && (
                        <Badge variant="destructive" className="ml-1.5 h-4 w-4 p-0 flex items-center justify-center text-[10px]">
                            !
                        </Badge>
                    )}
                </Button>
            )}

            {onExport && (
                <Button variant="outline" size="sm" className="h-9 text-xs sm:text-sm px-2.5 sm:px-3" onClick={onExport}>
                    <Download className="h-3.5 w-3.5 sm:mr-1.5" />
                    <span className="hidden xs:inline sm:inline">Exportar</span>
                </Button>
            )}

            {extraContent}
        </div>
    );
}
