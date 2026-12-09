export const toMillis = value => value?.toMillis?.() ?? (value instanceof Date ? value.getTime() : value ?? Date.now())

export const PostAdapter = {
  fromDocument(snapshot) {
    const data = snapshot.data()
    return { id: snapshot.id, ...data, createdAt: toMillis(data.createdAt), updatedAt: toMillis(data.updatedAt) }
  },
  toDocument(post) {
    const { id, likesCount, ...data } = post
    return data
  },
}
