/* Экран входа (email/пароль) */
import { auth, signInWithEmailAndPassword, signOut } from './firebase.js';

export function initAuth(onLoggedIn, onLoggedOut) {
  const screen = document.getElementById('authScreen');
  const form = document.getElementById('authForm');
  const emailEl = document.getElementById('authEmail');
  const passEl = document.getElementById('authPass');
  const errEl = document.getElementById('authError');
  const logoutBtn = document.getElementById('logoutBtn');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errEl.textContent = '';
    try {
      await signInWithEmailAndPassword(auth, emailEl.value.trim(), passEl.value);
    } catch (err) {
      errEl.textContent = 'Ошибка входа: ' + (err.code || err.message);
    }
  });

  logoutBtn.addEventListener('click', async () => {
    await signOut(auth);
  });

  // слушатель состояния
  import('./firebase.js').then(({ onAuthStateChanged }) => {
    onAuthStateChanged(auth, (user) => {
      if (user) {
        screen.classList.remove('open');
        onLoggedIn(user);
      } else {
        screen.classList.add('open');
        onLoggedOut();
      }
    });
  });
}
