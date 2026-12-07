import { readFile } from 'node:fs/promises'
import { initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { doc, serverTimestamp, setDoc } from 'firebase/firestore'

const dateIn = days => { const date=new Date();date.setDate(date.getDate()+days);return date.toISOString().slice(0,10) }

if (!process.env.FIRESTORE_EMULATOR_HOST) {
  throw new Error('Firestore Emulator를 먼저 실행해 주세요: npm run emulators')
}

const env = await initializeTestEnvironment({
  projectId: 'demo-fridge-rescue',
  firestore: { rules: await readFile(new URL('../firestore.rules', import.meta.url), 'utf8') },
})

try {
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async context => {
    const db = context.firestore()
    const write = (path, data) => setDoc(doc(db, path), data)
    await Promise.all([
      write('users/owner', { displayName: '민지' }),
      write('users/member', { displayName: '준호' }),
      write('users/applicant', { displayName: '가람' }),
      write('fridges/demo-fridge', { name: '우리집 냉장고', ownerId: 'owner', createdAt: serverTimestamp() }),
      write('fridges/demo-fridge/members/owner', { uid: 'owner', displayName: '민지', role: 'owner', joinedAt: serverTimestamp() }),
      write('fridges/demo-fridge/members/member', { uid: 'member', displayName: '준호', role: 'member', joinedAt: serverTimestamp() }),
      write('inviteCodes/FRESH7', { fridgeId: 'demo-fridge', fridgeName: '우리집 냉장고', createdBy: 'owner', createdAt: serverTimestamp() }),
      write('fridges/demo-fridge/joinRequests/applicant', { uid: 'applicant', displayName: '가람', code: 'FRESH7', status: 'pending', requestedAt: serverTimestamp() }),
      write('fridges/demo-fridge/items/onion', { name: '양파', category: '채소', qty: 2, expiryDate: dateIn(3), storage: '실온', zone: 'shared', ownerId: 'owner', ownerName: '민지', status: '보관', memo: '', createdAt: serverTimestamp() }),
      write('fridges/demo-fridge/items/milk', { name: '우유', category: '유제품', qty: 1, expiryDate: dateIn(2), storage: '냉장', zone: 'personal', ownerId: 'owner', ownerName: '민지', status: '보관', memo: '', createdAt: serverTimestamp() }),
      write('fridges/demo-fridge/items/berry', { name: '블루베리', category: '냉동식품', qty: 1, expiryDate: dateIn(10), storage: '냉동', zone: 'personal', ownerId: 'member', ownerName: '준호', status: '보관', memo: '', createdAt: serverTimestamp() }),
      write('fridges/demo-fridge/items/finished', { name: '상한 상추', category: '채소', qty: 1, expiryDate: dateIn(-3), storage: '냉장', zone: 'shared', ownerId: 'owner', ownerName: '민지', status: '폐기', memo: '', createdAt: serverTimestamp(), closedAt: serverTimestamp() }),
      write('fridges/demo-fridge/rescues/milk', { itemId: 'milk', itemOwnerId: 'owner', requesterId: 'member', status: 'pending', createdAt: serverTimestamp() }),
      write('fridges/demo-fridge/rescues/berry', { itemId: 'berry', itemOwnerId: 'member', requesterId: 'owner', status: 'pending', createdAt: serverTimestamp() }),
      write('fridges/demo-fridge/shopping/mushroom', { name: '버섯', addedBy: '준호', done: false }),
      write('fridges/demo-fridge/activity/seed-1', { type: 'item-added', actorId: 'owner', itemId: 'onion', itemName: '양파', at: serverTimestamp() }),
      ...['파스타','달걀','두부'].map((name,index) => write(`fridges/demo-fridge/shopping/extra-${index}`, { name, addedBy: '민지', done: false })),
      ...[
        ['rice', '대파 계란 볶음밥', ['대파','계란','밥']],
        ['soup', '남은 채소 된장국', ['채소','된장','두부']],
        ['salad', '딸기 요거트 볼', ['딸기','요거트']],
        ['pasta', '버섯 크림 파스타', ['버섯','우유']],
        ['snack', '채소 주먹밥', ['밥','채소','김']],
      ].map(([id,title,ingredients],index) => write(`posts/${id}`, { authorId: index%2?'member':'owner', authorName: index%2?'준호':'민지', title, body: '남은 재료를 활용해 간단하게 만들었어요.', ingredients, likesCount: index===0?1:index, createdAt: serverTimestamp(), updatedAt: serverTimestamp() })),
    ])
    await Promise.all([
      write('posts/rice/comments/comment-1', { authorId: 'member', authorName: '준호', body: '저도 오늘 만들어 볼게요!', createdAt: serverTimestamp() }),
      write('posts/rice/comments/comment-2', { authorId: 'owner', authorName: '민지', body: '대파를 먼저 볶으면 더 향긋해요.', createdAt: serverTimestamp() }),
      write('posts/rice/likes/member', { uid: 'member', createdAt: serverTimestamp() }),
    ])
  })
  console.log('Emulator demo data is ready: owner, member, applicant, fridge items and 5 public posts.')
} finally {
  await env.cleanup()
}
