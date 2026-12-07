class ItemCardBase {
  constructor(item) { this.item = item }
  badges() { return [] }
}

class BadgeDecorator {
  constructor(card, label, enabled) { this.card = card; this.label = label; this.enabled = enabled }
  badges() { return [...this.card.badges(), ...(this.enabled ? [this.label] : [])] }
}

// Decorator: badges can be composed around the same item card without changing its base data.
export function decorateItemCard(item, { isOwn = false, rescuePending = false } = {}) {
  let card = new ItemCardBase(item)
  card = new BadgeDecorator(card, '임박', ['임박', '만료'].includes(item.status))
  card = new BadgeDecorator(card, '내 음식', isOwn)
  card = new BadgeDecorator(card, '구조 요청 중', rescuePending)
  return { ...item, badges: card.badges() }
}
