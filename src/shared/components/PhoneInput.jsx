import { useState } from "react";
import { Input } from "@/shared/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";

export const PHONE_COUNTRY_CODES = [
  { code: "+57", label: "🇨🇴 Colombia (+57)", short: "🇨🇴 +57" },
  { code: "+1", label: "🇺🇸 Estados Unidos / Canadá (+1)", short: "🇺🇸 +1" },
  { code: "+52", label: "🇲🇽 México (+52)", short: "🇲🇽 +52" },
  { code: "+54", label: "🇦🇷 Argentina (+54)", short: "🇦🇷 +54" },
  { code: "+55", label: "🇧🇷 Brasil (+55)", short: "🇧🇷 +55" },
  { code: "+56", label: "🇨🇱 Chile (+56)", short: "🇨🇱 +56" },
  { code: "+51", label: "🇵🇪 Perú (+51)", short: "🇵🇪 +51" },
  { code: "+593", label: "🇪🇨 Ecuador (+593)", short: "🇪🇨 +593" },
  { code: "+58", label: "🇻🇪 Venezuela (+58)", short: "🇻🇪 +58" },
  { code: "+507", label: "🇵🇦 Panamá (+507)", short: "🇵🇦 +507" },
  { code: "+506", label: "🇨🇷 Costa Rica (+506)", short: "🇨🇷 +506" },
  { code: "+598", label: "🇺🇾 Uruguay (+598)", short: "🇺🇾 +598" },
  { code: "+591", label: "🇧🇴 Bolivia (+591)", short: "🇧🇴 +591" },
  { code: "+595", label: "🇵🇾 Paraguay (+595)", short: "🇵🇾 +595" },
  { code: "+34", label: "🇪🇸 España (+34)", short: "🇪🇸 +34" },
  { code: "+39", label: "🇮🇹 Italia (+39)", short: "🇮🇹 +39" },
  { code: "+49", label: "🇩🇪 Alemania (+49)", short: "🇩🇪 +49" },
  { code: "+33", label: "🇫🇷 Francia (+33)", short: "🇫🇷 +33" },
  { code: "+44", label: "🇬🇧 Reino Unido (+44)", short: "🇬🇧 +44" },
];

const DEFAULT_CODE = "+57";
// Códigos ordenados del más largo al más corto para detectar el prefijo correcto.
const CODES_BY_LENGTH = [...PHONE_COUNTRY_CODES].sort((a, b) => b.code.length - a.code.length);

/** Separa "+57 3001234567" en { code: "+57", number: "3001234567" }. */
export function splitPhone(value) {
  const raw = String(value ?? "").trim();
  if (!raw) return { code: DEFAULT_CODE, number: "" };
  if (raw.startsWith("+")) {
    const compact = raw.replace(/[\s.-]/g, "");
    const match = CODES_BY_LENGTH.find((c) => compact.startsWith(c.code));
    if (match) return { code: match.code, number: compact.slice(match.code.length).replace(/\D/g, "") };
    return { code: DEFAULT_CODE, number: compact.replace(/\D/g, "") };
  }
  return { code: DEFAULT_CODE, number: raw.replace(/\D/g, "") };
}

/** Teléfono con lista desplegable de indicativo de país y solo dígitos. Valor: "+57 3001234567". */
export function PhoneInput({ value, onChange, onBlur, name, disabled, placeholder = "3001234567", className }) {
  const parsed = splitPhone(value);
  const [pickedCode, setPickedCode] = useState(null);
  // Si hay número, el indicativo sale del valor; si no, se recuerda el elegido por el usuario.
  const code = parsed.number ? parsed.code : (pickedCode ?? parsed.code);
  const number = parsed.number;
  const emit = (nextCode, nextNumber) => onChange?.(nextNumber ? `${nextCode} ${nextNumber}` : "");

  return (
    <div className={`flex gap-2 ${className ?? ""}`}>
      <Select value={code} onValueChange={(next) => { setPickedCode(next); emit(next, number); }} disabled={disabled}>
        <SelectTrigger className="w-[120px] shrink-0" aria-label="Indicativo del país">
          <SelectValue>{PHONE_COUNTRY_CODES.find((c) => c.code === code)?.short ?? code}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          {PHONE_COUNTRY_CODES.map((c) => (
            <SelectItem key={c.code} value={c.code}>{c.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Input
        name={name}
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        maxLength={15}
        disabled={disabled}
        placeholder={placeholder}
        value={number}
        onBlur={onBlur}
        onChange={(e) => emit(code, e.target.value.replace(/\D/g, "").slice(0, 15))}
      />
    </div>
  );
}

/** Input que solo admite dígitos (cédula, número de documento). Con `alphanumeric` también admite letras (pasaporte). */
export function NumericInput({ value, onChange, maxLength = 15, alphanumeric = false, ...props }) {
  return (
    <Input
      {...props}
      type="text"
      inputMode={alphanumeric ? "text" : "numeric"}
      autoComplete="off"
      maxLength={maxLength}
      value={value ?? ""}
      onChange={(e) => {
        const clean = alphanumeric
          ? e.target.value.replace(/[^A-Za-z0-9]/g, "").toUpperCase()
          : e.target.value.replace(/\D/g, "");
        onChange?.(clean.slice(0, maxLength));
      }}
    />
  );
}

/** Input de moneda en pesos colombianos ($ 200.000) que elimina ceros a la izquierda y devuelve valor numérico. */
export function CurrencyInput({ value, onChange, onBlur, name, disabled, placeholder = "$ 0", className, ...props }) {
  const numericValue = Number(value ?? 0);
  const displayValue = Number.isFinite(numericValue) && numericValue > 0
    ? `$ ${Math.round(numericValue).toLocaleString("es-CO")}`
    : "";

  return (
    <Input
      {...props}
      name={name}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      disabled={disabled}
      placeholder={placeholder}
      className={className}
      value={displayValue}
      onBlur={onBlur}
      onChange={(e) => {
        const digits = e.target.value.replace(/\D/g, "").replace(/^0+/, "");
        onChange?.(digits ? Number(digits) : 0);
      }}
    />
  );
}
