import { createRouter, createWebHashHistory } from 'vue-router'
import LoginView from '../views/LoginView.vue'
import DashboardView from '../views/DashboardView.vue'
import CommunityView from '../views/CommunityView.vue'
const router=createRouter({history:createWebHashHistory(),routes:[
 {path:'/login',component:LoginView},
 {path:'/community',component:CommunityView,meta:{public:true}},
 {path:'/community/new',component:CommunityView,meta:{public:true}},
 {path:'/community/:id',component:CommunityView,meta:{public:true}},
 {path:'/:pathMatch(.*)*',component:DashboardView},
]})
router.beforeEach(to=>{
 if(to.meta.public)return true
 const logged=localStorage.getItem('fridge-rescue-user')||window.__authUser
 if(!logged&&to.path!=='/login')return '/login'
 if(logged&&to.path==='/login')return '/'
})
export default router
