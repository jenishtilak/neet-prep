import { initializeApp, type FirebaseApp } from 'firebase/app'
import { deleteDoc, doc, getDoc, getFirestore, setDoc, type Firestore } from 'firebase/firestore'
import type { ProgressState } from './types'
import { normalizeProgress } from './storage'

const PASS_SALT = 'neet-prep-pass-v1'
const PASS_ITER = 600000
const SESSION_KEY = 'neet-prep-session'

export type StudyBuddySession = {
  dataId: string
  admin: boolean
  name: string
  allowed: boolean
}

function neetFirebaseConfig() {
  const apiKey = import.meta.env.VITE_NEET_FIREBASE_API_KEY
  const authDomain = import.meta.env.VITE_NEET_FIREBASE_AUTH_DOMAIN
  const projectId = import.meta.env.VITE_NEET_FIREBASE_PROJECT_ID
  const storageBucket = import.meta.env.VITE_NEET_FIREBASE_STORAGE_BUCKET
  const messagingSenderId = import.meta.env.VITE_NEET_FIREBASE_MESSAGING_SENDER_ID
  const appId = import.meta.env.VITE_NEET_FIREBASE_APP_ID
  if (!apiKey || !authDomain || !projectId || !appId) return null
  return { apiKey, authDomain, projectId, storageBucket, messagingSenderId, appId }
}

let app: FirebaseApp | null = null
let db: Firestore | null = null

function firestore() {
  const config = neetFirebaseConfig()
  if (!config) throw new Error('NEET Firebase is not configured yet.')
  app ??= initializeApp(config)
  db ??= getFirestore(app)
  return db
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
  const database = firestore()
  const hash = await passHash(code)

  const adminSnap = await getDoc(doc(database, 'neetAccess', 'admin'))
  if (adminSnap.exists() && adminSnap.data().passHash === hash) {
    return { dataId: 'admin', admin: true, name: 'Admin', allowed: false }
  }

  const snap = await getDoc(doc(database, 'neetAccess', hash))
  if (!snap.exists()) return null
  const data = snap.data() as { dataId?: string; name?: string; enabled?: boolean }
  if (data.enabled === true && data.dataId) {
    return { dataId: data.dataId, admin: false, name: data.name || 'Student', allowed: true }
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
  const snap = await getDoc(doc(firestore(), 'neetAccess', 'allowed'))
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
    await deleteDoc(doc(firestore(), 'neetAccess', current.passHash))
  }
  const record = {
    enabled: input.enabled,
    dataId,
    passHash: passHashValue,
    phone,
    name: input.name?.trim() || 'Student',
    updatedAt: Date.now(),
  }
  await setDoc(doc(firestore(), 'neetAccess', passHashValue), record)
  await setDoc(doc(firestore(), 'neetAccess', 'allowed'), {
    ...record,
    progressId: dataId,
  })
}

export async function sessionStillAllowed(session: StudyBuddySession) {
  if (!session.allowed) return false
  try {
    const snap = await getDoc(doc(firestore(), 'neetAccess', 'allowed'))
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
