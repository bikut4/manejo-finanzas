// Cuentas privadas con Google (Firebase). Mientras esto esté en null, la app funciona como siempre:
// todo se guarda en el dispositivo y no pide iniciar sesión.
// Para activarlas, sigue «Cuentas privadas con Google» en el README y pega aquí los datos de tu proyecto de Firebase.
// Estos valores no son secretos: lo que protege los datos son las reglas de Firestore (archivo firestore.rules).
window.MF_FIREBASE = null;
/* Ejemplo:
window.MF_FIREBASE = {
  apiKey: 'AIza...',
  authDomain: 'tu-proyecto.firebaseapp.com',
  projectId: 'tu-proyecto',
  appId: '1:1234567890:web:abc123'
};
*/
