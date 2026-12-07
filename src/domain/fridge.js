export function validateFridgeName(value) {
  const name=String(value||'').trim()
  if(!name)throw new Error('냉장고 이름을 입력해 주세요.')
  if(name.length>24)throw new Error('냉장고 이름은 24자 이하로 입력해 주세요.')
  return name
}

export function normalizeInviteCode(value) {
  const code=String(value||'').trim().toUpperCase()
  if(!/^[A-HJ-NP-Z2-9]{6}$/.test(code))throw new Error('초대 코드는 영문 대문자와 숫자 6자리로 입력해 주세요.')
  return code
}
