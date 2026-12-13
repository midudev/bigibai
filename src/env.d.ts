/// <reference types="astro/client" />

import type { User } from '@supabase/supabase-js'
import type { RequestUserCache } from '@/services/user-cache'

interface ImportMetaEnv {
  readonly SUPABASE_URL: string
  readonly SUPABASE_ANON_KEY: string
  readonly PUBLIC_FACTORY_WS_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

declare global {
  namespace Cloudflare {
    // El adaptador de Astro proporciona este binding después de generar los tipos de cf.
    interface Env {
      ASSETS: Fetcher
    }
  }

  namespace App {
    interface Locals {
      // Sacado de los claims del JWT (getClaims), no es el usuario completo de Supabase Auth
      // La sesión y el ID de administrador se validan en cada petición.
      adminVerified: boolean
      sessionId?: string
      user: null | Pick<User, 'id' | 'email' | 'user_metadata'>
      // Caché firmada en cookie (cupones y logros del usuario) para ahorrar lecturas a Supabase
      userCache?: RequestUserCache
      // Fecha real de la petición
      now: Date
      // Desbloquea todas las puertas del calendario y la fábrica (?abrir)
      unlockAllDoors: boolean
    }
  }

  interface Window {
    L: any
    Supercluster: any
  }
}
