import {
  addDoc, collection, deleteDoc, doc, getDoc, getDocs, limit, orderBy,
  query, runTransaction, serverTimestamp, setDoc, startAfter, updateDoc, where, writeBatch,
} from 'firebase/firestore'
import { db, firebaseEnabled } from '../firebase'
import { PostSortStrategy } from '../domain/post'
import { PostAdapter, toMillis } from '../adapters/PostAdapter'
import { createId } from '../domain/id'

const localPosts=()=>JSON.parse(localStorage.getItem('community-posts')||'null')||[
 {id:'demo-post-1',title:'냉장고 속 대파로 10분 볶음밥',body:'유통기한이 가까운 대파와 계란으로 간단하게 한 끼 해결했어요. 대파를 먼저 볶아 향을 내면 더 맛있어요!',ingredients:['대파','계란','밥'],authorId:'demo-member',authorName:'민지',createdAt:Date.now()-3600000,updatedAt:Date.now()-3600000,likesCount:4},
 {id:'demo-post-2',title:'남은 딸기로 만드는 요거트 볼',body:'조금 물러진 딸기도 잘 씻어 요거트와 그래놀라를 곁들이면 맛있는 간식이 돼요.',ingredients:['딸기','요거트','그래놀라'],authorId:'demo-friend',authorName:'준호',createdAt:Date.now()-7200000,updatedAt:Date.now()-7200000,likesCount:2},
 {id:'demo-post-3',title:'냉동 블루베리 스무디',body:'냉동 블루베리, 우유, 바나나를 갈아 아침 스무디로 만들었어요.',ingredients:['블루베리','우유','바나나'],authorId:'demo-friend',authorName:'준호',createdAt:Date.now()-86400000,updatedAt:Date.now()-86400000,likesCount:7},
 {id:'demo-post-4',title:'자투리 채소 된장국',body:'냉장고에 조금씩 남은 채소를 모아 된장국을 끓이면 버릴 재료가 줄어요.',ingredients:['채소','된장','두부'],authorId:'demo-member',authorName:'민지',createdAt:Date.now()-172800000,updatedAt:Date.now()-172800000,likesCount:1},
 {id:'demo-post-5',title:'남은 밥으로 만드는 주먹밥',body:'남은 밥에 김가루와 참기름, 잘게 썬 채소를 넣어 동그랗게 뭉쳐요.',ingredients:['밥','김','채소'],authorId:'demo-friend',authorName:'준호',createdAt:Date.now()-259200000,updatedAt:Date.now()-259200000,likesCount:3},
]
const writeLocal=posts=>localStorage.setItem('community-posts',JSON.stringify(posts))
export class PostRepository {
 async list({sort='latest',ingredient=null,cursor=null,pageSize=12}={}){
  if(!firebaseEnabled){let posts=localPosts();if(ingredient)posts=posts.filter(p=>p.ingredients.includes(ingredient));posts.sort(PostSortStrategy[sort]||PostSortStrategy.latest);const start=cursor?posts.findIndex(p=>p.id===cursor)+1:0;return{posts:posts.slice(start,start+pageSize),nextCursor:posts[start+pageSize-1]?.id||null}}
  const base=collection(db,'posts'),constraints=[]
  if(ingredient)constraints.push(where('ingredients','array-contains',ingredient))
  constraints.push(orderBy(sort==='popular'?'likesCount':'createdAt','desc'));if(sort==='popular')constraints.push(orderBy('createdAt','desc'));if(cursor)constraints.push(startAfter(cursor));constraints.push(limit(pageSize))
  const snap=await getDocs(query(base,...constraints)),posts=snap.docs.map(d=>PostAdapter.fromDocument(d))
  return{posts,nextCursor:snap.docs.length===pageSize?snap.docs.at(-1):null}
 }
 async get(id){if(!firebaseEnabled)return localPosts().find(p=>p.id===id)||null;const snap=await getDoc(doc(db,'posts',id));return snap.exists()?PostAdapter.fromDocument(snap):null}
 async create(post){if(!firebaseEnabled){const posts=localPosts(),created={...post,id:createId(),createdAt:Date.now(),updatedAt:Date.now(),likesCount:0};writeLocal([created,...posts]);return created}const ref=await addDoc(collection(db,'posts'),{...PostAdapter.toDocument(post),likesCount:0,createdAt:serverTimestamp(),updatedAt:serverTimestamp()});return{id:ref.id,...post,createdAt:Date.now(),updatedAt:Date.now(),likesCount:0}}
 async update(id,post){if(!firebaseEnabled){const posts=localPosts().map(p=>p.id===id?{...p,...post,updatedAt:Date.now()}:p);writeLocal(posts);return posts.find(p=>p.id===id)}await updateDoc(doc(db,'posts',id),{...PostAdapter.toDocument(post),updatedAt:serverTimestamp()});return this.get(id)}
 async remove(id){if(!firebaseEnabled){writeLocal(localPosts().filter(p=>p.id!==id));for(const child of ['comments','likes','reports'])localStorage.removeItem(`community-${child}-${id}`);return}const parent=doc(db,'posts',id),deletions=[];for(const child of ['comments','likes','reports']){const snap=await getDocs(collection(db,'posts',id,child));deletions.push(...snap.docs.map(d=>d.ref))}for(let i=0;i<deletions.length;i+=450){const batch=writeBatch(db);deletions.slice(i,i+450).forEach(ref=>batch.delete(ref));await batch.commit()}await deleteDoc(parent)}
 async comments(id){if(!firebaseEnabled)return JSON.parse(localStorage.getItem(`community-comments-${id}`)||'[]');const snap=await getDocs(query(collection(db,'posts',id,'comments'),orderBy('createdAt','asc')));return snap.docs.map(d=>({id:d.id,...d.data(),createdAt:toMillis(d.data().createdAt)}))}
 async addComment(id,comment){if(!firebaseEnabled){const key=`community-comments-${id}`,comments=JSON.parse(localStorage.getItem(key)||'[]'),created={...comment,id:createId(),createdAt:Date.now()};comments.push(created);localStorage.setItem(key,JSON.stringify(comments));return created}const ref=await addDoc(collection(db,'posts',id,'comments'),{...comment,createdAt:serverTimestamp()});return{id:ref.id,...comment,createdAt:Date.now()}}
 async removeComment(postId,commentId){if(!firebaseEnabled){const key=`community-comments-${postId}`;localStorage.setItem(key,JSON.stringify(JSON.parse(localStorage.getItem(key)||'[]').filter(c=>c.id!==commentId)));return}await deleteDoc(doc(db,'posts',postId,'comments',commentId))}
 async toggleLike(postId,uid){if(!firebaseEnabled){const key=`community-likes-${postId}`,likes=JSON.parse(localStorage.getItem(key)||'[]'),liked=likes.includes(uid);localStorage.setItem(key,JSON.stringify(liked?likes.filter(x=>x!==uid):[...likes,uid]));const posts=localPosts().map(p=>p.id===postId?{...p,likesCount:Math.max(0,p.likesCount+(liked?-1:1))}:p);writeLocal(posts);return!liked}const ref=doc(db,'posts',postId,'likes',uid),parent=doc(db,'posts',postId);return runTransaction(db,async tx=>{const [like,post]=await Promise.all([tx.get(ref),tx.get(parent)]);if(!post.exists())throw new Error('글을 찾을 수 없어요.');const count=Number(post.data().likesCount)||0;if(like.exists()){tx.delete(ref);tx.update(parent,{likesCount:Math.max(0,count-1)});return false}tx.set(ref,{uid,createdAt:serverTimestamp()});tx.update(parent,{likesCount:count+1});return true})}
 async hasLiked(postId,uid){if(!uid)return false;if(!firebaseEnabled)return JSON.parse(localStorage.getItem(`community-likes-${postId}`)||'[]').includes(uid);return(await getDoc(doc(db,'posts',postId,'likes',uid))).exists()}
 async hasReported(postId,uid){if(!uid)return false;if(!firebaseEnabled)return JSON.parse(localStorage.getItem(`community-reports-${postId}`)||'[]').includes(uid);return(await getDoc(doc(db,'posts',postId,'reports',uid))).exists()}
 async report(postId,uid,reason){if(!firebaseEnabled){const key=`community-reports-${postId}`,reports=JSON.parse(localStorage.getItem(key)||'[]');if(reports.includes(uid))throw new Error('이미 신고한 글이에요.');reports.push(uid);localStorage.setItem(key,JSON.stringify(reports));return}const ref=doc(db,'posts',postId,'reports',uid);if((await getDoc(ref)).exists())throw new Error('이미 신고한 글이에요.');await setDoc(ref,{uid,reason,createdAt:serverTimestamp()})}
}
export class CachedPostRepository {
 constructor(repository=new PostRepository()){this.repository=repository;this.cache=new Map()}
 async list(options={}){const key=JSON.stringify(options);if(!this.cache.has(key))this.cache.set(key,await this.repository.list(options));return this.cache.get(key)}
 async get(id){return this.repository.get(id)}
 async create(post){const result=await this.repository.create(post);this.cache.clear();return result}
 async update(id,post){const result=await this.repository.update(id,post);this.cache.clear();return result}
 async remove(id){const result=await this.repository.remove(id);this.cache.clear();return result}
 async comments(id){return this.repository.comments(id)}
 async addComment(id,comment){return this.repository.addComment(id,comment)}
 async removeComment(postId,commentId){return this.repository.removeComment(postId,commentId)}
 async toggleLike(id,uid){const result=await this.repository.toggleLike(id,uid);this.cache.clear();return result}
 async hasLiked(id,uid){return this.repository.hasLiked(id,uid)}
 async hasReported(id,uid){return this.repository.hasReported(id,uid)}
 async report(id,uid,reason){return this.repository.report(id,uid,reason)}
}
