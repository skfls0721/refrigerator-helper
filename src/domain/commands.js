import { ItemState } from './item'
export class CommandInvoker {
  history=[]
  async execute(command,{trackUndo=true}={}) { await command.execute(); if(trackUndo)this.history.push(command) }
  async undo() {
    const command=this.history.at(-1)
    if(!command)return false
    await command.undo()
    this.history.pop()
    return true
  }
}
export class ApproveJoinCommand {
  constructor(request,approve) { this.request=request; this.approve=approve }
  async execute() { return this.approve(this.request) }
}
export class ItemStatusCommand {
  constructor(item,next,save) { this.item=item; this.next=next; this.save=save; this.previous=item.status; this.previousClosedAt=item.closedAt }
  async execute() {
    this.item.status=new ItemState(this.item.status).transition(this.next).value
    this.item.closedAt=Date.now()
    await this.save(this.item,this.previous)
    this.undoDeadline=this.item.closedAt+60000
  }
  async undo() {
    if(this.next==='구조')throw new Error('구조 처리는 되돌릴 수 없어요.')
    if(!this.undoDeadline||Date.now()>this.undoDeadline)throw new Error('되돌리기는 처리 후 60초 안에만 할 수 있어요.')
    this.item.status=this.previous
    if(this.previousClosedAt===undefined)delete this.item.closedAt
    else this.item.closedAt=this.previousClosedAt
    await this.save(this.item,this.previous)
  }
}
