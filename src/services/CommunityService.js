import { PostBuilder } from '../domain/post'
import { createId } from '../domain/id'
import { CachedPostRepository } from '../repositories/PostRepository'
export class CommunityService {
 constructor(repository=new CachedPostRepository()){this.repository=repository}
 list(options){return this.repository.list(options)}
 get(id){return this.repository.get(id)}
 async create(input,user){const post=new PostBuilder().set('title',input.title).set('body',input.body).set('ingredients',input.ingredients).set('authorId',user.uid).set('authorName',user.displayName||'사용자').build();return this.repository.create(post)}
 async update(id,input,user,current=null){current=current||await this.repository.get(id);if(!current||current.authorId!==user.uid)throw new Error('작성자만 수정할 수 있어요.');const post=new PostBuilder().set('id',id).set('title',input.title).set('body',input.body).set('ingredients',input.ingredients).set('authorId',current.authorId).set('authorName',current.authorName).build();return this.repository.update(id,post)}
 async remove(id,user,current=null){current=current||await this.repository.get(id);if(!user||current?.authorId!==user.uid)throw new Error('작성자만 글을 삭제할 수 있어요.');return this.repository.remove(id)}
 comments(id){return this.repository.comments(id)}
 addComment(id,body,user,commentId=createId()){const text=String(body||'').trim();if(!text||text.length>300)throw new Error('댓글은 1자 이상 300자 이하로 입력해 주세요.');return this.repository.addComment(id,{id:commentId,body:text,authorId:user.uid,authorName:user.displayName||'사용자'})}
 async removeComment(postId,commentId,user,post=null,comment=null){if(!post||!comment){[post,comment]=await Promise.all([this.repository.get(postId),this.repository.comments(postId).then(rows=>rows.find(row=>row.id===commentId))])}if(!user||!comment||![comment.authorId,post?.authorId].includes(user.uid))throw new Error('댓글 작성자 또는 글 작성자만 삭제할 수 있어요.');return this.repository.removeComment(postId,commentId)}
 toggleLike(id,uid){return this.repository.toggleLike(id,uid)}
 hasLiked(id,uid){return this.repository.hasLiked(id,uid)}
 hasReported(id,uid){return this.repository.hasReported(id,uid)}
 report(id,uid,reason){return this.repository.report(id,uid,reason)}
}
export const communityService=new CommunityService()
