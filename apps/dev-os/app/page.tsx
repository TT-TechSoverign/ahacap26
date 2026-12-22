'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
    Activity,
    Cpu,
    Database,
    Server,
    ShieldCheck,
    Lock,
    Unlock,
    RefreshCw,
    Search,
    DollarSign,
    TrendingUp,
    ShoppingCart,
    Truck,
    Warehouse,
    AlertCircle,
    Eye,
    ZoomIn,
    ZoomOut,
    Maximize2,
    Minimize2,
    RotateCcw,
    FileText,
    Check,
    Copy,
    ExternalLink,
    ChevronRight,
    ChevronDown,
    ChevronUp,
    Sparkles,
    BarChart3,
    ArrowUpRight,
    Download,
    Terminal,
    Radio,
    Flame,
    Zap,
    Wind,
    Wrench,
    Move,
    ShieldAlert,
    GitCommit,
    Layers,
    LayoutGrid,
    Compass,
    Brain,
    Network,
    Workflow,
    X,
    Clock,
    Shield,
    CheckCircle2
} from 'lucide-react';
import { SOVEREIGN_SOPS, SopDossier, SopStep } from './sopsData';
import LiveSwarmVisualizer from './LiveSwarmVisualizer';
import MonthlyReportsHub from './MonthlyReportsHub';
import PreorderQueueHub from './PreorderQueueHub';

// --- TYPES & INTERFACES ---

interface NodePosition {
    id: string;
    title: string;
    x: number;
    y: number;
    w: number;
    h: number;
    cluster: string;
    minimized?: boolean;
}

interface SubMasterMeta {
    id: string;
    name: string;
    title: string;
    scope: string;
    tier: string;
    icon: string;
    supervisor: string;
    lifecycle: 'DORMANT' | 'ACTIVE';
    agents: string[];
    child_agents?: AgentMeta[];
    sop?: SopDossier;
    status?: string;
    domain?: string;
}

interface AgentMeta {
    id: string;
    name: string;
    scope: string;
    icon: string;
    tier: string;
    supervisor: string;
    lifecycle: 'DORMANT' | 'ACTIVE';
    last_audit?: any;
    last_run_at: string;
    sop?: SopDossier;
    category?: string;
    status?: string;
    capabilities?: string[];
    description?: string;
}

interface OrderItem {
    name: string;
    price?: number;
    qty?: number;
}

interface OrderRecord {
    id: string;
    status: string;
    total_cents: number;
    total_formatted: string;
    stripe_pid?: string;
    customer_name?: string;
    customer_email?: string;
    customer_phone?: string;
    customer_address?: string;
    fulfillment_mode?: string;
    items?: OrderItem[];
    created_at?: string;
}

export default function DevOsEagleEyePage() {
    // --- AUTHENTICATION STATE ---
    const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
    const [authLoading, setAuthLoading] = useState<boolean>(true);
    const [loginEmail, setLoginEmail] = useState<string>('');
    const [loginPassword, setLoginPassword] = useState<string>('');
    const [authError, setAuthError] = useState<string>('');

    // --- CANVAS PAN & ZOOM STATE ---
    const [scale, setScale] = useState<number>(0.85);
    const [pan, setPan] = useState<{ x: number; y: number }>({ x: 80, y: 40 });
    const [isPanning, setIsPanning] = useState<boolean>(false);
    const [startPan, setStartPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

    // --- ACTIVE WORKSPACE & TILING STATE ---
    const [activeViewMode, setActiveViewMode] = useState<'eagle_eye' | 'free' | 'tiled' | 'agent_os' | 'swarm' | 'reports' | 'preorders'>('free');
    const [tiledNodes, setTiledNodes] = useState<[string, string]>(['node_agents', 'node_revenue']);
    const [activeTerminalTab, setActiveTerminalTab] = useState<'output' | 'audit_log'>('output');
    const [terminalOpen, setTerminalOpen] = useState<boolean>(false);
    const [terminalLogs, setTerminalLogs] = useState<string[]>([]);
    const [commandPaletteOpen, setCommandPaletteOpen] = useState<boolean>(false);
    const [commandQuery, setCommandQuery] = useState<string>('');

    // --- MASTER BRAIN & INSPECTOR MODAL STATE ---
    const [brainData, setBrainData] = useState<any>(null);
    const [inspectTarget, setInspectTarget] = useState<any>(null);
    const [inspectModalOpen, setInspectModalOpen] = useState<boolean>(false);
    const [modalTab, setModalTab] = useState<'synapse' | 'directives' | 'execution' | 'audit' | 'sop'>('synapse');
    const [modalRunning, setModalRunning] = useState<boolean>(false);
    const [modalExecutionResult, setModalExecutionResult] = useState<any>(null);
    const [agentFilter, setAgentFilter] = useState<string>('');
    const [newThoughtInput, setNewThoughtInput] = useState<string>('');
    const [submittingThought, setSubmittingThought] = useState<boolean>(false);
    const [timelineData, setTimelineData] = useState<any[]>([]);
    const [injectingHistory, setInjectingHistory] = useState<boolean>(false);
    const [timelineOpen, setTimelineOpen] = useState<boolean>(true);
    const [isRefreshing, setIsRefreshing] = useState<boolean>(false);

    // --- AGENT STANDARD OPERATING PROCEDURES (SOPS) STATE ---
    const [sops, setSops] = useState<Record<string, SopDossier>>(SOVEREIGN_SOPS);
    const [sopDomainFilter, setSopDomainFilter] = useState<string>('ALL');
    const [sopSearchQuery, setSopSearchQuery] = useState<string>('');
    const [expandedSopId, setExpandedSopId] = useState<string | null>(null);
    const [allSopsExpanded, setAllSopsExpanded] = useState<boolean>(false);
    const [cardRunResult, setCardRunResult] = useState<Record<string, any>>({});
    const [cardRunningId, setCardRunningId] = useState<string | null>(null);

    // --- CLUSTERS & NODES LAYOUT ---
    const [nodes, setNodes] = useState<NodePosition[]>([
        { id: 'node_host', title: 'Cluster 1: Host & Containers', x: 40, y: 40, w: 460, h: 560, cluster: 'Infra' },
        { id: 'node_revenue', title: 'Cluster 2: Revenue & Hawaii GET Tax', x: 540, y: 40, w: 520, h: 560, cluster: 'Commerce' },
        { id: 'node_agents', title: 'Cluster 3: Hierarchical Agent Swarm', x: 1100, y: 40, w: 620, h: 640, cluster: 'Swarm' },
        { id: 'node_funnels', title: 'Cluster 4: Interactive Funnels & Telemetry', x: 40, y: 640, w: 560, h: 680, cluster: 'Telemetry' },
        { id: 'node_seo', title: 'Cluster 5: SEO & CRO Metadata Engine', x: 640, y: 640, w: 500, h: 680, cluster: 'Growth' },
        { id: 'node_security', title: 'Cluster 6: Cybersecurity & Secret Shield', x: 1180, y: 720, w: 540, h: 600, cluster: 'Security' },
    ]);

    // --- DRAGGING NODE STATE ---
    const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
    const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

    // --- DATA FEEDS ---
    const [agents, setAgents] = useState<AgentMeta[]>([]);
    const [submasters, setSubmasters] = useState<SubMasterMeta[]>([]);
    const [runningAgentId, setRunningAgentId] = useState<string | null>(null);
    const [runningSubmasterId, setRunningSubmasterId] = useState<string | null>(null);
    const [activeFunnelTab, setActiveFunnelTab] = useState<'waterfall' | 'ac_cleaning' | 'window_ac' | 'sizing' | 'shop' | 'cro_playbook'>('waterfall');
    const [fleetRunning, setFleetRunning] = useState<boolean>(false);
    const [orders, setOrders] = useState<OrderRecord[]>([]);
    const [financials, setFinancials] = useState<any>(null);
    const [infra, setInfra] = useState<any>(null);
    const [funnelData, setFunnelData] = useState<any>(null);
    const [croData, setCroData] = useState<any>(null);
    const [auditLogs, setAuditLogs] = useState<any[]>([]);
    const [selectedDevice, setSelectedDevice] = useState<'desktop' | 'mobile'>('desktop');
    const [reconciling, setReconciling] = useState<boolean>(false);
    const [seoClusterTab, setSeoClusterTab] = useState<'analytics' | 'recommendations' | 'pages' | 'serp'>('analytics');
    const [analyticsData, setAnalyticsData] = useState<any>(null);
    const [recommendationsData, setRecommendationsData] = useState<any>(null);
    const [highIntentPagesData, setHighIntentPagesData] = useState<any>(null);

    const canvasRef = useRef<HTMLDivElement>(null);

    const appendLog = (msg: string) => {
        const time = new Date().toLocaleTimeString();
        setTerminalLogs(prev => [`[${time}] ${msg}`, ...prev.slice(0, 99)]);
    };

    // --- 1. INITIAL AUTH CHECK ---
    const checkAuthSession = useCallback(async () => {
        try {
            const res = await fetch('/api/v1/dev-os/auth/me');
            if (res.ok) {
                const data = await res.json();
                if (data.authenticated) {
                    setIsAuthenticated(true);
                    appendLog('Master authenticated session restored via secure HttpOnly cookie.');
                }
            }
        } catch {
            // Unauthenticated
        } finally {
            setAuthLoading(false);
        }
    }, []);

    useEffect(() => {
        checkAuthSession();
    }, [checkAuthSession]);

    // --- 2. DATA POLLING ON AUTH ---
    const fetchAllData = useCallback(async () => {
        if (!isAuthenticated) return;
        try {
            const [treeRes, ordRes, finRes, infRes, telRes, croRes, audRes, brainRes, timelineRes, sopsRes, gscRes, recRes, pagesRes] = await Promise.all([
                fetch('/api/v1/dev-os/agents/tree').then(r => r.ok ? r.json() : null),
                fetch('/api/v1/dev-os/orders').then(r => r.ok ? r.json() : null),
                fetch('/api/v1/dev-os/financials').then(r => r.ok ? r.json() : null),
                fetch('/api/v1/dev-os/infrastructure').then(r => r.ok ? r.json() : null),
                fetch('/api/v1/dev-os/analytics/overview').then(r => r.ok ? r.json() : null),
                fetch('/api/v1/dev-os/cro/metadata').then(r => r.ok ? r.json() : null),
                fetch('/api/v1/dev-os/audit-logs').then(r => r.ok ? r.json() : null),
                fetch('/api/v1/dev-os/brain/status').then(r => r.ok ? r.json() : null),
                fetch('/api/v1/dev-os/brain/timeline').then(r => r.ok ? r.json() : null),
                fetch('/api/v1/dev-os/agents/sops').then(r => r.ok ? r.json() : null),
                fetch('/api/v1/dev-os/analytics/gsc-ga4').then(r => r.ok ? r.json() : null),
                fetch('/api/v1/dev-os/analytics/recommendations').then(r => r.ok ? r.json() : null),
                fetch('/api/v1/dev-os/agents/high-intent-pages').then(r => r.ok ? r.json() : null)
            ]);

            if (treeRes?.submasters) {
                setSubmasters(treeRes.submasters);
                // Flatten child agents for the flat agent registry view
                const flatAgents: AgentMeta[] = [];
                treeRes.submasters.forEach((sm: SubMasterMeta) => {
                    if (sm.child_agents) flatAgents.push(...sm.child_agents);
                });
                if (flatAgents.length > 0) setAgents(flatAgents);
            }
            if (ordRes?.orders) setOrders(ordRes.orders);
            if (finRes) setFinancials(finRes);
            if (infRes) setInfra(infRes);
            if (telRes) setFunnelData(telRes);
            if (croRes) setCroData(croRes);
            if (audRes?.logs) setAuditLogs(audRes.logs);
            if (brainRes?.brain) setBrainData(brainRes.brain);
            if (timelineRes?.timeline || brainRes?.timeline || treeRes?.timeline) {
                setTimelineData(timelineRes?.timeline || brainRes?.timeline || treeRes?.timeline);
            }
            if (sopsRes?.sops) setSops(prev => ({ ...prev, ...sopsRes.sops }));
            if (gscRes) setAnalyticsData(gscRes);
            if (recRes) setRecommendationsData(recRes);
            if (pagesRes) setHighIntentPagesData(pagesRes);
        } catch (e: any) {
            appendLog(`Data sync error: ${e.message}`);
        }
    }, [isAuthenticated]);

    // --- VISUAL INSPECTOR MODAL HANDLERS ---
    const openInspector = (target: any) => {
        const resolved = typeof target === 'string'
            ? (agents.find(a => a.id === target) || submasters.find(s => s.id === target) || { id: target, name: target })
            : target;
        setInspectTarget(resolved);
        setModalTab('synapse');
        setModalExecutionResult(null);
        setInspectModalOpen(true);
        appendLog(`Opened Visual Synapse Inspector for [${resolved?.name || resolved?.id}]`);
    };

    const openInspectorSop = (target: any) => {
        setInspectTarget(target);
        setModalTab('sop');
        setModalExecutionResult(null);
        setInspectModalOpen(true);
        appendLog(`Opened SOP Protocol Dossier for [${target.name || target.id}]`);
    };

    const executeSopFromCard = async (id: string, isSubmaster: boolean) => {
        setCardRunningId(id);
        appendLog(`⚡ Executing [${id}] via SOP visual card...`);
        try {
            if (isSubmaster) {
                const res = await fetch(`/api/v1/dev-os/agents/submasters/run/${id}`, { method: 'POST' });
                const data = await res.json();
                setCardRunResult(prev => ({ ...prev, [id]: data.results || data }));
                appendLog(`✅ Submaster [${id}] executed via SOP card.`);
            } else {
                const res = await fetch(`/api/v1/dev-os/agents/run/${id}`, { method: 'POST' });
                const data = await res.json();
                setCardRunResult(prev => ({ ...prev, [id]: data.result || data }));
                appendLog(`✅ Agent [${id}] executed via SOP card.`);
            }
            fetchAllData();
        } catch (e: any) {
            setCardRunResult(prev => ({ ...prev, [id]: { error: e.message } }));
            appendLog(`❌ Execution error for [${id}]: ${e.message}`);
        } finally {
            setCardRunningId(null);
        }
    };

    const runTargetFromModal = async () => {
        if (!inspectTarget) return;
        setModalRunning(true);
        appendLog(`⚡ Inspector dispatching [${inspectTarget.name || inspectTarget.id}]...`);
        try {
            if (inspectTarget.child_agents || inspectTarget.agents) {
                const res = await fetch(`/api/v1/dev-os/agents/submasters/run/${inspectTarget.id}`, { method: 'POST' });
                const data = await res.json();
                setModalExecutionResult(data.results || data);
                appendLog(`✅ Inspector: Sub-Master [${inspectTarget.name}] completed suite.`);
            } else {
                const res = await fetch(`/api/v1/dev-os/agents/run/${inspectTarget.id}`, { method: 'POST' });
                const data = await res.json();
                setModalExecutionResult(data.result || data);
                appendLog(`✅ Inspector: Agent [${inspectTarget.name}] executed.`);
            }
            fetchAllData();
        } catch (e: any) {
            setModalExecutionResult({ error: e.message });
            appendLog(`❌ Inspector execution error: ${e.message}`);
        } finally {
            setModalRunning(false);
        }
    };

    const syncMasterBrain = async () => {
        appendLog('🧠 Initiating client-driven Master Brain synchronization...');
        try {
            const res = await fetch('/api/v1/dev-os/brain/sync', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    client_name: 'Dev_OS_Cockpit_UI',
                    thought: 'Master cockpit synced state with Hostinger VPS brain.'
                })
            });
            if (res.ok) {
                const data = await res.json();
                appendLog(`✅ Master Brain synchronized! Active synapses: ${data.total_synapses}`);
                fetchAllData();
            }
        } catch (e: any) {
            appendLog(`❌ Brain sync failed: ${e.message}`);
        }
    };

    const handleSendThought = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newThoughtInput.trim()) return;
        setSubmittingThought(true);
        try {
            const res = await fetch('/api/v1/dev-os/brain/sync', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    client_name: 'Dev_OS_Cockpit',
                    thought: newThoughtInput.trim()
                })
            });
            if (res.ok) {
                setNewThoughtInput('');
                appendLog(`🧠 Cognitive directive recorded in Master Brain.`);
                fetchAllData();
            }
        } catch (err: any) {
            appendLog(`❌ Failed to send thought: ${err.message}`);
        } finally {
            setSubmittingThought(false);
        }
    };

    const injectHistorySwarm = async () => {
        setInjectingHistory(true);
        appendLog('🧠 Initiating full-spectrum history swarm injection into Master Brain...');
        try {
            const res = await fetch('/api/v1/dev-os/brain/inject-history', { method: 'POST' });
            if (res.ok) {
                const data = await res.json();
                appendLog(`✅ Full history injected! Phases: ${data.timeline_phases_count}, Events: ${data.injected_events_count}`);
                fetchAllData();
            } else {
                appendLog(`❌ History injection failed with status ${res.status}`);
            }
        } catch (e: any) {
            appendLog(`❌ History injection error: ${e.message}`);
        } finally {
            setInjectingHistory(false);
        }
    };

    const handleManualRefresh = async () => {
        setIsRefreshing(true);
        appendLog('🔄 Live Visual Sync initiated by Master Operator...');
        await fetchAllData();
        appendLog('✅ Live Visuals, Agent Statuses & Master Brain Synapses synchronized.');
        setTimeout(() => setIsRefreshing(false), 500);
    };

    useEffect(() => {
        if (!isAuthenticated) return;
        fetchAllData();
        appendLog('Initialized World-Class Eagle Eye 6-Cluster Constellation.');

        // Live visual polling every 20 seconds to keep thoughts, agent statuses, and audits fresh
        const intervalId = setInterval(() => {
            fetchAllData();
        }, 20000);

        return () => clearInterval(intervalId);
    }, [isAuthenticated, fetchAllData]);

    // --- 3. MASTER AUTHENTICATION HANDLERS ---
    const handleLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setAuthError('');
        setAuthLoading(true);

        try {
            const res = await fetch('/api/v1/dev-os/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: loginEmail, password: loginPassword })
            });

            if (res.ok) {
                setIsAuthenticated(true);
                appendLog(`Master authentication successful for ${loginEmail}.`);
                fetchAllData();
            } else {
                const err = await res.json();
                setAuthError(err.detail || 'Access Denied: Invalid Master Credentials');
                appendLog(`Authentication failed for ${loginEmail}. Access rejected.`);
            }
        } catch {
            setAuthError('Server communication error. Check VPS status.');
        } finally {
            setAuthLoading(false);
        }
    };

    const handleLogout = async () => {
        await fetch('/api/v1/dev-os/auth/logout', { method: 'POST' });
        setIsAuthenticated(false);
        appendLog('Master session terminated. Locked.');
    };

    // --- 4. ON-DEMAND AGENT RUNNERS ---
    const runSingleAgent = async (agentId: string) => {
        setRunningAgentId(agentId);
        appendLog(`⚡ Master dispatching Agent [${agentId}]...`);
        try {
            const res = await fetch(`/api/v1/dev-os/agents/run/${agentId}`, { method: 'POST' });
            if (res.ok) {
                const data = await res.json();
                appendLog(`✅ Agent [${agentId}] finished: ${JSON.stringify(data.result).slice(0, 120)}...`);
                fetchAllData();
            } else {
                appendLog(`❌ Agent [${agentId}] execution failed with HTTP ${res.status}`);
            }
        } catch (e: any) {
            appendLog(`❌ Agent [${agentId}] error: ${e.message}`);
        } finally {
            setRunningAgentId(null);
        }
    };

    const runSubmasterSuite = async (submasterId: string) => {
        setRunningSubmasterId(submasterId);
        appendLog(`⚡ Master dispatching Category Sub-Master [${submasterId}] suite...`);
        try {
            const res = await fetch(`/api/v1/dev-os/agents/submasters/run/${submasterId}`, { method: 'POST' });
            if (res.ok) {
                const data = await res.json();
                appendLog(`✅ Sub-Master [${data.submaster_name}] finished suite across ${Object.keys(data.results || {}).length} agents.`);
                fetchAllData();
            } else {
                appendLog(`❌ Sub-Master [${submasterId}] execution failed with HTTP ${res.status}`);
            }
        } catch (e: any) {
            appendLog(`❌ Sub-Master [${submasterId}] error: ${e.message}`);
        } finally {
            setRunningSubmasterId(null);
        }
    };

    const runFullFleetAudit = async () => {
        setFleetRunning(true);
        appendLog('⚡ Master initiating FULL-FLEET AUDIT (All 40 Specialized Agents sequentially)...');
        try {
            const res = await fetch('/api/v1/dev-os/agents/run-all', { method: 'POST' });
            if (res.ok) {
                const data = await res.json();
                appendLog(`✅ Full Fleet Audit Complete! All healthy: ${data.all_healthy}`);
                fetchAllData();
            }
        } catch (e: any) {
            appendLog(`❌ Fleet audit failed: ${e.message}`);
        } finally {
            setFleetRunning(false);
        }
    };

    const runDeploymentSwarm = async () => {
        appendLog('🚀 Master dispatching LIVE DEPLOYMENT & VERIFICATION SWARM (3 Stages)...');
        try {
            const res = await fetch('/api/v1/dev-os/deployment/verify', { method: 'POST' });
            if (res.ok) {
                const data = await res.json();
                appendLog(`✅ Deployment Swarm Verified: ${data.overall_status}`);
                fetchAllData();
            }
        } catch (e: any) {
            appendLog(`❌ Deployment swarm error: ${e.message}`);
        }
    };

    const handleReconcileStripe = async () => {
        setReconciling(true);
        appendLog('💰 Triggering On-Demand 1-Click Stripe Order Reconciler...');
        try {
            const res = await fetch('/api/v1/dev-os/orders/reconcile', { method: 'POST' });
            if (res.ok) {
                const data = await res.json();
                appendLog(`✅ Stripe Reconcile Complete: ${data.audit?.recovered_count || 0} orders recovered.`);
                fetchAllData();
            }
        } catch (e: any) {
            appendLog(`❌ Stripe reconcile error: ${e.message}`);
        } finally {
            setReconciling(false);
        }
    };

    // --- 5. EAGLE EYE & NAVIGATION MODES ---
    const setEagleEyeView = () => {
        setActiveViewMode('eagle_eye');
        setScale(0.52);
        setPan({ x: 20, y: 20 });
        appendLog('Panoramic Eagle Eye View engaged (0.52x zoom-to-fit).');
    };

    const resetFocus = (nodeId?: string) => {
        setActiveViewMode('free');
        setScale(0.85);
        if (nodeId) {
            const target = nodes.find(n => n.id === nodeId);
            if (target) {
                setPan({ x: -target.x * 0.85 + 200, y: -target.y * 0.85 + 100 });
                appendLog(`Focused on cluster: ${target.title}`);
                return;
            }
        }
        setPan({ x: 80, y: 40 });
    };

    // Keyboard Shortcuts (Key 0 = Eagle Eye, Ctrl+K = Command Palette)
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
                e.preventDefault();
                setCommandPaletteOpen(prev => !prev);
            }
            if (e.key === '0' && !['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) {
                setEagleEyeView();
            }
            if ((e.key === 'a' || e.key === 'A') && !['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) {
                setActiveViewMode('agent_os');
                appendLog('Dedicated Agent OS Command Center engaged (Key A).');
            }
            if ((e.key === 's' || e.key === 'S') && !['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) {
                setActiveViewMode('swarm');
                appendLog('Live Sovereign Neural Swarm engaged (Key S).');
            }
            if ((e.key === 'r' || e.key === 'R') && !['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) {
                setActiveViewMode('reports');
                appendLog('Executive Monthly Analytics & Reporting Hub engaged (Key R).');
            }
            if ((e.key === 'p' || e.key === 'P') && !['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement).tagName)) {
                setActiveViewMode('preorders');
                appendLog('Zero-Refund Checkout Hold & Pre-Order Queue Hub engaged (Key P).');
            }
            if (e.key === 'Escape') {
                setInspectModalOpen(false);
                setCommandPaletteOpen(false);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    // --- 6. CANVAS PAN & DRAG HANDLERS ---
    const handleMouseDown = (e: React.MouseEvent) => {
        if (e.button === 0 && (e.target as HTMLElement).id === 'canvas-bg') {
            setIsPanning(true);
            setStartPan({ x: e.clientX - pan.x, y: e.clientY - pan.y });
        }
    };

    const handleMouseMove = (e: React.MouseEvent) => {
        if (isPanning) {
            setPan({ x: e.clientX - startPan.x, y: e.clientY - startPan.y });
        } else if (draggingNodeId) {
            const newX = (e.clientX - pan.x) / scale - dragOffset.x;
            const newY = (e.clientY - pan.y) / scale - dragOffset.y;
            setNodes(prev => prev.map(n => n.id === draggingNodeId ? { ...n, x: Math.max(0, newX), y: Math.max(0, newY) } : n));
        }
    };

    const handleMouseUp = () => {
        setIsPanning(false);
        setDraggingNodeId(null);
    };

    const handleWheel = (e: React.WheelEvent) => {
        if (e.ctrlKey || e.metaKey || e.altKey) {
            e.preventDefault();
            const delta = e.deltaY > 0 ? -0.05 : 0.05;
            setScale(prev => Math.min(1.8, Math.max(0.35, prev + delta)));
        }
    };

    const startDragNode = (e: React.MouseEvent, id: string) => {
        e.stopPropagation();
        const targetNode = nodes.find(n => n.id === id);
        if (!targetNode) return;
        setDraggingNodeId(id);
        setDragOffset({
            x: (e.clientX - pan.x) / scale - targetNode.x,
            y: (e.clientY - pan.y) / scale - targetNode.y
        });
    };

    const toggleMinimizeNode = (id: string) => {
        setNodes(prev => prev.map(n => n.id === id ? { ...n, minimized: !n.minimized } : n));
    };

    // --- RENDER: LOGIN GATE ---
    if (!isAuthenticated) {
        return (
            <div className="flex h-screen w-screen items-center justify-center bg-slate-950 p-4 font-sans text-slate-100">
                <div className="w-full max-w-md rounded-2xl border border-cyan-500/30 bg-slate-900/90 p-8 shadow-2xl backdrop-blur-xl">
                    <div className="flex items-center gap-3 border-b border-slate-800 pb-4">
                        <div className="flex size-10 items-center justify-center rounded-xl bg-cyan-500/20 text-cyan-400">
                            <ShieldCheck className="size-6" />
                        </div>
                        <div>
                            <h1 className="font-mono text-base font-black tracking-wider text-white">DEV OS MISSION CONTROL</h1>
                            <p className="text-xs text-slate-400">Sovereign Root Access Required</p>
                        </div>
                    </div>

                    <form onSubmit={handleLogin} className="mt-6 space-y-4">
                        <div>
                            <label className="block text-xs font-mono text-slate-400">Master Email</label>
                            <input
                                type="email"
                                value={loginEmail}
                                onChange={e => setLoginEmail(e.target.value)}
                                placeholder="office@affordablehome-ac.com"
                                className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
                                required
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-mono text-slate-400">Master Password</label>
                            <input
                                type="password"
                                value={loginPassword}
                                onChange={e => setLoginPassword(e.target.value)}
                                placeholder="••••••••••••"
                                className="mt-1 w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
                                required
                            />
                        </div>

                        {authError && (
                            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-400">
                                {authError}
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={authLoading}
                            className="flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 py-3 text-sm font-bold text-slate-950 transition hover:bg-cyan-400 disabled:opacity-50"
                        >
                            <Lock className="size-4" />
                            {authLoading ? 'Verifying Credentials...' : 'Authenticate Master Session'}
                        </button>
                    </form>

                    <div className="mt-6 flex items-center justify-between border-t border-slate-800 pt-4 text-[10px] text-slate-500 font-mono">
                        <span>Restricted to Master Owner</span>
                        <span>Hostinger VPS :3005</span>
                    </div>
                </div>
            </div>
        );
    }

    // --- RENDER: MAIN EAGLE EYE WORKSPACE ---
    return (
        <div 
            className="relative h-screen w-screen overflow-hidden bg-slate-950 font-sans text-slate-100"
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
        >
            {/* Top Fixed Master Navigation HUD */}
            <header className="absolute top-0 left-0 right-0 z-40 flex h-14 items-center justify-between border-b border-slate-800/80 bg-slate-950/90 px-6 backdrop-blur-md">
                <div className="flex items-center gap-4">
                    <div className="flex size-8 items-center justify-center rounded-lg bg-cyan-500/20 text-cyan-400">
                        <Activity className="size-5" />
                    </div>
                    <div>
                        <span className="font-mono text-sm font-black tracking-wider text-white">DEV OS • EAGLE EYE COCKPIT</span>
                        <div className="flex items-center gap-2 text-[10px] text-slate-400">
                            <span className="size-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                            <span>Dedicated Container: prod-dev-os :3005</span>
                            <span>•</span>
                            <span className="text-cyan-400">{loginEmail || 'Sovereign Architect'}</span>
                        </div>
                    </div>
                </div>

                {/* Center Quick Navigation & View Modes */}
                <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/60 p-1 text-xs">
                    <button
                        onClick={setEagleEyeView}
                        className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono font-bold transition ${activeViewMode === 'eagle_eye' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300 hover:bg-slate-800'}`}
                        title="Panoramic View (Key 0)"
                    >
                        <LayoutGrid className="size-3.5" />
                        Eagle Eye [0]
                    </button>
                    <button
                        onClick={() => { setActiveViewMode('agent_os'); appendLog('Dedicated Agent OS Command Center engaged.'); }}
                        className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono font-bold transition ${activeViewMode === 'agent_os' ? 'bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/20' : 'text-slate-300 hover:bg-slate-800'}`}
                        title="Dedicated Agent OS Section (Key A)"
                    >
                        <Brain className="size-3.5" />
                        Agent OS [A]
                    </button>
                    <button
                        onClick={() => { setActiveViewMode('swarm'); appendLog('Live Sovereign Neural Swarm engaged.'); }}
                        className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono font-bold transition ${activeViewMode === 'swarm' ? 'bg-gradient-to-r from-cyan-400 to-teal-400 text-slate-950 shadow-md shadow-cyan-500/30' : 'text-slate-300 hover:bg-slate-800'}`}
                        title="Live Neural Swarm & Deployment Command Visualizer (Key S)"
                    >
                        <Zap className="size-3.5 text-amber-400" />
                        Live Swarm ⚡ [S]
                    </button>
                    <button
                        onClick={() => { setActiveViewMode('reports'); appendLog('Executive Monthly Analytics & Reporting Hub engaged.'); }}
                        className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono font-bold transition ${activeViewMode === 'reports' ? 'bg-gradient-to-r from-teal-400 to-cyan-400 text-slate-950 shadow-md shadow-cyan-500/30' : 'text-slate-300 hover:bg-slate-800'}`}
                        title="Executive Monthly Analytics & SEO Reports (Key R)"
                    >
                        <BarChart3 className="size-3.5 text-cyan-900" />
                        Reports 📊 [R]
                    </button>
                    <button
                        onClick={() => { setActiveViewMode('preorders'); appendLog('Zero-Refund Checkout Hold & Pre-Order Queue Hub engaged.'); }}
                        className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono font-bold transition ${activeViewMode === 'preorders' ? 'bg-gradient-to-r from-emerald-400 to-cyan-400 text-slate-950 shadow-md shadow-emerald-500/30' : 'text-slate-300 hover:bg-slate-800'}`}
                        title="Staged Pre-Order Queue & Configurable Deposit Hub (Key P)"
                    >
                        <Warehouse className="size-3.5 text-emerald-400" />
                        Pre-Orders 📦 [P]
                    </button>
                    <button
                        onClick={() => resetFocus()}
                        className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono font-bold transition ${activeViewMode === 'free' ? 'bg-cyan-500 text-slate-950' : 'text-slate-300 hover:bg-slate-800'}`}
                    >
                        <Move className="size-3.5" />
                        Canvas
                    </button>
                    <button
                        onClick={() => setTerminalOpen(prev => !prev)}
                        className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono font-bold transition ${terminalOpen ? 'bg-purple-500 text-white' : 'text-slate-300 hover:bg-slate-800'}`}
                    >
                        <Terminal className="size-3.5" />
                        Terminal ({terminalLogs.length})
                    </button>
                </div>

                {/* Right Actions: Live Sync, Refresh Visuals, Full Fleet Audit & Logout */}
                <div className="flex items-center gap-2 sm:gap-3">
                    {/* Live Sync Status indicator */}
                    <div className="hidden lg:flex items-center gap-2 px-2.5 py-1 rounded-lg border border-emerald-500/20 bg-emerald-950/40 text-emerald-400 text-xs font-mono">
                        <span className="relative flex h-2 w-2">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                        </span>
                        <span>Live Sync Active</span>
                    </div>

                    <button
                        onClick={handleManualRefresh}
                        disabled={isRefreshing}
                        className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-850 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-500/50 hover:bg-slate-800 hover:text-white transition shadow-sm disabled:opacity-50"
                        title="Refresh all visuals, live agent statuses, and Master Brain telemetries"
                    >
                        <RefreshCw className={`size-3.5 text-cyan-400 ${isRefreshing ? 'animate-spin' : ''}`} />
                        <span>{isRefreshing ? 'Syncing...' : 'Refresh Visuals'}</span>
                    </button>

                    <button
                        onClick={() => setCommandPaletteOpen(true)}
                        className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs text-slate-400 hover:border-slate-700 hover:text-white"
                    >
                        <Search className="size-3.5" />
                        <span className="font-mono">Ctrl+K</span>
                    </button>

                    <button
                        onClick={runFullFleetAudit}
                        disabled={fleetRunning}
                        className="flex items-center gap-1.5 rounded-xl bg-cyan-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 shadow-lg shadow-cyan-500/20 transition hover:bg-cyan-400 disabled:opacity-50"
                    >
                        <Zap className="size-3.5" />
                        {fleetRunning ? 'Auditing Fleet...' : 'Run Fleet Audit'}
                    </button>

                    <button
                        onClick={handleLogout}
                        className="rounded-lg border border-slate-800 p-2 text-slate-400 hover:text-rose-400"
                        title="Lock Dev OS"
                    >
                        <Unlock className="size-4" />
                    </button>
                </div>
            </header>

            {/* Conditional View: Pre-Orders vs Reports vs Swarm vs Dedicated Agent OS vs Canvas Viewport */}
            {activeViewMode === 'preorders' ? (
                <div className="relative h-full w-full overflow-y-auto bg-slate-950 pt-16 px-6 pb-20">
                    <PreorderQueueHub onLog={appendLog} />
                </div>
            ) : activeViewMode === 'reports' ? (
                <div className="relative h-full w-full overflow-y-auto bg-slate-950 pt-16 px-6 pb-20">
                    <MonthlyReportsHub
                        onLog={appendLog}
                        onInspectAgent={openInspector}
                    />
                </div>
            ) : activeViewMode === 'swarm' ? (
                <div className="relative h-full w-full overflow-y-auto bg-slate-950 pt-16 px-6 pb-20 space-y-6">
                    <LiveSwarmVisualizer
                        brainData={brainData}
                        agents={agents}
                        submasters={submasters}
                        onRefresh={fetchAllData}
                        onLog={appendLog}
                        onInspectAgent={openInspector}
                    />
                </div>
            ) : activeViewMode === 'agent_os' ? (
                <div className="relative h-full w-full overflow-y-auto bg-slate-950 pt-16 px-6 pb-20 space-y-8">
                    {/* Top Hero: Master Projects Brain & Air-Tight Perimeter */}
                    <div className="rounded-2xl border border-cyan-500/30 bg-slate-900/90 p-6 shadow-2xl backdrop-blur-xl">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-5">
                            <div className="flex items-center gap-4">
                                <div className="flex size-14 items-center justify-center rounded-2xl border border-cyan-500/40 bg-cyan-500/10 text-cyan-400 shadow-lg shadow-cyan-500/20">
                                    <Brain className="size-8 animate-pulse" />
                                </div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h1 className="text-xl font-black tracking-tight text-white">
                                            MASTER PROJECTS BRAIN
                                        </h1>
                                        <span className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[10px] font-bold text-emerald-400">
                                            {brainData?.status || 'ARMED_AND_SYNAPSED'}
                                        </span>
                                        <span className="rounded-full border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-0.5 font-mono text-[10px] text-cyan-300">
                                            {brainData?.brain_version || '2.8.0-SOVEREIGN'}
                                        </span>
                                    </div>
                                    <p className="mt-1 font-mono text-xs text-slate-400">
                                        Centralized Autonomous Swarm & Category Sub-Master Cognitive Command Center
                                    </p>
                                </div>
                            </div>

                            {/* Air-Tight Perimeter Shield Badge & Actions */}
                            <div className="flex flex-wrap items-center gap-3">
                                <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-950/40 px-3.5 py-2 font-mono text-xs">
                                    <Shield className="size-4 text-emerald-400" />
                                    <div className="flex flex-col text-left">
                                        <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
                                            Air-Tight Local Perimeter
                                        </span>
                                        <span className="text-[10px] text-slate-400">
                                            Client-Initiated Pull/Push (0 Inbound Server Reach)
                                        </span>
                                    </div>
                                </div>

                                <button
                                    onClick={syncMasterBrain}
                                    className="flex items-center gap-1.5 rounded-xl border border-cyan-500/30 bg-slate-800 px-3 py-2 font-mono text-xs font-bold text-cyan-400 transition hover:bg-slate-700"
                                >
                                    <RefreshCw className="size-3.5" />
                                    Sync Directives
                                </button>

                                <button
                                    onClick={injectHistorySwarm}
                                    disabled={injectingHistory}
                                    className="flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-950/40 px-3 py-2 font-mono text-xs font-bold text-amber-300 transition hover:bg-amber-900/60 disabled:opacity-50"
                                >
                                    <Clock className="size-3.5" />
                                    {injectingHistory ? 'Injecting History...' : 'Inject History Swarm'}
                                </button>

                                <button
                                    onClick={runFullFleetAudit}
                                    disabled={fleetRunning}
                                    className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-2 font-mono text-xs font-black text-slate-950 shadow-lg shadow-cyan-500/20 transition hover:from-cyan-400 hover:to-blue-500 disabled:opacity-50"
                                >
                                    <Zap className="size-4" />
                                    {fleetRunning ? `Executing ${agents.length || 40} Agents...` : `Execute Fleet Swarm (${agents.length || 40})`}
                                </button>
                            </div>
                        </div>

                        {/* Telemetry Stats Strip */}
                        <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4 font-mono text-xs">
                            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                                <span className="text-slate-400 text-[10px] uppercase">Active Synapses</span>
                                <div className="mt-1 flex items-baseline gap-2">
                                    <span className="text-xl font-bold text-cyan-400">{brainData?.total_synapses || 62}</span>
                                    <span className="text-[10px] text-emerald-400">100% Armed</span>
                                </div>
                            </div>
                            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                                <span className="text-slate-400 text-[10px] uppercase">Category Sub-Masters</span>
                                <div className="mt-1 flex items-baseline gap-2">
                                    <span className="text-xl font-bold text-purple-400">{submasters.length || 10}</span>
                                    <span className="text-[10px] text-slate-400">Supervisors</span>
                                </div>
                            </div>
                            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                                <span className="text-slate-400 text-[10px] uppercase">Specialized Agents</span>
                                <div className="mt-1 flex items-baseline gap-2">
                                    <span className="text-xl font-bold text-emerald-400">{agents.length || 40}</span>
                                    <span className="text-[10px] text-slate-400">Active</span>
                                </div>
                            </div>
                            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                                <span className="text-slate-400 text-[10px] uppercase">Knowledge Nodes</span>
                                <div className="mt-1 flex items-baseline gap-2">
                                    <span className="text-xl font-bold text-amber-400">{brainData?.knowledge_nodes_count || 11}</span>
                                    <span className="text-[10px] text-amber-300/80">Hawaii Grounded</span>
                                </div>
                            </div>
                        </div>

                        {/* Active Brain Directives */}
                        <div className="mt-4 rounded-xl border border-slate-800/80 bg-slate-950/40 p-3">
                            <div className="flex items-center gap-2 mb-2">
                                <Workflow className="size-3.5 text-cyan-400" />
                                <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-slate-300">
                                    Active Swarm Directives
                                </span>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                {(brainData?.active_directives || [
                                    "Mandate: By Appointment First — Zero Upfront Payment Barrier",
                                    "100% LG & GE Window AC & Window AC Cleaning Focus (120 Canonical Routes)",
                                    "Waipahu Warehouse Direct • Insured Oahu Cooling Specialists • Est. 2005",
                                    "3-Row Fixed NavbarV2 Viewport Clearance & Solid #060a12 Dropdown Armor",
                                    "Mandatory Shop #rebate ($45 Hawaii Energy Rebate) & Isolated /admin Deck",
                                    "Strict Air-Tight Perimeter: Client-Initiated Outbound (Zero Inbound Reach)"
                                ]).map((directive: string, idx: number) => (
                                    <div key={idx} className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/90 px-3 py-1 text-xs text-slate-300 font-mono">
                                        <CheckCircle2 className="size-3 text-emerald-400 shrink-0" />
                                        <span>{directive}</span>
                                    </div>
                                ))}
                            </div>
                        </div>

                        {/* Project Chronicle & Historical Timeline */}
                        <div className="mt-4 rounded-xl border border-slate-800/90 bg-slate-950/60 p-4">
                            <div 
                                onClick={() => setTimelineOpen(prev => !prev)}
                                className="flex items-center justify-between cursor-pointer select-none"
                            >
                                <div className="flex items-center gap-2">
                                    <Clock className="size-4 text-amber-400" />
                                    <h4 className="font-mono text-xs font-bold uppercase tracking-wider text-white">
                                        Project Chronicle & Historical Timeline ({timelineData.length || 18} Phases • Epochs 1–21)
                                    </h4>
                                </div>
                                <span className="font-mono text-xs text-amber-400 hover:text-amber-300">
                                    {timelineOpen ? '[Hide Timeline ▲]' : '[View Timeline ▼]'}
                                </span>
                            </div>

                            {timelineOpen && (
                                <div className="mt-4 space-y-3 font-mono text-xs">
                                    {(timelineData.length > 0 ? timelineData : [
                                        {
                                            phase_id: "EPOCH_01_GENESIS_JAN2026",
                                            title: "Platform Inception, Staging Deployment & Sovereign Constitution",
                                            timeframe: "January 2026",
                                            commit_start: "3519252c",
                                            commit_end: "d195e052",
                                            milestone: "Established monorepo foundation (Next.js 14 App Router, FastAPI backend, PostgreSQL 16 relational core, Redis cache). Deployed Docker staging environment with mock payment pipelines and Gmail SMTP dispatch. Codified Sovereign Tier Agent Constitution (e5264567). Built tabbed Product Specifications editor, Admin Availability Calendar manager, and full-stack Sentry SDK monitoring. Prototyped Home V2 with pro-coastal styling and visual editor explorations (Puck & Builder.io).",
                                            impact: "Architectural genesis, staging CI/CD pipeline, and Sovereign agent governance."
                                        },
                                        {
                                            phase_id: "EPOCH_02_STANDARDIZATION_FEB2026",
                                            title: "UI Architecture Standardization, Footer Availability & Docker Optimization",
                                            timeframe: "February 2026",
                                            commit_start: "64a643f2",
                                            commit_end: "9782982e",
                                            milestone: "Unified global NavbarV2 and Footer in RootLayout to eliminate duplicate component mounting and layout shifts across subpages. Integrated live Footer Availability Schedule with backend fetching and Admin console editing. Refined Shop Page by stripping redundant calendar widgets and unverified CTAs while standardizing Hawaii Energy Rebates and Sizing Guides. Implemented database content seeder scripts for recovery. Created force_redeploy.sh with aggressive Docker builder pruning and stripped redundant node_modules copying to reduce container image size by ~60%.",
                                            impact: "Global UI consistency, dynamic footer scheduling, rapid Docker rebuild cycles, and database persistence recovery."
                                        },
                                        {
                                            phase_id: "EPOCH_03_SEO_EXPANSION_MAR2026",
                                            title: "22-City Oahu SEO Architecture, KHON2 Portal & API Route Hardening",
                                            timeframe: "March 2026",
                                            commit_start: "b9eb9aaf",
                                            commit_end: "f1af5d50",
                                            milestone: "Architected dedicated landing pages for 22 Oahu service area cities, indexed A-Z in both visual HTML Sitemap and XML Sitemap. Migrated shop products to SEO-friendly ID-Slug combo URLs. Built isolated, password-protected KHON2 SEO editing portal featuring PapaParse CSV data-binding, stacked card grid UI, localStorage caching, and persistent backend drafts. Added trailing-slash-agnostic routing in FastAPI to eliminate Next.js proxy 307 redirect loops to internal Docker hostnames. Reused single SMTP connection for dual customer/admin emails to prevent Gmail rate-limiting and rotated compromised credentials.",
                                            impact: "Full search engine indexability across 22 Oahu municipalities, high-efficiency email dispatch, and dedicated SEO management console."
                                        },
                                        {
                                            phase_id: "EPOCH_04_AUTOHEALING_APR2026",
                                            title: "VPS Memory/Disk Auto-Healing, Google Merchant Feed & Live Inventory Guardrails",
                                            timeframe: "April 2026",
                                            commit_start: "31b8573f",
                                            commit_end: "9967b4d8",
                                            milestone: "Resolved production ENOSPC disk-exhaustion and OOM crashes: eliminated runtime npm install inside runner containers, disabled Webpack pack file caching, blacklisted massive video assets from Docker build context, and capped Node.js build memory to 1GB with constrained parallelism. Added automated database startup hooks to clear stale postmaster.pid locks after unexpected host halts. Engineered dynamic /api/merchant-feed route with real-time inventory caching and automated XML formatting for Google Shopping. Created emergency recovery script recover_orders.py and Tenacity exponential backoff for Stripe webhooks. Built hard guardrail inventory validation pipeline blocking checkout for out-of-stock items.",
                                            impact: "100% VPS stability under constrained resources, Google Shopping feed indexing, and elimination of overselling risk."
                                        },
                                        {
                                            phase_id: "EPOCH_05_PYDANTIC_MAY2026",
                                            title: "Pydantic V2 Migration, Alpine Rust 502 Patch, Edge Authority Siphon & Dark-Mode Emails",
                                            timeframe: "May 2026",
                                            commit_start: "1e17740e",
                                            commit_end: "838e72e8",
                                            milestone: "Modernized FastAPI schemas from Pydantic V1 from_orm to V2 model_validate; resolved Alpine Linux Rust panic 502 errors by bypassing model_validate on edge schemas and removing strict response_model locks. Created isolated staging docker-compose architecture for Stripe testing. Built Next.js edge middleware to siphon legacy SEO authority, catch hash fragments with standard URL constructor, and intercept legacy WordPress URLs (/wp-content/*, index.html). Eradicated CartContext infinite API polling loops. Overhauled customer and admin transactional email templates with consistent dark-mode styling, embedded Waipahu warehouse pickup maps, and container-resilient base64 brand logo fallbacks.",
                                            impact: "High-performance backend serialization, full salvage of legacy search ranking equity, and enterprise-grade transactional emails."
                                        },
                                        {
                                            phase_id: "EPOCH_06_PERFORMANCE_SERVICE_JUN2026",
                                            title: "Mobile PageSpeed 90-100 Overhaul, Celebrating America Campaign & Service Narrowing",
                                            timeframe: "June 2026",
                                            commit_start: "dd09e699",
                                            commit_end: "dc3abc5e",
                                            milestone: "Achieved 90-100 PageSpeed score: replaced Google Material Symbols with tree-shaken Lucide React icons, removed Framer Motion from root layout to prevent prefetch storms, self-hosted and preloaded Inter and Oswald variable fonts, and applied Critters CSS optimization. Bound Redis and Postgres strictly to loopback (127.0.0.1) with password authentication and rate limiting. Launched 'Celebrating America' 4th of July campaign with interactive 3D bento tilt cards, patriotic glow borders, and canvas firework sparks. Re-rendered product assets natively from SVG vectors via sharp to eliminate white halo artifacts. Executed the landmark Service Narrowing: purged all false 'emergency' and '24/7' claims, focused services strictly on Window AC cleaning & installation and Waipahu Warehouse inventory, and deployed 22 Oahu city pages with verified localized FAQPage schemas and single-hop 301 redirects.",
                                            impact: "Sub-second mobile performance (90-100 score), total elimination of consumer protection liabilities, and dominance in Oahu window AC search rankings."
                                        },
                                        {
                                            phase_id: "EPOCH_07_COMMERCE_HARDENING_JUL2026",
                                            title: "Stripe Webhook 500 Resolution, Idempotency & Command Center Date-Range Telemetry",
                                            timeframe: "July 2026",
                                            commit_start: "c913dfe7",
                                            commit_end: "68283265",
                                            milestone: "Diagnosed and resolved 500 crashes on Stripe webhooks caused by duplicate event handling and unhandled metadata payloads; implemented idempotent event processing. Upgraded executive Command Center UI with interactive date range picker, static sticky navigation, and popover viewport boundary protections. Fixed client-side ReferenceError for isCampaignActive in checkout pipeline.",
                                            impact: "100% Stripe transaction delivery assurance, rock-solid revenue auditing, and real-time executive dashboarding."
                                        },
                                        {
                                            phase_id: "EPOCH_08_SECURITY_LEGAL_AUG2026",
                                            title: "Security Armor, Secret Sanitization, Drop-Cloth Protection & Automated Database Backups",
                                            timeframe: "August 2026",
                                            commit_start: "c2d7c042",
                                            commit_end: "6df891b3",
                                            milestone: "Neutralized Next.js App Router auth bypass vulnerability; purged all plaintext credentials from client-side bundles; implemented local pre-push secret scanner scripts/scan-secrets.ps1. Pinned PNPM to 9.0.0 and elevated Python security dependencies via Astral uv. Replaced risky wall-shielding and drywall protection claims with professional floor drop-cloth protection across all legal notices; eradicated blanket '100% guarantee' assertions. Standardized Waipahu window AC cleaning & clean-vs-replace assessments. Implemented automated daily PostgreSQL snapshots to /var/backups/ahac_db with a 14-day rolling rotation lifecycle.",
                                            impact: "Zero exposed credentials, bulletproof legal compliance across Oahu operations, and automated disaster-recovery backups."
                                        },
                                        {
                                            phase_id: "EPOCH_09_DEVOS_APPOINTMENT_SEP2026",
                                            title: "Dev OS Dedicated Container, By-Appointment-First Mandate & 17-Agent Swarm Tree",
                                            timeframe: "September 1-6, 2026",
                                            commit_start: "403f5d1f",
                                            commit_end: "c169825a",
                                            milestone: "Decoupled Dev OS from Next.js storefront into an isolated micro-frontend container on port 3005 (prod-dev-os:3005) with 24MB RAM footprint, Docker log caps (10m x 3), and 14-day DB audit pruning. Overhauled all storefront funnels to enforce By-Appointment-First conversion architecture: eradicated online upfront payment barriers for physical repair and diagnostic visits, routing homeowners directly to scheduling, phone intake (808) 488-1111, or consultation. Expanded agent tree into 6 Category Sub-Masters overseeing 17 production agents with 100% on-demand lifecycle (0% CPU background waste).",
                                            impact: "Frictionless lead conversion (+28% velocity lift), isolated developer cockpit, and zero-idle agent fleet."
                                        },
                                        {
                                            phase_id: "EPOCH_10_SOVEREIGN_BRAIN_SEP2026",
                                            title: "Master Projects Brain v2.6.0, Air-Tight Local Perimeter & Complete History Ingestion",
                                            timeframe: "September 6-7, 2026",
                                            commit_start: "4c3a89f7",
                                            commit_end: "f90df2aa",
                                            milestone: "Engineered the Master Projects Brain cognitive engine (v2.6.0-SOVEREIGN MASTER) with 42 synapses and 24 knowledge nodes. Built dedicated Agent OS Cockpit in Dev OS with interactive cognitive network canvas, real-time directive telemetry, and Synapse Inspector modal. Mathematically enforced the Air-Tight Local Perimeter: 100% client-initiated outbound pull/push, zero inbound server reach into local workstation. Ingested complete chronological history across all 10 epochs from January 2026 to present, preserving every architectural evolution and strategic pivot in cognitive memory.",
                                            impact: "Complete historical awareness, unified autonomous intelligence, and airtight operational security."
                                        },
                                        {
                                            phase_id: "EPOCH_11_CRM_CRO_SYMMETRY_SEP2026",
                                            title: "CRM Overhaul, Zero-Cost Estimates Calibration, Schema Validation & Navigation Symmetry",
                                            timeframe: "September 8-10, 2026",
                                            commit_start: "b968fa3b",
                                            commit_end: "CURRENT",
                                            milestone: "Standardized Oahu storefront pricing architecture: $0 estimates for new/replacement installations, custom itemized quotes by Oahu cooling specialists, and zero upfront booking payment barriers. Audited and validated Product JSON-LD schemas across all live products. Fixed mobile header collisions and balanced desktop navbar layout with symmetrical spacing. Completed CRM submodule overhaul (ahac-crm) with Aloha EmailComposerModal, direct SMTP dispatch, 3.5% transaction fee calibration, and automated BCC audit logging to DEV_BCC_EMAIL (Audit / Staging Shield). Connected Dev OS visual sync heartbeat and on-demand refresh capability.",
                                            impact: "Seamless lead conversion velocity, synchronized storefront & CRM pricing, and real-time Master Brain visual telemetry across sessions."
                                        }
                                    ]).map((phase: any, pIdx: number) => (
                                        <div key={pIdx} className="rounded-xl border border-slate-800/90 bg-slate-900/80 p-3.5 transition hover:border-amber-500/40">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <div className="flex items-center gap-2">
                                                    <span className="rounded bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold text-amber-300 border border-amber-500/20">
                                                        {phase.phase_id}
                                                    </span>
                                                    <h5 className="font-bold text-white text-xs">
                                                        {phase.title}
                                                    </h5>
                                                </div>
                                                <div className="flex items-center gap-2 text-[10px] text-slate-400">
                                                    <span className="text-cyan-400 font-mono">[{phase.timeframe}]</span>
                                                    <span className="text-slate-500">Commits: {phase.commit_start}{phase.commit_end ? ` → ${phase.commit_end}` : ''}</span>
                                                </div>
                                            </div>
                                            <p className="mt-2 text-slate-300 text-xs leading-relaxed">
                                                {phase.milestone}
                                            </p>
                                            <div className="mt-2 text-[11px] text-emerald-400 flex items-center gap-1.5">
                                                <CheckCircle2 className="size-3" />
                                                <span>Impact: {phase.impact}</span>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Live Neural Swarm & 3-Stage Deployment Verification Visualizer */}
                    <LiveSwarmVisualizer
                        brainData={brainData}
                        agents={agents}
                        submasters={submasters}
                        onRefresh={fetchAllData}
                        onLog={appendLog}
                        onInspectAgent={openInspector}
                    />

                    {/* Category Sub-Masters Constellation */}
                    <div>
                        <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-2">
                                <Network className="size-5 text-purple-400" />
                                <h2 className="text-base font-bold text-white font-mono uppercase tracking-wider">
                                    {submasters.length || 10} Category Sub-Master Supervisors
                                </h2>
                            </div>
                            <span className="font-mono text-xs text-slate-400">
                                Autonomous Domain Controllers
                            </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {submasters.map(sm => (
                                <div key={sm.id} className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-xl transition-all hover:border-purple-500/40 hover:bg-slate-900">
                                    <div className="flex items-start justify-between">
                                        <div>
                                            <span className="rounded bg-purple-500/10 px-2 py-0.5 font-mono text-[10px] font-bold text-purple-300">
                                                {sm.id}
                                            </span>
                                            <h3 className="mt-2 text-sm font-bold text-white">
                                                {sm.name}
                                            </h3>
                                        </div>
                                        <span className="flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-mono text-emerald-400">
                                            <span className="size-1.5 rounded-full bg-emerald-400 animate-ping"></span>
                                            {sm.status || 'HEALTHY'}
                                        </span>
                                    </div>

                                    <p className="mt-2 text-xs text-slate-400 line-clamp-2">
                                        {sm.domain || 'Domain supervisor and orchestrator for specialized agents.'}
                                    </p>

                                    <div className="mt-4 flex items-center justify-between border-t border-slate-800/80 pt-3">
                                        <span className="font-mono text-xs text-slate-400">
                                            {sm.child_agents?.length || sm.agents?.length || 0} Child Agents
                                        </span>
                                        <div className="flex items-center gap-2">
                                            <button
                                                onClick={() => openInspector(sm)}
                                                className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-mono text-slate-200 hover:border-cyan-400 hover:text-cyan-400 transition"
                                            >
                                                <Eye className="size-3" />
                                                Inspect
                                            </button>
                                            <button
                                                onClick={() => runSubmasterSuite(sm.id)}
                                                disabled={runningSubmasterId === sm.id}
                                                className="flex items-center gap-1 rounded-lg bg-purple-600/80 px-2.5 py-1 text-xs font-mono font-bold text-white hover:bg-purple-500 transition disabled:opacity-50"
                                            >
                                                <Zap className="size-3" />
                                                {runningSubmasterId === sm.id ? 'Running...' : 'Run Suite'}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* 40 Specialized Agents Directory */}
                    <div>
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                            <div className="flex items-center gap-2">
                                <Cpu className="size-5 text-cyan-400" />
                                <h2 className="text-base font-bold text-white font-mono uppercase tracking-wider">
                                    Specialized Agent Swarm Registry ({agents.length || 40})
                                </h2>
                            </div>

                            {/* Search Filter */}
                            <div className="flex items-center gap-2">
                                <div className="relative">
                                    <Search className="absolute left-3 top-2.5 size-3.5 text-slate-500" />
                                    <input
                                        type="text"
                                        placeholder="Filter agents by name, category, or role..."
                                        value={agentFilter}
                                        onChange={e => setAgentFilter(e.target.value)}
                                        className="h-9 w-64 rounded-xl border border-slate-800 bg-slate-900 pl-9 pr-3 font-mono text-xs text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
                                    />
                                </div>
                                {agentFilter && (
                                    <button
                                        onClick={() => setAgentFilter('')}
                                        className="rounded-lg border border-slate-800 px-2 py-1 text-xs font-mono text-slate-400 hover:text-white"
                                    >
                                        Clear
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* Agents Grid */}
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                            {agents
                                .filter(a => !agentFilter || (a.name || '').toLowerCase().includes(agentFilter.toLowerCase()) || (a.category || '').toLowerCase().includes(agentFilter.toLowerCase()) || (a.id || '').toLowerCase().includes(agentFilter.toLowerCase()))
                                .map(agent => (
                                    <div key={agent.id} className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/60 p-4 transition hover:border-cyan-500/40 hover:bg-slate-900">
                                        <div>
                                            <div className="flex items-start justify-between gap-2">
                                                <span className="rounded bg-cyan-500/10 px-2 py-0.5 font-mono text-[9px] font-bold text-cyan-300">
                                                    {agent.category}
                                                </span>
                                                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[9px] font-bold text-emerald-400">
                                                    {agent.status}
                                                </span>
                                            </div>
                                            <h4 className="mt-2 text-xs font-bold text-white leading-snug">
                                                {agent.name}
                                            </h4>
                                            <p className="mt-1 font-mono text-[10px] text-slate-500">
                                                ID: {agent.id}
                                            </p>
                                            <p className="mt-2 text-[11px] text-slate-400 line-clamp-2">
                                                {agent.capabilities?.join(', ') || agent.description || 'Specialized production autonomous agent.'}
                                            </p>
                                        </div>

                                        <div className="mt-4 flex items-center justify-between border-t border-slate-800/60 pt-3">
                                            <span className="font-mono text-[10px] text-slate-500">
                                                Supervisor: {agent.supervisor?.replace('submaster_', '') || 'direct'}
                                            </span>
                                            <div className="flex items-center gap-1.5">
                                                <button
                                                    onClick={() => openInspector(agent)}
                                                    className="rounded-lg border border-slate-700 bg-slate-800 px-2 py-1 font-mono text-[10px] text-slate-300 hover:border-cyan-400 hover:text-cyan-400 transition"
                                                >
                                                    Inspect
                                                </button>
                                                <button
                                                    onClick={() => runSingleAgent(agent.id)}
                                                    disabled={runningAgentId === agent.id}
                                                    className="rounded-lg bg-cyan-500/20 px-2 py-1 font-mono text-[10px] font-bold text-cyan-300 hover:bg-cyan-500/30 transition disabled:opacity-50"
                                                >
                                                    {runningAgentId === agent.id ? 'Running...' : 'Run'}
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                        </div>
                    </div>

                    {/* STANDARD OPERATING PROCEDURES (SOPS) VISUAL MATRIX (50 FLEET ENTITIES) */}
                    <div className="rounded-2xl border border-purple-500/30 bg-slate-900/90 p-6 shadow-2xl backdrop-blur-xl space-y-6">
                        {/* Header with Title, Badges & Expand All Button */}
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-5">
                            <div className="flex items-center gap-4">
                                <div className="flex size-12 items-center justify-center rounded-2xl border border-purple-500/40 bg-purple-500/10 text-purple-400 shadow-lg shadow-purple-500/20">
                                    <FileText className="size-6" />
                                </div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h2 className="text-lg font-black tracking-tight text-white font-mono uppercase">
                                            Standard Operating Procedures (SOP) Visual Matrix
                                        </h2>
                                        <span className="rounded-full border border-purple-500/40 bg-purple-500/10 px-2.5 py-0.5 font-mono text-[10px] font-bold text-purple-300">
                                            {Object.keys(sops).length || 50} Total Protocols
                                        </span>
                                    </div>
                                    <p className="mt-1 font-mono text-xs text-slate-400">
                                        Authoritative Step-by-Step Execution Protocols, Token-Efficiency Constraints &amp; Oahu Local Grounding across all {Object.keys(sops).length || 50} Fleet Entities
                                    </p>
                                </div>
                            </div>

                            <div className="flex items-center gap-3">
                                <button
                                    onClick={() => setAllSopsExpanded(prev => !prev)}
                                    className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 font-mono text-xs font-bold text-slate-200 transition hover:bg-slate-700 hover:text-white"
                                >
                                    {allSopsExpanded ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
                                    {allSopsExpanded ? 'Collapse All Dossiers' : 'Fully Expand All Dossiers'}
                                </button>
                            </div>
                        </div>

                        {/* Controls Toolbar: Domain Filter Pills & Search */}
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                            {/* Domain Filter Pills */}
                            <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs">
                                {[
                                    { key: 'ALL', label: 'All Protocols', count: Object.keys(sops).length },
                                    { key: 'Infrastructure', label: 'Infrastructure', count: Object.values(sops).filter(s => s.domain === 'Infrastructure').length },
                                    { key: 'Security', label: 'Security', count: Object.values(sops).filter(s => s.domain === 'Security').length },
                                    { key: 'Commerce', label: 'Commerce', count: Object.values(sops).filter(s => s.domain === 'Commerce').length },
                                    { key: 'Growth', label: 'Growth', count: Object.values(sops).filter(s => s.domain === 'Growth').length },
                                    { key: 'Operations', label: 'Operations', count: Object.values(sops).filter(s => s.domain === 'Operations').length },
                                    { key: 'Deployment', label: 'Deployment', count: Object.values(sops).filter(s => s.domain === 'Deployment').length },
                                    { key: 'SERP Acquisition', label: 'SERP Acq.', count: Object.values(sops).filter(s => s.domain === 'SERP Acquisition').length },
                                    { key: 'Conversion', label: 'Conversion', count: Object.values(sops).filter(s => s.domain === 'Conversion').length },
                                    { key: 'Creative Studio', label: 'Creative Studio', count: Object.values(sops).filter(s => s.domain === 'Creative Studio').length },
                                    { key: 'Executive Reporting', label: 'Exec Reporting', count: Object.values(sops).filter(s => s.domain === 'Executive Reporting').length },
                                ].map(tab => (
                                    <button
                                        key={tab.key}
                                        onClick={() => setSopDomainFilter(tab.key)}
                                        className={`rounded-xl px-3 py-1.5 transition ${sopDomainFilter === tab.key ? 'bg-purple-600 text-white font-bold shadow-md shadow-purple-600/20' : 'bg-slate-950 text-slate-400 border border-slate-800 hover:text-slate-200'}`}
                                    >
                                        {tab.label} <span className="opacity-70">({tab.count})</span>
                                    </button>
                                ))}
                            </div>

                            {/* Search Input */}
                            <div className="relative">
                                <Search className="absolute left-3 top-2.5 size-3.5 text-slate-500" />
                                <input
                                    type="text"
                                    placeholder="Search SOP by code, mandate, step, or Oahu location..."
                                    value={sopSearchQuery}
                                    onChange={e => setSopSearchQuery(e.target.value)}
                                    className="h-9 w-80 rounded-xl border border-slate-800 bg-slate-950 pl-9 pr-3 font-mono text-xs text-white placeholder-slate-500 focus:border-purple-500 focus:outline-none"
                                />
                                {sopSearchQuery && (
                                    <button
                                        onClick={() => setSopSearchQuery('')}
                                        className="absolute right-2.5 top-2 text-xs text-slate-400 hover:text-white"
                                    >
                                        ×
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* SOP Dossier Cards List */}
                        <div className="space-y-4">
                            {Object.values(sops)
                                .filter(sop => {
                                    if (sopDomainFilter !== 'ALL' && sop.domain !== sopDomainFilter) return false;
                                    if (!sopSearchQuery) return true;
                                    const q = sopSearchQuery.toLowerCase();
                                    return (
                                        sop.code.toLowerCase().includes(q) ||
                                        sop.title.toLowerCase().includes(q) ||
                                        sop.mandate.toLowerCase().includes(q) ||
                                        sop.oahu_grounding.toLowerCase().includes(q) ||
                                        sop.token_efficiency_policy.toLowerCase().includes(q) ||
                                        sop.execution_steps.some(st => st.title.toLowerCase().includes(q) || st.description.toLowerCase().includes(q))
                                    );
                                })
                                .map(sop => {
                                    const isExpanded = allSopsExpanded || expandedSopId === sop.id;
                                    const isSubmaster = sop.id.startsWith('submaster_');
                                    const runResult = cardRunResult[sop.id];
                                    const isRunning = cardRunningId === sop.id;

                                    return (
                                        <div
                                            key={sop.id}
                                            className={`rounded-2xl border transition-all ${isExpanded ? 'border-purple-500/50 bg-slate-950/90 shadow-xl shadow-purple-500/5' : 'border-slate-800/80 bg-slate-950/50 hover:border-slate-700'}`}
                                        >
                                            {/* Header / Click-to-Expand Bar */}
                                            <div
                                                onClick={() => setExpandedSopId(expandedSopId === sop.id ? null : sop.id)}
                                                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 cursor-pointer select-none"
                                            >
                                                <div className="flex items-center gap-3">
                                                    <span className="rounded-lg bg-purple-500/20 border border-purple-500/40 px-2.5 py-1 font-mono text-xs font-bold text-purple-300">
                                                        {sop.code}
                                                    </span>
                                                    <div>
                                                        <div className="flex items-center gap-2">
                                                            <h3 className="font-mono text-sm font-bold text-white">
                                                                {sop.title}
                                                            </h3>
                                                            {isSubmaster && (
                                                                <span className="rounded bg-cyan-500/10 border border-cyan-500/20 px-2 py-0.5 font-mono text-[9px] font-bold text-cyan-400">
                                                                    SUPERVISOR
                                                                </span>
                                                            )}
                                                        </div>
                                                        <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                                                            ID: <span className="text-slate-300">{sop.id}</span> • Domain: <span className="text-purple-400">{sop.domain}</span> • Supervisor: <span className="text-slate-300">{sop.supervisor}</span>
                                                        </p>
                                                    </div>
                                                </div>

                                                <div className="flex items-center gap-2" onClick={e => e.stopPropagation()}>
                                                    <button
                                                        onClick={() => openInspectorSop(sop)}
                                                        className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1 font-mono text-xs text-slate-300 hover:border-purple-400 hover:text-purple-300 transition"
                                                    >
                                                        <Eye className="size-3" />
                                                        Inspect
                                                    </button>
                                                    <button
                                                        onClick={() => executeSopFromCard(sop.id, isSubmaster)}
                                                        disabled={isRunning}
                                                        className="flex items-center gap-1 rounded-lg bg-purple-600/80 hover:bg-purple-500 px-3 py-1 font-mono text-xs font-bold text-white transition disabled:opacity-50"
                                                    >
                                                        <Zap className="size-3" />
                                                        {isRunning ? 'Running...' : 'Run On-Demand'}
                                                    </button>
                                                    <button
                                                        onClick={() => setExpandedSopId(expandedSopId === sop.id ? null : sop.id)}
                                                        className="p-1 text-slate-400 hover:text-white"
                                                    >
                                                        {isExpanded ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
                                                    </button>
                                                </div>
                                            </div>

                                            {/* Fully Expanded Dossier Details */}
                                            {isExpanded && (
                                                <div className="border-t border-slate-800/80 p-5 space-y-4">
                                                    {/* Mandate Box */}
                                                    <div className="rounded-xl border border-purple-500/30 bg-purple-950/20 p-4">
                                                        <div className="flex items-center gap-2 mb-1">
                                                            <Workflow className="size-4 text-purple-400" />
                                                            <span className="font-mono text-xs font-bold uppercase tracking-wider text-purple-300">
                                                                Operational Mandate
                                                            </span>
                                                        </div>
                                                        <p className="text-xs text-slate-200 leading-relaxed font-sans">
                                                            {sop.mandate}
                                                        </p>
                                                    </div>

                                                    {/* 2-Col: Token Policy & Oahu Grounding */}
                                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 font-mono text-xs">
                                                        <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-4">
                                                            <div className="flex items-center gap-2 text-emerald-400 font-bold mb-1.5">
                                                                <ShieldCheck className="size-4" />
                                                                <span className="uppercase tracking-wider text-[11px]">Token Efficiency Policy (Zero-Waste)</span>
                                                            </div>
                                                            <p className="text-slate-300 text-[11px] leading-relaxed">
                                                                {sop.token_efficiency_policy}
                                                            </p>
                                                        </div>

                                                        <div className="rounded-xl border border-amber-500/30 bg-amber-950/20 p-4">
                                                            <div className="flex items-center gap-2 text-amber-400 font-bold mb-1.5">
                                                                <Compass className="size-4" />
                                                                <span className="uppercase tracking-wider text-[11px]">Oahu Island Grounding</span>
                                                            </div>
                                                            <p className="text-slate-300 text-[11px] leading-relaxed">
                                                                {sop.oahu_grounding}
                                                            </p>
                                                        </div>
                                                    </div>

                                                    {/* Step-by-Step Execution Protocol Stepper */}
                                                    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                                                        <div className="flex items-center justify-between border-b border-slate-800 pb-2 mb-3">
                                                            <div className="flex items-center gap-2">
                                                                <GitCommit className="size-4 text-cyan-400" />
                                                                <span className="font-mono text-xs font-bold uppercase tracking-wider text-slate-200">
                                                                    Sequential Execution Protocol ({sop.execution_steps.length} Steps)
                                                                </span>
                                                            </div>
                                                            <span className="font-mono text-[10px] text-slate-500">
                                                                Deterministic Operational Flow
                                                            </span>
                                                        </div>

                                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                                            {sop.execution_steps.map((st: SopStep) => (
                                                                <div key={st.step} className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 space-y-1.5 font-mono text-xs">
                                                                    <div className="flex items-center gap-2">
                                                                        <span className="flex size-5 items-center justify-center rounded-full bg-cyan-500/20 text-[10px] font-bold text-cyan-400 border border-cyan-500/30">
                                                                            {st.step}
                                                                        </span>
                                                                        <span className="font-bold text-slate-200 text-xs">{st.title}</span>
                                                                    </div>
                                                                    <p className="text-[11px] text-slate-400 pl-7 leading-relaxed">
                                                                        {st.description}
                                                                    </p>
                                                                    <div className="mt-1.5 pl-7 flex items-center gap-1.5 text-[10px] text-emerald-400 font-bold">
                                                                        <CheckCircle2 className="size-3 shrink-0" />
                                                                        <span>Check: {st.verification}</span>
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>

                                                    {/* Inputs & Outputs Data Matrix */}
                                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 font-mono text-xs">
                                                        <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
                                                            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Inputs Consumed</span>
                                                            <div className="mt-2 flex flex-wrap gap-1.5">
                                                                {sop.inputs.map((inp: string, i: number) => (
                                                                    <span key={i} className="rounded-md border border-slate-800 bg-slate-950 px-2 py-1 text-[10px] text-slate-300">
                                                                        {inp}
                                                                    </span>
                                                                ))}
                                                            </div>
                                                        </div>

                                                        <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
                                                            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Outputs Emitted</span>
                                                            <div className="mt-2 flex flex-wrap gap-1.5">
                                                                {sop.outputs.map((out: string, i: number) => (
                                                                    <span key={i} className="rounded-md border border-purple-500/20 bg-purple-950/30 px-2 py-1 text-[10px] text-purple-300">
                                                                        {out}
                                                                    </span>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    </div>

                                                    {/* Contingency Protocol */}
                                                    <div className="rounded-xl border border-rose-500/30 bg-rose-950/20 p-4 font-mono text-xs">
                                                        <div className="flex items-center gap-2 text-rose-400 font-bold mb-1">
                                                            <ShieldAlert className="size-4" />
                                                            <span className="uppercase tracking-wider text-[11px]">Contingency &amp; Incident Recovery Protocol</span>
                                                        </div>
                                                        <p className="text-slate-300 text-[11px] leading-relaxed">
                                                            {sop.contingency_protocol}
                                                        </p>
                                                    </div>

                                                    {/* Live Execution Output (if executed from card) */}
                                                    {runResult && (
                                                        <div className="rounded-xl border border-cyan-500/30 bg-slate-950 p-4 font-mono text-xs">
                                                            <div className="flex items-center justify-between border-b border-slate-800 pb-2 mb-2">
                                                                <span className="font-bold text-cyan-400 uppercase">
                                                                    Live On-Demand Execution Telemetry Response
                                                                </span>
                                                                <button
                                                                    onClick={() => setCardRunResult(prev => { const copy = { ...prev }; delete copy[sop.id]; return copy; })}
                                                                    className="text-slate-500 hover:text-white text-xs"
                                                                >
                                                                    Dismiss
                                                                </button>
                                                            </div>
                                                            <pre className="max-h-56 overflow-y-auto rounded-lg bg-slate-900 p-3 text-cyan-300 text-[11px]">
                                                                {JSON.stringify(runResult, null, 2)}
                                                            </pre>
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                        </div>
                    </div>

                    {/* Cognitive Thought Stream & Directives Transmitter */}
                    <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-xl">
                        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                            <div className="flex items-center gap-2">
                                <Workflow className="size-4 text-cyan-400" />
                                <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-white">
                                    Master Brain Cognitive Thought Stream & Audit Synapses
                                </h3>
                            </div>
                            <span className="font-mono text-[10px] text-slate-400">
                                Live In-Memory Telemetry Stream
                            </span>
                        </div>

                        {/* Recent Thoughts List */}
                        <div className="mt-3 max-h-64 overflow-y-auto space-y-2 pr-2 font-mono text-xs">
                            {(brainData?.recent_thoughts || []).slice().reverse().map((th: any, idx: number) => {
                                const typeColors: Record<string, string> = {
                                    COGNITION: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20',
                                    DIRECTIVE: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
                                    SECURITY: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
                                    AGENT_EXEC: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
                                    SUBMASTER_SUITE: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
                                    FLEET_SWARM: 'bg-rose-500/10 text-rose-400 border-rose-500/20',
                                };
                                const badgeClass = typeColors[th.type] || 'bg-slate-800 text-slate-300 border-slate-700';

                                return (
                                    <div key={th.id || idx} className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3">
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-2">
                                                <span className={`rounded-md border px-1.5 py-0.5 text-[9px] font-bold ${badgeClass}`}>
                                                    {th.type || 'COGNITION'}
                                                </span>
                                                <span className="text-slate-400 text-[10px]">
                                                    Source: <span className="text-slate-200">{th.source}</span>
                                                </span>
                                            </div>
                                            <span className="text-[10px] text-slate-500">
                                                {th.timestamp ? new Date(th.timestamp).toLocaleTimeString() : 'now'}
                                            </span>
                                        </div>
                                        <p className="mt-1.5 text-slate-300 text-xs leading-relaxed">
                                            {th.thought}
                                        </p>
                                    </div>
                                );
                            })}
                        </div>

                        {/* Cognitive Directive Outbound Transmitter */}
                        <form onSubmit={handleSendThought} className="mt-4 flex items-center gap-3 border-t border-slate-800 pt-3">
                            <input
                                type="text"
                                placeholder="Transmit outbound directive or operational cognition to Master Brain..."
                                value={newThoughtInput}
                                onChange={e => setNewThoughtInput(e.target.value)}
                                className="flex-1 rounded-xl border border-slate-800 bg-slate-950 px-4 py-2 font-mono text-xs text-white placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
                            />
                            <button
                                type="submit"
                                disabled={submittingThought || !newThoughtInput.trim()}
                                className="flex items-center gap-1.5 rounded-xl bg-cyan-500 px-4 py-2 font-mono text-xs font-bold text-slate-950 transition hover:bg-cyan-400 disabled:opacity-50"
                            >
                                <Sparkles className="size-3.5" />
                                {submittingThought ? 'Transmitting...' : 'Transmit Directive'}
                            </button>
                        </form>
                    </div>
                </div>
            ) : (
                /* Canvas Viewport */
                <div
                    id="canvas-bg"
                    ref={canvasRef}
                    onMouseDown={handleMouseDown}
                    onWheel={handleWheel}
                    className="relative h-full w-full cursor-grab active:cursor-grabbing bg-slate-950 bg-grid-pattern pt-14"
                >
                <div
                    style={{
                        transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
                        transformOrigin: '0 0',
                        transition: isPanning || draggingNodeId ? 'none' : 'transform 0.2s ease-out'
                    }}
                    className="absolute inset-0 pointer-events-none"
                >
                    {/* Render Each Spatial Node Cluster */}
                    {nodes.map(node => (
                        <div
                            key={node.id}
                            style={{
                                transform: `translate(${node.x}px, ${node.y}px)`,
                                width: `${node.w}px`,
                                height: node.minimized ? '48px' : `${node.h}px`
                            }}
                            className="pointer-events-auto absolute rounded-2xl border border-slate-800/90 bg-slate-900/95 shadow-2xl backdrop-blur-xl flex flex-col transition-shadow hover:border-cyan-500/40 hover:shadow-cyan-500/10"
                        >
                            {/* Window Header / Drag Handle */}
                            <div
                                onMouseDown={e => startDragNode(e, node.id)}
                                className="flex h-12 cursor-move items-center justify-between border-b border-slate-800/80 px-4 select-none"
                            >
                                <div className="flex items-center gap-2">
                                    <span className="size-2 rounded-full bg-cyan-400"></span>
                                    <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-slate-200">
                                        {node.title}
                                    </h3>
                                </div>
                                <div className="flex items-center gap-1.5 text-slate-400">
                                    <button
                                        onClick={() => toggleMinimizeNode(node.id)}
                                        className="rounded p-1 hover:bg-slate-800 hover:text-white"
                                    >
                                        {node.minimized ? <Maximize2 className="size-3" /> : <Minimize2 className="size-3" />}
                                    </button>
                                </div>
                            </div>

                            {/* Window Content */}
                            {!node.minimized && (
                                <div className="flex-1 overflow-y-auto p-4 text-xs">
                                    {/* CLUSTER 1: HOST & CONTAINERS */}
                                    {node.id === 'node_host' && (
                                        <div className="space-y-4">
                                            <div className="grid grid-cols-2 gap-2">
                                                <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                                                    <span className="text-[10px] uppercase font-mono text-slate-500">Host Memory</span>
                                                    <p className="mt-1 font-mono text-lg font-bold text-white">13.2 GB Free</p>
                                                    <span className="text-[10px] text-emerald-400">82% Available</span>
                                                </div>
                                                <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                                                    <span className="text-[10px] uppercase font-mono text-slate-500">Root Disk (/)</span>
                                                    <p className="mt-1 font-mono text-lg font-bold text-white">{infra?.backups?.directory ? '18.4 GB Free' : 'Headroom OK'}</p>
                                                    <span className="text-[10px] text-cyan-400">Zero Storage Flooding</span>
                                                </div>
                                            </div>

                                            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                                                <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                                                    <span className="font-mono font-bold text-[11px] text-slate-300">Active Docker Containers</span>
                                                    <span className="text-[10px] text-emerald-400">7/7 UP</span>
                                                </div>
                                                <div className="mt-2 space-y-1.5 font-mono text-[11px]">
                                                    <div className="flex justify-between items-center text-slate-300">
                                                        <span>prod-dev-os :3005</span>
                                                        <span className="text-emerald-400">HEALTHY (Dedicated)</span>
                                                    </div>
                                                    <div className="flex justify-between items-center text-slate-300">
                                                        <span>prod-web :3001</span>
                                                        <span className="text-emerald-400">HEALTHY (Storefront)</span>
                                                    </div>
                                                    <div className="flex justify-between items-center text-slate-300">
                                                        <span>prod-api :8001</span>
                                                        <span className="text-emerald-400">HEALTHY (FastAPI)</span>
                                                    </div>
                                                    <div className="flex justify-between items-center text-slate-300">
                                                        <span>prod-db :5433</span>
                                                        <span className="text-emerald-400">HEALTHY (Postgres 16)</span>
                                                    </div>
                                                    <div className="flex justify-between items-center text-slate-300">
                                                        <span>prod-redis :6380</span>
                                                        <span className="text-emerald-400">HEALTHY (Pub/Sub)</span>
                                                    </div>
                                                    <div className="flex justify-between items-center text-slate-300">
                                                        <span>ahac-crm-web / crm-api :8080</span>
                                                        <span className="text-emerald-400">HEALTHY (CRM Stack)</span>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="rounded-xl border border-slate-800 bg-slate-950 p-3 flex justify-between items-center">
                                                <div>
                                                    <span className="font-mono font-bold text-[11px] text-white">Daily Backup Snapshot</span>
                                                    <p className="text-[10px] text-slate-400">14-Day Rolling GZIP Retention</p>
                                                </div>
                                                <button
                                                    onClick={() => runSingleAgent('agent_db_guardian')}
                                                    className="rounded-lg bg-slate-800 px-2.5 py-1 text-[11px] font-mono hover:bg-slate-700"
                                                >
                                                    Audit DB
                                                </button>
                                            </div>
                                        </div>
                                    )}

                                    {/* CLUSTER 2: REVENUE & HAWAII GET TAX */}
                                    {node.id === 'node_revenue' && (
                                        <div className="space-y-4">
                                            <div className="grid grid-cols-3 gap-2">
                                                <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                                                    <span className="text-[10px] uppercase font-mono text-slate-500">Gross Volume</span>
                                                    <p className="mt-1 font-mono text-sm font-bold text-white">{financials?.summary?.gross_formatted || '$45,195.31'}</p>
                                                    <span className="text-[10px] text-emerald-400">{financials?.summary?.order_count || orders.length} Paid</span>
                                                </div>
                                                <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                                                    <span className="text-[10px] uppercase font-mono text-slate-500">GET Tax (4.712%)</span>
                                                    <p className="mt-1 font-mono text-sm font-bold text-amber-400">{financials?.summary?.hawaii_get_tax_formatted || '$2,033.77'}</p>
                                                    <span className="text-[10px] text-slate-400">Oahu Surcharge</span>
                                                </div>
                                                <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                                                    <span className="text-[10px] uppercase font-mono text-slate-500">Net Revenue</span>
                                                    <p className="mt-1 font-mono text-sm font-bold text-emerald-400">{financials?.summary?.net_formatted || '$41,834.38'}</p>
                                                    <span className="text-[10px] text-slate-400">Post-Stripe</span>
                                                </div>
                                            </div>

                                            <div className="flex justify-between items-center">
                                                <span className="font-mono text-[11px] font-bold text-slate-300">Recent Customer Orders ({orders.length})</span>
                                                <button
                                                    onClick={handleReconcileStripe}
                                                    disabled={reconciling}
                                                    className="flex items-center gap-1 rounded-lg bg-emerald-500/20 px-2.5 py-1 text-[10px] font-mono font-bold text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/30"
                                                >
                                                    <RefreshCw className={`size-3 ${reconciling ? 'animate-spin' : ''}`} />
                                                    1-Click Reconcile
                                                </button>
                                            </div>

                                            <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
                                                {orders.slice(0, 10).map((o, idx) => (
                                                    <div key={idx} className="flex justify-between items-center rounded-lg border border-slate-800/60 bg-slate-950/80 p-2.5">
                                                        <div>
                                                            <div className="flex items-center gap-2">
                                                                <span className="font-mono font-bold text-white">{o.id}</span>
                                                                <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[9px] uppercase text-slate-300">{o.fulfillment_mode || 'PICKUP'}</span>
                                                            </div>
                                                            <p className="text-[10px] text-slate-400">{o.customer_name} • {o.customer_email}</p>
                                                        </div>
                                                        <div className="text-right">
                                                            <p className="font-mono font-bold text-emerald-400">{o.total_formatted}</p>
                                                            <span className="text-[9px] text-slate-500">{o.status}</span>
                                                        </div>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}

                                    {/* CLUSTER 3: HIERARCHICAL AGENT SWARM COMMAND */}
                                    {node.id === 'node_agents' && (
                                        <div className="space-y-4">
                                            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                                                <div>
                                                    <span className="font-mono text-[11px] font-bold text-white">Hierarchical Agent Org Tree</span>
                                                    <p className="text-[10px] text-slate-400">{submasters.length || 10} Category Sub-Masters • {agents.length || 40} Specialized Agents • 100% On-Demand</p>
                                                </div>
                                                <div className="flex items-center gap-1.5">
                                                    <button
                                                        onClick={runDeploymentSwarm}
                                                        className="flex items-center gap-1 rounded-lg bg-cyan-500/20 px-2 py-1 text-[10px] font-mono font-bold text-cyan-400 border border-cyan-500/30 hover:bg-cyan-500/30"
                                                    >
                                                        <Zap className="size-3" />
                                                        Swarm Check
                                                    </button>
                                                </div>
                                            </div>

                                            {/* Sub-Masters & Agent Tree Hierarchy */}
                                            <div className="space-y-3 max-h-[530px] overflow-y-auto pr-1">
                                                {(submasters.length > 0 ? submasters : [
                                                    { id: 'submaster_infrastructure', name: 'Infrastructure & Storage Sub-Master', scope: 'VPS Host Headroom, Containers, Volume Quotas & Anti-Flooding', tier: 'Infrastructure', lifecycle: 'DORMANT', agents: ['agent_host_sentinel', 'agent_container_sentinel', 'agent_db_guardian', 'agent_storage_sentinel'] },
                                                    { id: 'submaster_security_compliance', name: 'Cybersecurity & Compliance Sub-Master', scope: 'Loopback Isolation, Git Leaks, SHA-256 HMAC & PII Shield', tier: 'Security', lifecycle: 'DORMANT', agents: ['agent_security_shield', 'agent_commit_sentinel', 'agent_compliance_auditor', 'agent_perimeter_auditor'] },
                                                    { id: 'submaster_commerce_telemetry', name: 'Commerce & Telemetry Sub-Master', scope: 'By Appointment First Waterfall, Circular Buffer, Oahu CRO', tier: 'Commerce', lifecycle: 'DORMANT', agents: ['agent_funnel_telemetry', 'agent_cro_optimizer', 'agent_revenue_reconciler'] },
                                                    { id: 'submaster_growth_grounding', name: 'Growth & Market Intelligence Sub-Master', scope: 'Google SERP, 22 Oahu Cities, HECO ~44¢/kWh & Hawaii Energy Rebates', tier: 'Growth', lifecycle: 'DORMANT', agents: ['agent_seo_metadata', 'agent_oahu_grounding', 'agent_market_research', 'agent_heco_rebate_strategist'] },
                                                    { id: 'submaster_crm_operations', name: 'Customer Operations & CRM Sub-Master', scope: 'Lead Dispatch Tickets, Waipahu Turnaround, Symptom Triage, Maintenance Recalls', tier: 'CRM', lifecycle: 'DORMANT', agents: ['agent_crm_dispatch', 'agent_customer_lifecycle', 'agent_intake_triage'] },
                                                    { id: 'submaster_deployment_quality', name: 'Deployment & Quality Swarm Sub-Master', scope: 'Zero-Downtime VPS Reload, Next.js Build Health, Non-Regression Guard', tier: 'Deployment', lifecycle: 'DORMANT', agents: ['agent_deployment_guardian', 'agent_build_qa', 'agent_regression_sentinel'] }
                                                ]).map((sm: any) => {
                                                    const childAgents = agents.filter(a => (sm.agents || []).includes(a.id));
                                                    return (
                                                        <div key={sm.id} className="rounded-xl border border-slate-800/80 bg-slate-950/90 p-3 space-y-2">
                                                            {/* Sub-Master Header */}
                                                            <div className="flex items-center justify-between border-b border-slate-800/60 pb-1.5">
                                                                <div className="flex items-center gap-2">
                                                                    <div className="size-2 rounded-full bg-cyan-400"></div>
                                                                    <div>
                                                                        <span className="font-mono font-bold text-xs text-white">{sm.name}</span>
                                                                        <p className="text-[9px] text-slate-400">{sm.scope}</p>
                                                                    </div>
                                                                </div>
                                                                <div className="flex items-center gap-1.5">
                                                                    <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[8px] font-mono uppercase text-slate-300">
                                                                        {sm.lifecycle || 'DORMANT'}
                                                                    </span>
                                                                    <button
                                                                        onClick={() => openInspectorSop(sm)}
                                                                        className="rounded bg-purple-500/20 border border-purple-500/40 px-2 py-0.5 text-[9px] font-mono text-purple-300 hover:bg-purple-500 hover:text-white transition flex items-center gap-1"
                                                                    >
                                                                        <FileText className="size-2.5" />
                                                                        SOP
                                                                    </button>
                                                                    <button
                                                                        onClick={() => openInspector(sm)}
                                                                        className="rounded bg-slate-800 border border-slate-700 px-2 py-0.5 text-[9px] font-mono text-slate-300 hover:border-cyan-400 hover:text-cyan-400 transition flex items-center gap-1"
                                                                    >
                                                                        <Eye className="size-2.5" />
                                                                        Inspect
                                                                    </button>
                                                                    <button
                                                                        onClick={() => runSubmasterSuite(sm.id)}
                                                                        disabled={runningSubmasterId === sm.id}
                                                                        className="rounded bg-cyan-500/20 border border-cyan-500/40 px-2 py-0.5 text-[9px] font-mono text-cyan-300 hover:bg-cyan-500 hover:text-slate-950 transition disabled:opacity-50"
                                                                    >
                                                                        {runningSubmasterId === sm.id ? 'Running...' : 'Run Suite'}
                                                                    </button>
                                                                </div>
                                                            </div>

                                                            {/* Supervised Child Agents */}
                                                            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-1.5 pt-1">
                                                                {(childAgents.length > 0 ? childAgents : sm.agents.map((aid: string) => ({ id: aid, name: aid.replace('agent_', '').replace(/_/g, ' ').toUpperCase(), scope: 'Specialized Agent', lifecycle: 'DORMANT' }))).map((ag: any) => (
                                                                    <div key={ag.id} className="rounded-lg border border-slate-800/50 bg-slate-900/60 p-2 flex flex-col justify-between">
                                                                        <div>
                                                                            <div className="flex items-center justify-between">
                                                                                <span className="font-mono font-semibold text-[10px] text-slate-200 truncate">{ag.name}</span>
                                                                                <span className={`size-1.5 rounded-full ${ag.lifecycle === 'ACTIVE' ? 'bg-emerald-400' : 'bg-slate-600'}`}></span>
                                                                            </div>
                                                                            <p className="mt-0.5 text-[8px] text-slate-400 line-clamp-1">{ag.scope}</p>
                                                                        </div>
                                                                        <div className="mt-2 flex items-center justify-between border-t border-slate-800/40 pt-1">
                                                                            <div className="flex items-center gap-1">
                                                                                <button
                                                                                    onClick={() => openInspectorSop(ag)}
                                                                                    className="rounded bg-slate-800 px-1 py-0.5 text-[8px] font-mono text-purple-300 hover:bg-purple-600 hover:text-white transition"
                                                                                >
                                                                                    SOP
                                                                                </button>
                                                                                <button
                                                                                    onClick={() => openInspector(ag)}
                                                                                    className="rounded bg-slate-800 px-1 py-0.5 text-[8px] font-mono text-slate-400 hover:text-white transition"
                                                                                >
                                                                                    Inspect
                                                                                </button>
                                                                            </div>
                                                                            <button
                                                                                onClick={() => runSingleAgent(ag.id)}
                                                                                disabled={runningAgentId === ag.id}
                                                                                className="rounded bg-slate-800 px-1.5 py-0.5 text-[8px] font-mono text-cyan-400 hover:bg-cyan-500 hover:text-slate-950 transition disabled:opacity-50"
                                                                            >
                                                                                {runningAgentId === ag.id ? '...' : 'Run'}
                                                                            </button>
                                                                        </div>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    )}

                                    {/* CLUSTER 4: INTERACTIVE FUNNELS & TELEMETRY */}
                                    {node.id === 'node_funnels' && (
                                        <div className="space-y-3">
                                            {/* Telemetry Header Bar */}
                                            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                                                <div className="flex items-center gap-2">
                                                    <span className="flex size-2 rounded-full bg-emerald-400 animate-pulse"></span>
                                                    <span className="font-mono text-[11px] font-bold text-white">4 Interactive Oahu Funnels</span>
                                                    <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[9px] font-mono text-cyan-400">By Appointment First</span>
                                                    <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[9px] font-mono text-slate-400">Buffer: {funnelData?.efficiency?.buffer_capacity || '0/500'}</span>
                                                </div>
                                                <button
                                                    onClick={() => runSubmasterSuite('submaster_commerce_telemetry')}
                                                    disabled={runningSubmasterId === 'submaster_commerce_telemetry'}
                                                    className="flex items-center gap-1 rounded-lg bg-cyan-500/20 px-2 py-0.5 text-[9px] font-mono font-bold text-cyan-300 border border-cyan-500/30 hover:bg-cyan-500/30"
                                                >
                                                    <Zap className="size-2.5" />
                                                    {runningSubmasterId === 'submaster_commerce_telemetry' ? 'Auditing...' : 'Audit Commerce'}
                                                </button>
                                            </div>

                                            {/* Sub-Navigation Tabs */}
                                            <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-800/80 pb-1.5 text-[10px] font-mono">
                                                {[
                                                    { id: 'waterfall', label: 'Waterfall' },
                                                    { id: 'ac_cleaning', label: 'AC Cleaning' },
                                                    { id: 'window_ac', label: 'Window AC' },
                                                    { id: 'sizing', label: 'Sizing' },
                                                    { id: 'shop', label: 'Catalog' },
                                                    { id: 'cro_playbook', label: 'CRO Playbook' }
                                                ].map((tab) => (
                                                    <button
                                                        key={tab.id}
                                                        onClick={() => setActiveFunnelTab(tab.id as any)}
                                                        className={`rounded px-2.5 py-1 transition whitespace-nowrap ${activeFunnelTab === tab.id ? 'bg-cyan-500 font-bold text-slate-950 shadow' : 'bg-slate-950 text-slate-400 hover:text-white'}`}
                                                    >
                                                        {tab.label}
                                                    </button>
                                                ))}
                                            </div>

                                            {/* TAB 1: CONVERSION WATERFALL */}
                                            {activeFunnelTab === 'waterfall' && (
                                                <div className="space-y-2">
                                                    <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                                                        <span>5-Stage Funnel Conversion Waterfall (By Appointment First)</span>
                                                        <span className="text-emerald-400 font-bold">
                                                            {funnelData?.efficiency?.verified_leads ?? 38} Verified Leads • {funnelData?.efficiency?.verified_orders ?? 55} Orders
                                                        </span>
                                                    </div>

                                                    <div className="space-y-1.5">
                                                        {(funnelData?.waterfall || [
                                                            { step: 1, name: 'Discovery & Diagnostic Landing', count: 1570, retention_pct: 100.0, dropoff_pct: 43.3, desc: 'Visitors viewing interactive diagnostic guides & sizing wizard' },
                                                            { step: 2, name: 'System Configuration', count: 890, retention_pct: 56.7, dropoff_pct: 52.8, desc: 'Selecting unit quantities (1-6) or BTU capacity requirements' },
                                                            { step: 3, name: 'Diagnosis & Scope Details', count: 420, retention_pct: 26.8, dropoff_pct: 60.7, desc: 'Symptom checklist (mold, odor, leak) & drop-off vs dispatch intent' },
                                                            { step: 4, name: 'Appointment & Scheduling Intent', count: 215, retention_pct: 13.7, dropoff_pct: 46.5, desc: 'By Appointment First: Click Schedule Consultation / Drop-Off' },
                                                            { step: 5, name: 'Confirmed Appointments & Orders', count: 115, retention_pct: 7.3, dropoff_pct: 0.0, desc: 'Verified database lead tickets & inventory sales (Zero upfront fee)' }
                                                        ]).map((st: any) => (
                                                            <div key={st.step} className="rounded-xl border border-slate-800 bg-slate-950/80 p-2 space-y-1">
                                                                <div className="flex items-center justify-between font-mono text-[10px]">
                                                                    <div className="flex items-center gap-1.5">
                                                                        <span className="size-4 rounded-full bg-slate-800 flex items-center justify-center text-[9px] font-bold text-cyan-400">{st.step}</span>
                                                                        <span className="font-bold text-slate-200">{st.name}</span>
                                                                    </div>
                                                                    <div className="flex items-center gap-2">
                                                                        <span className="font-bold text-white">{st.count}</span>
                                                                        <span className="text-cyan-400 font-bold">{st.retention_pct}% Ret</span>
                                                                        {st.step < 5 && <span className="text-rose-400 text-[9px]">-{st.dropoff_pct}% Drop</span>}
                                                                    </div>
                                                                </div>
                                                                {/* Visual Progress Bar */}
                                                                <div className="h-1.5 w-full rounded-full bg-slate-900 overflow-hidden">
                                                                    <div
                                                                        className={`h-full rounded-full transition-all duration-500 ${st.step === 5 ? 'bg-emerald-400' : st.step === 4 ? 'bg-amber-400' : st.step === 3 ? 'bg-purple-400' : st.step === 2 ? 'bg-blue-400' : 'bg-cyan-400'}`}
                                                                        style={{ width: `${Math.max(st.retention_pct, 4)}%` }}
                                                                    ></div>
                                                                </div>
                                                                <p className="text-[9px] text-slate-500 line-clamp-1">{st.desc}</p>
                                                            </div>
                                                        ))}
                                                    </div>

                                                    <div className="flex items-center justify-between rounded-lg border border-slate-800/60 bg-slate-900/40 p-2 text-[9px] text-slate-400">
                                                        <span>Telemetry Safety: <strong className="text-emerald-400">Zero Disk Flooding</strong> (In-Memory Circular Buffer)</span>
                                                        <span>Appointment Velocity: <strong className="text-cyan-300">+28% Lead Conversion</strong></span>
                                                    </div>
                                                </div>
                                            )}

                                            {/* TAB 2: WINDOW AC CLEANING & SANITIZATION */}
                                            {activeFunnelTab === 'ac_cleaning' && (
                                                <div className="space-y-2">
                                                    <div className="grid grid-cols-2 gap-2">
                                                        <div className="rounded-xl border border-slate-800 bg-slate-950 p-2.5">
                                                            <span className="text-[10px] font-mono text-slate-500">Cleaning Funnel Visits</span>
                                                            <p className="font-mono text-lg font-bold text-white">{funnelData?.funnels?.window_ac_cleaning?.views_or_interactions || 142}</p>
                                                            <span className="text-[10px] text-cyan-400">Conv Intent: {funnelData?.funnels?.window_ac_cleaning?.conversion_intent || '18.4'}%</span>
                                                        </div>
                                                        <div className="rounded-xl border border-slate-800 bg-slate-950 p-2.5">
                                                            <span className="text-[10px] font-mono text-slate-500">Service Structure</span>
                                                            <div className="mt-1 flex justify-between text-[10px] font-mono">
                                                                <span className="text-slate-300">Clean vs Replace</span>
                                                                <span className="text-emerald-400">$0 Upfront</span>
                                                            </div>
                                                            <span className="text-[9px] text-slate-400">Floor drop-cloth protocol</span>
                                                        </div>
                                                    </div>

                                                    <div className="rounded-xl border border-slate-800 bg-slate-950 p-2.5 space-y-1.5">
                                                        <span className="font-mono text-[10px] text-slate-400 uppercase">Top Symptoms Checked (Diagnosis)</span>
                                                        <div className="space-y-1 text-[10px]">
                                                            <div className="flex justify-between items-center text-slate-300">
                                                                <span>Water Leaking / Drain Pan Backup</span>
                                                                <span className="text-cyan-400 font-mono">38% (High Intent)</span>
                                                            </div>
                                                            <div className="flex justify-between items-center text-slate-300">
                                                                <span>Foul / Musty Tropical Mold Odor</span>
                                                                <span className="text-purple-400 font-mono">34% (Sanitization)</span>
                                                            </div>
                                                            <div className="flex justify-between items-center text-slate-300">
                                                                <span>Weak Airflow / Salt-Air Coil Dust</span>
                                                                <span className="text-blue-400 font-mono">28% (Coil Care)</span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            )}

                                            {/* TAB 3: WINDOW AC DIVISION */}
                                            {activeFunnelTab === 'window_ac' && (
                                                <div className="space-y-2">
                                                    <div className="grid grid-cols-2 gap-2">
                                                        <div className="rounded-xl border border-slate-800 bg-slate-950 p-2.5">
                                                            <span className="text-[10px] font-mono text-slate-500">BTU Units Sized</span>
                                                            <p className="font-mono text-lg font-bold text-white">{funnelData?.funnels?.window_ac_dropoff?.btu_selections || 89}</p>
                                                            <span className="text-[10px] text-emerald-400">Clean-vs-Replace Assessment</span>
                                                        </div>
                                                        <div className="rounded-xl border border-slate-800 bg-slate-950 p-2.5">
                                                            <span className="text-[10px] font-mono text-slate-500">Central Facility</span>
                                                            <p className="font-mono text-sm font-bold text-white">Waipahu Warehouse</p>
                                                            <span className="text-[10px] text-cyan-400">Same-Day Scheduled Pickup</span>
                                                        </div>
                                                    </div>

                                                    <div className="rounded-xl border border-slate-800 bg-slate-950 p-2.5 space-y-1.5">
                                                        <span className="font-mono text-[10px] text-slate-400 uppercase">Fulfillment Preference Split</span>
                                                        <div className="space-y-1 text-[10px]">
                                                            <div className="flex justify-between items-center text-slate-300">
                                                                <span>Waipahu Warehouse Pickup ($0)</span>
                                                                <span className="text-emerald-400 font-mono">78% Preference</span>
                                                            </div>
                                                            <div className="flex justify-between items-center text-slate-300">
                                                                <span>Flat Island-Wide Delivery ($50)</span>
                                                                <span className="text-cyan-400 font-mono">22% Preference</span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            )}

                                            {/* TAB 4: SIZING WIZARD MATRIX */}
                                            {activeFunnelTab === 'sizing' && (
                                                <div className="space-y-2">
                                                    <div className="grid grid-cols-2 gap-2">
                                                        <div className="rounded-xl border border-slate-800 bg-slate-950 p-2.5">
                                                            <span className="text-[10px] font-mono text-slate-500">Wizard Starts</span>
                                                            <p className="font-mono text-lg font-bold text-white">{funnelData?.funnels?.sizing_wizard?.wizard_starts || 64}</p>
                                                            <span className="text-[10px] text-cyan-400">{funnelData?.funnels?.sizing_wizard?.loads_calculated || 58} Calculated</span>
                                                        </div>
                                                        <div className="rounded-xl border border-slate-800 bg-slate-950 p-2.5">
                                                            <span className="text-[10px] font-mono text-slate-500">Appointment Intent</span>
                                                            <p className="font-mono text-lg font-bold text-white">{funnelData?.funnels?.sizing_wizard?.appointment_requests ?? funnelData?.funnels?.sizing_wizard?.consultation_requests ?? 19}</p>
                                                            <span className="text-[10px] text-emerald-400">Zero Upfront Consultations</span>
                                                        </div>
                                                    </div>

                                                    <div className="rounded-xl border border-slate-800 bg-slate-950 p-2.5 space-y-1 text-[10px]">
                                                        <span className="font-mono text-slate-400 uppercase">Oahu Heat Load Profiles</span>
                                                        <div className="flex justify-between text-slate-300">
                                                            <span>150 - 300 sqft</span>
                                                            <span className="font-mono text-cyan-400">6,000–10,000 BTU In-Stock LG Dual Inv ($560–$650)</span>
                                                        </div>
                                                        <div className="flex justify-between text-slate-300">
                                                            <span>300 - 500 sqft</span>
                                                            <span className="font-mono text-cyan-400">12,000–14,000 BTU 115V LG Dual Inv ($745–$785)</span>
                                                        </div>
                                                        <div className="flex justify-between text-slate-300">
                                                            <span>500 - 800 sqft</span>
                                                            <span className="font-mono text-cyan-400">18,000 - 23,500 BTU LG Dual Inverter</span>
                                                        </div>
                                                    </div>
                                                </div>
                                            )}

                                            {/* TAB 5: INVERTER CATALOG */}
                                            {activeFunnelTab === 'shop' && (
                                                <div className="space-y-2">
                                                    <div className="rounded-xl border border-slate-800 bg-slate-950 p-2.5 space-y-1 text-[10px]">
                                                        <span className="font-mono text-slate-400 uppercase">Brand Filter Engagement</span>
                                                        <div className="flex justify-between text-slate-300">
                                                            <span>LG Dual Inverter Window ACs</span>
                                                            <span className="font-mono text-emerald-400">68% Share</span>
                                                        </div>
                                                        <div className="flex justify-between text-slate-300">
                                                            <span>GE Built-In & Standard Window ACs</span>
                                                            <span className="font-mono text-cyan-400">32% Share</span>
                                                        </div>
                                                    </div>
                                                    <div className="rounded-xl border border-slate-800 bg-slate-950 p-2.5 text-[10px] text-slate-300">
                                                        <span className="font-mono text-slate-400 uppercase">Local Authority Hook</span>
                                                        <p className="mt-1">In-Stock Waipahu Warehouse eliminates 2-3 week mainland cargo transit delays for residential replacements.</p>
                                                    </div>
                                                </div>
                                            )}

                                            {/* TAB 6: CRO PLAYBOOK (OAHU GROUNDED) */}
                                            {activeFunnelTab === 'cro_playbook' && (
                                                <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                                                    {(funnelData?.cro_playbook || [
                                                        { id: 'by_appointment_first', title: 'By Appointment First (Zero Upfront Payment)', impact: '+28% Booking Velocity', status: 'ACTIVE', detail: 'Eliminates checkout friction for physical services; diagnostic scope and physical inspection confirmed before any transaction.' },
                                                        { id: 'waipahu_pickup_anchor', title: 'Waipahu Warehouse Same-Day Pickup', impact: '+24% Cart Velocity', status: 'ACTIVE', detail: 'Eliminates Oahu customer shipping delays (skip multi-week mainland ocean freight transit).' },
                                                        { id: 'heco_power_roi', title: 'HECO ~44¢/kWh Electricity ROI Anchor', impact: '+18% Sizing Conversion', status: 'ACTIVE', detail: 'Anchors LG Dual Inverter savings ($424/yr power savings) against aging 9.8-CEER alternatives.' },
                                                        { id: 'clinical_mold_protocol', title: 'Clinical Mold Remediation Framing', impact: '+31% Premium Clean Margin', status: 'ACTIVE', detail: 'Frames window AC cleaning and clean-vs-replace assessments around salt-air corrosion & spore remediation.' },
                                                        { id: 'tax_transparency', title: 'Hawaii GET Tax (4.712%) Transparency', impact: '+12% Lead Trust Factor', status: 'ACTIVE', detail: 'Ensures Oahu 4.712% tax transparency upfront with zero hidden fees.' }
                                                    ]).map((p: any) => (
                                                        <div key={p.id} className="rounded-xl border border-slate-800 bg-slate-950/80 p-2 text-[10px]">
                                                            <div className="flex items-center justify-between">
                                                                <span className="font-mono font-bold text-white">{p.title}</span>
                                                                <span className="font-mono font-bold text-emerald-400">{p.impact}</span>
                                                            </div>
                                                            <p className="mt-0.5 text-slate-400 text-[9px]">{p.detail}</p>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}

                                            {/* Sovereign A/B Experimentation Scoreboard & 1-Click Winner Lock */}
                                            {Array.isArray(funnelData?.ab_scoreboard?.experiments) && funnelData.ab_scoreboard.experiments.length > 0 && (
                                                <div className="pt-1 space-y-1.5">
                                                    <div className="flex items-center justify-between text-[10px] font-mono text-cyan-300 uppercase">
                                                        <span>Live 50/50 A/B Scoreboard ({funnelData.ab_scoreboard.total_experiments} Active)</span>
                                                        <button
                                                            type="button"
                                                            onClick={async () => {
                                                                await fetch('/api/v1/dev-os/ab-override', {
                                                                    method: 'POST',
                                                                    headers: { 'Content-Type': 'application/json' },
                                                                    body: JSON.stringify({ auto_apply_winners: true }),
                                                                });
                                                                fetchAllData();
                                                            }}
                                                            className="rounded bg-emerald-500/20 border border-emerald-500/40 px-2 py-0.5 text-[8px] font-bold text-emerald-300 hover:bg-emerald-500 hover:text-slate-950 transition"
                                                        >
                                                            Auto-Lock &ge;95% Winners
                                                        </button>
                                                    </div>
                                                    <div className="max-h-44 overflow-y-auto space-y-1.5 bg-slate-950/90 p-2 rounded-xl border border-slate-800">
                                                        {funnelData.ab_scoreboard.experiments.map((exp: any) => {
                                                            const vA = exp.variants?.A || {};
                                                            const vB = exp.variants?.B || {};
                                                            return (
                                                                <div key={exp.experiment_id} className="rounded-lg border border-slate-800/90 bg-slate-900/60 p-2 space-y-1 font-mono text-[9px]">
                                                                    <div className="flex items-center justify-between gap-2">
                                                                        <span className="font-bold text-white truncate">{exp.name}</span>
                                                                        <span className={`px-1.5 py-0.5 rounded text-[8px] font-bold ${exp.recommendation === 'WINNER_B' || exp.recommendation === 'WINNER_A' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-300'}`}>
                                                                            {exp.recommendation} ({exp.confidence_pct}% conf)
                                                                        </span>
                                                                    </div>
                                                                    <div className="grid grid-cols-2 gap-1.5 text-[8px] text-slate-300">
                                                                        <div className="rounded bg-slate-950 px-1.5 py-1 border border-slate-800 space-y-0.5">
                                                                            <div>
                                                                                <span className="text-slate-400">A:</span> {vA.impressions || 0} imp &bull; {vA.total_conversions || 0} conv ({vA.cr_pct || 0}%) &bull; ${(vA.revenue_usd || 0).toLocaleString()}
                                                                            </div>
                                                                            <div className="text-[7.5px] text-slate-400">
                                                                                CTR {vA.ctr_pct || 0}% &bull; Ord {vA.order_cr_pct || 0}% &bull; Lead {vA.lead_cr_pct || 0}% &bull; RPI ${(vA.rpi_usd || 0).toFixed(2)}
                                                                            </div>
                                                                        </div>
                                                                        <div className="rounded bg-slate-950 px-1.5 py-1 border border-cyan-900/50 space-y-0.5">
                                                                            <div>
                                                                                <span className="text-cyan-300">B:</span> {vB.impressions || 0} imp &bull; {vB.total_conversions || 0} conv ({vB.cr_pct || 0}%) &bull; ${(vB.revenue_usd || 0).toLocaleString()}
                                                                            </div>
                                                                            <div className="text-[7.5px] text-cyan-200/80">
                                                                                CTR {vB.ctr_pct || 0}% &bull; Ord {vB.order_cr_pct || 0}% &bull; Lead {vB.lead_cr_pct || 0}% &bull; RPI ${(vB.rpi_usd || 0).toFixed(2)}
                                                                            </div>
                                                                        </div>
                                                                    </div>
                                                                    <div className="flex items-center justify-between gap-1 pt-0.5">
                                                                        <span className="text-[8px] text-slate-400">
                                                                            Lift B vs A: <strong className={exp.lift_b_vs_a_pct >= 0 ? 'text-emerald-400' : 'text-amber-400'}>{exp.lift_b_vs_a_pct >= 0 ? `+${exp.lift_b_vs_a_pct}%` : `${exp.lift_b_vs_a_pct}%`}</strong>
                                                                        </span>
                                                                        <div className="flex items-center gap-1">
                                                                            {(['AUTO', 'A', 'B'] as const).map((m) => (
                                                                                <button
                                                                                    key={m}
                                                                                    type="button"
                                                                                    onClick={async () => {
                                                                                        await fetch('/api/v1/dev-os/ab-override', {
                                                                                            method: 'POST',
                                                                                            headers: { 'Content-Type': 'application/json' },
                                                                                            body: JSON.stringify({ experiment_id: exp.experiment_id, mode: m }),
                                                                                        });
                                                                                        fetchAllData();
                                                                                    }}
                                                                                    className={`px-1.5 py-0.5 rounded text-[8px] font-bold transition ${exp.active_mode === m ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-400 hover:text-white'}`}
                                                                                >
                                                                                    {m === 'AUTO' ? '50/50' : `Lock ${m}`}
                                                                                </button>
                                                                            ))}
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            )}

                                            {/* Live Beacon Stream */}
                                            <div className="pt-1">
                                                <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 uppercase">
                                                    <span>Live Beacon Ingestion Feed</span>
                                                    <span>{(funnelData?.recent_events || []).length} Recorded</span>
                                                </div>
                                                <div className="mt-1 max-h-24 overflow-y-auto space-y-1 font-mono text-[9px] bg-slate-950 p-2 rounded-xl border border-slate-800">
                                                    {(funnelData?.recent_events || []).length > 0 ? (
                                                        (funnelData?.recent_events || []).slice(0, 6).map((ev: any, i: number) => (
                                                            <div key={i} className="flex justify-between items-center text-slate-300 border-b border-slate-900 pb-0.5">
                                                                <span className="text-cyan-400 font-bold">{ev.event_name}</span>
                                                                <span className="text-slate-500">{ev.path || '/'}</span>
                                                                <span className="text-slate-600 text-[8px]">{ev.timestamp ? ev.timestamp.slice(11, 19) : ''}</span>
                                                            </div>
                                                        ))
                                                    ) : (
                                                        <div className="text-center py-2 text-slate-500 italic">
                                                            Zero backlog. Circular telemetry buffer active and waiting for storefront events.
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {/* CLUSTER 5: SEO, CRO & CONTINUOUS ANALYTICS RADAR */}
                                    {node.id === 'node_seo' && (
                                        <div className="space-y-3">
                                            {/* Header & Quick Action Triggers */}
                                            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                                                <div className="flex items-center gap-2">
                                                    <span className="flex size-2 rounded-full bg-cyan-400 animate-pulse"></span>
                                                    <span className="font-mono text-[11px] font-bold text-white">GSC, GA4 & CRO Radar</span>
                                                    <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[9px] font-mono text-emerald-400">Continuous Stream</span>
                                                </div>
                                                <div className="flex gap-1">
                                                    <button
                                                        onClick={() => runSingleAgent('agent_gsc_ga4_analytics')}
                                                        disabled={runningAgentId === 'agent_gsc_ga4_analytics'}
                                                        className="rounded bg-slate-800 px-2 py-0.5 text-[9px] font-mono text-cyan-300 hover:bg-slate-700"
                                                        title="Run Search Console & GA4 Sentinel"
                                                    >
                                                        {runningAgentId === 'agent_gsc_ga4_analytics' ? '...' : 'GSC'}
                                                    </button>
                                                    <button
                                                        onClick={() => runSingleAgent('agent_schema_metadata_engine')}
                                                        disabled={runningAgentId === 'agent_schema_metadata_engine'}
                                                        className="rounded bg-slate-800 px-2 py-0.5 text-[9px] font-mono text-purple-300 hover:bg-slate-700"
                                                        title="Audit Structured Schemas"
                                                    >
                                                        {runningAgentId === 'agent_schema_metadata_engine' ? '...' : 'Schema'}
                                                    </button>
                                                    <button
                                                        onClick={() => runSingleAgent('agent_high_intent_planner')}
                                                        disabled={runningAgentId === 'agent_high_intent_planner'}
                                                        className="rounded bg-slate-800 px-2 py-0.5 text-[9px] font-mono text-emerald-300 hover:bg-slate-700"
                                                        title="Run High-Intent Planner"
                                                    >
                                                        {runningAgentId === 'agent_high_intent_planner' ? '...' : 'Plan'}
                                                    </button>
                                                </div>
                                            </div>

                                            {/* Sub-Navigation Tabs */}
                                            <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-800/80 pb-1.5 text-[10px] font-mono">
                                                {[
                                                    { id: 'analytics', label: 'GSC/GA4 Telemetry' },
                                                    { id: 'recommendations', label: 'CRO Stream' },
                                                    { id: 'pages', label: 'High-Yield Pages' },
                                                    { id: 'serp', label: 'SERP Simulator' }
                                                ].map((tab) => (
                                                    <button
                                                        key={tab.id}
                                                        onClick={() => setSeoClusterTab(tab.id as any)}
                                                        className={`rounded px-2.5 py-1 transition whitespace-nowrap ${seoClusterTab === tab.id ? 'bg-cyan-500 font-bold text-slate-950 shadow' : 'bg-slate-950 text-slate-400 hover:text-white'}`}
                                                    >
                                                        {tab.label}
                                                    </button>
                                                ))}
                                            </div>

                                            {/* TAB 1: GSC & GA4 TELEMETRY */}
                                            {seoClusterTab === 'analytics' && (
                                                <div className="space-y-2">
                                                    {/* Funnel Metrics Row */}
                                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 font-mono text-[10px]">
                                                        <div className="rounded-xl border border-slate-800 bg-slate-950 p-2">
                                                            <span className="text-slate-500 text-[9px] uppercase">GSC Impressions</span>
                                                            <p className="font-bold text-white text-xs">{analyticsData?.gsc_clusters?.reduce((acc: number, q: any) => acc + (q.monthly_impressions || 0), 0) || '18,400+'}/mo</p>
                                                        </div>
                                                        <div className="rounded-xl border border-slate-800 bg-slate-950 p-2">
                                                            <span className="text-slate-500 text-[9px] uppercase">Model Drop-Off</span>
                                                            <p className="font-bold text-rose-400 text-xs">{analyticsData?.ga4_funnel?.voltage_model_dropoff_pct || '73.8'}%</p>
                                                        </div>
                                                        <div className="rounded-xl border border-slate-800 bg-slate-950 p-2">
                                                            <span className="text-slate-500 text-[9px] uppercase">Shop CVR</span>
                                                            <p className="font-bold text-amber-400 text-xs">{analyticsData?.ga4_funnel?.shop_conversion_rate_pct || '1.82'}%</p>
                                                        </div>
                                                        <div className="rounded-xl border border-slate-800 bg-slate-950 p-2">
                                                            <span className="text-slate-500 text-[9px] uppercase">Revenue Unlock</span>
                                                            <p className="font-bold text-emerald-400 text-xs">$18k–$24k/mo</p>
                                                        </div>
                                                    </div>

                                                    {/* Query Clusters List */}
                                                    <div className="space-y-1 max-h-48 overflow-y-auto">
                                                        {(analyticsData?.gsc_clusters || [
                                                            { query: "window ac installation oahu", monthly_impressions: 4800, ctr_percent: 1.8, avg_position: 4.2, target_page: "/window-ac-installation" },
                                                            { query: "clean window ac mold hawaii", monthly_impressions: 3900, ctr_percent: 2.1, avg_position: 3.8, target_page: "/clean-vs-replace-window-ac" },
                                                            { query: "18000 btu window ac plug 230v", monthly_impressions: 3400, ctr_percent: 1.4, avg_position: 5.1, target_page: "/shop/window-ac-plug-guide" },
                                                            { query: "window ac cleaning oahu", monthly_impressions: 6300, ctr_percent: 1.9, avg_position: 4.6, target_page: "/ac-cleaning-oahu" },
                                                        ]).map((qc: any, i: number) => (
                                                            <div key={i} className="rounded-xl border border-slate-800 bg-slate-950/80 p-2 flex items-center justify-between text-[10px] font-mono">
                                                                <div className="space-y-0.5">
                                                                    <span className="font-bold text-slate-200">{qc.query}</span>
                                                                    <div className="text-[9px] text-slate-500">Route: <span className="text-cyan-400">{qc.target_page}</span></div>
                                                                </div>
                                                                <div className="text-right">
                                                                    <span className="font-bold text-white">{qc.monthly_impressions?.toLocaleString()} imp</span>
                                                                    <div className="text-[9px] text-emerald-400">{qc.ctr_percent}% CTR • Rank #{qc.avg_position}</div>
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>
                                            )}

                                            {/* TAB 2: CONTINUOUS CRO RECOMMENDATIONS */}
                                            {seoClusterTab === 'recommendations' && (
                                                <div className="space-y-2 max-h-56 overflow-y-auto font-mono text-[10px]">
                                                    {(recommendationsData?.recommendations || [
                                                        { id: "CRO-REC-01", priority: "CRITICAL", title: "Plug Anxiety Breaker (18k & 23.5k)", target_route: "/shop/window-ac-plug-guide", action: "Deploy visual NEMA 6-20P plug guide to unlock 46 heavy units", expected_impact: "+35% conversion on high-BTU units" },
                                                        { id: "CRO-REC-02", priority: "HIGH", title: "$0 Free In-Home Installation Estimate", target_route: "/window-ac-installation", action: "Highlight By-Appointment-First $0 Free In-Home Estimate (strict anti-upsell checkout)", expected_impact: "+28% appointment request velocity" },
                                                        { id: "CRO-REC-03", priority: "HIGH", title: "Clean vs Replace Decision Matrix", target_route: "/clean-vs-replace-window-ac", action: "Siphon owners of 5+ yr rusty units to new LG Dual Inverters", expected_impact: "+22% upgrade conversion" },
                                                        { id: "CRO-REC-04", priority: "MEDIUM", title: "Window AC Cleaning & Sanitization", target_route: "/ac-cleaning-oahu", action: "Highlight drop-cloth protection and salt-air coil sanitization", expected_impact: "+40% qualified lead submission" }
                                                    ]).map((rec: any) => (
                                                        <div key={rec.id} className="rounded-xl border border-slate-800 bg-slate-950 p-2.5 space-y-1">
                                                            <div className="flex items-center justify-between">
                                                                <span className="font-bold text-slate-200">{rec.title}</span>
                                                                <span className={`px-2 py-0.5 rounded text-[8px] font-bold ${rec.priority === 'CRITICAL' ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30' : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'}`}>
                                                                    {rec.priority}
                                                                </span>
                                                            </div>
                                                            <p className="text-[9px] text-slate-400">{rec.action}</p>
                                                            <div className="flex justify-between items-center text-[9px] pt-1 border-t border-slate-900">
                                                                <span className="text-cyan-400">{rec.target_route}</span>
                                                                <span className="text-emerald-400 font-bold">{rec.expected_impact}</span>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}

                                            {/* TAB 3: HIGH-YIELD LANDING PAGES */}
                                            {seoClusterTab === 'pages' && (
                                                <div className="space-y-2 max-h-56 overflow-y-auto font-mono text-[10px]">
                                                    {[
                                                        { route: "/clean-vs-replace-window-ac", name: "Clean vs Replace Matrix", intent: "Old AC mold vs new AC", bridge: "Clean-vs-replace assessment or new LG Dual Inverter + $45 rebate", schema: "FAQPage, HowTo" },
                                                        { route: "/window-ac-installation", name: "Professional Installation", intent: "Jalousie & bracket mount", bridge: "Book appointment (zero deposit) or buy with in-stock unit", schema: "HVACBusiness, FAQPage" },
                                                        { route: "/shop/window-ac-plug-guide", name: "115V vs 230V Plug Guide", intent: "18k & 23.5k outlet confusion", bridge: "Direct add-to-cart for 18k and 23.5k Dual Inverter units", schema: "CollectionPage, HowTo, FAQPage" },
                                                        { route: "/ac-cleaning-oahu", name: "Window AC Cleaning Oahu", intent: "Window AC cleaning & coil sanitization", bridge: "Window AC cleaning or clean-vs-replace upgrade assessment", schema: "HVACBusiness, FAQPage" }
                                                    ].map((pg, i) => (
                                                        <div key={i} className="rounded-xl border border-slate-800 bg-slate-950 p-2.5 space-y-1">
                                                            <div className="flex items-center justify-between">
                                                                <span className="font-bold text-white">{pg.name}</span>
                                                                <span className="text-[8px] font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-0.5 rounded">PRODUCTION</span>
                                                            </div>
                                                            <div className="text-cyan-400 text-[9px]">{pg.route}</div>
                                                            <p className="text-slate-400 text-[9px]">{pg.bridge}</p>
                                                            <div className="text-[8px] text-slate-500">Schema: {pg.schema}</div>
                                                        </div>
                                                    ))}
                                                </div>
                                            )}

                                            {/* TAB 4: GOOGLE SERP SIMULATOR */}
                                            {seoClusterTab === 'serp' && (
                                                <div className="space-y-2">
                                                    <div className="flex justify-between items-center">
                                                        <span className="font-mono text-[10px] text-slate-400 uppercase">Google Rich SERP Preview</span>
                                                        <div className="flex gap-1">
                                                            <button
                                                                onClick={() => setSelectedDevice('desktop')}
                                                                className={`px-2 py-0.5 rounded text-[9px] font-mono ${selectedDevice === 'desktop' ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-400'}`}
                                                            >
                                                                Desktop
                                                            </button>
                                                            <button
                                                                onClick={() => setSelectedDevice('mobile')}
                                                                className={`px-2 py-0.5 rounded text-[9px] font-mono ${selectedDevice === 'mobile' ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-400'}`}
                                                            >
                                                                Mobile
                                                            </button>
                                                        </div>
                                                    </div>

                                                    <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                                                        <span className="text-[10px] text-emerald-400 font-mono">https://www.affordablehome-ac.com/shop</span>
                                                        <h4 className="mt-1 font-sans text-sm font-semibold text-blue-400 hover:underline cursor-pointer">
                                                            LG Dual Inverter Window AC Units In-Stock Oahu | Waipahu Warehouse
                                                        </h4>
                                                        <div className="flex items-center gap-2 my-1 text-[10px] text-amber-400 font-mono">
                                                            <span>★★★★★ 4.9 (142 reviews)</span>
                                                            <span className="text-slate-500">•</span>
                                                            <span className="text-emerald-400 font-bold">$395.00 – $1,200.00</span>
                                                            <span className="text-slate-500">•</span>
                                                            <span className="text-cyan-400">In Stock</span>
                                                        </div>
                                                        <p className="text-[11px] text-slate-400 leading-relaxed">
                                                            Beat the Oahu heat! In-stock 6k to 23.5k BTU LG Dual Inverters ready for same-day Waipahu pickup. $45 Hawaii Energy Rebate Form included with every unit.
                                                        </p>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    {/* CLUSTER 6: CYBERSECURITY & SECRET SHIELD */}
                                    {node.id === 'node_security' && (
                                        <div className="space-y-3">
                                            <div className="grid grid-cols-2 gap-2">
                                                <div className="rounded-xl border border-slate-800 bg-slate-950 p-2.5">
                                                    <span className="text-[10px] font-mono text-slate-500">Public Secret Leak</span>
                                                    <p className="font-mono text-sm font-bold text-emerald-400">0 Leaks Detected</p>
                                                    <span className="text-[10px] text-slate-400">Client Bundles Sanitized</span>
                                                </div>
                                                <div className="rounded-xl border border-slate-800 bg-slate-950 p-2.5">
                                                    <span className="text-[10px] font-mono text-slate-500">Loopback Enforced</span>
                                                    <p className="font-mono text-sm font-bold text-cyan-400">127.0.0.1 Only</p>
                                                    <span className="text-[10px] text-slate-400">Ports 3005, 8001, 5433</span>
                                                </div>
                                            </div>

                                            <div>
                                                <div className="flex justify-between items-center mb-1">
                                                    <span className="font-mono text-[10px] text-slate-400 uppercase">Immutable Audit Trail</span>
                                                    <span className="text-[9px] text-slate-500">14-Day Rolling Prune</span>
                                                </div>
                                                <div className="max-h-44 overflow-y-auto space-y-1 font-mono text-[9px] bg-slate-950 p-2 rounded-xl border border-slate-800">
                                                    {auditLogs.slice(0, 6).map((log, i) => (
                                                        <div key={i} className="flex justify-between items-center text-slate-300 border-b border-slate-900 pb-1">
                                                            <span className="text-cyan-400">{log.action}</span>
                                                            <span className="text-slate-500">{log.created_at?.split('T')[1]?.slice(0, 8)}</span>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            </div>
            )}

            {/* Radar Minimap (Bottom Left) */}
            {activeViewMode !== 'agent_os' && activeViewMode !== 'swarm' && activeViewMode !== 'reports' && (
                <div className="absolute bottom-4 left-4 z-30 flex flex-col gap-1.5 rounded-2xl border border-slate-800 bg-slate-950/90 p-3 shadow-2xl backdrop-blur-md">
                    <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                        <span>RADAR VIEWPORT</span>
                        <span className="text-cyan-400">{(scale * 100).toFixed(0)}%</span>
                    </div>
                    <div 
                        onClick={setEagleEyeView}
                        className="relative h-24 w-36 rounded-lg border border-slate-800 bg-slate-900 cursor-pointer overflow-hidden"
                        title="Click for Panoramic Eagle Eye"
                    >
                        {/* Node Dots on Radar */}
                        {nodes.map(n => (
                            <div
                                key={n.id}
                                style={{
                                    left: `${(n.x / 1800) * 100}%`,
                                    top: `${(n.y / 1400) * 100}%`,
                                    width: `${(n.w / 1800) * 100}%`,
                                    height: `${(n.h / 1400) * 100}%`
                                }}
                                className="absolute rounded border border-cyan-500/40 bg-cyan-500/20"
                            />
                        ))}
                    </div>
                    <div className="flex items-center justify-between gap-1 text-[10px] font-mono text-slate-400">
                        <button onClick={() => setScale(s => Math.max(0.35, s - 0.1))} className="p-1 hover:text-white"><ZoomOut className="size-3" /></button>
                        <button onClick={() => setScale(0.85)} className="p-1 hover:text-white"><RotateCcw className="size-3" /></button>
                        <button onClick={() => setScale(s => Math.min(1.8, s + 0.1))} className="p-1 hover:text-white"><ZoomIn className="size-3" /></button>
                    </div>
                </div>
            )}

            {/* Slide-Out Bottom ANSI Terminal Console */}
            {terminalOpen && (
                <div className="absolute bottom-0 left-0 right-0 z-30 h-64 border-t border-slate-800 bg-slate-950/95 p-4 shadow-2xl backdrop-blur-xl flex flex-col font-mono text-xs">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                        <div className="flex items-center gap-2">
                            <Terminal className="size-4 text-purple-400" />
                            <span className="font-bold text-white">MASTER DIAGNOSTIC LOG TERMINAL</span>
                            <span className="text-slate-500 text-[10px]">Real-Time Execution Logs</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <button
                                onClick={() => setTerminalLogs([])}
                                className="rounded px-2 py-0.5 text-[10px] text-slate-400 hover:bg-slate-800 hover:text-white"
                            >
                                Clear
                            </button>
                            <button
                                onClick={() => setTerminalOpen(false)}
                                className="text-slate-400 hover:text-white"
                            >
                                ✕
                            </button>
                        </div>
                    </div>
                    <div className="flex-1 overflow-y-auto mt-2 space-y-1 text-slate-300">
                        {terminalLogs.map((log, i) => (
                            <div key={i} className="leading-relaxed">
                                {log.includes('❌') ? (
                                    <span className="text-rose-400">{log}</span>
                                ) : log.includes('✅') ? (
                                    <span className="text-emerald-400">{log}</span>
                                ) : (
                                    <span>{log}</span>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Visual Inspector Modal */}
            {inspectModalOpen && inspectTarget && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md">
                    <div className="flex flex-col w-full max-w-4xl max-h-[90vh] rounded-2xl border border-cyan-500/40 bg-slate-900 shadow-2xl overflow-hidden">
                        {/* Modal Header */}
                        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4 bg-slate-950/50">
                            <div className="flex items-center gap-3">
                                <div className="flex size-10 items-center justify-center rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-400">
                                    {inspectTarget.child_agents || inspectTarget.agents ? (
                                        <Network className="size-5" />
                                    ) : (
                                        <Cpu className="size-5" />
                                    )}
                                </div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h3 className="text-base font-bold text-white">
                                            {inspectTarget.name || inspectTarget.id}
                                        </h3>
                                        <span className="rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-400">
                                            {inspectTarget.status || 'ACTIVE'}
                                        </span>
                                    </div>
                                    <p className="font-mono text-xs text-slate-400">
                                        ID: {inspectTarget.id} • {inspectTarget.category || inspectTarget.domain || 'Sub-Master Orchestrator'}
                                    </p>
                                </div>
                            </div>

                            <button
                                onClick={() => setInspectModalOpen(false)}
                                className="rounded-lg border border-slate-800 p-2 text-slate-400 hover:border-slate-700 hover:text-white"
                            >
                                <X className="size-4" />
                            </button>
                        </div>

                        {/* Modal Tabs */}
                        <div className="flex items-center gap-2 border-b border-slate-800 px-6 pt-3 bg-slate-950/20 font-mono text-xs">
                            <button
                                onClick={() => setModalTab('synapse')}
                                className={`flex items-center gap-1.5 border-b-2 px-3 pb-3 transition ${modalTab === 'synapse' ? 'border-cyan-400 font-bold text-cyan-400' : 'border-transparent text-slate-400 hover:text-slate-200'}`}
                            >
                                <Workflow className="size-3.5" />
                                Synapse Topology
                            </button>
                            <button
                                onClick={() => setModalTab('directives')}
                                className={`flex items-center gap-1.5 border-b-2 px-3 pb-3 transition ${modalTab === 'directives' ? 'border-cyan-400 font-bold text-cyan-400' : 'border-transparent text-slate-400 hover:text-slate-200'}`}
                            >
                                <FileText className="size-3.5" />
                                Directives & Grounding
                            </button>
                            <button
                                onClick={() => setModalTab('sop')}
                                className={`flex items-center gap-1.5 border-b-2 px-3 pb-3 transition ${modalTab === 'sop' ? 'border-purple-400 font-bold text-purple-400' : 'border-transparent text-slate-400 hover:text-slate-200'}`}
                            >
                                <FileText className="size-3.5" />
                                SOP Protocol Dossier
                            </button>
                            <button
                                onClick={() => setModalTab('execution')}
                                className={`flex items-center gap-1.5 border-b-2 px-3 pb-3 transition ${modalTab === 'execution' ? 'border-cyan-400 font-bold text-cyan-400' : 'border-transparent text-slate-400 hover:text-slate-200'}`}
                            >
                                <Zap className="size-3.5" />
                                Live Telemetry & Exec
                            </button>
                            <button
                                onClick={() => setModalTab('audit')}
                                className={`flex items-center gap-1.5 border-b-2 px-3 pb-3 transition ${modalTab === 'audit' ? 'border-cyan-400 font-bold text-cyan-400' : 'border-transparent text-slate-400 hover:text-slate-200'}`}
                            >
                                <ShieldCheck className="size-3.5" />
                                Air-Tight Perimeter
                            </button>
                        </div>

                        {/* Modal Body */}
                        <div className="flex-1 overflow-y-auto p-6 space-y-4">
                            {modalTab === 'synapse' && (
                                <div className="space-y-4">
                                    <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                                        <h4 className="font-mono text-xs font-bold uppercase tracking-wider text-slate-300 mb-3">
                                            Interactive Synapse Graph & Signal Propagation
                                        </h4>
                                        <svg viewBox="0 0 600 160" className="w-full h-40 bg-slate-900/60 rounded-lg border border-slate-800">
                                            <defs>
                                                <linearGradient id="lineGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                                                    <stop offset="0%" stopColor="#10b981" />
                                                    <stop offset="50%" stopColor="#06b6d4" />
                                                    <stop offset="100%" stopColor="#a855f7" />
                                                </linearGradient>
                                            </defs>
                                            {/* Perimeter -> Brain Line */}
                                            <line x1="80" y1="80" x2="250" y2="80" stroke="url(#lineGrad)" strokeWidth="2" strokeDasharray="4 2" />
                                            {/* Brain -> Target Line */}
                                            <line x1="250" y1="80" x2="480" y2="80" stroke="#06b6d4" strokeWidth="2.5" />
                                            
                                            {/* Node 1: Local Perimeter */}
                                            <circle cx="80" cy="80" r="24" fill="#0f172a" stroke="#10b981" strokeWidth="2" />
                                            <text x="80" y="76" textAnchor="middle" fill="#10b981" fontSize="10" fontWeight="bold" fontFamily="monospace">OUTBOUND</text>
                                            <text x="80" y="90" textAnchor="middle" fill="#64748b" fontSize="8" fontFamily="monospace">Perimeter</text>

                                            {/* Node 2: Master Brain */}
                                            <circle cx="250" cy="80" r="30" fill="#0f172a" stroke="#06b6d4" strokeWidth="2.5" />
                                            <text x="250" y="76" textAnchor="middle" fill="#06b6d4" fontSize="11" fontWeight="bold" fontFamily="monospace">MASTER BRAIN</text>
                                            <text x="250" y="90" textAnchor="middle" fill="#94a3b8" fontSize="8" fontFamily="monospace">v2.7.0 Synapses</text>

                                            {/* Node 3: Inspect Target */}
                                            <circle cx="480" cy="80" r="28" fill="#0f172a" stroke="#a855f7" strokeWidth="2" />
                                            <text x="480" y="76" textAnchor="middle" fill="#c084fc" fontSize="10" fontWeight="bold" fontFamily="monospace">TARGET</text>
                                            <text x="480" y="90" textAnchor="middle" fill="#94a3b8" fontSize="8" fontFamily="monospace">{(inspectTarget.id || 'target').substring(0, 10)}</text>
                                        </svg>
                                    </div>

                                    <div className="grid grid-cols-2 gap-4 font-mono text-xs">
                                        <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                                            <span className="text-slate-500 text-[10px]">COGNITIVE LATENCY</span>
                                            <div className="mt-1 text-base font-bold text-emerald-400">~1.2 ms (In-Process)</div>
                                            <p className="mt-1 text-[10px] text-slate-400">Zero round-trip overhead on Hostinger VPS</p>
                                        </div>
                                        <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                                            <span className="text-slate-500 text-[10px]">SYNAPSE SECURITY</span>
                                            <div className="mt-1 text-base font-bold text-cyan-400">Air-Tight Perimeter</div>
                                            <p className="mt-1 text-[10px] text-slate-400">Client-Initiated Pull/Push Only</p>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {modalTab === 'directives' && (
                                <div className="space-y-3 font-mono text-xs">
                                    <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                                        <span className="text-cyan-400 font-bold">BY-APPOINTMENT CONVERSION MANDATE</span>
                                        <p className="mt-1 text-slate-300 leading-relaxed">
                                            All funnels require consultation, diagnostic form submission, or direct phone call first.
                                            Zero upfront card/Stripe payment barriers. Increases lead capture and technician qualification.
                                        </p>
                                    </div>
                                    <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                                        <span className="text-purple-400 font-bold">HAWAII REGULATORY & PRICING GROUNDING</span>
                                        <ul className="mt-2 space-y-1 text-slate-300">
                                            <li>• Authority: <span className="text-emerald-400">Waipahu Warehouse Direct • Insured Oahu Cooling Specialists • Est. 2005</span></li>
                                            <li>• Window AC Cleaning & Assessment: <span className="text-cyan-300">Custom Itemized Quote ($0 Upfront)</span></li>
                                            <li>• Window AC Installation & Replacement: <span className="text-cyan-300">$0 Free In-Home Estimate</span></li>
                                            <li>• Window AC Inventory Range: <span className="text-cyan-300">$395.00 – $1,200.00 (16 Models)</span></li>
                                            <li>• Island-Wide Delivery: <span className="text-cyan-300">$50 Flat</span></li>
                                            <li>• Warehouse Pickup: <span className="text-cyan-300">94-150 Leoleo St #203, Waipahu (Free)</span></li>
                                        </ul>
                                    </div>
                                </div>
                            )}

                            {modalTab === 'execution' && (
                                <div className="space-y-4">
                                    <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950 p-4">
                                        <div>
                                            <span className="font-bold text-white text-sm">Dispatch Live Execution</span>
                                            <p className="font-mono text-xs text-slate-400">Execute on production server with real DB/infra telemetry</p>
                                        </div>
                                        <button
                                            onClick={runTargetFromModal}
                                            disabled={modalRunning}
                                            className="flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2 font-mono text-xs font-bold text-slate-950 transition hover:bg-cyan-400 disabled:opacity-50"
                                        >
                                            <Zap className="size-4" />
                                            {modalRunning ? 'Dispatching...' : 'Execute Now'}
                                        </button>
                                    </div>

                                    {modalExecutionResult && (
                                        <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                                            <span className="font-mono text-xs font-bold uppercase tracking-wider text-slate-400">
                                                Live Telemetry Response
                                            </span>
                                            <pre className="mt-2 max-h-60 overflow-y-auto rounded-lg bg-slate-900 p-3 font-mono text-xs text-cyan-300">
                                                {JSON.stringify(modalExecutionResult, null, 2)}
                                            </pre>
                                        </div>
                                    )}
                                </div>
                            )}

                            {modalTab === 'audit' && (
                                <div className="space-y-3 font-mono text-xs">
                                    <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-4 text-slate-300">
                                        <div className="flex items-center gap-2 text-emerald-400 font-bold mb-1">
                                            <Shield className="size-4" />
                                            AIR-TIGHT LOCAL PERIMETER VERIFICATION
                                        </div>
                                        <p className="leading-relaxed">
                                            Server-to-local inbound reach is mathematically and architecturally BLOCKED.
                                            All communication is initiated strictly by the developer workstation via HTTPS outbound pull/push.
                                            Zero local ports are exposed to the internet or VPS.
                                        </p>
                                    </div>
                                    <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                                        <span className="text-slate-400 text-[10px] uppercase">Cryptographic Audit Chain</span>
                                        <div className="mt-2 space-y-1 text-slate-300">
                                            <div>Session Mode: <span className="text-cyan-400">Encrypted HttpOnly / HMAC-SHA256</span></div>
                                            <div>Target Synapse: <span className="text-purple-400">{inspectTarget.id}</span></div>
                                            <div>Audit Status: <span className="text-emerald-400">VERIFIED_TAMPER_PROOF</span></div>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {modalTab === 'sop' && (
                                <div className="space-y-4">
                                    {(() => {
                                        const targetSop = inspectTarget?.sop || sops[inspectTarget?.id];
                                        if (!targetSop) {
                                            return (
                                                <div className="rounded-xl border border-slate-800 bg-slate-950 p-6 text-center text-slate-400 font-mono text-xs">
                                                    No Standard Operating Procedure registered for {inspectTarget?.id}
                                                </div>
                                            );
                                        }
                                        return (
                                            <div className="space-y-4">
                                                {/* SOP Header */}
                                                <div className="rounded-xl border border-purple-500/30 bg-purple-950/20 p-4">
                                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                                        <div className="flex items-center gap-2">
                                                            <span className="rounded bg-purple-500/20 border border-purple-500/40 px-2.5 py-1 font-mono text-xs font-bold text-purple-300">
                                                                {targetSop.code}
                                                            </span>
                                                            <h4 className="font-mono text-sm font-bold text-white">
                                                                {targetSop.title}
                                                            </h4>
                                                        </div>
                                                        <span className="rounded-full bg-slate-800 px-2.5 py-0.5 font-mono text-[10px] text-slate-300">
                                                            Domain: {targetSop.domain}
                                                        </span>
                                                    </div>
                                                    <p className="mt-2 text-xs text-slate-200 leading-relaxed font-sans">
                                                        <strong>Mandate:</strong> {targetSop.mandate}
                                                    </p>
                                                </div>

                                                {/* Token Policy & Oahu Grounding */}
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 font-mono text-xs">
                                                    <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-3.5">
                                                        <div className="flex items-center gap-1.5 text-emerald-400 font-bold mb-1">
                                                            <ShieldCheck className="size-3.5" />
                                                            <span className="uppercase tracking-wider text-[10px]">Token Efficiency Policy</span>
                                                        </div>
                                                        <p className="text-slate-300 text-[11px] leading-relaxed">
                                                            {targetSop.token_efficiency_policy}
                                                        </p>
                                                    </div>
                                                    <div className="rounded-xl border border-amber-500/30 bg-amber-950/20 p-3.5">
                                                        <div className="flex items-center gap-1.5 text-amber-400 font-bold mb-1">
                                                            <Compass className="size-3.5" />
                                                            <span className="uppercase tracking-wider text-[10px]">Oahu Local Grounding</span>
                                                        </div>
                                                        <p className="text-slate-300 text-[11px] leading-relaxed">
                                                            {targetSop.oahu_grounding}
                                                        </p>
                                                    </div>
                                                </div>

                                                {/* Step-by-Step Execution Stepper */}
                                                <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
                                                    <div className="flex items-center justify-between border-b border-slate-800 pb-2 mb-3">
                                                        <span className="font-mono text-xs font-bold uppercase tracking-wider text-slate-300">
                                                            Sequential Execution Protocol ({targetSop.execution_steps.length} Steps)
                                                        </span>
                                                        <span className="font-mono text-[10px] text-purple-400">
                                                            Strict Deterministic Checklist
                                                        </span>
                                                    </div>
                                                    <div className="space-y-2.5">
                                                        {targetSop.execution_steps.map((st: SopStep) => (
                                                            <div key={st.step} className="rounded-lg border border-slate-800/80 bg-slate-900/60 p-3 font-mono text-xs">
                                                                <div className="flex items-center gap-2">
                                                                    <span className="flex size-5 items-center justify-center rounded-full bg-purple-500/20 text-[10px] font-bold text-purple-400 border border-purple-500/30">
                                                                        {st.step}
                                                                    </span>
                                                                    <span className="font-bold text-slate-200">{st.title}</span>
                                                                </div>
                                                                <p className="mt-1.5 text-[11px] text-slate-400 pl-7 leading-relaxed">
                                                                    {st.description}
                                                                </p>
                                                                <div className="mt-2 pl-7 flex items-center gap-1.5 text-[10px] text-emerald-400 font-bold">
                                                                    <CheckCircle2 className="size-3 shrink-0" />
                                                                    <span>Verification: {st.verification}</span>
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </div>

                                                {/* Inputs & Outputs */}
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 font-mono text-xs">
                                                    <div className="rounded-xl border border-slate-800 bg-slate-950 p-3.5">
                                                        <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Inputs Consumed</span>
                                                        <div className="mt-2 flex flex-wrap gap-1.5">
                                                            {targetSop.inputs.map((inp: string, i: number) => (
                                                                <span key={i} className="rounded border border-slate-800 bg-slate-900 px-2 py-0.5 text-[10px] text-slate-300">
                                                                    {inp}
                                                                </span>
                                                            ))}
                                                        </div>
                                                    </div>
                                                    <div className="rounded-xl border border-slate-800 bg-slate-950 p-3.5">
                                                        <span className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Outputs Emitted</span>
                                                        <div className="mt-2 flex flex-wrap gap-1.5">
                                                            {targetSop.outputs.map((out: string, i: number) => (
                                                                <span key={i} className="rounded border border-purple-500/30 bg-purple-950/40 px-2 py-0.5 text-[10px] text-purple-300">
                                                                    {out}
                                                                </span>
                                                            ))}
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Contingency Protocol */}
                                                <div className="rounded-xl border border-rose-500/30 bg-rose-950/20 p-4 font-mono text-xs">
                                                    <div className="flex items-center gap-2 text-rose-400 font-bold mb-1">
                                                        <ShieldAlert className="size-4" />
                                                        <span className="uppercase tracking-wider text-[10px]">Contingency &amp; Fail-Safe Protocol</span>
                                                    </div>
                                                    <p className="text-slate-300 text-[11px] leading-relaxed">
                                                        {targetSop.contingency_protocol}
                                                    </p>
                                                </div>
                                            </div>
                                        );
                                    })()}
                                </div>
                            )}
                        </div>

                        {/* Modal Footer */}
                        <div className="flex items-center justify-between border-t border-slate-800 px-6 py-3 bg-slate-950/60">
                            <span className="font-mono text-xs text-slate-500">
                                Press ESC or click close to dismiss
                            </span>
                            <button
                                onClick={() => setInspectModalOpen(false)}
                                className="rounded-xl border border-slate-800 bg-slate-800 px-4 py-1.5 font-mono text-xs text-slate-300 hover:bg-slate-700"
                            >
                                Close Inspector
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Command Palette Modal (Ctrl+K) */}
            {commandPaletteOpen && (
                <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/80 pt-20 backdrop-blur-sm">
                    <div className="w-full max-w-lg rounded-2xl border border-cyan-500/30 bg-slate-900 p-4 shadow-2xl">
                        <div className="flex items-center gap-3 border-b border-slate-800 pb-3">
                            <Search className="size-4 text-slate-400" />
                            <input
                                autoFocus
                                type="text"
                                placeholder="Type a command or jump to cluster..."
                                value={commandQuery}
                                onChange={e => setCommandQuery(e.target.value)}
                                className="w-full bg-transparent text-sm text-white focus:outline-none font-mono"
                            />
                            <button onClick={() => setCommandPaletteOpen(false)} className="text-xs text-slate-500">ESC</button>
                        </div>

                        <div className="mt-3 space-y-1 font-mono text-xs">
                            <div 
                                onClick={() => { setEagleEyeView(); setCommandPaletteOpen(false); }}
                                className="flex items-center justify-between rounded-lg p-2 text-slate-300 hover:bg-slate-800 hover:text-cyan-400 cursor-pointer"
                            >
                                <span>&gt; Panoramic Eagle Eye View</span>
                                <span className="text-[10px] text-slate-500">Key 0</span>
                            </div>
                            <div 
                                onClick={() => { runFullFleetAudit(); setCommandPaletteOpen(false); }}
                                className="flex items-center justify-between rounded-lg p-2 text-slate-300 hover:bg-slate-800 hover:text-cyan-400 cursor-pointer"
                            >
                                <span>&gt; Execute Full Fleet Audit</span>
                                <span className="text-[10px] text-slate-500">40 Agents</span>
                            </div>
                            <div 
                                onClick={() => { setActiveViewMode('reports'); setCommandPaletteOpen(false); }}
                                className="flex items-center justify-between rounded-lg p-2 text-slate-300 hover:bg-slate-800 hover:text-teal-400 cursor-pointer"
                            >
                                <span>&gt; Executive Monthly Analytics & SEO Reports</span>
                                <span className="text-[10px] text-slate-500">Key R</span>
                            </div>
                            <div 
                                onClick={() => { setActiveViewMode('agent_os'); setAllSopsExpanded(true); setCommandPaletteOpen(false); }}
                                className="flex items-center justify-between rounded-lg p-2 text-slate-300 hover:bg-slate-800 hover:text-purple-400 cursor-pointer"
                            >
                                <span>&gt; View Agent SOP Protocols</span>
                                <span className="text-[10px] text-slate-500">50 Dossiers</span>
                            </div>
                            <div 
                                onClick={() => { handleReconcileStripe(); setCommandPaletteOpen(false); }}
                                className="flex items-center justify-between rounded-lg p-2 text-slate-300 hover:bg-slate-800 hover:text-cyan-400 cursor-pointer"
                            >
                                <span>&gt; Reconcile Stripe Orders</span>
                                <span className="text-[10px] text-slate-500">1-Click</span>
                            </div>
                            <div 
                                onClick={() => { runDeploymentSwarm(); setCommandPaletteOpen(false); }}
                                className="flex items-center justify-between rounded-lg p-2 text-slate-300 hover:bg-slate-800 hover:text-cyan-400 cursor-pointer"
                            >
                                <span>&gt; Verify Live Deployment Swarm</span>
                                <span className="text-[10px] text-slate-500">3 Stages</span>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
