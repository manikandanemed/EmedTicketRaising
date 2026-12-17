import { getAttachmentDisplayName } from '../services/attachmentName';
import { csvFileName } from '../services/exportName';
import LabelCheckboxes, { parseLabels } from '../components/LabelCheckboxes';
import { needsPlatformLabels } from '../constants/workLabels';
import React,{ useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../App';
import { toast } from '../services/toast';
import { useDebounce } from '../hooks/useDebounce';
import {
  CheckSquare,
  Bug,
  User,
  Search,
  ExternalLink,
  Loader2,
  Download,
  Zap,
  PlusCircle,
  Plus,
  X
} from 'lucide-react';
import { api, WorkItemDto, BugDto, API_BASE_URL, ClientDto, ProductDto, ModuleDto, SoftwareBuildDto } from '../services/api';
import { normalizeWorkItemStatus } from '../services/workItemStatus';
import { fmtDMY } from '../utils/date';
import DateInput from '../components/DateInput';

export default function MyWorks() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isPM = user?.userType === 'ProductManager';

  const [tasks, setTasks] = useState<WorkItemDto[]>([]);
  const [tasksTotalCount, setTasksTotalCount] = useState(0);
  const [tasksTotalPages, setTasksTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [tasksLoading, setTasksLoading] = useState(false);
  const [error, setError] = useState('');
  const [bugs, setBugs] = useState<BugDto[]>([]);
  const [involvedTasks, setInvolvedTasks] = useState<WorkItemDto[]>([]);

  // Task-specific filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilters, setStatusFilters] = useState<string[]>([]);
  const [statusDropdownOpen, setStatusDropdownOpen] = useState(false);
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [workTypeFilter, setWorkTypeFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');

  // Pagination State
  const [taskPage, setTaskPage] = useState(1);
  const ITEMS_PER_PAGE = 50; // table shows ~10 rows tall; the rest scroll inside it

  const [projects, setProjects] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);

  // Modal states
  const [showCreateFunctional, setShowCreateFunctional] = useState(false);
  const [selectedProjectIdForCreation, setSelectedProjectIdForCreation] = useState<number | ''>('');
  const [createAnother, setCreateAnother] = useState(false);
  const [functionalWorkType, setFunctionalWorkType] = useState('Functional Requirements');
  const [functionalStatus, setFunctionalStatus] = useState('open');
  const [functionalStartDate, setFunctionalStartDate] = useState('');
  const [functionalDueDate, setFunctionalDueDate] = useState('');
  const [functionalParentId, setFunctionalParentId] = useState<number | ''>('');
  const [functionalLabel, setFunctionalLabel] = useState('');
  const [functionalTeam, setFunctionalTeam] = useState('');
  const [uploadedAttachmentUrls, setUploadedAttachmentUrls] = useState<string[]>([]);
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const [creatingWorkItem, setCreatingWorkItem] = useState(false);

  // Client, Product, Module, Build states (for Create Work Item modal — mirrors PM's Projects.tsx)
  const [clients, setClients] = useState<ClientDto[]>([]);
  const [selectedClientIdForCreation, setSelectedClientIdForCreation] = useState<number | ''>('');
  const [productsForCreation, setProductsForCreation] = useState<ProductDto[]>([]);
  const [selectedProductIdForCreation, setSelectedProductIdForCreation] = useState<number | ''>('');
  const [modulesForCreation, setModulesForCreation] = useState<ModuleDto[]>([]);
  const [selectedModuleIdForCreation, setSelectedModuleIdForCreation] = useState<number | ''>('');
  const [buildsForCreation, setBuildsForCreation] = useState<SoftwareBuildDto[]>([]);
  const [raisedBuildForCreation, setRaisedBuildForCreation] = useState('');
  const [fixedBuildForCreation, setFixedBuildForCreation] = useState('');

  const [newWorkTitle, setNewWorkTitle] = useState('');
  const [newWorkDesc, setNewWorkDesc] = useState('');
  const [newWorkAssignedId, setNewWorkAssignedId] = useState<number | ''>('');
  const [newWorkPriority, setNewWorkPriority] = useState<'low' | 'medium' | 'high' | 'critical'>('medium');

  const [workTitleError, setWorkTitleError] = useState('');
  const [projectSelectError, setProjectSelectError] = useState('');
  
  // Epic & Bug extra fields
  const [bugSeverity, setBugSeverity] = useState('3');
  const [bugIssueType, setBugIssueType] = useState('New');
  const [newEpicName, setNewEpicName] = useState('');
  const [newEpicColor, setNewEpicColor] = useState('purple');
  const [submissionType, setSubmissionType] = useState<'standard' | 'another' | 'copy'>('standard');

  // Fixed Build Modal State
  const [showFixedBuildModal, setShowFixedBuildModal] = useState(false);
  const [pendingStatusItemId, setPendingStatusItemId] = useState<number | null>(null);
  const [pendingStatusValue, setPendingStatusValue] = useState('');
  const [selectedFixedBuild, setSelectedFixedBuild] = useState('');
  const [modalBuildOptions, setModalBuildOptions] = useState<{ buildNumber: string }[]>([]);

  // ==================== EDIT TASK (own tasks only — mirrors PM's Projects.tsx) ====================
  const [showEditTask, setShowEditTask] = useState(false);
  const [editingWorkItem, setEditingWorkItem] = useState<WorkItemDto | null>(null);
  const [editTaskTitle, setEditTaskTitle] = useState('');
  const [editTaskDesc, setEditTaskDesc] = useState('');
  const [editTaskPriority, setEditTaskPriority] = useState<'low' | 'medium' | 'high' | 'critical'>('medium');
  const [editTaskAssignedId, setEditTaskAssignedId] = useState<number | ''>('');
  const [editTaskStatus, setEditTaskStatus] = useState('');
  const [editTaskDueDate, setEditTaskDueDate] = useState('');
  const [editTaskLabels, setEditTaskLabels] = useState('');
  const [editTaskTeam, setEditTaskTeam] = useState('');
  const [editTaskRaisedBuild, setEditTaskRaisedBuild] = useState('');
  const [editTaskFixedBuild, setEditTaskFixedBuild] = useState('');
  const [editTaskSeverity, setEditTaskSeverity] = useState('');
  const [editTaskIssueType, setEditTaskIssueType] = useState('');
  const [editTaskAttachmentUrls, setEditTaskAttachmentUrls] = useState<string[]>([]);
  const [uploadingEditFiles, setUploadingEditFiles] = useState(false);
  const [savingEditTask, setSavingEditTask] = useState(false);
  const [editBuildsOptions, setEditBuildsOptions] = useState<{ buildNumber: string }[]>([]);

  const handleOpenEditTask = async (item: WorkItemDto) => {
    setEditingWorkItem(item);
    setEditTaskTitle(item.title || '');
    setEditTaskDesc(item.description || '');
    setEditTaskPriority((item.priority as any) || 'medium');
    setEditTaskAssignedId(item.assignedToUserId || '');
    setEditTaskStatus(normalizeWorkItemStatus(item.status));
    setEditTaskDueDate(item.dueDate ? item.dueDate.substring(0, 10) : '');
    setEditTaskLabels(item.labels || '');
    setEditTaskTeam(item.team || '');
    setEditTaskRaisedBuild(item.raisedBuild || '');
    setEditTaskFixedBuild(item.fixedBuild || '');
    setEditTaskSeverity(item.severity || '3');
    setEditTaskIssueType(item.issueType || 'New');
    setEditTaskAttachmentUrls(item.attachmentUrls ? item.attachmentUrls.split(',').filter(Boolean) : []);
    try {
      const buildsRes = await api.getBuildsByProject(item.projectId);
      if (buildsRes.success) setEditBuildsOptions(buildsRes.data);
    } catch (_) {}
    setShowEditTask(true);
  };

  const handleEditTaskAttachmentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    setUploadingEditFiles(true);
    try {
      const urls: string[] = [];
      for (let i = 0; i < e.target.files.length; i++) {
        const file = e.target.files[i];
        const res = await api.uploadAttachment(file);
        if (res.success) {
          urls.push(res.data);
          toast.success(`Attached ${file.name}`);
        }
      }
      setEditTaskAttachmentUrls(prev => [...prev, ...urls]);
    } catch (err: any) {
      toast.error(err.message || 'Failed to upload attachments');
    } finally {
      setUploadingEditFiles(false);
    }
  };

  const handleSaveEditTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingWorkItem) return;
    if (!editTaskTitle.trim()) { toast.error('Title is required'); return; }
    setSavingEditTask(true);
    try {
      const res = await api.updateWorkItem(editingWorkItem.id, {
        title: editTaskTitle.trim(),
        description: editTaskDesc.trim() || null,
        priority: editTaskPriority,
        assignedToUserId: editTaskAssignedId === '' ? null : Number(editTaskAssignedId),
        status: editTaskStatus || undefined,
        dueDate: editTaskDueDate || null,
        labels: editTaskLabels || null,
        team: editTaskTeam || null,
        raisedBuild: editTaskRaisedBuild.trim() || null,
        fixedBuild: editTaskFixedBuild.trim() || null,
        severity: editTaskSeverity || null,
        issueType: editTaskIssueType || null,
        workType: editingWorkItem.workType,
        parentId: editingWorkItem.parentId || null,
        epicName: editingWorkItem.epicName || null,
        epicColor: editingWorkItem.epicColor || null,
        attachmentUrls: editTaskAttachmentUrls.join(',') || null,
        moduleId: editingWorkItem.moduleId || null,
      });
      if (res.success) {
        toast.success('Task updated successfully!');
        setShowEditTask(false);
        fetchTasks();
      } else {
        toast.error(res.message || 'Failed to update task');
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to update task');
    } finally {
      setSavingEditTask(false);
    }
  };

  const handleDeleteTaskFromList = async (workItemId: number) => {
    if (!window.confirm('Delete this task? This action cannot be undone.')) return;
    try {
      const res = await api.deleteWorkItem(workItemId);
      if (res.success) {
        toast.success('Task deleted successfully!');
        fetchTasks();
      } else {
        toast.error(res.message || 'Failed to delete task');
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete task');
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const [tasksRes, projectsRes, employeesRes, clientsRes] = await Promise.all([
        api.getMyWorkItemsPaged({ page: 1, pageSize: ITEMS_PER_PAGE }),
        api.getAllProjects(),
        api.getEmployeesDropdown(),
        api.getClients()
      ]);

      if (tasksRes.success) {
        setTasks(tasksRes.data.items);
        setTasksTotalCount(tasksRes.data.totalCount);
        setTasksTotalPages(tasksRes.data.totalPages);
      }
      if (projectsRes.success) setProjects(projectsRes.data);
      if (employeesRes.success) setEmployees(employeesRes.data);
      if (clientsRes.success) setClients(clientsRes.data);

      // Load previously involved tasks (reassigned away)
      try {
        const involvedRes = await api.getInvolvedWorkItems();
        if (involvedRes.success) setInvolvedTasks(involvedRes.data);
      } catch (_) {}
    } catch (err: any) {
      setError(err.message || 'Failed to fetch employee tasks');
    } finally {
      setLoading(false);
    }
  };

  const handleAttachmentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    setUploadingFiles(true);
    try {
      const urls: string[] = [];
      for (let i = 0; i < e.target.files.length; i++) {
        const file = e.target.files[i];
        const res = await api.uploadAttachment(file);
        if (res.success) {
          urls.push(res.data);
          toast.success(`Attached ${file.name}`);
        }
      }
      setUploadedAttachmentUrls(prev => [...prev, ...urls]);
    } catch (err: any) {
      toast.error(err.message || 'Failed to upload attachments');
    } finally {
      setUploadingFiles(false);
    }
  };

  const showPlatformLabels = needsPlatformLabels(
    functionalWorkType,
    (projects as any[]).find((p: any) => p.id === Number(selectedProjectIdForCreation))?.name,
    modulesForCreation.find(m => m.id === Number(selectedModuleIdForCreation))?.name
  );

  const handleCreateFunctionalRequirement = async (e: React.FormEvent) => {
    e.preventDefault();
    setWorkTitleError('');
    setProjectSelectError('');

    if (!selectedProjectIdForCreation) {
      setProjectSelectError('Project is required');
      return;
    }
    if (!newWorkTitle.trim()) {
      setWorkTitleError('Summary is required');
      return;
    }

    const platforms = showPlatformLabels ? parseLabels(functionalLabel) : [];
    if (showPlatformLabels && platforms.length === 0) {
      toast.error('Select at least one platform (Web / Apple / Android)');
      return;
    }

    setCreatingWorkItem(true);
    try {
      const targets: (string | null)[] = platforms.length > 0 ? platforms : [null];
      let res: any = { success: true };
      for (const platform of targets) {
      res = await api.createWorkItem(Number(selectedProjectIdForCreation), {
        title: newWorkTitle,
        description: newWorkDesc,
        priority: newWorkPriority,
        status: functionalStatus,
        workType: functionalWorkType,
        startDate: functionalStartDate || null,
        dueDate: functionalDueDate || null,
        parentId: functionalWorkType === 'Epic' ? null : (functionalParentId === '' ? null : Number(functionalParentId)),
        labels: platform,
        team: functionalTeam || null,
        attachmentUrls: uploadedAttachmentUrls.join(',') || null,
        assignedToUserId: newWorkAssignedId === '' ? null : Number(newWorkAssignedId),
        moduleId: selectedModuleIdForCreation === '' ? null : Number(selectedModuleIdForCreation),
        epicName: functionalWorkType === 'Epic' ? newEpicName || newWorkTitle : null,
        epicColor: functionalWorkType === 'Epic' ? newEpicColor : null,
        severity: functionalWorkType === 'Bug' ? bugSeverity : null,
        issueType: functionalWorkType === 'Bug' ? bugIssueType : null,
        raisedBuild: raisedBuildForCreation || null,
        fixedBuild: fixedBuildForCreation || null
      });
      if (!res.success) break;
      }

      if (res.success) {
        toast.success(targets.length > 1 ? `${targets.length} work items created successfully!` : 'Work item created successfully!');

        // Refresh data
        fetchData();

        if (submissionType === 'another' || createAnother) {
          setNewWorkTitle('');
          setNewWorkDesc('');
          setUploadedAttachmentUrls([]);
          setWorkTitleError('');
        } else if (submissionType === 'copy') {
          // Keep all form state intact so they can create a copy immediately
          toast.info('Form values kept. You can now modify and create a copy.');
        } else {
          setShowCreateFunctional(false);
          setNewWorkTitle('');
          setNewWorkDesc('');
          setNewWorkPriority('medium');
          setNewWorkAssignedId('');
          setFunctionalStartDate('');
          setFunctionalDueDate('');
          setFunctionalParentId('');
          setFunctionalLabel('');
          setFunctionalStatus('open');
          setFunctionalTeam('');
          setRaisedBuildForCreation('');
          setFixedBuildForCreation('');
          setSelectedClientIdForCreation('');
          setUploadedAttachmentUrls([]);
          setSelectedProductIdForCreation('');
          setSelectedModuleIdForCreation('');
          setProductsForCreation([]);
          setModulesForCreation([]);
          setBugSeverity('3');
          setBugIssueType('New');
          setNewEpicName('');
          setNewEpicColor('purple');
        }
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to create work item');
    } finally {
      setCreatingWorkItem(false);
    }
  };

  const handleUpdateTaskStatus = async (taskId: number, newStatus: string) => {
    const item = tasks.find(t => t.id === taskId);
    if (!item || item.status === newStatus) return;

    if (newStatus === 'fixed' || newStatus === 'completed') {
      setPendingStatusItemId(taskId);
      setPendingStatusValue(newStatus);
      setSelectedFixedBuild('');
      setModalBuildOptions([]);
      
      // Update local state optimistically so dropdown changes visually
      setTasks(prev => prev.map(t => t.id === taskId ? { ...t, status: newStatus as any } : t));

      // Load builds dynamically
      try {
        const buildsRes = await api.getBuildsByProject(item.projectId);
        if (buildsRes.success) {
          setModalBuildOptions(buildsRes.data);
          if (buildsRes.data.length > 0) {
            setSelectedFixedBuild(buildsRes.data[0].buildNumber);
          }
        }
      } catch (_) {}
      
      setShowFixedBuildModal(true);
      return;
    }

    try {
      const res = await api.updateWorkItemStatus(taskId, {
        status: newStatus
      });
      if (res.success) {
        toast.success('Task status updated successfully!');
        setTasks(prev => prev.map(t => t.id === taskId ? { ...t, status: newStatus as any } : t));
      } else {
        toast.error(res.message || 'Failed to update status');
      }
    } catch (err: any) {
      toast.error(err.message || 'Error updating status');
    }
  };

  const handleInlineDueDateChange = async (taskId: number, newDate: string) => {
    setTasks(prev => prev.map(t => t.id === taskId ? { ...t, dueDate: newDate || null } as any : t));
    try {
      const res = await api.updateWorkItemDueDate(taskId, newDate || null);
      if (res.success) {
        toast.success('Due date updated!');
      } else {
        toast.error(res.message || 'Failed to update due date');
        fetchTasks();
      }
    } catch (err: any) {
      toast.error(err.message || 'Error updating due date');
      fetchTasks();
    }
  };

  const handleInlineAssigneeChange = async (taskId: number, newAssigneeId: number | '') => {
    const assignedEmployee = employees.find((e: any) => e.id === newAssigneeId);
    setTasks(prev => prev.map(t =>
      t.id === taskId
        ? { ...t, assignedToUserId: newAssigneeId === '' ? null : newAssigneeId, assignedTo: newAssigneeId === '' ? null : (assignedEmployee?.name || t.assignedTo) } as any
        : t
    ));
    try {
      const res = await api.reassignWorkItem(taskId, newAssigneeId === '' ? null : Number(newAssigneeId));
      if (res.success) {
        toast.success('Task reassigned!');
        fetchTasks();
      } else {
        toast.error(res.message || 'Failed to reassign task');
        fetchTasks();
      }
    } catch (err: any) {
      toast.error(err.message || 'Error reassigning task');
      fetchTasks();
    }
  };

  const handleConfirmFixedBuild = async () => {
    if (!pendingStatusItemId || !pendingStatusValue) return;
    const taskId = pendingStatusItemId;
    const newStatus = pendingStatusValue;
    const fixedBuildVal = selectedFixedBuild || undefined;

    setShowFixedBuildModal(false);

    try {
      const res = await api.updateWorkItemStatus(taskId, {
        status: newStatus,
        fixedBuild: fixedBuildVal
      });
      if (res.success) {
        toast.success('Task status updated successfully!');
        setTasks(prev => prev.map(t => t.id === taskId ? { ...t, status: newStatus as any } : t));
      } else {
        toast.error(res.message || 'Failed to update status');
        fetchTasks();
      }
    } catch (err: any) {
      toast.error(err.message || 'Error updating status');
      fetchTasks();
    } finally {
      setPendingStatusItemId(null);
      setPendingStatusValue('');
      setSelectedFixedBuild('');
      setModalBuildOptions([]);
    }
  };

  const handleCancelFixedBuild = () => {
    setShowFixedBuildModal(false);
    fetchTasks();
    setPendingStatusItemId(null);
    setPendingStatusValue('');
    setSelectedFixedBuild('');
    setModalBuildOptions([]);
  };

  const handleUpdateBugStatus = async (bugId: number, newStatus: string) => {
    try {
      const res = await api.updateBugStatus(bugId, newStatus);
      if (res.success) {
        toast.success('Bug status updated successfully!');
        setBugs(prev => prev.map(b => b.id === bugId ? { ...b, status: newStatus as any } : b));
      } else {
        toast.error(res.message || 'Failed to update status');
      }
    } catch (err: any) {
      toast.error(err.message || 'Error updating status');
    }
  };

  // Exports issues for a single project the employee selects — mirrors PM's
  // per-project "Export CSV" in Projects.tsx. Backend rejects (403) if this
  // employee isn't actually assigned to the chosen project.
  const [exportProjectId, setExportProjectId] = useState<number | ''>('');
  const [exportingProject, setExportingProject] = useState(false);

  const handleExportSelectedProjectCSV = async () => {
    const project = projects.find((p: any) => p.id === exportProjectId);
    setExportingProject(true);
    try {
      const { blob, filename } = await api.exportEmployeeCsv({
        projectId: exportProjectId ? Number(exportProjectId) : undefined,
        status: statusFilters.length > 0 ? statusFilters.join(',') : undefined,
        priority: priorityFilter !== 'all' ? priorityFilter : undefined,
        workType: workTypeFilter !== 'all' ? workTypeFilter : undefined,
      });

      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename || csvFileName(project?.name || 'all-projects', project?.projectNumber || 'my-works'); // server's Content-Disposition name wins
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 100);
    } catch (err: any) {
      toast.error(err.message || "You don't have access to this project");
    } finally {
      setExportingProject(false);
    }
  };

  // ==================== PROJECT-FIRST VIEW (Dev & Testing users) ====================
  // Non-PM users first pick a project card; only then do its works show, with
  // quick "Add Module" / "Add Build" actions scoped to that project.
  const projectFirst = !isPM;
  const selectedProject = projects.find((p: any) => p.id === exportProjectId);
  const [quickCreate, setQuickCreate] = useState<null | 'module' | 'build'>(null);
  const [quickName, setQuickName] = useState('');
  const [quickSaving, setQuickSaving] = useState(false);
  const [projectModules, setProjectModules] = useState<ModuleDto[]>([]);
  const [projectBuilds, setProjectBuilds] = useState<SoftwareBuildDto[]>([]);

  const loadProjectMeta = async (projectId: number) => {
    try {
      const [buildsRes, prodRes] = await Promise.all([api.getBuildsByProject(projectId), api.getProducts(projectId)]);
      setProjectBuilds(buildsRes.success ? buildsRes.data : []);
      if (prodRes.success && prodRes.data.length > 0) {
        const modRes = await api.getModules(prodRes.data[0].id);
        setProjectModules(modRes.success ? modRes.data : []);
      } else {
        setProjectModules([]);
      }
    } catch (_) {
      setProjectBuilds([]);
      setProjectModules([]);
    }
  };

  // Project description is often empty; fall back to the project's product description (what the PM view shows)
  const [productDescByProject, setProductDescByProject] = useState<Record<number, string>>({});
  useEffect(() => {
    if (!projectFirst || projects.length === 0) return;
    Promise.all(projects.map(async (p: any) => {
      try {
        const r = await api.getProducts(p.id);
        const d = r.success ? r.data.find(x => x.description)?.description : '';
        return [p.id, d || ''] as const;
      } catch { return [p.id, ''] as const; }
    })).then(entries => setProductDescByProject(Object.fromEntries(entries)));
  }, [projects]);

  useEffect(() => {
    if (exportProjectId) loadProjectMeta(Number(exportProjectId));
    else { setProjectBuilds([]); setProjectModules([]); }
  }, [exportProjectId]);

  const handleQuickCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = quickName.trim();
    if (!exportProjectId || !quickCreate) return;
    if (!name) { toast.error(quickCreate === 'module' ? 'Module name is required' : 'Build number is required'); return; }
    setQuickSaving(true);
    try {
      if (quickCreate === 'build') {
        if (projectBuilds.some(b => b.buildNumber.toLowerCase() === name.toLowerCase())) {
          toast.error('This build number already exists for the project');
          return;
        }
        const res = await api.createBuild(name, Number(exportProjectId));
        if (!res.success) { toast.error(res.message || 'Failed to create build'); return; }
        toast.success('Build created successfully!');
      } else {
        const prodRes = await api.getProducts(Number(exportProjectId));
        if (!prodRes.success || prodRes.data.length === 0) { toast.error('This project has no product to add a module to'); return; }
        const res = await api.createModule(name, undefined, prodRes.data[0].id);
        if (!res.success) { toast.error(res.message || 'Failed to create module'); return; }
        toast.success('Module created successfully!');
      }
      setQuickCreate(null);
      setQuickName('');
      loadProjectMeta(Number(exportProjectId));
    } catch (err: any) {
      toast.error(err.message || 'Failed to create');
    } finally {
      setQuickSaving(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Fetch tasks from server when filter/page changes
  const fetchTasks = async () => {
    setTasksLoading(true);
    try {
      const res = await api.getMyWorkItemsPaged({
        page: taskPage,
        pageSize: ITEMS_PER_PAGE,
        status: statusFilters.length > 0 ? statusFilters.join(',') : undefined,
        dueDate: dateFilter || undefined,
        search: searchQuery || undefined,
        workType: workTypeFilter !== 'all' ? workTypeFilter : undefined,
        priority: priorityFilter !== 'all' ? priorityFilter : undefined,
        projectId: exportProjectId ? Number(exportProjectId) : undefined,
      });
      if (res.success) {
        setTasks(res.data.items);
        setTasksTotalCount(res.data.totalCount);
        setTasksTotalPages(res.data.totalPages);
      }
    } catch (err: any) {
      console.error('Failed to fetch tasks:', err);
    } finally {
      setTasksLoading(false);
    }
  };

  // Debounce search text so we don't fire an API call on every keystroke
  const debouncedSearchQuery = useDebounce(searchQuery, 400);

  // Reset page to 1 when task filters change
  useEffect(() => {
    setTaskPage(1);
  }, [debouncedSearchQuery, statusFilters, dateFilter, workTypeFilter, priorityFilter, exportProjectId]);

  // Re-fetch tasks when page or filters change (but skip initial mount — fetchData handles it)
  const isFirstRender = React.useRef(true);
  useEffect(() => {
    if (isFirstRender.current) { isFirstRender.current = false; return; }
    fetchTasks();
  }, [taskPage, debouncedSearchQuery, statusFilters, dateFilter, workTypeFilter, priorityFilter, exportProjectId]);

  if (loading) {
    return (
      <div className="loading-center">
        <Loader2 className="spinner" size={28} color="var(--primary)" />
        <span>Loading your workspace...</span>
      </div>
    );
  }

  // Tasks are already filtered + paginated by server
  // Safety net: when a project is selected, never show another project's works
  // (even if the server ignored the projectId filter).
  const filteredTasks = exportProjectId ? tasks.filter(t => t.projectId === Number(exportProjectId)) : tasks;
  const shownInvolved = exportProjectId ? involvedTasks.filter(t => t.projectId === Number(exportProjectId)) : involvedTasks;
  const visibleTotalCount = exportProjectId && filteredTasks.length < tasks.length ? filteredTasks.length : tasksTotalCount;
  const paginatedTasks = filteredTasks;
  const totalTaskPages = tasksTotalPages;

  return (
    <div className="page-enter mw-root">
      <style>{`
        .mw-root { min-width: 0; max-width: 100%; }
        .mw-root .glass-panel { min-width: 0; max-width: 100%; }
        .mw-root .page-header { gap: 16px; margin-bottom: 20px; flex-wrap: wrap; }
        .mw-root .page-header-actions { flex-shrink: 1; }
        .mw-root .table-container { max-width: 100%; max-height: 690px; min-height: 240px; overflow: auto; }
        .mw-root .custom-table { min-width: 1500px; width: max-content; }
        .mw-root .custom-table th { position: sticky; top: 0; z-index: 2; white-space: nowrap; }
        .mw-root .custom-table td { white-space: nowrap; }
        .mw-root .custom-table td { padding-top: 10px; padding-bottom: 10px; }
      `}</style>
      <div className="page-header">
        <div>
          <h1>My Works</h1>
          <p style={{ color: 'var(--text-muted)' }}>Your assigned tasks and bugs — all in one place.</p>
        </div>
        <div className="page-header-actions" style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
          <button className="btn btn-primary" onClick={() => { setShowCreateFunctional(true); setCreateAnother(false); }} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 20px', fontWeight: 600 }}>
            <PlusCircle size={18} />
            Create
          </button>
          
          <button
            className="btn btn-secondary"
            onClick={handleExportSelectedProjectCSV}
            disabled={exportingProject}
            style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 16px', fontWeight: 600 }}
          >
            <Download size={18} />
            {exportingProject ? 'Exporting…' : 'Export Project'}
          </button>
          
          <select
            className="form-select"
            value={exportProjectId}
            onChange={(e) => setExportProjectId(e.target.value === '' ? '' : Number(e.target.value))}
            style={{ padding: '0 14px', fontSize: '0.9rem', height: '42px', minWidth: '180px', maxWidth: '240px', cursor: 'pointer' }}
          >
            <option value="">All projects</option>
            {projects.map((p: any) => (
              <option key={p.id} value={p.id}>{p.name} ({p.projectNumber})</option>
            ))}
          </select>
          
          <button className="btn btn-secondary" onClick={fetchData} style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '10px 16px', fontWeight: 600 }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 2v6h-6"></path><path d="M3 12a9 9 0 0 1 15-6.7L21 8"></path><path d="M3 22v-6h6"></path><path d="M21 12a9 9 0 0 1-15 6.7L3 16"></path></svg>
            Sync Work
          </button>
        </div>
      </div>

      {projectFirst && !exportProjectId && (
        <div className="glass-panel" style={{ padding: '24px', marginBottom: '24px' }}>
          <h3 style={{ marginBottom: '16px', fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-primary)' }}>
            Projects <span style={{ background: 'var(--primary-glow)', color: 'var(--primary-hover)', borderRadius: '999px', padding: '2px 10px', fontSize: '0.8rem', fontWeight: 600, marginLeft: 8 }}>{projects.length}</span>
          </h3>
          {projects.length === 0 ? (
            <p style={{ color: 'var(--text-muted)' }}>No projects assigned to you yet.</p>
          ) : (
            <div className="table-container" style={{ maxHeight: 'none', minHeight: 0, overflowY: 'visible' }}>
              <table className="custom-table" style={{ minWidth: 0, width: '100%' }}>
                <thead>
                  <tr>
                    <th>Project Code</th>
                    <th>Project Name</th>
                    <th>Description</th>
                    <th>Created On</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {projects.map((p: any) => (
                    <tr key={p.id} onClick={() => setExportProjectId(p.id)} style={{ cursor: 'pointer' }}>
                      <td><span className="badge badge-testing" style={{ fontWeight: 700 }}>{p.projectNumber}</span></td>
                      <td style={{ fontWeight: 600 }}>{p.name}</td>
                      <td style={{ color: 'var(--text-muted)', maxWidth: '300px', overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.description || productDescByProject[p.id] || 'No description provided.'}</td>
                      <td>{p.createdAt ? fmtDMY(new Date(p.createdAt)) : '—'}</td>
                      <td><span style={{ color: 'var(--primary)', fontWeight: 600 }}>View →</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
      <>
      {projectFirst && selectedProject && (
        <div className="glass-panel" style={{ padding: '14px 18px', marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondary" onClick={() => setExportProjectId('')} style={{ padding: '4px 10px', fontSize: '0.78rem' }}>
            ← Back to projects
          </button>
          <span style={{ fontWeight: 700 }}>{selectedProject.name}</span>
          <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--primary)' }}>{selectedProject.projectNumber}</span>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            {projectModules.length} modules · {projectBuilds.length} builds
          </span>
          <div style={{ marginLeft: 'auto', display: 'flex', gap: '8px' }}>
            <button type="button" className="btn btn-secondary" onClick={() => { setQuickName(''); setQuickCreate('module'); }} style={{ padding: '6px 12px', fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <Plus size={14} /> Add Module
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => { setQuickName(''); setQuickCreate('build'); }} style={{ padding: '6px 12px', fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <Plus size={14} /> Add Build
            </button>
          </div>
        </div>
      )}

      {/* Search and Filters */}
      <div className="search-filter-bar">
        <div className="search-input-wrapper" style={{ flex: 1, minWidth: '280px' }}>
          <Search size={16} />
          <input
            type="text"
            className="form-input"
            placeholder="Search tasks and bugs by title, code, or project..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ paddingLeft: '42px' }}
          />
        </div>
        {/* Checkbox Multi-Select Status Dropdown */}
        <div style={{ position: 'relative', width: '180px' }}>
          <button
            type="button"
            className="form-select"
            onClick={() => setStatusDropdownOpen(!statusDropdownOpen)}
            style={{
              width: '180px',
              textAlign: 'left',
              textOverflow: 'ellipsis',
              overflow: 'hidden',
              whiteSpace: 'nowrap',
              background: 'var(--bg-input)',
              border: '1px solid var(--border-soft)',
              borderRadius: 'var(--radius-md)',
              height: '42px',
              padding: '0 30px 0 16px',
              fontSize: '0.95rem',
              cursor: 'pointer'
            }}
          >
            {statusFilters.length === 0 
              ? 'All Statuses' 
              : `${statusFilters.length} Selected`}
          </button>

          {statusDropdownOpen && (
            <>
              <div 
                onClick={() => setStatusDropdownOpen(false)} 
                style={{ position: 'fixed', inset: 0, zIndex: 998 }}
              />
              <div 
                className="glass-panel" 
                style={{
                  position: 'absolute',
                  top: '46px',
                  left: 0,
                  right: 0,
                  zIndex: 999,
                  background: '#FFFFFF',
                  border: '1px solid var(--border-soft)',
                  borderRadius: 'var(--radius-md)',
                  boxShadow: 'var(--shadow-lg)',
                  padding: '12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                  maxHeight: '260px',
                  overflowY: 'auto'
                }}
              >
                {[
                  { id: 'assigned', label: 'Assigned' },
                  { id: 'in_progress', label: 'In-progress' },
                  { id: 'completed', label: 'Completed' },
                  { id: 'testing_in_progress', label: 'Testing-in-progress' },
                  { id: 'bugs', label: 'Bugs' },
                  { id: 'open', label: 'Open' },
                  { id: 'fixed', label: 'Fixed' },
                  { id: 'reopen', label: 'Re-open' },
                  { id: 'testing_completed', label: 'Testing completed' },
                  { id: 'released', label: 'Released' },
                  { id: 'future_release', label: 'Moved to future release' }
                ].map((item) => {
                  const checked = statusFilters.includes(item.id);
                  return (
                    <label 
                      key={item.id} 
                      style={{ 
                        display: 'flex', 
                        alignItems: 'center', 
                        gap: '8px', 
                        cursor: 'pointer',
                        fontSize: '0.85rem',
                        fontWeight: 500,
                        color: 'var(--text-primary)',
                        padding: '4px 6px',
                        borderRadius: '4px',
                        transition: 'background-color 0.15s'
                      }}
                      onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--primary-glow)'}
                      onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {
                          if (checked) {
                            setStatusFilters(prev => prev.filter(x => x !== item.id));
                          } else {
                            setStatusFilters(prev => [...prev, item.id]);
                          }
                        }}
                        style={{
                          accentColor: 'var(--primary)',
                          width: '15px',
                          height: '15px',
                          cursor: 'pointer'
                        }}
                      />
                      <span>{item.label}</span>
                    </label>
                  );
                })}
                <div style={{ borderTop: '1px solid var(--border-soft)', paddingTop: '8px', marginTop: '4px', display: 'flex', justifyContent: 'space-between' }}>
                  <button 
                    type="button" 
                    onClick={() => setStatusFilters([])}
                    style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '0.75rem', cursor: 'pointer', fontWeight: 600 }}
                  >
                    Clear All
                  </button>
                  <button 
                    type="button" 
                    onClick={() => setStatusDropdownOpen(false)}
                    style={{ background: 'none', border: 'none', color: 'var(--primary)', fontSize: '0.75rem', cursor: 'pointer', fontWeight: 700 }}
                  >
                    Apply
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
        <select
          className="form-select"
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          style={{ width: '180px' }}
        >
          <option value="all">All Priorities</option>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="critical">Critical</option>
        </select>

        <select
          className="form-select"
          value={workTypeFilter}
          onChange={(e) => setWorkTypeFilter(e.target.value)}
          style={{ width: '180px' }}
        >
          <option value="all">All Work Types</option>
          <option value="Task">Tasks</option>
          <option value="Bug">Bugs</option>
          <option value="Epic">Epics</option>
          <option value="Functional Requirements">Functional Requirements</option>
          <option value="Design Update">Design Updates</option>
        </select>

        {/* Date Filter */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <DateInput className="form-input"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            style={{
              width: '150px',
              height: '42px',
              cursor: 'pointer',
              padding: '0 10px'
            }}
          />
          {dateFilter && (
            <button 
              type="button" 
              onClick={() => setDateFilter('')}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--danger)',
                cursor: 'pointer',
                fontWeight: 600,
                fontSize: '0.82rem',
                whiteSpace: 'nowrap'
              }}
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Queue count header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
        <span style={{ fontWeight: 700, fontSize: '1rem' }}>
          My Work Items
        </span>
        <span style={{ background: 'var(--primary-glow)', color: 'var(--primary-hover)', borderRadius: '999px', padding: '2px 10px', fontSize: '0.8rem', fontWeight: 600 }}>
          {visibleTotalCount} items
        </span>
      </div>

      {/* UNIFIED QUEUE: JIRA-Style Tables */}
      {filteredTasks.length === 0 ? (
        <div className="empty-state glass-panel" style={{ padding: '80px 20px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px', position: 'relative' }}>
          <div className="empty-state-icon" style={{ background: 'transparent', width: '80px', height: '80px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)', marginBottom: '8px' }}>
            <div style={{ position: 'relative' }}>
              <CheckSquare size={48} strokeWidth={1.5} />
              <div style={{ position: 'absolute', top: '-10px', left: '-20px', width: '4px', height: '4px', background: 'var(--primary)', borderRadius: '50%' }} />
              <div style={{ position: 'absolute', top: '10px', right: '-25px', width: '6px', height: '6px', border: '1px solid var(--primary)', borderRadius: '50%' }} />
              <div style={{ position: 'absolute', bottom: '-15px', left: '10px', width: '3px', height: '3px', background: 'var(--primary)', borderRadius: '50%' }} />
            </div>
          </div>
          <div>
            <h3 style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '10px' }}>No work items found</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>You're all caught up! New tasks and bugs will appear here.</p>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '30px' }}>
          
          {/* TASKS TABLE */}
          {filteredTasks.length > 0 && (
            <div className="glass-panel" style={{ padding: '24px' }}>
              <h3 style={{ marginBottom: '16px', fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-primary)' }}>Work Items Queue</h3>
              <div className="table-container">
                <table className="custom-table">
                  <thead>
                    <tr>
                      <th style={{ width: '40px' }}><input type="checkbox" disabled /></th>
                      <th>Work</th>
                      <th>Product</th>
                      <th>Module</th>
                      <th>Assignee</th>
                      <th>Reporter</th>
                      <th>Priority</th>
                      <th>Status</th>
                      <th>Build Info</th>
                      <th>Created</th>
                      <th>Updated</th>
                      <th>Due Date</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedTasks.map((item) => {
                      return (
                        <tr key={`task-${item.id}`}>
                          <td><input type="checkbox" /></td>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              {renderWorkTypeIcon(item.workType)}
                              <a
                                onClick={() => navigate(`/workitems/${item.workNumber || item.id}`)}
                                style={{
                                  color: 'var(--primary)',
                                  fontWeight: 700,
                                  textDecoration: 'underline',
                                  cursor: 'pointer',
                                  whiteSpace: 'nowrap'
                                }}
                              >
                                {item.workNumber}
                              </a>
                            </div>
                          </td>
                          <td>
                            <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                              {item.productName || item.projectName || '—'}
                            </span>
                          </td>
                          <td>
                            <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                              {item.moduleName || '—'}
                            </span>
                          </td>
                          <td>
                            <select
                              className="form-select"
                              value={item.assignedToUserId ?? ''}
                              onChange={(e) => handleInlineAssigneeChange(item.id, e.target.value === '' ? '' : Number(e.target.value))}
                              style={{
                                padding: '4px 8px',
                                fontSize: '0.82rem',
                                width: 'auto',
                                minWidth: '130px',
                                height: 'auto',
                                borderRadius: '4px'
                              }}
                            >
                              <option value="">Unassigned</option>
                              {employees.map((emp: any) => (
                                <option key={emp.id} value={emp.id}>{emp.name}</option>
                              ))}
                            </select>
                          </td>
                          <td>{renderUserAvatarAndName(item.createdBy)}</td>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              {renderPriorityIcon(item.priority)}
                              <span style={{ textTransform: 'capitalize', fontWeight: 500 }}>{item.priority}</span>
                            </div>
                          </td>
                          <td>
                            <select
                              className="form-select"
                              value={normalizeWorkItemStatus(item.status)}
                              onChange={(e) => handleUpdateTaskStatus(item.id, e.target.value)}
                              style={{
                                padding: '4px 8px',
                                fontSize: '0.82rem',
                                width: 'auto',
                                minWidth: '130px',
                                height: 'auto',
                                borderRadius: '4px'
                              }}
                            >
                              <option value="assigned">Assigned</option>
                              <option value="in_progress">In-progress</option>
                              <option value="completed">Completed</option>
                              <option value="testing_in_progress">Testing-in-progress</option>
                              <option value="bugs">Bugs</option>
                              <option value="open">Open</option>
                              <option value="fixed">Fixed</option>
                              <option value="reopen">Re-open</option>
                              <option value="testing_completed">Testing completed</option>
                              <option value="released">Released</option>
                              <option value="future_release">Moved to future release</option>
                            </select>
                          </td>
                          <td>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', fontSize: '0.8rem' }}>
                              {item.raisedBuild && (
                                <span style={{ color: 'var(--text-secondary)' }}>
                                  <strong style={{ color: '#fb923c' }}>R:</strong> {item.raisedBuild}
                                </span>
                              )}
                              {item.fixedBuild && (
                                <span style={{ color: 'var(--text-secondary)' }}>
                                  <strong style={{ color: '#34d399' }}>F:</strong> {item.fixedBuild}
                                </span>
                              )}
                              {!item.raisedBuild && !item.fixedBuild && <span>—</span>}
                            </div>
                          </td>
                          <td>{fmtDMY(new Date(item.createdAt))}</td>
                          <td>{item.updatedAt ? fmtDMY(new Date(item.updatedAt)) : fmtDMY(new Date(item.createdAt))}</td>
                          <td>
                            <DateInput className="form-input"
                              value={item.dueDate ? item.dueDate.substring(0, 10) : ''}
                              onChange={(e) => handleInlineDueDateChange(item.id, e.target.value)}
                              style={{ padding: '4px 8px', fontSize: '0.82rem', width: 'auto', height: 'auto', borderRadius: '4px' }}
                            />
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <div style={{ display: 'flex', gap: '6px', justifyContent: 'center' }}>
                              <button
                                type="button"
                                className="btn btn-secondary"
                                onClick={() => navigate(`/workitems/${item.workNumber || item.id}`)}
                                style={{ padding: '4px 8px', fontSize: '0.75rem', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                                title="View details"
                              >
                                View
                              </button>
                              {(item.createdByUserId === user?.userId || item.assignedToUserId === user?.userId) && (
                                <>
                                  <button
                                    type="button"
                                    className="btn btn-secondary"
                                    onClick={() => handleOpenEditTask(item)}
                                    style={{ padding: '4px 8px', fontSize: '0.75rem', background: 'rgba(99,102,241,0.1)', color: '#6366f1', border: '1px solid rgba(99,102,241,0.25)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                                    title="Edit task"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-danger"
                                    onClick={() => handleDeleteTaskFromList(item.id)}
                                    style={{ padding: '4px 8px', fontSize: '0.75rem', background: 'rgba(239, 68, 68, 0.1)', color: 'rgb(239, 68, 68)', border: '1px solid rgba(239, 68, 68, 0.2)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                                    title="Delete task"
                                  >
                                    Delete
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Pagination Controls */}
              {totalTaskPages > 1 && (
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '12px', marginTop: '20px', borderTop: '1px solid var(--border-soft)', paddingTop: '16px' }}>
                  <button
                    className="btn btn-secondary"
                    onClick={() => setTaskPage(prev => Math.max(prev - 1, 1))}
                    disabled={taskPage === 1}
                    style={{ padding: '6px 12px', fontSize: '0.82rem', borderRadius: 'var(--radius-sm)' }}
                  >
                    Previous
                  </button>
                  <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', fontWeight: 500 }}>
                    Page {taskPage} of {totalTaskPages}
                  </span>
                  <button
                    className="btn btn-secondary"
                    onClick={() => setTaskPage(prev => Math.min(prev + 1, totalTaskPages))}
                    disabled={taskPage === totalTaskPages}
                    style={{ padding: '6px 12px', fontSize: '0.82rem', borderRadius: 'var(--radius-sm)' }}
                  >
                    Next
                  </button>
                </div>
              )}
            </div>
          )}

          {/* BUGS TABLE REMOVED */}
        </div>
      )}

      </>

      {/* PREVIOUSLY WORKED ON / INVOLVED TASKS */}
      {shownInvolved.length > 0 && (
        <div style={{ marginTop: '40px', marginBottom: '30px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
            <span style={{ fontWeight: 700, fontSize: '1rem' }}>
              Previously Worked On
            </span>
            <span style={{ background: 'var(--primary-glow)', color: 'var(--primary-hover)', borderRadius: '999px', padding: '2px 10px', fontSize: '0.8rem', fontWeight: 600 }}>
              {shownInvolved.length} items
            </span>
          </div>

          <div className="glass-panel" style={{ padding: '24px' }}>
            <h3 style={{ marginBottom: '16px', fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-primary)' }}>Involved Items Queue</h3>
            <div className="table-container">
              <table className="custom-table">
                <thead>
                  <tr>
                    <th style={{ width: '40px' }}><input type="checkbox" disabled /></th>
                    <th>Work</th>
                    <th>Product</th>
                    <th>Module</th>
                    <th>Current Assignee</th>
                    <th>Reporter</th>
                    <th>Priority</th>
                    <th>Status</th>
                    <th>Build Info</th>
                    <th>Created</th>
                    <th>Updated</th>
                    <th>Due Date</th>
                  </tr>
                </thead>
                <tbody>
                  {shownInvolved.map((item) => {
                    return (
                      <tr key={`involved-${item.id}`}>
                        <td><input type="checkbox" /></td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            {renderWorkTypeIcon(item.workType)}
                            <a
                              onClick={() => navigate(`/workitems/${item.workNumber || item.id}`)}
                              style={{
                                  color: 'var(--primary)',
                                  fontWeight: 700,
                                  textDecoration: 'underline',
                                  cursor: 'pointer',
                                  whiteSpace: 'nowrap'
                              }}
                            >
                              {item.workNumber}
                            </a>
                          </div>
                        </td>
                        <td>
                          <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                            {item.productName || item.projectName || '—'}
                          </span>
                        </td>
                        <td>
                          <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                            {item.moduleName || '—'}
                          </span>
                        </td>
                        <td>{renderUserAvatarAndName(item.assignedTo)}</td>
                        <td>{renderUserAvatarAndName(item.createdBy)}</td>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            {renderPriorityIcon(item.priority)}
                            <span style={{ textTransform: 'capitalize', fontWeight: 500 }}>{item.priority}</span>
                          </div>
                        </td>
                        <td>
                          <span className={`badge badge-${item.status}`} style={{ textTransform: 'uppercase', fontSize: '0.72rem', padding: '3px 8px' }}>
                            {formatWorkItemStatus(item.status)}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', fontSize: '0.8rem' }}>
                            {item.raisedBuild && (
                              <span style={{ color: 'var(--text-secondary)' }}>
                                <strong style={{ color: '#fb923c' }}>R:</strong> {item.raisedBuild}
                              </span>
                            )}
                            {item.fixedBuild && (
                              <span style={{ color: 'var(--text-secondary)' }}>
                                <strong style={{ color: '#34d399' }}>F:</strong> {item.fixedBuild}
                              </span>
                            )}
                            {!item.raisedBuild && !item.fixedBuild && <span>—</span>}
                          </div>
                        </td>
                        <td>{fmtDMY(new Date(item.createdAt))}</td>
                        <td>{fmtDMY(new Date(item.createdAt))}</td>
                        <td>{item.dueDate ? fmtDMY(new Date(item.dueDate)) : '-'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}


      {/* Quick Add Module / Build Modal */}
      {quickCreate && createPortal(
        <div className="modal-overlay" onClick={() => setQuickCreate(null)}>
          <div className="modal-content glass-panel" style={{ maxWidth: '400px' }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>{quickCreate === 'module' ? 'Add Module' : 'Add Build'}</h3>
              <button className="modal-close" onClick={() => setQuickCreate(null)}><X size={20} /></button>
            </div>
            <form onSubmit={handleQuickCreate} style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="form-group">
                <label>{quickCreate === 'module' ? 'Module name' : 'Build number'} <span style={{ color: 'var(--danger)' }}>*</span></label>
                <input
                  autoFocus
                  className="form-input"
                  placeholder={quickCreate === 'module' ? 'e.g. Marketing Strategy' : 'e.g. Build 0.2'}
                  value={quickName}
                  onChange={e => setQuickName(e.target.value)}
                />
              </div>
              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setQuickCreate(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={quickSaving}>{quickSaving ? 'Saving…' : 'Create'}</button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Fixed Build Modal */}
      {showFixedBuildModal && createPortal(
        <div className="modal-overlay" onClick={handleCancelFixedBuild}>
          <div className="modal-content glass-panel" style={{ maxWidth: '400px' }} onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 style={{ margin: 0 }}>Select Fixed Build</h3>
              <button className="modal-close" onClick={handleCancelFixedBuild}><X size={20} /></button>
            </div>
            <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="form-group">
                <label>Fixed Build Number</label>
                <select
                  className="form-select"
                  value={selectedFixedBuild}
                  onChange={e => setSelectedFixedBuild(e.target.value)}
                >
                  <option value="">-- Select Build Number --</option>
                  {modalBuildOptions.map(b => (
                    <option key={b.buildNumber} value={b.buildNumber}>{b.buildNumber}</option>
                  ))}
                </select>
              </div>
              
              <div className="form-group">
                <label>Or enter custom Build Number</label>
                <input 
                  type="text"
                  className="form-input"
                  placeholder="e.g. Build 1.0.1"
                  value={selectedFixedBuild}
                  onChange={e => setSelectedFixedBuild(e.target.value)}
                />
              </div>

              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                <button className="btn btn-secondary" onClick={handleCancelFixedBuild}>Cancel</button>
                <button
                  className="btn btn-primary"
                  onClick={handleConfirmFixedBuild}
                >
                  Submit
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* CREATE FUNCTIONAL REQUIREMENTS MODAL (JIRA STYLE) */}
      {showCreateFunctional && createPortal(
        <div className="modal-overlay">
          <div className="modal-content glass-panel" style={{ maxWidth: '850px', width: '95%', maxHeight: '92vh', overflowY: 'auto', padding: '28px', background: '#FFFFFF', borderRadius: '12px' }}>
            <button type="button" onClick={() => { setShowCreateFunctional(false); setWorkTitleError(''); setProjectSelectError(''); }} style={{ background: '#F8FAFC', border: '1px solid var(--border-medium)', borderRadius: '4px', padding: '4px', cursor: 'pointer', display: 'inline-flex', marginBottom: '12px' }}>
              <X size={14} style={{ color: 'var(--text-secondary)' }} />
            </button>
            
            <h2 style={{ margin: '0 0 4px 0', fontWeight: 800, fontSize: '1.25rem', color: 'var(--primary)' }}>Create Work Item</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.75rem', margin: '0 0 24px 0' }}>Required fields are marked with an asterisk <span style={{ color: 'var(--danger)' }}>*</span></p>

            <form className="jira-form" onSubmit={handleCreateFunctionalRequirement} noValidate style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* Client Selection */}
              <div className="form-group">
                <label htmlFor="funcClient">Client</label>
                <select
                  id="funcClient"
                  className="form-select"
                  value={selectedClientIdForCreation}
                  onChange={(e) => {
                    const clientVal = e.target.value === '' ? '' : Number(e.target.value);
                    setSelectedClientIdForCreation(clientVal);
                    // Reset project and modules if they don't match
                    if (clientVal) {
                      const selectedProj = projects.find((p: any) => p.id === selectedProjectIdForCreation);
                      if (selectedProj && selectedProj.clientId !== clientVal) {
                        setSelectedProjectIdForCreation('');
                        setSelectedProductIdForCreation('');
                        setSelectedModuleIdForCreation('');
                        setProductsForCreation([]);
                        setModulesForCreation([]);
                        setBuildsForCreation([]);
                      }
                    }
                  }}
                >
                  <option value="">Select Client...</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Space / Project / Product selection */}
              <div className="form-group">
                <label htmlFor="funcSpace">Space/ Project/ Product <span style={{ color: 'var(--danger)' }}>*</span></label>
                <select
                  id="funcSpace"
                  className="form-select"
                  value={selectedProjectIdForCreation}
                  onChange={async (e) => {
                    const projIdVal = e.target.value === '' ? '' : Number(e.target.value);
                    setSelectedProjectIdForCreation(projIdVal);
                    setSelectedProductIdForCreation('');
                    setSelectedModuleIdForCreation('');
                    setProductsForCreation([]);
                    setModulesForCreation([]);
                    setBuildsForCreation([]);

                    if (projIdVal) {
                      setProjectSelectError('');
                      // Auto-select Client
                      const proj = projects.find((p: any) => p.id === projIdVal);
                      if (proj && proj.clientId) {
                        setSelectedClientIdForCreation(proj.clientId);
                      }

                      try {
                        // Fetch Project builds
                        const buildsRes = await api.getBuildsByProject(projIdVal);
                        if (buildsRes.success) {
                          setBuildsForCreation(buildsRes.data);
                        }

                        // Fetch Project Products
                        const prodRes = await api.getProducts(projIdVal);
                        if (prodRes.success && prodRes.data.length > 0) {
                          const firstProd = prodRes.data[0];
                          setSelectedProductIdForCreation(firstProd.id);

                          // Load modules for this first product directly
                          const modRes = await api.getModules(firstProd.id);
                          if (modRes.success) {
                            setModulesForCreation(modRes.data);
                          }
                        }
                      } catch (err) {}
                    }
                  }}
                  style={projectSelectError ? { borderColor: 'var(--danger)', boxShadow: '0 0 0 2px rgba(239, 68, 68, 0.2)' } : {}}
                >
                  <option value="">Select Space/Project/Product...</option>
                  {projects
                    .filter((p: any) => !selectedClientIdForCreation || p.clientId === selectedClientIdForCreation)
                    .map((p: any) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.projectNumber})
                      </option>
                    ))}
                </select>
                {projectSelectError && (
                  <div style={{ color: 'var(--danger)', fontSize: '0.8rem', fontWeight: 500, marginTop: '4px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <span style={{ fontSize: '0.9rem', lineHeight: 0 }}>♦</span>
                    <span>{projectSelectError}</span>
                  </div>
                )}
              </div>

              {/* Module selection (Product selection is hidden) */}
              <div className="form-group">
                <label htmlFor="funcModule">Module</label>
                <select
                  id="funcModule"
                  className="form-select"
                  value={selectedModuleIdForCreation}
                  disabled={!selectedProjectIdForCreation}
                  onChange={(e) => {
                    setSelectedModuleIdForCreation(e.target.value === '' ? '' : Number(e.target.value));
                  }}
                >
                  <option value="">Select Module...</option>
                  {modulesForCreation.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.moduleNumber})
                    </option>
                  ))}
                </select>
              </div>

              {/* Work Type & Status Row */}
              <div className="form-grid-2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                {/* Work Type */}
                <div className="form-group">
                  <label htmlFor="funcWorkType">Work type <span style={{ color: 'var(--danger)' }}>*</span></label>
                  <select
                    id="funcWorkType"
                    className="form-select"
                    value={functionalWorkType}
                    onChange={(e) => {
                      setFunctionalWorkType(e.target.value);
                      // new items always start as Open; the assignee moves it to Assigned later
                      setFunctionalStatus('open');
                    }}
                  >
                    {isPM && <option value="Epic">⚡ Epic</option>}
                    <option value="Functional Requirements">⚡ Functional Requirements</option>
                    <option value="Issue">⚠️ Issue</option>
                    <option value="Design Update">⚠️ Design Update</option>
                  </select>
                </div>

                {/* Status */}
                <div className="form-group">
                  <label htmlFor="funcStatus">Status</label>
                  <select
                    id="funcStatus"
                    className="form-select"
                    value={functionalStatus}
                    onChange={(e) => setFunctionalStatus(e.target.value)}
                  >
                    {functionalWorkType === 'Bug' ? (
                      <>
                        <option value="new">New</option>
                        <option value="open">Open</option>
                      </>
                    ) : (
                      <>
                        <option value="open">Open</option>
                        <option value="assigned">Assigned</option>
                        <option value="reopened">Re-open</option>
                        <option value="in_progress">In-progress</option>
                        <option value="future_release">Moved to future release</option>
                        <option value="fixed">Fixed</option>
                        <option value="completed">Resolved</option>
                      </>
                    )}
                  </select>
                </div>
              </div>

              {/* Bug Issue Type Row */}
              {functionalWorkType === 'Bug' && (
                <div className="form-group">
                  <label htmlFor="bugIssueType">Issue Type</label>
                  <select
                    id="bugIssueType"
                    className="form-select"
                    value={bugIssueType}
                    onChange={(e) => setBugIssueType(e.target.value)}
                  >
                    <option value="New">New</option>
                    <option value="Reopen">Reopen</option>
                  </select>
                </div>
              )}

              {/* Build Numbers Row (visible if project selected) */}
              {selectedProjectIdForCreation && (
                <div className="form-grid-2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                  <div className="form-group">
                    <label htmlFor="funcRaisedBuild">Raised Build Number</label>
                    <select
                      id="funcRaisedBuild"
                      className="form-select"
                      value={raisedBuildForCreation}
                      onChange={(e) => setRaisedBuildForCreation(e.target.value)}
                    >
                      <option value="">-- Select Build --</option>
                      {buildsForCreation.map((b) => (
                        <option key={b.id} value={b.buildNumber}>
                          {b.buildNumber}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group">
                    <label htmlFor="funcFixedBuild">Fixed Build Number</label>
                    <select
                      id="funcFixedBuild"
                      className="form-select"
                      value={fixedBuildForCreation}
                      onChange={(e) => setFixedBuildForCreation(e.target.value)}
                    >
                      <option value="">-- Select Build --</option>
                      {buildsForCreation.map((b) => (
                        <option key={b.id} value={b.buildNumber}>
                          {b.buildNumber}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {/* Summary */}
              <div className="form-group">
                <label htmlFor="funcSummary">Summary <span style={{ color: 'var(--danger)' }}>*</span></label>
                <input
                  id="funcSummary"
                  type="text"
                  className="form-input"
                  placeholder="e.g. Implement user login flow validation"
                  value={newWorkTitle}
                  onChange={(e) => {
                    setNewWorkTitle(e.target.value);
                    if (e.target.value.trim()) setWorkTitleError('');
                  }}
                  style={workTitleError ? { borderColor: 'var(--danger)', boxShadow: '0 0 0 2px rgba(239, 68, 68, 0.2)' } : {}}
                />
                {workTitleError && (
                  <div style={{
                    color: 'var(--danger)',
                    fontSize: '0.8rem',
                    fontWeight: 500,
                    marginTop: '4px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}>
                    <span style={{ fontSize: '0.9rem', lineHeight: 0 }}>♦</span>
                    <span>{workTitleError}</span>
                  </div>
                )}
              </div>

              {/* Description */}
              <div className="form-group">
                <label htmlFor="funcDesc">Description</label>
                <div style={{ position: 'relative' }}>
                  <textarea
                    id="funcDesc"
                    className="form-input"
                    rows={4}
                    placeholder="Describe the functional requirement details..."
                    value={newWorkDesc}
                    onChange={(e) => setNewWorkDesc(e.target.value)}
                    style={{ fontSize: '0.92rem', resize: 'vertical' }}
                  />
                  <div style={{ position: 'absolute', bottom: '6px', right: '6px', pointerEvents: 'none' }}>
                    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" xmlns="http://www.w3.org/2000/svg">
                      <path d="M10 2L2 10M10 6L6 10" stroke="#94A3B8" strokeWidth="1.5" strokeLinecap="round"/>
                    </svg>
                  </div>
                </div>
              </div>

              {/* Assignee Selection */}
              <div className="form-group">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label htmlFor="funcAssignee" style={{ marginBottom: 0 }}>Assign To</label>
                </div>
                <select
                  id="funcAssignee"
                  className="form-select"
                  value={newWorkAssignedId}
                  onChange={(e) => setNewWorkAssignedId(e.target.value === '' ? '' : Number(e.target.value))}
                >
                  <option value="">-- Unassigned --</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({emp.email})
                    </option>
                  ))}
                </select>
              </div>

              {/* Priority + Conditional: Severity (Bug) | Epic Color (Epic) | Epic Link (Others) */}
              <div className="form-grid-2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                {/* Priority */}
                <div className="form-group">
                  <label htmlFor="funcPriority">Priority</label>
                  <select
                    id="funcPriority"
                    className="form-select"
                    value={newWorkPriority}
                    onChange={(e) => setNewWorkPriority(e.target.value as any)}
                  >
                    <option value="low">〓 Low</option>
                    <option value="medium">＝ Medium</option>
                    <option value="high">▲ High</option>
                    <option value="critical">▲ Critical</option>
                  </select>
                </div>

                {/* Bug → Severity */}
                {functionalWorkType === 'Bug' && (
                  <div className="form-group">
                    <label htmlFor="funcSeverity">Severity</label>
                    <select
                      id="funcSeverity"
                      className="form-select"
                      value={bugSeverity}
                      onChange={(e) => setBugSeverity(e.target.value)}
                    >
                      <option value="1">1 (Highest)</option>
                      <option value="2">2</option>
                      <option value="3">3</option>
                      <option value="4">4</option>
                      <option value="5">5 (Lowest)</option>
                    </select>
                  </div>
                )}

                {/* Epic → Epic Color */}
                {functionalWorkType === 'Epic' && (
                  <div className="form-group">
                    <label htmlFor="funcEpicColor">Epic Color</label>
                    <select
                      id="funcEpicColor"
                      className="form-select"
                      value={newEpicColor}
                      onChange={(e) => setNewEpicColor(e.target.value)}
                    >
                      <option value="purple">🟣 Purple</option>
                      <option value="blue">🔵 Blue</option>
                      <option value="teal">💠 Teal</option>
                      <option value="green">🟢 Green</option>
                      <option value="orange">🟠 Orange</option>
                      <option value="red">🔴 Red</option>
                    </select>
                  </div>
                )}

                {/* Task/FR/Design → Epic Link */}
                {functionalWorkType !== 'Bug' && functionalWorkType !== 'Epic' && (
                  <div className="form-group">
                    <label htmlFor="funcParent">Epic Link</label>
                    <select
                      id="funcParent"
                      className="form-select"
                      value={functionalParentId}
                      onChange={(e) => setFunctionalParentId(e.target.value === '' ? '' : Number(e.target.value))}
                    >
                      <option value="">No Epic</option>
                      {(selectedProjectIdForCreation
                        ? projects.find((p: any) => p.id === Number(selectedProjectIdForCreation))?.workItems || []
                        : []
                      ).filter((item: any) => item.workType === 'Epic').map((item: any) => (
                        <option key={item.id} value={item.id}>
                          {item.workNumber}
                        </option>
                      ))}
                    </select>
                    <span style={{ color: 'var(--text-disabled)', fontSize: '0.72rem', marginTop: '4px', display: 'block' }}>
                      Link this item to an existing Epic.
                    </span>
                  </div>
                )}
              </div>

              {/* Epic → Epic Name (short label) */}
              {functionalWorkType === 'Epic' && (
                <div className="form-group">
                  <label htmlFor="funcEpicName">Epic Name <span style={{ color: 'var(--text-muted)', fontWeight: 400, fontSize: '0.8rem' }}>(short label shown on cards)</span></label>
                  <input
                    id="funcEpicName"
                    type="text"
                    className="form-input"
                    placeholder="e.g. Auth Flow, Billing, Core UI…"
                    value={newEpicName}
                    onChange={(e) => setNewEpicName(e.target.value)}
                  />
                </div>
              )}

              {/* Due Date & Start Date Row */}
              <div className="form-grid-2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                {/* Start Date */}
                <div className="form-group">
                  <label htmlFor="funcStartDate">Start date</label>
                  <DateInput id="funcStartDate"

                    className="form-input"
                    value={functionalStartDate}
                    onChange={(e) => setFunctionalStartDate(e.target.value)}
                  />
                  <span style={{ color: 'var(--text-disabled)', fontSize: '0.72rem', marginTop: '4px', display: 'block' }}>
                    Allows the planned start date for a piece of work to be set.
                  </span>
                </div>

                {/* Due Date */}
                <div className="form-group">
                  <label htmlFor="funcDueDate">Due date</label>
                  <DateInput id="funcDueDate"

                    className="form-input"
                    value={functionalDueDate}
                    onChange={(e) => setFunctionalDueDate(e.target.value)}
                  />
                </div>
              </div>

              {/* Labels & Team Row */}
              <div className="form-grid-2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                {/* Labels */}
                {showPlatformLabels && (
                <div className="form-group">
                  <label htmlFor="funcLabels">Platform <span style={{ color: 'var(--danger)' }}>*</span></label>
                  <LabelCheckboxes value={functionalLabel} onChange={setFunctionalLabel} />
                  <span style={{ color: 'var(--text-disabled)', fontSize: '0.72rem', display: 'block' }}>
                    One work item is created for each platform selected.
                  </span>
                </div>
                )}

                {/* Team */}
                <div className="form-group">
                  <label htmlFor="funcTeam">Team</label>
                  <select
                    id="funcTeam"
                    className="form-select"
                    value={functionalTeam}
                    onChange={(e) => setFunctionalTeam(e.target.value)}
                  >
                    <option value="">Choose a team</option>
                    <option value="Frontend Team">Frontend Team</option>
                    <option value="Backend Team">Backend Team</option>
                    <option value="QA Team">QA Team</option>
                    <option value="DevOps Team">DevOps Team</option>
                  </select>
                  <span style={{ color: 'var(--text-disabled)', fontSize: '0.72rem', marginTop: '4px', display: 'block' }}>
                    Associates a team to an issue. You can use this field to search.
                  </span>
                </div>
              </div>

              {/* Attachment */}
              <div className="form-group">
                <label>Attachment</label>
                <div 
                  style={{
                    border: '1.5px dashed var(--border-medium)',
                    borderRadius: '8px',
                    padding: '30px 20px',
                    textAlign: 'center',
                    background: '#FAFCFD',
                    position: 'relative',
                    cursor: 'pointer',
                    transition: 'border-color 0.2s, background-color 0.2s'
                  }}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={async (e) => {
                    e.preventDefault();
                    if (!e.dataTransfer.files || e.dataTransfer.files.length === 0) return;
                    setUploadingFiles(true);
                    try {
                      const urls: string[] = [];
                      for (let i = 0; i < e.dataTransfer.files.length; i++) {
                        const file = e.dataTransfer.files[i];
                        const res = await api.uploadAttachment(file);
                        if (res.success) {
                          urls.push(res.data);
                          toast.success(`Attached ${file.name}`);
                        }
                      }
                      setUploadedAttachmentUrls(prev => [...prev, ...urls]);
                    } catch (err: any) {
                      toast.error(err.message || 'Failed to upload attachments');
                    } finally {
                      setUploadingFiles(false);
                    }
                  }}
                >
                  <input
                    type="file"
                    multiple
                    onChange={handleAttachmentUpload}
                    style={{ display: 'none' }}
                    id="jiraFileInput"
                  />
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '1.5rem', color: '#A5B4FC' }}>☁️</span>
                    <span style={{ fontSize: '0.85rem', color: '#475569' }}>
                      Drop files to attach or{' '}
                      <label 
                        htmlFor="jiraFileInput" 
                        style={{
                          display: 'inline-block',
                          padding: '6px 14px',
                          background: '#F1F5F9',
                          border: '1px solid #CBD5E1',
                          borderRadius: '4px',
                          color: '#334155',
                          fontWeight: 700,
                          fontSize: '0.75rem',
                          cursor: 'pointer',
                          marginLeft: '6px',
                          textTransform: 'uppercase',
                          marginBottom: 0
                        }}
                      >
                        BROWSE
                      </label>
                    </span>
                  </div>
                </div>

                {/* Uploaded attachments list */}
                {uploadedAttachmentUrls.length > 0 && (
                  <div style={{ marginTop: '12px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Attached Files:</span>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                      {uploadedAttachmentUrls.map((url, idx) => {
                        const fileName = getAttachmentDisplayName(url);
                        return (
                          <div 
                            key={idx} 
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '8px',
                              background: '#F1F5F9',
                              border: '1px solid var(--border-soft)',
                              borderRadius: '4px',
                              padding: '6px 10px',
                              fontSize: '0.78rem'
                            }}
                          >
                            <a href={encodeURI(`${API_BASE_URL}${url}`)} target="_blank" rel="noopener noreferrer" title={fileName} style={{ color: 'var(--primary)', textDecoration: 'none', fontWeight: 600 }}>
                              📎 {fileName.length > 15 ? fileName.substring(0, 12) + '...' : fileName}
                            </a>
                            <button
                              type="button"
                              onClick={() => setUploadedAttachmentUrls(prev => prev.filter((_, i) => i !== idx))}
                              style={{
                                background: 'none',
                                border: 'none',
                                color: 'var(--danger)',
                                cursor: 'pointer',
                                fontSize: '0.9rem',
                                padding: '0 2px'
                              }}
                            >
                              ✕
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
                {uploadingFiles && (
                  <span style={{ fontSize: '0.78rem', color: 'var(--primary)', marginTop: '6px', display: 'block' }}>
                    ⏳ Uploading files...
                  </span>
                )}
              </div>

              {/* Action Buttons Row */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px', marginTop: '16px', borderTop: '1px solid var(--border-soft)', paddingTop: '20px' }}>
                <button type="button" className="btn btn-secondary" style={{ background: '#FFFFFF', border: '1px solid var(--border-medium)', padding: '8px 24px', fontWeight: 600, fontSize: '0.85rem' }} onClick={() => { setShowCreateFunctional(false); setWorkTitleError(''); setProjectSelectError(''); }}>
                  Cancel
                </button>

                <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                  <button 
                    type="submit" 
                    className="btn btn-secondary" 
                    style={{ background: '#FFFFFF', border: '1px solid var(--border-medium)', color: '#475569', padding: '8px 16px', fontWeight: 600, fontSize: '0.85rem' }}
                    onClick={() => setSubmissionType('copy')}
                    disabled={creatingWorkItem}
                  >
                    {creatingWorkItem && submissionType === 'copy' ? 'Creating...' : 'Create Copy'}
                  </button>
                  <button 
                    type="submit" 
                    className="btn btn-secondary"
                    style={{ background: '#FFFFFF', border: '2px solid var(--primary)', color: 'var(--primary)', padding: '8px 16px', fontWeight: 700, fontSize: '0.85rem' }}
                    onClick={() => setSubmissionType('another')}
                    disabled={creatingWorkItem}
                  >
                    {creatingWorkItem && submissionType === 'another' ? 'Creating...' : 'Create Another'}
                  </button>
                  <button 
                    type="submit" 
                    className="btn btn-primary" 
                    style={{ padding: '8px 24px', fontWeight: 700, fontSize: '0.85rem', background: 'var(--primary)', color: '#FFFFFF', border: 'none' }}
                    onClick={() => setSubmissionType('standard')}
                    disabled={creatingWorkItem}
                  >
                    {creatingWorkItem && submissionType === 'standard' ? 'Creating...' : 'Create'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* EDIT TASK MODAL (own tasks only) */}
      {showEditTask && editingWorkItem && createPortal(
        <div className="modal-overlay" onClick={() => setShowEditTask(false)}>
          <div
            className="modal-content glass-panel"
            style={{ maxWidth: '620px', width: '96%', padding: '0', borderRadius: '16px', overflow: 'hidden' }}
            onClick={e => e.stopPropagation()}
          >
            {/* Header */}
            <div style={{ padding: '20px 24px 16px', background: 'linear-gradient(135deg, rgba(99,102,241,0.12), rgba(139,92,246,0.06))', borderBottom: '1px solid var(--border-soft)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ margin: 0, fontWeight: 800, fontSize: '1.15rem', color: 'var(--text-primary)' }}>Edit Task</h3>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '2px' }}>{editingWorkItem.workNumber} · {editingWorkItem.workType}</div>
              </div>
              <button className="modal-close" onClick={() => setShowEditTask(false)}><X size={20} /></button>
            </div>

            {/* Form */}
            <form onSubmit={handleSaveEditTask} style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: '14px', maxHeight: '75vh', overflowY: 'auto' }}>

              {/* Title */}
              <div className="form-group">
                <label style={{ fontWeight: 700, fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Title <span style={{ color: 'var(--danger)' }}>*</span></label>
                <input
                  className="form-input"
                  value={editTaskTitle}
                  onChange={e => setEditTaskTitle(e.target.value)}
                  placeholder="Task title"
                  required
                />
              </div>

              {/* Description */}
              <div className="form-group">
                <label style={{ fontWeight: 700, fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Description</label>
                <textarea
                  className="form-input"
                  value={editTaskDesc}
                  onChange={e => setEditTaskDesc(e.target.value)}
                  placeholder="Task description"
                  rows={3}
                  style={{ resize: 'vertical', minHeight: '72px' }}
                />
              </div>

              {/* Priority + Status */}
              <div className="form-grid-2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label style={{ fontWeight: 700, fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Priority</label>
                  <select className="form-select" value={editTaskPriority} onChange={e => setEditTaskPriority(e.target.value as any)}>
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label style={{ fontWeight: 700, fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Status</label>
                  <select className="form-select" value={editTaskStatus} onChange={e => setEditTaskStatus(e.target.value)}>
                    <option value="assigned">Assigned</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                    <option value="fixed">Fixed</option>
                    <option value="closed">Closed</option>
                    <option value="reopened">Reopened</option>
                    <option value="future_release">Future Release</option>
                  </select>
                </div>
              </div>

              {/* Assigned To + Due Date */}
              <div className="form-grid-2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label style={{ fontWeight: 700, fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Assigned To</label>
                  <select className="form-select" value={editTaskAssignedId} onChange={e => setEditTaskAssignedId(e.target.value === '' ? '' : Number(e.target.value))}>
                    <option value="">-- Unassigned --</option>
                    {employees.map((emp: any) => (
                      <option key={emp.id} value={emp.id}>{emp.name}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label style={{ fontWeight: 700, fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Due Date</label>
                  <DateInput className="form-input" value={editTaskDueDate} onChange={e => setEditTaskDueDate(e.target.value)} />
                </div>
              </div>

              {/* Labels + Team */}
              <div className="form-grid-2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div className="form-group" style={{ margin: 0 }}>
                  <label style={{ fontWeight: 700, fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Labels</label>
                  <input className="form-input" value={editTaskLabels} onChange={e => setEditTaskLabels(e.target.value)} placeholder="e.g. frontend, api" />
                </div>
                <div className="form-group" style={{ margin: 0 }}>
                  <label style={{ fontWeight: 700, fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Team</label>
                  <input className="form-input" value={editTaskTeam} onChange={e => setEditTaskTeam(e.target.value)} placeholder="e.g. Backend Team" />
                </div>
              </div>

              {/* Bug-specific fields */}
              {editingWorkItem.workType === 'Bug' && (
                <div className="form-grid-2" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label style={{ fontWeight: 700, fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Severity</label>
                    <select className="form-select" value={editTaskSeverity} onChange={e => setEditTaskSeverity(e.target.value)}>
                      <option value="1">1 (Highest)</option>
                      <option value="2">2</option>
                      <option value="3">3</option>
                      <option value="4">4</option>
                      <option value="5">5 (Lowest)</option>
                    </select>
                  </div>
                  <div className="form-group" style={{ margin: 0 }}>
                    <label style={{ fontWeight: 700, fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Issue Type</label>
                    <select className="form-select" value={editTaskIssueType} onChange={e => setEditTaskIssueType(e.target.value)}>
                      <option value="New">New</option>
                      <option value="Reopen">Reopen</option>
                    </select>
                  </div>
                </div>
              )}

              {/* Raised Build */}
              <div className="form-group">
                <label style={{ fontWeight: 700, fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: '#fb923c' }}>Raised Build Number</label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <select
                    className="form-select"
                    value={editBuildsOptions.some(b => b.buildNumber === editTaskRaisedBuild) ? editTaskRaisedBuild : ''}
                    onChange={e => { if (e.target.value) setEditTaskRaisedBuild(e.target.value); }}
                    style={{ flex: 1 }}
                  >
                    <option value="">-- Select Build --</option>
                    {editBuildsOptions.map(b => (
                      <option key={b.buildNumber} value={b.buildNumber}>{b.buildNumber}</option>
                    ))}
                  </select>
                  <input
                    className="form-input"
                    value={editTaskRaisedBuild}
                    onChange={e => setEditTaskRaisedBuild(e.target.value)}
                    placeholder="or type custom"
                    style={{ flex: 1 }}
                  />
                </div>
                {editTaskRaisedBuild && (
                  <div style={{ marginTop: '4px', fontSize: '0.78rem', color: '#fb923c' }}>🟠 {editTaskRaisedBuild}</div>
                )}
              </div>

              {/* Fixed Build */}
              <div className="form-group">
                <label style={{ fontWeight: 700, fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: '#34d399' }}>Fixed Build Number</label>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <select
                    className="form-select"
                    value={editBuildsOptions.some(b => b.buildNumber === editTaskFixedBuild) ? editTaskFixedBuild : ''}
                    onChange={e => { if (e.target.value) setEditTaskFixedBuild(e.target.value); }}
                    style={{ flex: 1 }}
                  >
                    <option value="">-- Select Build --</option>
                    {editBuildsOptions.map(b => (
                      <option key={b.buildNumber} value={b.buildNumber}>{b.buildNumber}</option>
                    ))}
                  </select>
                  <input
                    className="form-input"
                    value={editTaskFixedBuild}
                    onChange={e => setEditTaskFixedBuild(e.target.value)}
                    placeholder="or type custom"
                    style={{ flex: 1 }}
                  />
                </div>
                {editTaskFixedBuild && (
                  <div style={{ marginTop: '4px', fontSize: '0.78rem', color: '#34d399' }}>🟢 {editTaskFixedBuild}</div>
                )}
              </div>

              {/* Attachments */}
              <div className="form-group" style={{ marginTop: '10px' }}>
                <label style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontWeight: 700, fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Attachments</span>
                  <label htmlFor="editTaskFileAttachMW" style={{ cursor: 'pointer', color: 'var(--primary)', fontSize: '0.85rem', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '4px', margin: 0 }}>
                    <Plus size={14} /> Attach Documents
                  </label>
                  <input
                    id="editTaskFileAttachMW"
                    type="file"
                    multiple
                    style={{ display: 'none' }}
                    onChange={handleEditTaskAttachmentUpload}
                  />
                </label>
                {uploadingEditFiles && <p style={{ fontSize: '0.8rem', color: 'var(--primary)' }}>Uploading file(s)...</p>}
                {editTaskAttachmentUrls.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '8px' }}>
                    {editTaskAttachmentUrls.map((url, idx) => {
                      const fileName = getAttachmentDisplayName(url);
                      return (
                        <span key={idx} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: '#F1F5F9', border: '1px solid var(--border-soft)', padding: '4px 8px', borderRadius: '6px', fontSize: '0.8rem' }}>
                          <span style={{ maxWidth: '180px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{fileName}</span>
                          <button
                            type="button"
                            onClick={() => setEditTaskAttachmentUrls(prev => prev.filter((_, i) => i !== idx))}
                            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--danger)', padding: 0 }}
                          >
                            <X size={13} />
                          </button>
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Actions */}
              <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', flexWrap: 'wrap', marginTop: '4px', paddingTop: '12px', borderTop: '1px solid var(--border-soft)' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowEditTask(false)} disabled={savingEditTask}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={savingEditTask} style={{ minWidth: '100px' }}>
                  {savingEditTask ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}

// Helpers for JIRA Table elements
const renderPriorityIcon = (priority: string) => {
  const p = priority.toLowerCase();
  if (p === 'critical' || p === 'high') {
    return <span style={{ color: '#EF4444', fontWeight: 'bold', fontSize: '1.1rem', display: 'flex', alignItems: 'center' }}>⇈</span>;
  }
  if (p === 'medium') {
    return <span style={{ color: '#F59E0B', fontWeight: 'bold', fontSize: '1.1rem', display: 'flex', alignItems: 'center' }}>＝</span>;
  }
  return <span style={{ color: '#3B82F6', fontWeight: 'bold', fontSize: '1.1rem', display: 'flex', alignItems: 'center' }}>↓</span>;
};

const renderWorkTypeIcon = (type?: string) => {
  const t = (type || 'task').toLowerCase();
  if (t.includes('epic') || t.includes('functional') || t.includes('requirement')) {
    return <Zap size={15} fill="#C084FC" color="#A855F7" style={{ flexShrink: 0 }} />;
  }
  if (t.includes('bug')) {
    return <Bug size={15} fill="#FCA5A5" color="#EF4444" style={{ flexShrink: 0 }} />;
  }
  return <CheckSquare size={15} fill="#93C5FD" color="#2563EB" style={{ flexShrink: 0 }} />;
};

const renderUserAvatarAndName = (name?: string) => {
  const displayName = name || 'Unassigned';
  const initials = displayName
    .split(' ')
    .map(n => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  // Array of background colors for avatars to look vibrant
  const colors = ['#1E3A8A', '#0D9488', '#0891B2', '#4F46E5', '#7C3AED', '#DB2777'];
  const charSum = displayName.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
  const color = colors[charSum % colors.length];

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', whiteSpace: 'nowrap' }}>
      <div style={{
        width: '24px', height: '24px',
        borderRadius: '50%',
        background: color,
        color: '#ffffff',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: '0.72rem',
        fontWeight: 800,
        flexShrink: 0
      }}>
        {initials}
      </div>
      <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{displayName}</span>
    </div>
  );
};

const formatWorkItemStatus = (status: string) => {
  if (!status) return '';
  switch (status.toLowerCase()) {
    case 'assigned': return 'Assigned';
    case 'in_progress': return 'In-progress';
    case 'completed': return 'Completed';
    case 'testing_in_progress': return 'Testing-in-progress';
    case 'bugs': return 'Bugs';
    case 'open': return 'Open';
    case 'fixed': return 'Fixed';
    case 'reopen':
    case 'reopened': return 'Re-open';
    case 'testing_completed': return 'Testing completed';
    case 'released': return 'Released';
    // Legacy fallbacks
    case 'pending': return 'Assigned';
    case 'waiting_customer': return 'WAITING FOR CUSTOMER';
    case 'future_release': return 'Future release';
    case 'closed': return 'Released';
    default: return status.toUpperCase().replace(/_/g, ' ');
  }
};
