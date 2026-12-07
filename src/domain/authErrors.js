const AUTH_MESSAGES={
  'auth/invalid-credential':'이메일 또는 비밀번호를 확인해 주세요.',
  'auth/wrong-password':'이메일 또는 비밀번호를 확인해 주세요.',
  'auth/user-not-found':'가입된 계정을 찾을 수 없어요.',
  'auth/email-already-in-use':'이미 가입된 이메일이에요.',
  'auth/weak-password':'비밀번호는 6자 이상 입력해 주세요.',
  'auth/invalid-email':'이메일 형식을 확인해 주세요.',
  'auth/network-request-failed':'네트워크 연결을 확인한 뒤 다시 시도해 주세요.',
  'auth/too-many-requests':'요청이 잠시 제한됐어요. 잠시 후 다시 시도해 주세요.',
  'auth/operation-not-allowed':'이 로그인 방식이 Firebase에서 활성화되어 있지 않아요.',
}

export function authErrorMessage(error) {
  return AUTH_MESSAGES[error?.code]||error?.message||'로그인할 수 없어요.'
}
