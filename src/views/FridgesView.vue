<script setup>
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useAppStore } from '../stores/app'
import { ItemRepository } from '../repositories/ItemRepository'
import { FridgeRepository } from '../repositories/FridgeRepository'
import { expiryLabel } from '../domain/item'
import FridgeCard from '../components/FridgeCard.vue'

const store=useAppStore(),router=useRouter(),itemRepo=new ItemRepository(),fridgeRepo=new FridgeRepository()
const name=ref('우리집 냉장고'),code=ref(''),summary=ref({}),loading=ref(false),busy=ref(false),loadError=ref('')
const inviteCodeChecking=ref(false)
let inviteLookupSequence=0
const membershipKey=computed(()=>store.memberships.map(row=>row.fid).sort().join('|'))

watch(code,async value=>{
 const sequence=++inviteLookupSequence
 inviteCodeChecking.value=false
 if(!/^[A-HJ-NP-Z2-9]{6}$/i.test(value.trim()))return
 inviteCodeChecking.value=true
 try{await fridgeRepo.prefetchInviteCode(value)}catch{}
 finally{if(sequence===inviteLookupSequence)inviteCodeChecking.value=false}
})

watch(membershipKey,async()=>{
 if(!store.ready||!store.memberships.length){summary.value={};return}
 loading.value=true;loadError.value=''
 const next={}
 await Promise.all(store.memberships.map(async membership=>{
  try{
   const [items,pending]=await Promise.all([itemRepo.list(membership.fid),membership.role==='owner'?fridgeRepo.pendingJoinRequests(membership.fid):Promise.resolve([])])
   next[membership.fid]={soonCount:items.filter(item=>['보관','임박','만료'].includes(item.status)&&['임박','만료'].includes(expiryLabel(item).status)).length,pendingJoinCount:pending.length}
  }catch(error){next[membership.fid]={error:true};loadError.value=store.errorMessage(error,'냉장고 요약을 불러오지 못했어요.')}
 }))
 summary.value=next;loading.value=false
},{immediate:true})

async function openFridge(membership){
 try{const opening=store.selectFridge(membership.fid);await router.push(`/fridge/${membership.fid}/overview`);await opening}
 catch(error){store.notify(store.errorMessage(error,'이 냉장고를 열 수 없어요.'))}
}

watch(()=>[store.membershipStatus,store.selectedFridgeId],async([status,fid],[previousStatus])=>{
 if(status==='member'&&previousStatus==='pending'&&fid&&router.currentRoute.value.path==='/fridges'){
  try{const opening=store.selectFridge(fid);await router.push(`/fridge/${fid}/overview`);await opening}
  catch(error){store.notify(store.errorMessage(error,'승인된 냉장고를 열지 못했어요.'))}
 }
})
async function createFridge(){if(busy.value)return;busy.value=true;try{const created=await store.createFridge(name.value);if(created&&store.fridge)await router.push(`/fridge/${store.fridge.id}/overview`)}finally{busy.value=false}}
async function applyCode(){if(busy.value)return;busy.value=true;try{const submitted=await store.applyInviteCode(code.value);if(submitted)code.value=''}finally{busy.value=false}}
</script>

<template>
  <main class="fridges-page">
    <header class="fridges-header">
      <RouterLink to="/fridges" class="community-brand"><span class="brand-mark small">🧊</span><span><b>냉장고 구조대</b><small>냉장고 식재료 구조대</small></span></RouterLink>
      <div class="fridges-header-actions">
        <RouterLink to="/community" class="community-home">냉털 광장 ↗</RouterLink>
        <template v-if="store.user">
          <button class="button ghost app-logout" type="button" @click="store.logout">로그아웃</button>
        </template>
        <RouterLink v-else to="/login" class="button primary app-login">로그인</RouterLink>
      </div>
    </header>

    <div class="fridges-content">
      <section v-if="!store.ready||store.membershipStatus==='loading'" class="panel fridge-loading">
        <span class="eyebrow">함께하는 공간</span><h1>냉장고를 확인하고 있어요</h1><p>잠시만 기다려 주세요.</p>
      </section>
      <section v-else-if="store.membershipStatus==='error'" class="panel fridge-loading" role="alert">
        <span class="eyebrow">함께하는 공간</span><h1>냉장고 목록을 불러오지 못했어요</h1><p>{{store.membershipError}}</p>
        <button class="button primary" @click="store.retryMemberships">다시 불러오기</button>
      </section>

      <template v-else>
        <section class="fridges-title">
          <div><span class="eyebrow">내 냉장고 {{store.memberships.length}}곳</span><h1>함께할 <em>냉장고</em>를 선택해요</h1><p>냉장고마다 재료와 기록은 따로 관리돼요.</p></div>
          <button v-if="store.memberships.length" class="button ghost" @click="router.push('/community')">냉털 광장 둘러보기</button>
        </section>

        <section v-if="store.memberships.length" class="fridge-choice-list" aria-label="내가 속한 냉장고">
          <FridgeCard v-for="membership in store.memberships" :key="membership.fid" :membership="membership" :summary="summary[membership.fid]||{}" :selected="store.selectedFridgeId===membership.fid" @select="openFridge" />
          <p v-if="loading" class="fridge-summary-loading">냉장고별 임박 식재료와 대기 신청을 확인하고 있어요.</p>
          <p v-if="loadError" class="fridge-summary-error" role="status">{{loadError}}</p>
        </section>
        <p v-if="store.fridgeDeletionInProgress" class="fridge-summary-loading" role="status">냉장고와 데이터를 삭제하고 있어요. 잠시만 기다려 주세요.</p>

        <section v-if="store.myJoinRequests.length" class="panel join-status-panel">
          <div class="section-heading"><div><span class="eyebrow">가입 신청</span><h2>가입 신청 현황</h2></div></div>
          <div v-for="request in store.myJoinRequests" :key="request.fid" class="request-row">
            <span class="request-emoji">{{request.status==='pending'?'✉️':request.status==='rejected'?'🌿':'✓'}}</span>
            <div><b>{{request.fridgeName||'초대받은 냉장고'}}</b><small>{{request.status==='pending'?'승인 대기 중':request.status==='rejected'?'신청이 거절됐어요':'처리됨'}}</small></div>
            <button v-if="request.status==='pending'" class="button ghost" @click="store.cancelJoinRequest(request)">신청 취소</button>
          </div>
        </section>

        <section class="fridge-actions-grid">
          <article class="panel onboarding-card fridge-action-card">
            <span>⌂</span><h2>새 냉장고 만들기</h2><p>가족마다 별도의 냉장고 공간을 만들어요.</p>
            <form class="onboarding-form" @submit.prevent="createFridge"><input v-model="name" class="fridge-entry-input" maxlength="24" aria-label="새 냉장고 이름" placeholder="예: 우리집 냉장고"><button class="button primary" :disabled="busy">냉장고 만들기 →</button></form>
          </article>
          <article class="panel onboarding-card fridge-action-card">
            <span>✉️</span><h2>초대 코드로 신청하기</h2><p>주인의 승인을 받으면 해당 냉장고에 참여할 수 있어요.</p>
            <form class="onboarding-form" @submit.prevent="applyCode"><input v-model="code" class="fridge-entry-input invite-code-input" maxlength="6" aria-label="초대 코드" placeholder="초대 코드 6자리"><button class="button primary" :disabled="busy||inviteCodeChecking||!code.trim()">{{busy?'신청 중…':inviteCodeChecking?'초대 코드 확인 중…':'가입 신청 →'}}</button></form>
          </article>
        </section>
      </template>
    </div>
  </main>
</template>
