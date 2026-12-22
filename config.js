// Cuentas privadas con Google (Firebase). Mientras esto esté en null, la app funciona como siempre:
// todo se guarda en el dispositivo y no pide iniciar sesión.
// Para activarlas, sigue «Cuentas privadas con Google» en el README y pega aquí los datos de tu proyecto de Firebase.
// Estos valores no son secretos: lo que protege los datos son las reglas de Firestore (archivo firestore.rules).
window.MF_FIREBASE = {
  apiKey: 'AIzaSyCe8eU4qFu47Lf37lFNUg1eod14py1idww',
  authDomain: 'manejo-finanzas-590a6.firebaseapp.com',
  projectId: 'manejo-finanzas-590a6',
  appId: '1:140634706032:web:6ea40671e15d9f3e5de4b5',
  // Cliente web de Google para el botón «Continuar con Google» (su origen autorizado es https://bikut4.github.io)
  googleClientId: '140634706032-s4bec3if31eiac412mk6aio9vo7lmg2f.apps.googleusercontent.com'
};
/* Ejemplo:
window.MF_FIREBASE = {
  apiKey: 'AIza...',
  authDomain: 'tu-proyecto.firebaseapp.com',
  projectId: 'tu-proyecto',
  appId: '1:1234567890:web:abc123'
};
*/
