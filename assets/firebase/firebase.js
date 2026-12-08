// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
    apiKey: "AIzaSyB4hKzXEIjZ86GhP6EgarlHyG1JDjZP7Kg",
    authDomain: "theplanape.firebaseapp.com",
    projectId: "theplanape",
    storageBucket: "theplanape.appspot.com",
    messagingSenderId: "259739496819",
    appId: "1:259739496819:web:ae95812a69084658189506",
    measurementId: "G-3QT5X222R2"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);