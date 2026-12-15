import { defineStore } from 'pinia'
import { demoEnabled, firebaseEnabled } from '../firebase'
import { authRepository } from '../repositories/AuthRepository'
import { activityRepository } from '../repositories/ActivityRepository'
import { fridgeService } from '../services/FridgeService'
import { ItemRepository } from '../repositories/ItemRepository'
import { FridgeRepository } from '../repositories/FridgeRepository'
import { RescueRepository } from '../repositories/RescueRepository'
import { ApproveJoinCommand, CommandInvoker, ItemStatusCommand } from '../domain/commands'
import { selectMembership } from '../domain/membership'
import { createId } from '../domain/id'

const itemRepo=new ItemRepository(), fridgeRepo=new FridgeRepository(), rescueRepo=new RescueRepository(), invoker=new CommandInvoker()
const selectedFridgeKey='fridge-rescue-last-fridge'
const sessionItemsPrefix='fridge-rescue-session-items:'
let appInitialization=null
let retryOperation=null
let toastTimer=null
const extrasLoads=new Map()
const selectedFridgeStorageKey=uid=>`${selectedFridgeKey}:${uid}`
const sessionItemsKey=(uid,fid)=>`${sessionItemsPrefix}${uid}:${fid}`
function readSessionItems(uid,fid){
 try{const raw=sessionStorage.getItem(sessionItemsKey(uid,fid));if(!raw)return null;const parsed=JSON.parse(raw);return Array.isArray(parsed)?parsed:null}catch{return null}
}
function writeSessionItems(uid,fid,items){
 try{sessionStorage.setItem(sessionItemsKey(uid,fid),JSON.stringify(items))}catch{}
}
function clearSessionItems(uid){
 try{for(let index=sessionStorage.length-1;index>=0;index--){const key=sessionStorage.key(index);if(key?.startsWith(sessionItemsPrefix)&&(!uid||key.startsWith(`${sessionItemsPrefix}${uid}:`)))sessionStorage.removeItem(key)}}catch{}
}
const sample=user=>[
 {id:'sample-1',name:'대파',category:'채소',qty:2,expiryDate:new Date(Date.now()+86400000).toISOString().slice(0,10),storage:'냉장',zone:'shared',ownerId:user.uid,ownerName:user.displayName,status:'보관',memo:'송송 썰어 냉동해도 좋아요',createdAt:Date.now()},
 {id:'sample-2',name:'우유',category:'유제품',qty:1,expiryDate:new Date(Date.now()+2*86400000).toISOString().slice(0,10),storage:'냉장',zone:'shared',ownerId:user.uid,ownerName:user.displayName,status:'보관',memo:'아침 시리얼용',createdAt:Date.now()},
 {id:'sample-3',name:'삼겹살',category:'육류',qty:1,expiryDate:new Date(Date.now()+10*86400000).toISOString().slice(0,10),storage:'냉동',zone:'personal',ownerId:'member',ownerName:'준호',status:'보관',memo:'주말에 같이 구워요',createdAt:Date.now()},
 {id:'sample-4',name:'딸기',category:'과일',qty:1,expiryDate:new Date(Date.now()+3*86400000).toISOString().slice(0,10),storage:'냉장',zone:'shared',ownerId:'member',ownerName:'준호',status:'보관',memo:'',createdAt:Date.now()},
 {id:'sample-5',name:'냉동 블루베리',category:'냉동식품',qty:1,expiryDate:new Date(Date.now()+40*86400000).toISOString().slice(0,10),storage:'냉동',zone:'shared',ownerId:user.uid,ownerName:user.displayName,status:'보관',memo:'스무디 재료',createdAt:Date.now()},
]

export const useAppStore=defineStore('app',{
 state:()=>({user:null,ready:false,fatalError:false,fridgeLoading:false,fridgeDeletionInProgress:false,deletingFridgeId:null,retryAvailable:false,shoppingBusyIds:[],shoppingClearBusy:false,joinRequestActionUid:null,rescueBusyIds:[],items:[],shopping:[],requests:[],activities:[],fridge:null,membership:null,memberships:[],selectedFridgeId:null,membershipStatus:'loading',membershipError:'',myJoinRequests:[],joinRequests:[],members:[],activeNav:'overview',toast:'',inviteCode:'',inviteCodeError:'',inviteDialogOpen:false,inviteCodeLoading:false,notificationsOpen:false,unsubscribe:null,rescueUnsubscribe:null,membersUnsubscribe:null,membershipUnsubscribe:null,joinRequestUnsubscribe:null,ownerRequestsUnsubscribe:null}),
 getters:{
  activeItems:s=>s.items.filter(i=>['보관','임박','만료'].includes(i.status)),
  shoppingBusy:s=>s.shoppingBusyIds.length>0||s.shoppingClearBusy,
  pendingRequests:s=>s.requests.filter(r=>r.status==='pending'),
  pendingJoinRequests:s=>s.joinRequests.filter(r=>r.status==='pending'),
  pendingMyJoinRequests:s=>s.myJoinRequests.filter(r=>r.status==='pending'),
  isOwner:s=>s.membership?.role==='owner',
  firebaseConnected:()=>firebaseEnabled,
  demoMode:()=>demoEnabled,
  notifications:s=>{
   const rows=[]
   for(const request of s.myJoinRequests.filter(row=>['pending','rejected'].includes(row.status)))rows.push({id:`join-self-${request.fid}`,fid:request.fid,title:request.status==='pending'?'가입 신청 승인 대기 중':'가입 신청이 거절됐어요',detail:request.fridgeName||'초대받은 냉장고',at:request.requestedAt,target:'/fridges'})
   for(const request of s.joinRequests.filter(row=>row.status==='pending'))rows.push({id:`join-owner-${request.uid}`,fid:s.selectedFridgeId,title:`${request.displayName}님의 가입 신청`,detail:'확인 후 승인 또는 거절해 주세요.',at:request.requestedAt,target:`/fridge/${s.selectedFridgeId}/team`})
   for(const request of s.requests){
    if(request.itemOwnerId===s.user?.uid&&request.status==='pending')rows.push({id:`rescue-in-${request.itemId}`,fid:s.selectedFridgeId,title:`${request.itemName} 구조 요청`,detail:`${request.requester||'구성원'}님이 구조를 요청했어요.`,at:request.createdAt,target:`/fridge/${s.selectedFridgeId}/rescue`})
    else if(request.requesterId===s.user?.uid&&['approved','rejected'].includes(request.status))rows.push({id:`rescue-out-${request.itemId}`,fid:s.selectedFridgeId,title:request.status==='approved'?'구조 요청이 승인됐어요':'구조 요청이 거절됐어요',detail:request.itemName||'식재료',at:request.createdAt,target:`/fridge/${s.selectedFridgeId}/rescue`})
   }
   return rows.sort((a,b)=>(b.at?.toMillis?.()??b.at??0)-(a.at?.toMillis?.()??a.at??0))
  },
 },
 actions:{
  async init(){
   if(appInitialization)return appInitialization
   let resolveFirstAuth
   appInitialization=new Promise(resolve=>{resolveFirstAuth=resolve})
   // Actions update this store optimistically and roll back on failed writes.
   // The Firestore listeners remain the source of truth across other sessions.
   if(firebaseEnabled){
    let firstAuth=true
    let authGeneration=0
    authRepository.subscribe(async user=>{
     const generation=++authGeneration
     const previousUid=this.user?.uid
     this.stopWatchers()
     if(previousUid&&previousUid!==user?.uid){clearSessionItems();this.resetAccountState()}
     this.user=user?{uid:user.uid,email:user.email,displayName:user.displayName||'사용자'}:null
     if(!user){this.resetAccountState();this.ready=true;if(firstAuth){firstAuth=false;resolveFirstAuth()}return}
     this.ready=false;this.membershipStatus='loading';this.membershipError=''
     try{
      const profileReady=fridgeRepo.ensureUserProfile(this.user)
      const membershipsReady=this.refreshMemberships(user.uid)
      await Promise.all([profileReady,membershipsReady])
      if(generation!==authGeneration)return
      this.membershipUnsubscribe=fridgeRepo.watchMemberships(user.uid,rows=>{if(this.user?.uid===user.uid&&generation===authGeneration)this.receiveMemberships(rows)},error=>{if(this.user?.uid===user.uid&&generation===authGeneration)this.notify(this.errorMessage(error,'소속 정보를 불러오지 못했어요.'))})
      this.joinRequestUnsubscribe=fridgeRepo.watchJoinRequests(user.uid,rows=>{if(this.user?.uid===user.uid&&generation===authGeneration)this.receiveJoinRequests(rows)},error=>{if(this.user?.uid===user.uid&&generation===authGeneration)this.notify(this.errorMessage(error,'가입 신청을 불러오지 못했어요.'))})
     }catch(error){if(generation===authGeneration){this.membershipStatus='error';this.membershipError=this.errorMessage(error,'소속 냉장고를 불러오지 못했어요.');this.notify(this.membershipError)}}
     finally{if(generation===authGeneration){this.ready=true;if(firstAuth){firstAuth=false;resolveFirstAuth()}}}
    },error=>{this.ready=true;this.membershipStatus='error';this.membershipError=this.errorMessage(error,'로그인 상태를 확인하지 못했어요.');this.notify(this.membershipError);if(firstAuth){firstAuth=false;resolveFirstAuth()}})
    return appInitialization
   }
   const raw=localStorage.getItem('fridge-rescue-user')
   this.ready=true
   if(raw){this.user=JSON.parse(raw);await this.refreshMemberships()}
   else this.membershipStatus='none'
   resolveFirstAuth()
   return appInitialization
  },
  stopFridgeWatchers(){
   for(const key of ['unsubscribe','rescueUnsubscribe','membersUnsubscribe','ownerRequestsUnsubscribe'])if(this[key]){this[key]();this[key]=null}
  },
  stopWatchers(){
   this.stopFridgeWatchers()
   for(const key of ['membershipUnsubscribe','joinRequestUnsubscribe'])if(this[key]){this[key]();this[key]=null}
  },
  resetAccountState(){
   this.membership=null;this.memberships=[];this.selectedFridgeId=null;this.fridge=null;this.membershipStatus='none';this.membershipError=''
   this.myJoinRequests=[];this.joinRequests=[];this.members=[];this.items=[];this.shopping=[];this.requests=[];this.activities=[];this.rescueBusyIds=[];this.inviteCode='';this.inviteCodeError='';this.inviteDialogOpen=false;this.inviteCodeLoading=false
   this.notificationsOpen=false
   this.fridgeLoading=false;this.fridgeDeletionInProgress=false;this.deletingFridgeId=null;this.shoppingBusyIds=[];this.shoppingClearBusy=false;this.activeNav='overview';this.fatalError=false
   this.toast='';this.retryAvailable=false;retryOperation=null
   if(toastTimer){clearTimeout(toastTimer);toastTimer=null}
   try{localStorage.removeItem(selectedFridgeKey)}catch{}
  },
  async refreshMemberships(uid=this.user?.uid){
   if(!uid)return
   const [memberships,requests]=await Promise.all([fridgeRepo.findMemberships(uid),fridgeRepo.findJoinRequests(uid)])
   if(this.user?.uid!==uid)return
   this.membershipError=''
   this.myJoinRequests=requests
   this.receiveMemberships(memberships)
  },
  async retryMemberships(){
   if(!this.user)return
   this.membershipStatus='loading';this.membershipError=''
   try{await this.refreshMemberships()}
   catch(error){this.membershipStatus='error';this.membershipError=this.errorMessage(error,'소속 냉장고를 불러오지 못했어요.')}
  },
  receiveJoinRequests(requests){
   this.myJoinRequests=requests
   if(!this.membership)this.membershipStatus=requests.some(row=>row.status==='pending')?'pending':requests.some(row=>row.status==='rejected')?'rejected':this.memberships.length>1?'choose':'none'
  },
  receiveMemberships(memberships){
   if(this.deletingFridgeId)memberships=memberships.filter(row=>row.fid!==this.deletingFridgeId)
   this.memberships=memberships
   let rememberedFid=null
   try{rememberedFid=this.user?.uid?localStorage.getItem(selectedFridgeStorageKey(this.user.uid)):null}catch{}
   const selected=selectMembership(memberships,{requestedFid:this.selectedFridgeId||rememberedFid})
   if(selected){
    this.selectedFridgeId=selected.fid
    this.membership=selected
    if(this.fridge)this.fridge={...this.fridge,name:selected.fridgeName||this.fridge.name}
    this.membershipStatus='member'
    if(memberships.length===1&&!this.fridge)this.selectFridge(selected.fid).catch(error=>this.notify(this.errorMessage(error,'냉장고를 열지 못했어요.')))
    // On a reload a remembered fridge can be selected before its fridge data
    // and live listeners exist. Restore the selection even when the user has
    // several memberships; otherwise the page can stay empty until navigation.
    else if(this.fridge?.id!==selected.fid)this.selectFridge(selected.fid).catch(error=>this.notify(this.errorMessage(error,'냉장고를 열지 못했어요.')))
    return
   }
   if(this.membership||this.fridge)this.clearSelectedFridge()
   const only=selectMembership(memberships)
   if(only){this.selectFridge(only.fid).catch(error=>this.notify(this.errorMessage(error,'냉장고를 열지 못했어요.')));return}
   this.membershipStatus=memberships.length>1?'choose':this.myJoinRequests.some(row=>row.status==='pending')?'pending':this.myJoinRequests.some(row=>row.status==='rejected')?'rejected':'none'
  },
  clearSelectedFridge(){
   const previousFid=this.selectedFridgeId
   this.stopFridgeWatchers()
   this.membership=null;this.selectedFridgeId=null;this.fridge=null;this.members=[];this.items=[];this.shopping=[];this.requests=[];this.activities=[];this.joinRequests=[];this.rescueBusyIds=[];this.inviteCode='';this.inviteCodeError='';this.inviteDialogOpen=false
   try{if(previousFid&&this.user?.uid&&localStorage.getItem(selectedFridgeStorageKey(this.user.uid))===previousFid)localStorage.removeItem(selectedFridgeStorageKey(this.user.uid))}catch{}
  },
  async selectFridge(fid){
   const membership=this.memberships.find(row=>row.fid===fid)
   if(!membership)throw new Error('내가 속한 냉장고만 열 수 있어요.')
   const same=this.selectedFridgeId===fid&&this.fridge?.id===fid
   this.selectedFridgeId=fid;this.membership=membership;this.membershipStatus='member'
   try{if(this.user?.uid)localStorage.setItem(selectedFridgeStorageKey(this.user.uid),fid)}catch{}
   this.fridge={id:fid,name:membership.fridgeName||'함께하는 냉장고'}
   if(same)return
   this.stopFridgeWatchers()
   this.members=[];this.items=firebaseEnabled?readSessionItems(this.user?.uid,fid)||[]:[];this.shopping=[];this.requests=[];this.activities=[];this.joinRequests=[];this.rescueBusyIds=[];this.inviteCode='';this.inviteCodeError='';this.inviteDialogOpen=false
   const selectedId=fid
   if(!firebaseEnabled){
    await this.load(selectedId)
    if(this.selectedFridgeId!==selectedId)return
    this.members=await fridgeRepo.members(selectedId)
   }else this.fridgeLoading=!readSessionItems(this.user?.uid,fid)
   const guard=fn=>rows=>{if(this.selectedFridgeId===selectedId)fn(rows)}
   this.membersUnsubscribe=fridgeRepo.watchMembers(selectedId,guard(rows=>{this.members=rows}),error=>{if(this.selectedFridgeId===selectedId)this.notify(this.errorMessage(error,'구성원 목록을 실시간으로 동기화하지 못했어요.'))})
   if(this.membership?.role==='owner')this.ownerRequestsUnsubscribe=fridgeRepo.watchPendingJoinRequests(selectedId,guard(rows=>{this.joinRequests=rows}),error=>{if(this.selectedFridgeId===selectedId)this.notify(this.errorMessage(error,'신청 목록을 불러오지 못했어요.'))})
   this.unsubscribe=itemRepo.watch(selectedId,(rows,{fromCache=false}={})=>{if(this.selectedFridgeId!==selectedId)return;if(rows.length||!fromCache)this.items=rows;if(!fromCache){writeSessionItems(this.user?.uid,selectedId,rows);this.fridgeLoading=false}else if(rows.length)this.fridgeLoading=false},error=>{if(this.selectedFridgeId===selectedId){if(['permission-denied','unauthenticated'].includes(error?.code)){this.items=[];clearSessionItems(this.user?.uid)}this.fridgeLoading=false;this.notify(this.errorMessage(error,'실시간 동기화에 실패했어요.'))}})
   this.rescueUnsubscribe=rescueRepo.watch(selectedId,guard(rows=>{this.requests=rows}),error=>{if(this.selectedFridgeId===selectedId)this.notify(this.errorMessage(error,'구조 요청을 실시간으로 동기화하지 못했어요.'))})
   if(firebaseEnabled)this.loadExtras(selectedId)
  },
  async login(email,password){
   if(firebaseEnabled){await authRepository.login(email,password);return}
   if(!email||password.length<6)throw new Error('이메일과 6자 이상의 비밀번호를 입력해 주세요.')
   this.user={uid:'demo-user',email,displayName:email.split('@')[0]}
   localStorage.setItem('fridge-rescue-user',JSON.stringify(this.user));localStorage.setItem('fridge-rescue-user-id',this.user.uid);localStorage.setItem('fridge-rescue-user-name',this.user.displayName)
   this.ready=true;await this.refreshMemberships()
  },
  async register(name,email,password){
   if(firebaseEnabled){await authRepository.register(name,email,password);return}
   if(password.length<6)throw new Error('비밀번호는 6자 이상이어야 해요.')
   this.user={uid:'demo-user',email,displayName:name||email.split('@')[0]}
   localStorage.setItem('fridge-rescue-user',JSON.stringify(this.user));localStorage.setItem('fridge-rescue-user-id',this.user.uid);localStorage.setItem('fridge-rescue-user-name',this.user.displayName)
   this.ready=true;await this.refreshMemberships()
  },
  async logout(){
   try{
    if(firebaseEnabled)await authRepository.logout()
    else localStorage.removeItem('fridge-rescue-user')
    this.stopWatchers();clearSessionItems();this.user=null;this.resetAccountState();this.ready=true
    return true
   }catch(error){this.notify(this.errorMessage(error,'로그아웃하지 못했어요.'));return false}
  },
  async updateDisplayName(value){
   const displayName=String(value||'').trim()
   if(!displayName||displayName.length>30)throw new Error('표시 이름은 1~30자로 입력해 주세요.')
   const previousUser=this.user,previousMembers=this.members
   this.user={...this.user,displayName};this.members=this.members.map(member=>member.uid===this.user.uid?{...member,name:displayName,displayName}:member)
   try{
    if(firebaseEnabled)await Promise.all([fridgeRepo.updateMemberDisplayNames(this.user.uid,displayName),authRepository.updateDisplayName(this.user,displayName)])
    else{this.user={...this.user,displayName};localStorage.setItem('fridge-rescue-user',JSON.stringify(this.user));localStorage.setItem('fridge-rescue-user-name',displayName)}
    this.user={...this.user,displayName};this.notify('표시 이름을 변경했어요.')
   }catch(error){this.user=previousUser;this.members=previousMembers;throw new Error(this.errorMessage(error,'표시 이름을 저장하지 못했어요.'))}
  },
  async load(fid=this.fridge?.id){
   if(!this.user||!fid||!this.memberships.some(row=>row.fid===fid))return
   this.fridgeLoading=true
   try{
    const [items,shopping,requests,activities]=await Promise.all([fridgeService.list(fid),fridgeRepo.shoppingList(fid),rescueRepo.list(fid),fridgeRepo.activityList(fid)])
    if(this.selectedFridgeId!==fid)return
    this.items=items;this.shopping=shopping;this.requests=requests;this.activities=activities
    if(!firebaseEnabled&&!items.length){const demoItems=sample(this.user);for(const item of demoItems)await itemRepo.save(item,fid);this.items=await fridgeService.list(fid)}
   }catch(error){this.notifyWithRetry(this.errorMessage(error,'데이터를 불러오지 못했어요.'),()=>this.load(fid))}
   finally{if(this.selectedFridgeId===fid)this.fridgeLoading=false}
  },
  async loadExtras(fid=this.fridge?.id){
   if(!this.user||!fid||!this.memberships.some(row=>row.fid===fid))return
   if(extrasLoads.has(fid))return extrasLoads.get(fid)
   const loading=(async()=>{
    try{
     const [shopping,activities]=await Promise.all([fridgeRepo.shoppingList(fid),fridgeRepo.activityList(fid)])
     if(this.selectedFridgeId!==fid)return
     this.shopping=shopping;this.activities=activities
    }catch(error){if(this.selectedFridgeId===fid)this.notifyWithRetry(this.errorMessage(error,'데이터를 불러오지 못했어요.'),()=>this.loadExtras(fid))}
    finally{extrasLoads.delete(fid)}
   })()
   extrasLoads.set(fid,loading)
   return loading
  },
  refresh(fid=this.fridge?.id){return firebaseEnabled?this.loadExtras(fid):this.load(fid)},
  async createFridge(name){
   if(!this.user){this.notify('로그인해 주세요.');return false}
   try{const membership=await fridgeRepo.createFridge(this.user,name);this.memberships=[...this.memberships.filter(row=>row.fid!==membership.fid),membership];await this.selectFridge(membership.fid);this.notify('냉장고가 생성됐어요.');return true}
   catch(error){this.notify(this.errorMessage(error,'냉장고를 만들지 못했어요.'));return false}
  },
  async deleteFridge(){
   if(!this.isOwner||!this.fridge)return false
   const fid=this.fridge.id,uid=this.user?.uid,previousMemberships=this.memberships.slice()
   this.fridgeDeletionInProgress=true;this.deletingFridgeId=fid
   clearSessionItems(uid)
   this.memberships=this.memberships.filter(row=>row.fid!==fid)
   this.clearSelectedFridge()
   this.membershipStatus=this.memberships.length?'choose':'none'
   this.notify('냉장고를 삭제하고 있어요.')
   try{
    await fridgeRepo.deleteFridge(fid)
    this.deletingFridgeId=null
    const next=this.memberships.length===1?this.memberships[0]:null
    if(next&&this.user?.uid===uid)await this.selectFridge(next.fid)
    else this.membershipStatus=this.memberships.length>1?'choose':'none'
    this.notify('냉장고를 삭제했어요.')
    return true
   }catch(error){
    this.deletingFridgeId=null
    if(this.user?.uid===uid){
     this.memberships=previousMemberships
     this.membershipStatus='member'
     await this.selectFridge(fid).catch(()=>{})
    }
    this.notify(this.errorMessage(error,'냉장고를 삭제하지 못했어요.'))
    return false
   }finally{this.fridgeDeletionInProgress=false}
  },
  async applyInviteCode(code){
   if(!this.user){this.notify('로그인해 주세요.');return false}
   let request=null,previousRequests=null,previousStatus=this.membershipStatus
   try{
    const invite=await fridgeRepo.lookupInviteCode(code)
    if(this.myJoinRequests.some(row=>row.fid===invite.fridgeId&&row.status==='pending'))throw new Error('이미 이 냉장고에 가입 신청을 보냈어요.')
    request={fid:invite.fridgeId,fridgeName:invite.fridgeName||'함께하는 냉장고',uid:this.user.uid,displayName:this.user.displayName||'사용자',code:invite.code,status:'pending',requestedAt:Date.now()}
    previousRequests=this.myJoinRequests
    this.myJoinRequests=[request,...previousRequests.filter(row=>row.fid!==request.fid)]
    if(!this.membership)this.membershipStatus='pending'
    await fridgeRepo.submitJoinRequest(this.user,code,invite)
    this.notify('가입 신청을 보냈어요. 주인의 승인을 기다려 주세요.');return true
   }catch(error){if(request&&previousRequests){this.myJoinRequests=previousRequests;this.membershipStatus=previousStatus}this.notify(this.errorMessage(error,'가입 신청을 보내지 못했어요.'));return false}
  },
  async cancelJoinRequest(request=this.myJoinRequests.find(row=>row.status==='pending')){
   if(!request)return
   const previous=this.myJoinRequests,previousStatus=this.membershipStatus
   this.myJoinRequests=previous.filter(row=>row.fid!==request.fid)
   if(!this.membership)this.membershipStatus=this.memberships.length>1?'choose':'none'
   try{await fridgeRepo.cancelJoinRequest(request);this.notify('가입 신청을 취소했어요.')}
   catch(error){this.myJoinRequests=previous;this.membershipStatus=previousStatus;this.notify(this.errorMessage(error,'신청을 취소하지 못했어요.'))}
  },
  async createInvite(){
   if(!this.isOwner||!this.fridge)return this.notify('냉장고 주인만 초대 코드를 만들 수 있어요.')
   if(this.inviteCodeLoading)return false
   this.inviteDialogOpen=true
   this.inviteCodeLoading=true
   this.inviteCode=''
   this.inviteCodeError=''
   try{this.inviteCode=await fridgeRepo.createInviteCode(this.fridge.id,this.fridge.name,this.user);return this.inviteCode}
   catch(error){this.inviteCodeError=this.errorMessage(error,'초대 코드 생성에 실패했어요.');return false}
   finally{this.inviteCodeLoading=false}
  },
  async approveJoinRequest(request){
   if(!this.isOwner||!this.fridge||this.joinRequestActionUid)return
   this.joinRequestActionUid=request.uid
   const wasMember=this.members.some(row=>row.uid===request.uid)
   this.joinRequests=this.joinRequests.filter(row=>row.uid!==request.uid)
   if(!wasMember)this.members=[...this.members,{uid:request.uid,displayName:request.displayName,name:request.displayName,role:'member'}]
   try{
    await invoker.execute(new ApproveJoinCommand(request,row=>fridgeRepo.approveJoinRequest(row)),{trackUndo:false})
    this.notify(`${request.displayName}님의 가입을 승인했어요.`)
   }catch(error){if(!this.joinRequests.some(row=>row.uid===request.uid))this.joinRequests=[request,...this.joinRequests];if(!wasMember)this.members=this.members.filter(row=>row.uid!==request.uid);this.notify(this.errorMessage(error,'승인하지 못했어요.'))}
   finally{this.joinRequestActionUid=null}
  },
  async rejectJoinRequest(request){
   if(!this.isOwner||!this.fridge||this.joinRequestActionUid)return
   this.joinRequestActionUid=request.uid
   this.joinRequests=this.joinRequests.filter(row=>row.uid!==request.uid)
   try{await fridgeRepo.rejectJoinRequest(request);this.notify('가입 신청을 거절했어요.')}
   catch(error){if(!this.joinRequests.some(row=>row.uid===request.uid))this.joinRequests=[request,...this.joinRequests];this.notify(this.errorMessage(error,'거절하지 못했어요.'))}
   finally{this.joinRequestActionUid=null}
  },
  async leaveFridge(){
   if(!this.membership||!this.fridge)return
   const fid=this.fridge.id
   clearSessionItems(this.user?.uid)
   try{await fridgeRepo.leaveFridge(this.user.uid,fid,this.membership.role);this.memberships=this.memberships.filter(row=>row.fid!==fid);this.clearSelectedFridge();const next=this.memberships.length===1?this.memberships[0]:null;if(next)await this.selectFridge(next.fid);else this.membershipStatus=this.memberships.length>1?'choose':'none';this.notify('냉장고에서 나왔어요.')}
   catch(error){this.notify(this.errorMessage(error,'냉장고에서 나가지 못했어요.'))}
  },
  async removeMember(member){
   if(!this.isOwner||member.uid===this.user?.uid||!this.fridge)return this.notify('냉장고 주인만 다른 대원을 내보낼 수 있어요.')
   const previous=this.members,index=previous.findIndex(row=>row.uid===member.uid);this.members=previous.filter(row=>row.uid!==member.uid)
   try{await fridgeRepo.removeMember(member.uid,this.fridge.id);this.notify(`${member.name}님을 냉장고에서 내보냈어요.`)}
   catch(error){this.members.splice(Math.min(index,this.members.length),0,member);this.notify(this.errorMessage(error,'대원 권한을 변경하지 못했어요.'))}
  },
  async createFridgeName(name){
   if(!this.isOwner||!this.fridge)return this.notify('냉장고 주인만 이름을 바꿀 수 있어요.')
   const clean=String(name||'').trim();if(!clean||clean.length>24)return this.notify('냉장고 이름은 1~24자로 입력해 주세요.')
   const previousFridge=this.fridge,previousMemberships=this.memberships
   this.fridge={...this.fridge,name:clean};this.memberships=this.memberships.map(row=>row.fid===this.fridge.id?{...row,fridgeName:clean}:row)
   try{
    if(firebaseEnabled)await fridgeRepo.renameFridge(this.fridge.id,clean)
    else{const fridges=JSON.parse(localStorage.getItem('fridge-rescue-demo-fridges')||'{}');fridges[this.fridge.id]={id:this.fridge.id,name:clean};localStorage.setItem('fridge-rescue-demo-fridges',JSON.stringify(fridges))}
    this.notify('냉장고 이름을 저장했어요.')
   }catch(error){this.fridge=previousFridge;this.memberships=previousMemberships;this.notify(this.errorMessage(error,'이름을 저장하지 못했어요.'))}
  },
  async addItem(input){const item=fridgeService.createItem(input,this.user);this.items=[item,...this.items.filter(row=>row.id!==item.id)];try{await fridgeService.persistNewItem(item,this.fridge.id);this.activity('item-added',item);return item}catch(error){this.items=this.items.filter(row=>row.id!==item.id);throw error}},
  async closeItem(item,status){const stored=this.items.find(row=>row.id===item.id)||item;if(stored.zone==='personal'&&stored.ownerId!==this.user?.uid)throw new Error(status==='소비'?'개인칸 식재료는 개인칸 주인만 소비할 수 있어요.':'개인칸 식재료는 개인칸 주인만 처리할 수 있어요.');const previous={...stored},working={...stored},saveStatus=(updated,previousStatus)=>['소비','폐기','나눔','구조'].includes(updated.status)?fridgeService.close(updated,previousStatus,this.fridge.id):fridgeService.update(updated,this.fridge.id,{clearClosedAt:true}),pending=invoker.execute(new ItemStatusCommand(working,status,saveStatus));Object.assign(stored,working);try{await pending;Object.assign(item,working);this.activity(status,stored)}catch(error){Object.assign(stored,previous);throw error}},
  async undoLast(){try{const command=invoker.history.at(-1);const undone=await invoker.undo();if(!undone)return this.notify('되돌릴 작업이 없어요.');if(command?.item){const current=this.items.find(item=>item.id===command.item.id);if(current)Object.assign(current,command.item)}if(!firebaseEnabled)await this.refresh();this.notify('마지막 상태 변경을 되돌렸어요.')}catch(error){this.notify(this.errorMessage(error,'되돌리기에 실패했어요.'))}},
  async updateItem(item){const current=this.items.find(row=>row.id===item.id);if(!current)throw new Error('식재료를 찾을 수 없어요.');if(item.ownerId!==current.ownerId)throw new Error('식재료 등록자는 변경할 수 없어요.');if(item.category!==current.category||item.storage!==current.storage)throw new Error('종류와 보관 방식은 등록 후 바꿀 수 없어요.');if(item.zone!==current.zone&&current.ownerId!==this.user?.uid)throw new Error('보관 칸은 식재료 등록자만 바꿀 수 있어요.');const previous={...current};Object.assign(current,item);try{await fridgeService.update(current,this.fridge.id);this.activity('수정',current)}catch(error){Object.assign(current,previous);throw error}},
  activity(type,item){
   const fid=this.fridge?.id;if(!fid)return
   const entry={id:createId(),type,itemName:item.name,actor:this.user?.displayName||'나',at:Date.now()};this.activities.unshift(entry);this.activities=this.activities.slice(0,30)
   if(firebaseEnabled)activityRepository.add({type,actorId:this.user?.uid,itemId:item.id,itemName:item.name},fid).catch(error=>this.notify(this.errorMessage(error,'활동 기록 저장에 실패했어요.')))
   else localStorage.setItem(`fridge-rescue-activities-${fid}`,JSON.stringify(this.activities))
  },
  async addShopping(name,id=createId()){if(!this.fridge)return;const item={id,name,done:false,addedBy:this.user?.displayName||'나'};this.shopping=[item,...this.shopping.filter(row=>row.id!==id)];try{await fridgeRepo.saveShopping(item,this.fridge.id)}catch(error){this.shopping=this.shopping.filter(row=>row.id!==id);this.notifyWithRetry(this.errorMessage(error,'저장에 실패했어요.'),()=>this.addShopping(name,id).then(()=>this.notify('장보기 목록에 추가했어요.')));throw error}},
  async toggleShopping(item){if(this.shoppingBusyIds.includes(item.id))return;const previous=item.done,updated={...item,done:!previous};item.done=updated.done;this.shoppingBusyIds=[...this.shoppingBusyIds,item.id];try{await fridgeRepo.saveShopping(updated,this.fridge.id)}catch(error){item.done=previous;this.notifyWithRetry(this.errorMessage(error,'저장에 실패했어요.'),()=>this.toggleShopping(item))}finally{this.shoppingBusyIds=this.shoppingBusyIds.filter(id=>id!==item.id)}},
  async deleteShopping(item){if(this.shoppingBusyIds.includes(item.id))return;const index=this.shopping.findIndex(row=>row.id===item.id);if(index<0)return;this.shoppingBusyIds=[...this.shoppingBusyIds,item.id];this.shopping=this.shopping.filter(row=>row.id!==item.id);try{await fridgeRepo.removeShopping(item.id,this.fridge.id)}catch(error){this.shopping.splice(Math.min(index,this.shopping.length),0,item);this.notifyWithRetry(this.errorMessage(error,'삭제에 실패했어요.'),()=>this.deleteShopping(item))}finally{this.shoppingBusyIds=this.shoppingBusyIds.filter(id=>id!==item.id)}},
  async clearCompletedShopping(){if(this.shoppingClearBusy)return;const before=this.shopping,completed=before.filter(item=>item.done);if(!completed.length)return;this.shoppingClearBusy=true;this.shopping=before.filter(item=>!item.done);try{await fridgeRepo.removeCompletedShopping(completed,this.fridge.id)}catch(error){const ids=new Set(this.shopping.map(item=>item.id));this.shopping=[...completed.filter(item=>!ids.has(item.id)),...this.shopping];this.notifyWithRetry(this.errorMessage(error,'완료 항목을 정리하지 못했어요.'),()=>this.clearCompletedShopping())}finally{this.shoppingClearBusy=false}},
  async requestRescue(item){
   if(item.status!=='임박')return this.notify('임박한 식재료만 구조를 요청할 수 있어요.')
   const ownerRequested=item.ownerId===this.user?.uid
   if(this.rescueBusyIds.includes(item.id))return
   const pendingRequest=this.requests.find(row=>row.itemId===item.id&&row.status==='pending')
   if(pendingRequest&&!(ownerRequested&&pendingRequest.requesterId===this.user?.uid))return this.notify('이미 진행 중인 구조 요청이 있어요.')
   const storedItem=this.items.find(row=>row.id===item.id)
   if(!storedItem)return this.notify('식재료를 찾을 수 없어요. 새로고침한 뒤 다시 시도해 주세요.')
   const completeItem=item.zone==='shared'||ownerRequested
   const original={...storedItem},request={itemId:item.id,itemOwnerId:item.ownerId,itemName:item.name,requesterId:this.user.uid,requester:this.user.displayName,status:completeItem?'approved':'pending',...(completeItem?{resolvedBy:this.user.uid}:{}),createdAt:Date.now(),saving:true}
   this.rescueBusyIds=[...this.rescueBusyIds,item.id]
   this.requests=[request,...this.requests.filter(row=>row.itemId!==item.id)]
   if(completeItem)Object.assign(storedItem,{status:'구조',closedAt:request.createdAt})
   try{await rescueRepo.save(request,this.fridge.id,{completeItem,item:storedItem});const current=this.requests.find(row=>row.itemId===item.id);if(current)current.saving=false;if(completeItem){this.activity('구조 완료',storedItem);this.notify(item.zone==='shared'?'공용칸 식재료를 바로 구조했어요. 요청자에게 10점이 반영돼요.':'내 개인칸 식재료를 구조했어요. 내 점수에 10점이 반영돼요.')}else{this.activity('구조 요청',storedItem);this.notify('식재료 주인에게 구조 요청을 보냈어요.')}}
   catch(error){this.requests=this.requests.filter(row=>row.itemId!==item.id);Object.assign(storedItem,original);this.notify(this.errorMessage(error,'구조 요청을 저장하지 못했어요.'))}
   finally{this.rescueBusyIds=this.rescueBusyIds.filter(id=>id!==item.id)}
  },
  async resolveRequest(request,approved){
   const item=this.items.find(row=>row.id===request.itemId)
   const canResolve=request.itemOwnerId===this.user?.uid||(request.requesterId===request.itemOwnerId&&request.requesterId!==this.user?.uid)||(item?.zone==='shared'&&request.requesterId!==this.user?.uid)
   if(!canResolve)return this.notify('이 구조 요청을 처리할 권한이 없어요.')
   if(request.status!=='pending')return this.notify('이미 처리된 요청이에요.')
   if(this.rescueBusyIds.includes(request.itemId))return
   this.rescueBusyIds=[...this.rescueBusyIds,request.itemId]
   const previousStatus=request.status,previousResolver=request.resolvedBy,previousItem=item?{...item}:null
   request.status=approved?'approved':'rejected';if(approved)request.resolvedBy=this.user?.uid;else delete request.resolvedBy
   if(approved&&item)Object.assign(item,{status:'구조',closedAt:Date.now()})
   try{await rescueRepo.resolve(request,approved,this.fridge.id,previousItem,this.user?.uid);if(approved&&item)this.activity('구조 승인',item);else if(!approved)this.activity('구조 거절',item||{id:request.itemId,name:request.itemName});this.notify(approved?'승인하고 구조를 완료했어요. 구조 점수가 반영됐어요.':'구조 요청을 거절했어요.')}
   catch(error){request.status=previousStatus;if(previousResolver===undefined)delete request.resolvedBy;else request.resolvedBy=previousResolver;if(item&&previousItem)Object.assign(item,previousItem);this.notify(this.errorMessage(error,'요청 처리에 실패했어요.'))}
   finally{this.rescueBusyIds=this.rescueBusyIds.filter(id=>id!==request.itemId)}
  },
  errorMessage(error,fallback='요청을 처리하지 못했어요.'){
   if(error?.code==='permission-denied'||error?.code==='firestore/permission-denied')return '이 작업을 수행할 권한이 없어요.'
   if(error?.code==='unavailable'||error?.code==='auth/network-request-failed')return '네트워크 연결을 확인한 뒤 다시 시도해 주세요.'
   if(error?.code==='failed-precondition'||error?.code==='firestore/failed-precondition')return 'Firebase 인덱스가 준비되지 않았어요. Firestore 인덱스를 배포한 뒤 다시 시도해 주세요.'
   return error?.message||fallback
  },
  notify(text){if(toastTimer)clearTimeout(toastTimer);retryOperation=null;this.retryAvailable=false;this.toast=text;toastTimer=setTimeout(()=>{this.toast='';toastTimer=null},3200)},
  notifyWithRetry(text,operation){if(toastTimer)clearTimeout(toastTimer);retryOperation=operation;this.retryAvailable=true;this.toast=text;toastTimer=setTimeout(()=>{this.toast='';this.retryAvailable=false;retryOperation=null;toastTimer=null},7000)},
  async retryLast(){const operation=retryOperation;if(!operation)return;retryOperation=null;this.retryAvailable=false;if(toastTimer)clearTimeout(toastTimer);this.toast='';toastTimer=null;return operation()},
  captureUnexpectedError(){if(this.user)this.fatalError=true},
 },
})
