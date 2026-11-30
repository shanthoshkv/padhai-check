/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_STT_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
