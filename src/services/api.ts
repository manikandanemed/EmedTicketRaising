export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '/ticket-system';
export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface PagedResult<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface UserSession {
  token: string;
  userType: 'ProductManager' | 'Employee' | 'Marketing';
  name: string;
  userId: number;
  email?: string;
  profilePicture?: string;
  roles?: string[];
}

export interface ClientDto {
  id: number;
  clientNumber: string;
  name: string;
  description?: string;
  productId?: number | null;
  productName?: string | null;
  createdAt: string;
}

export interface ClientModuleDto {
  id: number;
  clientModuleNumber: string;
  name: string;
  description?: string;
  clientId: number;
  clientName: string;
  createdAt: string;
}

export interface ProductDto {
  id: number;
  productNumber: string;
  name: string;
  description?: string;
  projectId?: number | null;
  projectName?: string;
  createdAt: string;
}

export interface ModuleDto {
  id: number;
  moduleNumber: string;
  name: string;
  description?: string;
  productId: number;
  productName: string;
  /** Parent module id when this is a sub-module; null/undefined for top-level modules. */
  parentModuleId?: number | null;
  parentModuleName?: string | null;
  createdAt: string;
}

/** Display name with parent prefix, e.g. "Billing › Invoices". */
export const moduleDisplayName = (m: ModuleDto, all: ModuleDto[]): string => {
  const parent = m.parentModuleId ? all.find((x) => x.id === m.parentModuleId) : undefined;
  const parentName = parent?.name ?? m.parentModuleName;
  return parentName ? `${parentName} › ${m.name}` : m.name;
};

export interface SoftwareBuildDto {
  id: number;
  buildNumber: string;
  projectId: number;
  projectName: string;
  isActive: boolean;
  createdAt: string;
}

export interface ProjectDto {
  id: number;
  projectNumber: string;
  name: string;
  description: string;
  status: string;
  createdBy: string;
  createdAt: string;
  clientId?: number;
  clientName?: string;
  workItems?: WorkItemDto[];
  assignedEmployees?: EmployeeDropdownDto[];
}

/** Static "Marketing Team" option in assignee dropdowns (not a user id). */
export const TEAM_MARKETING_VALUE = 'team:marketing' as const;
export const TEAM_MARKETING_NAME = 'Marketing Team';
/** True when a work item is assigned to the Marketing Team rather than a user. */
export const isMarketingTeam = (w: { team?: string | null; assignedTo?: string | null; assignedToUserId?: number | null }) =>
  !w.assignedToUserId && (w.team === TEAM_MARKETING_NAME || w.assignedTo === TEAM_MARKETING_NAME);
/** Value for an assignee <select>: user id, TEAM_MARKETING_VALUE or ''. */
export const assigneeSelectValue = (w: { team?: string | null; assignedTo?: string | null; assignedToUserId?: number | null }): string | number =>
  w.assignedToUserId ?? (isMarketingTeam(w) ? TEAM_MARKETING_VALUE : '');

export interface WorkItemDto {
  id: number;
  workNumber: string;
  title: string;
  description: string;
  status: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  workType?: string;
  startDate?: string | null;
  parentId?: number | null;
  parentWorkNumber?: string | null;
  parentTitle?: string | null;
  parentEpicName?: string | null;
  parentEpicColor?: string | null;
  labels?: string | null;
  team?: string | null;
  attachmentUrls?: string | null;
  projectId?: number | null;
  projectName?: string;
  projectNumber?: string;
  assignedTo?: string;
  createdBy: string;
  createdAt: string;
  updatedAt?: string | null;
  dueDate?: string | null;
  moduleId?: number | null;
  moduleName?: string;
  clientModuleId?: number | null;
  clientModuleName?: string;
  productId?: number | null;
  productName?: string;
  clientId?: number | null;
  clientName?: string;
  epicName?: string | null;
  epicColor?: string | null;
  severity?: string | null;
  issueType?: string | null;
  assignedToUserId?: number | null;
  fixedBillNumber?: string | null;
  raisedBillNumber?: string | null;
  developerBillLock?: boolean;
  createdByUserId: number;
  raisedBuild?: string | null;
  fixedBuild?: string | null;
}

export interface EmployeeDropdownDto {
  id: number;
  name: string;
  email: string;
}

export interface EmployeeFullDto {
  id: number;
  name: string;
  email: string;
  mobile?: string;
  isActive: boolean;
  createdAt: string;
  userType?: string;
  profilePicture?: string | null;
}

export interface BugDto {
  id: number;
  bugNumber: string;
  title: string;
  description: string;
  screenshotUrl: string | null;
  status: 'open' | 'in_progress' | 'fixed' | 'closed';
  workItemTitle: string;
  workNumber: string;
  workItemId: number;
  raisedBy: string;
  assignedTo: string | null;
  raisedBuild?: string | null;
  fixedBuild?: string | null;
  severity?: string | null;
  createdAt: string;
  fixedAt: string | null;
  closedAt: string | null;
}

export interface CommentDto {
  id: number;
  message: string;
  isInternal: boolean;
  postedBy: string;
  workItemTitle: string;
  createdAt: string;
}

export interface WorkItemActivityLogDto {
  id: number;
  action: string;
  fromUser?: string | null;
  toUser?: string | null;
  fromStatus?: string | null;
  toStatus?: string | null;
  byUser: string;
  note?: string | null;
  timestamp: string;
}

export interface WorkItemStatusCountDto {
  pending: number;
  assigned?: number;
  inProgress: number;
  completed: number;
  testingInProgress?: number;
  bugs?: number;
  open?: number;
  fixed?: number;
  reopen?: number;
  testingCompleted?: number;
  released?: number;
  testing: number;
  bugFound: number;
  closed: number;
}

export interface BugStatusCountDto {
  open: number;
  inProgress: number;
  fixed: number;
  closed: number;
}

export interface EmployeeTaskDto {
  id: number;
  workNumber: string;
  title: string;
  status: string;
  priority: string;
  projectId: number;
  projectName: string;
  clientName?: string;
  productName?: string;
  moduleName?: string;
}

export interface DailyStatusNoteDto {
  id: number;
  noteText: string;
  createdAt: string;
  createdByName: string;
}

export interface PersonalNoteDto {
  id: number;
  content: string;
  createdAt: string;
  noteDate: string;
  priority: string;
  assignedToUserId?: number | null;
  assignedToUserName?: string | null;
  creatorUserId: number;
  creatorUserName?: string | null;
  /** True for a note someone else assigned to me that I have not opened yet. */
  isNew?: boolean;
}

export interface MyRequirementDto {
  id: number;
  workNumber: string;
  title: string;
  description?: string | null;
  status: string;
  priority: string;
  projectId: number;
  projectName: string;
  assignedToName?: string | null;
  assignedTeam?: string | null;
  dueDate?: string | null;
  createdAt: string;
  attachmentUrls?: string | null;
}

export interface EmployeeWorkItemCountDto {
  employeeId: number;
  employeeName: string;
  totalAssigned: number;
  pending: number;
  inProgress: number;
  completed: number;
  testing: number;
  bugFound: number;
  closed: number;
  assignedTasks: EmployeeTaskDto[];
  latestNote?: string;
  latestNoteDate?: string;
  noteHistory: DailyStatusNoteDto[];
}

export interface DashboardResponseDto {
  totalProjects: number;
  totalWorkItems: number;
  totalBugs: number;
  workItemStatusCount: WorkItemStatusCountDto;
  bugStatusCount: BugStatusCountDto;
  employeeWorkItemCounts: EmployeeWorkItemCountDto[];
}

export interface AdminStatusCountsDto {
  todo: number;
  assigned: number;
  reopen: number;
  inProgress: number;
  futureRelease: number;
  fixed: number;
  completed: number;
  closed: number;
  open: number;
  testingInProgress?: number;
  bugs?: number;
  testingCompleted?: number;
  released?: number;
}

export interface AdminEmployeeBreakdownDto {
  employeeId: number;
  employeeName: string;
  totalAssigned: number;
  todo: number;
  assigned: number;
  reopen: number;
  inProgress: number;
  futureRelease: number;
  fixed: number;
  completed: number;
  closed: number;
  open: number;
  testingInProgress?: number;
  bugs?: number;
  testingCompleted?: number;
  released?: number;
}

export interface AdminDashboardResponseDto {
  totalProjects: number;
  totalEmployees: number;
  totalWorkItems: number;
  totalBugs: number;
  statusCounts: AdminStatusCountsDto;
  employeeBreakdown: AdminEmployeeBreakdownDto[];
}

export interface EmployeeAssignedProjectDto {
  projectId: number;
  projectName: string;
}

export interface EmployeeDashboardResponseDto {
  totalAssigned: number;
  totalProjects: number;
  statusCounts: AdminStatusCountsDto;
  assignedProjects: EmployeeAssignedProjectDto[];
}

// PM "Marketing" dashboard (GET /api/dashboard/marketing)
export interface MarketingDashboardMemberDto {
  userId: number;
  name: string;
  profilePicture?: string | null;
  onBench: boolean;
  hotLeads: number;
  leadsPickedUp: number;
  closedLeads: number;
  customersWon: number;
  emailsSent: number;
  replies: number;
  calls: number;
  lastActivityAt: string | null;
}

export interface MarketingDashboardDto {
  teamSize: number;
  leadsTracked: number;
  waitingInQueue: number;
  inProgress: number;
  closed: number;
  customersWon: number;
  archived: number;
  doNotDisturb: number;
  emailsSent: number;
  replies: number;
  calls: number;
  replyRate: number; // 0..1
  byStage: { stage: string; count: number }[];
  byChannel: { channel: string; count: number }[];
  byTemperature: { temperature: string; count: number }[];
  byCampaign: { campaign: string; leads: number; emails: number }[];
  members: MarketingDashboardMemberDto[];
  recentActivity: { text: string; at: string }[];
  from: string | null;
  to: string | null;
}

// Request Helper
export async function request<T>(
  url: string,
  options: RequestInit = {}
): Promise<ApiResponse<T>> {
  const token = localStorage.getItem('token');
  const headers = new Headers(options.headers || {});

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  // Content type check
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${API_BASE_URL}${url}`, {
    ...options,
    headers,
  });

  if (res.status === 401) {
    if (!url.startsWith('/api/auth/')) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = `${import.meta.env.BASE_URL}login`;
    } else {
      // Auth endpoints (e.g. login) send a useful reason; surface it.
      const body = await res.json().catch(() => null);
      throw new Error(body?.message || 'Unauthorized');
    }
    throw new Error('Unauthorized');
  }

  const contentType = res.headers.get('content-type');
  let json: any = null;
  if (contentType && contentType.includes('application/json')) {
    try {
      json = await res.json();
    } catch (_) { }
  }

  if (!res.ok) {
    const err = new Error(json?.message || json?.Message || `Request failed with status ${res.status}`);
    (err as Error & { status?: number }).status = res.status;
    throw err;
  }

  if (!json) {
    throw new Error('Empty or invalid response from server');
  }

  return json as ApiResponse<T>;
}

const EXPORT_COLUMNS = new Set([
  'Code', 'Title', 'Description', 'Status', 'Priority', 'WorkType', 'AssignedTo', 'CreatedBy',
  'ProjectName', 'ModuleName', 'EpicName', 'RaisedBuild', 'FixedBuild', 'Labels', 'Team',
  'DueDate', 'StartDate', 'CreatedAt', 'UpdatedAt',
]);
const EXPORT_ID_KEYS = new Set(['projectId', 'employeeId', 'moduleId', 'clientId']);
const EXPORT_DATE_KEYS = new Set(['fromDate', 'toDate']);

/** Clean query string: drops "all"/"undefined"/""/NaN; validates ids, dates (yyyy-MM-dd) and columns. */
function buildExportQuery(params: Record<string, string | number | undefined>): URLSearchParams {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([key, raw]) => {
    if (raw === undefined || raw === null) return;
    let value = String(raw).trim();
    if (value === '' || /^(all|undefined|null|nan)$/i.test(value)) return;

    if (EXPORT_ID_KEYS.has(key)) {
      const n = Number(value);
      if (!Number.isInteger(n) || n <= 0) return;
      value = String(n);
    } else if (EXPORT_DATE_KEYS.has(key)) {
      const m = /^(\d{4}-\d{2}-\d{2})/.exec(value);
      if (!m) return;
      value = m[1];
    } else if (key === 'columns') {
      const cols = value.split(',').map(c => c.trim()).filter(c => EXPORT_COLUMNS.has(c));
      if (cols.length === 0) return;
      value = cols.join(',');
    } else if (key === 'status') {
      const parts = value.split(',').map(c => c.trim()).filter(c => c && !/^(all|undefined|null)$/i.test(c));
      if (parts.length === 0) return;
      value = parts.join(',');
    }
    q.set(key, value);
  });
  return q;
}

async function requestCsvExport(
  url: string,
  params: Record<string, string | number | undefined>
): Promise<{ blob: Blob; filename: string | null }> {
  const q = buildExportQuery(params);

  const token = localStorage.getItem('token');
  const headers = new Headers();
  if (token) headers.set('Authorization', `Bearer ${token}`);

  const qs = q.toString();
  const res = await fetch(`${API_BASE_URL}${url}${qs ? `?${qs}` : ''}`, { headers });

  if (res.status === 401) {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    window.location.href = `${import.meta.env.BASE_URL}login`;
    throw new Error('Unauthorized');
  }
  if (!res.ok) {
    // Surface the server's message (JSON {message}/ProblemDetails or plain text), not just the status.
    let detail = '';
    try {
      const text = await res.text();
      try {
        const j = JSON.parse(text);
        detail = j?.message || j?.Message || j?.detail || j?.title
          || (j?.errors ? Object.values(j.errors).flat().join('; ') : '') || '';
      } catch {
        detail = text.trim().slice(0, 300);
      }
    } catch { /* ignore */ }
    throw new Error(detail ? `Export failed (${res.status}): ${detail}` : `Export failed with status ${res.status}`);
  }

  const disposition = res.headers.get('content-disposition');
  const match = disposition && /filename="?([^";]+)"?/i.exec(disposition);

  return { blob: await res.blob(), filename: match ? match[1] : null };
}

// API methods
export const api = {
  // Authentication
  login: (body: any) =>
    request<any>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  verifyOtp: (body: any) =>
    request<UserSession>('/api/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  switchRole: (targetRole: 'ProductManager' | 'Employee' | 'Marketing') =>
    request<UserSession>('/api/auth/switch-role', {
      method: 'POST',
      body: JSON.stringify({ targetRole }),
    }),

  forgotPassword: (email: string) =>
    request<string>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  resetPasswordWithOtp: (body: any) =>
    request<string>('/api/auth/reset-password-otp', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  registerEmployee: (body: any) =>
    request<any>('/api/auth/register/employee', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  createUser: (body: any) =>
    request<any>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  registerProductManager: (body: any) =>
    request<any>('/api/auth/register/productmanager', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  // Dashboard
  getDashboard: () => request<DashboardResponseDto>('/api/dashboard'),

  getAdminDashboard: (params: { productId?: number; projectId?: number; employeeId?: number; fromDate?: string; toDate?: string } = {}) => {
    const q = new URLSearchParams();
    if (params.projectId) q.set('projectId', String(params.projectId));
    if (params.productId) q.set('productId', String(params.productId));
    if (params.employeeId) q.set('employeeId', String(params.employeeId));
    if (params.fromDate) q.set('fromDate', params.fromDate);
    if (params.toDate) q.set('toDate', params.toDate);
    return request<AdminDashboardResponseDto>(`/api/Dashboard/admin?${q}`);
  },

  getMarketingDashboard: (params: { fromDate?: string; toDate?: string } = {}) => {
    const q = new URLSearchParams();
    if (params.fromDate) q.set('fromDate', params.fromDate);
    if (params.toDate) q.set('toDate', params.toDate);
    return request<MarketingDashboardDto>(`/api/dashboard/marketing?${q}`);
  },

  getAdminWorkItemTabs: (productId?: number) => {
    const q = new URLSearchParams();
    if (productId) q.set('productId', String(productId));
    return request<{ key: string; label: string; count: number }[]>(`/api/Dashboard/admin/workitems/tabs?${q}`);
  },

  getAdminWorkItems: (params: { tab?: string; productId?: number; page?: number; pageSize?: number } = {}) => {
    const q = new URLSearchParams();
    if (params.tab) q.set('tab', params.tab);
    if (params.productId) q.set('productId', String(params.productId));
    if (params.page) q.set('page', String(params.page));
    if (params.pageSize) q.set('pageSize', String(params.pageSize));
    return request<PagedResult<WorkItemDto>>(`/api/Dashboard/admin/workitems?${q}`);
  },

  getEmployeeWorkItems: (params: { projectId?: number; page?: number; pageSize?: number; search?: string; status?: string; assignedToUserId?: number; fromDueDate?: string; toDueDate?: string } = {}) => {
    const q = new URLSearchParams();
    if (params.projectId) q.set('projectId', String(params.projectId));
    if (params.page) q.set('page', String(params.page));
    if (params.pageSize) q.set('pageSize', String(params.pageSize));
    if (params.search) q.set('search', params.search);
    if (params.status) q.set('status', params.status);
    if (params.assignedToUserId) q.set('assignedToUserId', String(params.assignedToUserId));
    if (params.fromDueDate) q.set('fromDueDate', params.fromDueDate);
    if (params.toDueDate) q.set('toDueDate', params.toDueDate);
    return request<PagedResult<WorkItemDto>>(`/api/Dashboard/employee/workitems?${q}`);
  },

  getEmployeeDashboard: (params: { projectId?: number; fromDate?: string; toDate?: string } = {}) => {
    const q = new URLSearchParams();
    if (params.projectId) q.set('projectId', String(params.projectId));
    if (params.fromDate) q.set('fromDate', params.fromDate);
    if (params.toDate) q.set('toDate', params.toDate);
    return request<EmployeeDashboardResponseDto>(`/api/Dashboard/employee?${q}`);
  },

  // Projects
  getAllProjects: () => request<ProjectDto[]>('/api/project'),

  // Paginated + filtered projects
  getAllProjectsPaged: (params: { page?: number; pageSize?: number; search?: string } = {}) => {
    const q = new URLSearchParams();
    if (params.page) q.set('page', String(params.page));
    if (params.pageSize) q.set('pageSize', String(params.pageSize));
    if (params.search) q.set('search', params.search);
    return request<PagedResult<ProjectDto>>(`/api/project/paged?${q}`);
  },

  getProjectById: (projectId: number) =>
    request<ProjectDto & { workItems: WorkItemDto[] }>(`/api/project/${projectId}`),

  createProject: (body: { name: string; description: string; assignedEmployeeIds?: number[]; clientId?: number }) =>
    request<ProjectDto>('/api/project', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateProjectMembers: (projectId: number, assignedEmployeeIds: number[]) =>
    request<ProjectDto>(`/api/project/${projectId}/members`, {
      method: 'PUT',
      body: JSON.stringify({ assignedEmployeeIds }),
    }),

  updateProject: (projectId: number, body: { name: string; description?: string; status: string; clientId?: number }) =>
    request<ProjectDto>(`/api/project/${projectId}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  // Work Items
  createWorkItem: (projectId: number, body: any) =>
    request<WorkItemDto>(`/api/project/${projectId}/workitems`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateWorkItem: (workItemId: number, body: any) =>
    request<WorkItemDto>(`/api/project/workitems/${workItemId}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),

  deleteWorkItem: (workItemId: number) =>
    request<string>(`/api/project/workitems/${workItemId}`, {
      method: 'DELETE',
    }),

  getWorkItemsByProject: (projectId: number) =>
    request<WorkItemDto[]>(`/api/project/${projectId}/workitems`),

  // Paginated + filtered project work items
  getWorkItemsByProjectPaged: (projectId: number, params: { page?: number; pageSize?: number; status?: string; search?: string; assignedTo?: string; dueDate?: string } = {}) => {
    const q = new URLSearchParams();
    if (params.page) q.set('page', String(params.page));
    if (params.pageSize) q.set('pageSize', String(params.pageSize));
    if (params.status) q.set('status', params.status);
    if (params.search) q.set('search', params.search);
    if (params.assignedTo) q.set('assignedTo', params.assignedTo);
    if (params.dueDate) q.set('dueDate', params.dueDate);
    return request<PagedResult<WorkItemDto>>(`/api/project/${projectId}/workitems/paged?${q}`);
  },


  // Paginated + filtered employee work items
  getMyWorkItemsPaged: (params: { page?: number; pageSize?: number; status?: string; dueDate?: string; search?: string; workType?: string; priority?: string; projectId?: number } = {}) => {
    const q = new URLSearchParams();
    if (params.page) q.set('page', String(params.page));
    if (params.pageSize) q.set('pageSize', String(params.pageSize));
    if (params.status) q.set('status', params.status);
    if (params.dueDate) q.set('dueDate', params.dueDate);
    if (params.search) q.set('search', params.search);
    if (params.workType) q.set('workType', params.workType);
    if (params.priority) q.set('priority', params.priority);
    if (params.projectId) q.set('projectId', String(params.projectId));
    return request<PagedResult<WorkItemDto>>(`/api/project/workitems/myworks/paged?${q}`);
  },

  getWorkItemByNumber: (workNumber: string) =>
    request<WorkItemDto>(`/api/project/workitems/by-number/${encodeURIComponent(workNumber)}`),

  getWorkItemById: (workItemId: number) =>
    request<WorkItemDto>(`/api/project/workitems/${workItemId}`),

  getEmployeesDropdown: () => request<EmployeeDropdownDto[]>('/api/project/employees/dropdown'),

  updateWorkItemStatus: (workItemId: number, payload: string | { status: string; fixedBillNumber?: string; raisedBillNumber?: string; developerBillLock?: boolean; fixedBuild?: string }) => {
    const bodyObj = typeof payload === 'string' ? { status: payload } : payload;
    return request<WorkItemDto>(`/api/project/workitems/${workItemId}/status`, {
      method: 'PUT',
      body: JSON.stringify(bodyObj),
    });
  },

  /** Assign to a person (id), nobody (null) or the Marketing Team (TEAM_MARKETING_VALUE). Choosing a person clears the team on the server. */
  reassignWorkItem: (workItemId: number, assignee: number | null | typeof TEAM_MARKETING_VALUE) =>
    request<WorkItemDto>(`/api/Project/workitems/${workItemId}/reassign`, {
      method: 'PUT',
      body: JSON.stringify(assignee === TEAM_MARKETING_VALUE ? { assignedToUserId: null, assignedTeam: TEAM_MARKETING_NAME } : { assignedToUserId: assignee }),
    }),

  getWorkItemActivity: (workItemId: number) =>
    request<WorkItemActivityLogDto[]>(`/api/project/workitems/${workItemId}/activity`),

  getInvolvedWorkItems: () =>
    request<WorkItemDto[]>(`/api/project/workitems/myworks/involved`),

  uploadAttachment: (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return request<string>('/api/project/workitems/upload-attachment', {
      method: 'POST',
      body: formData,
    });
  },

  updateWorkItemDescription: (workItemId: number, description: string | null) =>
    request<WorkItemDto>(`/api/project/workitems/${workItemId}/description`, {
      method: 'PUT',
      body: JSON.stringify({ description }),
    }),

  updateWorkItemLabels: (workItemId: number, labels: string | null) =>
    request<WorkItemDto>(`/api/project/workitems/${workItemId}/labels`, {
      method: "PUT",
      body: JSON.stringify({ labels }),
    }),

  addWorkItemAttachment: (workItemId: number, file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return request<WorkItemDto>(`/api/project/workitems/${workItemId}/attachments`, {
      method: 'POST',
      body: formData,
    });
  },

  deleteWorkItemAttachment: (workItemId: number, fileUrl: string) =>
    request<WorkItemDto>(`/api/project/workitems/${workItemId}/attachments?fileUrl=${encodeURIComponent(fileUrl)}`, {
      method: 'DELETE',
    }),

  updateWorkItemDueDate: (workItemId: number, dueDate: string | null) =>
    request<WorkItemDto>(`/api/project/workitems/${workItemId}/duedate`, {
      method: 'PUT',
      body: JSON.stringify({ dueDate }),
    }),

  // Bugs
  createBug: (formData: FormData) =>
    request<BugDto>('/api/project/workitems/bugs', {
      method: 'POST',
      body: formData, // boundary is set automatically
    }),

  getBugsByWorkItem: (workItemId: number) =>
    request<BugDto[]>(`/api/project/workitems/${workItemId}/bugs`),

  getMyBugs: () => request<BugDto[]>('/api/project/workitems/bugs/mybugs'),


  getAllBugsPaged: (params: { page?: number; pageSize?: number; status?: string; date?: string; search?: string } = {}) => {
    const q = new URLSearchParams();
    if (params.page) q.set('page', String(params.page));
    if (params.pageSize) q.set('pageSize', String(params.pageSize));
    if (params.status) q.set('status', params.status);
    if (params.date) q.set('date', params.date);
    if (params.search) q.set('search', params.search);
    return request<PagedResult<BugDto>>(`/api/project/workitems/bugs/all/paged?${q}`);
  },

  updateBugStatus: (bugId: number, status: string, fixedBuild?: string | null) =>
    request<BugDto>(`/api/project/workitems/bugs/${bugId}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status, fixedBuild }),
    }),

  reassignBug: (bugId: number, assignedToUserId: number | null) =>
    request<BugDto>(`/api/project/workitems/bugs/${bugId}/reassign`, {
      method: 'PUT',
      body: JSON.stringify({ assignedToUserId }),
    }),

  // Comments
  addComment: (workItemId: number, message: string, isInternal: boolean) =>
    request<CommentDto>('/api/project/workitems/comments', {
      method: 'POST',
      body: JSON.stringify({ workItemId, message, isInternal }),
    }),

  getCommentsByWorkItem: (workItemId: number) =>
    request<CommentDto[]>(`/api/project/workitems/${workItemId}/comments`),

  // Employee Management (PM only)
  getAllEmployeesFull: () =>
    request<EmployeeFullDto[]>('/api/project/employees'),

  deactivateEmployee: (userId: number) =>
    request<string>(`/api/project/employees/${userId}/deactivate`, {
      method: 'PUT',
    }),

  // Hierarchy Management
  getAllProducts: () =>
    request<ProductDto[]>('/api/project/products'),

  getClients: (productId?: number) =>
    request<ClientDto[]>(productId ? `/api/project/clients?productId=${productId}` : '/api/project/clients'),

  getClientsByProduct: (productId: number) =>
    request<ClientDto[]>(`/api/project/products/${productId}/clients`),

  createClient: (name: string, description?: string, productId?: number) =>
    request<ClientDto>('/api/project/clients', {
      method: 'POST',
      body: JSON.stringify({ name, description, productId }),
    }),

  updateClient: (clientId: number, name: string, description?: string, productId?: number) =>
    request<ClientDto>(`/api/project/clients/${clientId}`, {
      method: 'PUT',
      body: JSON.stringify({ name, description, productId }),
    }),

  getProducts: (projectId?: number) =>
    request<ProductDto[]>(projectId ? `/api/project/${projectId}/products` : '/api/project/products'),

  createProduct: (name: string, description?: string, projectId?: number) =>
    request<ProductDto>('/api/project/products', {
      method: 'POST',
      body: JSON.stringify({ name, description, projectId }),
    }),

  updateProduct: (productId: number, name: string, description?: string, projectId?: number) =>
    request<ProductDto>(`/api/project/products/${productId}`, {
      method: 'PUT',
      body: JSON.stringify({ name, description, projectId }),
    }),

  getModules: (productId: number) =>
    request<ModuleDto[]>(`/api/project/products/${productId}/modules`),

  createModule: (name: string, description: string | undefined, productId: number, parentModuleId?: number | null) =>
    request<ModuleDto>('/api/project/modules', {
      method: 'POST',
      body: JSON.stringify({ name, description, productId, parentModuleId: parentModuleId ?? null }),
    }),

  updateModule: (moduleId: number, name: string, description: string | undefined, productId: number, parentModuleId?: number | null) =>
    request<ModuleDto>(`/api/project/modules/${moduleId}`, {
      method: 'PUT',
      body: JSON.stringify({ name, description, productId, parentModuleId: parentModuleId ?? null }),
    }),

  getClientModules: (clientId: number) =>
    request<ClientModuleDto[]>(`/api/project/clients/${clientId}/modules`),

  createClientModule: (name: string, clientId: number, description?: string) =>
    request<ClientModuleDto>('/api/project/client-modules', {
      method: 'POST',
      body: JSON.stringify({ name, clientId, description }),
    }),

  updateClientModule: (clientModuleId: number, name: string, clientId: number, description?: string) =>
    request<ClientModuleDto>(`/api/project/client-modules/${clientModuleId}`, {
      method: 'PUT',
      body: JSON.stringify({ name, clientId, description }),
    }),

  deleteClientModule: (clientModuleId: number) =>
    request<string>(`/api/project/client-modules/${clientModuleId}`, {
      method: 'DELETE',
    }),

  getWorkItemsByParent: (params: { moduleId?: number; clientModuleId?: number; productId?: number }) => {
    const q = new URLSearchParams();
    if (params.moduleId) q.set('moduleId', String(params.moduleId));
    if (params.clientModuleId) q.set('clientModuleId', String(params.clientModuleId));
    if (params.productId) q.set('productId', String(params.productId));
    return request<WorkItemDto[]>(`/api/project/parents/workitems?${q}`);
  },

  getWorkItemsByParentPaged: (params: {
    moduleId?: number;
    clientModuleId?: number;
    productId?: number;
    page?: number;
    pageSize?: number;
    status?: string;
    search?: string;
    assignedTo?: string;
    dueDate?: string;
  } = {}) => {
    const q = new URLSearchParams();
    if (params.moduleId) q.set('moduleId', String(params.moduleId));
    if (params.clientModuleId) q.set('clientModuleId', String(params.clientModuleId));
    if (params.productId) q.set('productId', String(params.productId));
    if (params.page) q.set('page', String(params.page));
    if (params.pageSize) q.set('pageSize', String(params.pageSize));
    if (params.status) q.set('status', params.status);
    if (params.search) q.set('search', params.search);
    if (params.assignedTo) q.set('assignedTo', params.assignedTo);
    if (params.dueDate) q.set('dueDate', params.dueDate);
    return request<PagedResult<WorkItemDto>>(`/api/project/parents/workitems/paged?${q}`);
  },

  createWorkItemDirect: (body: any) =>
    request<WorkItemDto>('/api/project/workitems', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  getBuildsByProject: (projectId?: number | null, includeInactive = false) =>
    projectId ? request<SoftwareBuildDto[]>(`/api/project/${projectId}/builds${includeInactive ? '?includeInactive=true' : ''}`) : Promise.resolve({ success: true, message: '', data: [] as SoftwareBuildDto[] }),

  createBuild: (buildNumber: string, projectId: number) =>
    request<SoftwareBuildDto>('/api/project/builds', {
      method: 'POST',
      body: JSON.stringify({ buildNumber, projectId }),
    }),

  deleteBuild: (buildId: number) =>
    request<string>(`/api/project/builds/${buildId}`, {
      method: 'DELETE',
    }),

  deleteClient: (clientId: number) =>
    request<string>(`/api/project/clients/${clientId}`, {
      method: 'DELETE',
    }),

  deleteProduct: (productId: number) =>
    request<string>(`/api/project/products/${productId}`, {
      method: 'DELETE',
    }),

  deleteModule: (moduleId: number) =>
    request<string>(`/api/project/modules/${moduleId}`, {
      method: 'DELETE',
    }),

  updateBuild: (buildId: number, buildNumber: string, projectId: number, isActive: boolean) =>
    request<SoftwareBuildDto>(`/api/project/builds/${buildId}`, {
      method: 'PUT',
      body: JSON.stringify({ buildNumber, projectId, isActive }),
    }),

  deleteProject: (projectId: number) =>
    request<string>(`/api/project/${projectId}`, {
      method: 'DELETE',
    }),

  addEmployeeNote: (employeeId: number, noteText: string) =>
    request<DailyStatusNoteDto>(`/api/employees/${employeeId}/notes`, {
      method: 'POST',
      body: JSON.stringify({ noteText }),
    }),

  getPersonalNotes: (date?: string) =>
    request<PersonalNoteDto[]>(`/api/project/personalnotes${date ? `?date=${date}` : ''}`),

  createPersonalNote: (content: string, noteDate?: string, priority?: string, assignedToUserId?: number | null) =>
    request<PersonalNoteDto>('/api/project/personalnotes', {
      method: 'POST',
      body: JSON.stringify({ content, noteDate, priority, assignedToUserId }),
    }),

  updatePersonalNote: (id: number, content: string, noteDate?: string, priority?: string, assignedToUserId?: number | null) =>
    request<PersonalNoteDto>(`/api/project/personalnotes/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ content, noteDate, priority, assignedToUserId }),
    }),

  deletePersonalNote: (id: number) =>
    request<string>(`/api/project/personalnotes/${id}`, {
      method: 'DELETE',
    }),

  getRequirementProjects: () =>
    request<{ id: number; name: string; projectNumber?: string }[]>('/api/Project/requirements/projects'),

  getMyRequirements: (status?: string, search?: string) => {
    const q = new URLSearchParams();
    if (status) q.set('status', status);
    if (search) q.set('search', search);
    const s = q.toString();
    return request<MyRequirementDto[]>(`/api/Project/requirements/mine${s ? `?${s}` : ''}`);
  },

  getUnreadNoteCount: () => request<number>('/api/Project/personalnotes/unread-count'),

  markNotesSeen: () => request<unknown>('/api/Project/personalnotes/mark-seen', { method: 'POST' }),

  updateName: (name: string) =>
    request<string>('/api/Auth/update-name', {
      method: 'PUT',
      body: JSON.stringify({ name }),
    }),

  resetPassword: (currentPassword: string, newPassword: string) =>
    request<string>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),

  updateEmail: (newEmail: string) =>
    request<string>('/api/auth/update-email', {
      method: 'PUT',
      body: JSON.stringify({ newEmail }),
    }),

  adminResetPassword: (employeeId: number, newPassword: string) =>
    request<string>(`/api/project/employees/${employeeId}/reset-password`, {
      method: 'POST',
      body: JSON.stringify({ newPassword }),
    }),

  adminUpdateEmail: (employeeId: number, newEmail: string) =>
    request<string>(`/api/project/employees/${employeeId}/update-email`, {
      method: 'PUT',
      body: JSON.stringify({ newEmail }),
    }),

  uploadProfilePicture: (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return request<string>('/api/auth/profile-picture', {
      method: 'POST',
      body: formData,
    });
  },

  removeProfilePicture: () =>
    request<string>('/api/auth/profile-picture', {
      method: 'DELETE',
    }),

  getExportColumns: () => request<string[]>('/api/Dashboard/export/columns'),

  exportAdminCsv: (params: {
    projectId?: number;
    employeeId?: number;
    fromDate?: string;
    toDate?: string;
    status?: string;
    priority?: string;
    workType?: string;
    moduleId?: number;
    clientId?: number;
    raisedBuild?: string;
    fixedBuild?: string;
    columns?: string;
  } = {}) => requestCsvExport('/api/Dashboard/admin/export', params),

  exportEmployeeCsv: (params: {
    projectId?: number;
    fromDate?: string;
    toDate?: string;
    status?: string;
    priority?: string;
    workType?: string;
    moduleId?: number;
    clientId?: number;
    raisedBuild?: string;
    fixedBuild?: string;
    columns?: string;
  } = {}) => requestCsvExport('/api/Dashboard/employee/export', params),

  importJiraCsv: (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return request<{
      projectsImported: number;
      usersImported: number;
      workItemsImported: number;
      bugsImported: number;
      warnings: string[];
      errors: string[];
    }>('/api/jiraimport/import', {
      method: 'POST',
      body: formData,
    });
  },
};
