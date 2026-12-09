let fallbackCounter=0

export function createId(cryptoApi=globalThis.crypto) {
  if(typeof cryptoApi?.randomUUID==='function')return cryptoApi.randomUUID()
  if(typeof cryptoApi?.getRandomValues==='function'){
    const bytes=cryptoApi.getRandomValues(new Uint8Array(16))
    bytes[6]=(bytes[6]&0x0f)|0x40
    bytes[8]=(bytes[8]&0x3f)|0x80
    const hex=[...bytes].map(value=>value.toString(16).padStart(2,'0')).join('')
    return `${hex.slice(0,8)}-${hex.slice(8,12)}-${hex.slice(12,16)}-${hex.slice(16,20)}-${hex.slice(20)}`
  }
  fallbackCounter+=1
  return `local-${Date.now().toString(36)}-${fallbackCounter.toString(36)}-${Math.random().toString(36).slice(2)}`
}

export function secureRandomBytes(length,cryptoApi=globalThis.crypto) {
  if(typeof cryptoApi?.getRandomValues!=='function')throw new Error('안전한 난수 생성이 지원되지 않아요. 최신 브라우저에서 다시 시도해 주세요.')
  return cryptoApi.getRandomValues(new Uint8Array(length))
}
