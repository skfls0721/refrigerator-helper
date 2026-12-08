const timestampValue=value=>value?.toMillis?.()??(value instanceof Date?value.getTime():Number(value)||0)

export function sortMemberships(rows) {
  return [...rows].sort((a,b)=>timestampValue(b.joinedAt)-timestampValue(a.joinedAt))
}

export function chooseMembership(rows, fid=null) {
  if (fid) return rows.find(row=>row.fid===fid)||null
  return rows.length===1?rows[0]:null
}

export function selectMembership(rows,{requestedFid=null,lastFid=null}={}) {
  if(requestedFid)return rows.find(row=>row.fid===requestedFid)||null
  if(lastFid){const remembered=rows.find(row=>row.fid===lastFid);if(remembered)return remembered}
  return rows.length===1?rows[0]:null
}

export function chooseJoinRequest(rows) {
  const priority={pending:2,rejected:1}
  return [...rows].sort((a,b)=>(priority[b.status]||0)-(priority[a.status]||0)||timestampValue(b.requestedAt)-timestampValue(a.requestedAt))[0]||null
}
