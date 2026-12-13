export type AiHealthScope = 'project' | 'team' | 'member';
export interface AiKpiItem {
    id: string;
    label: string;
    value: number | string;
    unit?: string | null;
}

export interface AiChartDatum {
    label: string;
    value: number;
}

export interface AiChartItem {
    id: string;
    type: 'pie' | 'donut' | 'bar' | 'line';
    title: string;
    unit?: string;
    data: AiChartDatum[];
}

export interface AiDelayedTaskItem {
    id?: string;
    title?: string;
    due_date?: string | null;
    priority?: string;
    status?: string;
}

export interface AiRecommendationItem {
    title: string;
    description: string;
    priority?: 'high' | 'medium' | 'low' | string;
    evidence?: string[];
    relatedEntityIds?: string[];
}

export interface AiExecutiveSummaryObj {
    projectHealth?: 'on_track' | 'attention_required' | 'at_risk' | 'insufficient_data' | string;
    summary?: string;
    highlights?: string[];
}

export interface AiTeamOption {
    id: string;
    name: string;
}

export interface AiMemberOption {
    id: string;
    name: string;
}

export interface AiDashboardData {
    response_type: 'dashboard';
    dashboard_type: 'project' | 'team' | 'member' | string;
    status: 'available' | 'insufficient_data' | string;
    ai_status?: 'available' | 'unavailable' | 'insufficient_data' | string;
    title: string;
    project_id?: string;
    project_name?: string;
    report_date?: string;
    team_id?: string | null;
    team_name?: string | null;
    member_id?: string | null;
    member_name?: string | null;
    teams?: AiTeamOption[];
    members?: AiMemberOption[];
    kpis: AiKpiItem[];
    charts: AiChartItem[];
    delayed_tasks?: AiDelayedTaskItem[];
    executive_summary?: string | AiExecutiveSummaryObj | null;
    recommendations?: AiRecommendationItem[];
    data_limitations?: string[];
    warnings?: string[];
}