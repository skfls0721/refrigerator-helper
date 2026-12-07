const timestampValue=value=>value?.toMillis?.()??(value instanceof Date?value.getTime():Number(value)||0)

export function chooseMembership(rows) {
  return [...rows].sort((a,b)=>timestampValue(b.joinedAt)-timestampValue(a.joinedAt))[0]||null
}

export function chooseJoinRequest(rows) {
  const priority={pending:2,rejected:1}
  return [...rows].sort((a,b)=>(priority[b.status]||0)-(priority[a.status]||0)||timestampValue(b.requestedAt)-timestampValue(a.requestedAt))[0]||null
}
