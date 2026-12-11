import { useState, useMemo, useEffect } from "react";

export const ALLOWED_PAGE_SIZES = [5, 25];
export const DEFAULT_PAGE_SIZE = 5;
const PAGE_SIZE_STORAGE_KEY = "artetours_items_per_page";
const PAGE_SIZE_EVENT = "artetours:pageSizeChange";

function readPersistedPageSize() {
    if (typeof window === "undefined") return DEFAULT_PAGE_SIZE;
    try {
        const raw = Number(window.localStorage.getItem(PAGE_SIZE_STORAGE_KEY));
        if (ALLOWED_PAGE_SIZES.includes(raw)) return raw;
    } catch {
        // ignore storage errors
    }
    return DEFAULT_PAGE_SIZE;
}

function writePersistedPageSize(size) {
    if (typeof window === "undefined") return;
    try {
        window.localStorage.setItem(PAGE_SIZE_STORAGE_KEY, String(size));
        window.dispatchEvent(new CustomEvent(PAGE_SIZE_EVENT, { detail: size }));
    } catch {
        // ignore storage errors
    }
}

export function usePagination(items) {
    const [currentPage, setCurrentPage] = useState(1);
    const [itemsPerPage, setItemsPerPageState] = useState(readPersistedPageSize);

    useEffect(() => {
        if (typeof window === "undefined") return undefined;
        const syncPageSize = (event) => {
            const next = Number(event?.detail ?? readPersistedPageSize());
            if (ALLOWED_PAGE_SIZES.includes(next)) {
                setItemsPerPageState(next);
                setCurrentPage(1);
            }
        };
        window.addEventListener(PAGE_SIZE_EVENT, syncPageSize);
        window.addEventListener("storage", syncPageSize);
        return () => {
            window.removeEventListener(PAGE_SIZE_EVENT, syncPageSize);
            window.removeEventListener("storage", syncPageSize);
        };
    }, []);

    const totalPages = useMemo(
        () => Math.max(1, Math.ceil((items?.length ?? 0) / itemsPerPage)),
        [items?.length, itemsPerPage]
    );

    useEffect(() => {
        if (currentPage > totalPages) {
            setCurrentPage(totalPages);
        }
    }, [currentPage, totalPages]);

    const safeCurrentPage = Math.min(currentPage, totalPages);
    const startIndex = (safeCurrentPage - 1) * itemsPerPage;

    const paginatedItems = useMemo(() => {
        const list = Array.isArray(items) ? items : [];
        return list.slice(startIndex, startIndex + itemsPerPage);
    }, [items, startIndex, itemsPerPage]);

    const goToPage = (page) => {
        const safePage = Math.max(1, Math.min(Number(page) || 1, totalPages));
        setCurrentPage(safePage);
    };

    const setItemsPerPage = (nextLimit) => {
        const parsed = ALLOWED_PAGE_SIZES.includes(Number(nextLimit))
            ? Number(nextLimit)
            : DEFAULT_PAGE_SIZE;
        setItemsPerPageState(parsed);
        writePersistedPageSize(parsed);
        setCurrentPage(1);
    };

    return {
        currentPage: safeCurrentPage,
        setCurrentPage,
        goToPage,
        itemsPerPage,
        setItemsPerPage,
        totalPages,
        startIndex,
        paginatedItems,
        totalItems: items?.length ?? 0,
    };
}
