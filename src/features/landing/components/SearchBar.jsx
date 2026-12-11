import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { Search, Clock, Users } from "lucide-react";
import { api, isApiConfigured } from "@/shared/lib/api";

const DEFAULT_CATEGORIES = ["Cultura", "Historia", "Gastronomía", "Arte"];

export function SearchBar({
    searchType,
    setSearchType,
    searchDate,
    setSearchDate,
    searchPeople,
    setSearchPeople,
}) {
    const navigate = useNavigate();
    const [categories, setCategories] = useState([]);

    useEffect(() => {
        if (!isApiConfigured) return;
        let active = true;
        api.get("/public/categories")
            .then((data) => {
                if (!active) return;
                const list = Array.isArray(data) ? data : data?.data ?? [];
                if (list.length > 0) setCategories(list);
            })
            .catch(() => {});
        return () => { active = false; };
    }, []);

    const handleSearch = (e) => {
        e.preventDefault();
        const params = new URLSearchParams();
        if (searchType) params.set("cat", searchType);
        if (searchDate) params.set("date", searchDate);
        const paxMatch = String(searchPeople || "").match(/\d+/);
        if (paxMatch) params.set("pax", paxMatch[0]);
        const qs = params.toString();
        navigate(qs ? `/tours?${qs}` : "/tours");
    };

    return (
        <div className="w-full max-w-4xl mx-auto px-4 -mt-16 relative z-20">
            <form
                onSubmit={handleSearch}
                className="bg-white rounded-2xl shadow-2xl p-5 flex flex-col md:flex-row gap-3 items-stretch border border-gray-100"
            >
                <div className="flex-1 flex items-center gap-3 px-4 py-3 bg-gray-50 rounded-xl min-h-[54px]">
                    <Search className="w-4 h-4 text-gray-400 shrink-0" />
                    <select
                        aria-label="Tipo de tour"
                        className="flex-1 bg-transparent text-sm text-gray-700 outline-none"
                        value={searchType}
                        onChange={(e) => setSearchType(e.target.value)}
                    >
                        <option value="">Tipo de tour</option>
                        {categories.length > 0
                            ? categories.map((cat) => (
                                  <option key={cat.id_categoria ?? cat.id} value={String(cat.id_categoria ?? cat.id)}>
                                      {cat.nombre}
                                  </option>
                              ))
                            : DEFAULT_CATEGORIES.map((name) => (
                                  <option key={name} value={name}>
                                      {name}
                                  </option>
                              ))}
                    </select>
                </div>
                <div className="flex-1 flex items-center gap-3 px-4 py-3 bg-gray-50 rounded-xl min-h-[54px]">
                    <Clock className="w-4 h-4 text-gray-400 shrink-0" />
                    <input
                        aria-label="Fecha deseada"
                        type="date"
                        min={new Date().toISOString().slice(0, 10)}
                        className="flex-1 bg-transparent text-sm text-gray-700 outline-none"
                        value={searchDate}
                        onChange={(e) => setSearchDate(e.target.value)}
                    />
                </div>
                <div className="flex-1 flex items-center gap-3 px-4 py-3 bg-gray-50 rounded-xl min-h-[54px]">
                    <Users className="w-4 h-4 text-gray-400 shrink-0" />
                    <select
                        aria-label="Cantidad de personas"
                        className="flex-1 bg-transparent text-sm text-gray-700 outline-none"
                        value={searchPeople}
                        onChange={(e) => setSearchPeople(e.target.value)}
                    >
                        <option value="">Personas</option>
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                            <option key={n} value={String(n)}>
                                {n} persona{n > 1 ? "s" : ""}
                            </option>
                        ))}
                    </select>
                </div>
                <button
                    type="submit"
                    className="px-6 min-h-[54px] min-w-[130px] text-white font-semibold rounded-xl transition-opacity duration-200 hover:opacity-90 shadow-md cursor-pointer"
                    style={{ background: "#FF7A00" }}
                >
                    Buscar
                </button>
            </form>
        </div>
    );
}
