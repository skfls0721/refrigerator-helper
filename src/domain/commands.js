import { ItemState } from './item'
export class CommandInvoker {
  history=[]
  async execute(command) { await command.execute(); this.history.push(command) }
  async undo() { const command=this.history.pop(); if(command) await command.undo() }
}
export class ItemStatusCommand {
  constructor(item,next,save) { this.item=item; this.next=next; this.save=save; this.previous=item.status }
  async execute() { this.item.status=new ItemState(this.item.status).transition(this.next).value; await this.save(this.item) }
  async undo() { this.item.status=this.previous; await this.save(this.item) }
}
