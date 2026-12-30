/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Adresse d'un autre serveur PocketBase, pour développer ou tester sans toucher aux vraies données. */
  readonly VITE_PB_URL?: string
}

declare const __APP_VERSION__: string
