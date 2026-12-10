<script setup>
import { useAppStore } from '../stores/app'

const store=useAppStore()
</script>

<template>
  <section class="panel section-block member-management-panel">
    <div class="section-heading">
      <div><span class="eyebrow">우리 냉장고</span><h2>함께하는 대원</h2></div>
      <span class="count-label">{{store.members.length}}명</span>
    </div>
    <p class="member-management-description">냉장고를 함께 관리하는 대원이에요.</p>
    <div v-for="member in store.members" :key="member.uid" class="member-row">
      <span class="avatar">{{(member.name||member.displayName||'대원')[0]}}</span>
      <b>{{member.name||member.displayName||'대원'}}</b>
      <span class="role-pill">{{member.role==='owner'?'주인':'대원'}}</span>
      <button v-if="store.isOwner&&member.uid!==store.user?.uid" class="remove-member" type="button" @click="store.removeMember(member)">내보내기</button>
    </div>
    <div class="member-management-actions">
      <button v-if="store.isOwner" class="button ghost" type="button" :disabled="store.inviteCodeLoading" @click="store.createInvite()">＋ 초대 코드 만들기</button>
      <button v-if="store.membership?.role==='member'" class="button ghost" type="button" @click="store.leaveFridge">냉장고에서 나가기</button>
    </div>
  </section>
</template>
