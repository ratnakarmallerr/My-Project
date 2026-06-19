import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore';

const firebaseConfig = {
  projectId: "titanium-cedar-fdzmz",
  appId: "1:290792291710:web:580f038233c0ece1f5072f",
  apiKey: "AIzaSyAIrdLd4gZeW3Py9VoaUdeOZg_HGbRIxR4",
  authDomain: "titanium-cedar-fdzmz.firebaseapp.com",
  storageBucket: "titanium-cedar-fdzmz.firebasestorage.app",
  messagingSenderId: "290792291710",
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

// Enable fully resilient multi-window offline caching to support offline capabilities out of the box!
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({
    tabManager: persistentMultipleTabManager(),
  }),
});
