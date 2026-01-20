import { createRouter, createWebHistory } from 'vue-router'
import type { RouteRecordRaw } from 'vue-router'
import { useUserStore } from '@/stores/user'
import { Message } from '@arco-design/web-vue'

// 静态路由
export const constantRoutes: RouteRecordRaw[] = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/views/Login.vue'),
    meta: { hidden: true }
  },
  {
    path: '/',
    name: 'Home',
    component: () => import('@/views/Home.vue'),
    meta: { title: '首页' }
  },
  {
    path: '/problem/:id',
    name: 'Problem',
    component: () => import('@/views/Problem.vue'),
    meta: { hidden: true }
  },
  {
    path: '/room/:roomId',
    name: 'Room',
    component: () => import('@/views/CollaborationRoom.vue'),
    meta: { hidden: true }
  },
  {
    path: '/admin',
    name: 'Admin',
    component: () => import('@/views/admin/AdminLayout.vue'),
    meta: { title: '管理后台', requiresAuth: true },
    children: [
      {
        path: 'problems',
        name: 'AdminProblems',
        component: () => import('@/views/admin/ProblemManagement.vue'),
        meta: { title: '题目管理' }
      },
      {
        path: 'problem/create',
        name: 'AdminProblemCreate',
        component: () => import('@/views/admin/ProblemEdit.vue'),
        meta: { title: '创建题目', hidden: true }
      },
      {
        path: 'problem/edit/:id',
        name: 'AdminProblemEdit',
        component: () => import('@/views/admin/ProblemEdit.vue'),
        meta: { title: '编辑题目', hidden: true }
      }
    ]
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes: constantRoutes
})

// 路由守卫
const whiteList = ['/login']

router.beforeEach(async (to, from, next) => {
  const userStore = useUserStore()
  const token = userStore.token || localStorage.getItem('token')

  if (token) {
    if (to.path === '/login') {
      next({ path: '/' })
    } else {
      // 简单判断: 如果有 token 但没有用户信息，尝试获取一下，确保 Store 里有数据
      if (!userStore.user) {
        try {
          await userStore.getInfo()
        } catch (error) {
          userStore.logout()
          Message.error('验证失败，请重新登录')
          next(`/login?redirect=${to.path}`)
          return
        }
      }
      next()
    }
  } else {
    if (whiteList.indexOf(to.path) !== -1) {
      next()
    } else {
      next(`/login?redirect=${to.path}`)
    }
  }
})

export default router
