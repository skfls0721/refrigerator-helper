import { ItemState } from './item'
export class CommandInvoker {
  history=[]
  async execute(command) { await command.execute(); this.history.push(command) }
  async undo() { const command=this.history.pop(); if(command) await command.undo() }
}
export class ItemStatusCommand {
  constructor(item,next,save) { this.item=item; this.next=next; this.save=save; this.previous=item.status; this.previousClosedAt=item.closedAt }
  async execute() { this.item.status=new ItemState(this.item.status).transition(this.next).value; this.item.closedAt=Date.now(); await this.save(this.item) }
  async undo() { this.item.status=this.previous;if(this.previousClosedAt===undefined)delete this.item.closedAt;else this.item.closedAt=this.previousClosedAt;await this.save(this.item) }
}
