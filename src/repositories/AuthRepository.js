import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth'
import { doc, setDoc } from 'firebase/firestore'
import { auth, db, firebaseEnabled } from '../firebase'

export class AuthRepository {
  get enabled() { return firebaseEnabled }

  subscribe(onUser, onError) {
    if (!firebaseEnabled) return () => {}
    return onAuthStateChanged(auth, onUser, onError)
  }

  async login(email, password) {
    if (!firebaseEnabled) throw new Error('Firebase 인증이 설정되지 않았어요.')
    return signInWithEmailAndPassword(auth, email, password)
  }

  async register(displayName, email, password) {
    if (!firebaseEnabled) throw new Error('Firebase 인증이 설정되지 않았어요.')
    const credential = await createUserWithEmailAndPassword(auth, email, password)
    await updateProfile(credential.user, { displayName })
    await setDoc(doc(db, 'users', credential.user.uid), { displayName })
    return credential
  }

  async logout() {
    if (firebaseEnabled) await signOut(auth)
  }

  async updateDisplayName(user, displayName) {
    if (!firebaseEnabled) return
    if (!auth.currentUser || auth.currentUser.uid !== user.uid) throw new Error('로그인 상태를 확인해 주세요.')
    await updateProfile(auth.currentUser, { displayName })
    await setDoc(doc(db, 'users', user.uid), { displayName }, { merge: true })
  }
}

export const authRepository = new AuthRepository()
