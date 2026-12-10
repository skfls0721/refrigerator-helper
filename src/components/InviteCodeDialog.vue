<script setup>
import { ref, watch } from 'vue'
import { useAppStore } from '../stores/app'

const store=useAppStore(),copied=ref(false),copyError=ref('')
watch(()=>store.inviteDialogOpen,open=>{if(open){copied.value=false;copyError.value=''}})
function close(){store.inviteDialogOpen=false}
async function copyCode(){
 if(!store.inviteCode)return
 try{
  if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(store.inviteCode)
  else{
   const input=document.createElement('textarea');input.value=store.inviteCode;input.setAttribute('readonly','');input.style.position='fixed';input.style.opacity='0';document.body.append(input);input.select()
   const success=document.execCommand('copy');input.remove();if(!success)throw new Error('복사할 수 없어요.')
  }
  copied.value=true;copyError.value=''
 }catch{copied.value=false;copyError.value='복사가 되지 않았어요. 코드를 길게 눌러 복사해 주세요.'}
}
</script>

<template>
 <div v-if="store.inviteDialogOpen" class="invite-dialog-backdrop" @click.self="close" @keydown.esc.prevent="close">
  <section class="invite-dialog" role="dialog" aria-modal="true" aria-labelledby="invite-dialog-title" tabindex="-1">
   <header class="invite-dialog-heading">
    <div><span class="eyebrow">가족과 함께 관리해요</span><h2 id="invite-dialog-title">냉장고 초대 코드</h2></div>
    <button class="invite-dialog-close" type="button" aria-label="초대 코드 창 닫기" @click="close">×</button>
   </header>
   <p class="invite-dialog-description">코드를 공유하면 상대방이 가입 신청을 할 수 있어요. 주인이 승인해야 냉장고에 참여할 수 있습니다.</p>
   <div class="invite-code-display" aria-live="polite">
    <span v-if="store.inviteCodeLoading" role="status">초대 코드를 만들고 있어요…</span>
    <span v-else-if="store.inviteCode" class="invite-code-value">{{store.inviteCode}}</span>
    <span v-else>코드를 만들지 못했어요.</span>
   </div>
   <p v-if="store.inviteCodeError" class="invite-copy-error" role="alert">{{store.inviteCodeError}}</p>
   <p v-else-if="copyError" class="invite-copy-error" role="alert">{{copyError}}</p>
   <p v-else-if="copied" class="invite-copy-success" role="status">초대 코드를 복사했어요.</p>
   <div class="invite-dialog-actions">
    <button class="button ghost" type="button" @click="close">닫기</button>
    <button v-if="!store.inviteCodeLoading&&!store.inviteCode" class="button ghost" type="button" @click="store.createInvite()">다시 만들기</button>
    <button class="button primary" type="button" :disabled="!store.inviteCode||store.inviteCodeLoading" @click="copyCode">{{copied?'복사 완료':'코드 복사'}}</button>
   </div>
  </section>
 </div>
</template>
