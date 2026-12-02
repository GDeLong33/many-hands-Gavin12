// ===========================================================================
//  The Firebase web app config for this project.
//  Firebase console > Project settings > Your apps > Web app > SDK setup > Config.
//
//  These values are public by design: security comes from firestore.rules.
//  Never put a service-account key or any other secret in this repo.
// ===========================================================================
export const firebaseConfig = {
  apiKey: 'AIzaSyDAl4_AsaVnS3_dsL-fnTQG0ivRzZSXmxo',
  authDomain: 'many-hands-aac3e.firebaseapp.com',
  projectId: 'many-hands-aac3e',
  storageBucket: 'many-hands-aac3e.firebasestorage.app',
  messagingSenderId: '653192668548',
  appId: '1:653192668548:web:6049cfa9a2c5ad611b69d1',
};

// Shown as a small label at the top of screens in the design. Change it to your group's name.
export const COMMUNITY_NAME = 'Eastside Community Food Bank';

// reCAPTCHA v3 site key for Firebase App Check. AI search (Firebase AI Logic) refuses requests
// without an App Check token. Create the key at https://www.google.com/recaptcha/admin (type: v3,
// domains: localhost and <your-username>.github.io), then paste its SECRET key into
// Firebase console > App Check > Apps > your web app > reCAPTCHA. The site key below is public.
export const RECAPTCHA_SITE_KEY = '';
