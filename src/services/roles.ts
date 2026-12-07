/**
 * Display text for a role. The role VALUES ("Employee", "ProductManager", "Marketing", "Both") stay as they are in
 * the JWT, API payloads and route guards; only what the user reads changes.
 */
export const EMPLOYEE_ROLE_LABEL = 'Dev & Testing Team';

export function roleDisplay(role?: string | null): string {
  switch (role) {
    case 'Employee': return EMPLOYEE_ROLE_LABEL;
    case 'ProductManager': return 'Product Manager';
    case 'Marketing':
    case 'MarketingTeam': return 'Marketing Team';
    case 'Both': return `${EMPLOYEE_ROLE_LABEL} / Product Manager`;
    default: return role ?? '';
  }
}
