import { createId } from './id'

export const ITEM_STATUS = Object.freeze({ STORED: '보관', SOON: '임박', EXPIRED: '만료', CONSUMED: '소비', DISCARDED: '폐기', SHARED: '나눔', RESCUED: '구조' })
const terminal = new Set(['소비','폐기','나눔','구조'])
const activeStatuses = new Set(['보관','임박','만료'])
class ActiveItemState {
  canEdit() { return true }
  transition(next) {
    if (!terminal.has(next)) throw new Error('올바르지 않은 상태 변경이에요.')
    return new ItemState(next)
  }
}
class ClosedItemState {
  canEdit() { return false }
  transition() { throw new Error('종료된 품목은 변경할 수 없어요.') }
}
export class ItemState {
  constructor(value) {
    if (!activeStatuses.has(value) && !terminal.has(value)) throw new Error('알 수 없는 품목 상태예요.')
    this.value = value
    this.state = terminal.has(value) ? new ClosedItemState() : new ActiveItemState()
  }
  canEdit() { return this.state.canEdit() }
  transition(next) { return this.state.transition(next) }
}
export class ExpiryPolicy {
  constructor(days) { this.days = days }
  isSoon(expiryDate, today = new Date()) {
    const end = new Date(`${expiryDate}T00:00:00`); const now = new Date(today); now.setHours(0,0,0,0)
    return Math.ceil((end - now) / 86400000) <= this.days
  }
}
export class ExpiryPolicyFactory {
  static forStorage(storage) {
    return ({냉장:new RefrigeratedExpiryPolicy(), 냉동:new FrozenExpiryPolicy(), 실온:new RoomTemperatureExpiryPolicy()})[storage] || new RefrigeratedExpiryPolicy()
  }
}
export class RefrigeratedExpiryPolicy extends ExpiryPolicy { constructor(){super(3)} }
export class FrozenExpiryPolicy extends ExpiryPolicy { constructor(){super(14)} }
export class RoomTemperatureExpiryPolicy extends ExpiryPolicy { constructor(){super(7)} }
export const SortStrategy = {
  expiry: (a,b) => a.expiryDate.localeCompare(b.expiryDate),
  owner: (a,b) => a.ownerName.localeCompare(b.ownerName),
  category: (a,b) => a.category.localeCompare(b.category),
}
export class ItemSorter {
  constructor(strategy=SortStrategy.expiry) { this.strategy=strategy }
  setStrategy(strategy) { this.strategy=strategy; return this }
  sort(items) { return [...items].sort(this.strategy) }
}
export class ItemCreator {
  constructor(category) { this.category=category }
  defaultDays() { return 7 }
  defaultStorage() { return '냉장' }
  defaults(today = new Date()) {
    const days=this.defaultDays()
    const date = new Date(today); date.setDate(date.getDate()+days)
    const expiryDate = [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-')
    return { storage:this.defaultStorage(), expiryDate }
  }
  create(overrides = {}) {
    return new ItemBuilder().set('category',this.category).assign(this.defaults()).set('qty',1).set('zone','shared').set('status','보관').set('memo','').set('ownerId','').set('ownerName','나').set('createdAt',Date.now()).assign(overrides).build()
  }
}
export class VegetableItemCreator extends ItemCreator { defaultDays(){return 5} }
export class DairyItemCreator extends ItemCreator { defaultDays(){return 7} }
export class MeatItemCreator extends ItemCreator { defaultDays(){return 3} }
export class FruitItemCreator extends ItemCreator { defaultDays(){return 7} }
export class FrozenItemCreator extends ItemCreator { defaultDays(){return 30} defaultStorage(){return '냉동'} }
export class ItemFactory {
  static forCategory(category) {
    const Creator=({채소:VegetableItemCreator,유제품:DairyItemCreator,육류:MeatItemCreator,과일:FruitItemCreator,냉동식품:FrozenItemCreator})[category]||ItemCreator
    return new Creator(category)
  }
  static defaults(category,today=new Date()) { return ItemFactory.forCategory(category).defaults(today) }
  static create(category,overrides={}) { return ItemFactory.forCategory(category).create(overrides) }
}
export class ItemBuilder {
  constructor() { this.data = {} }
  set(key,value) { this.data[key]=value; return this }
  assign(values={}) { Object.assign(this.data, values); return this }
  build() {
    const errors = new ValidationChain().validate(this.data)
    if (errors.length) throw new Error(errors[0])
    return { id: this.data.id || createId(), ...this.data }
  }
}
export class ValidationHandler {
  constructor() { this.next=null }
  setNext(handler) { this.next=handler; return handler }
  check() { return null }
  handle(item) { const error=this.check(item); return error?[error]:(this.next?this.next.handle(item):[]) }
}
export class NameHandler extends ValidationHandler { check(item){return String(item.name||'').trim()?null:'품목 이름을 입력해 주세요.'} }
export class QuantityHandler extends ValidationHandler { check(item){return Number.isInteger(Number(item.qty))&&Number(item.qty)>=1?null:'수량은 1개 이상 입력해 주세요.'} }
export class ExpiryDateHandler extends ValidationHandler { check(item){return item.expiryDate?null:'유통기한을 선택해 주세요.'} }
export class StorageHandler extends ValidationHandler { check(item){return ['냉장','냉동','실온'].includes(item.storage)?null:'보관 방식을 선택해 주세요.'} }
export class ValidationChain {
  constructor(handlers=[new NameHandler(),new QuantityHandler(),new ExpiryDateHandler(),new StorageHandler()]) {
    this.head=handlers[0]||null
    handlers.slice(1).reduce((previous,current)=>previous.setNext(current),this.head)
  }
  validate(item) { return this.head?this.head.handle(item):[] }
}
export class FridgeEventBus {
  listeners = new Set()
  subscribe(listener) { this.listeners.add(listener); return () => this.listeners.delete(listener) }
  publish(event) { this.listeners.forEach(listener => listener(event)) }
}
export function rescuedScore(count) { return count * 10 }
export function wasteRate({ discarded=0, consumed=0, rescued=0, shared=0 }={}) {
  const total=discarded+consumed+rescued+shared
  return total ? Math.round(discarded/total*100) : 0
}
export function wasteFreeStreak(items=[],today=new Date()) {
  const dayKey=value=>{const date=new Date(value?.toDate?.()??value??0);return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`}
  const dayNumber=key=>{const [year,month,day]=key.split('-').map(Number);return Math.floor(Date.UTC(year,month-1,day)/86400000)}
  const created=items.map(item=>item.createdAt).filter(Boolean).map(dayKey)
  if(!created.length)return 0
  const discards=items.filter(item=>item.status==='폐기'&&item.closedAt).map(item=>dayKey(item.closedAt))
  const lastDiscard=discards.sort((a,b)=>dayNumber(b)-dayNumber(a))[0]
  const current=dayKey(today)
  return lastDiscard?Math.max(0,dayNumber(current)-dayNumber(lastDiscard)):Math.max(0,dayNumber(current)-Math.min(...created.map(dayNumber))+1)
}
export function expiryLabel(item, today=new Date()) {
  const end=new Date(`${item.expiryDate}T00:00:00`); const now=new Date(today); now.setHours(0,0,0,0)
  const days=Math.ceil((end-now)/86400000)
  if (days<0) return {status:'만료', label:`${Math.abs(days)}일 지남`, days}
  if (ExpiryPolicyFactory.forStorage(item.storage).isSoon(item.expiryDate,today)) return {status:'임박',label:days===0?'오늘까지':`D-${days}`,days}
  return {status:'보관',label:`D-${days}`,days}
}

export function rescueCandidates(items=[], requests=[], uid, today=new Date()) {
  const pending = new Set(requests.filter(request=>request.status==='pending').map(request=>request.itemId))
  return items.filter(item => {
    if (!activeStatuses.has(item.status) || pending.has(item.id)) return false
    if (item.ownerId === uid && item.zone !== 'personal') return false
    return expiryLabel(item,today).status === '임박'
  })
}

export function rescueScore(requests=[], uid, today=new Date(), items=[]) {
  const rescuedIds = new Set(items.filter(item=>item.status==='구조').map(item=>item.id))
  const approvedThisMonth = requests.filter(request => {
    if (request.requesterId !== uid || request.status !== 'approved' || !rescuedIds.has(request.itemId)) return false
    const date = new Date(request.createdAt?.toDate?.() ?? request.createdAt ?? 0)
    return date.getFullYear()===today.getFullYear() && date.getMonth()===today.getMonth()
  }).length
  return rescuedScore(approvedThisMonth)
}
