import { useCallback, useEffect, useState } from "react";

const DARK_MODE_STORAGE_KEY = "artetours_dark_mode";
const DARK_MODE_EVENT = "artetours:dark-mode-change";

export function readStoredDarkMode() {
    if (typeof window === "undefined") return false;
    try {
        return window.localStorage.getItem(DARK_MODE_STORAGE_KEY) === "true";
    } catch {
        return false;
    }
}

export function applyDarkMode(enabled) {
    if (typeof document === "undefined") return;
    document.documentElement.classList.toggle("dark", Boolean(enabled));
}

export function initDarkMode() {
    applyDarkMode(readStoredDarkMode());
}

export function useDarkMode() {
    const [darkMode, setDarkModeState] = useState(() => {
        const initial = readStoredDarkMode();
        applyDarkMode(initial);
        return initial;
    });

    useEffect(() => {
        applyDarkMode(darkMode);
    }, [darkMode]);

    useEffect(() => {
        if (typeof window === "undefined") return undefined;
        const sync = (event) => {
            const next =
                typeof event?.detail === "boolean"
                    ? event.detail
                    : readStoredDarkMode();
            applyDarkMode(next);
            setDarkModeState(next);
        };
        window.addEventListener(DARK_MODE_EVENT, sync);
        window.addEventListener("storage", sync);
        return () => {
            window.removeEventListener(DARK_MODE_EVENT, sync);
            window.removeEventListener("storage", sync);
        };
    }, []);

    const setDarkMode = useCallback((nextValue) => {
        setDarkModeState((prev) => {
            const resolved = typeof nextValue === "function" ? Boolean(nextValue(prev)) : Boolean(nextValue);
            applyDarkMode(resolved);
            try {
                window.localStorage.setItem(DARK_MODE_STORAGE_KEY, String(resolved));
                window.dispatchEvent(new CustomEvent(DARK_MODE_EVENT, { detail: resolved }));
            } catch {
                // ignore storage errors
            }
            return resolved;
        });
    }, []);

    const toggleDarkMode = useCallback(() => {
        setDarkMode((prev) => !prev);
    }, [setDarkMode]);

    return { darkMode, setDarkMode, toggleDarkMode };
}
