"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { LeadViewFilter } from "@/lib/analytics/lead-filters";
import {
  BusinessListStateFilters,
  DEFAULT_BUSINESS_QUERY,
} from "@/lib/business/query-builder";

export interface BusinessListStoreState extends BusinessListStateFilters {
  /** Dashboard drill-down filters (date ranges, stale leads and so on) that only the page can apply. */
  viewFilter: LeadViewFilter;
  showStats: boolean;
  showFilters: boolean;
  view: BusinessListView;
  visibleTableColumns: BusinessTableColumn[];
  kanbanScrollLeft: number;
  highlightedBusinessId: string | null;
  highlightRevision: number;
  scrollToHighlightedBusiness: boolean;

  // Actions
  setPage: (page: number) => void;
  setLimit: (limit: number) => void;
  setSortBy: (sortBy: string) => void;
  setSearch: (search: string) => void;
  setCategory: (categoryId: string, categoryName?: string) => void;
  setCity: (city: string) => void;
  setStatus: (status: string) => void;
  setIsActive: (isActive: boolean | undefined) => void;
  setTag: (tagId: string, tagName?: string) => void;
  setAssignee: (assigneeId: string, assigneeName?: string) => void;
  toggleStats: () => void;
  toggleFilters: () => void;
  setView: (view: BusinessListView) => void;
  toggleTableColumn: (column: BusinessTableColumn) => void;
  setKanbanScrollLeft: (scrollLeft: number) => void;
  highlightBusiness: (id: string | number, scrollToItem?: boolean) => void;
  clearBusinessHighlight: (revision: number) => void;
  resetAllFilters: () => void;
  /** Back to how a first visit looks; used on sign-out so the next person starts clean. */
  resetListState: () => void;
  syncFromParams: (filters: Partial<BusinessListStateFilters> & { viewFilter?: LeadViewFilter }) => void;
}

export type BusinessListView = "table" | "kanban";
export type BusinessTableColumn =
  | "category"
  | "city"
  | "responsible"
  | "leadStatus"
  | "activity"
  | "lastFollowUp"
  | "nextFollowUp";

const DEFAULT_TABLE_COLUMNS: BusinessTableColumn[] = [
  "category",
  "city",
  "responsible",
  "leadStatus",
  "activity",
  "lastFollowUp",
  "nextFollowUp",
];

/**
 * The list's filters, sort, page and view are kept for the life of the browser tab, so they are still there after
 * opening a lead and coming back, even across a refresh. A new tab starts from the defaults (latest first).
 */
export const useBusinessListStore = create<BusinessListStoreState>()(persist((set) => ({
  page: DEFAULT_BUSINESS_QUERY.page,
  limit: DEFAULT_BUSINESS_QUERY.limit,
  sortBy: DEFAULT_BUSINESS_QUERY.sortBy,
  search: DEFAULT_BUSINESS_QUERY.search,
  categoryId: DEFAULT_BUSINESS_QUERY.categoryId,
  categoryName: DEFAULT_BUSINESS_QUERY.categoryName,
  city: DEFAULT_BUSINESS_QUERY.city,
  status: DEFAULT_BUSINESS_QUERY.status,
  isActive: DEFAULT_BUSINESS_QUERY.isActive,
  tagId: DEFAULT_BUSINESS_QUERY.tagId,
  tagName: DEFAULT_BUSINESS_QUERY.tagName,
  assigneeId: DEFAULT_BUSINESS_QUERY.assigneeId,
  assigneeName: DEFAULT_BUSINESS_QUERY.assigneeName,
  viewFilter: {},
  showStats: true,
  showFilters: true,
  view: "table",
  visibleTableColumns: DEFAULT_TABLE_COLUMNS,
  kanbanScrollLeft: 0,
  highlightedBusinessId: null,
  highlightRevision: 0,
  scrollToHighlightedBusiness: false,

  // Rule: Pagination: change page only; preserve filters/search/sort/limit
  setPage: (page: number) => set({ page }),

  // Rule: Page-size change: reset page=1 and use new limit
  setLimit: (limit: number) => set({ limit, page: 1 }),

  // Rule: Sorting: reset page=1 and use sortBy=-createdAt or +createdAt
  setSortBy: (sortBy: string) => set({ sortBy, page: 1 }),

  // Rule: Any filter/search change: reset page=1
  setSearch: (search: string) => set({ search, page: 1 }),

  setCategory: (categoryId: string, categoryName?: string) =>
    set({
      categoryId,
      categoryName: categoryName ?? (categoryId ? categoryName : ""),
      page: 1,
    }),

  setCity: (city: string) => set({ city, page: 1 }),

  setStatus: (status: string) => set({ status, page: 1 }),

  setIsActive: (isActive: boolean | undefined) => set({ isActive, page: 1 }),

  setTag: (
    tagId: string,
    tagName?: string // <--- Add this
  ) =>
    set({
      tagId,
      tagName: tagName ?? (tagId ? tagName : ""),
      page: 1,
    }),

  setAssignee: (assigneeId, assigneeName) =>
    set({ assigneeId, assigneeName: assigneeId ? assigneeName ?? "" : "", page: 1 }),

  toggleStats: () => set((state) => ({ showStats: !state.showStats })),

  toggleFilters: () => set((state) => ({ showFilters: !state.showFilters })),

  setView: (view) => set({ view }),

  toggleTableColumn: (column) =>
    set((state) => ({
      visibleTableColumns: state.visibleTableColumns.includes(column)
        ? state.visibleTableColumns.filter((item) => item !== column)
        : [...state.visibleTableColumns, column],
    })),

  setKanbanScrollLeft: (kanbanScrollLeft) => set({ kanbanScrollLeft }),

  highlightBusiness: (id, scrollToItem = false) =>
    set((state) => ({
      highlightedBusinessId: String(id),
      highlightRevision: state.highlightRevision + 1,
      scrollToHighlightedBusiness: scrollToItem,
    })),

  clearBusinessHighlight: (revision) =>
    set((state) =>
      state.highlightRevision === revision
        ? { highlightedBusinessId: null, scrollToHighlightedBusiness: false }
        : state
    ),

  resetAllFilters: () =>
    set({
      search: "",
      categoryId: "",
      categoryName: "",
      city: "",
      status: "",
      isActive: undefined,
      tagId: "",
      tagName: "",
      assigneeId: "",
      assigneeName: "",
      viewFilter: {},
      page: 1,
    }),

  resetListState: () =>
    set({
      ...DEFAULT_BUSINESS_QUERY,
      viewFilter: {},
      showStats: true,
      showFilters: true,
      view: "table",
      visibleTableColumns: DEFAULT_TABLE_COLUMNS,
      kanbanScrollLeft: 0,
      highlightedBusinessId: null,
      scrollToHighlightedBusiness: false,
    }),

  syncFromParams: (params: Partial<BusinessListStateFilters>) =>
    set((state) => ({
      ...state,
      ...params,
    })),
}), {
  name: "hasvik-crm:leads-list",
  version: 1,
  storage: createJSONStorage(() => sessionStorage),
  // Only what the person chose; highlights and scroll position are momentary.
  partialize: (state) => ({
    page: state.page,
    limit: state.limit,
    sortBy: state.sortBy,
    search: state.search,
    categoryId: state.categoryId,
    categoryName: state.categoryName,
    city: state.city,
    status: state.status,
    isActive: state.isActive,
    tagId: state.tagId,
    tagName: state.tagName,
    assigneeId: state.assigneeId,
    assigneeName: state.assigneeName,
    viewFilter: state.viewFilter,
    showStats: state.showStats,
    showFilters: state.showFilters,
    view: state.view,
    visibleTableColumns: state.visibleTableColumns,
  }),
}));
