export const ItemAdapter = {
  fromDocument(snapshot) {
    const data = snapshot.data()
    const item = {
      id: snapshot.id,
      ...data,
      createdAt: data.createdAt?.toMillis?.() ?? data.createdAt ?? Date.now(),
    }
    if (data.closedAt !== undefined) item.closedAt = data.closedAt?.toMillis?.() ?? data.closedAt
    return item
  },
  toDocument(item) {
    const { id, ...data } = item
    return Object.fromEntries(Object.entries(data).filter(([, value]) => value !== undefined))
  },
}
