export const ItemAdapter = {
  fromDocument(snapshot) {
    const data = snapshot.data()
    return {
      id: snapshot.id,
      ...data,
      createdAt: data.createdAt?.toMillis?.() ?? data.createdAt ?? Date.now(),
      closedAt: data.closedAt?.toMillis?.() ?? data.closedAt,
    }
  },
  toDocument(item) {
    const { id, ...data } = item
    return data
  },
}
