import bcrypt from 'bcryptjs';

// Cifra con el formato $2y$ de Laravel, así la clave sirve en ambos sistemas
export async function cifrarClave(texto: string) {
  const hash = await bcrypt.hash(texto, 10);
  return hash.replace(/^\$2[ab]\$/, '$2y$');
}

export function verificarClave(texto: string, hash: string) {
  return bcrypt.compare(texto, hash);
}
