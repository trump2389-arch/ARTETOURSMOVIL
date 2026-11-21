/** Calcula la edad en años completos a partir de una fecha YYYY-MM-DD. Devuelve null si la fecha no es válida. */
export const calculateAge = (value: unknown): number | null => {
	const text = String(value ?? '').slice(0, 10);
	const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
	if (!match) return null;
	const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
	const birth = new Date(year, month - 1, day);
	if (birth.getFullYear() !== year || birth.getMonth() !== month - 1 || birth.getDate() !== day) return null;
	const today = new Date();
	let age = today.getFullYear() - year;
	if (today.getMonth() < month - 1 || (today.getMonth() === month - 1 && today.getDate() < day)) age -= 1;
	return age >= 0 ? age : null;
};

/** Lanza un error 400 si la persona es menor de 18 años o la fecha no es válida. */
export const assertAdult = (birthDate: unknown, required = true) => {
	if (!birthDate) {
		if (required) throw Object.assign(new Error('La fecha de nacimiento es obligatoria.'), { status: 400 });
		return;
	}
	const age = calculateAge(birthDate);
	if (age === null) throw Object.assign(new Error('La fecha de nacimiento no es válida.'), { status: 400 });
	if (age < 18) throw Object.assign(new Error('Solo pueden registrarse personas mayores de 18 años.'), { status: 400 });
};
