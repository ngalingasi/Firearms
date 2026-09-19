import client from './client';
import type { Expense, ExpenseItem, PaginatedResponse } from '../types';

export interface ExpenseFilters {
  page?: number;
  limit?: number;
  customer_id?: number;
  date_from?: string;
  date_to?: string;
  search?: string;
}

export interface ExpenseLineItemInput {
  item_id?: number | null;
  description: string;
  unit?: string;
  quantity: number;
  unit_price: number;
  sort_order?: number;
}

export interface CreateExpenseInput {
  customer_id?: number | null;
  expense_date: string;
  notes?: string | null;
  line_items: ExpenseLineItemInput[];
}

// Paginated expense list responses also carry a grand total for the filtered set
export interface ExpenseListResponse extends PaginatedResponse<Expense> {
  grand_total: number;
}

export const expensesApi = {
  // Expense items catalog
  listItems:  (params?: { status?: string })          => client.get<ExpenseItem[]>('/expenses/items', { params }),
  getItem:    (id: number)                            => client.get<ExpenseItem>(`/expenses/items/${id}`),
  createItem: (data: Partial<ExpenseItem>)            => client.post<ExpenseItem>('/expenses/items', data),
  updateItem: (id: number, data: Partial<ExpenseItem>) => client.patch<ExpenseItem>(`/expenses/items/${id}`, data),
  deleteItem: (id: number)                            => client.delete(`/expenses/items/${id}`),

  // Expenses
  list:   (params?: ExpenseFilters)                   => client.get<ExpenseListResponse>('/expenses', { params }),
  get:    (id: number)                                => client.get<Expense>(`/expenses/${id}`),
  create: (data: CreateExpenseInput)                  => client.post<Expense>('/expenses', data),
  update: (id: number, data: Partial<CreateExpenseInput>) => client.patch<Expense>(`/expenses/${id}`, data),
  delete: (id: number)                                => client.delete(`/expenses/${id}`),
};
