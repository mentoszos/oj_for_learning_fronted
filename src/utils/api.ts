import axios from 'axios'

const api = axios.create({
  baseURL: 'http://localhost:8802/api',
  timeout: 10000
})

// request 拦截器
api.interceptors.request.use(
  config => {
    const token = localStorage.getItem('token')
    if (token) {
      config.headers['Authorization'] = token
    }
    return config
  },
  error => {
    return Promise.reject(error)
  }
)

// response 拦截器
api.interceptors.response.use(
  response => {
    return response
  },
  error => {
    if (error.response) {
      switch (error.response.status) {
        case 401:
          // 调试：打印具体的鉴权失败信息
          console.error('鉴权失败(401):', error.response.data)
          // 清除 Token 并跳转登录页
          localStorage.removeItem('token')
          window.location.href = '/login'
          break
        case 403:
          alert('权限不足')
          break
      }
    }
    return Promise.reject(error)
  }
)

// 基础响应类型
export interface BaseResponse<T = any> {
  code: number
  message: string
  data: T
}

// 题目信息（用于题目列表和详情）
export interface QuestionVO {
  id: number
  title: string
  tags: string[]
  submitNum: number
  acceptedNum: number
  usecaseCount: number
  content: string
}

// 题目详细信息（用于题目内容查询）
export interface QuestionInfo {
  id: number
  questionId: number
  content: string
  createTime: string
  updateTime: string
}

// 兼容旧的 Problem 接口
export interface Problem {
  id: number
  title: string
  content: string
  tags: string[]
  submitNum: number
  acceptedNum: number
  judgeConfig: {
    timeLimit: number
    memoryLimit: number
  }
}

// 判题结果
export type SubmitStatus = 'ACCEPTED' | 'WA' | 'TLE' | 'MLE' | 'RE' | 'CE' | 'OLE'

export interface CheckPoint {
  accepted: boolean
  memory: number
  time: number
  submitStatus?: SubmitStatus
}

// 运行代码响应（调试接口）
export interface DebugVO {
  outputText: string
  submitStatus?: SubmitStatus
  errMsg?: string
  memory?: number
  time?: number
}

// 运行代码响应（旧接口，保留兼容）
export interface ExecuteMessage {
  exitCode: number
  output: string
  errMessage: string
  time: number
  memory: number
  wallTimeout: boolean
}

export interface ExecuteCodeResponse {
  executeMessages: ExecuteMessage[]
  submitStatus?: SubmitStatus
  errMsg?: string
}

export interface JudgeInfo {
  checkPoints: CheckPoint[]
  totalPass: number
  total: number
}

export interface SubmitResultVO {
  id?: number
  status: number // 0-待判题, 1-判题中, 2-成功, 3-失败
  judgeInfo?: JudgeInfo
  sumbitCode: string
  codeLanguage: string
  submitStatus?: SubmitStatus
  errMsg?: string
}

// 兼容旧的 SubmitResult 接口
export interface SubmitResult {
  id?: number
  status: number // 0-待判题, 1-判题中, 2-成功, 3-失败
  submitStatus?: SubmitStatus
  errMsg?: string
  judgeInfo?: {
    time: number
    memory: number
    message: string
    checkPoints?: CheckPoint[]
    totalPass?: number
    total?: number
  }
}

// 分页响应
export interface PageVO<T> {
  records: T[]
  currentPage: number
  pageSize: number
  total: number
  totalPages: number
}

export const problemApi = {
  // 根据id查询题目（返回 QuestionVO）
  getProblem: (id: number) =>
    api.get<BaseResponse<QuestionVO>>(`/questions/${id}`).then(res => ({
      ...res,
      data: res.data.data
    })),

  // 查询题目内容（返回 QuestionInfo）
  getProblemInfo: (questionId: number) =>
    api.get<BaseResponse<QuestionInfo>>(`/questions/info/${questionId}`).then(res => ({
      ...res,
      data: res.data.data
    })),

  // 提交代码
  submitCode: (problemId: number, code: string, language: string) =>
    api.post<BaseResponse<SubmitResultVO>>('/submission/submit', {
      questionId: problemId,
      code,
      submitLanguageType: language
    }).then(res => ({
      ...res,
      data: res.data.data
    })),

  // 运行代码（调试用）
  debugCode: (questionId: number, code: string, language: string, input: string) =>
    api.post<BaseResponse<DebugVO>>('/submission/debug', {
      questionId,
      code,
      submitLanguageType: language,
      input: input || ''
    }).then(res => ({
      ...res,
      data: res.data.data
    })),

  // 查询提交记录（需要 questionId 和 userId）
  getSubmitResult: (questionId: number, userId: number) =>
    api.get<BaseResponse<SubmitResultVO>>('/submission/newest', {
      params: { questionId, userId }
    }).then(res => ({
      ...res,
      data: res.data.data
    })),

  // 根据id查询提交记录
  getSubmitStatusById: (submitId: number) =>
    api.get<BaseResponse<SubmitResultVO>>(`/submission/${submitId}`).then(res => ({
      ...res,
      data: res.data.data
    })),

  // 分页查询题目列表
  getProblemList: (params: {
    title?: string
    tags?: string[]
    current?: number
    pageSize?: number
  }) =>
    api.get<BaseResponse<PageVO<QuestionVO>>>('/questions/page', { params }).then(res => ({
      ...res,
      data: res.data.data
    }))
}

export const aiApi = {
  getDiagnosis: (problemId: number, code: string, error: string) =>
    api.post<BaseResponse<string>>('/ai/diagnosis', { problemId, code, error }).then(res => ({
      ...res,
      data: res.data.data
    }))
}

// 题目管理接口（管理员/教师）
export interface QuestionUsecaseAddRequest {
  input: string
  output: string
  questionId?: number
  timeLimit?: number
  memoryLimit?: number
  active?: boolean
}

export interface QuestionAddRequest {
  title: string
  content: string
  tags: string[]
  timeLimit: number
  memoryLimit: number
  usecases: QuestionUsecaseAddRequest[]
}

export interface QuestionUsecaseModifyRequest {
  id?: number
  input?: string
  output?: string
  active?: boolean
  timeLimit?: number
  memoryLimit?: number
}

export interface QuestionModifyRequest {
  id: number
  title: string
  content: string
  tags: string[]
  usecaseModifyRequestList: QuestionUsecaseModifyRequest[]
}

// 兼容旧的接口
export interface ProblemCreateRequest {
  title: string
  content: string
  tags: string[]
  judgeConfig: {
    timeLimit: number
    memoryLimit: number
  }
  judgeCase: Array<{
    input: string
    output: string
    active?: boolean
    timeLimit?: number
    memoryLimit?: number
  }>
}

export interface ProblemUpdateRequest extends ProblemCreateRequest {
  id: number
}

export interface ProblemListResponse {
  records: Problem[]
  total: number
  current: number
  pageSize: number
}

// 测试用例相关接口
export interface UsecaseVO {
  id: number
  questionId: number
  sortNum?: number
  number?: number
  input?: string
  output?: string
  active: boolean
  timeLimit?: number
  memoryLimit?: number
}

export interface QuestionUsecaseQueryRequest {
  questionId: number
  currentPage?: number
  pageSize?: number
}

// 测试用例分页响应（特殊结构：records 可能是二维数组）
export interface UsecasePageVO {
  records: UsecaseVO[][] | UsecaseVO[]
  currentPage: number
  pageSize: number
  total: number
  totalPages: number
}

export const usecaseApi = {
  // 分页查询测试用例（不包含输入输出）
  getUsecasePage: (params: QuestionUsecaseQueryRequest) =>
    api.post<BaseResponse<UsecasePageVO>>('/questions/usecase/page', params).then(res => ({
      ...res,
      data: res.data.data
    })),

  // 查询测试用例的输入
  getUsecaseInput: (id: number) =>
    api.get<BaseResponse<string>>('/questions/usecase/input', {
      params: { id }
    }).then(res => ({
      ...res,
      data: res.data.data
    })),

  // 查询测试用例的输出
  getUsecaseOutput: (id: number) =>
    api.get<BaseResponse<string>>('/questions/usecase/output', {
      params: { id }
    }).then(res => ({
      ...res,
      data: res.data.data
    })),

  // 批量删除测试用例
  deleteUsecases: (ids: number[]) =>
    api.post<BaseResponse>('/questions/usecase/batch', {
      ids
    }).then(res => ({
      ...res,
      data: res.data.data
    })),

  // 批量新增测试用例
  addBatchUsecase: (usecases: QuestionUsecaseAddRequest[]) =>
    api.post<BaseResponse>('/questions/usecase', usecases).then(res => ({
      ...res,
      data: res.data.data
    }))
}

export const problemAdminApi = {
  // 获取题目列表（分页查询）
  getProblemList: (params: {
    current?: number
    pageSize?: number
    title?: string
    tags?: string[]
  }) => {
    const queryParams = {
      current: params.current || 1,
      pageSize: params.pageSize || 10,
      title: params.title,
      tags: params.tags
    }
    return api.get<BaseResponse<PageVO<QuestionVO>>>('/questions/page', {
      params: queryParams
    }).then(res => ({
      ...res,
      data: res.data.data
    }))
  },

  // 获取题目详情（编辑用）
  getProblemDetail: (id: number) =>
    api.get<BaseResponse<QuestionVO>>(`/questions/${id}`).then(res => ({
      ...res,
      data: res.data.data
    })),

  // 创建题目
  createProblem: (data: ProblemCreateRequest) => {
    // 转换格式以匹配后端接口
    const requestData: QuestionAddRequest = {
      title: data.title,
      content: data.content,
      tags: data.tags,
      timeLimit: data.judgeConfig.timeLimit,
      memoryLimit: data.judgeConfig.memoryLimit,
      usecases: data.judgeCase.map(tc => ({
        input: tc.input,
        output: tc.output,
        active: tc.active !== undefined ? tc.active : true
      }))
    }
    return api.post<BaseResponse<number>>('/questions', requestData).then(res => ({
      ...res,
      data: res.data.data
    }))
  },

  // 更新题目
  updateProblem: (id: number, data: ProblemCreateRequest) => {
    // 转换格式以匹配后端接口
    const requestData: QuestionModifyRequest = {
      id: id,
      title: data.title,
      content: data.content,
      tags: data.tags,
      usecaseModifyRequestList: data.judgeCase.map((tc) => ({
        id: undefined, // 如果是新用例，id 为 undefined
        input: tc.input,
        output: tc.output,
        active: tc.active !== undefined ? tc.active : true
      }))
    }
    return api.put<BaseResponse>('/questions', requestData).then(res => ({
      ...res,
      data: res.data.data
    }))
  },

  // 删除题目
  deleteProblem: (id: number) =>
    api.delete<BaseResponse>(`/questions/${id}`).then(res => ({
      ...res,
      data: res.data.data
    })),

  // 批量删除题目
  deleteProblems: (ids: number[]) =>
    api.delete<BaseResponse>('/questions/batch', {
      data: { ids }
    }).then(res => ({
      ...res,
      data: res.data.data
    }))
}


export const authApi = {
  login: (data: any) =>
    api.post<BaseResponse>('/auth/login', data).then(res => ({
      ...res,
      data: res.data.data
    })),

  getInfo: () =>
    api.get<BaseResponse>('/auth/info').then(res => ({
      ...res,
      data: res.data.data
    })),

  logout: () =>
    api.post<BaseResponse>('/auth/logout').then(res => ({
      ...res,
      data: res.data.data
    }))
}

export default api
