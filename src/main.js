import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import { useAppStore } from './stores/app'
import './style.css'
const app=createApp(App),pinia=createPinia()
app.use(pinia)
const store=useAppStore(pinia)
window.__appStore=store
window.__authReady=store.init()
app.config.errorHandler=()=>store.captureUnexpectedError()
app.use(router)
app.mount('#app')
