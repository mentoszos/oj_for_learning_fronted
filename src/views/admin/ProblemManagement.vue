<template>
  <div class="problem-management">
    <div class="header">
      <h3>题目管理</h3>
      <a-button type="primary" @click="handleCreate">
        <template #icon><icon-plus /></template>
        新建题目
      </a-button>
    </div>

    <a-table
      :columns="columns"
      :data="problems"
      :loading="loading"
      :pagination="pagination"
      @page-change="handlePageChange"
      @page-size-change="handlePageSizeChange"
    >
      <template #tags="{ record }">
        <a-tag v-for="tag in record.tags" :key="tag" style="margin-right: 8px">
          {{ tag }}
        </a-tag>
      </template>
      <template #action="{ record }">
        <a-space>
          <a-button type="text" size="small" @click="handleEdit(record.id)">
            编辑
          </a-button>
          <a-button type="text" size="small" status="danger" @click="handleDelete(record.id)">
            删除
          </a-button>
        </a-space>
      </template>
    </a-table>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { IconPlus } from '@arco-design/web-vue/es/icon'
import { problemAdminApi, type Problem } from '@/utils/api'
import { Message } from '@arco-design/web-vue'

const router = useRouter()

const problems = ref<Problem[]>([])
const loading = ref(false)

const pagination = ref({
  current: 1,
  pageSize: 10,
  total: 0
})

const columns = [
  {
    title: 'ID',
    dataIndex: 'id',
    width: 80
  },
  {
    title: '标题',
    dataIndex: 'title',
    ellipsis: true
  },
  {
    title: '标签',
    slotName: 'tags'
  },
  {
    title: '提交数',
    dataIndex: 'submitNum',
    width: 100
  },
  {
    title: '通过数',
    dataIndex: 'acceptedNum',
    width: 100
  },
  {
    title: '通过率',
    width: 100,
    render: ({ record }: { record: Problem }) => {
      if (record.submitNum === 0) return '0%'
      return Math.round((record.acceptedNum / record.submitNum) * 100) + '%'
    }
  },
  {
    title: '操作',
    slotName: 'action',
    width: 150
  }
]

onMounted(() => {
  loadProblems()
})

const loadProblems = async () => {
  loading.value = true
  try {
    const res = await problemAdminApi.getProblemList({
      current: pagination.value.current,
      pageSize: pagination.value.pageSize
    })
    // 新的响应格式
    if (res.data && res.data.records) {
      // 转换为 Problem 格式
      problems.value = res.data.records.map((q: any) => ({
        id: q.id,
        title: q.title,
        content: q.content || '',
        tags: q.tags || [],
        submitNum: q.submitNum || 0,
        acceptedNum: q.acceptedNum || 0,
        judgeConfig: {
          timeLimit: 1000,
          memoryLimit: 256
        }
      }))
      pagination.value.total = res.data.total || 0
      pagination.value.current = res.data.currentPage || pagination.value.current
    } else if (Array.isArray(res.data)) {
      problems.value = res.data
      pagination.value.total = res.data.length
    } else {
      problems.value = []
      pagination.value.total = 0
    }
  } catch (error: any) {
    console.error('加载题目列表失败:', error)
    // 如果接口不存在，使用Mock数据
    if (error.response?.status === 404) {
      problems.value = []
      Message.warning('后端接口未实现，当前为Mock数据')
    }
  } finally {
    loading.value = false
  }
}

const handlePageChange = (page: number) => {
  pagination.value.current = page
  loadProblems()
}

const handlePageSizeChange = (pageSize: number) => {
  pagination.value.pageSize = pageSize
  pagination.value.current = 1
  loadProblems()
}

const handleCreate = () => {
  router.push({ name: 'AdminProblemCreate' })
}

const handleEdit = (id: number) => {
  router.push({ name: 'AdminProblemEdit', params: { id: String(id) } })
}

const handleDelete = async (id: number) => {
  const confirmed = confirm('确定要删除这道题目吗？')
  if (!confirmed) return

  try {
    await problemAdminApi.deleteProblem(id)
    Message.success('删除成功')
    loadProblems()
  } catch (error: any) {
    console.error('删除题目失败:', error)
    if (error.response?.status === 404) {
      Message.warning('后端接口未实现')
    } else {
      Message.error('删除失败')
    }
  }
}
</script>

<style scoped>
.problem-management {
  background: white;
  padding: 24px;
  border-radius: 4px;
}

.header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
}

.header h3 {
  margin: 0;
}
</style>

