import { initializeApp } from 'firebase/app'
import {
  browserLocalPersistence, browserPopupRedirectResolver, connectAuthEmulator, createUserWithEmailAndPassword, GoogleAuthProvider,
  indexedDBLocalPersistence, initializeAuth, onAuthStateChanged, sendPasswordResetEmail, signInWithCredential, signInWithPopup,
  signInWithEmailAndPassword, signOut, type User,
} from 'firebase/auth'
import { connectFirestoreEmulator, initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from 'firebase/firestore'

// Configuração do projeto Firebase, lida do arquivo .env (veja .env.example).
// Sem ela, o Giro funciona só neste aparelho.
const env = import.meta.env
const config = {
  apiKey: env.VITE_FIREBASE_API_KEY as string | undefined,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined,
  projectId: env.VITE_FIREBASE_PROJECT_ID as string | undefined,
  appId: env.VITE_FIREBASE_APP_ID as string | undefined,
}
export const cloudEnabled = !!(config.apiKey && config.projectId)

const app = cloudEnabled ? initializeApp(config) : null
// initializeAuth sem o módulo de popup: o getAuth() padrão trava no endereço tauri:// do app instalado.
export const auth = app ? initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] }) : null
// Cache persistente: o caixa continua funcionando sem sinal na feira e sincroniza quando a internet volta.
export const db = app ? initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  ignoreUndefinedProperties: true,
}) : null

if (env.VITE_FIREBASE_EMULATOR && auth && db) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
}

export const watchUser = (cb: (u: User | null) => void) => (auth ? onAuthStateChanged(auth, cb) : () => {})
export const signIn = (email: string, password: string) => signInWithEmailAndPassword(auth!, email, password)
export const signUp = (email: string, password: string) => createUserWithEmailAndPassword(auth!, email, password)
export const resetPassword = (email: string) => sendPasswordResetEmail(auth!, email)
export const logOut = () => signOut(auth!)

// Login com Google. O Google não permite login dentro da janela de um app, então no app instalado
// abrimos o navegador numa página nossa; ela faz o login e devolve o resultado por um link giro://auth.
const inApp = '__TAURI_INTERNALS__' in window
const LOGIN_PAGE = 'https://brendo-garagem.github.io/giro/entrar/'
const STATE_KEY = 'giro:login-google'

export async function signInGoogle() {
  if (!inApp) { await signInWithPopup(auth!, new GoogleAuthProvider(), browserPopupRedirectResolver); return }
  const state = crypto.randomUUID()
  localStorage.setItem(STATE_KEY, state)
  const { openUrl } = await import('@tauri-apps/plugin-opener')
  await openUrl(`${LOGIN_PAGE}?state=${state}`)
}

/** Recebe o link giro://auth?... e conclui o login. Só aceita a resposta do pedido que este aparelho fez. */
async function finishGoogle(link: string) {
  const url = new URL(link)
  if (url.protocol !== 'giro:' || !link.startsWith('giro://auth')) return
  const expected = localStorage.getItem(STATE_KEY)
  const token = url.searchParams.get('id_token')
  if (!expected || url.searchParams.get('state') !== expected || !token) return
  localStorage.removeItem(STATE_KEY)
  await signInWithCredential(auth!, GoogleAuthProvider.credential(token))
}

/** Liga a escuta dos links giro:// (só existe no app instalado). */
export async function listenLoginLinks(onError: (e: unknown) => void) {
  if (!inApp || !auth) return
  const { getCurrent, onOpenUrl } = await import('@tauri-apps/plugin-deep-link')
  const handle = (urls: string[] | null) => urls?.forEach(u => finishGoogle(u).catch(onError))
  handle(await getCurrent())
  await onOpenUrl(handle)
}

const ERRORS: Record<string, string> = {
  'auth/invalid-credential': 'E-mail ou senha não conferem.',
  'auth/wrong-password': 'E-mail ou senha não conferem.',
  'auth/user-not-found': 'Não existe conta com esse e-mail.',
  'auth/email-already-in-use': 'Já existe uma conta com esse e-mail. Use "Entrar".',
  'auth/weak-password': 'A senha precisa ter pelo menos 6 caracteres.',
  'auth/invalid-email': 'Esse e-mail não parece válido.',
  'auth/network-request-failed': 'Sem internet. Conecte para entrar pela primeira vez.',
  'auth/too-many-requests': 'Muitas tentativas. Espere alguns minutos.',
  'auth/popup-closed-by-user': 'A janela do Google foi fechada antes de terminar.',
  'auth/account-exists-with-different-credential': 'Esse e-mail já tem conta com senha. Entre com a senha.',
  'auth/operation-not-allowed': 'O login com Google ainda não está ativado.',
}
export const authError = (e: unknown) => ERRORS[(e as { code?: string })?.code ?? ''] ?? 'Não foi possível entrar. Tente de novo.'
