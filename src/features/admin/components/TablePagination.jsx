import { Button } from "@/shared/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";

const PAGE_SIZE_OPTIONS = [5, 25];

export function TablePagination({
    currentPage,
    totalPages,
    totalItems,
    onPageChange,
    itemsLabel = "resultados",
    itemsPerPage,
    onItemsPerPageChange,
}) {
    if (!totalItems || totalItems <= 0) {
        return null;
    }

    const safeTotalPages = Math.max(1, Number(totalPages) || 1);
    const safeCurrentPage = Math.max(1, Math.min(Number(currentPage) || 1, safeTotalPages));
    const pageNumbers = [];
    const maxVisible = 5;

    if (safeTotalPages <= maxVisible) {
        for (let i = 1; i <= safeTotalPages; i++) pageNumbers.push(i);
    } else if (safeCurrentPage <= 3) {
        for (let i = 1; i <= maxVisible; i++) pageNumbers.push(i);
    } else if (safeCurrentPage >= safeTotalPages - 2) {
        for (let i = safeTotalPages - 4; i <= safeTotalPages; i++) pageNumbers.push(i);
    } else {
        for (let i = safeCurrentPage - 2; i <= safeCurrentPage + 2; i++) pageNumbers.push(i);
    }

    const limit = PAGE_SIZE_OPTIONS.includes(Number(itemsPerPage)) ? Number(itemsPerPage) : 5;
    const rangeStart = (safeCurrentPage - 1) * limit + 1;
    const rangeEnd = Math.min(safeCurrentPage * limit, totalItems);

    return (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 sm:gap-3 mt-3 sm:mt-4 pt-2.5 sm:pt-3 border-t border-border/60">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 sm:gap-3 text-xs sm:text-sm text-muted-foreground">
                <p>
                    Mostrando <strong className="text-foreground">{rangeStart}–{rangeEnd}</strong> de{" "}
                    <strong className="text-foreground">{totalItems}</strong> {itemsLabel} · Página{" "}
                    <strong className="text-foreground">{safeCurrentPage}</strong> de{" "}
                    <strong className="text-foreground">{safeTotalPages}</strong>
                </p>
                {typeof onItemsPerPageChange === "function" && (
                    <label className="inline-flex items-center gap-1.5 text-xs">
                        <span>Por página:</span>
                        <select
                            aria-label="Elementos por página"
                            value={limit}
                            onChange={(e) => onItemsPerPageChange(Number(e.target.value))}
                            className="h-8 rounded-md border border-input bg-background px-2 text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                        >
                            {PAGE_SIZE_OPTIONS.map((size) => (
                                <option key={size} value={size}>
                                    {size}
                                </option>
                            ))}
                        </select>
                    </label>
                )}
            </div>

            <div className="flex items-center gap-1.5">
                <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onPageChange(safeCurrentPage - 1)}
                    disabled={safeCurrentPage <= 1}
                    aria-label="Página anterior"
                >
                    <ChevronLeft className="h-4 w-4" />
                </Button>
                {pageNumbers.map((pageNumber) => (
                    <Button
                        key={pageNumber}
                        variant={safeCurrentPage === pageNumber ? "default" : "outline"}
                        size="sm"
                        onClick={() => onPageChange(pageNumber)}
                    >
                        {pageNumber}
                    </Button>
                ))}
                <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onPageChange(safeCurrentPage + 1)}
                    disabled={safeCurrentPage >= safeTotalPages}
                    aria-label="Página siguiente"
                >
                    <ChevronRight className="h-4 w-4" />
                </Button>
            </div>
        </div>
    );
}
