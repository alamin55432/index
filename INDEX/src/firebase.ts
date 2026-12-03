import firebase from 'firebase/compat/app';
import 'firebase/compat/firestore';
import 'firebase/compat/auth';

const firebaseConfig = {
  apiKey: 'AIzaSyCwxTRS9qV4E_SKNcDbwZhpAbmt9lzTTB0',
  authDomain: 'uthan-app.firebaseapp.com',
  databaseURL: 'https://uthan-app-default-rtdb.firebaseio.com',
  projectId: 'uthan-app',
  storageBucket: 'uthan-app.firebasestorage.app',
  messagingSenderId: '38539464818',
  appId: '1:38539464818:web:8518def23c53c3ec5ff2eb',
  measurementId: 'G-WVRJNJBVTY',
};

if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}

export const db = firebase.firestore();
try {
  db.enablePersistence({ synchronizeTabs: true }).catch(() => {});
} catch {
  // Ignore persistence errors in unsupported browsers/tabs
}

export const auth = firebase.auth();
export const serverTimestamp = () => firebase.firestore.FieldValue.serverTimestamp();
export default firebase;
