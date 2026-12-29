/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_FIREBASE_API_KEY: string;
  readonly VITE_FIREBASE_AUTH_DOMAIN: string;
  readonly VITE_FIREBASE_PROJECT_ID: string;
  readonly VITE_FIREBASE_STORAGE_BUCKET: string;
  readonly VITE_FIREBASE_MESSAGING_SENDER_ID: string;
  readonly VITE_FIREBASE_APP_ID: string;
  readonly VITE_FIREBASE_MEASUREMENT_ID?: string;
  readonly VITE_CLOUDINARY_CLOUD_NAME: string;
  readonly VITE_CLOUDINARY_UPLOAD_PRESET: string;
  readonly VITE_USE_EMULATORS?: string;
  readonly VITE_CONTACT_EMAIL?: string;
  readonly VITE_WORLD_OPEN?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

/** When this build was made (vite.config.ts), as an ISO date. */
declare const __BUILT__: string;
