<template>
  <div class="problem-edit">
    <div class="header">
      <h3>{{ isEdit ? '编辑题目' : '新建题目' }}</h3>
      <a-space>
        <a-button @click="handleCancel">取消</a-button>
        <a-button type="primary" :loading="saving" @click="handleSave">
          保存
        </a-button>
      </a-space>
    </div>

    <a-form :model="form" layout="vertical" class="form">
      <a-form-item label="题目标题" required>
        <a-input v-model="form.title" placeholder="请输入题目标题" />
      </a-form-item>

      <a-form-item label="题目内容（Markdown）" required>
        <a-textarea
          v-model="form.content"
          placeholder="请输入题目内容，支持Markdown格式"
          :auto-size="{ minRows: 10, maxRows: 20 }"
        />
      </a-form-item>

      <a-form-item label="标签">
        <a-select
          v-model="form.tags"
          mode="tags"
          placeholder="输入标签后按回车添加"
          :allow-clear="true"
        >
        </a-select>
      </a-form-item>

      <a-form-item label="测试用例">
        <!-- 编辑模式：显示测试用例列表（不包含输入输出） -->
        <div v-if="isEdit" class="test-cases-container">
          <a-spin :loading="loadingUsecases" style="width: 100%">
            <div v-if="!loadingUsecases && usecases.length === 0" class="test-cases">
              <div class="empty-tip">
                <a-empty description="当前没有测试用例，点击新增来创建首个用例" />
              </div>
              <div class="add-test-case-btn">
                <a-button type="dashed" @click="openAddUsecaseDialog" class="add-btn">
                  <template #icon><icon-plus /></template>
                  添加测试用例
                </a-button>
              </div>
            </div>
            <div v-else class="test-cases">
              <div
                v-for="usecase in usecases"
                :key="usecase.id"
                class="test-case-item"
                @click="openUsecaseDetail(usecase)"
              >
              <a-card :title="`测试用例 ${usecase.number || usecase.sortNum || usecase.id}`" size="small" hoverable>
                <template #extra>
                  <a-switch
                    :model-value="usecase.active"
                    :checked-value="true"
                    :unchecked-value="false"
                    size="small"
                    checked-text="启用"
                    unchecked-text="禁用"
                    @change="(val: string | number | boolean) => handleUsecaseActiveChange(usecase.id, val === true)"
                    @click.stop
                  />
                </template>
                <div class="usecase-info">
                  <div class="info-item">
                    <span class="label">时间限制:</span>
                    <span>{{ usecase.timeLimit || '-' }}ms</span>
                  </div>
                  <div class="info-item">
                    <span class="label">内存限制:</span>
                    <span>{{ usecase.memoryLimit || '-' }}MB</span>
                  </div>
                  <div class="info-item">
                    <span class="label">状态:</span>
                    <a-tag :color="usecase.active ? 'green' : 'red'">
                      {{ usecase.active ? '启用' : '禁用' }}
                    </a-tag>
                  </div>
                  <div class="info-item">
                    <span class="label">输入:</span>
                    <span class="text-muted">{{ usecase.input ? '已加载' : '未加载' }}</span>
                  </div>
                  <div class="info-item">
                    <span class="label">输出:</span>
                    <span class="text-muted">{{ usecase.output ? '已加载' : '未加载' }}</span>
                  </div>
                </div>
              </a-card>
              </div>
              <div class="add-test-case-btn">
                <a-button type="dashed" @click="openAddUsecaseDialog" class="add-btn">
                  <template #icon><icon-plus /></template>
                  添加测试用例
                </a-button>
              </div>
            </div>
          </a-spin>
        </div>
        
        <!-- 新建模式：直接编辑输入输出 -->
        <div v-else class="test-cases-container">
          <div class="test-cases">
            <div
              v-for="(testCase, index) in form.judgeCase"
              :key="index"
              class="test-case-item"
            >
              <a-card :title="`测试用例 ${index + 1}`" size="small">
                <template #extra>
                  <a-space>
                    <a-switch
                      v-model="testCase.active"
                      :checked-value="true"
                      :unchecked-value="false"
                      size="small"
                      checked-text="启用"
                      unchecked-text="禁用"
                    />
                    <a-button type="text" status="danger" size="small" @click="removeTestCase(index)">
                      删除
                    </a-button>
                  </a-space>
                </template>
                <a-row :gutter="8">
                  <a-col :span="12">
                    <a-form-item label="时间限制（毫秒）">
                      <a-input-number
                        v-model="testCase.timeLimit"
                        :min="1"
                        style="width: 100%"
                        placeholder="时间限制"
                      />
                    </a-form-item>
                  </a-col>
                  <a-col :span="12">
                    <a-form-item label="内存限制（MB）">
                      <a-input-number
                        v-model="testCase.memoryLimit"
                        :min="1"
                        style="width: 100%"
                        placeholder="内存限制"
                      />
                    </a-form-item>
                  </a-col>
                </a-row>
                <a-form-item label="输入">
                  <a-textarea
                    v-model="testCase.input"
                    placeholder="输入数据"
                    :auto-size="{ minRows: 3, maxRows: 6 }"
                  />
                </a-form-item>
                <a-form-item label="输出">
                  <a-textarea
                    v-model="testCase.output"
                    placeholder="期望输出"
                    :auto-size="{ minRows: 3, maxRows: 6 }"
                  />
                </a-form-item>
              </a-card>
            </div>
            <div class="add-test-case-btn">
              <a-button type="dashed" @click="addTestCase" class="add-btn">
                <template #icon><icon-plus /></template>
                添加测试用例
              </a-button>
            </div>
          </div>
        </div>
      </a-form-item>

    <!-- 测试用例详情弹窗 -->
    <a-modal
      v-model:visible="usecaseDetailVisible"
      :title="`测试用例 ${currentUsecase?.number || currentUsecase?.sortNum || currentUsecase?.id} 详情`"
      width="900px"
      :footer="true"
      @ok="handleSaveUsecase"
      @cancel="handleCancelUsecase"
    >
      <template #footer>
        <a-space>
          <a-button status="danger" @click="handleDeleteUsecase">
            删除
          </a-button>
          <a-button @click="handleCancelUsecase">取消</a-button>
          <a-button type="primary" :loading="savingUsecase" @click="handleSaveUsecase">
            保存
          </a-button>
        </a-space>
      </template>
      
      <div v-if="currentUsecase" class="usecase-detail">
        <a-descriptions :column="2" bordered>
          <a-descriptions-item label="编号">
            {{ currentUsecase.number || currentUsecase.sortNum || currentUsecase.id }}
          </a-descriptions-item>
          <a-descriptions-item label="状态">
            <a-switch
              v-model="currentUsecase.active"
              :checked-value="true"
              :unchecked-value="false"
              checked-text="启用"
              unchecked-text="禁用"
            />
          </a-descriptions-item>
          <a-descriptions-item label="时间限制">
            <a-input-number
              v-model="currentUsecase.timeLimit"
              :min="1"
              style="width: 120px"
              placeholder="时间限制"
            />
            <span style="margin-left: 8px">ms</span>
          </a-descriptions-item>
          <a-descriptions-item label="内存限制">
            <a-input-number
              v-model="currentUsecase.memoryLimit"
              :min="1"
              style="width: 120px"
              placeholder="内存限制"
            />
            <span style="margin-left: 8px">MB</span>
          </a-descriptions-item>
        </a-descriptions>

          <a-form-item label="输入">
            <div class="section-header">
              <span></span>
              <a-space>
                <a-button
                  v-if="!currentUsecase.input"
                  type="primary"
                  size="small"
                  :loading="loadingInput"
                  @click="loadUsecaseInput"
                >
                  加载输入
                </a-button>
                <a-button
                  v-if="currentUsecase.input"
                  type="text"
                  size="small"
                  @click="currentUsecase.input = ''"
                >
                  清除
                </a-button>
              </a-space>
            </div>
            <a-textarea
              v-if="currentUsecase.input !== undefined && currentUsecase.input !== null"
              v-model="currentUsecase.input"
              :auto-size="{ minRows: 5, maxRows: 15 }"
              placeholder="输入数据"
              class="usecase-textarea"
            />
            <div v-else class="empty-placeholder">
              点击"加载输入"按钮查看输入内容
            </div>
          </a-form-item>

          <a-form-item label="输出">
            <div class="section-header">
              <span></span>
              <a-space>
                <a-button
                  v-if="!currentUsecase.output"
                  type="primary"
                  size="small"
                  :loading="loadingOutput"
                  @click="loadUsecaseOutput"
                >
                  加载输出
                </a-button>
                <a-button
                  v-if="currentUsecase.output"
                  type="text"
                  size="small"
                  @click="currentUsecase.output = ''"
                >
                  清除
                </a-button>
              </a-space>
            </div>
            <a-textarea
              v-if="currentUsecase.output !== undefined && currentUsecase.output !== null"
              v-model="currentUsecase.output"
              :auto-size="{ minRows: 5, maxRows: 15 }"
              placeholder="期望输出"
              class="usecase-textarea"
            />
            <div v-else class="empty-placeholder">
              点击"加载输出"按钮查看输出内容
            </div>
          </a-form-item>
        </div>

    </a-modal>

    <!-- 新增测试用例弹窗 -->
    <a-modal
      v-model:visible="addUsecaseVisible"
      title="新增测试用例"
      width="800px"
      :footer="true"
      @ok="handleAddUsecase"
      @cancel="handleCancelAddUsecase"
    >
      <template #footer>
        <a-space>
          <a-button @click="handleCancelAddUsecase">取消</a-button>
          <a-button type="primary" :loading="savingUsecase" @click="handleAddUsecase">
            保存
          </a-button>
        </a-space>
      </template>
      
      <div class="usecase-detail">
        <a-form :model="newUsecase" layout="vertical">
          <a-row :gutter="16">
            <a-col :span="12">
              <a-form-item label="状态">
                <a-switch
                  v-model="newUsecase.active"
                  :checked-value="true"
                  :unchecked-value="false"
                  checked-text="启用"
                  unchecked-text="禁用"
                />
              </a-form-item>
            </a-col>
          </a-row>
          
          <a-row :gutter="16">
            <a-col :span="12">
              <a-form-item label="时间限制（毫秒）">
                <a-input-number
                  v-model="newUsecase.timeLimit"
                  :min="1"
                  style="width: 100%"
                  placeholder="时间限制"
                />
              </a-form-item>
            </a-col>
            <a-col :span="12">
              <a-form-item label="内存限制（MB）">
                <a-input-number
                  v-model="newUsecase.memoryLimit"
                  :min="1"
                  style="width: 100%"
                  placeholder="内存限制"
                />
              </a-form-item>
            </a-col>
          </a-row>

          <a-form-item label="输入" required>
            <a-textarea
              v-model="newUsecase.input"
              :auto-size="{ minRows: 5, maxRows: 15 }"
              placeholder="输入数据"
              class="usecase-textarea"
            />
          </a-form-item>

          <a-form-item label="输出" required>
            <a-textarea
              v-model="newUsecase.output"
              :auto-size="{ minRows: 5, maxRows: 15 }"
              placeholder="期望输出"
              class="usecase-textarea"
            />
          </a-form-item>
        </a-form>
      </div>
    </a-modal>
    </a-form>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { IconPlus } from '@arco-design/web-vue/es/icon'
import { problemAdminApi, usecaseApi, type ProblemCreateRequest, type UsecaseVO, type QuestionModifyRequest } from '@/utils/api'
import { Message, Modal } from '@arco-design/web-vue'
import api from '@/utils/api'

const router = useRouter()
const route = useRoute()

const problemId = computed(() => {
  return route.params.id ? Number(route.params.id) : null
})

const isEdit = computed(() => !!problemId.value)

const saving = ref(false)

const form = ref<ProblemCreateRequest>({
  title: '',
  content: '',
  tags: [],
  judgeConfig: {
    timeLimit: 1000,
    memoryLimit: 256
  },
  judgeCase: [
    {
      input: '',
      output: '',
      active: true
    }
  ]
})

// 编辑模式下的测试用例列表（不包含输入输出）
const usecases = ref<UsecaseVO[]>([])
const loadingUsecases = ref(false)

// 测试用例详情弹窗
const usecaseDetailVisible = ref(false)
const currentUsecase = ref<UsecaseVO | null>(null)
const originalUsecase = ref<UsecaseVO | null>(null) // 保存原始数据用于取消
const loadingInput = ref(false)
const loadingOutput = ref(false)
const savingUsecase = ref(false)

// 新增测试用例弹窗
const addUsecaseVisible = ref(false)
const newUsecase = ref<{
  input: string
  output: string
  active: boolean
  timeLimit?: number
  memoryLimit?: number
}>({
  input: '',
  output: '',
  active: true,
  timeLimit: 1000,
  memoryLimit: 256
})

onMounted(async () => {
  if (isEdit.value && problemId.value) {
    await loadProblem(problemId.value)
    await loadUsecases(problemId.value)
  }
})

const loadProblem = async (id: number) => {
  try {
    const res = await problemAdminApi.getProblemDetail(id)
    const problem = res.data
    
    form.value.title = problem.title
    form.value.content = problem.content
    form.value.tags = problem.tags || []
    // judgeConfig 保留用于兼容，但实际时间限制和内存限制在测试用例级别
    form.value.judgeConfig = {
      timeLimit: 1000,
      memoryLimit: 256
    }
  } catch (error: any) {
    console.error('加载题目失败:', error)
    if (error.response?.status === 404) {
      Message.warning('后端接口未实现，当前为Mock数据')
    }
  }
}

// 加载测试用例列表（不包含输入输出）
const loadUsecases = async (questionId: number) => {
  loadingUsecases.value = true
  try {
    const res = await usecaseApi.getUsecasePage({
      questionId,
      currentPage: 1,
      pageSize: 100 // 加载所有测试用例
    })
    if (res.data && res.data.records) {
      // 处理嵌套数组结构（根据接口文档，records 可能是二维数组）
      const records = res.data.records
      if (Array.isArray(records)) {
        if (records.length > 0 && Array.isArray(records[0])) {
          // 二维数组，取第一层
          usecases.value = (records as UsecaseVO[][])[0] || []
        } else {
          // 一维数组
          usecases.value = records as UsecaseVO[]
        }
      } else {
        usecases.value = []
      }
    } else {
      usecases.value = []
    }
  } catch (error: any) {
    console.error('加载测试用例列表失败:', error)
    Message.error('加载测试用例列表失败')
    usecases.value = []
  } finally {
    loadingUsecases.value = false
  }
}

// 打开测试用例详情
const openUsecaseDetail = (usecase: UsecaseVO) => {
  currentUsecase.value = { ...usecase }
  originalUsecase.value = { ...usecase } // 保存原始数据
  usecaseDetailVisible.value = true
}

// 加载测试用例输入
const loadUsecaseInput = async () => {
  if (!currentUsecase.value) return
  
  loadingInput.value = true
  try {
    const res = await usecaseApi.getUsecaseInput(currentUsecase.value.id)
    if (currentUsecase.value) {
      currentUsecase.value.input = res.data
    }
  } catch (error: any) {
    console.error('加载输入失败:', error)
    Message.error('加载输入失败')
  } finally {
    loadingInput.value = false
  }
}

// 加载测试用例输出
const loadUsecaseOutput = async () => {
  if (!currentUsecase.value) return
  
  loadingOutput.value = true
  try {
    const res = await usecaseApi.getUsecaseOutput(currentUsecase.value.id)
    if (currentUsecase.value) {
      currentUsecase.value.output = res.data
    }
  } catch (error: any) {
    console.error('加载输出失败:', error)
    Message.error('加载输出失败')
  } finally {
    loadingOutput.value = false
  }
}

// 修改测试用例启用状态
const handleUsecaseActiveChange = async (id: number, active: boolean) => {
  if (!problemId.value) return
  
  const usecase = usecases.value.find(u => u.id === id)
  if (!usecase) return
  
  try {
    const requestData: QuestionModifyRequest = {
      id: problemId.value,
      title: form.value.title,
      content: form.value.content,
      tags: form.value.tags,
      usecaseModifyRequestList: [{
        id: id,
        active: active
      }]
    }
    
    await api.put('/questions', requestData)
    
    // 更新本地状态
    usecase.active = active
    Message.success(`测试用例已${active ? '启用' : '禁用'}`)
  } catch (error: any) {
    console.error('更新测试用例状态失败:', error)
    Message.error('更新失败：' + (error.response?.data?.message || error.message))
    // 恢复原状态
    usecase.active = !active
  }
}

// 保存测试用例修改
const handleSaveUsecase = async () => {
  if (!currentUsecase.value || !problemId.value) return
  
  savingUsecase.value = true
  try {
    // 通过题目更新接口来更新测试用例
    // 需要加载所有测试用例的输入输出，但为了性能，我们只更新当前修改的测试用例
    // 注意：根据后端接口，可能需要传递所有测试用例，这里简化处理
    const usecasePayload: any = {
      id: currentUsecase.value.id,
      active: currentUsecase.value.active,
      timeLimit: currentUsecase.value.timeLimit,
      memoryLimit: currentUsecase.value.memoryLimit
    }
    if (currentUsecase.value.input !== undefined && currentUsecase.value.input !== null) {
      usecasePayload.input = currentUsecase.value.input
    }
    if (currentUsecase.value.output !== undefined && currentUsecase.value.output !== null) {
      usecasePayload.output = currentUsecase.value.output
    }

    const requestData: QuestionModifyRequest = {
      id: problemId.value,
      title: form.value.title,
      content: form.value.content,
      tags: form.value.tags,
      usecaseModifyRequestList: [usecasePayload]
    }
    
    // 直接调用更新接口
    await api.put('/questions', requestData)
    
    // 更新本地列表
    const index = usecases.value.findIndex(u => u.id === currentUsecase.value!.id)
    if (index !== -1) {
      usecases.value[index] = {
        ...usecases.value[index],
        timeLimit: currentUsecase.value.timeLimit,
        memoryLimit: currentUsecase.value.memoryLimit,
        active: currentUsecase.value.active,
        // 如果加载过输入输出，则同步更新本地
        ...(currentUsecase.value.input !== undefined ? { input: currentUsecase.value.input } : {}),
        ...(currentUsecase.value.output !== undefined ? { output: currentUsecase.value.output } : {})
      }
    }
    
    Message.success('保存成功')
    usecaseDetailVisible.value = false
  } catch (error: any) {
    console.error('保存测试用例失败:', error)
    Message.error('保存失败：' + (error.response?.data?.message || error.message))
  } finally {
    savingUsecase.value = false
  }
}

// 取消编辑测试用例
const handleCancelUsecase = () => {
  if (originalUsecase.value) {
    currentUsecase.value = { ...originalUsecase.value }
  }
  usecaseDetailVisible.value = false
}

// 删除测试用例
const handleDeleteUsecase = async () => {
  if (!currentUsecase.value) return
  
  Modal.confirm({
    title: '确认删除',
    content: '确定要删除这个测试用例吗？此操作不可恢复。',
    onOk: async () => {
      try {
        await usecaseApi.deleteUsecases([currentUsecase.value!.id])
        Message.success('删除成功')
        
        // 从列表中移除
        usecases.value = usecases.value.filter(u => u.id !== currentUsecase.value!.id)
        
        usecaseDetailVisible.value = false
      } catch (error: any) {
        console.error('删除测试用例失败:', error)
        Message.error('删除失败：' + (error.response?.data?.message || error.message))
      }
    }
  })
}

const addTestCase = () => {
  form.value.judgeCase.push({
    input: '',
    output: '',
    active: true,
    timeLimit: 1000,
    memoryLimit: 256
  })
}

// 打开新增测试用例弹窗
const openAddUsecaseDialog = () => {
  newUsecase.value = {
    input: '',
    output: '',
    active: true,
    timeLimit: 1000,
    memoryLimit: 256
  }
  addUsecaseVisible.value = true
}

// 取消新增测试用例
const handleCancelAddUsecase = () => {
  addUsecaseVisible.value = false
  newUsecase.value = {
    input: '',
    output: '',
    active: true,
    timeLimit: 1000,
    memoryLimit: 256
  }
}

// 保存新增测试用例
const handleAddUsecase = async () => {
  if (!newUsecase.value.input.trim() || !newUsecase.value.output.trim()) {
    Message.warning('请输入输入和输出内容')
    return
  }
  
  if (!problemId.value) return
  
  savingUsecase.value = true
  try {
    // 调用批量新增测试用例接口
    await usecaseApi.addBatchUsecase([{
      questionId: problemId.value,
      input: newUsecase.value.input,
      output: newUsecase.value.output,
      active: newUsecase.value.active,
      timeLimit: newUsecase.value.timeLimit || 1000,
      memoryLimit: newUsecase.value.memoryLimit || 256
    }])
    
    Message.success('添加成功')
    addUsecaseVisible.value = false
    
    // 重新加载测试用例列表
    await loadUsecases(problemId.value)
  } catch (error: any) {
    console.error('添加测试用例失败:', error)
    Message.error('添加失败：' + (error.response?.data?.message || error.message))
  } finally {
    savingUsecase.value = false
  }
}

const removeTestCase = (index: number) => {
  if (form.value.judgeCase.length > 1) {
    form.value.judgeCase.splice(index, 1)
  } else {
    Message.warning('至少需要保留一个测试用例')
  }
}

const handleSave = async () => {
  // 表单验证
  if (!form.value.title.trim()) {
    Message.error('请输入题目标题')
    return
  }
  
  if (!form.value.content.trim()) {
    Message.error('请输入题目内容')
    return
  }
  
  // 新建模式下才需要验证测试用例
  if (!isEdit.value) {
    if (form.value.judgeCase.length === 0 || 
        form.value.judgeCase.some(tc => !tc.input.trim() || !tc.output.trim())) {
      Message.error('请完善测试用例')
      return
    }
  }

  saving.value = true
  try {
    if (isEdit.value && problemId.value) {
      await problemAdminApi.updateProblem(problemId.value, form.value)
      Message.success('更新成功')
    } else {
      await problemAdminApi.createProblem(form.value)
      Message.success('创建成功')
    }
    
    // 返回列表页
    router.push({ name: 'AdminProblems' })
  } catch (error: any) {
    console.error('保存失败:', error)
    if (error.response?.status === 404) {
      Message.warning('后端接口未实现')
    } else {
      Message.error('保存失败：' + (error.response?.data?.message || error.message))
    }
  } finally {
    saving.value = false
  }
}

const handleCancel = () => {
  router.push({ name: 'AdminProblems' })
}
</script>

<style scoped>
.problem-edit {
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

.form {
  max-width: 1200px;
}

.test-cases-container {
  width: 100%;
  overflow-x: auto;
  padding-bottom: 8px;
  /* 自定义滚动条样式 */
  scrollbar-width: thin;
  scrollbar-color: #d4d4d4 #f5f5f5;
}

.test-cases-container::-webkit-scrollbar {
  height: 8px;
}

.test-cases-container::-webkit-scrollbar-track {
  background: #f5f5f5;
  border-radius: 4px;
}

.test-cases-container::-webkit-scrollbar-thumb {
  background: #d4d4d4;
  border-radius: 4px;
}

.test-cases-container::-webkit-scrollbar-thumb:hover {
  background: #bfbfbf;
}

.test-cases {
  display: flex;
  flex-direction: row;
  gap: 16px;
  align-items: flex-start;
  min-width: min-content;
}

.test-case-item {
  flex-shrink: 0;
  width: 320px;
  min-width: 280px;
  cursor: pointer;
  transition: transform 0.2s;
}

.test-case-item:hover {
  transform: translateY(-2px);
}

.usecase-info {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.info-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13px;
}

.info-item .label {
  color: #666;
  font-weight: 500;
}

.text-muted {
  color: #999;
  font-style: italic;
}

.usecase-detail {
  padding: 16px 0;
}

.usecase-content {
  margin-top: 24px;
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.content-section {
  border: 1px solid #e5e5e5;
  border-radius: 4px;
  padding: 16px;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
  font-weight: 500;
  font-size: 14px;
}

.usecase-textarea {
  font-family: 'Courier New', monospace;
  font-size: 13px;
}

.empty-placeholder {
  padding: 40px;
  text-align: center;
  color: #999;
  background: #f5f5f5;
  border-radius: 4px;
  border: 1px dashed #d9d9d9;
}

.empty-tip {
  padding: 40px;
  text-align: center;
}

.add-test-case-btn {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 200px;
  min-width: 200px;
}

.add-btn {
  width: 100%;
  height: 100%;
  min-height: 200px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border-style: dashed;
  border-width: 2px;
  transition: all 0.2s;
}

.add-btn:hover {
  border-color: var(--color-primary);
  color: var(--color-primary);
}
</style>
