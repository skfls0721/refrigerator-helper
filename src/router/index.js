import { createRouter, createWebHashHistory } from 'vue-router'
import LoginView from '../views/LoginView.vue'
import DashboardView from '../views/DashboardView.vue'
import FridgesView from '../views/FridgesView.vue'
import CommunityView from '../views/CommunityView.vue'
import NotFoundView from '../views/NotFoundView.vue'

const router=createRouter({history:createWebHashHistory(),routes:[
 {path:'/login',component:LoginView},
 {path:'/fridges',component:FridgesView},
 {path:'/fridge/:fid/:section?',component:DashboardView},
 {path:'/community',component:CommunityView,meta:{public:true}},
 {path:'/community/new',component:CommunityView,meta:{public:true}},
 {path:'/community/:id',component:CommunityView,meta:{public:true}},
 {path:'/',redirect:'/fridges'},
 {path:'/:pathMatch(.*)*',component:NotFoundView,meta:{public:true}},
]})

router.beforeEach(async to=>{
 if(to.meta.public)return true
 const store=window.__appStore
 if(store&&!store.ready&&window.__authReady)await window.__authReady
 const logged=Boolean(store?.user)||Boolean(localStorage.getItem('fridge-rescue-user'))
 if(!logged&&to.path!=='/login')return '/login'
 if(logged&&to.path==='/login')return '/fridges'
 if(to.params.fid&&!store?.memberships.some(row=>row.fid===to.params.fid))return '/fridges'
})

export default router
