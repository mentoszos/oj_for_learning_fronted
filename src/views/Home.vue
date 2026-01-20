<template>
  <div class="home-container">
    <a-layout>
      <a-layout-header class="header">
        <div class="header-content">
          <h1>CodeCollab OJ</h1>
          <span class="subtitle">在线实时协作评测系统</span>
          <a-space>
            <a-button type="primary" @click="$router.push('/admin/problems')">
              管理后台
            </a-button>
          </a-space>
        </div>
      </a-layout-header>
      <a-layout-content class="content">
        <div class="problem-list">
          <a-card
            v-for="problem in problems"
            :key="problem.id"
            class="problem-card"
            hoverable
            @click="goToProblem(problem.id)"
          >
            <template #title>
              <div class="problem-title">
                <span>{{ problem.title }}</span>
                <a-tag v-for="tag in problem.tags" :key="tag" color="blue">{{ tag }}</a-tag>
              </div>
            </template>
            <div class="problem-stats">
              <span>提交数: {{ problem.submitNum }}</span>
              <span>通过数: {{ problem.acceptedNum }}</span>
              <span>通过率: {{ getAcceptRate(problem) }}%</span>
            </div>
          </a-card>
        </div>
      </a-layout-content>
    </a-layout>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { problemApi, type QuestionVO } from '@/utils/api'

const router = useRouter()

interface Problem {
  id: number
  title: string
  tags: string[]
  submitNum: number
  acceptedNum: number
}

const problems = ref<Problem[]>([])

// Mock数据作为后备
const mockProblems = [
  {
    id: 1,
    title: '两数之和',
    tags: ['数组', '哈希表'],
    submitNum: 1200,
    acceptedNum: 856
  },
  {
    id: 2,
    title: '最长回文子串',
    tags: ['字符串', '动态规划'],
    submitNum: 890,
    acceptedNum: 423
  },
  {
    id: 3,
    title: '合并两个有序链表',
    tags: ['链表', '递归'],
    submitNum: 1500,
    acceptedNum: 1200
  }
]

onMounted(async () => {
  try {
    const res = await problemApi.getProblemList({
      current: 1,
      pageSize: 20
    })
    if (res.data && res.data.records) {
      problems.value = res.data.records.map((q: QuestionVO) => ({
        id: q.id,
        title: q.title,
        tags: q.tags || [],
        submitNum: q.submitNum || 0,
        acceptedNum: q.acceptedNum || 0
      }))
    } else {
      // 如果接口失败，使用Mock数据
      problems.value = mockProblems
    }
  } catch (error) {
    console.error('加载题目列表失败，使用Mock数据:', error)
    problems.value = mockProblems
  }
})

const getAcceptRate = (problem: Problem) => {
  if (problem.submitNum === 0) return 0
  return Math.round((problem.acceptedNum / problem.submitNum) * 100)
}

const goToProblem = (id: number) => {
  router.push(`/problem/${id}`)
}
</script>

<style scoped>
.home-container {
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
  align-items: center;
  gap: 16px;
  height: 64px;
}

.header-content h1 {
  margin: 0;
  font-size: 24px;
}

.subtitle {
  color: #999;
  font-size: 14px;
}

.content {
  padding: 24px;
  background: #f5f5f5;
  overflow-y: auto;
}

.problem-list {
  max-width: 1200px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.problem-card {
  cursor: pointer;
}

.problem-title {
  display: flex;
  align-items: center;
  gap: 12px;
}

.problem-stats {
  display: flex;
  gap: 24px;
  color: #666;
  font-size: 14px;
}
</style>

