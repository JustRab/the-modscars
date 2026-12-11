// ─────────────────────────────────────────────────────────────
//  CONFIGURACIÓN DE FIREBASE
//  Pega aquí la configuración web de tu proyecto (Consola de Firebase →
//  Configuración del proyecto → Tus apps → SDK). No es secreta: la
//  seguridad la dan las reglas de database.rules.json.
//  Si apiKey se deja vacío, la app corre en MODO LOCAL (sólo sincroniza
//  pestañas del mismo navegador; útil para ensayar).
// ─────────────────────────────────────────────────────────────
export const firebaseConfig = {
  apiKey: '',
  authDomain: '',
  databaseURL: '',
  projectId: '',
  storageBucket: '',
  messagingSenderId: '',
  appId: '',
};

/** Cuenta de admin en Firebase Auth. En la pantalla sólo se pide la contraseña.
 *  Debe coincidir con el correo de database.rules.json. */
export const ADMIN_EMAIL = 'admin@the-modscars.app';

/** Contraseña del admin en MODO LOCAL únicamente. */
export const LOCAL_ADMIN_PASSWORD = 'modscars';

export const isLocalMode = !firebaseConfig.apiKey;
