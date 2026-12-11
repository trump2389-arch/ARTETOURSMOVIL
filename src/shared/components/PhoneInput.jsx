import { useState } from "react";
import { Input } from "@/shared/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/shared/components/ui/select";

export const PHONE_COUNTRY_CODES = [
  { code: "+57", country: "Colombia", label: "🇨🇴 Colombia (+57)", short: "🇨🇴 +57", minDigits: 10, maxDigits: 10, placeholder: "3001234567" },
  { code: "+1", country: "Estados Unidos / Canadá", label: "🇺🇸 Estados Unidos / Canadá (+1)", short: "🇺🇸 +1", minDigits: 10, maxDigits: 10, placeholder: "3055550101" },
  { code: "+52", country: "México", label: "🇲🇽 México (+52)", short: "🇲🇽 +52", minDigits: 10, maxDigits: 10, placeholder: "5512345678" },
  { code: "+54", country: "Argentina", label: "🇦🇷 Argentina (+54)", short: "🇦🇷 +54", minDigits: 10, maxDigits: 10, placeholder: "1123456789" },
  { code: "+55", country: "Brasil", label: "🇧🇷 Brasil (+55)", short: "🇧🇷 +55", minDigits: 10, maxDigits: 11, placeholder: "11987654321" },
  { code: "+56", country: "Chile", label: "🇨🇱 Chile (+56)", short: "🇨🇱 +56", minDigits: 9, maxDigits: 9, placeholder: "912345678" },
  { code: "+51", country: "Perú", label: "🇵🇪 Perú (+51)", short: "🇵🇪 +51", minDigits: 9, maxDigits: 9, placeholder: "987654321" },
  { code: "+593", country: "Ecuador", label: "🇪🇨 Ecuador (+593)", short: "🇪🇨 +593", minDigits: 9, maxDigits: 9, placeholder: "991234567" },
  { code: "+58", country: "Venezuela", label: "🇻🇪 Venezuela (+58)", short: "🇻🇪 +58", minDigits: 10, maxDigits: 10, placeholder: "4121234567" },
  { code: "+507", country: "Panamá", label: "🇵🇦 Panamá (+507)", short: "🇵🇦 +507", minDigits: 8, maxDigits: 8, placeholder: "61234567" },
  { code: "+506", country: "Costa Rica", label: "🇨🇷 Costa Rica (+506)", short: "🇨🇷 +506", minDigits: 8, maxDigits: 8, placeholder: "81234567" },
  { code: "+598", country: "Uruguay", label: "🇺🇾 Uruguay (+598)", short: "🇺🇾 +598", minDigits: 8, maxDigits: 9, placeholder: "91234567" },
  { code: "+591", country: "Bolivia", label: "🇧🇴 Bolivia (+591)", short: "🇧🇴 +591", minDigits: 8, maxDigits: 8, placeholder: "71234567" },
  { code: "+595", country: "Paraguay", label: "🇵🇾 Paraguay (+595)", short: "🇵🇾 +595", minDigits: 9, maxDigits: 9, placeholder: "981234567" },
  { code: "+34", country: "España", label: "🇪🇸 España (+34)", short: "🇪🇸 +34", minDigits: 9, maxDigits: 9, placeholder: "612345678" },
  { code: "+39", country: "Italia", label: "🇮🇹 Italia (+39)", short: "🇮🇹 +39", minDigits: 9, maxDigits: 10, placeholder: "3123456789" },
  { code: "+49", country: "Alemania", label: "🇩🇪 Alemania (+49)", short: "🇩🇪 +49", minDigits: 10, maxDigits: 11, placeholder: "15123456789" },
  { code: "+33", country: "Francia", label: "🇫🇷 Francia (+33)", short: "🇫🇷 +33", minDigits: 9, maxDigits: 9, placeholder: "612345678" },
  { code: "+44", country: "Reino Unido", label: "🇬🇧 Reino Unido (+44)", short: "🇬🇧 +44", minDigits: 10, maxDigits: 10, placeholder: "7123456789" },
];

const DEFAULT_CODE = "+57";
// Códigos ordenados del más largo al más corto para detectar el prefijo correcto.
const CODES_BY_LENGTH = [...PHONE_COUNTRY_CODES].sort((a, b) => b.code.length - a.code.length);

export function getPhoneCountryRule(code) {
  return PHONE_COUNTRY_CODES.find((c) => c.code === code) ?? PHONE_COUNTRY_CODES[0];
}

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

/** Valida que el número tenga exactamente la cantidad de dígitos permitida para su país. */
export function getPhoneValidationError(value) {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  const { code, number } = splitPhone(raw);
  const rule = getPhoneCountryRule(code);
  if (!number) return "Ingresa un número de teléfono válido.";
  if (number.length < rule.minDigits || number.length > rule.maxDigits) {
    const rangeLabel =
      rule.minDigits === rule.maxDigits
        ? `${rule.maxDigits} dígitos`
        : `entre ${rule.minDigits} y ${rule.maxDigits} dígitos`;
    return `Para ${rule.country} (${rule.code}) el teléfono debe tener ${rangeLabel}.`;
  }
  return "";
}

/** Teléfono con lista desplegable de indicativo de país y límite exacto de dígitos por país. */
export function PhoneInput({ value, onChange, onBlur, name, disabled, placeholder, className }) {
  const parsed = splitPhone(value);
  const [pickedCode, setPickedCode] = useState(null);
  // Si hay número, el indicativo sale del valor; si no, se recuerda el elegido por el usuario.
  const code = parsed.number ? parsed.code : (pickedCode ?? parsed.code);
  const countryRule = getPhoneCountryRule(code);
  const maxDigits = countryRule.maxDigits;
  const number = parsed.number.slice(0, maxDigits);
  const effectivePlaceholder = placeholder ?? countryRule.placeholder;
  const emit = (nextCode, nextNumber) => {
    const nextRule = getPhoneCountryRule(nextCode);
    const trimmed = String(nextNumber ?? "").replace(/\D/g, "").slice(0, nextRule.maxDigits);
    onChange?.(trimmed ? `${nextCode} ${trimmed}` : "");
  };

  return (
    <div className={`flex w-full min-w-0 gap-1.5 ${className ?? ""}`}>
      <Select value={code} onValueChange={(next) => { setPickedCode(next); emit(next, number); }} disabled={disabled}>
        <SelectTrigger className="w-[82px] shrink-0 px-2 text-xs gap-1" aria-label="Indicativo del país">
          <SelectValue>{countryRule.short ?? code}</SelectValue>
        </SelectTrigger>
        <SelectContent className="min-w-[230px]">
          {PHONE_COUNTRY_CODES.map((c) => (
            <SelectItem key={c.code} value={c.code}>{c.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Input
        className="min-w-0 flex-1"
        name={name}
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        maxLength={maxDigits}
        disabled={disabled}
        placeholder={effectivePlaceholder}
        value={number}
        onBlur={onBlur}
        onChange={(e) => emit(code, e.target.value)}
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
