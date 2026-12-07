export class PostBuilder {
  constructor(){this.data={}}
  set(key,value){this.data[key]=value;return this}
  build(){
    const title=String(this.data.title||'').trim(), body=String(this.data.body||'').trim()
    if(!title||title.length>50)throw new Error('제목은 1자 이상 50자 이하로 입력해 주세요.')
    if(body.length>2000)throw new Error('본문은 2,000자 이내로 작성해 주세요.')
    const ingredients=[...new Set((this.data.ingredients||[]).map(x=>String(x).trim()).filter(Boolean))]
    return {id:this.data.id||crypto.randomUUID(),...this.data,title,body,ingredients}
  }
}
