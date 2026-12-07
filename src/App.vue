<script setup>
import { onMounted, watch } from 'vue'
import { useAppStore } from './stores/app'
import { useRouter } from 'vue-router'
import { firebaseEnabled } from './firebase'
const store=useAppStore(), router=useRouter()
onMounted(()=>store.init())
watch(()=>store.user,user=>{window.__authUser=user; if(user&&router.currentRoute.value.path==='/login')router.replace('/'); if(!user&&router.currentRoute.value.path!=='/login'&&!router.currentRoute.value.path.startsWith('/community'))router.replace('/login')})
</script>
<template><RouterView/><div v-if="store.toast" class="toast">{{store.toast}} <button v-if="store.toast.includes('처리했어요')" class="toast-undo" @click="store.undoLast">되돌리기</button></div><div v-if="!firebaseEnabled" class="demo-ribbon">◉ 데모 모드 · 데이터는 이 브라우저에 저장돼요</div></template>
