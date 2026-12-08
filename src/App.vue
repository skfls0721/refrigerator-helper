<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useAppStore } from './stores/app'
import { useRouter } from 'vue-router'
import { firebaseEnabled } from './firebase'
import NotificationCenter from './components/NotificationCenter.vue'
const store=useAppStore(), router=useRouter(), online=ref(navigator.onLine)
const setOnline=()=>{online.value=navigator.onLine}
function retry(){window.location.reload()}
function openNotification(target){store.notificationsOpen=false;router.push(target)}
function syncFridgeRoute(){
 if(!store.ready||!store.user)return
 const path=router.currentRoute.value.path
 if(path==='/login'||path==='/'){
  if(store.memberships.length===1&&store.fridge)router.replace(`/fridge/${store.fridge.id}/overview`)
  else router.replace('/fridges')
  return
 }
 if(path==='/fridges'&&store.memberships.length===1&&store.fridge)router.replace(`/fridge/${store.fridge.id}/overview`)
}
onMounted(()=>{window.addEventListener('online',setOnline);window.addEventListener('offline',setOnline)})
onBeforeUnmount(()=>{window.removeEventListener('online',setOnline);window.removeEventListener('offline',setOnline)})
watch(()=>store.user,user=>{window.__authUser=user;if(user&&router.currentRoute.value.path==='/login')router.replace('/fridges');if(!user&&router.currentRoute.value.path!=='/login'&&!router.currentRoute.value.path.startsWith('/community'))router.replace('/login')})
watch(()=>[store.ready,store.user?.uid,store.membershipStatus,store.selectedFridgeId,store.memberships.length],syncFridgeRoute)
</script>
<template><RouterView/><NotificationCenter v-if="store.notificationsOpen" :notifications="store.notifications" @close="store.notificationsOpen=false" @open="openNotification"/><div v-if="!online" class="offline-banner" role="status">인터넷 연결이 끊겼어요. 연결을 확인한 뒤 다시 시도해 주세요.<button @click="retry">다시 불러오기</button></div><div v-if="store.toast" class="toast">{{store.toast}} <button v-if="store.toast.includes('처리했어요')" class="toast-undo" @click="store.undoLast">되돌리기</button></div><div v-if="!firebaseEnabled" class="demo-ribbon">◉ 데모 모드 · 데이터는 이 브라우저에 저장돼요</div></template>
