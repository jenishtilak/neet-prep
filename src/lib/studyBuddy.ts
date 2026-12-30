import { initializeApp } from 'firebase/app'
import { deleteDoc, doc, getDoc, getFirestore, setDoc } from 'firebase/firestore'
import type { ProgressState } from './types'
import { normalizeProgress } from './storage'

// Same public web config Study Buddy already serves on joshistudies.in.
const firebaseConfig = {
  apiKey: 'AIzaSyAiokEAyAhr58wI2-eVIqIq0HXb8-R6lPU',
  authDomain: 'study-buddy-joshi.firebaseapp.com',
  projectId: 'study-buddy-joshi',
  storageBucket: 'study-buddy-joshi.firebasestorage.app',
  messagingSenderId: '424607114715',
  appId: '1:424607114715:web:054822935d0b7a9f4df3fe',
}

const PASS_SALT = 'b6b810d28bd0854b1149f7702e91a4ac'
const PASS_ITER = 600000
const STUDENT_PASS_HASH = '7d6d0c893d79ca496ef5d586bca3499bcdfee4885ff8c2950fdf25563a6fc6c1'
const ADMIN_PASS_HASH = '662ef3c26730deda43d26098f657c6d49a4dfb5cbec3c8291afa1b36ece586d7'
const ADMIN_SEAL = {
  salt: '22210685504c38439ee0904103a705dd',
  iv: '136e937e4aad1a86cabadbd9',
  ct: 'bc0347f121a4a393ffba0d34d5054d96ebafb8381ea01df20378',
}

const SESSION_KEY = 'neet-study-buddy-session'

export type StudyBuddySession = {
  dataId: string
  admin: boolean
  name: string
  allowed: boolean
}

const app = initializeApp(firebaseConfig)
const db = getFirestore(app)

function hex(bytes: ArrayBuffer) {
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

function bytesFromHex(value: string) {
  return new Uint8Array(value.match(/../g)?.map((part) => parseInt(part, 16)) ?? [])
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

async function unsealStudentId(code: string) {
  const enc = new TextEncoder()
  const base = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveKey'])
  const key = await crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(ADMIN_SEAL.salt), iterations: PASS_ITER },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt'],
  )
  const plain = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: bytesFromHex(ADMIN_SEAL.iv) },
    key,
    bytesFromHex(ADMIN_SEAL.ct),
  )
  return new TextDecoder().decode(plain)
}

export function readStudyBuddySession(): StudyBuddySession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as StudyBuddySession
    if (!parsed?.dataId) return null
    return { ...parsed, allowed: parsed.allowed === true }
  } catch {
    return null
  }
}

export function saveStudyBuddySession(session: StudyBuddySession) {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session))
}

export function clearStudyBuddySession() {
  sessionStorage.removeItem(SESSION_KEY)
}

export async function signInWithStudyBuddyPasscode(raw: string): Promise<StudyBuddySession | null> {
  const code = raw.replace(/\s+/g, '').toLowerCase()
  if (!code) return null
  if (!window.crypto?.subtle) throw new Error('Open this page over https to sign in.')
  const hash = await passHash(code)
  if (hash === STUDENT_PASS_HASH) {
    return { dataId: code, admin: false, name: 'Joshin', allowed: false }
  }
  if (hash === ADMIN_PASS_HASH) {
    const dataId = await unsealStudentId(code)
    return { dataId, admin: true, name: 'Admin', allowed: false }
  }

  // Only an enabled NEET access record may open the app.
  // The document id is the passcode hash, so no phone number is stored in the app.
  try {
    const snap = await getDoc(doc(db, 'neetAccess', hash))
    if (snap.exists()) {
      const data = snap.data() as { dataId?: string; name?: string; enabled?: boolean }
      if (data.enabled === true && data.dataId) {
        return { dataId: data.dataId, admin: false, name: data.name || 'Student', allowed: true }
      }
    }
  } catch {
    // Collection stays closed until the additive rule is published.
  }
  return null
}

export type NeetAccessRecord = {
  enabled: boolean
  dataId: string
  passHash: string
  phone: string
  name: string
}

export async function loadNeetAccess(): Promise<NeetAccessRecord | null> {
  const snap = await getDoc(doc(db, 'neetAccess', 'allowed'))
  if (!snap.exists()) return null
  const data = snap.data() as Partial<NeetAccessRecord> & { progressId?: string }
  return {
    enabled: data.enabled === true,
    dataId: data.dataId || data.progressId || '',
    passHash: data.passHash || '',
    phone: data.phone || '',
    name: data.name || 'Student',
  }
}

export async function saveNeetAccess(input: {
  phone: string
  passcode: string
  enabled: boolean
  name?: string
}) {
  const phone = input.phone.replace(/\D/g, '')
  const passcode = input.passcode.replace(/\s+/g, '').toLowerCase()
  if (phone.length !== 10) throw new Error('Enter the 10-digit phone number.')
  const current = await loadNeetAccess()
  const dataId = current?.dataId || crypto.randomUUID()
  const passHashValue = passcode ? await passHash(passcode) : current?.passHash || ''
  if (!passHashValue) throw new Error('Set a passcode before enabling access.')
  if (current?.passHash && current.passHash !== passHashValue) {
    await deleteDoc(doc(db, 'neetAccess', current.passHash))
  }
  const record = {
    enabled: input.enabled,
    dataId,
    passHash: passHashValue,
    phone,
    name: input.name?.trim() || 'Student',
    updatedAt: Date.now(),
  }
  await setDoc(doc(db, 'neetAccess', passHashValue), record)
  await setDoc(doc(db, 'neetAccess', 'allowed'), {
    ...record,
    progressId: dataId,
  })
}

export async function sessionStillAllowed(session: StudyBuddySession) {
  if (!session.allowed) return false
  try {
    const snap = await getDoc(doc(db, 'neetAccess', 'allowed'))
    if (!snap.exists() || snap.data().enabled !== true) return false
    return snap.data().progressId === session.dataId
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
    const snap = await getDoc(doc(db, 'neetProgress', dataId))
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
    await setDoc(doc(db, 'neetProgress', dataId), {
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
