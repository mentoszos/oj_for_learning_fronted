<template>
  <div class="admin-layout">
    <a-layout>
      <a-layout-header class="header">
        <div class="header-content">
          <div class="left">
            <a-button type="text" @click="$router.push('/')" style="color: white">
              <template #icon><icon-arrow-left /></template>
              返回首页
            </a-button>
            <h2>管理后台</h2>
          </div>
          <div class="right">
            <a-dropdown trigger="hover">
              <span style="color: white; margin-right: 16px; cursor: pointer">
                {{ userStore.user?.username || '未登录' }}
              </span>
              <template #content>
                <a-doption @click="handleLogout">退出登录</a-doption>
              </template>
            </a-dropdown>
          </div>
        </div>
      </a-layout-header>
      <a-layout>
        <a-layout-sider :width="200" class="sider">
          <a-menu
            :selected-keys="[selectedKey]"
            @menu-item-click="handleMenuClick"
          >
            <a-menu-item v-for="item in menuItems" :key="item.name as string">
                <template #icon><icon-list /></template>
                {{ item.meta?.title || item.name }}
            </a-menu-item>
          </a-menu>
        </a-layout-sider>
        <a-layout-content class="content">
          <router-view />
        </a-layout-content>
      </a-layout>
    </a-layout>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { IconList, IconArrowLeft } from '@arco-design/web-vue/es/icon'
import { useUserStore } from '@/stores/user'

const router = useRouter()
const route = useRoute()
const userStore = useUserStore()

// 获取当前路由下的子路由作为菜单
const menuItems = computed(() => {
  const adminRoute = router.getRoutes().find(r => r.name === 'Admin')
  if (adminRoute && adminRoute.children) {
    return adminRoute.children.filter(item => !item.meta?.hidden)
  }
  return []
})

const selectedKey = computed(() => {
  return route.name as string
})

const handleMenuClick = (key: string) => {
  router.push({ name: key })
}

const handleLogout = () => {
    userStore.logout()
    router.push('/login')
}
</script>


<style scoped>
.admin-layout {
  width: 100%;
  height: 100vh;
}

.header {
  background: #1e1e1e;
  color: white;
  padding: 0 24px;
}

.header-content {
  display: flex;
  justify-content: space-between;
  align-items: center;
  height: 64px;
}

.header-content .left {
  display: flex;
  align-items: center;
  gap: 16px;
}

.header-content h2 {
  margin: 0;
  color: white;
}

.sider {
  background: white;
  border-right: 1px solid #e5e5e5;
}

.content {
  padding: 24px;
  background: #f5f5f5;
  overflow-y: auto;
}
</style>

