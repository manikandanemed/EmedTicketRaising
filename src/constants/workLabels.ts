// Platform labels shown (as checkboxes) when creating work items for the Sigichai module.
export const WORK_LABELS = ['Web', 'Apple', 'Android'] as const;

// Work types that get split into one item per selected platform.
const PLATFORM_WORK_TYPES = ['Functional Requirements', 'Issue', 'Bug', 'Design Update'];

/** True only for Sigichai (by product/project or module name) AND a platform-applicable work type. */
export const needsPlatformLabels = (workType: string, ...names: (string | undefined | null)[]): boolean =>
  PLATFORM_WORK_TYPES.includes(workType) && names.some(n => (n || '').toLowerCase().includes('sigichai'));
