import { defineStore } from 'pinia'
import { ref } from 'vue'
import { authApi } from '@/utils/api'

export interface User {
  id: number
  username: string
  roles: string[]
}

export const useUserStore = defineStore('user', () => {
  const user = ref<User | null>(null)
  const token = ref<string>(localStorage.getItem('token') || '')
  const permissions = ref<string[]>([])

  const setUser = (userData: User) => {
    user.value = userData
  }

  const setToken = (tokenStr: string) => {
    token.value = tokenStr
    localStorage.setItem('token', tokenStr)
  }

  const setPermissions = (perms: string[]) => {
    permissions.value = perms
  }

  const login = async (loginForm: any) => {
    try {
      // 真实调用
      const res = await authApi.login(loginForm)
      // api.ts 的拦截器处理返回的是 { ...response, data: response.data.data }
      // 所以真实的业务数据在 res.data 中
      const data = res.data

      // 兼容后端返回：可能是直接的 token 字符串
      if (typeof data === 'string') {
        setToken(data)
        // 登录只拿到 token，需要获取用户信息
        await getInfo()
      } else {
        // 如果登录也返回了详情（可选兼容）
        // 假设结构类似 UserInfoDTO 但带 token
        const { token, id, username, roles, perms } = data
        if (token) setToken(token)
        if (id && username) {
          setUser({ id, username, roles: roles || [] })
        }
        if (perms) setPermissions(perms)
      }

      return true
    } catch (error) {
      console.error('Login failed:', error)
      return false
    }
  }

  const logout = () => {
    user.value = null
    token.value = ''
    permissions.value = []
    localStorage.removeItem('token')
  }

  const getInfo = async () => {
    try {
      const res = await authApi.getInfo()
      // 同理，业务数据 in res.data
      // 后端返回 UserInfoDTO: { id, username, roles, perms }
      const data = res.data

      const userObj: User = {
        id: data.id,
        username: data.username,
        roles: data.roles || []
      }

      setUser(userObj)
      // 后端字段为 perms
      setPermissions(data.perms || [])

      return data
    } catch (error) {
      console.error('Get Info failed:', error)
      logout()
      return null
    }
  }

  return {
    user,
    token,
    permissions,
    setUser,
    setToken,
    setPermissions,
    login,
    logout,
    getInfo
  }
})

