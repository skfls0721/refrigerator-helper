import { createId } from './id'

const postTime = value => value?.toMillis?.() ?? (value instanceof Date ? value.getTime() : Number(value) || 0)

export const PostSortStrategy = {
  latest: (a, b) => postTime(b.createdAt) - postTime(a.createdAt),
  popular: (a, b) => (Number(b.likesCount) || 0) - (Number(a.likesCount) || 0) || postTime(b.createdAt) - postTime(a.createdAt),
}

export class PostBuilder {
  constructor(){this.data={}}
  set(key,value){this.data[key]=value;return this}
  build(){
    const title=String(this.data.title||'').trim(), body=String(this.data.body||'').trim()
    if(!title||title.length>50)throw new Error('제목은 1자 이상 50자 이하로 입력해 주세요.')
    if(body.length>2000)throw new Error('본문은 2,000자 이내로 작성해 주세요.')
    const ingredients=[...new Set((this.data.ingredients||[]).map(x=>String(x).trim()).filter(Boolean))]
    return {id:this.data.id||createId(),...this.data,title,body,ingredients}
  }
}
