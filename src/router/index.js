import { createRouter, createWebHashHistory } from 'vue-router'
import LoginView from '../views/LoginView.vue'
import DashboardView from '../views/DashboardView.vue'
const router=createRouter({history:createWebHashHistory(),routes:[{path:'/login',component:LoginView},{path:'/:pathMatch(.*)*',component:DashboardView}]})
router.beforeEach((to)=>{const logged=localStorage.getItem('fridge-rescue-user')||window.__authUser;if(!logged&&to.path!='/login')return '/login';if(logged&&to.path==='/login')return '/'})
export default router
