"""
admin/schemas.py — Pydantic models for all admin panel endpoints.
"""
from typing import Any, Dict, List, Optional
from pydantic import BaseModel
from datetime import datetime


# ── Dashboard ─────────────────────────────────────────────────────────────
class DashboardStats(BaseModel):
    total_users: int
    total_scans: int
    today_scans: int
    threats_detected: int
    safe_analyses: int
    high_risk_analyses: int
    overall_accuracy: Optional[float] = None      # from is_correct field
    false_positive_rate: Optional[float] = None
    avg_processing_time_ms: Optional[float] = None
    connected_llm_providers: int
    running_ai_models: int
    scans_by_module: Dict[str, int]
    scans_by_risk: Dict[str, int]
    active_users_24h: int
    system_health: str = "Healthy"


# ── Users ─────────────────────────────────────────────────────────────────
class UserRecord(BaseModel):
    user_id: str
    email: str
    full_name: Optional[str] = None
    role: str
    created_at: Optional[datetime] = None
    total_scans: int = 0
    last_scan_at: Optional[datetime] = None
    status: str = "active"
    active_sessions: int = 0


# ── LLM Usage ─────────────────────────────────────────────────────────────
class LLMUsageDatapoint(BaseModel):
    date: str
    provider: str
    count: int
    avg_latency: float
    error_rate: float


# ── Module Scan History (from {module}_history) ────────────────────────────
class ModuleScanHistory(BaseModel):
    report_id: str
    user_email: Optional[str] = None
    input_ref: str
    trust_score: float
    risk_level: str
    classification: str
    analyzed_at: Optional[datetime] = None


class PaginatedScanHistory(BaseModel):
    items: List[ModuleScanHistory]
    total: int
    page: int
    size: int


# ── Model Scan History (from model_scan_history) ─────────────────────────
class ModelScanHistoryItem(BaseModel):
    scan_id: Optional[str] = None
    user_id: Optional[str] = "Guest User"
    module: Optional[str] = "unknown"
    model_name: Optional[str] = "unknown"
    model_version: Optional[str] = "1.0.0"
    llm_provider: Optional[str] = None
    input_ref: Optional[str] = ""
    trust_score: Optional[float] = 0.0
    confidence: Optional[float] = 0.0
    risk_level: Optional[str] = "low"
    classification: Optional[str] = "clean"
    is_correct: Optional[bool] = None
    runtime_ms: Optional[int] = 0
    tokens_used: Optional[int] = None
    cost_usd: Optional[float] = None
    status: Optional[str] = "success"
    error_message: Optional[str] = None
    created_at: Optional[str] = None


class PaginatedModelScanHistory(BaseModel):
    items: List[ModelScanHistoryItem]
    total: int
    page: int
    size: int


# ── Model Scan Summary (aggregated per model) ─────────────────────────────
class ModelScanSummary(BaseModel):
    model_name: str
    module: str
    total_scans: int
    avg_confidence: float
    avg_runtime_ms: float
    success_rate: float
    error_rate: float
    avg_trust_score: float
    risk_breakdown: Dict[str, int]


# ── Model Registry ────────────────────────────────────────────────────────
class ModelRegistryEntry(BaseModel):
    model_key: str
    module: str
    display_name: str
    model_version: str
    accuracy: Optional[float] = None
    precision: Optional[float] = None
    recall: Optional[float] = None
    f1: Optional[float] = None
    detection_threshold: float
    llm_provider: Optional[str] = None
    llm_provider_fallback: Optional[str] = None
    is_enabled: bool
    health_status: str
    last_deployed: Optional[str] = None


class ModelRegistryUpdate(BaseModel):
    detection_threshold: Optional[float] = None
    is_enabled: Optional[bool] = None
    llm_provider: Optional[str] = None
    llm_provider_fallback: Optional[str] = None
    model_version: Optional[str] = None


# ── LLM Providers ─────────────────────────────────────────────────────────
class LLMProviderStatus(BaseModel):
    provider_key: str
    display_name: str
    is_enabled: bool
    key_status: str          # "configured" | "missing" | "invalid"
    version: str
    quota_limit: Optional[int] = None
    total_requests: int = 0
    total_errors: int = 0
    success_rate: float = 0.0
    avg_latency_ms: float = 0.0
    last_used: Optional[str] = None
    daily_tokens: int = 0
    monthly_tokens: int = 0
    available_models: List[str] = []
    rpm_used: Optional[int] = None
    rpm_limit: Optional[int] = None
    rpm_resets_in_seconds: Optional[int] = None
    rpd_used: Optional[int] = None
    rpd_limit: Optional[int] = None
    rpd_resets_at: Optional[str] = None
    tpm_used: Optional[int] = None
    tpm_limit: Optional[int] = None
    per_model_quota: List[Dict[str, Any]] = []


class LLMProviderUpdate(BaseModel):
    is_enabled: Optional[bool] = None

class LLMActionRequest(BaseModel):
    api_key: Optional[str] = None
    action: Optional[str] = None


# ── Threat Analytics ──────────────────────────────────────────────────────
class ThreatAnalytics(BaseModel):
    threat_distribution: Dict[str, int]     # classification → count
    module_detections: Dict[str, int]       # module → threat count
    risk_breakdown: Dict[str, int]          # risk_level → count
    daily_trends: List[Dict[str, Any]]      # [{date, count, threats}]
    monthly_trends: List[Dict[str, Any]]    # [{month, count, threats}]
    avg_threat_score: float
    most_targeted_module: str
    false_positives: int
    false_negatives: int
    confidence_distribution: Dict[str, int]  # bucket → count


# ── Security & Audit ──────────────────────────────────────────────────────
class LoginHistoryItem(BaseModel):
    user_id: Optional[str] = None
    email: str
    ip_address: str
    success: bool
    event_type: Optional[str] = None
    timestamp: str


class SecurityEvent(BaseModel):
    event_type: str
    description: str
    severity: str       # "low" | "medium" | "high" | "critical"
    ip_address: Optional[str] = None
    user_id: Optional[str] = None
    timestamp: str


class AuditLogEntry(BaseModel):
    action: str
    performed_by: str
    target: Optional[str] = None
    details: Optional[str] = None
    ip_address: Optional[str] = "127.0.0.1"
    status: Optional[str] = "SUCCESS"
    timestamp: str


# ── Backup ────────────────────────────────────────────────────────────────
class BackupJob(BaseModel):
    job_id: str
    backup_type: str        # "database" | "models" | "config" | "reports" | "logs"
    status: str             # "pending" | "running" | "completed" | "failed"
    file_path: Optional[str] = None
    size_bytes: Optional[int] = None
    error_message: Optional[str] = None
    triggered_by: str
    created_at: str
    completed_at: Optional[str] = None


class BackupTriggerRequest(BaseModel):
    backup_type: str = "database"


# ── System Settings ───────────────────────────────────────────────────────
class SystemSettings(BaseModel):
    platform_name: str = "TrustForge AI"
    support_email: str = "support@trustforge.ai"
    max_upload_size_mb: int = 50
    storage_retention_days: int = 90
    mfa_enabled: bool = True
    default_ai_model: str = "trustforge-v2.4"
    default_llm_provider: str = "openai"
    confidence_threshold: float = 0.85
    risk_threshold: float = 0.70
    retry_limit: int = 3
    timeout_seconds: int = 30
    max_token_limit: int = 1024
    temperature: float = 0.1
    email_notifications_enabled: bool = True
    backup_schedule: str = "0 0 * * *"

class SystemSettingsUpdate(BaseModel):
    platform_name: Optional[str] = None
    support_email: Optional[str] = None
    max_upload_size_mb: Optional[int] = None
    storage_retention_days: Optional[int] = None
    mfa_enabled: Optional[bool] = None
    default_ai_model: Optional[str] = None
    default_llm_provider: Optional[str] = None
    confidence_threshold: Optional[float] = None
    risk_threshold: Optional[float] = None
    retry_limit: Optional[int] = None
    timeout_seconds: Optional[int] = None
    max_token_limit: Optional[int] = None
    temperature: Optional[float] = None
    email_notifications_enabled: Optional[bool] = None
    backup_schedule: Optional[str] = None


# ── Reports & Downloads ───────────────────────────────────────────────────
class DownloadHistoryRecord(BaseModel):
    user_id: str
    email: str
    module: str
    format: str
    timestamp: str

class PaginatedDownloadHistory(BaseModel):
    items: List[DownloadHistoryRecord]
    total: int
    page: int
    size: int

class ReportItem(BaseModel):
    report_id: str
    user_email: Optional[str] = None
    module: str
    input_ref: str
    trust_score: float
    risk_level: str
    classification: str
    analyzed_at: Optional[str] = None


class PaginatedReports(BaseModel):
    items: List[ReportItem]
    total: int
    page: int
    size: int


# ── Support Tickets ───────────────────────────────────────────────────────
class SupportTicketMessage(BaseModel):
    sender: str
    message: str
    timestamp: str

class SupportTicket(BaseModel):
    ticket_id: str
    user_id: str
    user_email: str
    subject: str
    category: Optional[str] = "Technical Issues"
    subcategory: Optional[str] = "Scan failed"
    priority: str       # "low" | "normal" | "high" | "urgent"
    status: str         # "open" | "pending" | "resolved" | "closed"
    created_at: str
    assigned_admin: Optional[str] = None
    messages: List[SupportTicketMessage] = []
    attachments: List[str] = []
    resolution_notes: Optional[str] = None

class PaginatedSupportTickets(BaseModel):
    items: List[SupportTicket]
    total: int
    page: int
    size: int

class TicketActionRequest(BaseModel):
    action: str         # "reply" | "assign" | "resolve" | "close" | "delete"
    message: Optional[str] = None
    assignee: Optional[str] = None

# ── Notifications & Profile ───────────────────────────────────────────────
class SystemNotification(BaseModel):
    id: str
    type: str           # "security" | "system" | "user"
    title: str
    message: str
    timestamp: str
    read: bool = False

class AdminProfile(BaseModel):
    account_id: str
    email: str
    role: str
    joined_at: str
    last_login: str
    mfa_enabled: bool
    permissions: List[str]
    active_sessions: List[Dict[str, Any]]

class AdminProfileUpdate(BaseModel):
    email: str

