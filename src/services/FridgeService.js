import { ItemRepository } from '../repositories/ItemRepository'
import { ItemFactory, ItemSorter, SortStrategy, expiryLabel, ItemState } from '../domain/item'
import { fridgeEvents } from '../domain/events'
export class FridgeService {
  constructor(repository=new ItemRepository()) { this.repository=repository }
  async list(fridgeId) { return this.repository.list(fridgeId) }
  createItem(input,user) {
    return ItemFactory.create(input.category,{...input,ownerId:user.uid,ownerName:user.displayName||user.email?.split('@')[0]||'나'})
  }
  async persistNewItem(item,fridgeId) {
    if(this.repository.create)await this.repository.create(item,fridgeId)
    else await this.repository.save(item,fridgeId)
    fridgeEvents.publish({type:'item-added',item})
    return item
  }
  async add(input,user,fridgeId) {
    return this.persistNewItem(this.createItem(input,user),fridgeId)
  }
  async update(item,fridgeId,options) {
    if(!new ItemState(item.status).canEdit()) throw new Error('종료된 품목은 수정할 수 없어요.')
    if(this.repository.update)await this.repository.update(item,fridgeId,options)
    else await this.repository.save(item,fridgeId)
    fridgeEvents.publish({type:'item-updated',item}); return item
  }
  async close(item,previousStatus,fridgeId) {
    const status=new ItemState(previousStatus).transition(item.status).value
    const next={...item,status,closedAt:item.closedAt??Date.now()}
    if(this.repository.update)await this.repository.update(next,fridgeId)
    else await this.repository.save(next,fridgeId)
    fridgeEvents.publish({type:'item-closed',item:next}); return next
  }
  async sorted(items,by='expiry') { return new ItemSorter(SortStrategy[by]||SortStrategy.expiry).sort(items).map(item=>({...item,...expiryLabel(item)})) }
}
export const fridgeService = new FridgeService()
