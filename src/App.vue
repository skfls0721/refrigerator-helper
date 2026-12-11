<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useAppStore } from './stores/app'
import { useRoute, useRouter } from 'vue-router'
import NotificationCenter from './components/NotificationCenter.vue'
import InviteCodeDialog from './components/InviteCodeDialog.vue'
import { demoEnabled, firebaseConfigurationError } from './firebase'
const store=useAppStore(), router=useRouter(), route=useRoute(), online=ref(navigator.onLine)
const setOnline=()=>{online.value=navigator.onLine}
function retry(){window.location.reload()}
function openNotification(target){store.notificationsOpen=false;router.push(target)}
function onUnexpectedError(event){event.preventDefault();store.captureUnexpectedError()}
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
onMounted(()=>{window.addEventListener('online',setOnline);window.addEventListener('offline',setOnline);window.addEventListener('error',onUnexpectedError);window.addEventListener('unhandledrejection',onUnexpectedError)})
onBeforeUnmount(()=>{window.removeEventListener('online',setOnline);window.removeEventListener('offline',setOnline);window.removeEventListener('error',onUnexpectedError);window.removeEventListener('unhandledrejection',onUnexpectedError)})
watch(()=>store.user,async user=>{
 window.__authUser=user
 if(user&&router.currentRoute.value.path==='/login')await router.replace('/fridges').catch(()=>{})
 if(!user){
  // Logging out from a protected fridge route can overlap its component's
  // membership watcher. Keep the app shell alive and finish at the login page.
  store.fatalError=false
  if(router.currentRoute.value.path!=='/login'&&!router.currentRoute.value.path.startsWith('/community'))await router.replace('/login').catch(()=>{})
 }
})
watch(()=>[store.ready,store.user?.uid,store.membershipStatus,store.selectedFridgeId,store.memberships.length],syncFridgeRoute)
</script>
<template>
  <main v-if="firebaseConfigurationError" class="unexpected-error" role="alert">
    <span class="brand-mark">🧊</span><span class="eyebrow">Firebase 설정</span>
    <h1>Firebase 설정이 없습니다.</h1>
    <p>배포 환경의 Firebase 설정을 확인한 뒤 다시 빌드해 주세요.</p>
  </main>
  <main v-else-if="store.fatalError" class="unexpected-error" role="alert">
    <span class="brand-mark">🧊</span><span class="eyebrow">복구 안내</span>
    <h1>화면을 표시하는 중 문제가 생겼어요.</h1>
    <p>저장된 데이터에는 영향을 주지 않았어요. 다시 불러오거나 냉털 광장으로 이동해 주세요.</p>
    <div><button class="button primary" @click="retry">다시 불러오기</button><button class="button ghost" @click="store.fatalError=false;router.push('/community')">냉털 광장 열기</button></div>
  </main>
  <template v-else>
    <RouterView v-if="store.user||route.path==='/login'||route.path.startsWith('/community')"/>
    <InviteCodeDialog/>
    <NotificationCenter v-if="store.notificationsOpen" :notifications="store.notifications" @close="store.notificationsOpen=false" @open="openNotification"/>
    <div v-if="!online" class="offline-banner" role="status">인터넷 연결이 끊겼어요. 연결을 확인한 뒤 다시 시도해 주세요.<button @click="retry">다시 불러오기</button></div>
    <div v-if="store.toast" class="toast">{{store.toast}} <button v-if="store.retryAvailable" class="toast-retry" @click="store.retryLast">다시 시도</button><button v-if="store.toast.includes('처리했어요')" class="toast-undo" @click="store.undoLast">되돌리기</button></div>
    <div v-if="demoEnabled" class="demo-ribbon">◉ 데모 모드 · 데이터는 이 브라우저에 저장돼요</div>
  </template>
</template>
