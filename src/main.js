import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import { useAppStore } from './stores/app'
import { firebaseConfigurationError } from './firebase'
import './style.css'
const app=createApp(App),pinia=createPinia()
app.use(pinia)
const store=useAppStore(pinia)
window.__appStore=store
window.__authReady=firebaseConfigurationError?Promise.resolve():store.init()
app.config.errorHandler=()=>store.captureUnexpectedError()
app.use(router)
app.mount('#app')
