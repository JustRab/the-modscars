// ─────────────────────────────────────────────────────────────
//  CONFIGURACIÓN DE FIREBASE
//  Pega aquí la configuración web de tu proyecto (Consola de Firebase →
//  Configuración del proyecto → Tus apps → SDK). No es secreta: la
//  seguridad la dan las reglas de database.rules.json.
//  Si apiKey se deja vacío, la app corre en MODO LOCAL (sólo sincroniza
//  pestañas del mismo navegador; útil para ensayar).
// ─────────────────────────────────────────────────────────────
// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyAWZ8EyQR68gcFvFL4OnuR3AIjvPmVuPOM",
  authDomain: "the-modscars.firebaseapp.com",
  databaseURL: "https://the-modscars-default-rtdb.firebaseio.com",
  projectId: "the-modscars",
  storageBucket: "the-modscars.firebasestorage.app",
  messagingSenderId: "123206883619",
  appId: "1:123206883619:web:a0a6aa02bef38b71551496"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

/** Cuenta de admin en Firebase Auth. En la pantalla sólo se pide la contraseña.
 *  Debe coincidir con el correo de database.rules.json. */
export const ADMIN_EMAIL = 'admin@the-modscars.app';

/** Contraseña del admin en MODO LOCAL únicamente. */
export const LOCAL_ADMIN_PASSWORD = 'modscars';

export const isLocalMode = !firebaseConfig.apiKey;
