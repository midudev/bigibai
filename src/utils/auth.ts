const ALLOWED_REDIRECT_PATHS = ['/dashboard', '/registro', '/fabrica', '/']

// Código PKCE (UUID) o token_hash del email: lo que no tenga esa forma no llega a Supabase Auth
export const AUTH_CODE_PATTERN = /^[A-Za-z0-9_-]{16,128}$/

// Función para validar si una ruta es segura
export function isSafeRedirect(path: string): boolean {
  // Premios (/premios/N) y casillas antiguas (/casilla-N-diciembre, que redirigen a la fábrica)
  if (/^\/(premios\/[1-9]\d?|casilla-[1-9]\d?-diciembre)$/.test(path)) {
    return true
  }
  // Permitir rutas explícitamente permitidas
  return ALLOWED_REDIRECT_PATHS.includes(path)
}
