import { useState, useEffect } from "react";
import { toast } from "sonner";
import {
  loadAllSettings,
  getAllDefaults,
  saveSettingsSection,
  fetchSettingsFromApi,
} from "../settingsServices";
import { isApiConfigured } from "@/shared/lib/api";

const LABEL_TO_SECTION = {
  Perfil: "profile",
  Notificaciones: "notifications",
  Seguridad: "security",
  Preferencias: "preferences",
  Facturación: "billing",
  Integraciones: "integrations",
};

export function useSettingsPage() {
  const initial = isApiConfigured ? getAllDefaults() : loadAllSettings();

  const [activeTab, setActiveTab] = useState("profile");
  const [profile, setProfile] = useState(initial.profile);
  const [notifications, setNotifications] = useState(initial.notifications);
  const [security, setSecurity] = useState(initial.security);
  const [preferences, setPreferences] = useState(initial.preferences);
  const [billing, setBilling] = useState(initial.billing);
  const [integrations, setIntegrations] = useState(initial.integrations);

  useEffect(() => {
    if (!isApiConfigured) return;
    let active = true;
    fetchSettingsFromApi()
      .then((settings) => {
        if (!active) return;
        setProfile(settings.profile);
        setNotifications(settings.notifications);
        setSecurity(settings.security);
        setPreferences(settings.preferences);
        setBilling(settings.billing);
        setIntegrations(settings.integrations);
      })
      .catch((error) => toast.error(error.message || "No se pudo cargar la configuración"));
    return () => { active = false; };
  }, []);

  const saveSection = async (sectionLabel) => {
    const sectionKey = LABEL_TO_SECTION[sectionLabel] || sectionLabel?.toLowerCase();
    const stateBySection = {
      profile,
      notifications,
      security,
      preferences,
      billing,
      integrations,
    };
    const payload = stateBySection[sectionKey];
    if (payload && sectionKey) {
      try {
        const result = await saveSettingsSection(sectionKey, payload);
        if (result === false) throw new Error("No se pudo guardar en este navegador");
        if (sectionKey === "profile") {
          try {
            const rawUser = window.localStorage.getItem("artetours_user");
            if (rawUser) {
              const parsed = JSON.parse(rawUser);
              const parts = String(payload.fullName || "").trim().split(/\s+/).filter(Boolean);
              const updatedUser = {
                ...parsed,
                ...(parts[0] ? { nombre: parts[0] } : {}),
                ...(parts.length > 1 ? { apellido: parts.slice(1).join(" ") } : {}),
                ...(payload.email ? { correo: payload.email } : {}),
                ...(payload.foto_url !== undefined ? { foto_url: payload.foto_url } : {}),
              };
              window.localStorage.setItem("artetours_user", JSON.stringify(updatedUser));
            }
          } catch {}
          window.dispatchEvent(new CustomEvent("artetours:profile-updated", { detail: payload }));
        }
        toast.success(`Sección "${sectionLabel}" guardada exitosamente`);
      } catch (error) {
        toast.error(error.message || `No se pudo guardar "${sectionLabel}"`);
        return false;
      }
    }
    if (sectionKey === "security") {
      setSecurity({
        ...security,
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
    }
    return true;
  };

  return {
    activeTab,
    setActiveTab,
    profile,
    setProfile,
    notifications,
    setNotifications,
    security,
    setSecurity,
    preferences,
    setPreferences,
    billing,
    setBilling,
    integrations,
    setIntegrations,
    saveSection,
  };
}

