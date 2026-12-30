import { initializeApp, type FirebaseApp } from 'firebase/app'
import { getAuth, signInAnonymously, type Auth } from 'firebase/auth'
import { doc, getDoc, getFirestore, setDoc, type Firestore } from 'firebase/firestore'
import type { ProgressState } from './types'
import { normalizeProgress } from './storage'

const firebaseConfig = {
  apiKey: 'AIzaSyAs9vK36RjyenaqJzbL0w9fqnGMBLOF_r4',
  authDomain: 'neet-prep-joshi.firebaseapp.com',
  projectId: 'neet-prep-joshi',
  storageBucket: 'neet-prep-joshi.firebasestorage.app',
  messagingSenderId: '394141908500',
  appId: '1:394141908500:web:4363c766cd2edecd68f101',
}

const PASS_SALT = 'neet-prep-pass-v1'
const PASS_ITER = 600000
export const NEET_SESSION_KEY = 'neet-prep-session'

export type StudyBuddySession = {
  dataId: string
  admin: boolean
  name: string
  allowed: boolean
}

export type NeetAccessRecord = {
  enabled: boolean
  dataId: string
  phone: string
  name: string
}

let app: FirebaseApp | null = null
let db: Firestore | null = null
let auth: Auth | null = null

function firebaseApp() {
  app ??= initializeApp(firebaseConfig)
  return app
}

function firestore() {
  db ??= getFirestore(firebaseApp())
  return db
}

async function ensureAnonymous() {
  auth ??= getAuth(firebaseApp())
  if (!auth.currentUser) {
    try {
      await signInAnonymously(auth)
    } catch (error) {
      const code = typeof error === 'object' && error && 'code' in error ? String((error as { code: string }).code) : ''
      if (code === 'auth/configuration-not-found' || code === 'auth/operation-not-allowed') {
        throw new Error('Enable Anonymous sign-in in the NEET Firebase project, then reload.')
      }
      throw error
    }
  }
  if (!auth.currentUser) throw new Error('Could not start a NEET sign-in session.')
  return auth.currentUser.uid
}

function hex(bytes: ArrayBuffer) {
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

async function passHash(code: string) {
  const enc = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(PASS_SALT), iterations: PASS_ITER },
    key,
    256,
  )
  return hex(bits)
}

function digits(phone: string) {
  return phone.replace(/\D/g, '')
}

export function readStudyBuddySession(): StudyBuddySession | null {
  try {
    const raw = sessionStorage.getItem(NEET_SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as StudyBuddySession
    if (!parsed?.dataId) return null
    return { ...parsed, allowed: parsed.allowed === true }
  } catch {
    return null
  }
}

export function saveStudyBuddySession(session: StudyBuddySession) {
  sessionStorage.setItem(NEET_SESSION_KEY, JSON.stringify(session))
}

export function clearStudyBuddySession() {
  sessionStorage.removeItem(NEET_SESSION_KEY)
}

export async function readNeetStatus() {
  await ensureAnonymous()
  const snap = await getDoc(doc(firestore(), 'neetAccess', 'status'))
  if (!snap.exists()) return { adminReady: false, studentEnabled: false, progressId: '' }
  const data = snap.data()
  return {
    adminReady: data.adminReady === true,
    studentEnabled: data.studentEnabled === true,
    progressId: typeof data.progressId === 'string' ? data.progressId : '',
  }
}

export async function createAdminPasscode(passcode: string) {
  const code = passcode.replace(/\s+/g, '').toLowerCase()
  if (code.length < 6) throw new Error('Use an admin passcode of at least 6 characters.')
  const uid = await ensureAnonymous()
  const proofPassHash = await passHash(code)
  await setDoc(doc(firestore(), 'neetAccess', 'admin'), { passHash: proofPassHash, createdAt: Date.now() })
  await setDoc(doc(firestore(), 'neetAccess', 'status'), {
    adminReady: true,
    studentEnabled: false,
    progressId: '',
  })
  await bindSession(uid, 'admin', 'admin', proofPassHash)
}

async function bindSession(uid: string, role: 'admin' | 'student', dataId: string, proofPassHash: string, proofPhoneHash = '') {
  const proof = role === 'admin'
    ? { role, dataId, proofPassHash }
    : { role, dataId, proofPassHash, proofPhoneHash }
  await setDoc(doc(firestore(), 'neetSessions', uid), proof)
  await setDoc(doc(firestore(), 'neetSessions', uid), { role, dataId })
}

export async function signInAdmin(passcode: string): Promise<StudyBuddySession | null> {
  const code = passcode.replace(/\s+/g, '').toLowerCase()
  if (!code) return null
  if (!window.crypto?.subtle) throw new Error('Open this page over https to sign in.')
  const uid = await ensureAnonymous()
  try {
    await bindSession(uid, 'admin', 'admin', await passHash(code))
  } catch {
    return null
  }
  return { dataId: 'admin', admin: true, name: 'Admin', allowed: false }
}

export async function signInStudent(phone: string, passcode: string): Promise<StudyBuddySession | null> {
  const phoneDigits = digits(phone)
  const code = passcode.replace(/\s+/g, '').toLowerCase()
  if (phoneDigits.length !== 10 || !code) return null
  if (!window.crypto?.subtle) throw new Error('Open this page over https to sign in.')
  const status = await readNeetStatus()
  if (!status.studentEnabled || !status.progressId) return null
  const uid = await ensureAnonymous()
  try {
    await bindSession(uid, 'student', status.progressId, await passHash(code), await passHash(phoneDigits))
  } catch {
    return null
  }
  return { dataId: status.progressId, admin: false, name: 'Student', allowed: true }
}

export async function loadNeetAccess(): Promise<NeetAccessRecord | null> {
  await ensureAnonymous()
  const snap = await getDoc(doc(firestore(), 'neetAccess', 'allowed'))
  if (!snap.exists()) return null
  const data = snap.data()
  return {
    enabled: data.enabled === true,
    dataId: typeof data.progressId === 'string' ? data.progressId : '',
    phone: typeof data.phone === 'string' ? data.phone : '',
    name: typeof data.name === 'string' ? data.name : 'Student',
  }
}

export async function saveNeetAccess(input: { phone: string; passcode: string; enabled: boolean }) {
  const phone = digits(input.phone)
  const passcode = input.passcode.replace(/\s+/g, '').toLowerCase()
  if (phone.length !== 10) throw new Error('Enter the 10-digit phone number.')
  await ensureAnonymous()
  const current = await loadNeetAccess()
  const dataId = current?.dataId || crypto.randomUUID()
  let passHashValue = ''
  let phoneHashValue = await passHash(phone)
  if (passcode) passHashValue = await passHash(passcode)
  else {
    const existing = await getDoc(doc(firestore(), 'neetAccess', 'allowed'))
    passHashValue = typeof existing.data()?.passHash === 'string' ? existing.data()?.passHash : ''
  }
  if (!passHashValue) throw new Error('Set a passcode before enabling access.')
  await setDoc(doc(firestore(), 'neetAccess', 'allowed'), {
    enabled: input.enabled,
    progressId: dataId,
    passHash: passHashValue,
    phoneHash: phoneHashValue,
    phone,
    name: 'Student',
    updatedAt: Date.now(),
  })
  const status = await readNeetStatus()
  await setDoc(doc(firestore(), 'neetAccess', 'status'), {
    adminReady: true,
    studentEnabled: input.enabled,
    progressId: dataId,
  })
  void status
}

export async function sessionStillAllowed(session: StudyBuddySession) {
  if (!session.allowed) return false
  try {
    await ensureAnonymous()
    await getDoc(doc(firestore(), 'neetProgress', session.dataId))
    return true
  } catch {
    return false
  }
}

export class NeetProgressDenied extends Error {
  constructor() {
    super('Firestore rules do not yet allow the NEET progress collection.')
  }
}

export async function loadNeetProgress(dataId: string): Promise<ProgressState | null> {
  try {
    await ensureAnonymous()
    const snap = await getDoc(doc(firestore(), 'neetProgress', dataId))
    if (!snap.exists()) return null
    const payload = snap.data().payload
    if (typeof payload !== 'string') return null
    return normalizeProgress(JSON.parse(payload) as Partial<ProgressState>)
  } catch (error) {
    if (isDenied(error)) throw new NeetProgressDenied()
    throw error
  }
}

export async function saveNeetProgress(dataId: string, state: ProgressState) {
  try {
    await ensureAnonymous()
    await setDoc(doc(firestore(), 'neetProgress', dataId), {
      payload: JSON.stringify(state),
      updatedAt: Date.now(),
    })
  } catch (error) {
    if (isDenied(error)) throw new NeetProgressDenied()
    throw error
  }
}

function isDenied(error: unknown) {
  return typeof error === 'object' && error !== null && 'code' in error && (error as { code: string }).code === 'permission-denied'
}
