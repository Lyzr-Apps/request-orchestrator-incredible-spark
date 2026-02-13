'use client'

import { useState, useEffect } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { uploadAndTrainDocument, getDocuments } from '@/lib/ragKnowledgeBase'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Loader2, Download, Copy, Upload, History, Database, FileText, CheckCircle2, XCircle, AlertCircle } from 'lucide-react'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'

// EXACT RAG_IDs from orchestrator - NOT placeholders
const RAG_ID_TECH_STACK = '698e499ef5641c2d3c482f17'
const RAG_ID_PATTERNS = '698e499f9cd132f4b7b4db36'
const RAG_ID_REQUIREMENTS = '698e499ff5641c2d3c482f19'

// Manager agent ID
const MANAGER_AGENT_ID = '698e49ef40a870d80a289074'

// Swiss Design theme variables
const THEME_VARS = {
  '--background': '0 0% 100%',
  '--foreground': '0 0% 0%',
  '--card': '0 0% 100%',
  '--card-foreground': '0 0% 0%',
  '--popover': '0 0% 100%',
  '--popover-foreground': '0 0% 0%',
  '--primary': '0 100% 50%',
  '--primary-foreground': '0 0% 100%',
  '--secondary': '220 100% 50%',
  '--secondary-foreground': '0 0% 100%',
  '--accent': '50 100% 50%',
  '--accent-foreground': '0 0% 0%',
  '--destructive': '0 100% 50%',
  '--destructive-foreground': '0 0% 100%',
  '--muted': '0 0% 95%',
  '--muted-foreground': '0 0% 40%',
  '--border': '0 0% 0%',
  '--input': '0 0% 0%',
  '--ring': '0 100% 50%',
} as React.CSSProperties

interface SolutionResponse {
  requestSummary?: string
  businessFunctionClassification?: {
    businessFunction?: string
    confidenceScore?: number
    reasoning?: string
    secondaryFunctions?: string[]
  }
  analysisResults?: {
    requestType?: string
    technicalRequirements?: string[]
    constraints?: string[]
    priorityLevel?: string
  }
  matchedTechnologies?: Array<{
    name?: string
    category?: string
    purpose?: string
  }>
  generatedConfigurations?: Array<{
    filename?: string
    language?: string
    content?: string
  }>
  documentation?: {
    overview?: string
    architecture?: string
    deploymentSteps?: string[]
    configurationDetails?: string
    monitoringSetup?: string
    monitoringSetup?: string
  }
}

interface SolutionHistory {
  id: string
  timestamp: number
  requestDescription: string
  urgency: string
  affectedSystems: string[]
  response: SolutionResponse
}

// Markdown renderer
function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return (
            <h4 key={i} className="font-semibold text-sm mt-3 mb-1 font-mono">
              {line.slice(4)}
            </h4>
          )
        if (line.startsWith('## '))
          return (
            <h3 key={i} className="font-semibold text-base mt-3 mb-1 font-mono">
              {line.slice(3)}
            </h3>
          )
        if (line.startsWith('# '))
          return (
            <h2 key={i} className="font-bold text-lg mt-4 mb-2 font-mono">
              {line.slice(2)}
            </h2>
          )
        if (line.startsWith('- ') || line.startsWith('* '))
          return (
            <li key={i} className="ml-4 list-disc text-sm">
              {formatInline(line.slice(2))}
            </li>
          )
        if (/^\d+\.\s/.test(line))
          return (
            <li key={i} className="ml-4 list-decimal text-sm">
              {formatInline(line.replace(/^\d+\.\s/, ''))}
            </li>
          )
        if (!line.trim()) return <div key={i} className="h-1" />
        return (
          <p key={i} className="text-sm">
            {formatInline(line)}
          </p>
        )
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold">
        {part}
      </strong>
    ) : (
      part
    )
  )
}

// Copy to clipboard
function copyToClipboard(text: string) {
  navigator.clipboard.writeText(text)
}

// Download file
function downloadFile(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/plain' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

// Sample data generator
function generateSampleData(): SolutionResponse {
  return {
    requestSummary: 'Microservice architecture with Redis caching and PostgreSQL database for inventory management',
    businessFunctionClassification: {
      businessFunction: 'Supply Chain',
      confidenceScore: 0.92,
      reasoning: 'The request specifically mentions inventory management system, which is a core Supply Chain function. The need for real-time caching and database solutions indicates warehouse/logistics operations tracking.',
      secondaryFunctions: ['IT', 'Production']
    },
    analysisResults: {
      requestType: 'Microservice Deployment',
      technicalRequirements: [
        'Container orchestration platform',
        'In-memory caching layer',
        'Relational database with ACID compliance',
        'Service mesh for inter-service communication',
        'Horizontal auto-scaling capability'
      ],
      constraints: [
        'High availability requirement (99.9% uptime)',
        'Data encryption at rest and in transit',
        'Must support blue-green deployment',
        'Maximum 200ms response time for cache hits'
      ],
      priorityLevel: 'High'
    },
    matchedTechnologies: [
      { name: 'Kubernetes', category: 'Infrastructure', purpose: 'Container orchestration and scaling' },
      { name: 'Redis Cluster', category: 'Database', purpose: 'High-performance caching layer' },
      { name: 'PostgreSQL 15', category: 'Database', purpose: 'Primary relational data store' },
      { name: 'Istio', category: 'Infrastructure', purpose: 'Service mesh for traffic management' },
      { name: 'Prometheus', category: 'Monitoring', purpose: 'Metrics collection and alerting' }
    ],
    generatedConfigurations: [
      {
        filename: 'deployment.yaml',
        language: 'yaml',
        content: `apiVersion: apps/v1
kind: Deployment
metadata:
  name: inventory-service
  labels:
    app: inventory
spec:
  replicas: 3
  selector:
    matchLabels:
      app: inventory
  template:
    metadata:
      labels:
        app: inventory
    spec:
      containers:
      - name: inventory-api
        image: inventory-service:latest
        ports:
        - containerPort: 8080
        env:
        - name: REDIS_HOST
          value: redis-cluster
        - name: POSTGRES_HOST
          value: postgres-primary`
      },
      {
        filename: 'redis-config.yaml',
        language: 'yaml',
        content: `apiVersion: v1
kind: ConfigMap
metadata:
  name: redis-config
data:
  redis.conf: |
    maxmemory 2gb
    maxmemory-policy allkeys-lru
    appendonly yes
    cluster-enabled yes
    cluster-node-timeout 5000`
      },
      {
        filename: 'terraform-main.tf',
        language: 'terraform',
        content: `resource "kubernetes_namespace" "inventory" {
  metadata {
    name = "inventory-system"
  }
}

resource "helm_release" "redis" {
  name       = "redis-cluster"
  repository = "https://charts.bitnami.com/bitnami"
  chart      = "redis-cluster"
  namespace  = kubernetes_namespace.inventory.metadata[0].name

  set {
    name  = "cluster.nodes"
    value = "6"
  }
}`
      }
    ],
    documentation: {
      overview: '# Inventory Management Microservice\n\nThis solution provides a scalable, high-performance microservice architecture for inventory management with Redis caching and PostgreSQL persistence.\n\n## Key Features\n- **High Availability**: 99.9% uptime with multi-zone deployment\n- **Performance**: Sub-200ms response times with Redis caching\n- **Scalability**: Horizontal auto-scaling based on CPU and memory',
      architecture: '## Architecture Overview\n\nThe system follows a microservice pattern with:\n\n1. **API Layer**: RESTful API service deployed on Kubernetes\n2. **Caching Layer**: Redis Cluster for high-speed data access\n3. **Data Layer**: PostgreSQL with read replicas\n4. **Service Mesh**: Istio for traffic management and observability',
      deploymentSteps: [
        'Provision Kubernetes cluster (GKE/EKS/AKS)',
        'Apply namespace and RBAC configurations',
        'Deploy PostgreSQL using Helm chart with persistent volumes',
        'Deploy Redis Cluster with 6 nodes (3 masters, 3 replicas)',
        'Install Istio service mesh',
        'Deploy inventory microservice with HPA enabled',
        'Configure Ingress with TLS certificates',
        'Set up Prometheus monitoring and Grafana dashboards'
      ],
      configurationDetails: '## Configuration Parameters\n\n### Redis Cache\n- **Max Memory**: 2GB per node\n- **Eviction Policy**: allkeys-lru\n- **Persistence**: AOF enabled\n\n### PostgreSQL\n- **Version**: 15.x\n- **Connection Pool**: 50 max connections\n- **Replication**: 2 read replicas',
      monitoringSetup: '## Monitoring Configuration\n\n### Prometheus Metrics\n- Request latency (p50, p95, p99)\n- Cache hit ratio\n- Database connection pool usage\n- Pod CPU/Memory utilization\n\n### Alerts\n- Cache hit ratio < 80%\n- API response time > 500ms\n- Database connection errors'
    }
  }
}

export default function Home() {
  const [activeTab, setActiveTab] = useState('intake')
  const [sampleDataMode, setSampleDataMode] = useState(false)

  // Request form state
  const [requestDescription, setRequestDescription] = useState('')
  const [urgency, setUrgency] = useState('Medium')
  const [affectedSystems, setAffectedSystems] = useState<string[]>([])
  const [additionalConstraints, setAdditionalConstraints] = useState('')

  // Processing state
  const [isProcessing, setIsProcessing] = useState(false)
  const [processingError, setProcessingError] = useState('')
  const [solutionResponse, setSolutionResponse] = useState<SolutionResponse | null>(null)

  // History state
  const [solutionHistory, setSolutionHistory] = useState<SolutionHistory[]>([])
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null)

  // Knowledge base state
  const [uploadingKB, setUploadingKB] = useState<string | null>(null)
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)

  // Load history from localStorage
  useEffect(() => {
    const stored = localStorage.getItem('solutionHistory')
    if (stored) {
      try {
        setSolutionHistory(JSON.parse(stored))
      } catch (e) {
        console.error('Failed to load history', e)
      }
    }
  }, [])

  // Sample data mode effect
  useEffect(() => {
    if (sampleDataMode) {
      setRequestDescription('Need to set up a new microservice with Redis caching and PostgreSQL database for the inventory team. Must support high availability and auto-scaling.')
      setUrgency('High')
      setAffectedSystems(['Application Services', 'Database', 'Infrastructure'])
      setAdditionalConstraints('99.9% uptime SLA, max 200ms response time')
      setSolutionResponse(generateSampleData())
    } else {
      if (requestDescription.includes('microservice with Redis caching')) {
        setRequestDescription('')
        setUrgency('Medium')
        setAffectedSystems([])
        setAdditionalConstraints('')
        setSolutionResponse(null)
      }
    }
  }, [sampleDataMode])

  const systemOptions = [
    'Application Services',
    'Database',
    'Infrastructure',
    'Security',
    'Integration',
    'Networking'
  ]

  const toggleSystem = (system: string) => {
    setAffectedSystems(prev =>
      prev.includes(system)
        ? prev.filter(s => s !== system)
        : [...prev, system]
    )
  }

  const processRequest = async () => {
    if (!requestDescription.trim()) {
      setProcessingError('Please enter a request description')
      return
    }

    setIsProcessing(true)
    setProcessingError('')
    setSolutionResponse(null)

    try {
      const message = `Request: ${requestDescription}\nUrgency: ${urgency}\nAffected Systems: ${affectedSystems.join(', ')}\nConstraints: ${additionalConstraints}`

      const result = await callAIAgent(message, MANAGER_AGENT_ID)

      if (result.success && result.response?.result) {
        const response = result.response.result as SolutionResponse
        setSolutionResponse(response)

        // Save to history
        const historyEntry: SolutionHistory = {
          id: Date.now().toString(),
          timestamp: Date.now(),
          requestDescription,
          urgency,
          affectedSystems,
          response
        }

        const updatedHistory = [historyEntry, ...solutionHistory]
        setSolutionHistory(updatedHistory)
        localStorage.setItem('solutionHistory', JSON.stringify(updatedHistory))
      } else {
        setProcessingError('Failed to process request. Please try again.')
      }
    } catch (error) {
      setProcessingError('An error occurred while processing your request.')
      console.error(error)
    } finally {
      setIsProcessing(false)
    }
  }

  const handleFileUpload = async (ragId: string, kbName: string, event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return

    setUploadingKB(ragId)
    setUploadSuccess(null)
    setUploadError(null)

    try {
      await uploadAndTrainDocument(ragId, file)
      setUploadSuccess(`Successfully uploaded to ${kbName}`)
      setTimeout(() => setUploadSuccess(null), 5000)
    } catch (error) {
      setUploadError(`Failed to upload to ${kbName}`)
      setTimeout(() => setUploadError(null), 5000)
      console.error(error)
    } finally {
      setUploadingKB(null)
      event.target.value = ''
    }
  }

  const downloadAllConfigs = () => {
    const configs = solutionResponse?.generatedConfigurations
    if (!Array.isArray(configs)) return

    configs.forEach(config => {
      if (config?.filename && config?.content) {
        downloadFile(config.filename, config.content)
      }
    })
  }

  const getCategoryColor = (category?: string) => {
    if (!category) return 'bg-muted text-muted-foreground'
    const cat = category.toLowerCase()
    if (cat.includes('infrastructure')) return 'bg-primary text-primary-foreground'
    if (cat.includes('database')) return 'bg-secondary text-secondary-foreground'
    if (cat.includes('security')) return 'bg-accent text-accent-foreground'
    if (cat.includes('monitoring')) return 'bg-muted text-foreground border-2 border-border'
    return 'bg-muted text-muted-foreground'
  }

  const getPriorityColor = (priority?: string) => {
    if (!priority) return 'bg-muted text-muted-foreground'
    const p = priority.toLowerCase()
    if (p.includes('critical') || p.includes('high')) return 'bg-destructive text-destructive-foreground'
    if (p.includes('medium')) return 'bg-accent text-accent-foreground'
    return 'bg-muted text-muted-foreground'
  }

  const getBusinessFunctionColor = (businessFunction?: string) => {
    if (!businessFunction) return 'bg-muted text-muted-foreground'
    const bf = businessFunction.toLowerCase()
    if (bf.includes('it')) return 'bg-primary text-primary-foreground'
    if (bf.includes('finance') || bf.includes('accounting')) return 'bg-secondary text-secondary-foreground'
    if (bf.includes('supply chain')) return 'bg-accent text-accent-foreground'
    if (bf.includes('production')) return 'bg-destructive text-destructive-foreground'
    if (bf.includes('sales') || bf.includes('marketing')) return 'bg-primary text-primary-foreground'
    if (bf.includes('legal')) return 'bg-secondary text-secondary-foreground'
    if (bf.includes('hr')) return 'bg-accent text-accent-foreground'
    return 'bg-muted text-muted-foreground'
  }

  return (
    <div style={THEME_VARS} className="min-h-screen bg-background text-foreground font-sans">
      {/* Header */}
      <header className="border-b-2 border-border bg-card">
        <div className="container mx-auto px-6 py-4 flex items-center justify-between">
          <h1 className="text-2xl font-bold font-mono tracking-tight">IT SOLUTION AUTOMATION HUB</h1>
          <div className="flex items-center gap-3">
            <Label htmlFor="sample-mode" className="text-sm font-mono cursor-pointer">
              SAMPLE DATA
            </Label>
            <Switch
              id="sample-mode"
              checked={sampleDataMode}
              onCheckedChange={setSampleDataMode}
            />
          </div>
        </div>
      </header>

      <div className="flex">
        {/* Left Sidebar Navigation */}
        <aside className="w-64 border-r-2 border-border bg-card min-h-[calc(100vh-73px)]">
          <nav className="p-4 space-y-2">
            <button
              onClick={() => setActiveTab('intake')}
              className={`w-full text-left px-4 py-3 font-mono text-sm border-2 transition-colors ${
                activeTab === 'intake'
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-card text-foreground border-border hover:border-foreground'
              }`}
            >
              <FileText className="inline-block w-4 h-4 mr-2" />
              REQUEST INTAKE
            </button>
            <button
              onClick={() => setActiveTab('history')}
              className={`w-full text-left px-4 py-3 font-mono text-sm border-2 transition-colors ${
                activeTab === 'history'
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-card text-foreground border-border hover:border-foreground'
              }`}
            >
              <History className="inline-block w-4 h-4 mr-2" />
              SOLUTION HISTORY
            </button>
            <button
              onClick={() => setActiveTab('techstack')}
              className={`w-full text-left px-4 py-3 font-mono text-sm border-2 transition-colors ${
                activeTab === 'techstack'
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'bg-card text-foreground border-border hover:border-foreground'
              }`}
            >
              <Database className="inline-block w-4 h-4 mr-2" />
              TECH STACK REFERENCE
            </button>
          </nav>
        </aside>

        {/* Main Content Area */}
        <main className="flex-1 bg-muted">
          {/* REQUEST INTAKE TAB */}
          {activeTab === 'intake' && (
            <div className="grid lg:grid-cols-2 gap-0 min-h-[calc(100vh-73px)]">
              {/* Left Column - Request Form */}
              <div className="bg-card border-r-2 border-border p-8">
                <div className="max-w-2xl">
                  <h2 className="text-xl font-bold font-mono mb-6 pb-3 border-b-2 border-border">
                    SUBMIT REQUEST
                  </h2>

                  <div className="space-y-6">
                    {/* Request Description */}
                    <div>
                      <Label htmlFor="description" className="font-mono text-sm mb-2 block">
                        REQUEST DESCRIPTION
                      </Label>
                      <Textarea
                        id="description"
                        value={requestDescription}
                        onChange={(e) => setRequestDescription(e.target.value)}
                        placeholder="Describe your IT solution requirements..."
                        className="min-h-[150px] border-2 border-border resize-none font-sans"
                        disabled={isProcessing}
                      />
                    </div>

                    {/* Urgency Selector */}
                    <div>
                      <Label htmlFor="urgency" className="font-mono text-sm mb-2 block">
                        URGENCY LEVEL
                      </Label>
                      <Select value={urgency} onValueChange={setUrgency} disabled={isProcessing}>
                        <SelectTrigger id="urgency" className="border-2 border-border font-mono">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Low">LOW</SelectItem>
                          <SelectItem value="Medium">MEDIUM</SelectItem>
                          <SelectItem value="High">HIGH</SelectItem>
                          <SelectItem value="Critical">CRITICAL</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {/* Affected Systems */}
                    <div>
                      <Label className="font-mono text-sm mb-2 block">
                        AFFECTED SYSTEMS
                      </Label>
                      <div className="grid grid-cols-2 gap-2">
                        {systemOptions.map(system => (
                          <button
                            key={system}
                            onClick={() => toggleSystem(system)}
                            disabled={isProcessing}
                            className={`px-3 py-2 text-sm font-mono border-2 transition-colors ${
                              affectedSystems.includes(system)
                                ? 'bg-foreground text-background border-foreground'
                                : 'bg-card text-foreground border-border hover:border-foreground'
                            }`}
                          >
                            {system.toUpperCase()}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Additional Constraints */}
                    <div>
                      <Label htmlFor="constraints" className="font-mono text-sm mb-2 block">
                        ADDITIONAL CONSTRAINTS
                      </Label>
                      <Input
                        id="constraints"
                        value={additionalConstraints}
                        onChange={(e) => setAdditionalConstraints(e.target.value)}
                        placeholder="Optional constraints or special requirements..."
                        className="border-2 border-border font-sans"
                        disabled={isProcessing}
                      />
                    </div>

                    {/* Error Display */}
                    {processingError && (
                      <div className="p-4 border-2 border-destructive bg-destructive/10">
                        <p className="text-sm font-mono text-destructive flex items-center gap-2">
                          <XCircle className="w-4 h-4" />
                          {processingError}
                        </p>
                      </div>
                    )}

                    {/* Process Button */}
                    <Button
                      onClick={processRequest}
                      disabled={isProcessing || !requestDescription.trim()}
                      className="w-full py-6 text-base font-mono border-2 border-primary"
                      size="lg"
                    >
                      {isProcessing ? (
                        <>
                          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                          PROCESSING REQUEST...
                        </>
                      ) : (
                        'PROCESS REQUEST'
                      )}
                    </Button>
                  </div>
                </div>
              </div>

              {/* Right Column - Solution Output */}
              <div className="bg-muted p-8">
                <ScrollArea className="h-[calc(100vh-73px-4rem)]">
                  {!solutionResponse ? (
                    <div className="flex items-center justify-center h-full">
                      <div className="text-center">
                        <FileText className="w-16 h-16 mx-auto mb-4 text-muted-foreground" />
                        <p className="font-mono text-muted-foreground">
                          Submit a request to generate solutions
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-6 pb-8">
                      {/* Request Summary */}
                      {solutionResponse.requestSummary && (
                        <Card className="border-2 border-border">
                          <CardHeader className="border-b-2 border-border">
                            <CardTitle className="font-mono text-base">REQUEST SUMMARY</CardTitle>
                          </CardHeader>
                          <CardContent className="pt-4">
                            <p className="text-sm">{solutionResponse.requestSummary}</p>
                          </CardContent>
                        </Card>
                      )}

                      {/* Business Function Classification */}
                      {solutionResponse.businessFunctionClassification && (
                        <Card className="border-2 border-border bg-accent/10">
                          <CardHeader className="border-b-2 border-border">
                            <CardTitle className="font-mono text-base">BUSINESS FUNCTION CLASSIFICATION</CardTitle>
                          </CardHeader>
                          <CardContent className="pt-4 space-y-4">
                            <div className="flex items-center justify-between">
                              <div>
                                <Label className="font-mono text-xs text-muted-foreground">PRIMARY FUNCTION</Label>
                                <div className="mt-1">
                                  <Badge className={`font-mono border-2 hover:opacity-90 text-base px-3 py-1 ${getBusinessFunctionColor(solutionResponse.businessFunctionClassification.businessFunction)}`}>
                                    {solutionResponse.businessFunctionClassification.businessFunction}
                                  </Badge>
                                </div>
                              </div>
                              {typeof solutionResponse.businessFunctionClassification.confidenceScore === 'number' && (
                                <div className="text-right">
                                  <Label className="font-mono text-xs text-muted-foreground">CONFIDENCE</Label>
                                  <div className="mt-1 font-mono text-2xl font-bold">
                                    {(solutionResponse.businessFunctionClassification.confidenceScore * 100).toFixed(0)}%
                                  </div>
                                </div>
                              )}
                            </div>

                            {solutionResponse.businessFunctionClassification.reasoning && (
                              <div>
                                <Label className="font-mono text-xs text-muted-foreground mb-2 block">REASONING</Label>
                                <p className="text-sm bg-background p-3 border-2 border-border">
                                  {solutionResponse.businessFunctionClassification.reasoning}
                                </p>
                              </div>
                            )}

                            {Array.isArray(solutionResponse.businessFunctionClassification.secondaryFunctions) &&
                              solutionResponse.businessFunctionClassification.secondaryFunctions.length > 0 && (
                                <div>
                                  <Label className="font-mono text-xs text-muted-foreground mb-2 block">
                                    SECONDARY FUNCTIONS
                                  </Label>
                                  <div className="flex flex-wrap gap-2">
                                    {solutionResponse.businessFunctionClassification.secondaryFunctions.map((func, idx) => (
                                      <Badge key={idx} variant="outline" className="font-mono border-2">
                                        {func}
                                      </Badge>
                                    ))}
                                  </div>
                                </div>
                              )}
                          </CardContent>
                        </Card>
                      )}

                      {/* Analysis Results */}
                      {solutionResponse.analysisResults && (
                        <Card className="border-2 border-border">
                          <CardHeader className="border-b-2 border-border">
                            <CardTitle className="font-mono text-base">ANALYSIS RESULTS</CardTitle>
                          </CardHeader>
                          <CardContent className="pt-4 space-y-4">
                            {solutionResponse.analysisResults.requestType && (
                              <div>
                                <Label className="font-mono text-xs text-muted-foreground">REQUEST TYPE</Label>
                                <Badge className="mt-1 font-mono border-2 border-border">
                                  {solutionResponse.analysisResults.requestType}
                                </Badge>
                              </div>
                            )}

                            {Array.isArray(solutionResponse.analysisResults.technicalRequirements) &&
                              solutionResponse.analysisResults.technicalRequirements.length > 0 && (
                                <div>
                                  <Label className="font-mono text-xs text-muted-foreground mb-2 block">
                                    TECHNICAL REQUIREMENTS
                                  </Label>
                                  <ul className="space-y-1">
                                    {solutionResponse.analysisResults.technicalRequirements.map((req, idx) => (
                                      <li key={idx} className="text-sm flex items-start gap-2">
                                        <span className="text-primary mt-1">■</span>
                                        <span>{req}</span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}

                            {Array.isArray(solutionResponse.analysisResults.constraints) &&
                              solutionResponse.analysisResults.constraints.length > 0 && (
                                <div>
                                  <Label className="font-mono text-xs text-muted-foreground mb-2 block">
                                    CONSTRAINTS
                                  </Label>
                                  <ul className="space-y-1">
                                    {solutionResponse.analysisResults.constraints.map((constraint, idx) => (
                                      <li key={idx} className="text-sm flex items-start gap-2">
                                        <span className="text-secondary mt-1">■</span>
                                        <span>{constraint}</span>
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              )}

                            {solutionResponse.analysisResults.priorityLevel && (
                              <div>
                                <Label className="font-mono text-xs text-muted-foreground">PRIORITY LEVEL</Label>
                                <div className="mt-1">
                                  <Badge className={`font-mono border-2 ${getPriorityColor(solutionResponse.analysisResults.priorityLevel)}`}>
                                    {solutionResponse.analysisResults.priorityLevel}
                                  </Badge>
                                </div>
                              </div>
                            )}
                          </CardContent>
                        </Card>
                      )}

                      {/* Matched Technologies */}
                      {Array.isArray(solutionResponse.matchedTechnologies) &&
                        solutionResponse.matchedTechnologies.length > 0 && (
                          <Card className="border-2 border-border">
                            <CardHeader className="border-b-2 border-border">
                              <CardTitle className="font-mono text-base">MATCHED TECHNOLOGIES</CardTitle>
                            </CardHeader>
                            <CardContent className="pt-4">
                              <div className="grid gap-3">
                                {solutionResponse.matchedTechnologies.map((tech, idx) => (
                                  <div
                                    key={idx}
                                    className="p-3 border-2 border-border bg-card"
                                  >
                                    <div className="flex items-start justify-between gap-3">
                                      <div className="flex-1">
                                        <h4 className="font-mono font-semibold text-sm mb-1">
                                          {tech.name ?? 'Unknown'}
                                        </h4>
                                        <p className="text-xs text-muted-foreground mb-2">
                                          {tech.purpose ?? ''}
                                        </p>
                                      </div>
                                      <Badge className={`font-mono text-xs border-2 ${getCategoryColor(tech.category)}`}>
                                        {tech.category ?? 'Other'}
                                      </Badge>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </CardContent>
                          </Card>
                        )}

                      {/* Generated Configurations */}
                      {Array.isArray(solutionResponse.generatedConfigurations) &&
                        solutionResponse.generatedConfigurations.length > 0 && (
                          <Card className="border-2 border-border">
                            <CardHeader className="border-b-2 border-border">
                              <div className="flex items-center justify-between">
                                <CardTitle className="font-mono text-base">GENERATED CONFIGURATIONS</CardTitle>
                                <Button
                                  onClick={downloadAllConfigs}
                                  variant="outline"
                                  size="sm"
                                  className="font-mono text-xs border-2 border-border"
                                >
                                  <Download className="w-3 h-3 mr-1" />
                                  DOWNLOAD ALL
                                </Button>
                              </div>
                            </CardHeader>
                            <CardContent className="pt-4 space-y-4">
                              {solutionResponse.generatedConfigurations.map((config, idx) => (
                                <div key={idx} className="border-2 border-border">
                                  <div className="flex items-center justify-between p-3 bg-muted border-b-2 border-border">
                                    <div className="flex items-center gap-2">
                                      <span className="font-mono text-sm font-semibold">
                                        {config.filename ?? 'config.txt'}
                                      </span>
                                      <Badge className="font-mono text-xs border-2 border-border bg-card">
                                        {config.language?.toUpperCase() ?? 'TEXT'}
                                      </Badge>
                                    </div>
                                    <div className="flex gap-2">
                                      <Button
                                        onClick={() => config.content && copyToClipboard(config.content)}
                                        variant="outline"
                                        size="sm"
                                        className="font-mono text-xs border-2 border-border"
                                      >
                                        <Copy className="w-3 h-3" />
                                      </Button>
                                      <Button
                                        onClick={() => config.filename && config.content && downloadFile(config.filename, config.content)}
                                        variant="outline"
                                        size="sm"
                                        className="font-mono text-xs border-2 border-border"
                                      >
                                        <Download className="w-3 h-3" />
                                      </Button>
                                    </div>
                                  </div>
                                  <div className="p-4 bg-card overflow-x-auto">
                                    <pre className="text-xs font-mono">{config.content ?? ''}</pre>
                                  </div>
                                </div>
                              ))}
                            </CardContent>
                          </Card>
                        )}

                      {/* Documentation */}
                      {solutionResponse.documentation && (
                        <Card className="border-2 border-border">
                          <CardHeader className="border-b-2 border-border">
                            <CardTitle className="font-mono text-base">DOCUMENTATION</CardTitle>
                          </CardHeader>
                          <CardContent className="pt-4 space-y-6">
                            {solutionResponse.documentation.overview && (
                              <div>
                                <Label className="font-mono text-xs text-muted-foreground mb-2 block">OVERVIEW</Label>
                                <div className="prose prose-sm max-w-none">
                                  {renderMarkdown(solutionResponse.documentation.overview)}
                                </div>
                              </div>
                            )}

                            {solutionResponse.documentation.architecture && (
                              <div>
                                <Label className="font-mono text-xs text-muted-foreground mb-2 block">ARCHITECTURE</Label>
                                <div className="prose prose-sm max-w-none">
                                  {renderMarkdown(solutionResponse.documentation.architecture)}
                                </div>
                              </div>
                            )}

                            {Array.isArray(solutionResponse.documentation.deploymentSteps) &&
                              solutionResponse.documentation.deploymentSteps.length > 0 && (
                                <div>
                                  <Label className="font-mono text-xs text-muted-foreground mb-2 block">
                                    DEPLOYMENT STEPS
                                  </Label>
                                  <ol className="space-y-2">
                                    {solutionResponse.documentation.deploymentSteps.map((step, idx) => (
                                      <li key={idx} className="flex gap-3">
                                        <span className="font-mono font-semibold text-sm text-primary">
                                          {idx + 1}.
                                        </span>
                                        <span className="text-sm">{step}</span>
                                      </li>
                                    ))}
                                  </ol>
                                </div>
                              )}

                            {solutionResponse.documentation.configurationDetails && (
                              <details className="border-2 border-border">
                                <summary className="p-3 cursor-pointer font-mono text-sm bg-muted">
                                  CONFIGURATION DETAILS
                                </summary>
                                <div className="p-4 prose prose-sm max-w-none">
                                  {renderMarkdown(solutionResponse.documentation.configurationDetails)}
                                </div>
                              </details>
                            )}

                            {solutionResponse.documentation.monitoringSetup && (
                              <details className="border-2 border-border">
                                <summary className="p-3 cursor-pointer font-mono text-sm bg-muted">
                                  MONITORING SETUP
                                </summary>
                                <div className="p-4 prose prose-sm max-w-none">
                                  {renderMarkdown(solutionResponse.documentation.monitoringSetup)}
                                </div>
                              </details>
                            )}
                          </CardContent>
                        </Card>
                      )}
                    </div>
                  )}
                </ScrollArea>
              </div>
            </div>
          )}

          {/* SOLUTION HISTORY TAB */}
          {activeTab === 'history' && (
            <div className="p-8">
              <div className="max-w-6xl mx-auto">
                <h2 className="text-xl font-bold font-mono mb-6 pb-3 border-b-2 border-border">
                  SOLUTION HISTORY
                </h2>

                {solutionHistory.length === 0 ? (
                  <div className="text-center py-16">
                    <History className="w-16 h-16 mx-auto mb-4 text-muted-foreground" />
                    <p className="font-mono text-muted-foreground">
                      No solutions generated yet. Go to Request Intake to create your first solution.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {solutionHistory.map(entry => (
                      <Card key={entry.id} className="border-2 border-border">
                        <CardHeader className="border-b-2 border-border cursor-pointer" onClick={() => setExpandedHistoryId(expandedHistoryId === entry.id ? null : entry.id)}>
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex-1">
                              <div className="flex items-center gap-3 mb-2 flex-wrap">
                                <span className="font-mono text-xs text-muted-foreground">
                                  {new Date(entry.timestamp).toLocaleString()}
                                </span>
                                <Badge className={`font-mono text-xs border-2 ${getPriorityColor(entry.urgency)}`}>
                                  {entry.urgency.toUpperCase()}
                                </Badge>
                                {entry.response.businessFunctionClassification?.businessFunction && (
                                  <Badge className={`font-mono text-xs border-2 ${getBusinessFunctionColor(entry.response.businessFunctionClassification.businessFunction)}`}>
                                    {entry.response.businessFunctionClassification.businessFunction}
                                  </Badge>
                                )}
                              </div>
                              <p className="text-sm font-semibold line-clamp-2">{entry.requestDescription}</p>
                              <div className="flex gap-2 mt-2 flex-wrap">
                                {entry.affectedSystems.map(sys => (
                                  <Badge key={sys} className="font-mono text-xs border-2 border-border bg-muted">
                                    {sys}
                                  </Badge>
                                ))}
                              </div>
                            </div>
                          </div>
                        </CardHeader>

                        {expandedHistoryId === entry.id && (
                          <CardContent className="pt-4">
                            <div className="space-y-4">
                              {entry.response.requestSummary && (
                                <div>
                                  <Label className="font-mono text-xs text-muted-foreground">SUMMARY</Label>
                                  <p className="text-sm mt-1">{entry.response.requestSummary}</p>
                                </div>
                              )}

                              {Array.isArray(entry.response.matchedTechnologies) &&
                                entry.response.matchedTechnologies.length > 0 && (
                                  <div>
                                    <Label className="font-mono text-xs text-muted-foreground mb-2 block">
                                      MATCHED TECHNOLOGIES
                                    </Label>
                                    <div className="flex gap-2 flex-wrap">
                                      {entry.response.matchedTechnologies.map((tech, idx) => (
                                        <Badge key={idx} className={`font-mono text-xs border-2 ${getCategoryColor(tech.category)}`}>
                                          {tech.name}
                                        </Badge>
                                      ))}
                                    </div>
                                  </div>
                                )}

                              {Array.isArray(entry.response.generatedConfigurations) &&
                                entry.response.generatedConfigurations.length > 0 && (
                                  <div className="flex gap-2">
                                    {entry.response.generatedConfigurations.map((config, idx) => (
                                      <Button
                                        key={idx}
                                        onClick={() => config.filename && config.content && downloadFile(config.filename, config.content)}
                                        variant="outline"
                                        size="sm"
                                        className="font-mono text-xs border-2 border-border"
                                      >
                                        <Download className="w-3 h-3 mr-1" />
                                        {config.filename}
                                      </Button>
                                    ))}
                                  </div>
                                )}
                            </div>
                          </CardContent>
                        )}
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TECH STACK REFERENCE TAB */}
          {activeTab === 'techstack' && (
            <div className="p-8">
              <div className="max-w-4xl mx-auto space-y-6">
                <h2 className="text-xl font-bold font-mono mb-6 pb-3 border-b-2 border-border">
                  TECH STACK REFERENCE & KNOWLEDGE BASES
                </h2>

                {/* Success/Error Messages */}
                {uploadSuccess && (
                  <div className="p-4 border-2 border-foreground bg-card">
                    <p className="text-sm font-mono flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-foreground" />
                      {uploadSuccess}
                    </p>
                  </div>
                )}

                {uploadError && (
                  <div className="p-4 border-2 border-destructive bg-destructive/10">
                    <p className="text-sm font-mono text-destructive flex items-center gap-2">
                      <XCircle className="w-4 h-4" />
                      {uploadError}
                    </p>
                  </div>
                )}

                {/* Tech Stack Catalog */}
                <Card className="border-2 border-border">
                  <CardHeader className="border-b-2 border-border">
                    <CardTitle className="font-mono text-base">TECH STACK CATALOG</CardTitle>
                  </CardHeader>
                  <CardContent className="pt-4 space-y-4">
                    <p className="text-sm text-muted-foreground">
                      Upload approved technology documentation, vendor catalogs, and infrastructure standards.
                      This knowledge base powers technology matching and recommendations.
                    </p>

                    <div className="p-4 border-2 border-dashed border-border bg-muted">
                      <div className="flex items-center justify-between">
                        <div>
                          <Label className="font-mono text-xs text-muted-foreground block mb-1">
                            SUPPORTED FORMATS
                          </Label>
                          <p className="text-sm">PDF, TXT, MD</p>
                        </div>
                        <div className="relative">
                          <input
                            type="file"
                            accept=".pdf,.txt,.md"
                            onChange={(e) => handleFileUpload(RAG_ID_TECH_STACK, 'Tech Stack Catalog', e)}
                            disabled={uploadingKB === RAG_ID_TECH_STACK}
                            className="absolute inset-0 opacity-0 cursor-pointer"
                          />
                          <Button
                            variant="outline"
                            disabled={uploadingKB === RAG_ID_TECH_STACK}
                            className="font-mono text-xs border-2 border-border"
                          >
                            {uploadingKB === RAG_ID_TECH_STACK ? (
                              <>
                                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                UPLOADING...
                              </>
                            ) : (
                              <>
                                <Upload className="w-4 h-4 mr-2" />
                                UPLOAD FILE
                              </>
                            )}
                          </Button>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-4 pt-2">
                      <div className="p-3 border-2 border-border bg-card">
                        <Label className="font-mono text-xs text-muted-foreground">CATEGORY</Label>
                        <p className="text-sm mt-1">Infrastructure</p>
                      </div>
                      <div className="p-3 border-2 border-border bg-card">
                        <Label className="font-mono text-xs text-muted-foreground">CATEGORY</Label>
                        <p className="text-sm mt-1">Applications</p>
                      </div>
                      <div className="p-3 border-2 border-border bg-card">
                        <Label className="font-mono text-xs text-muted-foreground">CATEGORY</Label>
                        <p className="text-sm mt-1">Databases</p>
                      </div>
                      <div className="p-3 border-2 border-border bg-card">
                        <Label className="font-mono text-xs text-muted-foreground">CATEGORY</Label>
                        <p className="text-sm mt-1">Security</p>
                      </div>
                      <div className="p-3 border-2 border-border bg-card">
                        <Label className="font-mono text-xs text-muted-foreground">CATEGORY</Label>
                        <p className="text-sm mt-1">Integration</p>
                      </div>
                      <div className="p-3 border-2 border-border bg-card">
                        <Label className="font-mono text-xs text-muted-foreground">CATEGORY</Label>
                        <p className="text-sm mt-1">Monitoring</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Past Implementation Patterns */}
                <Card className="border-2 border-border">
                  <CardHeader className="border-b-2 border-border">
                    <CardTitle className="font-mono text-base">PAST IMPLEMENTATION PATTERNS</CardTitle>
                  </CardHeader>
                  <CardContent className="pt-4 space-y-4">
                    <p className="text-sm text-muted-foreground">
                      Upload past project documentation, architecture diagrams, and implementation playbooks.
                      Used to provide context and best practices from previous solutions.
                    </p>

                    <div className="p-4 border-2 border-dashed border-border bg-muted">
                      <div className="flex items-center justify-between">
                        <div>
                          <Label className="font-mono text-xs text-muted-foreground block mb-1">
                            SUPPORTED FORMATS
                          </Label>
                          <p className="text-sm">PDF, TXT, MD</p>
                        </div>
                        <div className="relative">
                          <input
                            type="file"
                            accept=".pdf,.txt,.md"
                            onChange={(e) => handleFileUpload(RAG_ID_PATTERNS, 'Past Implementation Patterns', e)}
                            disabled={uploadingKB === RAG_ID_PATTERNS}
                            className="absolute inset-0 opacity-0 cursor-pointer"
                          />
                          <Button
                            variant="outline"
                            disabled={uploadingKB === RAG_ID_PATTERNS}
                            className="font-mono text-xs border-2 border-border"
                          >
                            {uploadingKB === RAG_ID_PATTERNS ? (
                              <>
                                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                UPLOADING...
                              </>
                            ) : (
                              <>
                                <Upload className="w-4 h-4 mr-2" />
                                UPLOAD FILE
                              </>
                            )}
                          </Button>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Technical Requirements */}
                <Card className="border-2 border-border">
                  <CardHeader className="border-b-2 border-border">
                    <CardTitle className="font-mono text-base">TECHNICAL REQUIREMENTS</CardTitle>
                  </CardHeader>
                  <CardContent className="pt-4 space-y-4">
                    <p className="text-sm text-muted-foreground">
                      Upload technical standards, compliance requirements, and organizational policies.
                      Ensures all generated solutions meet your specific requirements and constraints.
                    </p>

                    <div className="p-4 border-2 border-dashed border-border bg-muted">
                      <div className="flex items-center justify-between">
                        <div>
                          <Label className="font-mono text-xs text-muted-foreground block mb-1">
                            SUPPORTED FORMATS
                          </Label>
                          <p className="text-sm">PDF, TXT, MD</p>
                        </div>
                        <div className="relative">
                          <input
                            type="file"
                            accept=".pdf,.txt,.md"
                            onChange={(e) => handleFileUpload(RAG_ID_REQUIREMENTS, 'Technical Requirements', e)}
                            disabled={uploadingKB === RAG_ID_REQUIREMENTS}
                            className="absolute inset 0 opacity-0 cursor-pointer"
                          />
                          <Button
                            variant="outline"
                            disabled={uploadingKB === RAG_ID_REQUIREMENTS}
                            className="font-mono text-xs border-2 border-border"
                          >
                            {uploadingKB === RAG_ID_REQUIREMENTS ? (
                              <>
                                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                UPLOADING...
                              </>
                            ) : (
                              <>
                                <Upload className="w-4 h-4 mr-2" />
                                UPLOAD FILE
                              </>
                            )}
                          </Button>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Info Box */}
                <div className="p-4 border-2 border-border bg-card">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-primary mt-0.5" />
                    <div>
                      <p className="font-mono text-sm font-semibold mb-1">KNOWLEDGE BASE INFORMATION</p>
                      <p className="text-sm text-muted-foreground">
                        Uploaded documents are automatically processed and indexed. The system uses these knowledge bases
                        to provide context-aware recommendations and generate solutions aligned with your organization's
                        standards and past experiences.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Agent Status Display */}
      <div className="border-t-2 border-border bg-card px-6 py-3">
        <div className="container mx-auto">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <span className="font-mono text-xs text-muted-foreground">POWERED BY AGENTS:</span>
              <div className="flex gap-3">
                <div className="flex items-center gap-1.5">
                  <div className={`w-2 h-2 border-2 border-border ${isProcessing ? 'bg-primary' : 'bg-muted'}`} />
                  <span className="font-mono text-xs">Solution Coordinator</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-2 h-2 border-2 border-border bg-muted" />
                  <span className="font-mono text-xs">Request Analyzer</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-2 h-2 border-2 border-border bg-muted" />
                  <span className="font-mono text-xs">Business Classifier</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-2 h-2 border-2 border-border bg-muted" />
                  <span className="font-mono text-xs">Tech Matcher</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-2 h-2 border-2 border-border bg-muted" />
                  <span className="font-mono text-xs">Solution Builder</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-2 h-2 border-2 border-border bg-muted" />
                  <span className="font-mono text-xs">Documentation Generator</span>
                </div>
              </div>
            </div>
            <span className="font-mono text-xs text-muted-foreground">
              {isProcessing ? 'PROCESSING...' : 'READY'}
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
